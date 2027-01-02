// An open chat goes on with a new version of Etch by itself: plays the chats and puts other programs in place while they are open. No browser starts.
//   blood build stand.main -o out/stand.exe
//   node page/check/switch.mjs out/etch.exe out/stand.exe
// With `browser` behind it, only the part that needs one: the pictures for the agent, and that every browser is cleared up after a change.
import { appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync, spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const [etch, stand] = process.argv.slice(2).map(p => resolve(p)), win = process.platform === 'win32', end = win ? '.exe' : ''
const dir = mkdtempSync(join(tmpdir(), 'etch-switch-')), chats = []
let bad = 0, good = 0, n = 0
const check = (what, ok, more = '') => { if (ok) good++; else { bad++; console.log('FAIL', what, '\n     ', String(more).slice(0, 700)) } }
const sleep = ms => new Promise(r => setTimeout(r, ms))
const runs = pid => { try { process.kill(pid, 0); return true } catch { return false } }
const until = async (is, ms = 5000) => { for (const t = Date.now(); Date.now() - t < ms; await sleep(10)) if (await is()) return true; return !!await is() }
writeFileSync(join(dir, 'a.csv'), 'name,n\nx,1\ny,2\n')

/** A room of its own for a chat, or for several: where the program lies and where pictures are kept. */
function room() {
  const at = join(dir, 'room' + ++n)
  mkdirSync(at); copyFileSync(etch, join(at, 'etch' + end))
  return { at, exe: join(at, 'etch' + end), home: join(at, 'home') }
}
/** The running file is moved aside and the new one takes its place, as `etch update` does it. `words` make a stand-in; without any it is Etch in a file that differs. */
function put(r, words, turn = true) {
  const fresh = join(r.at, `new-${++n}${end}`)
  if (words === 'garbage') writeFileSync(fresh, 'not a program', { mode: 0o755 })
  else if (words === 'cut') writeFileSync(fresh, readFileSync(etch).subarray(0, -700), { mode: 0o755 })
  else { copyFileSync(words ? stand : etch, fresh); appendFileSync(fresh, words ? `\nSTAND ${words}` : `\n${n}`) }
  renameSync(r.exe, join(r.at, `old-${n}${end}`)); renameSync(fresh, r.exe)
  // The next change needn't wait for its turn.
  if (turn && existsSync(join(r.home, 'etch'))) for (const f of readdirSync(join(r.home, 'etch'))) if (f.startsWith('turn-')) rmSync(join(r.home, 'etch', f), { recursive: true, force: true })
}
const envOf = (r, more) => { const e = { ...process.env, LOCALAPPDATA: r.home, XDG_CACHE_HOME: r.home, ETCH_BROWSER: 'off', ETCH_NO_UPDATE: '1', T3CODE_CLI_PATH: '', T3CODE_DESKTOP_HOST_SCOPE: '', T3CODE_THREAD_ID: '', ETCH_NO_SWITCH: '', ...more }; return e }

class Chat {
  constructor(r, more = {}) {
    this.child = spawn(r.exe, ['mcp'], { cwd: dir, env: envOf(r, more), stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
    this.lines = []; this.wait = new Map(); this.log = ''; this.part = []; this.id = 0
    this.closed = new Promise(done => this.child.on('close', code => { this.code = code; for (const w of this.wait.values()) w(null); done(code) }))
    this.child.stdin.on('error', () => {})
    this.child.stderr.on('data', d => (this.log += d))
    this.child.stdout.on('data', d => {
      for (let at = 0; ;) {
        const nl = d.indexOf(10, at)
        if (nl < 0) { this.part.push(d.subarray(at)); break }
        this.part.push(d.subarray(at, nl)); at = nl + 1
        const m = JSON.parse(Buffer.concat(this.part).toString()); this.part = []
        this.lines.push(m); this.wait.get(m.id)?.(m.result ?? m.error); this.wait.delete(m.id)
      }
    })
    chats.push(this)
  }
  send(m) { this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n') }
  ask(method, params = {}) { const id = ++this.id; return new Promise(done => { this.wait.set(id, done); this.send({ id, method, params }) }) }
  async open(name = 'me') { this.hi = await this.ask('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name, version: '1' } }); this.send({ method: 'notifications/initialized' }); return this }
  call(name, args) { return this.ask('tools/call', { name, arguments: args }) }
  draw(spec = 'bar x=n y=name', data = 'a.csv') { return this.call('draw', { data, spec }) }
  news() { return this.lines.filter(m => m.method === 'notifications/tools/list_changed').length }
  close() { this.child.stdin.end(); return this.closed }
}
process.on('exit', () => { for (const c of chats) if (c.code === undefined) c.child.kill('SIGKILL') })
/** The log comes another way than the answers, and may be a little later. */
const tookOver = (c, times) => until(() => c.log.split('took over').length === times + 1, 2000)
const drawn = r => /^OK/.test(r?.content?.[0]?.text ?? '')
/** The processes that a process started, by its number. */
const children = pid => (win ? execFileSync('powershell', ['-NoProfile', '-Command', `(Get-CimInstance Win32_Process -Filter 'ParentProcessId=${pid} and Name="etch.exe"').ProcessId`], { encoding: 'utf8', windowsHide: true }) : (() => { try { return execFileSync('pgrep', ['-P', String(pid)], { encoding: 'utf8' }) } catch { return '' } })()).split(/\s+/).filter(Boolean).map(Number)

async function bytes() {
  const line = (id, method, params) => JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n', D = join(dir, 'a.csv')
  let text = line(1, 'initialize', { capabilities: {}, clientInfo: { name: 'é' } }) + '{"jsonrpc":"2.0","method":"notifications/initialized"}\n\n  \nnot json\n{"id":null}\n\u001erest\n' + line(2, 'tools/list')
  for (let i = 3; i < 120; i++) text += line(i, 'tools/call', { name: i % 3 ? 'redraw' : 'draw', arguments: { data: i % 2 ? D : 'näme,n\nü€😀,1\n"\\ \u001e done",2', spec: i % 2 ? 'bar x=n y=name' : 'bar x=n y=näme' } })
  const many = 'x,y\n' + Array.from({ length: 150000 }, (_, i) => `${i},${i * 7919 % 100003}`).join('\n')
  text += line(120, 'tools/call', { name: 'redraw', arguments: { data: many, spec: 'dot x=x y=y' } }) + line(121, 'nope') + Array.from({ length: 9 }, (_, i) => line(200 + i, 'resources/read', { uri: 'ui://etch/view' })).join('') + '{"jsonrpc":"2.0","id":123,"method":"ping"}'
  const all = more => new Promise(done => { const r = room(), c = spawn(r.exe, ['mcp'], { cwd: dir, env: envOf(r, more), stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true }), out = []; c.stdin.on('error', () => {}); c.stdout.on('data', d => out.push(d)); c.on('close', code => done({ out: Buffer.concat(out).toString().replace(/room\d+/g, 'room').split('\n'), code })); c.stdin.end(text) })
  const [one, two] = await Promise.all([all({ ETCH_NO_SWITCH: '1' }), all({})]), size = one.out.join('\n').length / 1e6
  check(`the same ${size.toFixed(1)} MB with and without the starter, but for the greeting`, size > 2 && one.code === 0 && two.code === 0 && one.out.slice(1).join('\n') === two.out.slice(1).join('\n'), `${one.code} ${two.code} ${one.out.length} ${two.out.length} ${size}`)
  check('only behind a starter are changes of the tools announced', /"tools":\{\}/.test(one.out[0]) && /"tools":\{"listChanged":true\}/.test(two.out[0]), two.out[0])
}

async function change() {
  const r = room(), c = await new Chat(r).open('some-app'), first = await c.draw(), name = /#\w+/.exec(first.content[0].text)[0], [pid] = children(c.child.pid)
  check('the chat draws', drawn(first) && !!pid, JSON.stringify(first))
  put(r); const t = performance.now(), b = await c.draw('sort=-n', name), took = performance.now() - t
  check('after a change the new server draws, and changes a picture by its name', drawn(b) && children(c.child.pid).length === 2 && await tookOver(c, 1), JSON.stringify(b) + c.log)
  check('nothing is announced while the tools are the same', c.news() === 0 && c.lines.length === 3, JSON.stringify(c.lines).slice(0, 300))
  await c.draw(); await c.draw()
  check('the old server goes after three calls', await until(() => children(c.child.pid).length === 1 && !runs(pid)), children(c.child.pid))
  put(r, '2 other well'); const s = await c.draw()
  check('a version with other tools hears how the chat was opened', s.stand === '2' && s.opened === 'some-app' && c.news() === 1, JSON.stringify(s))
  put(r); check('and back again', drawn(await c.draw()) && c.news() === 2)
  renameSync(r.exe, r.exe + 'x'); check('without a file for a moment the chat goes on', drawn(await c.draw())); renameSync(r.exe + 'x', r.exe)
  put(r); const many = await Promise.all(Array.from({ length: 60 }, (_, i) => i % 2 ? c.draw() : c.ask('ping')))
  check('60 lines at once over a change: each answered once and in order', many.every((m, i) => i % 2 ? drawn(m) : JSON.stringify(m) === '{}') && c.lines.filter(m => m.id).map(m => m.id).every((id, i) => id === i + 1))
  const left = children(c.child.pid)
  check('closing the chat ends all of it', await c.close() === 0 && await until(() => !left.some(runs)), left)
  return took
}

/** Versions that aren't ready never reach the chat. */
const unready = () => Promise.all([['garbage', "isn't a whole program"], ['cut', "isn't a whole program"], ['2 other ends', 'it ended'], ['2 other silent', 'it took too long'], ['2 other foreign', 'it speaks another way'], ['2 other refuses', 'it refused']].map(async ([words, why]) => {
  const r = room(), c = await new Chat(r).open(), a = await c.draw(), was = children(c.child.pid)
  put(r, words); const b = await c.draw(), d = await c.draw()
  check(`a version that isn't ready (${words}): the old one goes on`, drawn(a) && drawn(b) && drawn(d) && children(c.child.pid).join() === was.join() && c.news() === 0, c.log)
  await until(() => c.log.includes('goes on'), 2000)
  check(`the log says why, once (${words})`, c.log.includes(why) && c.log.split('goes on').length === 2, c.log)
  put(r); await c.draw(); check(`a good one after it is taken (${words})`, await tookOver(c, 1), c.log)
  await c.close()
}))

/** Versions that are ready but fail at a real call. */
async function failing() {
  const wrong = async (words, wait) => {
    const r = room(), c = await new Chat(r).open(), was = children(c.child.pid); await c.draw()
    put(r, words); const t = Date.now(), b = await c.draw(), took = Date.now() - t
    check(`a new version that fails at its first call (${words}): the one before it answers that call`, drawn(b) && children(c.child.pid).join() === was.join(), JSON.stringify(b) + c.log)
    check(`it isn't tried again, and the tools are announced back (${words})`, drawn(await c.draw()) && await tookOver(c, 1) && c.news() === 2 && took < wait, `${took} ${c.news()} ${c.log}`)
    put(r); check(`the next version is (${words})`, drawn(await c.draw()) && await tookOver(c, 2), c.log)
    await c.close()
  }
  const later = async () => {
    const r = room(), c = await new Chat(r).open(); await c.draw(); put(r, '2 other later')
    for (let i = 0; i < 4; i++) await c.draw()
    const five = await c.draw(), six = await c.draw()
    check('one that breaks off later says so, and the chat goes on', five?.broken === '2' && six?.stand === '2' && six.opened === 'me', JSON.stringify([five, six]) + c.log)
    await c.close()
  }
  const half = async () => {
    const r = room(), c = await new Chat(r).open(); put(r, '2 other half')
    check('half an answer can’t be taken back, so the chat closes', await c.draw() === null && await c.closed === 1, c.log)
  }
  const killed = async () => {
    const r = room(), c = await new Chat(r).open(); await c.draw(); const [pid] = children(c.child.pid)
    process.kill(pid, 'SIGKILL'); await until(() => !runs(pid))
    check('a server that is gone between two calls is started anew', drawn(await c.draw()) && children(c.child.pid)[0] !== pid, c.log)
    // Put an end to it in the middle of a call.
    const [now] = children(c.child.pid), big = 'x,y\n' + Array.from({ length: 400000 }, (_, i) => `${i},${i * 7919 % 100003}`).join('\n'), slow = c.draw('dot x=x y=y', big)
    await sleep(250); process.kill(now, 'SIGKILL'); const got = await slow
    check('a call that Etch broke off at gets an answer that says so', got?.isError && /broke off/.test(got.content[0].text), JSON.stringify(got)?.slice(0, 300) + c.log)
    check('and the next one is drawn', drawn(await c.draw()), c.log)
    await c.close()
  }
  await Promise.all([wrong('2 other breaks', 5000), wrong('2 other stuck', 70000), later(), half(), killed()])
}

/** Chats of one person that are all busy when a new version comes. */
async function crowd() {
  const r = room(), all = await Promise.all(Array.from({ length: 5 }, () => new Chat(r).open())), when = []
  await Promise.all(all.map(c => c.draw())); put(r)
  let fine = true
  await Promise.all(all.map(async c => { for (let i = 0; i < 80 && !/took over/.test(c.log); i++) { fine &&= drawn(await c.draw()); if (/took over/.test(c.log)) when.push(performance.now()); await sleep(150) } }))
  const gaps = when.map((t, i) => i ? t - when[i - 1] : 9999)
  check('five busy chats change one after the other, and every call is answered', fine && when.length === 5 && gaps.every(g => g > 700), gaps + ' ' + fine)
  await Promise.all(all.map(c => c.close()))
}

async function ends() {
  const off = room(), c = await new Chat(off, { ETCH_NO_SWITCH: '1' }).open(); await c.draw(); put(off, '2 other well')
  check('ETCH_NO_SWITCH: one process, and the version stays', drawn(await c.draw()) && children(c.child.pid).length === 0); await c.close()
  // Only on Windows does the starter see to it for any program. Elsewhere Etch does it itself, see below.
  for (const words of win ? ['2 other well', '2 other stuck'] : ['2 other well']) {
    const r = room(), k = await new Chat(r).open(); await k.draw(); put(r, words); const asked = k.draw(); if (words.endsWith('well')) await asked; else await until(() => /took over/.test(k.log))
    const both = children(k.child.pid); await sleep(150); k.child.kill('SIGKILL')
    check(`a chat that is ended by force leaves nothing running (${words})`, both.length === 2 && await until(() => !both.some(runs)), both); for (const p of both) if (runs(p)) process.kill(p, 'SIGKILL')
  }
}

/** The same in the middle of a drawing that takes its time. */
async function busy() {
  const many = 'x,y\n' + Array.from({ length: 150000 }, (_, i) => `${i},${i * 7919 % 100003}`).join('\n'), one = await new Chat(room()).open(), t = performance.now()
  await one.draw('dot x=x y=y', many); const long = performance.now() - t; await one.close()
  const k = await new Chat(room()).open(), [pid] = children(k.child.pid); k.draw('dot x=x y=y', many); await sleep(long * 0.4)
  const there = runs(pid), from = performance.now(); k.child.kill('SIGKILL'); const gone = await until(() => !runs(pid), long * 0.6), after = performance.now() - from
  check(`a server that is busy for ${long.toFixed(0)} ms ends soon after its starter`, there && gone && long > 2000 && after < 1000, `${there} ${gone} ${after}`)
}

/** Calls as earlier descriptions taught them, which an open chat goes on sending. */
async function old() {
  const c = await new Chat(room()).open(), text = 'day,shop,sales\n2026-01-01,Mill,3\n2026-01-02,Mill,5\n2026-01-01,Quay,4\n2026-01-02,Quay,2'
  const calls = [['draw', { data: 'a.csv', spec: '' }], ['draw', { data: text, spec: 'line x=day y=sales color=shop' }], ['draw', { data: text, spec: 'facts' }], ['draw', { data: 'App -> API: POST /login\nAPI -> App: 200', spec: 'links arrow rail label=label' }], ['draw', { data: text, spec: '"Quay lost half" "From 4 to **2**"\nbar x=shop y=sum(sales)\npart "By day" "Both"\nline x=day y=sales color=shop\nfoot "Two days"' }], ['redraw', { data: 'a.csv', spec: 'bar x=n y=name' }], ['redraw', { data: 'a.csv', spec: 'bar x=n y=name', only: '`name`="x"' }], ['guide', {}], ['guide', { about: 'charts' }], ['guide', { about: 'drawing' }]]
  for (const [name, args] of calls) { const r = await c.call(name, args); check(`still answered: ${name} ${JSON.stringify(args).slice(0, 80)}`, r && !r.isError && !/WRONG/.test(r.content?.[0]?.text ?? '') && (name !== 'redraw' || r.structuredContent.wide.length > 0), JSON.stringify(r)?.slice(0, 300)) }
  // A page that reads another format gets a page that reads this one.
  const page = (await c.call('redraw', { data: 'a.csv', spec: 'bar x=n y=name', only: '`name`="x"', format: 999 })).structuredContent.page
  check('a page of another format gets a whole page with its picture', /^<!doctype html>/.test(page) && JSON.parse(/id="picture">(.*?)<\/script>/s.exec(page)[1]).wide.length > 0)
  check('and one of this format a drawing', !!(await c.call('redraw', { data: 'a.csv', spec: 'bar x=n y=name', format: 1 })).structuredContent.wide)
  await c.close()
}

/** The agent gets its picture before and after a change, and no browser, profile or registry key is left. */
async function pictures() {
  const r = room(), temp = join(r.at, 'temp'); mkdirSync(temp)
  const c = await new Chat(r, { ETCH_BROWSER: process.env.ETCH_BROWSER ?? '', STAND_KEEPER: etch, TEMP: temp, TMP: temp, TMPDIR: temp }).open('claude-code')
  const seen = m => drawn(m) && m.content.some(p => p.type === 'image'), profiles = () => readdirSync(temp).filter(f => f.startsWith('etch-browser-')), names = new Set()
  const look = async what => { await sleep(1500); const m = await c.draw(); profiles().forEach(p => names.add(p)); check(`the agent sees the picture ${what}`, seen(m), JSON.stringify(m)?.slice(0, 200) + c.log) }
  await c.draw(); await look('before a change')
  put(r); await look('right after it'); await look('and later')
  check('the browser of the server in reserve is let go', await until(() => profiles().length === 1, 20000), profiles())
  put(r, '2 other breaks'); await look('when the version before has to come back')
  await c.close()
  check('no profile is left', names.size >= 2 && await until(() => !profiles().length, 40000), [...names] + ' | ' + profiles())
  if (win) for (const who of ['Google\\Chrome', 'BraveSoftware\\Brave-Browser', 'Chromium']) { let keys = ''; try { keys = execFileSync('reg', ['query', `HKCU\\Software\\${who}\\PreferenceMACs`], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }) } catch {} check('and no key: ' + who, ![...names].some(p => keys.includes(p)), keys) }
}

async function time() {
  const up = [[], []], took = [[], []], each = [{ ETCH_NO_SWITCH: '1' }, {}], r = room(), mid = a => a.sort((x, y) => x - y)[a.length >> 1]
  for (let i = 0; i < 8; i++) for (const k of i % 2 ? [0, 1] : [1, 0]) { const t = performance.now(), c = await new Chat(r, each[k]).open(); up[k].push(performance.now() - t); await c.close() }
  const [a, b] = [await new Chat(r, each[0]).open(), await new Chat(r, each[1]).open()]
  for (let i = 0; i < 300; i++) for (const k of i % 2 ? [0, 1] : [1, 0]) { const t = performance.now(); await [a, b][k].draw(); took[k].push(performance.now() - t) }
  await a.close(); await b.close()
  console.log(`opening a chat: ${mid(up[0]).toFixed(0)} ms alone, ${mid(up[1]).toFixed(0)} ms with the starter; a small chart: ${mid(took[0]).toFixed(2)} and ${mid(took[1]).toFixed(2)} ms`)
}

try {
  if (process.argv[4] === 'browser') await pictures()
  else {
    await time()
    const slow = failing(); await bytes(); const took = await change(); await unready(); await ends(); await busy(); await old(); await crowd(); await slow
    console.log(`the call that goes over to a new version: ${took.toFixed(0)} ms`)
  }
} finally {
  for (const c of chats) if (c.code === undefined) c.child.kill('SIGKILL')
  await sleep(700); rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
}
console.log(bad ? `switch: ${bad} failed, ${good} good` : `switch: all ${good} good`)
process.exit(bad ? 1 : 0)
