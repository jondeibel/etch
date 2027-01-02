// Live pictures against the real server, with files that grow while the page looks on: `bun page/check/live.mjs [etch.exe]`.
import { appendFileSync, mkdirSync, rmSync, writeFileSync, unlinkSync } from 'node:fs'
import { browser } from './chrome.mjs'
import { at, server, watch } from './feed.mjs'

const exe = process.argv[2] || at('out/etch.exe'), home = at('out/feed/' + process.pid)
mkdirSync(home, { recursive: true })
const ok = (v, what) => { if (!v) throw new Error(what) }
const is = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`) }
const loss = (k, i) => +(3 / (1 + i * k / 10) + 0.2).toFixed(4)
const rows = (k, from, to) => { let t = ''; for (let i = from; i <= to; i++) t += JSON.stringify({ step: i * 100, loss: loss(k, i), acc: +(i * k / 100).toFixed(3) }) + '\n'; return t }
const CHIP = `document.querySelector('.live').innerText`, STATE = `document.querySelector('.live').dataset.state`
/** Whether the rest is faded, and what the tooltip starts with. */
const PIN = `[+(document.querySelector('.main').style.opacity||1)<0.6,(document.querySelector('.tip.on')||{}).innerText||'']`
const QUIET = `!document.querySelector('.stage[aria-busy]')`
const NAMES = `[...document.querySelectorAll('.stage text')].filter(t=>/^(a|b|c|ab)  /.test(t.textContent)).map(t=>t.textContent).sort()`
/** Everything drawn, for a look at whether two pictures are the same one. */
const DRAWN = `[...document.querySelectorAll('.stage text,.stage path')].filter(e=>!e.closest('.heads,.over,defs')).map(e=>(e.textContent||e.getAttribute('d')).replace(/\\d+\\.\\d+/g,v=>(+v).toFixed(0))+'@'+(+e.getAttribute('x')||0).toFixed(0)+' '+(e.getAttribute('stroke')||'')+' '+(e.getAttribute('fill')||'')).sort().join('\\n')`

const tests = []
const test = (name, run) => tests.push({ name, run })
const open = []
/** Answers the page until there is something new. */
async function news(t) { for (;;) { const g = await t.serve(); if (!g.got || !g.got.same) return g } }
/** Waits until the picture has stopped moving, with this name in it. New data glides in for up to a second and a half, and a busy computer draws the last of it later than that. */
async function landed(t, name = '') { await t.wait(100); const now = `${QUIET}&&(${JSON.stringify(name)}===''||${NAMES}.includes(${JSON.stringify(name)}))`; try { await t.until('f.contentWindow.eval(' + JSON.stringify(now) + ')', name, 12000) } catch (e) { if (!/^Never happened/.test(e.message)) throw e } }
/** A folder with two runs in it and a page that follows them. */
async function start(name, spec, how = {}) {
  const d = `${home}/${name}`; mkdirSync(d, { recursive: true })
  writeFileSync(`${d}/a.jsonl`, rows(1, 1, 20)); writeFileSync(`${d}/b.jsonl`, rows(2, 1, 12))
  const s = server(exe, d), args = { data: how.data ? how.data(d) : `${d}/*.jsonl`, spec }
  const r = await s.draw(args.data, spec)
  if (r.result.isError) throw new Error(r.result.content[0].text)
  // A browser each, since a tab that isn't in front draws no frames.
  const b = await browser(), t = await watch(b, s, name, await s.page(), args, how)
  open.push(() => { s.end(); return b.close() })
  /** What a page opened now would show. */
  const afresh = async () => {
    await s.draw(args.data, spec)
    const c = await browser(), q = await watch(c, s, name + '-afresh', await s.page(), args, how)
    await q.wait(400)
    const out = await q.in(DRAWN)
    await c.close()
    return out.split('\n')
  }
  return { d, s, t, afresh, said: r.result.content[0].text, end: async () => { if (t.errors.length) throw new Error(t.errors.join('\n')) } }
}

test('an unchanged file costs a word, and a changed one moves the picture', async () => {
  const { d, t, said, afresh, end } = await start('grow', 'line x=step y=loss color=file live')
  ok(said.includes('no need to draw it again'), said)
  const first = await t.serve()
  ok(first.got.same && JSON.stringify(first.got).length < 80, 'unchanged: ' + JSON.stringify(first.got).slice(0, 200))
  is(await t.in(STATE), 'on', 'chip')
  is(await t.in(NAMES), ['a  ' + loss(1, 20).toFixed(4), 'b  ' + loss(2, 12).toFixed(4)], 'names')
  appendFileSync(`${d}/a.jsonl`, rows(1, 21, 24)); appendFileSync(`${d}/b.jsonl`, rows(2, 13, 14))
  await t.stop()
  ok((await t.serve()).got.wide, 'news'); await t.in('soon()')
  const box = `[...document.querySelectorAll('.stage text')].find(t=>/^(1,000|1K)$/.test(t.textContent))?.getAttribute('x')`
  const x0 = +await t.in(box)
  await t.tick(200); await t.tick(100)
  const x1 = +await t.in(box)
  ok(await t.in('!(' + QUIET + ')'), 'on its way')
  is(await t.in(`document.querySelectorAll('.heads g').length`), 2, 'a dot at each growing tip')
  await t.tick(5000)
  const x2 = +await t.in(box)
  ok(x0 > x1 && x1 > x2, `the scale moves on: ${x0} ${x1} ${x2}`)
  ok(await t.in(QUIET), 'landed')
  is(await t.in(NAMES), ['a  ' + loss(1, 24).toFixed(4), 'b  ' + loss(2, 14).toFixed(4)], 'the latest values')
  is(await t.in(`document.querySelectorAll('[clip-path]').length`), 0, 'nothing left cut off')
  is((await t.in(DRAWN)).split('\n'), await afresh(), 'the same picture as one drawn at once')
  await end()
})
test('a new run joins in, and the others keep their colours', async () => {
  const { d, t, end } = await start('join', 'line x=step y=loss color=file live')
  // The dot at a tip says which line it belongs to.
  const hue = `Object.fromEntries([...document.querySelectorAll('.heads g')].map(g=>[g.dataset.who.split('/')[2],g.style.color]))`
  appendFileSync(`${d}/a.jsonl`, rows(1, 21, 21)); appendFileSync(`${d}/b.jsonl`, rows(2, 13, 13))
  await news(t); await landed(t, 'a  ' + loss(1, 21).toFixed(4))
  const was = await t.in(hue)
  writeFileSync(`${d}/c.jsonl`, rows(5, 1, 3))
  await news(t); await landed(t, 'c  ' + loss(5, 3).toFixed(4))
  const is_now = await t.in(hue)
  is([is_now.a, is_now.b, Object.keys(is_now).sort()], [was.a, was.b, ['a', 'b', 'c']], 'colours')
  await end()
})
test('half a line waits for its end, and a file that starts over is read afresh', async () => {
  const { d, t, end } = await start('half', 'line x=step y=loss color=file live')
  await t.serve()
  const row = rows(1, 21, 21)
  appendFileSync(`${d}/a.jsonl`, row.slice(0, 20))
  const half = await t.serve()
  ok(!half.got.wide || !JSON.stringify(half.got).includes('2,100'), 'half a line is not a row')
  await t.in(`new Promise(d=>setTimeout(d,1700))`)
  appendFileSync(`${d}/a.jsonl`, row.slice(20))
  await news(t)
  await landed(t, 'a  ' + loss(1, 21).toFixed(4))
  ok((await t.in(NAMES)).includes('a  ' + loss(1, 21).toFixed(4)), 'the whole line: ' + await t.in(NAMES))
  writeFileSync(`${d}/a.jsonl`, rows(1, 1, 3))
  await news(t)
  await landed(t, 'a  ' + loss(1, 3).toFixed(4))
  ok((await t.in(NAMES)).includes('a  ' + loss(1, 3).toFixed(4)), 'started over: ' + await t.in(NAMES))
  await end()
})
test('pause holds it still, going on catches up', async () => {
  const { d, t, end } = await start('pause', 'line x=step y=loss color=file live')
  await t.serve()
  await t.hit('.live')
  is(await t.in(STATE), 'paused', 'paused')
  if (await t.eval('calls.length')) await t.serve()
  await t.wait(1200); is(await t.eval('calls.length'), 0, 'asks nothing more')
  appendFileSync(`${d}/a.jsonl`, rows(1, 21, 22)); await t.wait(1500)
  is(await t.eval('calls.length'), 0, 'asks nothing while paused')
  await t.hit('.live')
  ok((await news(t)).got.wide, 'news'); await landed(t, 'a  ' + loss(1, 22).toFixed(4))
  is([await t.in(STATE), (await t.in(NAMES))[0]], ['on', 'a  ' + loss(1, 22).toFixed(4)], 'caught up')
  await end()
})
test('a file that goes away is said, and comes back by itself', async () => {
  const { d, t, end } = await start('gone', 'line x=step y=loss live', { data: d => `${d}/a.jsonl` })
  await t.serve()
  unlinkSync(`${d}/a.jsonl`)
  await t.serve(); await t.wait(100)
  is([await t.in(STATE), await t.in(CHIP)], ['lost', 'The data can’t be read right now'], 'said')
  ok(await t.in(`document.querySelectorAll('.stage path').length`) > 0, 'the picture stays')
  writeFileSync(`${d}/a.jsonl`, rows(1, 1, 22))
  await t.serve(); await landed(t)
  is([await t.in(STATE), (await t.in(NAMES)).length], ['on', 0], 'back')
  await end()
})
test('the tab, a pinned line and a filter stay while the data moves on', async () => {
  const { d, t, end } = await start('keep', 'live')
  await t.serve()
  await t.hit('[role=tab]', 1); await t.wait(700)
  const tab = await t.in(`document.querySelector('[role=tab][aria-selected=true]').textContent`)
  const [x, y] = await t.in(`(()=>{const e=[...document.querySelectorAll('.stage text')].find(t=>/^a  /.test(t.textContent)).getBoundingClientRect();return [e.left+4,e.top+7]})()`)
  await t.click(x, y)
  await t.soon(() => t.in(PIN), p => p[0] && p[1].startsWith('a'), 'pinned')
  appendFileSync(`${d}/b.jsonl`, rows(2, 13, 16))
  await news(t)
  await landed(t)
  is([await t.in(`document.querySelector('[role=tab][aria-selected=true]').textContent`), (await t.in(PIN))[0]], [tab, true], 'kept')
  await end()
})
test('a value under the pointer stays readable while the data moves on', async () => {
  const { d, t, end } = await start('hover', 'line x=step y=loss color=file live')
  await t.serve()
  const [x, y] = await t.in(`(()=>{const r=document.querySelector('.stage').getBoundingClientRect();return [r.left+200,r.top+150]})()`)
  await t.move(x, y); await t.wait(100)
  const TIP = `(document.querySelector('.tip.on')||{}).innerText||''`
  ok((await t.in(TIP)).length > 4, 'a tooltip')
  appendFileSync(`${d}/a.jsonl`, rows(1, 21, 30))
  await news(t)
  await t.wait(300)
  ok((await t.in(TIP)).length > 4, 'still there')
  await end()
})
for (const [name, spec, how] of [['bars', 'bar y=file x=last(loss) live'], ['panels', 'line x=step y=loss,acc color=file live'], ['narrow', 'live', { width: 390 }], ['dark', 'dot x=step y=loss color=file live', { dark: true }]]) test(name + ': moves and lands on what a new picture would show', async () => {
    const { d, t, afresh, end } = await start(name, spec, how)
    await t.serve()
    appendFileSync(`${d}/a.jsonl`, rows(1, 21, 26)); await t.stop()
    await news(t)
    await t.in('soon()'); await t.tick(250); await t.tick(5000)
    ok(await t.in(QUIET), name + ' lands')
    is((await t.in(DRAWN)).split('\n'), await afresh(), 'the same picture')
    await end()
})
test('a picture that is not live asks for nothing', async () => {
  const { t, end } = await start('still', 'line x=step y=loss color=file')
  await t.wait(1500)
  is([await t.eval('calls.length'), await t.in(`document.querySelector('.live').hidden`)], [0, true], 'still')
  await end()
})

let failed = 0
const begun = Date.now()
const only = process.argv[3], list = tests.filter(q => !only || q.name.includes(only))
await Promise.all([0, 1, 2, 3].map(async () => { for (let q; (q = list.shift());) try { await q.run(); console.log('ok    ' + q.name) } catch (e) { failed++; console.log('FAIL  ' + q.name + '\n      ' + e.message.slice(0, 900)) } }))
console.log(`${failed ? failed + ' failed' : 'all passed'} in ${((Date.now() - begun) / 1000).toFixed(1)} s`)
await Promise.all(open.map(f => f()))
if (!failed) rmSync(home, { recursive: true, force: true })
process.exit(failed ? 1 : 0)
