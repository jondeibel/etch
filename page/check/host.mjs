// The real server behind a fake host page that speaks MCP Apps, under T3 Code's page policy: `bun page/check/host.mjs [etch.exe]`.
// Every message between the page and the server goes over the server's own stdin and stdout.
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { browser } from './chrome.mjs'

const at = p => fileURLToPath(new URL('../../' + p, import.meta.url)).replace(/\\/g, '/')
const exe = process.argv[2] || at('out/etch.exe')
mkdirSync(at('out/host'), { recursive: true })
mkdirSync(at('out/shots'), { recursive: true })
writeFileSync(at('out/host/a.csv'), 'name,n\nx,1\ny,2\n')
writeFileSync(at('out/host/b.csv'), 'name,n\nz,3\n')
const ok = (v, what) => { if (!v) throw new Error(what) }
const POLICY = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'"

const run = spawn(exe, ['mcp'], { env: { ...process.env, LOCALAPPDATA: at('out/host') }, stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true })
const waiting = new Map()
let held = '', id = 0
run.stdout.setEncoding('utf8')
run.stdout.on('data', d => { held += d; const l = held.split('\n'); held = l.pop(); for (const s of l) { const m = JSON.parse(s); waiting.get(m.id)?.(m); waiting.delete(m.id) } })
const ask = (method, params) => new Promise(done => { waiting.set(++id, done); run.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n') })
const draw = (data, spec) => ask('tools/call', { name: 'draw', arguments: { data, spec } })
const read = async () => (await ask('resources/read', { uri: 'ui://etch/view' })).result.contents[0].text

/** The host: one sandboxed frame, a log of what the page says, and `server` for tool calls. */
const host = (html, args, theme) => `<!doctype html><meta charset="utf-8"><body style="margin:0;background:${theme === 'dark' ? '#101418' : '#fff'}">
<iframe id="f" sandbox="allow-scripts allow-forms" style="display:block;border:0;width:100%;height:320px;color-scheme:${theme}" srcdoc="${html.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"></iframe>
<script>
const f=document.getElementById('f'),log=[],queue=[],answers={};let heights=[];
const post=m=>f.contentWindow.postMessage({jsonrpc:'2.0',...m},'*');
addEventListener('message',e=>{const m=e.data;if(e.source!==f.contentWindow||!m||m.jsonrpc!=='2.0')return;log.push(m);
 if(m.method==='ui/initialize')post({id:m.id,result:{protocolVersion:'2026-01-26',hostInfo:{name:'fake',version:'1'},hostCapabilities:window.noTools?{}:{serverTools:{}},hostContext:{theme:'${theme}',styles:{variables:${theme === 'dark' ? `{'--color-background-primary':'#101418','--color-text-primary':'#e8eaed','--color-text-secondary':'#9aa0a6'}` : '{}'}},displayMode:'inline',availableDisplayModes:['inline','fullscreen']}}});
 else if(m.method==='ui/notifications/initialized')post({method:'ui/notifications/tool-input',params:{arguments:${JSON.stringify(args).replace(/</g, '\\u003c')}}});
 else if(m.method==='ui/notifications/size-changed'){heights.push(m.params.height);f.style.height=m.params.height+'px'}
 else if(m.method==='tools/call')queue.push(m)});
const said=n=>log.filter(m=>m.method===n).length;
</script>`

const b = await browser()
let failed = 0
async function check(name, run) {
  try { await run(); console.log('ok    ' + name) } catch (e) { failed++; console.log('FAIL  ' + name + '\n      ' + e.message) }
}
async function open(name, html, args, { theme = 'light', width = 728 } = {}) {
  const file = at(`out/host/${name}.html`)
  // The policy goes where T3 Code puts it: right after the doctype.
  writeFileSync(file, host(html.replace('<!doctype html>', `<!doctype html><meta http-equiv="Content-Security-Policy" content="${POLICY}">`), args, theme))
  const t = await b.tab(file, { width, height: 700 })
  await t.until(`said('ui/notifications/size-changed')>0`, 'the page reports its height')
  // Carries tool calls from the page to the real server and back.
  t.calls = []
  t.serve = async () => {
    await t.until('queue.length>0', 'the page calls a tool')
    const m = await t.eval('queue.shift()')
    t.calls.push(m.params)
    const r = await ask('tools/call', m.params)
    await t.eval(`post(${JSON.stringify({ id: m.id, ...(r.error ? { error: r.error } : { result: r.result }) })})`)
    await t.wait(150)
  }
  // The frame is sandboxed, so its document can't be reached from the host page: a world inside the frame is needed.
  t.inside = async code => {
    const { frameTree } = await t.send('Page.getFrameTree')
    const { executionContextId } = await t.send('Page.createIsolatedWorld', { frameId: frameTree.childFrames[0].frame.id })
    const r = await t.send('Runtime.evaluate', { expression: code, contextId: executionContextId, returnByValue: true, awaitPromise: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description)
    return r.result.value
  }
  t.clean = () => ok(!t.errors.length, t.errors.join('\n'))
  return t
}

const A = at('out/host/a.csv'), B = at('out/host/b.csv')
await check('the server says hello, lists and ignores notifications', async () => {
  const hi = await ask('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'check', version: '1' } })
  ok(hi.result.serverInfo.name === 'etch', JSON.stringify(hi))
  run.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n')
  run.stdin.write('garbage\n\n')
  const { tools } = (await ask('tools/list', {})).result
  ok(tools.map(t => t.name).join() === 'draw,guide,redraw', 'tools')
  ok((await ask('ping')).result, 'ping after garbage')
})
const first = await draw(A, 'bar x=n y=name')
await check('a call returns only the check', async () => ok(JSON.stringify(first.result) === JSON.stringify({ content: [{ type: 'text', text: first.result.content[0].text }] }) && /^(OK|WRONG)/.test(first.result.content[0].text), JSON.stringify(first)))
const page = await read()
await check('the page draws under the page policy, greets the host and fits its frame', async () => {
  const t = await open('draw', page, { data: A, spec: 'bar x=n y=name' }, { theme: 'dark' })
  await t.wait(200)
  ok(await t.inside(`document.querySelectorAll('.main .shape').length`) >= 2, 'shapes')
  ok(await t.inside(`getComputedStyle(document.documentElement).getPropertyValue('--surface')`) === 'rgb(16,20,24)', 'host colours')
  ok(await t.inside(`getComputedStyle(document.documentElement).backgroundColor`) === 'rgba(0, 0, 0, 0)', 'transparent')
  const [h, inner] = [await t.eval('f.clientHeight'), await t.inside('Math.ceil(document.body.getBoundingClientRect().height)')]
  ok(h === inner, `frame ${h}, page ${inner}`)
  ok(await t.eval(`queue.length`) === 0, 'its own picture needs no call')
  await t.shot(at('out/shots/host-dark.png'))
  t.clean()
})
await check('an edited spec is redrawn by the server, a failure is said', async () => {
  const t = await open('edit', page, { data: A, spec: 'bar x=n y=name' })
  await t.inside(`document.querySelector('.more button').click()`)
  ok(await t.inside(`document.querySelector('.go').disabled`), 'nothing to run yet')
  await t.inside(`(()=>{const a=document.querySelector('textarea');a.value='dot x=n y=name';a.dispatchEvent(new Event('input'));document.querySelector('.go').click()})()`)
  await t.serve()
  ok(t.calls[0].name === 'redraw' && t.calls[0].arguments.spec === 'dot x=n y=name' && t.calls[0].arguments.data === A, JSON.stringify(t.calls))
  ok(await t.inside(`document.querySelector('textarea').value`) === 'dot x=n y=name', 'keeps the new spec')
  ok(await t.inside(`document.querySelector('.go').disabled`), 'done')
  await t.shot(at('out/shots/host-edit.png'))
  // By hand: a click into the box, typing, Ctrl+Enter, and the caret is still there afterwards.
  const [x, y] = await t.inside(`(()=>{const r=document.querySelector('textarea').getBoundingClientRect();return [r.right-20,r.bottom-8]})()`)
  await t.click(x, y)
  await t.send('Input.insertText', { text: ' size=n' })
  await t.press('Enter', 'Enter', { modifiers: 2 })
  await t.serve()
  ok(t.calls[1].arguments.spec === 'dot x=n y=name size=n', 'Ctrl+Enter: ' + JSON.stringify(t.calls[1]))
  ok(await t.inside(`document.activeElement.tagName+document.activeElement.selectionStart`) === 'TEXTAREA' + 'dot x=n y=name size=n'.length, 'the caret stays')
  await t.inside(`(()=>{const a=document.querySelector('textarea');a.value='area';a.dispatchEvent(new Event('input'));document.querySelector('.go').click()})()`)
  await t.until('queue.length>0')
  await t.eval(`(()=>{const m=queue.shift();post({id:m.id,result:{isError:true,content:[{type:'text',text:'No file there.'}]}})})()`)
  await t.wait(100)
  ok(await t.inside(`document.querySelector('.said').textContent`) === 'No file there.', 'says why')
  ok(await t.inside(`document.querySelectorAll('.main .shape').length`) >= 1, 'keeps the picture')
  t.clean()
})
await check('a wrong guess leaves nothing behind, also when the next picture came first', async () => {
  const wrong = { data: A, spec: 'bar x=nope y=name' }
  await draw(wrong.data, wrong.spec)
  const own = await open('wrong', await read(), wrong)
  await own.wait(200)
  await draw(A, 'bar x=n y=name')
  const late = await open('wrong-late', await read(), wrong)
  await late.serve()
  for (const t of [own, late]) {
    ok((await t.inside('document.body.innerText')).trim() === '', 'says: ' + await t.inside('document.body.innerText'))
    ok(await t.eval('f.clientHeight') <= 2, 'height ' + await t.eval('f.clientHeight'))
    t.clean()
  }
})
await check('two calls at once: the page that got the other picture fetches its own', async () => {
  const [ra, rb] = await Promise.all([draw(A, 'bar x=n y=name'), draw(B, 'dot x=n y=name')])
  ok(ra.result && rb.result, 'both drawn')
  const both = await read()
  const t = await open('swap', both, { data: A, spec: 'bar x=n y=name' })
  await t.serve()
  ok(t.calls[0].arguments.data === A && t.calls[0].arguments.spec === 'bar x=n y=name', 'asked for its own')
  ok(await t.inside(`document.querySelectorAll('.main .shape').length`) >= 1 && !(await t.inside(`document.querySelector('.stage').hidden`)), 'drawn')
  t.clean()
  const u = await open('own', both, { data: B, spec: 'dot x=n y=name' })
  await u.wait(150)
  ok(await u.eval('queue.length') === 0, 'the right one stays quiet')
  const gone = await open('lost', both, { data: A, spec: 'bar x=n y=name' })
  await gone.until('queue.length>0')
  await gone.eval(`post({id:queue.shift().id,error:{code:-32000,message:'closed'}})`)
  await gone.wait(100)
  ok((await gone.inside('document.body.innerText')).includes('couldn’t be loaded'), 'never shows the wrong picture')
})
await check('a file by its short name, and a picture changed by its name, stay when the file is gone', async () => {
  const D = at('out/host/gone.csv'), short = 'out/host/gone.csv'
  writeFileSync(D, 'name,count\nx,1\ny,2\n')
  const calls = [{ data: short, spec: 'bar x=count y=name' }]
  const said = (await draw(short, calls[0].spec)).result.content[0].text
  const pages = [await read()]
  calls.push({ data: /#\w+$/.exec(said)[0], spec: 'sort=-count' })
  ok(/^OK/.test((await draw(calls[1].data, calls[1].spec)).result.content[0].text), 'changed')
  pages.push(await read())
  rmSync(D)
  for (const [i, html] of pages.entries()) {
    const t = await open('gone' + i, html, calls[i])
    await t.wait(150)
    ok(await t.eval('queue.length') === 0, 'asks for nothing: ' + i)
    ok(await t.inside(`document.querySelectorAll('.main .shape').length`) >= 2, 'still there: ' + i)
    t.clean()
  }
})
await check('long inline data is asked for by its tag', async () => {
  const long = 'n\n' + '12345\n'.repeat(60000)
  await draw(long, 'bar x=n y=count()')
  const html = await read(), t = await open('long', html, { data: long, spec: 'bar x=n y=count()' })
  await t.wait(100)
  ok(await t.eval('queue.length') === 0, 'knows its own')
  await t.inside(`document.querySelector('.more button').click()`)
  await t.inside(`(()=>{const a=document.querySelector('textarea');a.value='dot x=n y=count()';a.dispatchEvent(new Event('input'));document.querySelector('.go').click()})()`)
  await t.serve()
  ok(t.calls[0].arguments.data.startsWith('#') && !/^No /.test(await t.inside(`document.querySelector('.said').textContent`)), 'redrawn from the tag')
  t.clean()
})
writeFileSync(at('out/host/c.csv'), 'name,n,m,kind\n' + Array.from({ length: 20 }, (_, i) => `t${i},${i},${i * i},${i % 2 ? 'odd' : 'even'}\n`).join(''))
await check('keep only what was dragged over: the drawing is narrowed, and widened again', async () => {
  const C = at('out/host/c.csv'), spec = 'dot x=n y=m color=kind'
  await draw(C, spec)
  const t = await open('keep', await read(), { data: C, spec })
  const dots = () => t.inside(`document.querySelectorAll('.main circle, .main .shape').length`)
  const before = await dots()
  const [l, u, w, h] = await t.inside(`(()=>{const r=document.querySelector('.stage').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()`)
  const M = (type, x, y, more = {}) => t.send('Input.dispatchMouseEvent', { type, x, y, ...more })
  const [x0, y0, x1, y1] = [l + w * 0.5, u + 4, l + w - 2, u + h - 60]
  await M('mouseMoved', x0, y0); await M('mousePressed', x0, y0, { button: 'left', clickCount: 1 })
  for (let k = 1; k <= 5; k++) await M('mouseMoved', x0 + (x1 - x0) * k / 5, y0 + (y1 - y0) * k / 5, { button: 'left', buttons: 1 })
  await M('mouseReleased', x1, y1, { button: 'left', clickCount: 1 }); await t.wait(80)
  await t.shot(at('out/shots/host-drag.png'))
  await t.inside(`document.querySelector('.tip button.only').click()`)
  await t.serve()
  ok(/`N`>=[\d.]+ and `N`<=[\d.]+/i.test(t.calls[0].arguments.only), JSON.stringify(t.calls))
  await t.wait(500)
  const after = await dots()
  ok(after > 0 && after < before, `${before} dots, then ${after}`)
  await t.shot(at('out/shots/host-kept.png'))
  await t.inside(`document.querySelector('.cut').click()`)
  await t.serve(); await t.wait(500)
  ok(!t.calls[1].arguments.only && await dots() === before, 'all of it again')
  // One colour from the legend can be kept too.
  await t.inside(`document.querySelector('.legend button').click()`)
  await t.inside(`document.querySelector('.cuts button.only').click()`)
  await t.serve(); await t.wait(500)
  ok(/`kind`="(odd|even)"/i.test(t.calls[2].arguments.only) && await dots() < before, JSON.stringify(t.calls[2]))
  t.clean()
})
await check('the theme changes live and the frame follows the width', async () => {
  const t = await open('theme', page, { data: A, spec: 'bar x=n y=name' })
  await t.eval(`post({method:'ui/notifications/host-context-changed',params:{theme:'dark',styles:{variables:{'--color-background-primary':'#000000','--color-text-primary':'#ffffff'}}}})`)
  await t.wait(80)
  ok(await t.inside(`getComputedStyle(document.documentElement).colorScheme`) === 'dark', 'dark')
  await t.size(390); await t.wait(250)
  ok(await t.inside('document.documentElement.scrollWidth') <= 390, 'width')
  ok(await t.eval('f.clientHeight') === await t.inside('Math.ceil(document.body.getBoundingClientRect().height)'), 'height')
  t.clean()
})
await check('the server ends when its input does', async () => {
  const gone = new Promise(r => run.on('exit', r))
  run.stdin.end()
  ok(await gone === 0, 'exit code')
})
await b.close()
run.kill()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
