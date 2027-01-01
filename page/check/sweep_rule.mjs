// Every cell of the table at the top of core/among.blood: rank, share, cum, change and prev, also one inside another, in each kind of picture,
// with times as dates, numbers and words and one or several rows at a spot. The sums here are written from that table and from nothing else.
// `bun page/check/sweep_rule.mjs EXE [SEED]`
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { same } from './says_truth.mjs'
const exe = process.argv[2]; let seed = +(process.argv[3] || 11)
const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, dir = join(tmpdir(), 'etch-sweep-rule-' + process.pid); mkdirSync(dir, { recursive: true })
const sum = l => l.reduce((a, b) => a + b, 0), mix = l => l.map(x => [R(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), two = n => String(n).padStart(2, '0')
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], TOWNS = ['Mill', 'Hill', 'Lake', 'Fern'], KINDS = ['Bread', 'Cake', 'Pie']
/** Each way to write a time: the column's name, what stands in the file, and how the picture says it. */
const TIMES = [
  ['month', i => `${2023 + Math.floor((i + 10) / 12)}-${two((i + 10) % 12 + 1)}`, i => `${MON[(i + 10) % 12]} ${2023 + Math.floor((i + 10) / 12)}`],
  ['date', i => `2024-03-${two(i + 4)}`, i => `Mar ${i + 4}`],
  ['year', i => 2018 + i], ['week', i => 8 + i], ['month', i => i + 3],
  ['month', i => MON[i]], ['month', i => MON[(i + 9) % 12], null, 'kept'], ['day', i => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'][i]], ['quarter', i => 'Q' + (i + 1), null, '', 4],
  ['week', i => 'Week ' + (i + 8)], ['hour', i => two(i + 8) + ':00', i => `${i + 8}:00`], ['season', i => `${2020 + i}/${21 + i}`],
  ['quarter', i => `Q${(i + 2) % 4 + 1} ${2023 + Math.floor((i + 2) / 4)}`], ['half', i => `H${i % 2 + 1} ${2022 + Math.floor(i / 2)}`], ['time', i => ['9am', '10am', '11am', '12pm', '1pm'][i]],
  ['decade', i => `${1970 + i * 10}s`], ['month', i => `${MON[(i + 10) % 12]} ${23 + Math.floor((i + 10) / 12)}`],
]
const jobs = [], add = (text, spec, want, title) => jobs.push({ text, spec, want, title: { ...title } })

/* The table. A spot is { w: whose line, i: which time, v: its total }. */
const at_once = (q, all) => all.filter(p => p.i === q.i), own = (q, all) => all.filter(p => p.w === q.w), so_far = (q, all) => own(q, all).filter(p => p.i <= q.i), first = (q, all) => own(q, all).reduce((a, b) => b.i < a.i ? b : a), before = (q, all) => own(q, all).filter(p => p.i < q.i).sort((a, b) => b.i - a.i)[0]
const place = (q, group) => 1 + group.filter(p => p.v > q.v).length, part = (q, group) => q.v / sum(group.map(p => p.v)) * 100, total = l => sum(l.map(p => p.v))
/** What each formula comes to where several names run over the same times: rank and share are at one time, the rest runs along each line. */
const LINES = {
  rank: { f: s => `rank(${s})`, of: (q, all) => place(q, at_once(q, all)), says: 'moment' },
  share: { f: s => `share(${s})`, of: (q, all) => part(q, at_once(q, all)), says: 'moment' },
  cum: { f: s => `cum(${s})`, of: (q, all) => total(so_far(q, all)) },
  change: { f: s => `change(${s})`, of: (q, all) => (q.v / first(q, all).v - 1) * 100 },
  prev: { f: s => `${s}-prev(${s})`, of: (q, all) => { const b = before(q, all); return b ? q.v - b.v : null }, whole: true },
  cum_share: { f: s => `cum(share(${s}))`, of: (q, all) => total(so_far(q, all)) / total(own(q, all)) * 100, says: 'line' },
  left: { f: s => `1-cum(share(${s}))`, of: (q, all) => 100 - total(so_far(q, all)) / total(own(q, all)) * 100, says: 'line' },
  share_cum: { f: s => `share(cum(${s}))`, of: (q, all) => total(so_far(q, all)) / sum(at_once(q, all).map(p => total(so_far(p, all)))) * 100, says: 'moment', whole: true },
  rank_cum: { f: s => `rank(cum(${s}))`, of: (q, all) => 1 + at_once(q, all).filter(p => total(so_far(p, all)) > total(so_far(q, all))).length, says: 'moment', whole: true },
  change_share: { f: s => `change(share(${s}))`, of: (q, all) => { const f = first(q, all); return (part(q, at_once(q, all)) / part(f, at_once(f, all)) - 1) * 100 }, says: 'moment', whole: true },
}
/** The same with only one line: rank and share are over all times. */
const ONE = { rank: (q, all) => place(q, all), share: (q, all) => part(q, all) }

/** The names along an axis, in the order in which their words stand there. */
const standing = (html, names, side) => { const view = html.split('"narrow"')[0]; return names.map(n => { const m = view.match(new RegExp(`"k":"text","x":([\\d.-]+),"y":([\\d.-]+),"t":"${n}"`)); return [n, m ? +m[side === 'x' ? 1 : 2] : NaN] }).sort((a, b) => a[1] - b[1]).map(p => p[0]) }
const wants = (spots, of, key) => new Map(spots.map(q => [key(q), of(q, spots)]))
let turn = 0
for (const [col, write, say, order, most] of TIMES) for (const per of [1, 2]) {
  turn += 1
  const label = say ?? (i => String(write(i))), m = most ?? 5, gaps = turn % 3 === 0, rows = [], spots = []
  for (let i = 0; i < m; i++) for (const w of TOWNS.slice(0, 3)) {
    if (gaps && i === 2 && w === 'Hill') continue
    const parts = Array.from({ length: per === 1 ? 1 : 1 + Math.floor(R() * 3) }, () => 5 + Math.floor(R() * 400)); if (per > 1 && !i) parts.push(7)
    for (const v of parts) rows.push([write(i), w, v]); spots.push({ w, i, v: sum(parts) })
  }
  const text = `${col},town,sales\n` + (order === 'kept' ? rows : mix(rows)).map(r => r.join(',')).join('\n') + '\n', S = per > 1 ? 'sum(sales)' : 'sales', key = q => `${q.w}|${label(q.i)}`
  for (const [name, { f, of, says, whole }] of Object.entries(LINES)) {
    if (whole && gaps) continue
    const want = wants(spots, of, key), title = { col: says === 'line' ? 'town' : col, within: !!says }, F = f(S)
    add(text, `line x=${col} y=${F} color=town`, want, gaps ? title : { ...title, drawn: q => spots.filter(p => p.w === q && of(p, spots) !== null).sort((a, b) => a.i - b.i).map(p => of(p, spots)), top: name.startsWith('rank') })
    add(text, `cell x=${col} y=town color=${F}`, want, title)
    if (turn % 2) { add(text, `cell x=town y=${col} color=${F}`, want, title); add(text, `line x=${col} y=${F} each=town`, want, title) } else { add(text, `dot x=${col} y=${F} color=town`, want, title); add(text, `line x=${col} y=${F} by=town`, want, title) }
    if (name === 'cum' || name === 'share') add(text, `area x=${col} y=${F} color=town`, want, title)
    // Side by side over time the rule for lines holds as well.
    // Bars of a running total stand on where a line has no reading.
    const stands = gaps && name.startsWith('cum') ? spots.concat({ w: 'Hill', i: 2, v: 0 }) : spots
    if (name !== 'left') add(text, `bar x=${col} y=${F} color=town group`, wants(stands, of, key), title)
    // Rows of one spot are added up first, whether or not the formula says so.
    if (per > 1) add(text, `line x=${col} y=${f('sales')} color=town`, want, title)
  }
  // One line.
  const line = spots.reduce((l, q) => { const o = l.find(p => p.i === q.i); if (o) o.v += q.v; else l.push({ w: '', i: q.i, v: q.v }); return l }, [])
  for (const name of ['rank', 'share', 'cum', 'change', 'prev', 'cum_share']) for (const mark of name === 'rank' ? ['line'] : ['line', 'bar']) add(text, `${mark} x=${col} y=${LINES[name].f('sum(sales)')}`, wants(line, ONE[name] ?? LINES[name].of, q => '|' + label(q.i)), { col, within: false })
  // `where`: whole things by their total, single rows at the same time.
  const tot = TOWNS.slice(0, 3).map(w => [w, total(spots.filter(q => q.w === w))]).sort((a, b) => b[1] - a[1]), stay = spots.filter(q => q.w !== tot[2][0])
  if (tot[1][1] > tot[2][1]) add(text, `line x=${col} y=sum(sales) color=town where rank(sum(sales))<=2`, wants(stay, q => q.v, key), { col, within: false })
  if (per === 1) add(text, `dot x=${col} y=sales color=town where rank(sales)<=1`, wants(spots.filter(q => place(q, at_once(q, spots)) === 1), q => q.v, key), { col, within: false })
}

/** Names that look like times, under what they are called. */
const ALIKE = [['person', ['May', 'June', 'April', 'August']], ['product', ['Q1', 'Q2', 'Q3', 'Q4']], ['model', ['H1', 'H2', 'W1', 'W2']], ['First Name', ['Summer', 'May', 'Autumn', 'June']], ['question', ['Q3', 'Q1', 'Q4', 'Q2']], ['size', ['8:30', '9:30', '10:30', '9:00']]]
/* Names: bars, the same split by a colour, panels, and tables of two kinds of names. */
for (let r = 0; r < 26; r++) {
  const [town, whole] = r < 14 ? ['town', TOWNS] : ALIKE[(r - 14) % ALIKE.length]
  const tick = town.includes(' ') ? '`' + town + '`' : town, per = 1 + r % 2, rows = [], spots = [], n = 3 + r % 2
  for (const w of whole.slice(0, n)) for (const k of KINDS) { const parts = Array.from({ length: per === 1 ? 1 : 2 + Math.floor(R() * 2) }, () => 5 + Math.floor(R() * 400)); for (const v of parts) rows.push([w, k, v]); spots.push({ w, k, v: sum(parts) }) }
  const text = `${town},kind,sales\n` + mix(rows).map(x => x.join(',')).join('\n') + '\n', S = 'sum(sales)', key = q => `${q.w}|${q.k}`, names = whole.slice(0, n), towns = names.map(w => ({ w, v: total(spots.filter(q => q.w === w)) }))
  if (new Set(towns.map(q => q.v)).size < n || new Set(spots.map(q => q.v)).size < spots.length) continue
  const same_town = (q, all) => all.filter(p => p.w === q.w), same_kind = (q, all) => all.filter(p => p.k === q.k), all_of = (q, all) => all
  // As the names stand: by name when the spec sorts them so.
  const az = [...names].sort(town === 'size' ? (a, b) => parseFloat(a.replace(':', '.')) - parseFloat(b.replace(':', '.')) : undefined), upto = (q, all) => all.filter(p => az.indexOf(p.w) <= az.indexOf(q.w)), flat = q => '|' + q.w, no = { within: false }
  for (const mark of ['bar', 'dot']) {
    add(text, `${mark} y=${tick} x=rank(${S})`, wants(towns, (q, all) => place(q, all), flat), no)
    add(text, `${mark} y=${tick} x=share(${S})`, wants(towns, (q, all) => part(q, all), flat), no)
    add(text, `${mark} y=${tick} x=cum(${S}) sort=${tick}`, wants(towns, (q, all) => total(upto(q, all)), flat), no)
    add(text, `${mark} y=${tick} x=cum(share(${S})) sort=${tick}`, wants(towns, (q, all) => total(upto(q, all)) / total(all) * 100, flat), no)
  }
  add(text, `bar y=${tick} x=1-share(${S})`, wants(towns, (q, all) => 100 - part(q, all), flat), no)
  add(text, `bar y=${tick} x=rank(${S}) color=kind group`, wants(spots, (q, all) => place(q, same_town(q, all)), key), { col: town, within: true })
  add(text, `bar y=${tick} x=share(${S}) color=kind`, wants(spots, (q, all) => part(q, same_town(q, all)), key), { col: town, within: true })
  add(text, `bar y=${tick} x=share(${S}) color=kind group`, wants(spots, (q, all) => part(q, same_kind(q, all)), key), { col: 'kind', within: true })
  add(text, `bar y=${tick} x=cum(${S}) color=kind group sort=${tick}`, wants(spots, (q, all) => total(upto(q, same_kind(q, all))), key), no)
  add(text, `bar y=${tick} x=rank(${S}) each=kind`, wants(spots, (q, all) => place(q, same_kind(q, all)), key), { col: 'kind', within: true })
  add(text, `bar y=${tick} x=share(${S}) each=kind`, wants(spots, (q, all) => part(q, same_kind(q, all)), key), { col: 'kind', within: true })
  add(text, `cell x=kind y=${tick} color=rank(${S})`, wants(spots, (q, all) => place(q, all), key), no)
  add(text, `cell x=kind y=${tick} color=share(${S})`, wants(spots, (q, all) => part(q, all), key), no)
  // In the order the names have on the axis, read off the picture.
  const along = (names, order, q, name) => names.filter(p => order.indexOf(name(p)) <= order.indexOf(name(q)))
  add(text, `bar y=${tick} x=cum(${S})`, html => { const o = standing(html, names, 'y'); return wants(towns, (q, all) => total(along(all, o, q, p => p.w)), flat) }, no)
  add(text, `bar x=${tick} y=cum(share(${S}))`, html => { const o = standing(html, names, 'x'); return wants(towns, (q, all) => total(along(all, o, q, p => p.w)) / total(all) * 100, flat) }, no)
  add(text, `cell x=kind y=${tick} color=cum(${S})`, html => { const o = standing(html, KINDS, 'x'); return wants(spots, (q, all) => total(along(same_town(q, all), o, q, p => p.k)), key) }, { col: town, within: true })
  add(text, `bar y=${tick} x=cum(${S}) each=kind`, html => { const o = standing(html, names, 'y'); return wants(spots, (q, all) => total(along(same_kind(q, all), o, q, p => p.w)), key) }, no)
  // Which things stay: by their whole total, also where each is split.
  const top = [...towns].sort((a, b) => b.v - a.v), kept = top.slice(0, n - 1).map(q => q.w), few = towns.filter(q => kept.includes(q.w)), big = towns.filter(q => q.v / total(towns) > 0.2)
  if (few.length > 2) { add(text, `bar y=${tick} x=${S} where rank(${S})<=${n - 1}`, wants(few, q => q.v, flat), no); add(text, `bar y=${tick} x=${S} color=kind where rank(${S})<=${n - 1}`, wants(spots.filter(q => kept.includes(q.w)), q => q.v, key), no) }
  if (big.length > 2) add(text, `bar y=${tick} x=${S} where share(${S})>20%`, wants(big, q => q.v, flat), no)
  // Sizes in digits have an order and lie on a scale like other numbers, so they only share the rule for what is compared.
  if (town === 'size') for (let k = jobs.length - 1; k >= 0 && jobs[k].text === text; k--) if (!/^cell .*(rank|share)\(|^bar y=size x=(rank|share)\(sum\(sales\)\)$/.test(jobs[k].spec)) jobs.splice(k, 1)
  // Said to be times, they are compared at each of them.
  if (r > 13) for (const f of ['rank', 'share']) add(text, `cell x=kind y=time(${town}) color=${f}(${S})`, wants(spots, (q, all) => (f === 'rank' ? place : part)(q, same_town(q, all)), key), { col: town, within: true })
}

/* Two times across each other. */
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
for (let r = 0; r < 8; r++) {
  const per = 1 + r % 2, rows = [], spots = []
  for (let d = 0; d < 3; d++) for (let h = 8; h < 12; h++) { const parts = Array.from({ length: per }, () => 1 + Math.floor(R() * 90)); parts.forEach((v, k) => rows.push([`2024-03-${two(4 + d)} ${two(h)}:${two(5 + 20 * k)}`, v])); spots.push({ d, h, v: sum(parts) }) }
  const text = 'at,n\n' + mix(rows).map(x => x.join(',')).join('\n') + '\n', key = q => `${DAYS[q.d]}|${q.h}`, no = { within: false }
  for (const [x, y] of [['hour(at)', 'weekday(at)'], ['weekday(at)', 'hour(at)']]) {
    add(text, `cell x=${x} y=${y} color=share(sum(n))`, wants(spots, (q, all) => part(q, all), key), no)
    add(text, `cell x=${x} y=${y} color=rank(sum(n))`, wants(spots, (q, all) => place(q, all), key), no)
    add(text, `cell x=${x} y=${y} color=cum(sum(n))`, wants(spots, (q, all) => total(all.filter(p => p.d === q.d && p.h <= q.h)), key), { col: 'day of the week', within: true })
  }
  const months = [], cells = []
  for (const y of [2022, 2023, 2024]) for (let m = 0; m < 6; m++) { const parts = Array.from({ length: per }, () => 1 + Math.floor(R() * 90)); parts.forEach((v, k) => months.push([`${y}-${two(m + 1)}-${two(3 + k)}`, v])); cells.push({ y, m, t: y * 12 + m, v: sum(parts) }) }
  const long = 'date,n\n' + mix(months).map(x => x.join(',')).join('\n') + '\n', at = q => `${q.y}|${MON[q.m]}`
  add(long, 'cell x=month(date) y=year(date) color=share(sum(n))', wants(cells, (q, all) => part(q, all), at), no)
  add(long, 'cell x=month(date) y=year(date) color=rank(sum(n))', wants(cells, (q, all) => place(q, all), at), no)
  add(long, 'cell x=month(date) y=year(date) color=cum(sum(n))', wants(cells, (q, all) => total(all.filter(p => p.t <= q.t)), at), no)
}

/** The figures of `Every value (…): Mill: Jan 2023 3, Feb 2023 1; Hill: …` as a map from "Mill|Jan 2023" to what is written. */
function values(said) {
  const l = said.split('\n').find(x => /^Every value \(/.test(x)), m = l?.match(/^Every value \((.*?)\): (.*?)\.?\s*$/); if (!m) return null
  const out = new Map(); for (const run of m[2].replace(/ \(\d+ rows?\)/g, '').replace(/(Mar \d+), 2024/g, '$1').split('; ')) { const q = run.match(/^(.+?): (.*)$/); for (const one of (q ? q[2] : run).split(/, (?=\S)/)) { const p = one.match(/^(.*) (\S+)$/); if (p) out.set((q ? q[1] : '') + '|' + p[1], p[2]) } }
  return { title: m[1], out }
}
/** The points of each line against its values: all of them on one straight scale, with a rank of 1 at the top and everything else growing upwards. */
let looked = 0
function drawn(html, { drawn: of, top }, bad) {
  const at = []; for (const w of TOWNS.slice(0, 3)) {
    const m = html.split('"narrow"')[0].match(new RegExp(`"k":"path","d":(\\d+|"[^"]*")[^{}]*"id":"line/0/${w}/`)); if (!m) return bad(`the line of ${w} isn't drawn`, '')
    // A long path stands somewhere else in the page.
    if (m[1][0] !== '"') return
    const ys = [...m[1].matchAll(/[ML][\d.-]+ ([\d.-]+)/g)].map(q => +q[1]), vs = of(w); if (ys.length !== vs.length) return bad(`${w} has ${vs.length} values and ${ys.length} points`, m[1]); ys.forEach((y, k) => at.push([vs[k], y])) }
  at.sort((a, b) => a[0] - b[0]); const [lo, hi] = [at[0], at.at(-1)]; if (hi[0] === lo[0]) return; const slope = (hi[1] - lo[1]) / (hi[0] - lo[0]); looked += 1
  if (slope > 0 !== !!top) bad(top ? 'rank 1 is at the bottom' : 'more is drawn lower', at.join(' ')); for (const [v, y] of at) if (Math.abs(lo[1] + slope * (v - lo[0]) - y) > 1.2) return bad(`${v} is drawn off its scale by ${(lo[1] + slope * (v - lo[0]) - y).toFixed(1)}`, at.join(' ')) }
const faults = [], todo = jobs.map((j, i) => [j, i])
await Promise.all(Array.from({ length: 10 }, async () => { while (todo.length) {
  const [{ text, spec, want: asked, title }, i] = todo.shift(), f = join(dir, 't' + i); writeFileSync(f + '.csv', text)
  const p = Bun.spawn([exe, f + '.csv', spec, '-o', f + '.html', '--replace'], { env: { ...process.env, ETCH_NO_UPDATE: '1' }, stdout: 'pipe', stderr: 'pipe' }), said = (await new Response(p.stdout).text()).replace(/\r/g, ''); await p.exited
  const out = [], bad = (why, what) => out.push(`${why} | ${String(what).slice(0, 230)}`), html = await Bun.file(f + '.html').text().catch(() => ''), want = typeof asked === 'function' ? asked(html) : asked, got = values(said), key = text.split('\n', 2).join(' / ')
  if (/^WRONG/m.test(said) || !got) bad('no values are told', said.slice(0, 200))
  else {
    for (const [k, v] of want) { const s = got.out.get(k) ?? got.out.get(k.split('|').reverse().join('|')); if (v === null) { if (s !== undefined && s !== '–') bad(`${k} has nothing before it`, s) } else if (s === undefined) bad(`${k} isn't told, ${v}`, [...got.out].slice(0, 6).join(' ')); else if (!same(s, v)) bad(`${k} is ${+v.toFixed(2)}`, s) }
    if (got.out.size > want.size) bad(`${got.out.size} values for ${want.size} spots`, [...got.out].slice(0, 6).join(' '))
    if (title.drawn) drawn(html, title, bad)
    // Whatever compares less than the whole picture says so, and nothing else does.
    if (title.within !== / within each /.test(got.title) || title.within && !new RegExp(`within each ${title.col}`, 'i').test(got.title)) bad(title.within ? `the title doesn't say "within each ${title.col}"` : 'the title speaks of a part, and it is the whole', got.title)
  }
  if (out.length) faults.push([i, spec, key, out])
} }))
faults.sort((a, b) => a[0] - b[0]); console.log(`${jobs.length} charts of the rule, ${faults.length} at fault, ${looked} looked at as drawn`)
for (const [i, s, k, l] of faults) { console.log(`[${i}] ${s.replace(/\n/g, ' ;; ')} | ${k}`); for (const x of l.slice(0, 3)) console.log('   ' + x) }
if (process.argv.includes('--keep')) console.log(dir); else rmSync(dir, { recursive: true, force: true })
