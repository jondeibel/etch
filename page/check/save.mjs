// `bun page/check/save.mjs EXE` : asks the server for picture files the way an agent does, and reads every file back: its exact size, how tall its letters are, what is in it, and what is said when there can't be one.
import { spawn, spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const exe = process.argv[2]; if (!exe) { console.log('bun page/check/save.mjs EXE'); process.exit(2) }
const work = mkdtempSync(join(tmpdir(), 'etch-save-')).replace(/\\/g, '/'), project = work + '/project', bad = []
mkdirSync(project)
const ok = (well, why) => { if (!well) { bad.push(why); console.log('FAIL  ' + why) } }
async function app(env = {}, client = 'claude-code') {
  const p = spawn(exe, ['mcp'], { cwd: project, stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true, env: { ...process.env, LOCALAPPDATA: work + '/home', XDG_CACHE_HOME: work + '/home', ETCH_NO_UPDATE: '1', ETCH_NO_SWITCH: '1', T3CODE_CLI_PATH: '', T3CODE_DESKTOP_HOST_SCOPE: '', T3CODE_THREAD_ID: '', ...env } })
  const wait = new Map(); let id = 0
  createInterface({ input: p.stdout }).on('line', l => { const m = JSON.parse(l); wait.get(m.id)?.(m); wait.delete(m.id) })
  const ask = (method, params = {}) => new Promise(r => { wait.set(++id, r); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n') })
  await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: client, version: '1' } })
  const call = async (name, args) => { const r = (await ask('tools/call', { name, arguments: args })).result, c = r?.content || []; return { text: c[0]?.text || JSON.stringify(r), bad: !!r?.isError, image: c.some(q => q.type === 'image'), words: c.slice(1).map(q => q.text || '').join(' ') } }
  return { ask, call, end: () => new Promise(r => { p.on('exit', r); p.stdin.end() }) }
}
// What a PNG says about itself, and which parts it has.
const png = f => { const b = readFileSync(f), parts = []; for (let i = 8; i < b.length;) { const n = b.readUInt32BE(i); parts.push([b.toString('latin1', i + 4, i + 8), n < 200 ? b.toString('latin1', i + 8, i + 8 + n) : '']); i += n + 12 } return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), parts } }
const days = 'day,shop,sold,secret\n' + Array.from({ length: 24 }, (_, i) => ['Dale', 'Mill'].map((s, k) => `2025-${String(1 + i % 12).padStart(2, '0')}-0${1 + Math.floor(i / 12)},${s},${40 + (i * 7 + k * 11) % 30},hush${i}`).join('\n')).join('\n') + '\n'
writeFileSync(project + '/shops.csv', days)
const names = 'who,n\n' + Array.from({ length: 30 }, (_, i) => `Person ${i + 1},${90 - i}`).join('\n') + '\n'
const a = await app()
const LINE = 'line x=bin(day,month) y=sum(sold) color=shop'
for (const [data, spec, size, dark] of [['shops.csv', LINE, '1200x630'], ['shops.csv', LINE, '1080x1080', true], ['shops.csv', LINE, '1080x1920'], ['shops.csv', LINE, '3840x2160'], ['shops.csv', LINE, '640x360'], ['shops.csv', LINE, 800], ['shops.csv', LINE, undefined], ['shops.csv', LINE, '1501x701'],
  [names, 'bar y=who x=n', '1200x1600'], [names, 'bar y=who x=n', '1200x630', true], ['Browser -> API: POST /login\nAPI -> Store: read\nStore -> API: row\nAPI -> Browser: 200\n', '', '1600x900'], ['shops.csv', '"Sales" "Both shops"\nstat "{sum(sold)}" "Sold"\n' + LINE + '\npart "By shop"\nbar y=shop x=sum(sold)', '1200x1500'], ['shops.csv', 'step "First" "Dale"\nbar x=shop y=sum(sold) where shop=Dale\nstep "Then" "Both"\nbar x=shop y=sum(sold)', '1000x700']]) {
  const file = `t${bad.length}${Math.round(performance.now())}.png`, r = await a.call('save', { data, spec, file, ...size && { size }, ...dark && { dark } }), at = `${size || 'no size'} of ${(spec || data).split('\n')[0].slice(0, 40)}`
  ok(!r.bad && existsSync(join(project, file)), `${at}: no file. ${r.text.slice(-300)}`); if (!existsSync(join(project, file))) continue
  const q = png(join(project, file)), [w, h] = String(size || 1440).split('x').map(Number)
  ok(q.w === w && (!h || q.h === h), `${at}: the file has ${q.w} x ${q.h}`)
  ok(r.text.includes(`${project}/${file}, ${q.w} x ${q.h} pixels, ${dark ? 'dark' : 'light'}`), `${at}: the reply says something else`)
  ok(r.image && !/The person sees the picture|file:/.test(r.text), `${at}: the reply isn't about a file`)
  // Nothing of the data is in the file but what can be seen.
  ok(q.parts.every(([n]) => ['IHDR', 'tEXt', 'sRGB', 'sBIT', 'pHYs', 'IDAT', 'IEND'].includes(n)) && /^Software\0Etch,Etch\0[0-9a-f]{32}$/.test(q.parts.filter(([n]) => n === 'tEXt').map(p => p[1]).join()), `${at}: more in the file than a picture: ${JSON.stringify(q.parts.filter(p => p[0] !== 'IDAT')).slice(0, 200)}`)
  ok(!/its foot is cut off/.test(r.text), `${at}: cut off`)
}
// A picture that was drawn before is saved by its name, and Etch's own file may be replaced.
const d = await a.call('draw', { data: 'shops.csv', spec: LINE }), id = /Picture (#\w+)/.exec(d.text)[1]
ok(/^Saved /m.test((await a.call('save', { data: id, file: 'own.png', size: '900x500' })).text), 'a picture by its name')
ok(/^Replaced the earlier picture /m.test((await a.call('save', { data: id, spec: 'thick=4', file: 'own', size: '900x500', dark: true })).text), 'its own file again')
// Anybody else's file stays, down to the last byte.
writeFileSync(project + '/theirs.png', readFileSync(project + '/own.png').subarray(0, 33).toString('latin1') + 'holiday', 'latin1'); const was = readFileSync(project + '/theirs.png')
const no = await a.call('save', { data: id, file: 'theirs.png' }); ok(no.bad && /is there already/.test(no.text) && readFileSync(project + '/theirs.png').equals(was), 'a file of somebody else was touched')
const cli = spawnSync(exe, [project + '/shops.csv', LINE, '-o', project + '/theirs.png'], { encoding: 'utf8' }); ok(cli.status === 1 && /is there already/.test(cli.stderr) && readFileSync(project + '/theirs.png').equals(was), 'the command line replaced a file of somebody else')
for (const [args, want] of [[{ file: 'x.svg' }, /PNG/], [{ file: 'x.png', size: 'big' }, /isn't one/], [{ file: 'x.png', size: '90000x20' }, /too/], [{ file: 'nowhere/deep/x.png' }, /no folder/], [{ file: 'x.png', spec: 'facts' }, /nothing to save/], [{ file: 'x.png', spec: 'bar y=nope x=sold', data: 'shops.csv' }, /WRONG/]]) { const r = await a.call('save', { data: id, ...args }); ok(r.bad && want.test(r.text) && !existsSync(project + '/x.png'), `${JSON.stringify(args)}: ${r.text.slice(0, 200)}`) }
await a.end()
// Without a browser the reply says what to do, in an app that shows pictures as in one that doesn't.
for (const client of ['claude-code', 'some-app']) { const n = await app({ ETCH_BROWSER: 'off' }, client), r = await n.call('save', { data: 'shops.csv', spec: LINE, file: 'none.png' }); ok(r.bad && /No picture file was written: ETCH_BROWSER is set to `off`/.test(r.text) && !existsSync(project + '/none.png'), 'without a browser: ' + r.text.slice(-300)); await n.end() }
const o = await app({}, 'some-app'), r = await o.call('save', { data: 'shops.csv', spec: LINE, file: 'words.png' }); ok(!r.bad && !r.image && /^Saved /m.test(r.text), 'an app that gets words only'); await o.end()
rmSync(work, { recursive: true, maxRetries: 20, retryDelay: 100 })
console.log(bad.length ? `${bad.length} faults` : 'Picture files: all as asked.'); process.exit(bad.length ? 1 : 0)
