// What was asked for wins, months that have only begun decide nothing, and gaps don't tilt an average: lines and bars over time, against sums made here. Run by sweep.mjs.
import { writeFileSync, mkdirSync } from 'node:fs'
import { pic } from './sweep_pic.mjs'
const EXE = process.argv[2], OUT = 'out/check/sweep3/'; mkdirSync(OUT, { recursive: true })
let seed = 5; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, int = (a, b) => a + Math.floor(rnd() * (b - a + 1))
const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), DAY = 864e5, iso = t => new Date(t).toISOString().slice(0, 10)
const jobs = [], add = (name, text, spec, check) => jobs.push({ name, text, spec, check })
const lines = s => s.items.filter(i => i.k === 'path' && /^line\//.test(i.id || '')), words = s => s.items.filter(i => i.k === 'text').map(i => i.t)
const named = (s, k) => (s.legend || []).some(l => String(l.t ?? l.name ?? l[0]).split(' ').includes(k)) || words(s).some(t => String(t).split(/\s+/).includes(k))
const colour = (s, k) => lines(s).find(i => i.id.split('/').includes(k) || i.id.split('/').some(q => q.endsWith(' ' + k)))?.c

// Lines split by a number: years, shops, machines. Each has its name somewhere, and a colour that was given is the colour it has.
const SEASON = [18, 15, 9, 2, -6, -14, -12, -6, -1, 4, 10, 17]
for (const [col, keys] of [['year', [6, 8, 9, 12].map(n => Array.from({ length: n }, (_, i) => 2024 - n + i))], ['store', [[12, 14, 17, 21, 30, 33, 41, 56], [101, 102, 105, 109, 120, 131]]], ['machine', [[1, 2, 3, 4, 5, 6, 7]]]].flatMap(([c, all]) => all.map(k => [c, k]))) {
  const text = `${col},month,date,sold\n` + keys.flatMap((k, i) => MON.map((m, j) => `${k},${m},${col === 'year' ? k : 2023}-${String(j + 1).padStart(2, '0')},${200 + i * 9 + SEASON[j] + int(0, 2)}`)).join('\n') + '\n', [a, b] = [keys[1], keys[3]].map(String), S = 'line x=month y=sold color=' + col
  const all = (s, say) => { for (const k of keys) if (!named(s, String(k))) say(`${k} has no name`) }
  const own = (s, say) => { const [p, q] = [colour(s, a), colour(s, b)]; if (!p || !q || p === q || [p, q].includes('other')) say(`${a} is ${p} and ${b} is ${q}`) }
  add(`${col}${keys.length}-plain`, text, S, (s, said, say) => { all(s, say); if (col !== 'year' && lines(s).some(l => l.c === 'other')) say('gray, though these are no years'); if (col !== 'year' && /as one line|the last, is in colour/.test(said)) say('takes them for years') })
  for (const [n, spec] of [['line', `${S} ${a}=red ${b}=blue`], ['style', `${S}\nstyle ${a}=red ${b}=blue`]]) add(`${col}${keys.length}-${n}`, text, spec, (s, said, say) => { all(s, say); own(s, say) })
  for (const [n, spec] of [['ramp', `${S}\nstyle ramp=viridis`], ['colors', `${S}\nstyle colors=red,blue,green,teal,orange,purple,pink,brown,black,gold,navy,olive`]]) add(`${col}${keys.length}-${n}`, text, spec, (s, said, say) => { all(s, say); if (lines(s).some(l => l.c === 'other')) say('gray in spite of its colours') })
  for (const f of [a, `"${a}"`]) add(`${col}${keys.length}-focus`, text, `${S} focus=${f}`, (s, said, say) => { all(s, say); const lit = lines(s).filter(l => l.c !== 'other').map(l => l.id); if (lit.length !== 1 || !colour(s, a) || colour(s, a) === 'other') say(`in colour: ${lit.join(' ') || 'none'}, asked for ${a}`) })
}

// Days that begin or end inside a month, a week or a year.
const from = (t, by) => { const d = new Date(t); return by === 'month' ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) : by === 'year' ? Date.UTC(d.getUTCFullYear(), 0, 1) : t - ((d.getUTCDay() + 6) % 7) * DAY }
const after = (t, by) => { const d = new Date(t); return by === 'month' ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) : by === 'year' ? Date.UTC(d.getUTCFullYear() + 1, 0, 1) : t + 7 * DAY }
for (const by of ['month', 'week', 'year']) for (const [head, tail] of [[0, 0], [0, 0.35], [0.4, 0], [0.5, 0.5], [0, 0.7]]) for (const mark of ['line', 'bar', 'area']) for (const how of ['sum(sold)', 'count()', 'avg(sold)']) {
  let t = Date.UTC(2021, 0, 4); t = from(t, by); const starts = [t]; for (let k = 0; k < { month: 9, week: 10, year: 4 }[by]; k++) starts.push(after(starts.at(-1), by))
  const end = starts.at(-1), first = starts[0] + Math.floor((starts[1] - starts[0]) / DAY * head) * DAY, last = starts.at(-2) + (tail ? Math.ceil((end - starts.at(-2)) / DAY * tail) * DAY : end - starts.at(-2)), rows = []
  for (let d = first; d < last; d += DAY) rows.push([d, 30 + Math.round((d - first) / DAY / 20) + int(0, 6)])
  const sum = k => rows.filter(r => from(r[0], by) === k).reduce((a, r) => a + (how === 'count()' ? 1 : r[1]), 0), cut = [...head ? [starts[0]] : [], ...tail ? [starts.at(-2)] : []], whole = starts.slice(0, -1).filter(k => !cut.includes(k))
  add(`${by}-${head}-${tail}-${mark}-${how}`, 'day,sold\n' + rows.map(r => iso(r[0]) + ',' + r[1]).join('\n') + '\n', `${mark} x=bin(day,${by}) y=${how}`, (s, said, say) => {
    const told = /only partly in the data/.test(said), want = cut.length > 0 && !how.startsWith('avg'); if (told !== want) { say(`${told ? 'told' : 'not told'} of a stretch that is cut short`); return }
    // Over a narrow bar the words stand in two lines, "to" and under it "Sep 9".
    const all = words(s), mark_ = all.flatMap((t, i) => /^(to|from)$/.test(t) ? [t + ' ' + all[i + 1]] : [t]).filter(t => /^(to|from) [A-Z][a-z]{2}( \d+)?$/.test(t)).length; if (mark_ !== (want ? cut.length : 0)) say(`${mark_} marked in the picture for ${want ? cut.length : 0}`)
    if (how.startsWith('avg')) return
    const v = whole.map(sum), rise = (v.at(-1) / v[0] - 1) * 100, m = said.match(/, (up|down) ([\d.]+)%; peak/); if (m && Math.abs((m[1] === 'up' ? 1 : -1) * +m[2] - rise) > 0.6) say(`${m[0]}, is ${rise.toFixed(1)}%`)
    const low = said.match(/ is lowest at ([\d,]+)/); if (low && +low[1].replace(/,/g, '') !== Math.min(...v)) say(`${low[0]}, is ${Math.min(...v)}`)
    const title = s.title.match(/(up|down) ([\d.]+)%/); if (title && Math.abs((title[1] === 'up' ? 1 : -1) * +title[2] - rise) > 0.6) say(`title ${title[0]}, is ${rise.toFixed(1)}%`)
  })
}

// A season on a slope with months, weekdays or hours missing: the average over a full cycle says what it says of the whole run.
const WEEK = [80, 78, 79, 85, 110, 170, 130], HOURS = Array.from({ length: 24 }, (_, h) => 40 + 30 * Math.sin((h - 6) / 24 * 6.283))
for (const [kind, n, turn] of [['month', 72, 12], ['month', 48, 12], ['day', 84, 7], ['hour', 240, 24]]) for (const slope of [0, 0.004, -0.002]) for (let round = 0; round < 6; round++) {
  const s0 = i => (kind === 'month' ? 1000 + 22 * SEASON[i % 12] : kind === 'day' ? WEEK[i % 7] : HOURS[i % 24]) * (1 + slope * i) * (1 + (rnd() - 0.5) * 0.02), xs = Array.from({ length: n }, (_, i) => +s0(i).toFixed(2)), out = new Set()
  for (let k = 0; k < round; k++) { const at = int(2, n - 6), long = int(1, kind === 'month' ? 3 : kind === 'day' ? 1 : 6); for (let q = at; q < at + long; q++) out.add(q) }
  const when = i => kind === 'month' ? `${2018 + Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}` : kind === 'day' ? iso(Date.UTC(2025, 2, 3 + i)) : new Date(Date.UTC(2025, 2, 3, i)).toISOString().slice(0, 16).replace('T', ' ')
  const mean = i => { const h = turn / 2; let a = 0; for (let k = -Math.floor(h); k <= Math.floor(h); k++) a += xs[i + k] * (turn % 2 === 0 && Math.abs(k) === h ? 0.5 : 1); return a / turn }, half = Math.floor(turn / 2)
  add(`gaps-${kind}${n}-${slope}-${out.size}`, 'at,used\n' + xs.map((x, i) => out.has(i) ? '' : `${when(i)},${x}`).filter(Boolean).join('\n') + '\n', 'line x=at y=used', (s, said, say) => {
    const m = said.match(/Without the regular ups and downs, as a \S+ average: ([\d,.]+) \S+ (.*?) to ([\d,.]+) \S+ (.*?)(?:, (?:up|down|unchanged).*)?\.$/m); if (!m) { if (out.size < turn * 0.6) say('no average over a full cycle'); return }
    const [a, z] = [m[1], m[3]].map(t => +t.replace(/,/g, '')), [p, q] = [m[2], m[4]].map((t, k) => { const at = kind === 'month' ? (+t.slice(-4) - 2018) * 12 + MON.indexOf(t.slice(0, 3)) : (Date.parse(t.replace(/, (\d{4})$/, ' $1').replace(/, (\d+:\d+)$/, ' 2025 $1') + 'Z') - Date.UTC(2025, 2, 3)) / (kind === 'day' ? DAY : 36e5); if (!(at >= half && at < n - half)) { say(`${t} is step ${at}`); return NaN } return mean(at) })
    if (out.size < turn * 0.2 && (Math.abs(a / p - 1) > 0.02 || Math.abs(z / q - 1) > 0.02)) say(`${a} to ${z}, is ${p.toFixed(1)} to ${q.toFixed(1)}`)
    const said_ = z / a - 1, is = q / p - 1; if (Math.abs(said_ - is) > 0.035) say(`goes ${(said_ * 100).toFixed(1)}%, is ${(is * 100).toFixed(1)}%`)
  })
}
// The same in a table that is made with months first, and in a figure beside it.
for (const by of ['month', 'week']) for (const tail of [0, 0.4]) for (const mark of ['line', 'bar']) {
  const starts = by === 'month' ? Array.from({ length: 9 }, (_, k) => Date.UTC(2023, k, 1)) : Array.from({ length: 11 }, (_, k) => Date.UTC(2023, 0, 2 + 7 * k)), last = starts.at(-2) + (tail ? Math.ceil((starts.at(-1) - starts.at(-2)) / DAY * tail) * DAY : starts.at(-1) - starts.at(-2)), rows = []
  for (let d = starts[0]; d < last; d += DAY) rows.push(iso(d) + ',' + int(30, 40))
  for (const [tag, sum] of [['', false], ['stat "{round((last(sold)/first(sold)-1)*100)}%" "Change"\n', true]]) add(`made-${by}-${tail}-${mark}${sum ? '-stat' : ''}`, 'day,sold\n' + rows.join('\n') + '\n', `set m = \`@\` at=bin(day,${by}) sold=sum(sold)\n${tag}m ${mark} x=at y=sold`, (s, said, say) => {
    if (/only partly in the data/.test(said) !== tail > 0) say('a stretch cut short, told wrongly'); if (sum && /takes in .* only to/.test(said) !== tail > 0) say('a figure over a stretch cut short, told wrongly') })
}
// Every axis of dates says which year it is, at any width.
for (const [step, how] of [[1, i => iso(Date.UTC(2025, 2, 3 + i))], [7, i => iso(Date.UTC(2024, 9, 7 + 7 * i))], [30, i => iso(Date.UTC(2023, 7 + i, 1)).slice(0, 7)]]) for (const n of [4, 9, 14, 24]) for (const m of ['bar x=at y=v', 'line x=at y=v', 'dot x=at y=v', 'area x=at y=v']) add(`year-${step}-${n}-${m[0]}`, 'at,v\n' + Array.from({ length: n }, (_, i) => `${how(i)},${int(20, 90)}`).join('\n') + '\n', m, (s, said, say) => {
  const ticks = s.items.filter(i => i.k === 'text' && i.s === 'tick').map(i => i.t); if (!ticks.some(t => /20\d\d/.test(t)) && !/20\d\d/.test(s.sub)) say('no year at ' + ticks.join(' | ')) })
// Quarter hours: no full hour is pushed out by the last reading a few minutes past it.
for (const n of [13, 17, 25, 37]) for (const both of [0, 1]) add(`hours-${n}-${both}`, 'at,v\n' + Array.from({ length: n * 3 }, (_, i) => `2025-03-04 ${String(9 + Math.floor((i * 5 + 1) / 60)).padStart(2, '0')}:${String((i * 5 + 1) % 60).padStart(2, '0')},${int(1, 60)}`).join('\n') + '\n', `bar x=bin(at,15m) y=count()${both ? '\ndot x=at y=v' : ''}`, (s, said, say) => {
  const h = s.items.filter(i => i.k === 'text' && i.s === 'tick' && /^\d\d:00$/.test(i.t)).map(i => +i.t.slice(0, 2)), last = 9 + Math.floor((n * 15 - 4) / 60); if (h.length > 1 && h.at(-1) + h[1] - h[0] <= last) say(`hours ${h.join(' ')} of readings up to ${last}`) })
// Hollow dots on lines are the only dots, one for each reading.
for (const n of [5, 12, 26]) for (const c of ['', ' color=team']) { const teams = c ? ['North', 'South', 'West'] : ['North']; add(`hollow-${n}${c}`, 'at,team,v\n' + Array.from({ length: n }, (_, i) => teams.map((t, k) => `${2024 + Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')},${t},${20 + 15 * k + int(0, 9)}`)).flat().join('\n') + '\n', `line x=at y=v${c}\ndot hollow x=at y=v${c}`, (s, said, say) => { const d = s.items.filter(i => i.k === 'dot').length; if (d !== n * teams.length) say(`${d} dots for ${n * teams.length}`) }) }
// In a grid either every cell has its figure or none has, and none runs out of its cell.
for (const n of [6, 12, 18]) for (const most of [90, 3000, 60000]) add(`grid-${n}-${most}`, 'at,team,v\n' + Array.from({ length: n }, (_, i) => ['North', 'South'].map(t => `${2024 + Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')},${t},${int(most * 0.4, most)}`)).flat().join('\n') + '\n', 'cell x=at y=team color=v', (s, said, say) => {
  const cells = s.items.filter(i => i.k === 'rect' && i.id), has = s.items.filter(i => i.k === 'text' && i.on && i.id); if (has.length && has.length !== cells.length) say(`${has.length} figures in ${cells.length} cells`)
  for (const t of has) { const r = cells.find(c => c.id === t.id); if (r && t.t.length * 4.6 > r.w + 2) say(`"${t.t}" in ${r.w}`) } })
// A line at zero has no figure of its own, one elsewhere does.
for (const at of [0, 5]) add(`zero-${at}`, 'at,v\n' + Array.from({ length: 20 }, (_, i) => `${i},${int(-20, 20)}`).join('\n') + '\n', `line x=at y=v\nrule y=${at}`, (s, said, say) => { const has = s.items.some(i => i.k === 'text' && i.s === 'strong' && i.t === String(at)); if (has !== at > 0) say(has ? 'a figure at zero' : 'no figure') })
// A line's total counts every row, whatever it leaves out of its comparison; months, quarters and shares that are cut short decide nothing.
for (const n of [243, 255, 300, 365, 365 * 3 + 100, 365 * 4 + 200]) { const rows = Array.from({ length: n }, (_, i) => [Date.UTC(2021, 0, 1) + i * DAY, int(30, 50)]), text = 'day,sold\n' + rows.map(r => iso(r[0]) + ',' + r[1]).join('\n') + '\n', all = rows.reduce((a, r) => a + r[1], 0), after_ = new Date(rows.at(-1)[0] + DAY), cut = after_.getUTCDate() !== 1, Q = m => 'Q' + (Math.floor(m / 3) + 1)
  const total = (want, s, said, say) => { const m = said.match(/([\d,.]+) in all/); if (m && Math.abs(+m[1].replace(/,/g, '') / want - 1) > 0.001) say(`${m[0]}, is ${want}`) }
  for (const mark of ['line', 'area']) for (const [how, want] of [['count()', n], ['sum(sold)', all]]) add(`total-${n}-${mark}-${how}`, text, `${mark} x=bin(day,month) y=${how}`, (s, said, say) => { if (how === 'count()' && !/in all/.test(said)) say('no total'); total(want, s, said, say) })
  for (const [spec, key] of [['bar x=month(day) y=sum(sold)', d => MON[d.getUTCMonth()]], ['bar x=month(day) y=share(sum(sold))', d => MON[d.getUTCMonth()]], ['bar x=quarter(day) y=sum(sold)', d => Q(d.getUTCMonth())], ['bar y=month(day) x=count()', d => MON[d.getUTCMonth()]]]) add(`turn-${n}-${spec}`, text, spec, (s, said, say) => {
    // How many of its days each month or quarter has, against the one that has most.
    const has = {}, days = {}; for (const [t, v] of rows) { const k = key(new Date(t)); has[k] = (has[k] || 0) + (spec.includes('count') ? 1 : v); days[k] = (days[k] || 0) + 1 }
    const full = {}; for (let y = 2021; y <= (n > 366 ? new Date(rows.at(-1)[0]).getUTCFullYear() : 2021); y++) for (let d = Date.UTC(y, 0, 1); d < Date.UTC(y + 1, 0, 1); d += DAY) { const k = key(new Date(d)); full[k] = (full[k] || 0) + 1 }
    const part = Object.keys(has).filter(k => days[k] / full[k] < 0.88 * Math.max(...Object.keys(has).map(q => days[q] / full[q]))), told = /only partly in the data/.test(said); if (told !== part.length > 0) say(`${told ? 'told' : 'not told'}, cut short are ${part.join(' ') || 'none'}`)
    for (const m of said.matchAll(/(\w+) is (lowest|highest) at/g)) if (part.length === Object.keys(has).length - 1) say(`${m[0]} beside nothing whole`); else if (part.includes(m[1])) say(`${m[0]} though it is cut short`)
    const over = s.items.filter(i => i.k === 'text' && / of \d+ years$/.test(i.t)).map(i => { const w = i.t.length * 5.4, l = i.a === 'end' ? i.x - w : i.a === 'middle' ? i.x - w / 2 : i.x; return [l, l + w, i.y] }); if (over.some((a, i) => over.some((b, j) => j < i && a[0] < b[1] && b[0] < a[1] && Math.abs(a[2] - b[2]) < 10))) say('words about missing years lie over each other')
    if (!spec.includes('share')) total(spec.includes('count') ? n : all, s, said, say) }) }
// In small charts beside each other the words about a stretch cut short stand in their own.
for (const n of [3, 5, 7, 9]) for (const how of ['line', 'area', 'bar']) { const text = 'day,shop,sold\n' + Array.from({ length: 255 }, (_, i) => Array.from({ length: n }, (_, k) => `${iso(Date.UTC(2024, 0, 1) + i * DAY)},S${k + 1},${(k + 1) * 6 + int(0, 2)}`)).flat().join('\n') + '\n'
  add(`panels-${n}-${how}`, text, `${how} x=bin(day,month) y=sum(sold) each=shop`, (s, said, say) => {
    const heads = s.items.filter(i => i.k === 'text' && /^S\d$/.test(i.t)), at = s.items.filter(i => i.k === 'text' && /^to Sep \d+$/.test(i.t)), cols = [...new Set(heads.map(h => Math.round(h.x)))].sort((a, b) => a - b); if (!at.length) return
    for (const w of at) { const wide = w.t.length * 5.6, l = w.a === 'end' ? w.x - wide : w.a === 'middle' ? w.x - wide / 2 : w.x, r = l + wide, next = cols.find(c => c > l + 12 && c < r - 6); if (next !== undefined) say(`"${w.t}" at ${Math.round(l)} to ${Math.round(r)} runs into the chart at ${next}`) } }) }
// Every step shows the rows it names, whether its filter stands behind the `>` or on a line below it.
for (const base of ['', ' where town=North', '\nwhere town=North', '\nwhere day>0']) for (const how of ['below', 'behind', 'mixed']) for (const order of [['North', 'South', 'West'], ['South', 'North'], ['West', 'South', 'North', 'West']]) { const v = {}, rows = []; for (const [k, t] of ['North', 'South', 'West'].entries()) for (let d = 1; d <= 5; d++) { const x = (k + 1) * 100 + d * 7 + int(0, 60); rows.push(`${d},${t},${x}`); (v[t] ||= []).push(x) }
  add(`steps-${how}-${order.length}${order[0]}-${base.trim()}`, 'day,town,sold\n' + rows.join('\n') + '\n', `bar x=day y=sold${base}\n` + order.map((t, i) => `> "Only ${t} ${i}"${how === 'below' || how === 'mixed' && i % 2 ? '\n' : ' '}where town=${t}`).join('\n'), (s, said, say, view) => { const tall = q => { const b = q.items.filter(i => i.k === 'rect' && i.id), top = Math.min(...b.map(i => i.y)); return b.sort((a, c) => a.x - c.x).findIndex(i => i.y === top) }
    if ((view.steps || []).length < order.length) return say(`${(view.steps || []).length} steps`)
    for (const [i, t] of order.entries()) { const q = view.steps.at(i - order.length).scene, want = v[t].indexOf(Math.max(...v[t])), m = said.match(new RegExp(`> Only ${t} ${i}: Day (\\d) is highest at (\\d+)`)); if (tall(q) !== want) say(`"Only ${t} ${i}" is highest on day ${tall(q) + 1}, ${t} on day ${want + 1}`); if (m && +m[2] !== Math.max(...v[t])) say(`${m[0]}, is ${Math.max(...v[t])}`) } }) }
// A step goes on from the picture that was begun last: bars stay bars, and the reply tells the bars that are shown.
for (const years of [4, 6]) for (const [n, below] of [['behind', ' '], ['below', '\n']]) for (const [mark, how] of [['bar', 'sum(v)'], ['bar', 'max(v)'], ['dot', 'avg(v)']]) { const v = {}, rows = []; for (let y = 0; y < years; y++) for (let m = 0; m < 12; m++) { const x = 100 + int(0, 80) + (y * 37 % 50); rows.push(`${2016 + y}-${String(m + 1).padStart(2, '0')},${x}`); (v[2016 + y] ||= []).push(x) }
  const sum = y => { const a = v[y]; return how === 'max(v)' ? Math.max(...a) : a.reduce((p, q) => p + q, 0) / (how === 'avg(v)' ? 12 : 1) }, cut = 2016 + years - 2
  add(`goes-on-${years}-${n}-${mark}-${how}`, 'month,v\n' + rows.join('\n') + '\n', `line x=month y=v\n> "Whole"${below}${mark} x=year(month) y=${how}\n> "Early"${below}where month<${cut}-01\n> "Late"${below}where month>=${cut}-01`, (s, said, say, view) => {
    if ((view.steps || []).length < 3) return say(`${(view.steps || []).length} steps`)
    for (const [i, t, ys] of [[-3, 'Whole', y => true], [-2, 'Early', y => y < cut], [-1, 'Late', y => y >= cut]]) { const q = view.steps.at(i).scene, want = Object.keys(v).map(Number).filter(ys), marks = q.items.filter(k => k.id && (mark === 'bar' ? k.k === 'rect' : /circle|dot/.test(k.k))); if (q.items.some(k => k.k === 'path' && /^line\//.test(k.id || ''))) say(`"${t}" is a line again`); if (mark === 'bar') for (const [k, y] of want.entries()) { const w = q.items.find(i => i.k === 'text' && i.s === 'tick' && i.t === String(y)), b = marks[k]; if (w && b && Math.abs(w.x - b.x - b.w / 2) > 3) say(`"${t}" has ${y} at ${Math.round(w.x)}, its bar at ${Math.round(b.x + b.w / 2)}`) }
      if (mark === 'bar' && marks.length !== want.length) say(`"${t}" has ${marks.length} bars for ${want.length} years`)
      const m = said.match(new RegExp(`> ${t}: (\\d{4}) is highest at ([\\d,.]+)`)), top = want.reduce((a, y) => sum(y) > sum(a) ? y : a, want[0]); if (mark === 'bar' && !m) say(`no highest told for "${t}"`); if (m && (Math.abs(+m[2].replace(/,/g, '') - sum(+m[1])) > 1 || Math.abs(sum(+m[1]) - sum(top)) > 0.01)) say(`${m[0]}, is ${top} at ${sum(top)}`) } }) }
// A month that some years don't have counts as cut short, in the picture and in the comparison of whole ones.
for (const step of ['month', 'day']) for (const years of [3, 5]) for (const gone of [[[1, 4]], [[0, 7], [1, 7]], [[1, 2], [2, 9]]]) for (const c of ['', ' color=year(at)']) { const rows = [], has = {}; for (let y = 0; y < years; y++) for (let m = 0; m < 12; m++) { if (gone.some(([a, b]) => a === y && b === m)) continue; has[m] = (has[m] || 0) + 1; const days = step === 'day' ? new Date(Date.UTC(2020 + y, m + 1, 0)).getUTCDate() : 1; for (let d = 1; d <= days; d++) rows.push(`${2020 + y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')},${50 + ((m * 7) % 12) * 6 + int(0, 5)}`) }
  const short = Object.keys(has).filter(m => has[m] < years).map(m => MON[m]); add(`lacks-${step}-${years}-${gone.length}${gone[0].join('')}${c}`, 'at,sold\n' + rows.join('\n') + '\n', `bar x=month(at) y=sum(sold)${c}`, (s, said, say) => {
    if (!(c ? /^Left out there: /m : /only partly in the data/).test(said)) say('not told: ' + short.join(' ')); for (const m of short) { if (!said.includes(`${m} (`)) say(`${m} isn't named`); for (const w of said.matchAll(/(\w{3}) is (lowest|highest) at/g)) if (w[1] === m) say(`${w[0]} though a year of it is missing`) }
    if (!c && !/\d of \d+ ?\|? ?years/.test(words(s).join('|')) && s.w > 500) say('nothing in the picture') }) }
// Bins with holes between them: a bin is as wide as was asked, never as wide as the smallest hole, for times, days and numbers.
const MIN = 6e4, clock = t => new Date(t).toISOString().slice(0, 16).replace('T', ' ')
for (const [how, every, day] of [['15m', 15 * MIN, 1], ['1h', 60 * MIN, 1], ['1d', DAY, 1], ['week', 7 * DAY, 1], ['5', 5, 0], ['20', 20, 0]]) for (const picks of [[0, 2, 5, 9, 14], [0, 3, 6, 12], [0, 7, 9], [0, 1, 4, 5]]) for (const mark of ['bar x=bin(at,B) y=count()', 'bar y=bin(at,B) x=count()']) {
  const T0 = how === 'week' ? Date.UTC(2025, 2, 3) : Date.UTC(2025, 2, 4, 9), rows = picks.flatMap(p => Array.from({ length: int(1, 4) }, (_, i) => (day ? T0 : 0) + p * every + Math.floor(every * (i + 1) / 6)))
  add(`holes-${how}-${picks.join('')}-${mark[4]}`, 'at,x\n' + rows.map(r => `${day ? clock(r) : r},a`).join('\n') + '\n', mark.replace('B', how), (s, said, say) => {
    const side = mark[4], c = s.cuts?.[0]?.[side]; if (!c?.ones) return; const full = Math.abs(c.b - c.a) / (c.hi - c.lo) * every, bars = s.items.filter(i => i.k === 'rect' && i.tip !== undefined), wide = bars.map(b => side === 'x' ? b.w : b.h)
    if (bars.length !== picks.length) say(`${bars.length} bars for ${picks.length} bins`); if (c.ones.some(([a, b]) => Math.abs(b - a - every) > every * 0.001)) say(`bins of ${(c.ones[0][1] - c.ones[0][0]) / every} times the width asked for`); if (wide.some(w => w > full + 0.6 || w < full * 0.6 - 2)) say(`bars ${Math.min(...wide)} to ${Math.max(...wide)} px, a bin is ${full.toFixed(1)}`) })
}
// A stretch marked over a line is there, at its place, however its times are written, and the line stays in the order of time.
for (const kind of ['time', 'day', 'number']) for (const n of [9, 24]) for (const quote of [0, 1]) for (const [m, word] of [['area', ''], ['area', ' "Shut"'], ['bar', ' "Shut"'], ['rule', ' "Shut"']]) {
  if (quote && kind === 'number') continue
  const at = i => kind === 'time' ? clock(Date.UTC(2025, 2, 4, 9, i * 20)) : kind === 'day' ? iso(Date.UTC(2025, 2, 4 + i)) : String(i * 3), [p, q] = [int(1, 3), int(5, n - 2)], w = t => quote ? `"${t}"` : t, xs = Array.from({ length: n }, () => int(10, 90))
  add(`stretch-${kind}-${n}-${m}-${quote}${word ? '-named' : ''}`, 'at,v\n' + xs.map((x, i) => `${at(i)},${x}`).join('\n') + '\n', `line x=at y=v\n${m} x=${w(at(p))}..${w(at(q))}${word}`, (s, said, say) => {
    const c = s.cuts?.[0]?.x, line = lines(s)[0]; if (!c || !line) { say('no line along an axis of numbers or dates'); return } const seen = (s.cross?.[0]?.stops || []).map(q => q[0]); if (seen.length !== n || seen.some((x, i) => i && x <= seen[i - 1])) say(`${seen.length} stops for ${n} readings, or out of order`)
    const px = i => c.a + (c.b - c.a) * i / (n - 1), there = s.items.filter(i => i.k === 'rect' && i.h > 100 && Math.abs(i.x - px(p)) < 2 && Math.abs(i.x + i.w - px(q)) < 2); if (!there.length) say(`nothing marks ${at(p)} to ${at(q)}`); if (word && !words(s).some(t => String(t).includes('Shut'))) say('its name is missing') })
}
// A table whose first column is a time and whose second is a whole number is a table and no log.
for (const n of [2, 5, 40]) for (const sep of [',', ';', '\t']) for (const secs of [0, 1]) { const xs = Array.from({ length: n }, () => int(1, 900)); add(`whole-${n}-${sep === '\t' ? 'tab' : sep}-${secs}`, `at${sep}ms\n` + xs.map((x, i) => `${new Date(Date.UTC(2026, 11, 17, 20, 17, i * (secs ? 1 : 60))).toISOString().slice(0, secs ? 19 : 16).replace('T', ' ')}${sep}${x}`).join('\n') + '\n', 'line x=at y=ms', (s, said, say) => {
  if (!said.includes(`from ${n} rows`)) say(said.split('\n')[1]); if (!said.includes(`${Math.max(...xs)}`)) say(`the highest, ${Math.max(...xs)}, isn't told`) }) }
let done = 0; const q = jobs.map((j, i) => [j, i]), found = []
await Promise.all(Array.from({ length: 8 }, async () => { while (q.length) { const [j, i] = q.shift(), f = OUT + i; writeFileSync(f + '.csv', j.text); const p = Bun.spawn([EXE, f + '.csv', j.spec.replace('`@`', '`' + i + '`'), '-o', f + '.html', '--replace'], { env: { ...process.env, ETCH_NO_UPDATE: '1' }, stdout: 'pipe', stderr: 'pipe' }), said = await new Response(p.stdout).text(); await p.exited; const b = [], say = s => { if (b.length < 4) b.push(s) }
  if (/^WRONG/m.test(said)) say(said.split('\n').slice(0, 3).join(' / ')); else try { const h = pic(f + '.html'); for (const w of ['wide', 'narrow', 'middle']) if (h[w]?.[0]) j.check(h[w][0].scene, said, x => say(w + ': ' + x), h[w][0]) } catch (e) { say('CRASH ' + String(e).slice(0, 150)) }
  done++; if (b.length) found.push(`[${i}] ${j.name}: ${j.spec.replace(/\n/g, ' / ')}\n   ${b.join('\n   ')}`) } }))
console.log(`${done} charts, ${found.length} to look at`); console.log(found.sort().join('\n'))
