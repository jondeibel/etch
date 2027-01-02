// Installs Etch the way a person does, into an empty home folder and from a release on this computer: `node setup/check.mjs PROGRAM FILE`.
// PROGRAM is the built Etch and FILE its name in a release, such as etch-linux-x64.
import { execFile, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const [built, file] = process.argv.slice(2), bytes = readFileSync(resolve(built))
const home = mkdtempSync(join(tmpdir(), 'etch home ')), at = (...p) => join(home, ...p)
const ok = (v, what) => { if (!v) throw new Error(what); console.log('ok   ', what) }
const wait = ms => new Promise(r => setTimeout(r, ms))

let version = '0.1.0', whole = true, asked = []
const web = createServer((q, r) => {
  const name = q.url.slice(1)
  asked.push(name)
  if (name === 'version.txt') return r.end(version + '\n')
  if (name === 'SHA256SUMS.txt') return r.end(`${createHash('sha256').update(bytes).digest('hex')}  ${file}\n`)
  if (name === file) return r.end(whole ? bytes : bytes.subarray(0, 1000))
  r.statusCode = 404; r.end()
})
await new Promise(r => web.listen(0, '127.0.0.1', r))

const env = { ...process.env, HOME: home, USERPROFILE: home, APPDATA: at('AppData', 'Roaming'), LOCALAPPDATA: at('AppData', 'Local'), XDG_CONFIG_HOME: at('.config'), XDG_CACHE_HOME: '', CODEX_HOME: at('.codex'), CLAUDE_CONFIG_DIR: '', ETCH_RELEASES: `http://127.0.0.1:${web.address().port}`, ETCH_NO_UPDATE: '' }
for (const k of Object.keys(env)) if (k.startsWith('T3CODE') || env[k] === '') delete env[k]
const run = (cmd, ...args) => new Promise(done => execFile(cmd, args, { env, cwd: home }, (e, out, err) => done({ code: e ? e.code : 0, out: out + err })))
const setup = (...args) => run(process.execPath, fileURLToPath(new URL('setup.mjs', import.meta.url)), ...args)

try {
  mkdirSync(at('.claude')); mkdirSync(at('.codex')); mkdirSync(at('.cursor'))
  writeFileSync(at('.claude.json'), '{"theme":"dark"}')
  writeFileSync(at('.codex', 'config.toml'), 'model = "gpt"\n')
  let r = await setup()
  console.log(r.out)
  const program = at('.etch', file.endsWith('.exe') ? 'etch.exe' : 'etch')
  ok(r.code === 0 && existsSync(program), 'setup puts the program in place')
  const claude = JSON.parse(readFileSync(at('.claude.json'), 'utf8'))
  ok(claude.theme === 'dark' && claude.mcpServers.etch.command === program, 'Claude Code knows it, and its settings are kept')
  const codex = readFileSync(at('.codex', 'config.toml'), 'utf8')
  ok(codex.includes('model = "gpt"') && codex.includes('mcp_servers.etch'), 'Codex knows it, and its settings are kept')
  ok(JSON.parse(readFileSync(at('.cursor', 'mcp.json'), 'utf8')).mcpServers.etch.args[0] === 'mcp', 'Cursor knows it')
  ok(existsSync(at('.claude', 'skills', 'etch', 'SKILL.md')) && existsSync(at('.agents', 'skills', 'etch', 'SKILL.md')), 'the skill is there for Claude Code and the others')

  // A session as an agent has it.
  const mcp = spawn(program, ['mcp'], { env, cwd: home })
  let said = '', noted = ''
  mcp.stderr.on('data', d => (noted += d))
  mcp.stdout.on('data', d => (said += d))
  const call = id => JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'draw', arguments: { data: 'n,v\na,1\nb,2\n', spec: 'bar x=n y=v' } } }) + '\n'
  mcp.stdin.write('{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"capabilities":{},"clientInfo":{"name":"claude-code"}}}\n' + call(2))
  for (let k = 0; k < 100 && said.split('\n').length < 3; k++) await wait(50)
  const link = /file:\/\/[^\s"\\]+/.exec(said)?.[0]
  ok(link && readFileSync(fileURLToPath(link), 'utf8').includes('</html>'), 'a session draws, and links to the picture')
  for (let k = 0; k < 100 && !asked.includes('version.txt'); k++) await wait(50)
  ok(asked.includes('version.txt'), 'a session looks for a newer version by itself')

  r = await run(program, 'update')
  ok(r.code === 0 && r.out.includes('newest'), 'the newest version stays as it is')
  version = '9.0.0'; whole = false
  r = await run(program, 'update')
  ok(r.code === 1 && r.out.includes('damaged') && statSync(program).size === bytes.length, 'a damaged download is refused')
  whole = true
  const was = new Date(2020, 1, 1)
  utimesSync(program, was, was)
  r = await run(program, 'update')
  ok(r.code === 0 && r.out.includes('9.0.0 is installed') && statSync(program).mtimeMs > was.getTime() + 1000, 'a newer version is put in place while the session still runs')
  ok((await run(program, '--version')).out.startsWith('etch '), 'and it runs')
  const goesOver = async (id, times) => { mcp.stdin.write(call(id)); for (let k = 0; k < 200 && !said.includes(`"id":${id},`); k++) await wait(50); return said.split('\n').find(l => l.includes(`"id":${id},`))?.includes('"text":"OK') && noted.split('took over').length === times + 1 }
  ok(await goesOver(3, 1), 'the session goes on with it at its next call')
  // The first program still runs, so its file and its name are taken.
  utimesSync(program, was, was)
  r = await run(program, 'update')
  ok(r.code === 0 && r.out.includes('9.0.0 is installed'), 'a second update works while the session is open')
  await wait(2100)
  ok(await goesOver(4, 2), 'and the session goes on with that one')
  mcp.stdin.end()
  await new Promise(done => (mcp.exitCode === null ? mcp.on('exit', done) : done()))
  ok(!readdirSync(at('.etch')).some(n => n.startsWith('new-')), 'nothing half done is left behind')
  await wait(300)
  await run(program, 'update')
  ok(readdirSync(at('.etch')).filter(n => n.startsWith('old-')).length <= 1, 'the programs of earlier versions are cleared up once nobody runs them')

  r = await setup('remove')
  console.log(r.out)
  ok(r.code === 0 && !existsSync(at('.etch')) && !JSON.parse(readFileSync(at('.claude.json'), 'utf8')).mcpServers?.etch && !readFileSync(at('.codex', 'config.toml'), 'utf8').includes('etch') && !existsSync(at('.claude', 'skills', 'etch')), 'remove takes everything out again')
  console.log('all passed')
} finally { web.close(); await wait(200); try { rmSync(home, { recursive: true, force: true }) } catch {} }
