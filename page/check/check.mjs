// Real hover, click, key, tab, resize and theme events against the fixtures: `bun page/check/check.mjs`.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { halves, pageWith } from '../build.mjs'
import { browser } from './chrome.mjs'
import { crowd } from '../fixtures/make.mjs'

const at = p => fileURLToPath(new URL('../../' + p, import.meta.url)).replace(/\\/g, '/')
mkdirSync(at('out/check'), { recursive: true })
const fixture = n => JSON.parse(readFileSync(at(`page/fixtures/${n}.json`), 'utf8'))
const tests = [], b = await browser()
const test = (name, picture, run, how) => tests.push({ name, picture, run, how })
const is = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`) }
const ok = (v, what) => { if (!v) throw new Error(what) }

const TIP = `((document.querySelector('.tip.on')||{}).innerText||'')`
const FADE = `+(document.querySelector('.main').style.opacity||1)`
const LIT = `[...document.querySelectorAll('.over g:not(.out) > *')].length`
const LITTEXT = `[...document.querySelectorAll('.over g:not(.out) > text:not(.still)')].map(t=>t.textContent).sort()`
const SELECTED = `document.querySelector('[role=tab][aria-selected=true]')?.dataset.t`
/** Puts the page's clock in the test's hands: `window.T` is the time, so a move can be looked at halfway. */
const CLOCK = { html: h => h.replace('<body>', `<body><script>window.T=0;performance.now=()=>T;const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>raf(()=>f(T))</script>`) }
const tick = (t, ms) => t.eval(`new Promise(d=>{T+=${ms};setTimeout(()=>raf(()=>raf(d)),30)})`)
const quiet = t => t.until(`!document.querySelector('.stage[aria-busy]')`, 'the move ends')
async function spot(t, x, y) {
  return t.eval(`(()=>{const r=document.querySelector('.stage').getBoundingClientRect(),v=document.querySelector('.main').viewBox.baseVal,k=r.width/v.width;return [r.left+${x}*k,r.top+${y}*k]})()`)
}
const middle = i => (i.k === 'rect' ? [i.x + i.w / 2, i.y + i.h / 2] : [i.x, i.y])
const find = (scene, id) => scene.items.find(i => i.id === id && i.k !== 'text')

test('dots: hovering reads the nearest one and fades the rest', 'scatter', async (t, p) => {
  const scene = p.wide[0].scene, dot = find(scene, 'cars:' + scene.items.filter(i => i.k === 'text' && i.id)[1].id.split(':')[1])
  await t.move(...await spot(t, dot.x + 8, dot.y + 6))
  await t.until(TIP + `.includes('Horsepower')`)
  const tip = await t.eval(TIP)
  ok(tip.startsWith(scene.tips[dot.tip][0]), 'wrong dot: ' + tip)
  ok(await t.eval(FADE) < 0.6, 'the rest did not fade')
  is(await t.eval(LIT), 3, 'dot, its label and its outline')
  await t.move(...await spot(t, dot.x, dot.y - 60))
  await t.until(`!(${TIP})`, 'the tooltip goes')
  is(await t.eval(FADE), 1, 'fade ends')
})
const LISTS = { wide: [{ name: 'Lists', spec: '', made: false, scene: { w: 600, h: 200, title: 'Lists', items: [
  { k: 'path', d: 'M120 60L300 60', c: 'link', id: 'link:0', sw: 2, arrow: 1, ends: ['a', 'b'] },
  ...[['a', 20], ['b', 300]].flatMap(([id, x]) => [{ k: 'rect', x, y: 20, w: 100, h: 90, r: 7, c: 'card', id, tip: 0 }, { k: 'text', x: x + 9, y: 36, t: 'Box ' + id, s: 'strong', id },
    { k: 'rect', x: x + 4, y: 47, w: 92, h: 18, r: 4, c: 'row', id: id + ':0', tip: 1 }, { k: 'text', x: x + 10, y: 60, t: 'row in ' + id, s: 'label', id: id + ':0' }])], tips: [['Box'], ['Row']] } }], narrow: [], data: '', spec: '' }
const THIN = { wide: [{ name: 'Thin', spec: '', made: false, scene: { w: 600, h: 200, title: 'Thin', wears: [{ fade: 0.4 }, { fade: 0.95 }], items: [1, 2].flatMap(k => [
  { k: 'rect', x: k * 200 - 180, y: 20, w: 180, h: 150, r: 4, c: 's1', id: 'n' + k, tip: 0, wr: k }, { k: 'text', x: k * 200 - 170, y: 60, t: 'Word ' + k, s: 'strong', id: 'n' + k, on: 's1' }]), tips: [['Box']] } }], narrow: [], data: '', spec: '' }
test('words on a mark that lets the paper through are dark or light by what is seen', THIN, async t => {
  const light = await t.eval(`[...document.querySelectorAll('.main text')].filter(e => /^Word/.test(e.textContent)).map(e => Math.min(...getComputedStyle(e).fill.match(/\\d+/g).slice(0, 3).map(Number)) > 200)`)
  is(light, [false, true], 'white only on the solid one')
})
test('lists: a box that lights up keeps its rows, whether pointed at, linked or picked', LISTS, async t => {
  const both = ['Box a', 'Box b', 'row in a', 'row in b']
  for (const [x, y, what] of [[30, 28, 'a box'], [210, 60, 'the link']]) {
    await t.move(...await spot(t, x, y))
    await t.until(LIT + ' > 0', what + ' lights up')
    is(await t.eval(LITTEXT), both, 'words over ' + what)
    await t.move(2, 2)
    await t.until(LIT + ' === 0', 'the light goes')
  }
  await t.click(...await spot(t, 30, 28))
  await t.until(LIT + ' > 0', 'the pick lights up')
  is(await t.eval(LITTEXT), both, 'words over a picked box')
})
test('dots: a click keeps the choice, Escape clears it', 'scatter', async (t, p) => {
  const dot = p.wide[0].scene.items.find(i => i.k === 'dot')
  const q = await spot(t, dot.x, dot.y)
  await t.click(...q)
  await t.move(2, 2)
  await t.wait(60)
  ok((await t.eval(TIP)).length > 10, 'the tooltip stays')
  ok(await t.eval(FADE) < 0.2, 'stays faded')
  await t.press('Escape')
  is([await t.eval(TIP), await t.eval(FADE)], ['', 1], 'cleared')
  await t.click(...q)
  ok(await t.eval(FADE) < 0.2, 'pinned again')
  await t.click(...await spot(t, 700, 20))
  is(await t.eval(FADE), 1, 'click on empty clears')
})
test('legend: hover and click pick out one colour', 'scatter', async (t, p) => {
  const [x, y] = await t.eval(`(()=>{const r=document.querySelectorAll('.legend button')[2].getBoundingClientRect();return [r.left+20,r.top+8]})()`)
  await t.move(x, y)
  await t.until(FADE + '<0.2')
  const japan = p.wide[0].scene.items.filter(i => i.c === 's3').length
  ok(await t.eval(LIT) >= japan, 'all of them are lit')
  await t.click(x, y)
  await t.move(300, 5)
  is(await t.eval(`document.querySelectorAll('.legend button')[2].getAttribute('aria-pressed')`), 'true', 'pressed')
  ok(await t.eval(FADE) < 0.2, 'stays')
  await t.click(x, y)
  await t.move(300, 5)
  await t.wait(30)
  is(await t.eval(FADE), 1, 'second click clears')
})
test('lines: the crosshair reads every line at the nearest month, top line first', 'lines', async (t, p) => {
  const c = p.wide[0].scene.cross, s = c.stops[100]
  await t.move(...await spot(t, s[0] + 1, 100))
  await t.until(TIP + `.startsWith(${JSON.stringify(s[1])})`)
  const tip = await t.eval(TIP)
  for (const [, n, v] of s[2]) ok(tip.includes(n) && tip.includes(v), n + ' missing in ' + tip)
  const order = await t.eval(`[...document.querySelectorAll('.tip dd')].map(d=>+d.textContent)`)
  is(order, [...order].sort((a, b) => b - a), 'order of rows')
  is(await t.eval(`document.querySelectorAll('.front circle').length`), 4, 'a dot on each line')
  is(await t.eval(FADE), 1, 'no fading while reading')
})
test('lines: a click near a line keeps that line', 'lines', async (t, p) => {
  const pts = p.wide[0].scene.items.find(i => i.id === 'symbol:AAPL').d.slice(1).split('L').map(q => q.split(' ').map(Number))
  await t.click(...await spot(t, ...pts[60]))
  await t.wait(40)
  ok(await t.eval(FADE) < 0.2, 'faded')
  is(await t.eval(LITTEXT), ['AAPL'], 'only its name')
})
test('layers: hovering lights what is linked, a click follows the whole flow', 'layers', async (t, p) => {
  const scene = p.wide[0].scene, q = await spot(t, ...middle(find(scene, 'parts:cart')))
  ok(await t.eval(`[...document.querySelectorAll('.stage text')].some(e => e.getAttribute('stroke'))`), 'labels have a halo')
  await t.move(...q)
  await t.until(FADE + '<0.5')
  is(await t.eval(LITTEXT), ['Cart', 'Gateway', 'Orders', 'Payments', 'Stock'], 'next to it')
  await t.click(...q)
  await t.wait(40)
  is(await t.eval(LITTEXT), ['Back office', 'Cart', 'Gateway', 'Orders', 'Payments', 'Phone app', 'Queue', 'Shipping', 'Stock', 'Web app'], 'everything up and down')
  ok(/\d leads? here( \(4 with what is behind (it|them)\))?, leads to \d \(5 with what is behind (it|them)\)/.test(await t.eval(TIP)), 'counts: ' + await t.eval(TIP))
  await t.click(...await spot(t, ...middle(find(scene, 'parts:pay'))))
  await t.wait(40)
  is(await t.eval(LITTEXT), ['Back office', 'Cart', 'Gateway', 'Orders', 'Payments', 'Phone app', 'Queue', 'Shipping', 'Web app'], 'another one')
})
test('sequence: an arrow lights both ends', 'sequence', async (t, p) => {
  const a = p.wide[0].scene.items.find(i => i.id === 'steps:1' && i.k === 'text')
  await t.move(...await spot(t, a.x, a.y + 10))
  await t.until(TIP + `.includes('reserve')`)
  is(await t.eval(LITTEXT), ['Cart', 'Gateway', 'reserve(items)'], 'lit')
})
test('map: hovering a group shows its members', 'files', async (t, p) => {
  const g = p.wide[0].scene.items.find(i => i.id === 'groups:util')
  await t.move(...await spot(t, g.x + 100, g.y + 9))
  await t.until(TIP + `.startsWith('util')`)
  const n = p.wide[0].scene.items.filter(i => i.k === 'rect' && i.c === 's2').length
  ok(await t.eval(LIT) > n, 'members lit')
})
test('tabs: the same rows move, resize and recolour, and can be turned round halfway', 'files', async (t, p) => {
  const D = `(()=>{const o={};document.querySelectorAll('.main .shape').forEach((e,i)=>{o[i]=e.getAttribute('d')});return o})()`
  const tab = i => t.hit('[role=tab]', i)
  is(await t.eval(`[...document.querySelectorAll('[role=tab]')].map(b=>b.dataset.t)`), ['Map', 'Largest'], 'tabs')
  await t.shot(at('out/check/move-0.png'))
  await tab(1)
  const width = `(()=>{const m=/^M([\\d.]+) .*?H([\\d.]+)/.exec(document.querySelector('.main > .shape').getAttribute('d'));return m[2]-m[1]})()`
  const seen = []
  for (const [i, ms] of [110, 90, 90].entries()) { await tick(t, ms); seen.push(await t.eval(width)); await t.shot(at(`out/check/move-${i + 1}.png`)) }
  await tick(t, 300); await quiet(t)
  seen.push(await t.eval(width))
  ok(seen.every((v, i) => !i || v > seen[i - 1]), 'the largest one grows all the way: ' + seen)
  await t.shot(at('out/check/move-4.png'))
  is(await t.eval(`document.querySelectorAll('.main .shape').length`), 20, 'bars at rest')
  is(await t.eval(SELECTED), 'Largest', 'selected')
  await tab(0); await tick(t, 150)
  const half = await t.eval(`document.querySelector('.stage').getAttribute('aria-busy')`)
  is(half, 'true', 'moving')
  await tab(1); await tick(t, 30); await tab(3); await tick(t, 200); await tick(t, 500); await quiet(t)
  is(await t.eval(`document.querySelectorAll('.main .shape').length`), 118, 'dots at rest')
  is(await t.eval(`document.querySelectorAll('.main g').length`), 1, 'only the empty leaving group')
  is(await t.eval(`document.querySelector('.main g').children.length`), 0, 'nothing left behind')
  await t.shot(at('out/check/move-5.png'))
  is(await t.eval(`document.querySelectorAll('.main [opacity]').length - 1`), 0, 'all solid')
}, CLOCK)
test('tabs: a kept choice survives the move', 'files', async (t, p) => {
  const r = find(p.wide[0].scene, 'files:3')
  await t.click(...await spot(t, ...middle(r)))
  await t.hit('[role=tab]', 1)
  await t.wait(30); await quiet(t); await t.wait(30)
  is(await t.eval(LITTEXT), [p.wide[0].scene.tips[3][1][1], p.wide[0].scene.tips[3][0]].sort(), 'still that file')
})
test('one view: no tabs', 'scatter', async t => is(await t.eval(`document.querySelector('.tabs').hidden`), true, 'hidden'))
test('keys: arrows walk, Enter keeps, tabs answer to arrows', 'layers', async t => {
  await t.press('Tab')
  is(await t.eval(`document.activeElement.className`), 'stage', 'focus')
  await t.press('ArrowDown'); await t.press('ArrowDown')
  const said = await t.eval(`document.querySelector('.unseen').textContent`)
  ok(said.length > 3, 'says what it is on: ' + said)
  await t.until(`(${TIP}).length > 3`, 'tooltip on focus')
  await t.press('Enter')
  ok(await t.eval(FADE) < 0.2, 'kept')
})
test('keys: tabs', 'files', async t => {
  await t.press('Tab'); await t.press('ArrowRight'); await t.wait(20); await quiet(t)
  is([await t.eval(SELECTED), await t.eval(`document.activeElement.dataset.t`)], ['Largest', 'Largest'], 'moved')
})
test('data: the table holds every row, the spec is there to read but not to run', 'scatter', async (t, p) => {
  await t.hit('.more button')
  is(await t.eval(`document.querySelectorAll('.rows tbody tr').length`), p.wide[0].scene.tips.length, 'rows')
  is(await t.eval(`document.querySelectorAll('.panel textarea,.panel .go').length`), 0, 'no editing without a host')
  ok((await t.eval(`document.querySelector('.panel pre').textContent`)).includes('dot x=Horsepower'), 'spec')
  await t.wait(50); await t.shot(at('out/check/table.png'))
})
test('resize: narrow scene under 520, a margin on both sides, no sideways scrolling at any width', 'files', async (t, p) => {
  for (const w of [1100, 728, 600, 553, 551, 390, 320, 700]) {
    await t.size(w)
    await t.until(`innerWidth===${w} && document.querySelector('.main').viewBox.baseVal.width===${w - 32 < 520 ? 360 : 720} && document.querySelector('.stage').getBoundingClientRect().right<=${w}`, 'the scene for ' + w)
    is(await t.eval(`document.querySelector('.stage').getBoundingClientRect().left`), w < 800 ? 16 : 32, 'a margin beside the picture at ' + w)
    await quiet(t)
    const [box, wide] = await t.eval(`[+document.querySelector('.main').viewBox.baseVal.width, document.documentElement.scrollWidth]`)
    is(box, w - 32 < 520 ? 360 : 720, 'scene at ' + w)
    ok(wide <= w, `scrolls sideways at ${w}: ${wide}`)
  }
})
test('theme: follows the system, live', 'files', async t => {
  const c = `document.querySelector('.main .shape:nth-of-type(3)').getAttribute('fill')+getComputedStyle(document.documentElement).colorScheme`
  const light = await t.eval(c); await t.theme(true); await t.until(`getComputedStyle(document.documentElement).colorScheme==='dark'`); const dark = await t.eval(c)
  ok(light !== dark && dark.endsWith('dark'), light + ' / ' + dark)
})
test('theme: T3 page variables decide when present', { ...fixture('layers') }, async t => {
  is(await t.eval(`getComputedStyle(document.documentElement).getPropertyValue('--surface')+getComputedStyle(document.documentElement).colorScheme`), 'rgb(20,22,30)dark', 'surface')
}, { html: h => h.replace('<style>', '<style>:root{--background:#14161e;--foreground:oklch(0.9 0.01 260);--muted-foreground:#8a90a0}</style><style>') })
test('reduced motion: views change at once', 'files', async t => {
  await t.hit('[role=tab]', 1)
  is(await t.eval(`[document.querySelector('.stage').hasAttribute('aria-busy'),document.querySelectorAll('.main .shape').length]`), [false, 20], 'at once')
}, { calm: true })
test('touch: a tap keeps, a tap on empty clears', 'layers', async (t, p) => {
  const [x, y] = await spot(t, ...middle(find(p.narrow[0].scene, 'parts:gate')))
  const tap = async (x, y) => { await t.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await t.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) }
  await tap(x, y); await t.until(FADE + '<0.2')
  await t.until(TIP + `.includes('Gateway')`, 'tooltip')
  await tap(...await spot(t, 5, 95)); await t.until(FADE + '===1')
}, { width: 390, touch: true })
test('untrusted text stays text', (() => { const p = fixture('layers'); const bad = '<img src=x onerror=window.hacked=1></script><script>window.hacked=1</script>'; for (const v of [...p.wide, ...p.narrow]) { v.scene.title = bad; v.scene.items.find(i => i.k === 'text').t = bad; v.scene.tips[0][0] = bad } return p })(), async (t, p) => {
  await t.move(...await spot(t, ...middle(find(p.wide[0].scene, 'parts:web'))))
  await t.until(TIP + `.includes('onerror')`)
  is(await t.eval(`window.hacked===undefined`), true, 'ran it')
})
const DRAG = async (t, [x0, y0], [x1, y1]) => {
  const M = (type, x, y, more = {}) => t.send('Input.dispatchMouseEvent', { type, x, y, ...more })
  await M('mouseMoved', x0, y0); await M('mousePressed', x0, y0, { button: 'left', clickCount: 1 })
  for (let k = 1; k <= 6; k++) await M('mouseMoved', x0 + (x1 - x0) * k / 6, y0 + (y1 - y0) * k / 6, { button: 'left', buttons: 1 })
  await M('mouseReleased', x1, y1, { button: 'left', clickCount: 1 })
  await t.until(`document.querySelector('.tip.held') && ${TIP}`, 'the summary shows')
}
test('drag: over lines, how much each changed between two moments; Escape ends it', 'lines', async (t, p) => {
  const c = p.wide[0].scene.cross, a = c.stops[20], z = c.stops[90]
  await DRAG(t, await spot(t, a[0], 100), await spot(t, z[0], 130))
  const tip = await t.eval(TIP)
  ok(tip.startsWith(`${a[1]} to ${z[1]}`), 'the span: ' + tip)
  for (const [, n, v] of a[2]) { const to = z[2].find(q => q[1] === n)[2]; ok(tip.includes(v) && tip.includes(to), n) }
  const [, , from] = a[2][0], till = z[2].find(q => q[1] === a[2][0][1])[2], by = (till - from) / from * 100
  ok(tip.includes((by < 0 ? '−' : '+') + (Math.abs(by) >= 100 ? Math.round(Math.abs(by)).toLocaleString('en-US') : +Math.abs(by).toFixed(1)) + '%'), 'the change: ' + tip)
  await t.move(...await spot(t, 60, 60)); await t.wait(40)
  is(await t.eval(TIP), tip, 'stays while the pointer moves on')
  await t.press('Escape')
  is([await t.eval(TIP), await t.eval(FADE)], ['', 1], 'cleared')
})
test('drag: over dots, what the picked ones have in common', 'scatter', async (t, p) => {
  const dots = p.wide[0].scene.items.filter(i => i.k === 'dot'), box = [200, 100, 420, 300], hit = dots.filter(d => d.x >= box[0] && d.x <= box[2] && d.y >= box[1] && d.y <= box[3])
  await DRAG(t, await spot(t, box[0], box[1]), await spot(t, box[2], box[3]))
  const tip = await t.eval(TIP)
  ok(tip.startsWith(`${hit.length} of ${dots.length}`), `${hit.length} dots: ` + tip)
  ok(await t.eval(LIT) >= hit.length && await t.eval(FADE) < 0.2, 'they are lit and the rest is faint')
  const power = hit.map(d => +p.wide[0].scene.tips[d.tip][1][1]).sort((a, b) => a - b)
  ok(tip.includes(`${power[0]} to ${power.at(-1)}, middle ${power[(power.length - 1) >> 1]}`), 'the spread: ' + tip)
  await t.click(...await spot(t, 700, 20))
  is([await t.eval(TIP), await t.eval(FADE)], ['', 1], 'a click elsewhere clears')
})
const WAYS = (() => { const p = fixture('files'); for (const l of [p.wide, p.narrow]) { l[0].way = 'Map'; l[2].made = true; l[2].way = 'Dots'; l.splice(1, 0, l.pop()) } return p })()
test('ways: another way to see one picture sits beside its title, not among the tabs', WAYS, async t => {
  const list = q => t.eval(`[...document.querySelectorAll('${q} button')].map(b=>b.dataset.t)`)
  is([await list('.tabs'), await list('.ways')], [['Map', 'Largest'], ['Map', 'Dots']], 'tabs and ways')
  const [r, w] = await t.eval(`[document.querySelector('.ways').getBoundingClientRect().right,innerWidth]`)
  ok(r <= w, `cut off at the right: ${r}`)
  await t.hit('.ways button', 1)
  await t.wait(40); await quiet(t)
  is(await t.eval(`document.querySelectorAll('.main .shape').length`), 118, 'the other way is drawn')
  is(await t.eval(`document.querySelector('.tabs [aria-selected=true]').dataset.t`), 'Map', 'the tab stays')
  await t.hit('.tabs button', 1)
  await t.wait(40); await quiet(t)
  is(await t.eval(`document.querySelector('.ways').hidden`), true, 'no ways for the other tab')
})
const LOOKED = (() => {
  const p = fixture('files')
  for (const l of [p.wide, p.narrow]) {
    Object.assign(l[0].scene, { style: { colors: ['#e9c46a', '#264653'], paper: ['#fff1e5', '#24201c'], font: 'mono', title: 'serif', wear: { hatch: 1 } }, wears: [{ sketch: 1, round: 0 }] })
    l[0].scene.items.filter(i => i.k === 'rect').slice(0, 5).forEach(i => { i.wr = 1 })
    Object.assign(l[1].scene, { style: { paper: ['#0e1020'], ink: ['#444444'], wear: { outline: 1, glow: 1, thick: 4 } } })
  }
  return p
})()
const SURFACE = `getComputedStyle(document.documentElement).getPropertyValue('--surface')`
test('looks: each view wears its own, a move between them settles, and the theme picks the paper', LOOKED, async t => {
  is(await t.eval(SURFACE), 'rgb(255,241,229)', 'light paper')
  ok(await t.eval(`document.querySelectorAll('.main .edged[fill^="url(#hatch"]').length`) > 20, 'nothing is hatched')
  ok(await t.eval(`[...document.querySelectorAll('.main .edged')].every(e=>{const u=/#(hatch\\d+)/.exec(e.getAttribute('fill'));return !u||document.getElementById(u[1])})`), 'a pattern is missing')
  ok((await t.eval(`getComputedStyle(document.querySelector('.stage text')).fontFamily`)).includes('mono'), 'the letters')
  await t.hit('[role=tab]', 1)
  await t.wait(60); await quiet(t)
  is(await t.eval(SURFACE), 'rgb(14,16,32)', 'the paper of the second view')
  is(await t.eval(`document.querySelectorAll('.main .edged[fill="none"]').length`), 20, 'hollow marks')
  ok(await t.eval(`(()=>{const l=c=>{const v=c.match(/[\\d.]+/g).slice(0,3).map(x=>{x/=255;return x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4});return 0.2126*v[0]+0.7152*v[1]+0.0722*v[2]},s=getComputedStyle(document.documentElement),a=l(s.getPropertyValue('--soft')),b=l(s.getPropertyValue('--surface'));return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)})()`) >= 4.4, 'dark ink on dark paper stays too dark to read')
  await t.hit('[role=tab]', 0)
  await t.wait(60); await quiet(t); await t.theme(true)
  await t.until(`${SURFACE}==='rgb(36,32,28)'`, 'dark paper')
})
// One thing goes round a square in 4 seconds with its name; a line is replayed by the clock, reaching its middle a quarter of the way.
const GOING = (() => {
  const scene = w => ({ w, h: 300, title: 'Going', tips: [['Mars', ['Days', '687']]], legend: [],
    sizes: [{ k: 'lap', t: 'Days', lo: '88', hi: '687', a: 1, b: 4 }, { k: 'clock', t: 'Time', at: ['1 May', '2 May', '3 May'] }],
    items: [{ k: 'path', d: 'M50 50L150 50L150 150L50 150Z', lap: 4, tr: 6, tag: 'Mars', c: 's1', id: 'a', tip: 0, sw: 1.2 },
      { k: 'path', d: 'M200 200L300 200L300 280', go: '200,200;300,200;300,280', at: '0;0.235;0.94', c: 's2', id: 'line/x', sw: 2 }] })
  const at = w => [{ name: 'Going', spec: 'path', scene: scene(w), made: false }]
  return { wide: at(720), narrow: at(360), data: 'C:/data/sky.csv', spec: 'path' }
})()
const WHERE = `[...document.querySelectorAll('.main circle')].map(c=>{const m=c.getCTM(),s=c.ownerSVGElement.getCTM()||{a:1,e:0,f:0};return [m.e,m.f].map(Math.round)})`
test('moving: a lap, the clock and its pause', GOING, async t => {
  await quiet(t)
  is(await t.eval(`document.querySelectorAll('.main circle').length`), 2, 'travellers')
  const at = s => t.eval(`(()=>{const l=document.querySelector('.main');l.pauseAnimations();l.setCurrentTime(${s});return ${WHERE}})()`)
  const [a, b, c] = [await at(0), await at(1), await at(4)]
  ok(Math.abs(Math.hypot(b[0][0] - a[0][0], b[0][1] - a[0][1]) - 100) < 3, `a quarter lap is one side: ${a[0]} to ${b[0]}`)
  is(c[0], a[0], 'a whole lap ends where it began')
  is([(await at(0))[1], (await at(16 * 0.235))[1], (await at(16 * 0.94))[1]], [[200, 200], [300, 200], [300, 280]], 'places by the clock')
  await t.wait(120)
  ok(await t.eval(`document.querySelector('.legend .now').textContent`) === '3 May', 'the clock reads the last day')
  await t.eval(`document.querySelector('.main').unpauseAnimations()`)
  await t.hit('.legend .clock')
  is(await t.eval(`document.querySelector('.main').animationsPaused()`), true, 'a press on the clock stops it')
})
test('moving: with reduced motion everything stands still and whole', GOING, async t => {
  await quiet(t)
  is(await t.eval(`[document.querySelectorAll('.main animateMotion, .main animate').length, document.querySelectorAll('.main circle').length]`), [0, 2], 'no animation, both there')
}, { calm: true })
const LIGHT = (() => { const scene = { title: 'Light', sub: '', w: 400, h: 200, free: 1, legend: [], tips: [], items: [
  { k: 'rect', x: 10, y: 10, w: 200, h: 40, c: '#ee9db5' }, { k: 'rect', x: 20, y: 30, w: 20, h: 60, c: '#ee9db5' }, { k: 'rect', x: 250, y: 10, w: 40, h: 40, c: 'q0.5' }, { k: 'rect', x: 300, y: 10, w: 40, h: 40, c: '#336699' }] }; return { wide: [{ name: '', scene }], narrow: [{ name: '', scene }], data: '', spec: '' } })()
test('light: touching pieces of one colour share it, and amounts keep their shade', LIGHT, async t => {
  const fills = await t.eval(`[...document.querySelectorAll('.stage > svg.back path, .main path, .front path')].map(e => e.getAttribute('fill')).filter(Boolean)`)
  const url = fills.filter(f => f.startsWith('url'))
  ok(url.length === 3 && fills.length === 4, 'three of four are lit: ' + fills)
  is(new Set(url).size, 2, 'icing and drip in one light')
})
/** Ann and Bob, what each says at two places, heights under it all, a small planet and a pill that only holds its name. */
const SPOKEN = (() => {
  const line = (id, y0, y1, own) => ({ k: 'path', d: `M100 ${y0}L300 ${y1}`, c: own ? 'other' : 's1', ...(own ? { own } : {}), sw: 6, id, tip: +id[2] })
  const disc = (x, y, r) => `M${x + r} ${y}` + [1, 2, 3, 4, 5, 6, 7, 8].map(k => `L${(x + r * Math.cos(k * Math.PI / 4)).toFixed(1)} ${(y + r * Math.sin(k * Math.PI / 4)).toFixed(1)}`).join('') + 'Z'
  const items = [
    { k: 'area', d: disc(550, 150, 120), c: 'q20', id: 'level/0/2', tip: 6 }, { k: 'area', d: disc(550, 150, 70), c: 'q60', id: 'level/0/4', tip: 7 },
    line('s:0', 60, 60), line('s:1', 60, 160), line('s:2', 160, 60, 's3'), line('s:3', 160, 160),
    { k: 'text', x: 90, y: 64, t: 'Ann', s: 'label', a: 'end', id: 'p:0' }, { k: 'text', x: 90, y: 164, t: 'Bob', s: 'label', a: 'end', id: 'p:1' },
    { k: 'text', x: 310, y: 64, t: 'Hill', s: 'label', id: 'q:0' }, { k: 'text', x: 310, y: 164, t: 'Lake', s: 'label', id: 'q:1' },
    { k: 'area', d: disc(550, 150, 3), c: '#ffffff', id: 'w:0', tip: 8 },
    { k: 'area', d: disc(550, 240, 18), c: '#223344', id: 'n:0', tip: 9 }, { k: 'text', x: 550, y: 244, t: 'Gap', s: 'label', a: 'middle', id: 'n:0' },
    { k: 'text', x: 20, y: 290, t: 'A note', s: 'label', id: 'z:0' }]
  // A crowd of them, out of the way.
  for (let i = 1; i < 45; i++) items.push({ k: 'area', d: disc(100 + i * 9, 270, 3), c: '#ffffff', id: 'w:' + i, tip: 8 })
  const kin = [{ ids: ['p:0'], of: ['s:0', 's:1'], tip: 4 }, { ids: ['p:1'], of: ['s:2', 's:3'], tip: 5 }, { ids: ['q:0'], of: ['s:0', 's:2'], tip: 0 }, { ids: ['q:1'], of: ['s:1', 's:3'], tip: 1 }]
  const tips = [['Ann, Hill', ['Words', '30']], ['Ann, Lake', ['Words', '1,200']], ['Bob, Hill', ['Words', '5']], ['Bob, Lake', ['Words', '60']], ['Ann', ['Words', '1,230'], ['Lake', '1,200'], ['Hill', '30']], ['Bob', ['Words', '65'], ['Lake', '60'], ['Hill', '5']], ['', ['Nearby', '2 to 4']], ['', ['Nearby', '4 to 6']], ['Kepler', ['Days', '12']], ['Gap']]
  return { wide: [{ name: '', scene: { title: '', sub: '', w: 720, h: 300, free: 1, kin, items, tips } }], narrow: [], data: '', spec: '' }
})()
test('drawing: a name lights what is said of it, where to, and lists it', SPOKEN, async t => {
  await t.move(...await spot(t, 80, 60))
  await t.until(TIP + `.includes('1,230')`)
  ok(/Lake\s+1,200\s+Hill\s+30/.test(await t.eval(TIP)), 'the parts are listed')
  is(await t.eval(LITTEXT), ['Ann', 'Hill', 'Lake'], 'names that are lit')
  is(await t.eval(`document.querySelectorAll('.over g:not(.out) > path').length`), 2, 'both of its lines')
  await t.click(...await spot(t, 80, 60)); await t.move(2, 2); await t.wait(60)
  is(await t.eval(LITTEXT), ['Ann', 'Hill', 'Lake'], 'and stay lit after a click')
})
test('drawing: a part lights both of its ends, in the colour the story took from it', SPOKEN, async t => {
  await t.move(...await spot(t, 120, 150))
  await t.until(TIP + `.includes('Bob, Hill')`)
  is(await t.eval(LITTEXT), ['Bob', 'Hill'], 'its two names')
  const [on, off] = await t.eval(`[getComputedStyle(document.querySelector('.over g:not(.out) > path')).stroke, getComputedStyle(document.querySelectorAll('.main path')[4]).stroke]`)
  ok(on !== off, 'still grey')
})
test('drawing: a height gets an outline and hides nothing', SPOKEN, async t => {
  await t.move(...await spot(t, 550, 100))
  await t.until(TIP + `.includes('4 to 6')`)
  is(await t.eval(FADE), 1, 'nothing fades')
  is(await t.eval(`[...document.querySelectorAll('.over g:not(.out) > path')].map(e => e.getAttribute('fill'))`), ['none'], 'only a line')
})
test('drawing: a speck is easy to hit and does not dim the picture', SPOKEN, async t => {
  await t.move(...await spot(t, 555, 154))
  await t.until(TIP + `.includes('Kepler')`)
  is([await t.eval(FADE), await t.eval(LIT)], [1, 1], 'a ring and nothing else')
  ok(!/NaN/.test(await t.eval(`document.querySelector('.over g:not(.out) > path').getAttribute('d')`)), 'the ring is a circle')
  await t.click(...await spot(t, 555, 154))
  is(await t.eval(FADE), 1, 'nor when it is kept')
})
test('drawing: what has nothing to say does not answer', SPOKEN, async t => {
  for (const [x, y] of [[40, 286], [550, 240]]) { await t.move(...await spot(t, x, y)); await t.wait(80); is([await t.eval(TIP), await t.eval(FADE), await t.eval(LIT)], ['', 1, 0], `at ${x}, ${y}`) }
})
const box = (scene, name) => { const f = scene.flame.rows.find(r => r[4] === name); return [f, scene.items.find(i => i.k === 'rect' && i.id === f[0])] }
const NOTES = `[...document.querySelectorAll('.note')].map(n=>n.innerText.replace(/\\s+/g,' ').trim())`
const WORDS = `[...document.querySelectorAll('.main text')].map(t=>t.textContent)`
test('flame: a click makes one call as wide as the picture, the top box and Escape bring everything back', 'flame', async (t, p) => {
  const scene = p.wide[0].scene, [f, r] = box(scene, 'draw'), before = await t.eval(WORDS)
  ok(before.includes('draw  40%') && before.includes('load  60%'), 'names with their share: ' + before)
  await t.click(...await spot(t, r.x + r.w - 6, r.y + 13))
  await quiet(t)
  const after = await t.eval(WORDS)
  ok(after.includes('← Show everything') && after.includes('draw  40%') && !after.some(w => w.startsWith('load')), 'only what hangs together with it: ' + after)
  ok(after.includes('main  100%') && after.some(w => w.startsWith('paint  34%')), 'shares stay shares of everything')
  is(await t.eval(`document.querySelector('.unseen').textContent`), 'draw, 40%, fills the picture', 'said aloud')
  // The top row leads back.
  await t.click(...await spot(t, 700, scene.flame.y + 13)); await quiet(t)
  is(await t.eval(WORDS), before, 'all of it again')
  await t.click(...await spot(t, r.x + r.w - 6, r.y + 13)); await quiet(t)
  await t.press('Escape'); await quiet(t)
  is(await t.eval(WORDS), before, 'Escape too')
})
test('flame: pointing outlines the same function everywhere and fades nothing more', 'flame', async (t, p) => {
  const [, r] = box(p.wide[0].scene, 'parse'), fade = await t.eval(FADE)
  await t.move(...await spot(t, r.x + 8, r.y + 13))
  await t.until(TIP + `.includes('Its own')`)
  ok((await t.eval(TIP)).includes('40 samples, 40%'), 'what it took: ' + await t.eval(TIP))
  is(await t.eval(`document.querySelectorAll('.front g:last-of-type path').length`), 2, 'both places')
  is(await t.eval(FADE), fade, 'the notes keep their light')
})
test('notes: words above, their marks bright and numbered, one alone under the pointer', 'flame', async (t, p) => {
  is(await t.eval(NOTES), ['1 Parsing is half the work parse: 45 samples, 45% in 2 places', '2 Painting is a third paint: 34 samples, 34%'], 'the notes')
  is(await t.eval(FADE), 0.35, 'the rest steps back')
  is(await t.eval(`[...document.querySelectorAll('.over g:not(.out) .badge')].map(b=>b.textContent)`), ['1', '2'], 'numbers')
  // What runs under a call belongs to it.
  ok((await t.eval(LITTEXT)).some(w => w.startsWith('lex')), 'lex lights up with parse')
  const [x, y] = await t.eval(`(()=>{const r=document.querySelectorAll('.note')[1].getBoundingClientRect();return [r.left+60,r.top+10]})()`)
  await t.move(x, y); await t.wait(60)
  is((await t.eval(LITTEXT)).filter(w => /[a-z]/.test(w)), ['paint  34%'], 'only the second')
  await t.click(x, y); await quiet(t)
  ok((await t.eval(WORDS)).includes('← Show everything'), 'a click goes there')
  await t.click(x, y); await quiet(t)
  ok(!(await t.eval(WORDS)).includes('← Show everything'), 'and back')
})
// How well each word can be read on what lies under it, once the layer it is in has stepped back.
const READ = `(()=>{const main=document.querySelector('.main'),o=+(main.style.opacity||1),n=c=>c.match(/[\\d.]+/g).slice(0,3).map(Number),L=c=>{const [r,g,b]=c.map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b},paper=n(getComputedStyle(document.documentElement).getPropertyValue("--surface")),mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k),over=[...document.querySelectorAll('.over g:not(.out) > *')],in_=(e,x,y)=>{if(e.tagName==='text'||!e.getBBox||getComputedStyle(e).fill==='none')return false;const b=e.getBBox();return x>b.x&&x<b.x+b.width&&y>b.y&&y<b.y+b.height};return [...main.querySelectorAll('text')].map(t=>{const b=t.getBBox(),x=b.x+b.width/2,y=b.y+b.height/2,top=over.filter(e=>in_(e,x,y)).at(-1),low=[...main.children].filter(e=>in_(e,x,y)).at(-1),back=top?n(getComputedStyle(top).fill):low?mix(paper,n(getComputedStyle(low).fill),o):paper,twin=over.filter(e=>e.tagName==='text'&&e.textContent===t.textContent&&Math.abs(e.getBBox().x-b.x)<1&&Math.abs(e.getBBox().y-b.y)<1).at(-1),ink=twin?n(getComputedStyle(twin).fill):mix(back,n(getComputedStyle(t).fill),o),l=[L(ink),L(back)].sort((a,b)=>b-a);return [t.textContent,+((l[0]+.05)/(l[1]+.05)).toFixed(2),!!top]})})()`
for (const dark of [false, true]) test(`notes: the words of what steps back can still be read, ${dark ? 'dark' : 'light'}`, 'flame', async t => {
  is(await t.eval(FADE), 0.35, 'the rest steps back')
  const all = (await t.eval(READ)).filter(q => !q[2])
  ok(all.length > 3, 'there are words')
  is(all.filter(q => q[1] < 4.4), [], 'words that can hardly be read')
}, { dark })
test('notes: what is too small to see opens closer', 'flame_small', async t => {
  const words = await t.eval(WORDS)
  ok(words.includes('← Show everything') && words.some(w => w.startsWith('flush')), 'opens with what it lies in: ' + words)
})
test('notes: each step of a walk lights its own, and the picture stays where it is', 'walk', async (t, p) => {
  const go = k => t.eval(`(()=>{const r=document.querySelector('.track');r.value=${k};r.dispatchEvent(new Event('input',{bubbles:true}))})()`), top = `Math.round(document.querySelector('.stage').getBoundingClientRect().top)`
  ok(p.wide[0].steps[1].scene.like === 0, 'sent once')
  await go(0); await quiet(t)
  const at = await t.eval(top)
  await go(1); await quiet(t); await t.wait(60)
  is(await t.eval(FADE), 0.35, 'the rest steps back')
  ok((await t.eval(LITTEXT)).some(w => w.startsWith('parse')), 'the first')
  is(await t.eval(top), at, 'no jump')
  await go(2); await quiet(t); await t.wait(60)
  is((await t.eval(LITTEXT)).filter(w => /[a-z]/.test(w)).map(w => w.split(' ')[0]), ['all', 'draw', 'main'], 'only the way there')
  is(await t.eval(top), at, 'still none')
})
test('notes: part of a line, a peak, and a colour of its own', 'stretch', async t => {
  is(await t.eval(NOTES), ['1 The way down EU in Jan 2026, Feb 2026: 80 to 9, down 89%', '2 US peaks at 45'], 'the notes')
  ok(await t.eval(`[...document.querySelectorAll('.over g:not(.out) > path')].some(e=>e.getAttribute('stroke-width')==='4'&&e.getAttribute('stroke')==='rgb(220,20,60)')`), 'the stretch')
  is(await t.eval(`document.querySelectorAll('.over g:not(.out) .badge').length`), 2, 'numbers')
  is(await t.eval(`getComputedStyle(document.querySelector('.note i')).backgroundColor`), 'rgb(220, 20, 60)', 'its number too')
})
test('notes: what a note draws, its words beside it and not above, on nothing it is about', 'markup', async (t, p) => {
  const said = `[...document.querySelectorAll('.markup .callout')].map(g=>[...g.querySelectorAll('text')].map(e=>e.textContent).join(' '))`
  is(await t.eval(said), ['Tea carries it Tea: 90, 43% of all', 'Fell away Tea to Rice: 90 to 14, down 84%', 'Hardly any'], 'the words')
  is(await t.eval(`[...document.querySelectorAll('.note:not(.unseen)')].length`), 0, 'nothing twice')
  is(await t.eval(`document.querySelector('.notes').getBoundingClientRect().height`), 0, 'no room kept above')
  const hits = await t.eval(`(()=>{const b=e=>e.getBoundingClientRect(),over=(a,c)=>a.left<c.right-1&&c.left<a.right-1&&a.top<c.bottom-1&&c.top<a.bottom-1,all=[...document.querySelectorAll('.markup .callout')].map(b),words=[...document.querySelectorAll('.front > text, .back > text, .over g:not(.out) > text')].map(b);return [all.some((a,i)=>all.some((c,j)=>j>i&&over(a,c))),all.some(a=>words.some(c=>over(a,c)))]})()`)
  is(hits, [false, false], 'words on words')
  is(await t.eval(FADE), 1, 'the rest stays as it is')
  // Pointing at one note leaves only that one bright; pointing at a bar still tells about the bar.
  const dim = `[...document.querySelectorAll('.markup > g')].map(g=>g.style.opacity)`
  const [x, y] = await t.eval(`(()=>{const r=document.querySelectorAll('.callout')[1].getBoundingClientRect();return [r.left+20,r.top+8]})()`)
  await t.move(x, y); await t.wait(80)
  is(await t.eval(dim), ['0.25', '', '0.25'], 'one of them')
  const bar = p.wide[0].scene.items.filter(i => i.k === 'rect' && i.id)[1]
  await t.move(...await spot(t, bar.x + bar.w / 2, bar.y + bar.h - 5))
  await t.until(TIP + `.includes('Milk')`)
  await t.move(2, 2); await t.wait(80)
  is(await t.eval(dim), ['', '', ''], 'all again')
})
test('notes: each step draws its own, and nothing of the last one stays', 'marked_steps', async t => {
  const go = k => t.eval(`(()=>{const r=document.querySelector('.track');r.value=${k};r.dispatchEvent(new Event('input',{bubbles:true}))})()`), drawn = `document.querySelectorAll('.markup > g').length+'/'+[...document.querySelectorAll('.markup .callout')].map(g=>g.textContent).join()`
  const top = `Math.round(document.querySelector('.stage').getBoundingClientRect().top)`, at = await t.eval(top)
  await go(0); await quiet(t); is(await t.eval(drawn), '0/', 'none yet')
  await go(1); await quiet(t); is((await t.eval(drawn)).slice(0, 5), '1/Tea', 'the first')
  await go(2); await quiet(t); is((await t.eval(drawn)).slice(0, 9), '1/Down by', 'the second')
  is(await t.eval(top), at, 'no jump')
})
test('notes: on bars, hovering and pinning still work', 'notes', async (t, p) => {
  is(await t.eval(NOTES), ['1 Two products carry it Tea, Milk: 80, 80% of all', '2 Rice hardly sells Rice: 5, 5% of all'], 'the notes')
  const bar = p.wide[0].scene.items.filter(i => i.k === 'rect' && i.id)[2]
  await t.move(...await spot(t, bar.x + 5, bar.y + bar.h / 2))
  await t.until(TIP + `.includes('Jam')`)
  await t.move(2, 2); await t.wait(80)
  is(await t.eval(FADE), 1, 'all of it again')
})
/** The scenes of a fixture with their pictures changed by `f`. */
const altered = (name, f) => { const q = fixture(name); for (const v of [...q.wide, ...q.narrow]) f(v.scene); return q }
test('notes: a chart keeps its colours until a note is pointed at', 'notes', async t => {
  is(await t.eval(FADE), 1, 'at rest')
  const [x, y] = await t.eval(`(()=>{const r=document.querySelectorAll('.note')[1].getBoundingClientRect();return [r.left+40,r.top+8]})()`)
  await t.move(x, y); await t.wait(60)
  is(await t.eval(FADE), 0.35, 'one of them')
  await t.move(2, 2); await t.wait(80)
  is(await t.eval(FADE), 1, 'all again')
})
test('notes: words that find no place in the picture stand above it', altered('notes', s => { Object.assign(s, { h: 40, items: [{ k: 'rect', x: 0, y: 0, w: s.w, h: 40, c: 's1', id: 'p:0', tip: 0 }], notes: [{ t: 'It takes all of it', say: 'and leaves no room', ids: ['p:0'], as: ['mark'] }] }) }), async t => {
  is(await t.eval(`document.querySelectorAll('.markup .callout').length`), 0, 'none in the picture')
  ok(await t.eval(`document.querySelector('.note:not(.unseen)').getBoundingClientRect().height`) > 10, 'the words can be read')
})
// Parts of two bars side by side, with their numbers inside.
const PARTS = s => { const part = (i, x, w, y, c) => [{ k: 'rect', x, y, w, h: 24, c, id: 'b:' + i, tip: 0 }, { k: 'text', x: x + w / 2, y: y + 12, t: '7.' + i, s: 'inside', a: 'middle', id: 'b:' + i }]; return { w: 700, h: 240, legend: undefined, cuts: undefined, items: [...part(0, 40, 100, 30, 's1'), ...part(1, 141, 160, 30, 's2'), ...part(2, 302, 120, 30, 's3'), ...part(3, 40, 90, 150, 's1'), ...part(4, 131, 150, 150, 's2'), ...part(5, 282, 90, 150, 's3')] } }
const FROM = `(()=>{const r=document.querySelector('.stage').getBoundingClientRect(),k=r.width/document.querySelector('.main').viewBox.baseVal.width;return [r.left,r.top,k]})()`
test('notes: words about parts of a bar stand in the room under it, with a line under each of those parts', altered('notes', s => { Object.assign(s, PARTS(s), { notes: [{ t: 'These two', say: 'belong together', c: '#f47230', ids: ['b:0', 'b:1'], as: ['mark'], flat: 1, under: 1 }] }) }), async t => {
  const [left, top, k] = await t.eval(FROM), [y, bars] = await t.eval(`[document.querySelector('.markup .callout').getBoundingClientRect().top,[...document.querySelectorAll('.markup > g > path')].map(e=>{const b=e.getBoundingClientRect();return [b.left,b.right,b.top]})]`)
  ok((y - top) / k > 54, 'under the bar')
  is(bars.length, 1, 'one line under parts that touch')
  ok(Math.abs((bars[0][0] - left) / k - 42) < 4 && Math.abs((bars[0][1] - left) / k - 299) < 4 && (bars[0][2] - top) / k > 54, 'as long as both: ' + bars)
})
test('notes: the line from one to its dot runs through the words of no other', altered('notes', s => { Object.assign(s, { w: 660, h: 373, tips: [], legend: undefined, sizes: [{ k: 'dot', t: 'Games a day', lo: '40', hi: '1,500' }], cuts: [{ box: [32.8, 39, 660, 303] }],
  items: [[204.5,219.4,13.1],[102.3,303,13.1],[106.4,229.2,13.1],[167.7,283.3,13.1],[257.7,288.2,13.1],[81.9,303,13.1],[376.2,283.3,13.1],[372.1,298.1,13.1],[143.2,303,13.1],[65.6,303,9.6],[294.5,248.9,9.6],[396.7,234.1,9.6],[77.8,194.8,9.6],[225,239,9.6],[184.1,234.1,9.6],[155.5,303,9.6],[310.8,244,9.6],[53.3,283.3,9.6],[212.7,253.8,9.6],[368,239,5.9],[45.1,244,5.9],[188.2,239,5.9],[69.6,303,5.9],[65.6,248.9,5.9],[131,303,5.9],[257.7,234.1,5.9],[126.9,303,5.9],[53.3,278.4,5.9],[139.1,170.2,5.9],[163.7,273.5,5.9],[77.8,303,5.9],[45.1,303,5.9],[323.1,273.5,5.9],[175.9,303,3.7],[245.4,219.4,3.7],[212.7,229.2,3.7],[245.4,248.9,3.7],[143.2,278.4,3.7],[225,303,3.7],[86,244,3.7],[81.9,303,3.7],[61.5,224.3,3.7],[86,283.3,3.7],[61.5,303,3.7],[196.4,298.1,3.7],[253.6,135.7,3],[208.6,258.7,3],[601,234.1,3],[73.7,293.2,3],[53.3,283.3,3],[106.4,303,3],[245.4,199.7,3],[94.2,303,3],[135,303,3],[151.4,303,3],[294.5,244,3],[98.3,209.5,3],[77.8,303,3],[36.9,303,3],[502.9,66.8,13.1],[102.3,121,13.1],[61.5,180,13.1],[613.3,150.5,13.1],[65.6,155.4,9.6]].map(([x, y, r], i) => ({ k: 'dot', x, y, r, c: 's1', id: 'p:' + i })),
  notes: [['T112, School Lane', '18 m lane, last polished March 2021', 59], ['T138, Station Garden', '20 m wooden lane, last polished October 2020', 62], ['T125, Upper Avenue', '1,500 games a day, waxed April 2025', 60], ['T107, Upper Avenue', '800 games a day, not waxed since January 2020', 63], ['T137, Mill Lane', '1,500 games a day', 61]].map(([t, say, i]) => ({ t, say, ids: ['p:' + i], as: ['mark'] })) }) }), async t => {
  const [seen, hit] = await t.eval(`(()=>{const all=[...document.querySelectorAll('.markup > g')],words=all.map(g=>[...g.querySelectorAll('.callout text')].map(e=>e.getBoundingClientRect())),hit=[];let seen=0
    all.forEach((g,i)=>{for(const p of g.querySelectorAll('path')){if(p.closest('.callout'))continue;const m=p.getScreenCTM(),n=p.getTotalLength();if(n>12)seen++;for(let a=0;a<=n;a+=1){const q=p.getPointAtLength(a).matrixTransform(m);words.forEach((w,j)=>{if(j!==i&&w.some(b=>q.x>b.left&&q.x<b.right&&q.y>b.top&&q.y<b.bottom))hit.push(i+' on '+j)})}}})
    return [seen,[...new Set(hit)]]})()`)
  ok(seen >= 2, 'lines to look at: ' + seen)
  is(hit, [], 'lines on words')
})
test('notes: no line runs through another part or its number, and words that have to leave keep a number in their colour', altered('notes', s => { const p = PARTS(s); Object.assign(s, p, { h: 84, items: [...p.items.slice(0, 6), { k: 'rect', x: 0, y: 56, w: 700, h: 28, c: 's4', id: 'c:0', tip: 0 }, { k: 'rect', x: 0, y: 0, w: 700, h: 28, c: 's4', id: 'c:1', tip: 0 }], notes: [{ t: 'The middle one', say: 'of all three', c: '#dd3c3c', ids: ['b:1'], as: ['mark'], flat: 1 }] }) }), async t => {
  is(await t.eval(`document.querySelectorAll('.markup .callout').length`), 0, 'none in the picture')
  is(await t.eval(`[...document.querySelectorAll('.note:not(.unseen) i')].map(e=>[e.textContent,getComputedStyle(e).backgroundColor])`), [['1', 'rgb(221, 60, 60)']], 'its number above')
  is(await t.eval(`[...document.querySelectorAll('.over g:not(.out) .badge')].map(e=>e.textContent)`), ['1'], 'and at the part')
})
test('notes: a stretch runs on through the pictures under it, and its words have a rim and no box', altered('notes', s => { Object.assign(s, { h: 400, tips: [], items: [{ k: 'path', d: 'M20 160L300 170L600 150', c: 'base', id: 'p:0', sw: 2 }, { k: 'path', d: 'M20 300L300 340L600 320', c: 's1', id: 'q:0', sw: 2 }], notes: [{ t: 'The climb', say: '', ids: [], as: ['band'], c: 's8', in: [[200, 10, 420, 180]], run: 360 }] }) }), async t => {
  const low = await t.eval(`(()=>{const r=document.querySelector('.stage').getBoundingClientRect(),k=r.width/document.querySelector('.main').viewBox.baseVal.width;return Math.max(...[...document.querySelectorAll('.back path, .markup path')].map(e=>e.getBoundingClientRect()).filter(b=>b.width>150*k&&b.width<300*k&&b.height>50*k).map(b=>(b.bottom-r.top)/k))})()`)
  ok(low > 350 && low < 370, 'the stretch ends at ' + low)
  is(await t.eval(`[...document.querySelectorAll('.markup .callout')].map(g=>[g.textContent,g.querySelector('path').getAttribute('fill-opacity'),+g.querySelector('text').getAttribute('stroke-width')>2])`), [['The climb', '0', true]], 'the words')
})
test('notes: words fit into a narrow stretch, and a filled area counts only where it is', altered('notes', s => { Object.assign(s, { h: 300, tips: [], items: [{ k: 'area', d: 'M20 250L260 240L320 30L380 240L620 250L620 280L20 280Z', c: 's1', o: 0.2 }, { k: 'path', d: 'M20 250L260 240L320 30L380 240L620 250', c: 's1', id: 'p:0', sw: 2 }], notes: [{ t: 'The house is asleep', say: 'yet it goes on', ids: [], as: ['band'], c: 's8', in: [[100, 10, 170, 280]] }] }) }), async t => {
  const [x, w] = await t.eval(`(()=>{const r=document.querySelector('.stage').getBoundingClientRect(),k=r.width/document.querySelector('.main').viewBox.baseVal.width,b=document.querySelector('.markup .callout').getBoundingClientRect();return [((b.left+b.right)/2-r.left)/k,b.width/k]})()`)
  ok(Math.abs(x - 135) < 4 && w < 110, `the words are ${w} wide around ${x}`)
})
test('notes: words about one panel fold to stay in it', altered('notes', s => { Object.assign(s, { w: 720, h: 150, tips: [], cuts: [{ box: [40, 40, 350, 140] }, { box: [390, 40, 720, 140] }], items: [
  { k: 'text', x: 40, y: 26, t: 'desktop', s: 'strong' }, { k: 'text', x: 390, y: 26, t: 'mobile', s: 'strong' },
  ...[[40, 45, 270], [40, 95, 290]].map(([x, y, w], i) => ({ k: 'rect', x, y, w, h: 40, c: 's1', id: 'a:' + i })), ...[[390, 45, 180], [390, 95, 150]].map(([x, y, w], i) => ({ k: 'rect', x, y, w, h: 40, c: 's1', id: 'b:' + i }))],
  notes: [{ t: 'Nineteen percent more buyers per visitor', say: '', ids: ['b:0'], as: ['mark'] }] }) }), async t => {
  const [a, z] = await t.eval(`(()=>{const r=document.querySelector('.stage').getBoundingClientRect(),k=r.width/document.querySelector('.main').viewBox.baseVal.width,b=document.querySelector('.markup .callout').getBoundingClientRect();return [(b.left-r.left)/k,(b.right-r.left)/k]})()`)
  ok(a > 370 && z <= 721, `the words reach from ${a} to ${z}`)
})
const GIVEN = altered('notes', s => { Object.assign(s, { h: 120, notes: [], tips: [], items: [{ k: 'rect', x: 20, y: 20, w: 80, h: 40, c: '#eef4ea', id: 'a:0' }, { k: 'rect', x: 120, y: 20, w: 80, h: 40, c: '#cc2222', id: 'a:1' },
  { k: 'text', x: 20, y: 90, t: 'Opened in August', b: [['Opened in ', 0], ['August', 1]], s: 'label' }] }) })
const FILLS = `[...document.querySelectorAll('.main .shape, .main .edged')].map(e=>getComputedStyle(e).fill).filter(c=>c!=='none')`
test('colours: what was given is what is filled, and a pale one keeps an edge to be seen by', GIVEN, async t => {
  const fills = await t.eval(FILLS)
  ok(fills.includes('rgb(238, 244, 234)') && fills.includes('rgb(204, 34, 34)'), 'filled with ' + fills)
  ok(await t.eval(`[...document.querySelectorAll('.main path')].some(e=>{const s=getComputedStyle(e);return s.stroke!=='none'&&parseFloat(s.strokeWidth)>0&&s.fill!=='rgb(204, 34, 34)'})`), 'no edge around the pale one')
})
test('text: words in bold stand in the same line as the rest', GIVEN, async t => {
  is(await t.eval(`[...document.querySelectorAll('.stage text tspan')].map(e=>[e.textContent,+getComputedStyle(e).fontWeight>=600])`), [['Opened in ', false], ['August', true]], 'the words')
  is(await t.eval(`[...document.querySelectorAll('.stage text')].map(e=>e.textContent)`), ['Opened in August'], 'the line')
})
test('empty: no picture and no host leaves an empty page, not an error', { wide: [], narrow: [], data: '', spec: '' }, async t => is(await t.eval(`document.body.innerText.trim()`), '', 'text'))

let failed = 0
// The program carries its own copy of the page.
// Two lamps drawn by hand as marks, the second sent as what differs from the first.
const LAMPS = altered('notes', s => { const at = (i, x, c, more) => [{ k: 'art', pc: 1, x, y: 20, w: 40, h: 60, vb: '-10 -28 20 30', ...more, c, id: 'l:' + i }, { k: 'area', d: `M${x} 20L${x + 40} 20L${x + 40} 80L${x} 80L${x} 20Z`, of: '*', c, id: 'l:' + i, tip: i }]
  Object.assign(s, { w: 700, h: 120, notes: [], legend: undefined, cuts: undefined, items: [...at(0, 100, 's1', { art: ['g', {}, [['rect', { x: '-1', y: '-14', width: '2', height: '14', fill: '#667788' }], ['circle', { cy: '-20', r: '7', fill: '=own' }]]] }), ...at(1, 300, 's2', { same: 0, set: [[2, { r: '4' }]] })], tips: [['Porch', ['Watt', '7']], ['Cellar', ['Watt', '4']]] }) })
test('own marks: each in the colour of its row, on dark pages too, only what differs is sent, and one is lit whole', LAMPS, async t => {
  const seen = `[...document.querySelectorAll('.main .piece circle')].map(e=>[getComputedStyle(e).fill,e.getAttribute('r')])`, light = await t.eval(seen)
  is(light.map(q => q[1]), ['7', '4'], 'their own size')
  ok(light[0][0] !== light[1][0] && light.every(q => /^rgb/.test(q[0])), 'their own colour: ' + light)
  const [x, y] = await t.eval(`(()=>{const r=document.querySelectorAll('.main .piece')[1].getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`)
  await t.move(x, y); await t.wait(80)
  ok((await t.eval(TIP)).startsWith('Cellar'), 'says which: ' + await t.eval(TIP))
  is(await t.eval(`[...document.querySelectorAll('.over .piece circle')].map(e=>e.getAttribute('r'))`), ['4'], 'the lit one')
  await t.move(2, 2); await t.theme(true); await t.until(`getComputedStyle(document.documentElement).colorScheme==='dark'`, 'dark'); await t.wait(60)
  ok((await t.eval(seen)).every((q, i) => q[0] !== light[i][0]), 'the colours of a dark page')
})
if (!halves().every(h => readFileSync(at('app/page_text.blood'), 'utf8').includes(h))) { failed++; console.log('FAIL  app/page_text.blood is out of date: run page/build.mjs') }
// A picture with another one lying on it: a dot of each, close together on both sides of the plate's edge.
const PLATED = altered('notes', s => Object.assign(s, { w: 700, h: 200, notes: [], legend: undefined, cuts: undefined, tips: [['Behind', ['Load', '4']], ['On top', ['Load', '9']]], items: [{ k: 'dot', x: 392, y: 60, r: 5, c: 's1', id: 'a:0', tip: 0 },
  { k: 'area', d: 'M400 20L600 20L600 140L400 140L400 20Z', c: 'surface', lay: 1 }, { k: 'dot', x: 440, y: 60, r: 5, c: 's2', id: 'b:0', tip: 1 }] }))
test('insets: on the plate the pointer reads what is on it, beside the plate what lies under', PLATED, async t => {
  await t.move(...await spot(t, 408, 60)); await t.wait(200)
  ok(!(await t.eval(TIP)).startsWith('Behind'), 'on the plate it read what lies outside')
  await t.move(...await spot(t, 436, 62)); await t.wait(200)
  ok((await t.eval(TIP)).startsWith('On top'), 'on the plate: ' + await t.eval(TIP))
  await t.move(...await spot(t, 390, 62)); await t.wait(200)
  ok((await t.eval(TIP)).startsWith('Behind'), 'beside it: ' + await t.eval(TIP))
})
// A line across a bar in a colour of its own, which stays pale on a dark page.
const PALE = altered('notes', s => Object.assign(s, { w: 700, h: 100, notes: [], legend: undefined, cuts: undefined, tips: [], items: [{ k: 'rect', x: 20, y: 20, w: 400, h: 24, c: '#ffe9b0', id: 'a:0' },
  { k: 'path', d: 'M300 22V42', c: 'ink', sw: 3, id: 'a:0' }, { k: 'path', d: 'M600 22V42', c: 'ink', sw: 3, id: 'a:1' }] }))
test('lines: one across a pale bar is dark on a dark page too', PALE, async t => {
  await t.theme(true); await t.until(`getComputedStyle(document.documentElement).colorScheme==='dark'`, 'dark'); await t.wait(60)
  const [on, off] = await t.eval(`[...document.querySelectorAll('.main path')].filter(e=>/^M[36]00/.test(e.getAttribute('d'))).map(e=>+getComputedStyle(e).stroke.match(/\\d+/)[0])`)
  ok(on < 80 && off > 180, `over the bar ${on}, on the page ${off}`)
})
// A picture that plays: bars with their numbers, and a drawing with a clock and a count, at six moments.
const PLAYED = kind => {
  const scene = (w, i) => ({ w, h: 160, title: 'Playing', sub: 'Hour by hour', tips: [], legend: [], items: kind === 'chart'
    ? [{ k: 'text', x: 60, y: 44, t: 'Dock', s: 'label', a: 'end' }, { k: 'rect', x: 70, y: 30, w: 30 + i * 30, h: 20, c: 's1', id: 'a' }, { k: 'text', x: 106 + i * 30, y: 44, t: `${i * 17} boats`, s: 'label', id: 'a' }, { k: 'text', x: 0, y: 110, t: `${i * 17}`, s: 'F30' }]
    : [{ k: 'art', x: 0, y: 0, w: 300, h: 150, vb: '0 0 300 150', art: ['g', {}, [['rect', { x: '0', y: String(120 - i * 12), width: '120', height: '30', fill: '#2f7fd6' }]]], c: 'ink' }, { k: 'text', x: 160, y: 40, t: `${6 + i}:30`, s: 'F20' }, { k: 'text', x: 160, y: 70, t: `${i % 2 ? 'Filling' : 'Emptying'} ${i}.0`, s: 'label', ...(i === 3 ? {} : { tc: 's1' }) }] })
  const at = w => [{ name: 'Playing', spec: 'bar', made: false, scene: {}, steps: Array.from({ length: 6 }, (_, i) => ({ say: 'Hour by hour', at: `${6 + i}:30`, scene: scene(w, i) })) }]
  return { wide: at(720), narrow: at(360), data: 'C:/data/dock.csv', spec: 'bar' }
}
for (const kind of ['chart', 'drawing']) test(`playing: at every moment the words of a ${kind} are solid, and they are those of the moment on the clock`, PLAYED(kind), async t => {
  const seen = JSON.parse(await t.eval(`new Promise(done=>{
    const all=[],end=performance.now()+2600,solid=e=>{let o=1;for(let n=e;n&&n.nodeType===1;n=n.parentNode)o*=+getComputedStyle(n).opacity;return o}
    document.querySelector('button.play').click()
    const tick=()=>{all.push([document.querySelector('.clock').textContent,[...document.querySelectorAll('.stage text')].filter(e=>e.textContent&&!e.closest('.over')&&!e.matches('.ghost')).map(e=>[e.textContent,Math.round(solid(e)*100)/100])]);performance.now()<end?requestAnimationFrame(tick):done(JSON.stringify(all))}
    requestAnimationFrame(tick)})`))
  const p = PLAYED(kind).wide[0].steps, met = new Set(seen.map(f => f[0]))
  ok(seen.length > 60 && met.size >= 3, `it didn't play: ${seen.length} frames, ${[...met]}`)
  for (const [clock, words] of seen) {
    const q = p.find(s => clock.includes(s.at)); if (!q) throw new Error('the clock says ' + clock)
    is(words.map(w => w[0]).sort(), q.scene.items.filter(i => i.k === 'text').map(i => i.t).sort(), `the words at ${clock}`)
    ok(words.every(w => w[1] > 0.95), `faint at ${clock}: ${JSON.stringify(words)}`)
  }
}, { calm: false })
// Three layouts of one chart, told apart by their titles, and what fits the width is on the page.
const LAID = (() => { const p = fixture('files'), as = (l, w, t) => l.slice(0, 1).map(v => ({ ...v, scene: { ...v.scene, w: v.scene.w < w ? v.scene.w : w, title: t } })); return { ...p, wide: p.wide.map(v => ({ ...v, scene: { ...v.scene, title: 'Wide' } })), middle: as(structuredClone(p.wide), 520, 'Middle'), narrow: p.narrow.map(v => ({ ...v, scene: { ...v.scene, title: 'Narrow' } })) } })()
for (const [width, want] of [[1000, 'Wide'], [600, 'Middle'], [560, 'Middle'], [390, 'Narrow']]) test(`layouts: a page of ${width} pixels gets its own, ${want}`, LAID, async t => {
  ok((await t.eval(`document.body.innerText`)).includes(want), 'the title on the page')
}, { width })
// A pale grey somebody chose stays paler than the line that matters, on dark paper too.
const GREYS = altered('notes', s => Object.assign(s, { w: 700, h: 120, notes: [], legend: undefined, cuts: undefined, items: [{ k: 'line', d: 'M10 60L600 60', c: '#c9ced4', w: 1.5 }, { k: 'line', d: 'M10 90L600 90', c: 's1', w: 2.5 }] }))
test('pale grey: quiet on a dark page as on a light one', GREYS, async t => {
  await t.theme(true); await t.until(`getComputedStyle(document.documentElement).colorScheme==='dark'`, 'dark'); await t.wait(80)
  const [grey, main] = await t.eval(`[...document.querySelectorAll('.main path')].map(e=>getComputedStyle(e).stroke).filter(q=>/^rgb/.test(q)).map(q=>q.match(/\\d+/g).slice(0,3).reduce((a,b)=>a+ +b,0))`)
  ok(grey < 330 && grey < main, `grey ${grey}, line ${main}`)
})
const only = process.argv[2], names = tests.filter(t => !only || t.name.includes(only))
const began = Date.now()
const queue = [...names.entries()]
// A few at a time: with every tab open at once the page starves and the clock-bound checks mean nothing.
const worker = async () => { while (queue.length) await one(...queue.shift()) }
const one = async (i, { name, picture, run, how = {} }) => {
  const p = typeof picture === 'string' ? fixture(picture) : picture, file = at(`out/check/${i}.html`)
  writeFileSync(file, (how.html || (h => h))(pageWith(p)))
  const t = await b.tab(file, how)
  try { await run(t, p); if (t.errors.length) throw new Error(t.errors.join('\n')); console.log('ok    ' + name) } catch (e) { failed++; console.log('FAIL  ' + [name, e.message, ...t.errors].join('\n      ')) }
  await t.close()
}
await Promise.all(Array.from({ length: 5 }, worker))

// Timing runs alone, so that nothing else takes the processor.
if (!only || 'speed'.includes(only)) {
  const file = at('out/check/crowd.html')
  writeFileSync(file, pageWith(crowd(3000)))
  const t = await b.tab(file)
  const move = i => t.eval(`new Promise(done=>{const f=[];let l=performance.now();document.querySelectorAll('[role=tab]')[${i}].click();const first=performance.now()-l;l=performance.now();const s=n=>{f.push(n-l);l=n;document.querySelector('.stage[aria-busy]')?requestAnimationFrame(s):done([first,f.slice(1)])};requestAnimationFrame(s)})`)
  await t.wait(200)
  for (const [i, what] of [[1, 'dots to cells'], [0, 'cells to dots']]) {
    const [first, f] = await move(i), s = [...f].sort((a, b) => a - b)
    console.log(`speed 3,000 marks, ${what}: click ${first.toFixed(0)} ms, ${f.length} frames, middle ${s[s.length >> 1].toFixed(1)} ms, slowest ${s.at(-1).toFixed(1)} ms`)
    await t.wait(150)
  }
  const cost = await t.eval(`(()=>{const e=document.querySelector('.stage'),r=e.getBoundingClientRect(),t=[];const go=i=>new Promise(d=>{e.dispatchEvent(new PointerEvent('pointermove',{clientX:r.left+20+i*7,clientY:r.top+100+i*3,bubbles:true}));const a=performance.now();requestAnimationFrame(()=>{t.push(performance.now()-a);d()})});return (async()=>{let l=performance.now();const f=[];for(let i=0;i<60;i++){await go(i);const n=performance.now();f.push(n-l);l=n}f.sort((a,b)=>a-b);return [f[30],f[59]]})()})()`)
  console.log(`speed 3,000 marks, hovering: middle frame ${cost[0].toFixed(1)} ms, slowest ${cost[1].toFixed(1)} ms`)
  if (t.errors.length) { failed++; console.log(t.errors.join('\n')) }
}
await b.close()
console.log(`${failed ? failed + ' failed' : 'all ' + names.length + ' passed'} in ${((Date.now() - began) / 1000).toFixed(1)} s`)
process.exit(failed ? 1 : 0)
