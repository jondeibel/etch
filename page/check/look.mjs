// The picture that the agent gets of its finished page: `bun page/check/look.mjs [etch.exe] [browser]`.
// The first half runs without any browser. The second needs one, and is left out with a word where there is none.
import { spawn, spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const win = process.platform === 'win32'
const exe = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('../../out/etch.exe', import.meta.url))
const home = mkdtempSync(join(tmpdir(), 'etch-look-'))
const temp = join(home, 'temp'), saved = join(home, 'saved'), work = join(home, 'work')
mkdirSync(temp); mkdirSync(saved); mkdirSync(work)
const ok = (v, what) => { if (!v) throw new Error(what) }
/** Windows may hold a file for a moment. It is only a temporary folder. */
const tidy = () => { try { rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }) } catch {} }
const nap = ms => new Promise(r => setTimeout(r, ms))
const profiles = () => readdirSync(temp).filter(n => n.startsWith('etch-browser-'))
async function until(is, what, ms = 12000) { for (const end = Date.now() + ms; Date.now() < end; await nap(100)) if (is()) return; await nap(250); if (is()) return; throw new Error('Never happened: ' + what) }
/** True for longer than a dying browser takes to write its last files, which may bring back a folder that was just cleared away. */
const stays = (is, what) => { let since = 0; return until(() => { if (!is()) since = 0; else since ||= Date.now(); return since && Date.now() - since > 2000 }, what, 20000) }

/** One server, and an agent's app that talks to it. */
async function app({ client = 'claude-code', browser, t3 = '' } = {}) {
  const env = { ...process.env, TEMP: temp, TMP: temp, TMPDIR: temp, LOCALAPPDATA: saved, XDG_CACHE_HOME: saved, ETCH_NO_UPDATE: '1', ETCH_NO_SWITCH: '1', T3CODE_CLI_PATH: '', T3CODE_DESKTOP_HOST_SCOPE: '', T3CODE_THREAD_ID: t3 }
  delete env.ETCH_BROWSER
  if (browser !== undefined) env.ETCH_BROWSER = browser
  const run = spawn(exe, ['mcp'], { cwd: work, env, stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true }), waiting = new Map(), gone = new Promise(r => run.on('exit', r))
  let id = 0
  createInterface({ input: run.stdout }).on('line', l => { const m = JSON.parse(l); waiting.get(m.id)?.(m); waiting.delete(m.id) })
  const ask = (method, params) => new Promise(done => { waiting.set(++id, done); run.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n') })
  await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: client, version: '1' } })
  return {
    run, ask,
    async draw(data, spec) {
      const t0 = performance.now(), m = await ask('tools/call', { name: 'draw', arguments: { data, spec } }), c = m.result.content
      return { ms: performance.now() - t0, words: c[0].text, image: c.find(q => q.type === 'image'), under: c.filter(q => q.type === 'text')[1]?.text || '', parts: c.length, all: c }
    },
    end: () => { run.stdin.end(); return gone },
    kill: () => { run.kill('SIGKILL'); return gone },
  }
}
const CUPS = 'day,cups\n2025-06-01,4\n2025-06-02,7\n2025-06-03,5\n2025-06-04,9\n', LINE = 'line x=day y=cups "Cups" "a day"'
/** The words of a reply without the names that differ from run to run. */
const plain = t => t.replace(/#[a-z2-9]{4,8}/g, '#name').replace(/file:\S+/g, 'file:')
const size = png => { const b = Buffer.from(png, 'base64'); ok(b.subarray(1, 4).toString() === 'PNG', 'not a PNG'); return [b.readUInt32BE(16), b.readUInt32BE(20)] }

// Without a browser the reply is what it always was, and nothing waits.
const off = await app({ browser: 'off' }), was = await off.draw(CUPS, LINE)
ok(was.words.startsWith('OK') && was.parts === 1, 'a reply without a picture: ' + was.words)
await off.end()
/** A program that is no browser: it never says anything, or it ends at once. */
const fake = (name, unix, windows) => { const p = join(home, name + (win ? '.cmd' : '.sh')); writeFileSync(p, win ? `@echo off\r\n${windows}\r\n` : `#!/bin/sh\n${unix}\n`); if (!win) chmodSync(p, 0o755); return p }
const never = fake('never', 'exec sleep 60', 'ping -n 60 127.0.0.1 >nul 2>nul <nul'), quits = fake('quits', 'exit 3', 'exit /b 3')
await Promise.all([['missing', join(home, 'nothing-here'), 1000], ['quits', quits, 1500], ['never', never, 3600]].map(async ([name, browser, most]) => {
  const t = await app({ browser }), took = []
  for (let i = 0; i < 3; i++) { const r = await t.draw(CUPS.replace(',4', ',' + (4 + i)), LINE); ok(r.parts === 1 && plain(r.words).split('\n')[0].startsWith('OK'), `${name}: ${r.words}`); if (!i) ok(plain(r.words) === plain(was.words), `${name} changed the reply:\n${r.words}\n${was.words}`); took.push(r.ms) }
  ok(took[0] < most && took[1] < most && took[2] < 400, `${name} took ${took.map(Math.round)} ms`)
  console.log(`${name}: ${took.map(Math.round).join(', ')} ms`)
  await t.end()
}))
await until(() => !profiles().length, 'the profiles of programs that are no browser are gone')
console.log('Without a browser: as before.')

const probe = await app({ browser: process.argv[3] })
await probe.draw(CUPS, 'facts\nline x=day y=cups')
for (let i = 0; i < 40 && !(profiles()[0] && readdirSync(join(temp, profiles()[0])).length > 3); i++) await nap(100)
let one = await probe.draw(CUPS, LINE)
if (!one.image) one = await probe.draw(CUPS, LINE)
if (!one.image && !process.env.ETCH_NEEDS_BROWSER) { await probe.end(); await until(() => !profiles().length, 'nothing is left'); console.log('No browser that could be used here, so the pictures themselves were not checked.'); tidy(); process.exit(0) }
ok(one.image, 'no picture')
const [w, h] = size(one.image.data)
ok(w === 760 && h > 200 && h < 900, `the picture is ${w} by ${h}`)
ok(one.words.startsWith(was.words.split('\n')[0].slice(0, 3)) && plain(one.words) === plain(was.words), 'the words stay as they are:\n' + one.words)
ok(one.under.startsWith('This is the page as the person sees it.') && one.all[1].annotations.audience[0] === 'assistant', one.under)
// Only finished pages.
for (const [data, spec, why] of [[CUPS, 'facts\n' + LINE, 'facts'], [CUPS, 'line x=day y=mugs', 'a wrong line'], [CUPS + '2025-06-05,3\n', '', 'a first look at data']]) { const r = await probe.draw(data, spec); ok(!r.image, why + ' got a picture: ' + r.words) }
// A change is seen again, in fewer words.
const name = /#[a-z2-9]{4,8}/.exec(one.words)[0], again = await probe.draw(name, 'bar')
ok(again.image && again.under.startsWith('This is how it looks now.') && again.image.data !== one.image.data, 'a change: ' + again.under)
// In T3 Code every call of a tool with the page's address shows a picture, so there the drafts go without it.
const t3 = await app({ browser: process.argv[3], t3: 'a-thread' }), tools = Object.fromEntries((await t3.ask('tools/list', {})).result.tools.map(t => [t.name, t]))
ok(!tools.draw._meta.ui && tools.show._meta.ui.resourceUri === 'ui://etch/view', 'the tools in T3 Code: ' + JSON.stringify(Object.values(tools).map(t => [t.name, t._meta])))
let draft = await t3.draw(CUPS, LINE)
if (!draft.image) draft = await t3.draw(CUPS, LINE)
ok(draft.image && draft.under.startsWith('This is the page as the person will see it.') && /call show now/.test(draft.under), 'a draft: ' + draft.under)
const drawn = /Picture (#[a-z2-9]{4,8})/.exec(draft.words)[1], put = (await t3.ask('tools/call', { name: 'show', arguments: { data: drawn } })).result
ok(!put.isError && put.content.length === 1 && put.content[0].text.startsWith(`The person sees ${drawn} now.`), 'show: ' + JSON.stringify(put).slice(0, 300))
await t3.end()
// A story is caught at its fullest moment, and a long page says where it was cut.
const story = await probe.draw('things: []\n', 'step "First" "One box."\n<svg viewBox="0 0 400 160"><rect x="20" y="40" width="80" height="60" fill="#578"/></svg>\nstep "Then" "Three boxes."\n<svg viewBox="0 0 400 160"><rect x="20" y="40" width="80" height="60" fill="#578"/><rect x="140" y="40" width="80" height="60" fill="#578"/><rect x="260" y="40" width="80" height="60" fill="#578"/></svg>')
ok(story.image, 'a story: ' + story.words)
const tall = await probe.draw('name,n\n' + Array.from({ length: 140 }, (_, i) => `row ${i},${i + 3}`).join('\n') + '\n', 'bar y=name x=n "Rows"')
if (tall.image) { const [, th] = size(tall.image.data); ok(th <= 1900 && (th < 1900 || /top 1900 of/.test(tall.under)), `a long page is ${th} high: ${tall.under}`) }

// The browser dies between two pictures: the next one still comes.
const command = p => win ? spawnSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process -Filter "CommandLine like '%${p}%' and not Name like '%powershell%' and not Name like '%etch%' and not Name like 'new%' and not Name like 'try%'" | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`], { windowsHide: true }) : spawnSync('pkill', ['-9', '-f', `user-data-dir=.*${p}`])
const first = profiles()[0]
command(first)
await nap(300)
let after = await probe.draw(CUPS, 'area x=day y=cups "Cups"')
if (!after.image) after = await probe.draw(CUPS, 'dot x=day y=cups "Cups"')
ok(after.image, 'no picture after the browser died: ' + after.words)
await until(() => !profiles().includes(first), 'the profile of the dead browser is gone', 35000)
// Nobody drew for a while: the browser closes, and starts again when it is wanted.
const [now] = profiles(), hour = new Date(Date.now() - 3600e3)
utimesSync(join(temp, now, 'etch.txt'), hour, hour)
await until(() => !profiles().includes(now), 'an idle browser closes', 35000)
let back = await probe.draw(CUPS, 'bar x=day y=cups "Cups"')
if (!back.image) back = await probe.draw(CUPS, 'line x=day y=cups "Cups again"')
ok(back.image, 'no picture after a rest: ' + back.words)
const t0 = performance.now(); await probe.end()
ok(performance.now() - t0 < 1000, 'the server waits for its browser')
await until(() => !profiles().length, 'nothing is left after the end')

// The server dies: the browser goes too, and nothing of ours stands in the person's folder.
const dies = await app({ browser: process.argv[3] })
ok((await dies.draw(CUPS, LINE)).image, 'no picture')
await dies.kill()
rmSync(work, { recursive: true, maxRetries: 4, retryDelay: 50 }); mkdirSync(work)
await until(() => !profiles().length, 'nothing is left after a crash')
// Everything dies at once, in use or while it starts, or only the helper: the next start clears up, but leaves what belongs to a server that runs.
const lives = `etch-browser-${process.pid}-${Date.now()}-1`, reused = `etch-browser-${process.pid}-1000-1`
for (const p of [lives, reused, 'etch-browser-1-1-1']) { mkdirSync(join(temp, p)); writeFileSync(join(temp, p, 'etch.txt'), 'x') }
const mine = () => profiles().filter(p => p !== lives)
const keepers = p => win ? spawnSync('powershell', ['-NoProfile', '-Command', `(Get-CimInstance Win32_Process -Filter "CommandLine like '%keeper%${p}%' and not Name like '%powershell%'").ProcessId`], { encoding: 'utf8', windowsHide: true }).stdout.trim().split(/\s+/) : spawnSync('pgrep', ['-f', `keeper.*${p}`], { encoding: 'utf8' }).stdout.trim().split(/\s+/)
const signs = () => win ? ['Google\\Chrome', 'Microsoft\\Edge'].map(w => spawnSync('reg', ['query', `HKCU\\Software\\${w}\\PreferenceMACs`], { encoding: 'utf8', windowsHide: true }).stdout).join('') : ''
for (const how of ['in use', 'starting', 'helper']) {
  const e = await app({ browser: process.argv[3] })
  const drawn = e.draw(CUPS, LINE)
  if (how === 'starting') { drawn.catch(() => {}); await until(() => mine().some(p => !p.includes('-1-1-1') && p !== reused), 'a browser starts') } else ok((await drawn).image, 'no picture')
  const [own] = mine().filter(p => p !== reused && p !== 'etch-browser-1-1-1'), helper = keepers(own).filter(Boolean)
  ok(helper.length || how === 'starting', 'no helper for ' + own)
  for (const h of helper) try { process.kill(+h, 'SIGKILL') } catch { /* gone */ }
  await e.kill()
  const next = await app({ browser: process.argv[3] })
  await stays(() => !mine().length, `killed ${how}: nothing is left after the next start`)
  ok(!signs().includes(own), `killed ${how}: signs of ${own} are left in the registry`)
  await next.end()
}
ok(existsSync(join(temp, lives)), 'a profile of a server that runs was swept')
rmSync(join(temp, lives), { recursive: true })
// Apps that aren't known to hand pictures on get words, and no browser starts for them.
const other = await app({ client: 'some-app', browser: process.argv[3] }), r = await other.draw(CUPS, LINE)
ok(r.parts === 1 && !profiles().length, 'another app got a picture')
await other.end()
tidy()
console.log('The agent sees its page, and nothing is left running.')
