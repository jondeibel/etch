// A made-up training behind the real server and a fake host, written step by step while the page follows it:
// `bun page/check/feed.mjs [etch.exe] [dark] [width]` leaves pictures of the moves in out/feed.
import { spawn } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { browser } from './chrome.mjs'
export const at = p => fileURLToPath(new URL('../../' + p, import.meta.url)).replace(/\\/g, '/')

/** The server, spoken to over its own stdin and stdout. */
export function server(exe, home) {
  const run = spawn(exe, ['mcp'], { env: { ...process.env, LOCALAPPDATA: home, ETCH_NO_SWITCH: '1' }, stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true }), waiting = new Map()
  let held = '', id = 0
  run.stdout.setEncoding('utf8')
  run.stdout.on('data', d => { held += d; const l = held.split('\n'); held = l.pop(); for (const s of l) { const m = JSON.parse(s); waiting.get(m.id)?.(m); waiting.delete(m.id) } })
  const ask = (method, params) => new Promise(done => { waiting.set(++id, done); run.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n') })
  return { ask, draw: (data, spec) => ask('tools/call', { name: 'draw', arguments: { data, spec } }), page: async () => (await ask('resources/read', { uri: 'ui://etch/view' })).result.contents[0].text, end: () => run.kill() }
}

const shelf = at('out/feed/pages-' + process.pid)
/** A shelf for each process, so that two checks at once don't show each other's pages. */
function shelve() { if (existsSync(shelf)) return; mkdirSync(shelf, { recursive: true }); process.on('exit', () => rmSync(shelf, { recursive: true, force: true })) }
/** The page in a frame of a host that answers it. A tool call waits until "serve" passes it on; "stop" and "tick" put the page's clock in the test's hands. */
export async function watch(b, s, name, html, args, { dark = false, width = 720, height = 640 } = {}) {
  const file = at('out/feed/pages-' + process.pid + '/' + name + '.html'), clock = '<script>window.T=null;{const real=performance.now.bind(performance),raf=requestAnimationFrame.bind(window);performance.now=()=>T??real();window.requestAnimationFrame=f=>raf(t=>f(T??t));window.stop=()=>{T=real()};window.soon=()=>new Promise(d=>raf(()=>raf(d)))}</script>'
  const quoted = html.replace('<body>', () => '<body>' + clock).replace(/&/g, '&amp;').replace(/"/g, '&quot;')
  shelve()
  writeFileSync(file, '<!doctype html><meta charset="utf-8"><body style="margin:0;background:' + (dark ? '#101418' : '#fff') + '"><iframe id="f" style="display:block;border:0;width:100%;height:320px;color-scheme:' + (dark ? 'dark' : 'light') + '" srcdoc="' + quoted + '"></iframe>' + `<script>
const f=document.getElementById('f'),calls=[];let heights=[];
const post=m=>f.contentWindow.postMessage({jsonrpc:'2.0',...m},'*');
addEventListener('message',e=>{const m=e.data;if(!m||m.jsonrpc!=='2.0')return;
 if(m.method==='ui/initialize')post({id:m.id,result:{protocolVersion:'2026-01-26',hostInfo:{name:'fake',version:'1'},hostCapabilities:{serverTools:{}},hostContext:{theme:'${dark ? 'dark' : 'light'}',displayMode:'inline'}}});
 else if(m.method==='ui/notifications/initialized')post({method:'ui/notifications/tool-input',params:{arguments:${JSON.stringify(args).replace(/</g, '\\u003c')}}});
 else if(m.method==='ui/notifications/size-changed'){heights.push(m.params.height);f.style.height=m.params.height+'px'}
 else if(m.method==='tools/call')calls.push(m)});
</script>`)
  const t = await b.tab(file, { width, height, dark })
  t.asked = []
  t.in = code => t.eval('f.contentWindow.eval(' + JSON.stringify(code) + ')')
  t.within = t.in
  t.serve = async () => {
    try { await t.until('calls.length>0', '', 12000) } catch (e) { throw new Error('The page asks for no news, after ' + t.asked.map(a => (a.got && a.got.same ? 'same' : 'news')).join(' ') + '; ' + await t.in('document.querySelector(".live").outerHTML') + ' busy ' + await t.in('!!document.querySelector(".stage[aria-busy]")') + ' ' + t.errors.join()) }
    const m = await t.eval('calls.shift()'), r = await s.ask('tools/call', m.params)
    t.asked.push({ ...m.params.arguments, got: r.result && r.result.structuredContent })
    await t.eval('post(' + JSON.stringify({ id: m.id, ...(r.error ? { error: r.error } : { result: r.result }) }) + ')')
    await t.wait(30)
    return t.asked[t.asked.length - 1]
  }
  t.stop = () => t.in('stop()')
  t.tick = ms => t.in('T+=' + ms + ';soon()')
  t.go = () => t.in('T=null')
  return t
}
