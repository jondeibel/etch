// `bun page/check/files.mjs EXE` : Etch writes only where nothing of anybody else's is lost. Files that can't be read, are held open, were changed or never were Etch's stay to the last byte, through `save` as on the command line.
import { spawn, spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline'
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir, userInfo } from 'node:os'
import { dirname, join } from 'node:path'
import { CHROME } from './chrome.mjs'
const exe = process.argv[2]; if (!exe) { console.log('bun page/check/files.mjs EXE'); process.exit(2) }
const win = process.platform === 'win32', work = mkdtempSync(join(tmpdir(), 'etch-files-')).replace(/\\/g, '/'), project = work + '/project', bad = []
const ok = (well, why) => { if (!well) { bad.push(why); console.log('FAIL  ' + why) } }
const env = { ...process.env, LOCALAPPDATA: work + '/home', XDG_CACHE_HOME: work + '/home', ETCH_NO_UPDATE: '1', ETCH_NO_SWITCH: '1', T3CODE_CLI_PATH: '', T3CODE_DESKTOP_HOST_SCOPE: '', T3CODE_THREAD_ID: '' }
mkdirSync(project)
writeFileSync(project + '/a.csv', 'k,n\na,1\nb,3\nc,2\n')
const BAR = 'bar y=k x=n'
const run = (file, more = [], e = {}) => { const r = spawnSync(exe, ['a.csv', BAR, '-o', file, ...more], { cwd: project, encoding: 'utf8', env: { ...env, ...e }, windowsHide: true }); return { code: r.status, out: r.stdout, err: r.stderr } }
const p = spawn(exe, ['mcp'], { cwd: project, stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true, env }), wait = new Map(); let id = 0
createInterface({ input: p.stdout }).on('line', l => { const m = JSON.parse(l); wait.get(m.id)?.(m); wait.delete(m.id) })
const ask = (method, params) => new Promise(r => { wait.set(++id, r); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n') })
await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'claude-code', version: '1' } })
const save = async (file, spec = BAR) => { const r = (await ask('tools/call', { name: 'save', arguments: { data: 'a.csv', spec, file, size: '640x360' } })).result; return { text: r.content[0].text, bad: !!r.isError } }

ok(!(await save('own.png')).bad, 'a new file')
const own = readFileSync(project + '/own.png'), photo = Buffer.concat([own.subarray(0, 33), Buffer.from('a holiday by the sea')])
const drawnOn = Buffer.concat([own.subarray(0, own.length - 40), Buffer.from([1, 2, 3]), own.subarray(own.length - 37)])
/** Nothing may be written there, by `save` or by `-o`, and the file and its folder stay as they are. */
async function stays(name, bytes, want, { shut = () => {}, open = () => {} } = {}) {
  const at = `${project}/${name}`; if (bytes) writeFileSync(at, bytes)
  const before = readdirSync(project).join(); await shut(at)
  const s = await save(name), c = run(name)
  await open(at)
  ok(s.bad && want.test(s.text), `${name}: save says ${s.text.slice(0, 260)}`); ok(c.code !== 0 && want.test(c.err), `${name}: the command line says ${c.code} ${c.err.slice(0, 260)}`)
  ok(readFileSync(at).equals(bytes), `${name} was changed`); ok(readdirSync(project).join() === before, `${name}: something else is in the folder now: ${readdirSync(project)}`)
}
const me = userInfo().username, icacls = (...a) => spawnSync('icacls', a, { windowsHide: true })
await stays('noread.png', photo, /can't be read .*can't tell/, win ? { shut: at => icacls(at, '/deny', `${me}:(RD)`), open: at => icacls(at, '/remove:d', me) } : { shut: at => chmodSync(at, 0), open: at => chmodSync(at, 0o600) })
await stays('photo.png', photo, /is there already and isn't a picture as Etch wrote it/)
await stays('drawn-on.png', drawnOn, /is there already and isn't a picture as Etch wrote it/)
if (win) {
  // Another program has it: nobody else may read it, or it may be read but not taken away.
  let holder
  const held = share => ({ shut: at => new Promise(r => { holder = spawn('powershell', ['-NoProfile', '-Command', `$f=[IO.File]::Open('${at}','Open','Read','${share}');'held';[Console]::In.ReadLine()|Out-Null;$f.Close()`], { windowsHide: true, stdio: ['pipe', 'pipe', 'inherit'] }); holder.stdout.once('data', r) }), open: () => new Promise(r => { holder.once('exit', r); holder.stdin.end('\n') }) })
  await stays('held.png', photo, /can't be read .*can't tell/, held('None'))
  await stays('viewed.png', own, /couldn't write .*Close whatever has it open/, held('Read'))
}
let link = true; try { symlinkSync(project + '/photo.png', project + '/link.png'); symlinkSync(project + '/gone.png', project + '/lost.png') } catch { link = false; console.log('Links: not tried, since this account may not make them.') }
if (link) { ok((await save('link.png')).bad && readFileSync(project + '/photo.png').equals(photo), 'a link to a photo'); ok(/leads nowhere|isn't an ordinary file/.test((await save('lost.png')).text), 'a link that leads nowhere') }
ok(/^Replaced the earlier picture /m.test((await save('own.png')).text), 'its own file is replaced'); copyFileSync(project + '/own.png', project + '/copy.png'); ok(!(await save('copy.png')).bad, 'a copy of its own file')

// Endings that Etch can't write, over a photo and where nothing is.
for (const name of ['x.jpg', 'x.svg', 'x.pdf', 'x', '.png']) {
  writeFileSync(`${project}/${name}`, photo); const r = run(name)
  ok(r.code === 2 && /\.html/.test(r.err) && /\.png/.test(r.err) && readFileSync(`${project}/${name}`).equals(photo), `-o ${name}: ${r.code} ${r.err}`)
}
ok(run('new.gif').code === 2 && !existsSync(project + '/new.gif'), 'a new file with an odd ending')
// Pages: Etch's own are replaced as long as they are as it wrote them, and anything else only when asked.
const theirs = '<!doctype html><title>Our shop</title>'; writeFileSync(project + '/index.html', theirs)
const no = run('index.html'); ok(no.code === 1 && /isn't one of Etch's pages.*--replace/.test(no.err) && readFileSync(project + '/index.html', 'utf8') === theirs, `a page of somebody else: ${no.err}`)
ok(run('index.html', ['--replace']).code === 0 && /name="generator" content="Etch"/.test(readFileSync(project + '/index.html', 'utf8')), '--replace')
ok(run('index.html').code === 0, 'its own page again')
const page = readFileSync(project + '/index.html', 'utf8'), changed = /began as a page of Etch's, but it was changed.*--replace/
for (const [name, text, want] of [['worked-on.html', page.replace('</title>', ' for Ann</title>'), changed], ['added.html', page + '<!-- mine -->', changed], ['earlier.html', page.replace(/<meta name="etch-sum".*\n/, ''), changed], ['tag.html', '<!doctype html><head>\n<meta name="generator" content="Etch">\n<title>Our shop</title>', changed]]) {
  writeFileSync(`${project}/${name}`, text); const r = run(name); ok(r.code === 1 && want.test(r.err) && readFileSync(`${project}/${name}`, 'utf8') === text, `${name}: ${r.code} ${r.err}`) }
writeFileSync(project + '/git.html', page.replace(/\r?\n/g, '\r\n')); ok(run('git.html').code === 0, 'its own page with other line ends')
// What a write that was cut off left goes at the next save, but only what is Etch's and nobody is writing.
const gone = spawnSync(process.execPath, ['-e', '0'], { windowsHide: true }).pid, half = (name, pid, n) => `${project}/.${name}.blood-tmp-${pid}-${n}`
const goes = [[half('p.html', gone, 1), page.slice(0, 5000)], [half('p.png', gone, 2), own.subarray(0, own.length - 20)], [half('q.html', gone, 3), '']], stay = [[half('p.html', p.pid, 4), page.slice(0, 5000)], [half('notes.txt', gone, 5), 'mine'], [half('p.html', gone, 6), 'a page of mine'], [half('p.png', gone, 7), Buffer.from('a holiday')]]
for (const [f, b] of [...goes, ...stay]) writeFileSync(f, b)
ok(run('p.html').code === 0, 'a page beside halves'); for (let k = 0; k < 50 && goes.some(([f]) => existsSync(f)); k++) await new Promise(r => setTimeout(r, 100))
for (const [f] of goes) ok(!existsSync(f), `${f} stays behind`); for (const [f, b] of stay) ok(existsSync(f) && readFileSync(f).equals(Buffer.from(b)), `${f} was taken`)
for (const [f] of stay) rmSync(f, { force: true })
const yes = run('photo.png', ['--replace']); ok(yes.code === 0 && !readFileSync(project + '/photo.png').equals(photo), `--replace for a picture: ${yes.err}`)

// The reply names the whole path, wherever the file went.
const real = f => statSync(f).ino
for (const [name, at] of [['../up.png', work + '/up.png'], ['./sub/../here.png', project + '/here.png']]) {
  mkdirSync(project + '/sub', { recursive: true }); const r = await save(name), said = /^(?:Saved|Replaced the earlier picture) (.+?), \d/m.exec(r.text)?.[1] || ''
  ok(existsSync(at) && !said.includes('..') && existsSync(said) && real(said) === real(at), `${name}: the reply says ${r.text.slice(-300)}`)
}
const c = run('up2.png'); ok(c.out.includes(`Saved ${project}/up2.png,`), `the command line says ${c.out}`)

// A browser that dies the first time is followed by a second one, and only then Etch gives up.
if (existsSync(CHROME)) {
  let r
  if (win) {
    // A program that ends after two seconds stands where the browser should be; meanwhile the folder is led to the real one.
    const folder = work + '/app'; mkdirSync(work + '/fake'); writeFileSync(work + '/ends.js', 'setTimeout(() => process.exit(1), 2000)')
    spawnSync(process.execPath, ['build', '--compile', work + '/ends.js', '--outfile', work + '/fake/chrome.exe'], { windowsHide: true }); ok(existsSync(work + '/fake/chrome.exe'), 'the program that ends')
    symlinkSync(work + '/fake', folder, 'junction')
    const out = [], q = spawn(exe, ['a.csv', BAR, '-o', 'second.png'], { cwd: project, env: { ...env, ETCH_BROWSER: folder + '/chrome.exe' }, windowsHide: true }); q.stderr.on('data', d => out.push(d))
    await new Promise(done => setTimeout(done, 1000)); rmdirSync(folder); symlinkSync(dirname(CHROME), folder, 'junction')
    r = { code: await new Promise(done => q.once('exit', done)), err: out.join('') }; rmdirSync(folder)
  } else {
    const shim = work + '/chrome'; writeFileSync(shim, `#!/bin/sh\nif [ -e "${work}/tried" ]; then exec "${CHROME}" "$@"; fi\ntouch "${work}/tried"\nexit 1\n`); chmodSync(shim, 0o755)
    r = run('second.png', [], { ETCH_BROWSER: shim })
  }
  ok(r.code === 0 && existsSync(project + '/second.png'), `the second browser: ${r.code} ${r.err}`)
}
// What clears up after a crash leaves the browser alone that this very server is just starting, and takes what a dead one left.
const temp = work + '/temp', mine = `${temp}/etch-browser-${p.pid}-${Date.now()}-1`, dead1 = `${temp}/etch-browser-${p.pid}-1000-1`
for (const d of [mine, dead1]) { mkdirSync(d, { recursive: true }); writeFileSync(d + '/etch.txt', '') }
spawnSync(exe, ['keeper', 'sweep', temp, String(p.pid)], { env, windowsHide: true }); ok(existsSync(mine), "the server's own new browser folder was cleared away"); ok(!existsSync(dead1), 'a folder of an earlier program with the same number stays behind')
p.stdin.end(); await new Promise(r => p.once('exit', r))
const none = join(work, win ? 'dead.exe' : 'dead'); copyFileSync(win ? 'C:/Windows/System32/hostname.exe' : '/bin/true', none)
const dead = run('dead.png', [], { ETCH_BROWSER: none }); ok(dead.code === 1 && /twice/.test(dead.err) && !existsSync(project + '/dead.png'), `a browser that always dies: ${dead.code} ${dead.err}`)
rmSync(work, { recursive: true, maxRetries: 20, retryDelay: 100 })
console.log(bad.length ? `${bad.length} faults` : 'Files: nothing of anybody else was touched.'); process.exit(bad.length ? 1 : 0)
