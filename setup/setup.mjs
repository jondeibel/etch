#!/usr/bin/env node
// Installs Etch, or its newest version, and connects it to the coding agents on this computer: `npx etch-viz`.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { agents, detectGlobalAgents, removeServer, upsertServer } from 'add-mcp'

const RELEASES = process.env.ETCH_RELEASES || 'https://github.com/jondeibel/etch/releases/latest/download'
const FILES = { 'win32-x64': 'etch-windows-x64.exe', 'win32-arm64': 'etch-windows-x64.exe', 'darwin-arm64': 'etch-macos-arm64', 'linux-x64': 'etch-linux-x64', 'linux-arm64': 'etch-linux-arm64' }
const HELP = `npx etch-viz                   install or update Etch, and connect it to every agent found
npx etch-viz --agent NAME      only this agent, such as claude-code, codex or cursor (repeat it for more)
npx etch-viz remove            take Etch out of every agent and delete it

Etch goes into ${join(homedir(), '.etch')}.`

const home = join(homedir(), '.etch')
const program = join(home, process.platform === 'win32' ? 'etch.exe' : 'etch')
const stop = why => { console.error(why); process.exit(1) }
const shown = a => agents[a].displayName

const words = process.argv.slice(2), only = []
let task = 'install'
while (words.length) {
  const w = words.shift()
  if (w === '--agent' || w === '-a') { const a = words.shift(); if (!agents[a]) stop(`There is no agent ${a ?? ''}. These are known: ${Object.keys(agents).join(', ')}`); only.push(a) }
  else if (w === 'remove') task = w
  else if (w === '--help' || w === '-h' || w === 'help') { console.log(HELP); process.exit(0) }
  else stop(`There is no option ${w}.\n\n${HELP}`)
}

async function get(name) {
  const r = await fetch(`${RELEASES}/${name}`).catch(e => stop(`Couldn't reach ${new URL(RELEASES).host}: ${e.cause?.message ?? e.message}`))
  if (!r.ok) stop(`${RELEASES}/${name} answered ${r.status}.`)
  return Buffer.from(await r.arrayBuffer())
}

/** The program, checked against the sum its release lists, put in place even while an older one runs. */
async function program_in_place() {
  const file = FILES[`${process.platform}-${process.arch}`]
  if (!file) stop(process.platform === 'darwin' ? 'Etch needs a Mac with Apple Silicon.' : `Etch has no download for ${process.platform} on ${process.arch}.`)
  if (process.platform === 'linux' && !process.report.getReport().header.glibcVersionRuntime) stop('Etch needs a Linux with glibc, so it does not run on Alpine.')
  const [sums, bytes] = await Promise.all([get('SHA256SUMS.txt'), get(file)])
  const want = String(sums).split('\n').map(l => l.trim().split(/\s+\*?/)).find(l => l[1] === file)?.[0]
  if (!want || createHash('sha256').update(bytes).digest('hex') !== want) stop('The download was damaged. Try again.')
  mkdirSync(home, { recursive: true })
  const fresh = program.replace(/etch(\.exe)?$/, `new-${process.pid}$1`)
  writeFileSync(fresh, bytes, { mode: 0o755 })
  const run = spawnSync(fresh, ['--version'], { encoding: 'utf8' })
  if (run.status) { rmSync(fresh, { force: true }); stop(`Etch doesn't run on this computer: ${run.error?.message ?? run.stderr}`) }
  if (process.platform === 'win32' && existsSync(program)) {
    const old = join(home, `old-${Date.now()}.exe`)
    renameSync(program, old)
    // While a session still uses it, it stays, and the next setup is the one to clear it up.
    try { rmSync(old) } catch {}
  }
  renameSync(fresh, program)
  writeFileSync(join(home, 'build.txt'), file + '\n')
  return run.stdout.trim().replace('etch', 'Etch')
}

/** Deletes a folder. Windows keeps a program that still runs, and the one that ends the hidden browser outlives its session for a moment. */
async function cleared(folder, ms = 8000) {
  for (const end = Date.now() + ms; ; await new Promise(r => setTimeout(r, 250))) {
    try { rmSync(folder, { recursive: true, force: true }); return true } catch { if (Date.now() > end) return false }
  }
}

/** Adds or removes the skill, which is what gets an agent to think of Etch. */
function skill(...args) {
  const cli = createRequire(import.meta.url).resolve('skills/package.json')
  const run = spawnSync(process.execPath, [join(dirname(cli), JSON.parse(readFileSync(cli, 'utf8')).bin.skills), ...args, '-g', '-y'], { encoding: 'utf8', env: { ...process.env, DISABLE_TELEMETRY: '1' } })
  if (run.status) console.log(`The skill needs a hand: npx skills ${args[0]} ${args[0] === 'add' ? 'jondeibel/etch' : 'etch'} -g\n${(run.stderr || run.stdout).trim().split('\n').slice(-3).join('\n')}`)
  return !run.status
}

const found = only.length ? only : await detectGlobalAgents()
if (task === 'remove') {
  const gone = found.filter(a => removeServer(a, 'etch').removed)
  if (!only.length) {
    skill('remove', 'etch')
    if (!await cleared(home)) console.log(`Close your agents and delete ${home} to finish.`)
  }
  console.log(gone.length ? `Etch is out of ${gone.map(shown).join(', ')}.` : 'Etch was in none of your agents.')
} else {
  console.log(`${await program_in_place()} is installed. It updates itself from now on.`)
  const done = [], failed = []
  for (const a of found) { const r = upsertServer(a, 'etch', { command: program, args: ['mcp'] }); (r.success ? done : failed).push(r.success ? shown(a) : `${shown(a)}: ${r.error}`) }
  if (done.length) { skill('add', fileURLToPath(new URL('..', import.meta.url)), ...only.flatMap(a => ['-a', a])); console.log(`Connected to ${done.join(', ')}. Start a new session and ask for a chart.`) }
  for (const f of failed) console.log(f)
  if (!found.length) console.log('No agents were found.')
  console.log(`\nFor any other agent, add an MCP server with this command:\n${program} mcp`)
}
