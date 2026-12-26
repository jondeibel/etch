// Writes the scenes the page is checked with: `bun page/fixtures/make.mjs`. The layouts are simple stand-ins for the engine's.
import { readFileSync, writeFileSync } from 'node:fs'

const here = new URL('.', import.meta.url)
const data = n => readFileSync(new URL('../../gallery/data/' + n, here), 'utf8')
const num = n => n.toLocaleString('en-US')
const r1 = v => Math.round(v * 10) / 10
const wide = t => t.length * 6.3
const text = (x, y, t, s, a = 'start', id) => ({ k: 'text', x: r1(x), y: r1(y), t, a, s, ...(id ? { id } : {}) })
const line = (x0, y0, x1, y1, c = 'grid') => ({ k: 'path', d: `M${r1(x0)} ${r1(y0)}L${r1(x1)} ${r1(y1)}`, c, sw: 1 })
function both(name, views, info) {
  const at = w => views.map(v => ({ name: v.name, spec: v.spec, scene: v.scene(w), made: !!v.made }))
  const out = { wide: at(720), narrow: at(360), data: 'C:/data/' + info.file, spec: info.spec ?? views.filter(v => !v.made).map(v => v.spec).join('\n---\n') }
  if (name) writeFileSync(new URL(name + '.json', here), JSON.stringify(out))
  return out
}

// ---- 400 dots

const cars = JSON.parse(data('cars.json')).filter(c => c.Horsepower && c.Miles_per_Gallon).slice(0, 400)
export function scatter(rows, w, h) {
  const x0 = 34, x1 = w - 8, y0 = 10, y1 = h - 40, X = v => x0 + (v - 40) / 200 * (x1 - x0), Y = v => y1 - (v - 5) / 45 * (y1 - y0)
  const items = [], origins = ['USA', 'Europe', 'Japan']
  for (let v = 10; v <= 50; v += 10) items.push(line(x0, Math.round(Y(v)), x1, Math.round(Y(v))), text(x0 - 6, Y(v) + 4, String(v), 'tick', 'end'))
  for (let v = 50; v <= 225; v += w < 500 ? 50 : 25) items.push(text(X(v), y1 + 16, String(v), 'tick', 'middle'))
  items.push(line(x0, y1, x1, y1, 'axis'), text((x0 + x1) / 2, h - 6, 'Horsepower', 'axis', 'middle'))
  rows.forEach((c, i) => items.push({ k: 'dot', x: r1(X(c.Horsepower)), y: r1(Y(c.Miles_per_Gallon)), r: 4, c: 's' + (origins.indexOf(c.Origin) + 1), id: 'cars:' + i, tip: i }))
  const best = rows.reduce((a, c, i) => (c.Miles_per_Gallon > rows[a].Miles_per_Gallon ? i : a), 0), strong = rows.reduce((a, c, i) => (c.Horsepower > rows[a].Horsepower ? i : a), 0)
  for (const i of [best, strong]) { const c = rows[i], right = X(c.Horsepower) > w / 2; items.push(text(X(c.Horsepower) + (right ? 0 : 9), Y(c.Miles_per_Gallon) + (right ? -9 : 4), c.Name, 'label', right ? 'end' : 'start', 'cars:' + i)) }
  return {
    title: 'Every extra horsepower costs fuel', sub: 'Miles per gallon by horsepower, cars from 1970 to 1982', w, h, legend: origins.map((t, i) => ({ c: 's' + (i + 1), t })), items,
    tips: rows.map(c => [c.Name, ['Horsepower', String(c.Horsepower)], ['Miles per gallon', String(c.Miles_per_Gallon)], ['Origin', c.Origin], ['Year', c.Year.slice(0, 4)]]),
  }
}
both('scatter', [{ name: 'Cars', spec: '"Every extra horsepower costs fuel"\ndot x=Horsepower y=Miles_per_Gallon color=Origin', scene: w => scatter(cars, w, w < 500 ? 340 : 420) }], { file: 'cars.json' })

// ---- Four lines with a crosshair

const months = [...new Set(data('stocks.csv').trim().split(/\r?\n/).slice(1).map(l => l.split(',')[1]))]
const price = new Map(data('stocks.csv').trim().split(/\r?\n/).slice(1).map(l => l.split(',')).map(([s, d, p]) => [s + d, +p]))
both('lines', [{
  name: 'Prices', spec: '"Apple overtakes everyone but Google"\nline x=date y=price color=symbol',
  scene: w => {
    const h = w < 500 ? 280 : 340, x0 = 34, x1 = w - 56, y0 = 10, y1 = h - 26, names = ['AAPL', 'AMZN', 'IBM', 'MSFT'], items = []
    const X = i => x0 + i / (months.length - 1) * (x1 - x0), Y = v => y1 - v / 240 * (y1 - y0)
    for (let v = 0; v <= 200; v += 50) items.push(line(x0, Math.round(Y(v)), x1, Math.round(Y(v)), v ? 'grid' : 'axis'), text(x0 - 6, Y(v) + 4, String(v), 'tick', 'end'))
    months.forEach((m, i) => { if (/^Jan/.test(m) && (w > 500 || i % 24 === 0)) items.push(text(X(i), y1 + 17, m.slice(-4), 'tick', 'middle')) })
    const ends = []
    names.forEach((s, k) => {
      const pts = months.map((m, i) => [X(i), price.get(s + m)]).filter(p => p[1] !== undefined)
      items.push({ k: 'path', d: 'M' + pts.map(p => `${r1(p[0])} ${r1(Y(p[1]))}`).join('L'), c: 's' + (k + 1), sw: 2, id: 'symbol:' + s })
      const y = Y(pts.at(-1)[1])
      items.push({ k: 'dot', x: x1, y: r1(y), r: 4, c: 's' + (k + 1), id: 'symbol:' + s })
      ends.push(text(x1 + 9, y + 4, s, 'label', 'start', 'symbol:' + s))
    })
    ends.sort((a, b) => a.y - b.y).forEach((t, i) => { if (i && t.y < ends[i - 1].y + 14) t.y = ends[i - 1].y + 14 })
    items.push(...ends)
    return {
      title: 'Apple overtakes everyone', sub: 'Share price in dollars, by month', w, h, items, tips: [],
      cross: { x0, x1, y0, y1, stops: months.map((m, i) => [r1(X(i)), m, names.map((s, k) => ['s' + (k + 1), s, price.get(s + m)?.toFixed(2) ?? '']).filter(v => v[2])]) },
    }
  },
}], { file: 'stocks.csv' })

// ---- The same rows as a map, as bars and as dots

const all = JSON.parse(data('flare.json')), byId = new Map(all.map(n => [n.id, n]))
function groupOf(n) { let p = n; while (byId.get(p.parent)?.parent) p = byId.get(p.parent); return p.name }
const leaves = all.filter(n => n.size).map(n => ({ name: n.name, size: +n.size, group: groupOf(n) })).sort((a, b) => b.size - a.size).slice(0, 118)
const groups = [...Map.groupBy(leaves, l => l.group)].map(([name, rows]) => ({ name, rows, size: rows.reduce((s, r) => s + r.size, 0) })).sort((a, b) => b.size - a.size)
const toneOf = g => { const i = groups.findIndex(k => k.name === g); return i < 7 ? 's' + (i + 1) : 'other' }
leaves.forEach((l, i) => { l.id = 'files:' + i; l.tip = i })
const fileTips = leaves.map(l => [l.name, ['Bytes', num(l.size)], ['Part', l.group]])
const fileLegend = [...groups.slice(0, 7).map((g, i) => ({ c: 's' + (i + 1), t: g.name })), { c: 'other', t: 'Other' }]
function squares(list, x, y, w, h) {
  const out = [], total = list.reduce((s, l) => s + l.size, 0), k = w * h / total
  let rest = list.slice()
  while (rest.length) {
    const side = Math.min(w, h)
    let row = [], sum = 0, worst = Infinity
    while (rest.length) {
      const next = [...row, rest[0]], s = sum + rest[0].size * k, big = next[0].size * k, small = rest[0].size * k
      const bad = Math.max(side * side * big / (s * s), s * s / (side * side * small))
      if (bad > worst) break
      row = next; sum = s; worst = bad; rest.shift()
    }
    const thick = sum / side
    let at = 0
    for (const l of row) {
      const len = l.size * k / thick
      out.push(w >= h ? { l, x, y: y + at, w: thick, h: len } : { l, x: x + at, y, w: len, h: thick })
      at += len
    }
    if (w >= h) { x += thick; w -= thick } else { y += thick; h -= thick }
  }
  return out
}
const treemap = w => {
  const h = w < 500 ? 560 : 440, items = [], labels = [], tips = fileTips.slice()
  for (const g of squares(groups, 0, 0, w, h)) {
    const id = 'groups:' + g.l.name, tip = tips.push([g.l.name, ['Bytes', num(g.l.size)], ['Files', String(g.l.rows.length)]]) - 1
    const head = g.w > wide(g.l.name) + 8 && g.h > 40 ? 18 : 0
    items.push({ k: 'rect', x: r1(g.x + 1), y: r1(g.y + 1), w: r1(g.w - 2), h: r1(g.h - 2), r: 4, c: 'frame', id, tip })
    if (head) labels.push(text(g.x + 7, g.y + 15, g.l.name, 'head', 'start', id))
    for (const b of squares(g.l.rows, g.x + 3, g.y + 3 + head, g.w - 6, g.h - 6 - head)) {
      items.push({ k: 'rect', x: r1(b.x + 1), y: r1(b.y + 1), w: r1(Math.max(1, b.w - 2)), h: r1(Math.max(1, b.h - 2)), r: 2, c: toneOf(b.l.group), id: b.l.id, tip: b.l.tip })
      if (b.w > wide(b.l.name) + 12 && b.h > 20) labels.push(text(b.x + 7, b.y + 17, b.l.name, 'inside', 'start', b.l.id))
    }
  }
  return { title: 'Interaction is the heaviest part', sub: 'Every file, sized by bytes', w, h, legend: fileLegend, items: [...items, ...labels], tips }
}
const bars = w => {
  const n = 20, x0 = 158, x1 = w - 52, h = n * 24 + 4, items = [line(x0, 0, x0, h, 'axis')], max = leaves[0].size
  leaves.slice(0, n).forEach((l, i) => {
    const y = i * 24 + 4, W = l.size / max * (x1 - x0)
    items.push({ k: 'rect', x: x0, y, w: r1(W), h: 18, r: 4, round: 'right', c: toneOf(l.group), id: l.id, tip: l.tip })
    items.push(text(x0 - 8, y + 13, l.name, 'label', 'end', l.id), text(x0 + W + 6, y + 13, num(l.size), 'strong', 'start', l.id))
  })
  return { title: 'The twenty largest files', sub: 'Bytes', w, h, legend: fileLegend, items, tips: fileTips }
}
const strips = w => {
  const x0 = 66, x1 = w - 12, h = groups.length * 34 + 30, items = [], lo = Math.log(500), hi = Math.log(40000), X = v => x0 + (Math.log(v) - lo) / (hi - lo) * (x1 - x0)
  for (const v of [500, 1000, 2000, 5000, 10000, 20000, 40000]) if (w > 500 || v !== 2000 && v !== 20000) items.push(line(Math.round(X(v)), 0, Math.round(X(v)), h - 24), text(X(v), h - 8, num(v), 'tick', 'middle'))
  groups.forEach((g, i) => {
    items.push(text(x0 - 12, i * 34 + 21, g.name, 'label', 'end'))
    g.rows.forEach((l, k) => items.push({ k: 'dot', x: r1(X(l.size)), y: r1(i * 34 + 17 + ((k * 7) % 5 - 2) * 2.4), r: 5, c: toneOf(l.group), id: l.id, tip: l.tip }))
  })
  return { title: 'Most files are small everywhere', sub: 'Bytes per file, each step doubles', w, h, items, tips: fileTips }
}
both('files', [
  { name: 'Map', spec: 'box pack=size in=part color=part label=name', scene: treemap },
  { name: 'Largest', spec: 'bar x=size y=name color=part top 20 by size', scene: bars },
  { name: 'Dots by part', spec: 'dot x=log(size) y=part', scene: strips, made: true },
], { file: 'flare.json' })

// ---- Layers of an app, with arrows

const parts = [
  ['People', [['web', 'Web app', '412'], ['phone', 'Phone app', '268'], ['admin', 'Back office', '34']]],
  ['Edge', [['gate', 'Gateway', '714'], ['auth', 'Sign-in', '96']]],
  ['Services', [['cart', 'Cart', '188'], ['search', 'Search', '240'], ['pay', 'Payments', '51'], ['ship', 'Shipping', '44']]],
  ['Storage', [['orders', 'Orders', '239'], ['stock', 'Stock', '284'], ['queue', 'Queue', '95']]],
]
const calls = [['web', 'gate'], ['phone', 'gate'], ['admin', 'gate'], ['gate', 'auth'], ['gate', 'cart'], ['gate', 'search'], ['cart', 'pay'], ['cart', 'orders'], ['search', 'stock'], ['pay', 'queue'], ['queue', 'ship'], ['ship', 'orders'], ['cart', 'stock']]
const layered = w => {
  const thin = w < 500, bandH = 84, h = parts.length * (bandH + 16) - 16, at = new Map(), items = [], over = [], tips = []
  parts.forEach(([band, list], i) => {
    const y = i * (bandH + 16), gap = thin ? 8 : 28, bw = thin ? Math.min(100, (w - 16 - gap * (list.length - 1)) / list.length) : 124
    items.push({ k: 'rect', x: 0, y, w, h: bandH, r: 8, c: 'frame' }, text(12, y + 19, band, 'axis'))
    let x = (w - bw * list.length - gap * (list.length - 1)) / 2
    for (const [id, name, rate] of list) {
      const b = { x: Math.round(x), y: y + 30, w: Math.round(bw), h: 40 }
      at.set(id, b)
      over.push({ k: 'rect', ...b, r: 6, c: 'card', id: 'parts:' + id, tip: tips.push([name, ['Requests a second', rate], ['Layer', band]]) - 1 }, text(b.x + b.w / 2, b.y + 24, name, 'strong', 'middle', 'parts:' + id))
      x += bw + gap
    }
  })
  const lines = calls.map(([a, b], i) => {
    const A = at.get(a), B = at.get(b), same = A.y === B.y, outs = calls.filter(c => c[0] === a && at.get(c[1]).y !== A.y), ins = calls.filter(c => c[1] === b && at.get(c[0]).y !== B.y)
    let d
    if (same) { const right = B.x > A.x, x = right ? A.x + A.w : A.x, X = right ? B.x : B.x + B.w; d = `M${x} ${A.y + 20}L${X} ${B.y + 20}`; if (Math.abs(X - x) > 160) d = `M${A.x + A.w / 2} ${A.y + 40}C${A.x + A.w / 2} ${A.y + 62} ${B.x + B.w / 2} ${B.y + 62} ${B.x + B.w / 2} ${B.y + 40}` }
    else {
      const down = B.y > A.y, X = A.x + A.w * (outs.findIndex(c => c[1] === b) + 1) / (outs.length + 1), Y = down ? A.y + A.h : A.y
      const x = B.x + B.w * (ins.findIndex(c => c[0] === a) + 1) / (ins.length + 1), y = down ? B.y : B.y + B.h, m = (Y + y) / 2
      d = `M${r1(X)} ${Y}C${r1(X)} ${m} ${r1(x)} ${m} ${r1(x)} ${y}`
    }
    return { k: 'path', d, c: 'soft', sw: 1.5, id: 'calls:' + i, arrow: 1, ends: ['parts:' + a, 'parts:' + b] }
  })
  const bands = items.filter(i => i.k === 'rect'), names = items.filter(i => i.k === 'text')
  return { title: 'An order touches six parts', sub: 'Click a part to follow what it reaches', w, h, items: [...bands, ...lines, ...over, ...names], tips }
}
both('layers', [{ name: 'Layers', spec: 'parts box in=layer pack=layers label=name\ncalls arrow', scene: layered }], { file: 'shop.json' })

// ---- Who calls whom, in order

const who = ['Browser', 'Gateway', 'Cart', 'Payments', 'Queue']
const steps = [[0, 1, 'POST /order'], [1, 2, 'reserve(items)'], [2, 1, 'held for 10 min'], [1, 3, 'charge(card)'], [3, 3, 'check fraud'], [3, 1, 'paid'], [1, 4, 'order.paid'], [1, 0, '201 Created']]
const sequence = w => {
  const thin = w < 500, h = 56 + steps.length * 38 + 12, X = i => Math.round((i + 0.5) * w / who.length), items = [], bw = thin ? 66 : 104
  who.forEach((n, i) => items.push({ k: 'path', d: `M${X(i)} 30V${h}`, c: 'axis', sw: 1 }))
  steps.forEach(([a, b, t], i) => {
    const y = 62 + i * 38, id = 'steps:' + i, ends = ['who:' + a, 'who:' + b]
    if (a === b) items.push({ k: 'path', d: `M${X(a)} ${y - 6}H${X(a) + 24}V${y + 8}H${X(a) + 2}`, c: 's1', sw: 1.5, id, arrow: 1, ends, tip: i }, text(X(a) + (thin ? -8 : 32), y + 5, t, 'label', thin ? 'end' : 'start', id))
    else items.push({ k: 'path', d: `M${X(a)} ${y}H${X(b)}`, c: 's1', sw: 1.5, id, arrow: 1, ends, dash: b < a ? 1 : 0, tip: i }, text((X(a) + X(b)) / 2, y - 6, t, 'label', 'middle', id))
  })
  who.forEach((n, i) => items.push({ k: 'rect', x: X(i) - bw / 2, y: 0, w: bw, h: 30, r: 6, c: 'card', id: 'who:' + i, tip: steps.length + i }, text(X(i), 19, n, 'strong', 'middle', 'who:' + i)))
  return { title: 'Placing an order', sub: 'Eight calls, in order. Dashed ones are answers.', w, h, items, tips: [...steps.map(([a, b, t], i) => [t, ['From', who[a]], ['To', who[b]], ['Step', String(i + 1)]]), ...who.map((n, i) => [n, ['Calls made', String(steps.filter(s => s[0] === i).length)]])] }
}
both('sequence', [{ name: 'Order', spec: 'steps arrow rail label=call', scene: sequence }], { file: 'order.json' })

// ---- A grid of cells with a scale through zero

const years = data('global-temp.csv').trim().split(/\r?\n/).slice(1).map(l => l.split(',').map(Number)).filter(r => r[0] >= 1900 && r[0] < 2010)
both('cells', [{
  name: 'Years', spec: 'cell x=year%10 y=decade color=temp',
  scene: w => {
    const x0 = 44, cw = (w - x0) / 10, ch = 26, items = [], rows = [...new Set(years.map(r => Math.floor(r[0] / 10)))]
    rows.forEach((d, i) => items.push(text(x0 - 8, i * ch + 17, d + '0s', 'tick', 'end')))
    for (let k = 0; k < 10; k++) items.push(text(x0 + cw * (k + 0.5), rows.length * ch + 15, String(k), 'tick', 'middle'))
    years.forEach(([y, t], i) => items.push({ k: 'rect', x: r1(x0 + (y % 10) * cw + 1), y: rows.indexOf(Math.floor(y / 10)) * ch + 1, w: r1(cw - 2), h: ch - 2, r: 2, c: 'd' + Math.round(Math.max(-1, Math.min(1, t / 0.8)) * 100), id: 'years:' + y, tip: i }))
    return { title: 'The blue years are over', sub: 'Difference from the average temperature, °C', w, h: rows.length * ch + 22, items, tips: years.map(([y, t]) => [String(y), ['Difference', (t > 0 ? '+' : '') + t]]), ramp: { c: 'div', lo: '-0.8', hi: '+0.8', t: '°C' } }
  },
}], { file: 'global-temp.csv' })

// ---- 3,000 marks, only for timing: two views of the same rows

export function crowd(n = 3000) {
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const rows = Array.from({ length: n }, () => [rnd() * rnd(), rnd(), 1 + Math.floor(rnd() * 3)])
  const scene = (w, flip) => ({
    title: 'Three thousand', w, h: 440, legend: [1, 2, 3].map(i => ({ c: 's' + i, t: 'Kind ' + i })), tips: rows.map((r, i) => ['Row ' + i, ['Value', r[0].toFixed(3)]]),
    items: rows.map((r, i) => flip
      ? { k: 'rect', x: r1((i % 75) * w / 75 + 0.5), y: Math.floor(i / 75) * 11 + 0.5, w: r1(w / 75 - 1), h: 10, r: 1, c: 's' + r[2], id: 'rows:' + i, tip: i }
      : { k: 'dot', x: r1(8 + r[0] * (w - 16)), y: r1(8 + r[1] * 424), r: 4, c: 's' + r[2], id: 'rows:' + i, tip: i }),
  })
  return both(null, [{ name: 'Dots', spec: 'dot', scene: w => scene(w, false) }, { name: 'Cells', spec: 'cell', scene: w => scene(w, true) }], { file: 'crowd.csv' })
}
