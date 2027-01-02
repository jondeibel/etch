// Any table, any formula, every place a figure can stand: what Etch says against reckon.mjs, a calculator that knows nothing of Etch.
// The shape of the data changes from table to table on purpose: one, few or many rows for a name, empty cells, ties, zeros, keys that are missing or stand twice, columns called like words of the language.
// `bun page/check/sweep_any.mjs EXE [CASES] [SEED]`; `--only=N` shows one case whole.
import { mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { figure, tables, parse, find, hasTotal, addsUp, shared, holes, Unclear, Refuse } from './reckon.mjs'
import { fig } from './says_truth.mjs'
const [given, many = '24000', from = '1'] = process.argv.slice(2).filter(a => !a.startsWith('--')), only = process.argv.find(a => a.startsWith('--only='))?.slice(7)
const exe = given && resolve(given)
let seed = 1; const R = () => (seed = seed * 48271 % 2147483647) / 2147483647, int = (a, b) => a + Math.floor(R() * (b - a + 1)), pick = l => l[int(0, l.length - 1)], odds = p => R() < p
const some = (l, n) => { const c = [...l], out = []; while (out.length < n && c.length) out.push(c.splice(int(0, c.length - 1), 1)[0]); return out }

// ---- tables
const PLAIN = ['Hill', 'Vale', 'Harbour', 'Oakley', 'Ives', 'Brook', 'Marsh', 'Fenton', 'Dale', 'Selby'], HARD = ['Harbour East', 'Old Town', 'Smith, Jones', "O'Neil", 'The "Bell"', 'Mill-End', 'North (old)', 'A & B', 'Zürich', '3rd Street', 'count', 'where', 'Total', 'and', 'max', 'Tea/Coffee', 'x', 'Hill 2']
const KINDS = ['Tea', 'Coffee', 'Milk', 'Hot soup', 'Tea, iced'], MEASURES = ['visits', 'stock', 'score', 'weight', 'points', 'unit price'], WORDY = ['n', 'count', 'sum', 'max', 'total', 'value', 'size', 'date', 'label', 'x', 'first', 'where', 'i', 'year', 'rank', 'share']
function numbers(n) { const k = int(0, 9), v = Array.from({ length: n }, () => k < 3 ? int(1, 90) : k === 3 ? int(-40, 60) : k === 4 ? +(R() * 50).toFixed(2) : k === 5 ? pick([0, 0, 0, 5, 12]) : k === 6 ? int(1, 3) : k === 7 ? int(2000, 900000) : k === 8 ? +(R() * .9).toFixed(3) : -int(1, 50)); if (odds(.35)) for (let i = 0; i < n; i++) if (odds(.25)) v[i] = null; return v }
function table(size) {
  const names = odds(.12) ? [pick(PLAIN)] : [...some(PLAIN, int(1, 5)), ...some(HARD, odds(.6) ? 0 : int(1, 4))], how = pick(['one', 'one', 'few', 'many', 'mixed', 'mixed']), kinds = some(KINDS, int(1, 4)), rows = []
  for (const town of names) { const c = how === 'one' ? 1 : how === 'few' ? int(1, 3) : how === 'many' ? int(6, 14) : pick([1, 1, 2, 3, 9]); for (let k = 0; k < c; k++) rows.push({ town, kind: how !== 'one' && odds(.5) ? kinds[k % kinds.length] : pick(kinds) }) }
  if (odds(.5)) for (let i = rows.length - 1; i > 0; i--) { const j = int(0, i); [rows[i], rows[j]] = [rows[j], rows[i]] }
  if (odds(.12)) rows[int(0, rows.length - 1)].town = null
  if (odds(.12)) rows[int(0, rows.length - 1)].kind = null
  for (const c of ['town', 'kind']) if (!rows.some(r => r[c])) rows[0][c] = pick(c === 'town' ? PLAIN : KINDS)
  const cols = odds(.3) ? some(MEASURES, 2).concat(some(WORDY, 1)) : some(MEASURES, 3); for (const c of cols) { const v = numbers(rows.length); if (v.every(q => q === null)) v[0] = 1; rows.forEach((r, i) => { r[c] = v[i] }) }
  if (odds(.15) && rows.length > 2) { const t = pick(rows).town; for (const r of rows) if (r.town === t) r[cols[0]] = null; if (rows.every(r => r[cols[0]] === null)) rows[0][cols[0]] = 3 }
  if (odds(.3)) { const y = int(2021, 2024); for (const r of rows) r.opened = new Date(Date.UTC(y + int(0, 1), int(0, 11), int(1, 28))) }
  return { rows, cols, dated: 'opened' in rows[0] } }
const cellOf = v => v === null || v === undefined ? '' : v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === 'string' && /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : String(v)
function world() {
  const a = table()
  if (odds(.7) || !a.rows.some(r => r.town)) { const heads = Object.keys(a.rows[0]); return { ...a, set: 'data', db: tables({ data: a.rows }), text: heads.map(cellOf).join(',') + '\n' + a.rows.map(r => heads.map(h => cellOf(r[h])).join(',')).join('\n') + '\n', far: [] } }
  // A second table with a row for each town, for most of them, or two for one of them.
  const towns = [...new Set(a.rows.map(r => r.town).filter(Boolean))], there = odds(.25) && towns.length > 1 ? towns.slice(1) : towns, far = some(['target', 'staff', 'rent', ...(odds(.2) ? ['n', 'count', 'size'] : [])].filter(c => !a.cols.includes(c)), 2), plans = there.map(town => { const r = { town }; for (const c of far) r[c] = odds(.08) ? null : odds(.2) ? 10 : int(1, 400); return r })
  if (odds(.3)) plans.push({ ...plans[0], town: 'Nowhere' }); const twice = odds(.1); if (twice) plans.push({ ...plans[0], [far[0]]: int(1, 400) })
  for (const c of far) if (plans.every(r => r[c] === null)) plans[0][c] = 7
  const db = tables({ sales: a.rows, plans }); db.links = [{ from: 'sales', to: 'plans', key: 'town' }, { from: 'plans', to: 'sales', key: 'town' }]
  // The other way round: a table with one row for each name, and totals over the many that belong to it.
  if (odds(.12)) return { rows: plans, cols: far, dated: false, set: 'plans', db, far: a.cols, twice, flip: true, text: JSON.stringify({ plans, sales: a.rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v instanceof Date ? cellOf(v) : v]))) }) }
  return { ...a, set: 'sales', db, far, twice, text: JSON.stringify({ sales: a.rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v instanceof Date ? cellOf(v) : v]))), plans }) } }

// ---- formulas, as text
const q = s => s.includes('"') ? `'${s}'` : `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`, asName = c => /^[A-Za-z_]\w*$/.test(c) ? c : `\`${c}\`` , bare = s => /^[A-Za-z][\w]*$/.test(s) && !/^(count|where|and|or|not|max|x|null|total)$/i.test(s)
const said = s => bare(s) && odds(.8) || /^[A-Za-z]+ [A-Za-z]+$/.test(s) && odds(.3) ? s : q(s)
function test(w, deep = 0) {
  const names = c => [...new Set(w.rows.map(r => r[c]).filter(Boolean))], k = int(0, 9)
  if (!deep && odds(.25)) { const a = test(w, 1), b = test(w, 1), op = pick(['and', 'and', 'or']); return odds(.15) ? `not (${a} ${op} ${b})` : `${a} ${op} ${b}` }
  const c = pick(['town', 'kind', 'kind']), l = names(c); if (!l.length) return `${asName(w.cols[0])}!=null`
  if (k < 3) return `${c}=${said(pick(l))}`; if (k === 3) return `${c}!=${said(pick(l))}`
  if (k === 4 && l.length > 1) { const [a, b] = some(l, 2); return odds(.5) ? `${c}=(${said(a)},${said(b)})` : `${c}=${said(a)},${q(b)}` }
  if (k === 5) return `${asName(pick(w.cols))}!=null`
  if (k === 6 && w.dated) return pick([`year(opened)=${w.rows[0].opened.getUTCFullYear()}`, `month(opened)${pick(['=', '>', '<='])}${int(1, 12)}`, `opened>=${w.rows[0].opened.toISOString().slice(0, 7)}`])
  const m = pick(w.cols), v = w.rows.map(r => r[m]).filter(x => x !== null); return `${odds(.15) ? 'not ' : ''}${asName(m)}${pick(['>', '<', '>=', '<=', '=', '!='])}${v.length ? pick(v) : 0}` }
/** What a total goes over: a column, one of the other table with or without that one's name, or a little sum. */
function inner(w) {
  const m = asName(pick(w.cols)), k = int(0, 11); if (w.flip && k > 2) return `sales.${asName(pick(w.far))}`; if (w.far.length && k > 5) { const f = asName(pick(w.far)); return pick([f, `plans.${f}`, `plans.${f}`, `once(${f})`, `once(plans.${f})`, `${m}*${f}`, `${m}-${f}`]) }
  return k < 8 ? odds(.15) ? `${w.set}.${m}` : m : k === 8 ? `${m}*2` : k === 9 ? `${m}-${asName(pick(w.cols))}` : k === 10 ? `if(${test(w, 1)},${m},0)` : `abs(${m})` }
/** A test on a column that the picture's own `where` tests as well. */
function against(w) { for (let k = 0; k < 12; k++) { const t = test(w, 1), c = w.asked.match(/^(?:not )?\(?(`[^`]+`|\w+(?:\(\w+\))?)/)?.[1]; if (c && t.includes(c)) return t } return test(w) }
function total(w) {
  const f = pick(['sum', 'sum', 'sum', 'avg', 'avg', 'count', 'count', 'min', 'max', 'median', 'sd', 'unique', 'p90', 'first', 'last']), t = odds(.07) && !w.flip ? pick(['all', 'all', 'shown']) : w.asked && odds(.35) ? against(w) : odds(.45) ? test(w) : ''
  if (f === 'count') return t ? pick([`count(where ${t})`, `(count() where ${t})`]) : 'count()'
  const e = f === 'unique' ? pick(['kind', 'town', asName(pick(w.cols))]) : inner(w); return t ? pick([`${f}(${e} where ${t})`, `(${f}(${e}) where ${t})`]) : `${f}(${e})` }
function formula(w) { const k = int(0, 14), a = total(w); if (k < 6) return a
  if (k === 14) { const l = [...new Set(w.rows.map(r => r.kind).filter(Boolean))]; if (l.length < 2) return a; const [x, y] = some(l, 2); return `${pick(['round', 'abs'])}(${pick(['count()', `sum(${asName(w.cols[0])})`])} where kind=${said(x)},${said(y)})` }
  if (k === 6) return `${a}/${total(w)}`; if (k === 13 && odds(.5)) return `${a}${pick(['-', '/', '*'])}${asName(pick([...w.cols, ...(w.flip ? [] : w.far)]))}`; if (k === 7) return `${a}-${total(w)}`; if (k === 8) return `round(${a},${int(0, 2)})`; if (k === 9) return `(${a}+${total(w)})/2`; if (k === 10) return `if(${a}>${total(w)},${int(1, 9)},${int(10, 20)})`; if (k === 11) return `abs(${a})`; if (k === 12) return `max(${a},${total(w)})`; return `${a}*${int(2, 4)}` }

// ---- where the figure stands, and how it is read there
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), line = (s, m) => s.match(m)?.[1]
const PLACES = {
  title: ['"It is {W} there"\nBARS', c => c.scene.title?.match(/^It is (.*) there$/)?.[1]],
  sub: ['"Shops" "It is {W} there"\nBARS', c => c.scene.sub?.match(/^It is (.*) there$/)?.[1]],
  stat: ['"Shops"\nstat "{W}" "Now"\nBARS', c => line(c.check, /^Figures: Now (.*?)\.$/m)?.replace(/ \((?:all rows|[^()]*\bonly (?:to|from) [^()]*|no rows in [^()]*|(?!old\))\D[^()]*)\)$/, '')],
  statword: ['"Shops"\nstat "{count()}" "Now" "It is {W} there"\nBARS', c => line(c.check, /^Figures: Now .*?\(It is (.*) there(?:[;,] [^()]*)?\)\.$/m)],
  named_there: ['"It is {W} there for {town}"\nBARS', c => c.scene.title?.match(/^It is (.*?) there for/)?.[1]],
  stat_for: ['"Shops"\nstat "{W}" "Now for {town} it is"\nBARS', c => line(c.check, /^Figures: Now for .* it is (.*?)\.$/m)?.replace(/ \((?:all rows|(?!old\))\D[^()]*)\)$/, "")],
  part: ['"Shops"\nBARS\npart "It is {W} there"\nBARS', c => line(c.check, /^The words say: (?:.* \| )?It is (.*?) there(?: \||$)/m)],
  partline: ['"Shops"\nBARS\npart "More" "It is {W} there"\nBARS', c => line(c.check, /^The words say: (?:.* \| )?It is (.*?) there(?: \||$)/m)],
  name: ['"Shops"\nBARS "It is {W} there"', c => c.scene.sub?.match(/^It is (.*) there$/)?.[1]],
  named: ['"Shops" "All of them"\nBARS "It is {W} there"', c => c.scene.items.filter(i => i.k === 'text').map(i => i.t).join(' ').match(/It is (.*?) there/)?.[1] ?? c.scene.x?.title?.match(/It is (.*?) there/)?.[1]],
  step: ['"Shops"\nBARS\nstep "It is {W} there"\nBARS', c => line(c.check, /^The words say: (?:.* \| )?It is (.*?) there(?: \||$)/m)],
  stepline: ['"Shops"\nBARS\nstep "More" "It is {W} there"\nBARS', c => line(c.check, /^The words say: (?:.* \| )?It is (.*?) there(?: \||$)/m)],
  foot: ['"Shops"\nBARS\nfoot "It is {W} there"', c => line(c.check, /^The words say: (?:.* \| )?It is (.*?) there(?: \||$)/m)],
  note: ['"Shops"\nBARS\nnote "It is {W} there" where town=NAME', c => line(c.check, /^Note, "It is (.*?) there/m), 'town'],
  softnote: ['"Shops"\nBARS\nnote "Look" "It is {W} there" where town=NAME', c => c.scene.notes?.map(n => n.say).join(' ').match(/It is (.*?) there/)?.[1], 'town'] }
const pretty = s => { const t = s.replace(/_/g, ' '); return t[0].toUpperCase() + t.slice(1) }
const CHARTS = {
  lying: 'bar y=town x=W', upright: 'bar x=town y=W', dot: 'dot y=town x=W', line: 'line x=town y=W', stacked: ['bar y=town x=W color=kind', 'kind'], grouped: ['bar x=town y=W color=kind group', 'kind'], cell: ['cell x=kind y=town color=W', 'kind'], lines: ['line x=town y=W color=kind', 'kind'], area: 'area x=town y=W', panels: ['bar y=town x=W each=kind', 'kind'], made: 'set g = town v=W TEST\nbar y=town x=v' }
const SIDE = { column: ['"Shops"\nBARS\ncolumn "{W}" "Now"', 'column'], words: ['"Shops"\nBARS\ncolumn "{count()}" "Now" "is {W} so"', 'soft'], table: ['"Shops"\ntable y=town\ncolumn "{W}" "Now"', 'column'], label: ['"Shops"\nbar y=town x=count() label="{W}"', 'label'], labelled: ['"Shops"\nbar y=town x=count() label=W', 'label'], tip: ['"Shops"\nbar y=town x=count() tip=W', 'tip'], size: ['"Shops"\ndot y=town x=count() size=W', 'tip'], tint: ['"Shops"\nbar y=town x=count() color=W', 'tip'], top: ['"Shops"\nbar y=town x=count() TEST top 1 town by W', 'top'], sort: ['"Shops"\nbar y=town x=count() TEST sort=W', 'sort'], versus: ['"Shops"\nbar y=town x=count() vs=W', 'goal'] }

function make(k) {
  seed = (+from * 7919 + k * 104729) % 2147483646 + 1; for (let i = 0; i < 4; i++) R()
  const w = world(), before = odds(.5) ? test(w, odds(.6) ? 1 : 0) : ''; w.asked = before; let W = formula(w); const cut = odds(.3) ? { n: int(1, 3), by: odds(.6) ? 'count()' : `sum(${asName(w.cols[0])})` } : null, job = { k, w, W, before, cut, data: w.text }, tail = cut ? ` top ${cut.n} town by ${cut.by}` : '', own = w.flip ? 'plans ' : '', base = own + 'bar y=town x=count()', bars = (before ? `${base} where ${before}` : base) + tail, kind = R(), fill = (s, n) => s.replaceAll('BARS', bars).replace('{W}', `{${W}}`).replace('NAME', () => n)
  // The last year over the first, in words and beside rows, with a test behind it or without.
  if (w.dated && !w.flip && odds(.12)) { const by = odds(.75) ? 'year' : 'month', has = total(w), own = has.match(/^(\w+)\((\w+|`[^`]+`)?\)$/); W = `change(${own && odds(.3) ? `${own[1]}(${own[2] ?? ''}${own[2] ? ' ' : ''}where ${test(w, 1)})` : has},${by}(opened))`; if (odds(.5)) W = `(${W} where ${test(w, 1)})`; job.W = W }
  // A test behind each of two figures, without brackets.
  else if (kind < .34 && odds(.1)) { const one = () => { const c = pick(['town', 'kind'].filter(c => w.rows.some(r => r[c]))), v = pick(w.rows.map(r => r[c]).filter(Boolean)); return [`${pick(['count()', `sum(${asName(pick(w.cols))})`])} where ${c}=${q(v)}`] }, [a, b] = [one(), one()], sign = pick(['-', '/', '+', '*']), less = sign === '/' && odds(.3) ? ' - 1' : ''; job.W = `(${a})${sign}(${b})${less}`; W = `${a} ${sign} ${b}${less}` }
  // The name that stands first or last in the picture, in its words.
  if (!w.flip && kind > .96) { const place = pick(Object.keys(PLACES).filter(p => !PLACES[p][2] && !/_there$|_for$/.test(p))), by = pick(['count()', `sum(${asName(w.cols[0])})`]), end = pick(['first', 'last']), way = pick(['-', '', 'none']), about = !/town/.test(before) && odds(.25), one = `${end}(town${odds(.3) ? ' where shown' : ''})`
    W = about ? `count() where town=${end}(town)` : one; const chart = `bar y=town x=${by}${way === 'none' ? '' : ` sort=${way}${by}`}${before ? ` where ${before}` : ''}${tail}`
    return { ...job, W, place, sort: 'drawn', end, way, by, about, spec: PLACES[place][0].replaceAll('BARS', () => chart).replace('{W}', () => `{${W}}`) } }
  if (kind < .34) { const place = pick(Object.keys(PLACES)), name = pick(w.rows.map(r => r.town).filter(Boolean)), noted = PLACES[place][2], one = { ...job, place, sort: 'one', name: noted && name }
    // The picture's rows: a filter on the line of the chart or on a line of its own, another chart with other rows behind it, the first few names, and a large figure with a `where` of its own.
    const how = noted || w.flip || /^(part|step)/.test(place) ? 'line' : pick(['line', 'line', 'own', 'two']), stat = place.startsWith('stat'), its = stat && odds(.35) ? odds(.1) ? 'all' : before && odds(.4) ? against(w) : test(w, 1) : ''; let s = PLACES[place][0]
    if (its) s = s.replace(/^(stat .*)$/m, (t, a) => `${a} where ${its.replace(/\$/g, '$$$$')}`)
    if (how === 'own' && before) return { ...one, how, its, spec: `where ${before}\n${s.replaceAll('BARS', () => base + tail).replace('{W}', () => `{${W}}`)}` }
    if (how === 'two') { const other = odds(.7) ? test(w, 1) : ''; return { ...one, how, its, other, spec: fill(s) + `\ndot y=town x=count()${other ? ` where ${other}` : ''}` } }
    return { ...one, how: 'line', its, spec: fill(s, noted ? q(name) : '') } }
  // A plain column of the second table as the goal: each of its rows once, and a mean where the amount is one.
  if (kind < .37 && !w.flip && w.far.length) { const f = asName(pick(w.far)), m = asName(pick(w.cols)), [x, how] = pick([['count()', 'sum'], [`sum(${m})`, 'sum'], [`avg(${m})`, 'avg'], [`sum(${m})/count()`, 'avg']]); return { ...job, place: 'plain', sort: 'side', read: 'goal', W: `${how}(once(plans.${f}))`, spec: `"Shops"\nbar y=town x=${x} vs=${pick([f, `plans.${f}`])}` + (before ? ` where ${before}` : ''), cut: null } }
  if (kind < .6 && !w.flip) { const place = pick(Object.keys(SIDE)), s = SIDE[place][0]; const own = s.includes('TEST') || place === 'versus' || place === 'table'; return { ...job, cut: own ? null : cut, place, sort: 'side', read: SIDE[place][1], spec: (s.includes('TEST') ? s.replace('TEST', () => before ? `where ${before}` : '').replace('W', () => W) : place === 'size' || place === 'tint' || place === 'versus' ? s.replace('W', () => W) + (before ? ` where ${before}` : '') : place.startsWith('label') || place === 'tip' ? s.replace(/(label|tip)=W/, () => `$1=${W}`).replace('$1', place === 'tip' ? 'tip' : 'label').replace('{W}', () => `{${W}}`) + (before ? ` where ${before}` : '') : place === 'table' ? fill(s).replace('table y=town', () => 'table y=town' + (before ? ` where ${before}` : '')) : fill(s)) + (!own && !s.includes('BARS') ? tail : '') } }
  if (w.flip) { const place = pick(['lying', 'upright', 'dot']); return { ...job, cut: null, place, sort: 'chart', by: null, spec: own + CHARTS[place].replace('W', () => W) + (before ? ` where ${before}` : '') } }
  const place = pick(Object.keys(CHARTS)), c = CHARTS[place]; return { ...job, cut: place === 'made' ? null : cut, place, sort: 'chart', by: Array.isArray(c) ? c[1] : null, spec: place === 'made' ? c.replace('TEST', () => before ? `where ${before}` : '').replace('W', () => W) : (Array.isArray(c) ? c[0] : c).replace('W', () => W) + (before ? ` where ${before}` : '') + tail } }

// ---- comparing
/** A figure as written against what it comes to. Rounding is fine for as long as two figures of it are left, or it was asked for. */
export function agrees(s, want, rough) {
  if (s === undefined || s === null) return false; const t = String(s).trim().replace(/^\+/, '')
  if (/^-?\d+(\.\d+)?e-\d+%?$/.test(t)) return want.some(x => typeof x === 'number' && Math.abs(x - (t.endsWith('%') ? parseFloat(t) / 100 : +t)) <= Math.abs(x) * .15)
  return want.some(x => { if (typeof x === 'number' && Math.abs(x) < 1e-4) rough = true; if (x === null) return t === '' || /^(missing|–|-|none|nothing|Not given)$/.test(t); if (typeof x === 'string') return t.toLowerCase() === x.toLowerCase(); if (x instanceof Date) return true
    const f = fig(t.replace(/^−/, '-')); if (!f) return t === '' && x === 0 && want.includes(null); for (const [v, off] of f.pct ? [[f.v, f.off], [f.v / 100, f.off / 100]] : [[f.v, f.off]]) if (Math.abs(v - x) <= off * 1.0001 + Math.abs(x) * 1e-9 && (rough || off <= Math.abs(x) * .06 || Math.abs(v - x) <= Math.abs(x) * .05 + 1e-9)) return true
    return false }) }
const words = l => l.map(x => x === null ? 'nothing' : typeof x === 'number' ? +x.toPrecision(8) : String(x)).join(' or ')
const asked = (j, s) => parse('count() where ' + s, j.w.db, j.w.set).test, joined = l => l.reduce((a, b) => a ? { op: 'and', a, b } : b, null)
const rowsUnder = (j, t) => { const { db, set } = j.w, l = db.sets[set].rows; return t ? l.filter(row => figure({ f: 'count', args: [], test: t }, db, set, [row])[0] === 1) : l }
/** The `where` of the picture, or that of a large figure which has its own: such a one goes by that alone. */
function whereOf(j) { const { db, set } = j.w, w = joined([j.before && asked(j, j.before), j.name && asked(j, `town=${q(j.name)}`)].filter(Boolean)); if (!j.its) return w; if (j.its === 'all') return null; return asked(j, j.its) }
const rowsOf = j => rowsUnder(j, whereOf(j))
/** The names that `top` leaves in the picture. */
function left(j) {
  const { db, set } = j.w, l = rowsUnder(j, j.before ? asked(j, j.before) : null), all = [...new Set(l.map(r => r.town))]; if (!j.cut || all.length <= j.cut.n) return new Set(all)
  const v = all.map(town => ({ town, v: figure(j.cut.by, db, set, l.filter(r => r.town === town))[0] })); if (v.some(q => q.v === null)) throw new Unclear('a name without a figure to go by')
  v.sort((a, b) => b.v - a.v); if (Math.abs(v[j.cut.n - 1].v - v[j.cut.n].v) < 1e-9 * Math.abs(v[j.cut.n].v) + 1e-12) throw new Unclear('two names share the last place'); return new Set(v.slice(0, j.cut.n).map(q => q.town)) }
const testsOf = (t, out = []) => { if (!t || typeof t !== 'object') return out; if (t.test && (t.f || hasTotal(t.of))) out.push(t.test); for (const k of ['a', 'b', 'of', 'group']) testsOf(t[k], out); t.args?.forEach(a => testsOf(a, out)); return out }

function other(j, c, of, want, say) { let rest
  try { rest = j.how === 'two' && !j.its && j.before && j.other.replace(/["'()]/g, '') !== j.before.replace(/["'()]/g, '') ? j.w.db.sets[j.w.set].rows : null; if (!rest?.length) return; rest = of(rest) } catch (e) { if (!(e instanceof Unclear || e instanceof Refuse)) throw e; return }
  if (want.some(a => rest.some(b => a === b || typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= .02 * Math.abs(a)))) return
  if (!/goes? over/.test(c.check)) say(`comes to ${words(want)} here and to ${words(rest)} over the other rows, and the reply says nothing of it`) }
function groups(j, rows) { const out = new Map(); for (const r of rows) { const n = [r.town, ...(j.by ? [r[j.by]] : [])], id = JSON.stringify(n); if (!out.has(id)) out.set(id, { n, rows: [] }); out.get(id).rows.push(r) } return [...out.values()] }
const shown = s => s ?? 'Not given'

/** What the list `Hill 3; Hill 2 5; Vale ` says of a name. A longer name that starts the same is another one. */
function after(list, name, want) { const all = want.map(g => g.n[0] ?? 'missing').sort((a, b) => b.length - a.length); if (all.some(n => n !== name && n.startsWith(name + ' ') || name.startsWith(n + ' ') && n !== name)) return null; for (const bit of (list ?? '').split('; ')) { const who = all.find(n => bit === n || bit.startsWith(n + ' ') && !bit.startsWith(n + ' (is ')); if (who === name) return bit.slice(name.length).trim() } }
/** A picture that only asks for what the second table has is drawn from that one, and the reply says so. */
function fromPlans(j, c) { const own = [...j.w.cols, 'kind', 'opened'].map(asName), names = `${j.W} ${j.before}`.replace(/"[^"]*"|'[^']*'|\w+(?=\()|(?<!`)\b(?:where|and|or|not)\b(?!`)/g, '').match(/`[^`]*`|[A-Za-z_]\w*/g) ?? []; return (j.sort === 'chart' && !j.by || ['label', 'tip', 'top', 'sort'].includes(j.read)) && j.w.far.length && /^drew .* from (?:\d+ rows of )?plans$|^Made g: [\d,]+ rows from plans/m.test(c.check) && j.w.far.some(f => names.includes(f)) && !names.some(n => own.includes(n) || n === 'sales') }

/** The first name of a picture is the one it draws first, whatever date or row it has. */
function standing(j, c) {
  const { db, set } = j.w; let v; try { const on = [...left(j)], l = rowsUnder(j, j.before ? asked(j, j.before) : null); if (!on.length) return { empty: true }; v = on.map(town => { const own = l.filter(r => r.town === town); return { town, n: own.length, v: figure(j.by, db, set, own)[0] } }) } catch (e) { if (e instanceof Unclear || e instanceof Refuse) return { unclear: e.message }; throw e }
  if (/^WRONG/.test(c.check)) return { refused: c.check.split('\n')[1] }
  if (v.some(q => q.town === null || q.v === null)) return { unclear: 'a name or a figure is missing' }
  v.sort((a, b) => j.way === '' ? a.v - b.v : b.v - a.v); const [at, next] = j.end === 'first' ? [v[0], v[1]] : [v.at(-1), v.at(-2)]; if (next && Math.abs(at.v - next.v) <= 1e-9 * Math.abs(at.v)) return { unclear: 'two names share that end' }
  const s = PLACES[j.place][1](c), want = [j.about ? at.n : at.town]; if (s === undefined && /[()"|]/.test(at.town)) return { unclear: 'a name the check can\'t read there' }
  return { bad: agrees(s, want) ? /as the picture stands/.test(c.check) ? [] : ['takes the name as it is drawn, and the reply says nothing of it'] : [`comes to ${want[0]}, and says ${s === undefined ? 'nothing: ' + c.check.split('\n')[0] : s}`] } }

function judge(j, c) {
  if (j.sort === 'drawn') return standing(j, c)
  const once = l => new Set(l.map(r => r.town)).size === l.length; if (!j.w.flip && fromPlans(j, c) && !once(j.w.db.sets[j.w.set].rows) && !/counts each row of plans once|counts the rows of plans/.test(c.check)) { const { db, set } = j.w; try { const l = rowsOf(j); for (const town of new Set(l.map(r => r.town))) { if (!db.sets.plans.rows.some(r => r.town === town)) continue; const a = figure(j.W, db, set, l.filter(r => r.town === town)), b = figure(j.W, db, 'plans', db.sets.plans.rows.filter(r => r.town === town)); if (typeof a[0] === 'number' && typeof b[0] === 'number' && Math.abs(a[0] - b[0]) > Math.abs(a[0]) * 1e-9 && !/^WRONG/.test(c.check)) return { bad: [`is drawn from plans, where it comes to ${words(b)}, and over the sales it is ${words(a)}, and the reply says nothing of it`] } } } catch (e) { if (!(e instanceof Unclear || e instanceof Refuse)) throw e } }
  if (!j.w.flip && fromPlans(j, c)) j = { ...j, W: j.W.replaceAll('plans.', ''), before: j.before.replaceAll('plans.', ''), w: { ...j.w, set: 'plans', far: [], rows: j.w.db.sets.plans.rows } }
  const { db, set } = j.w, bad = [], say = s => bad.push(s), rough = /round\(/.test(j.W); let tree, rows, unclear = '', filed = false, tied = false; const more = { filed: () => { filed = true }, tied: () => { tied = true } }, wrong = /^WRONG/.test(c.check), told = e => { if (e instanceof Unclear) return { unclear: e.message }; if (!(e instanceof Refuse)) throw e; if (wrong && /takes three parts|needs a column|goes in quotes/.test(c.check)) return { unclear: 'a column named like a word of the language' }; if (wrong && /works in a chart, a column and words/.test(c.check)) return { unclear: 'written out in a table' }; if (j.place === 'made' && j.before && /several times in/.test(e.message) && !wrong) return { unclear: 'the filter of the new table may leave each name once' }; return !wrong ? { bad: [`has no one answer, as ${e.message}, and Etch gives one`] } : / stands \d+ times in |keeps none of the |has several values|nothing to go over|no row |only one here|this figure is empty|is about nothing|is no share: | is blank on /.test(c.check) ? { nothing: true } : { bad: ['is refused without the reason: ' + c.check.split('\n')[1]] } }
  try { tree = parse(j.W, db, set); rows = rowsOf(j) } catch (e) { return told(e) }
  if (!rows.length || j.read === 'top' && new Set(rows.map(r => r.town)).size < 2) return { empty: true }
  if (j.w.set === 'sales' && j.w.far.length && /^drew .* from (?:\d+ rows of )?plans$/m.test(c.check)) return { unclear: 'drawn from the rows of plans, and the reply says so' }
  // As the guide has it, beside its own column a total is one of everything drawn, or of its line.
  if (j.sort !== 'one' && j.place !== 'plain') { const bare = [], sums = []; (function walk(t, deep) { if (!t || typeof t !== 'object') return; if (t.name !== undefined) (deep ? sums : bare).push(find(db, set, t.name)?.col); const on = deep || hasTotal(t) && t.f && t.args.every(a => !hasTotal(a)) && !(t.args.length > 1); for (const k of ['a', 'b', 'of', 'group']) walk(t[k], on); t.args?.forEach(a => walk(a, on)) })(tree, false); if (hasTotal(tree) && bare.some(b => b !== undefined && sums.includes(b))) return { unclear: 'a total beside its own column goes by everything' } }
  const own = testsOf(tree), where = whereOf(j), wordy = own.some(t => /"name":"shown"/.test(JSON.stringify(t))), alike = (a, b) => (a ?? null) === (b ?? null)
  if (wordy && (j.its || j.place === 'made' || j.read === 'top')) return { unclear: 'what is shown, for a figure about something else' }
  if (j.its && /shown/.test(j.its)) return { unclear: 'shown' }
  let want, stay = null; try { if (j.cut && (wordy || j.sort !== 'one')) stay = left(j); const base = { about: true, where, shown: stay ? r => stay.has(r.town) : undefined }, of = (l, m) => figure(tree, db, set, l, { ...more, ...base, ...m }); var over = l => of(l)
    if (j.sort === 'one') { var called = false
      // Words that name what `top` shows are about that, but for a figure with a test of its own.
      if (/_there$|_for$/.test(j.place) && j.cut && !j.its) { stay = left(j); const l = rows.filter(r => stay.has(r.town)), names = k => new Set(k.map(r => r.town)).size; if (l.length && names(l) !== names(rows)) { filed = tied = false; want = of(l); called = true } }; if (!called) want = of(rows) }
    else { const gs = groups(j, rows), at = g => r => alike(r.town, g.n[0]) && (!j.by || alike(r[j.by], g.n[1])); const each = g => ({ ...g, v: of(g.rows, { belongs: at(g), drawn: r => gs.some(q => at(q)(r)) }) }); var whole; try { want = whole = gs.map(each) } catch (e) { if (!stay || j.read === 'top' || !(e instanceof Refuse)) throw e; whole = null } if (stay && j.read !== 'top') { filed = tied = false; want = gs.filter(g => stay.has(g.n[0])).map(each) } whole ??= want } } catch (e) { return told(e) }
  if (j.place === 'made' && j.w.far.length && /^Made g: [\d,]+ rows from plans/m.test(c.check)) return { unclear: 'made from the rows of plans, and the reply says so' }
  if (j.by && j.w.far.length && /^drew .* from (?:\d+ rows of )?plans$|^Made g: [\d,]+ rows from plans/m.test(c.check)) return { unclear: 'drawn from the rows of plans, and the reply says so' }
  if (wrong && (/takes three parts/.test(c.check) || /single point/.test(c.check) && (new Set(rows.map(r => r.town)).size < 2 || j.by && groups(j, rows).every((g, i, l) => l.filter(q => q.n[1] === g.n[1]).length < 2)))) return { unclear: c.check.split('\n')[1] }
  if (wrong && (j.how === 'two' || j.its) && /the filter keeps none of/.test(c.check)) return { empty: true }
  if (wrong && j.name && /is about nothing/.test(c.check)) return { empty: true }
  if (wrong) { const nothing = j.sort === 'one' ? want.includes(null) : want.every(g => g.v.includes(null)); return nothing ? { nothing: true } : { refused: c.check.split('\n')[1] } }
  // Where the same words come to something else over other rows of the picture, the reply says which they are about.
  if (j.sort === 'one' && !j.name && !j.place.startsWith('name') && !called && (j.place.startsWith('stat') || j.how === 'two') && !unclear) { const was = [filed, tied]; other(j, c, over, want, say); [filed, tied] = was }
  if (j.sort === 'one') { const s = PLACES[j.place][1](c); if (!agrees(s, want, rough) && !(want.includes(null) && s === undefined)) say(`comes to ${words(want)}, and says ${s === undefined ? 'nothing: ' + c.check.split('\n')[0] : s}`) }
  else if (j.read === 'top' || j.read === 'sort') {
    // Who is left of `top 1`, and who stands before whom.
    const at = new Map(); for (const i of c.scene.items) if (i.k === 'rect' && i.id && !at.has(i.id)) at.set(i.id, i.y); const y = g => at.get(`${set}/${shown(g.n[0])}`), l = want.filter(g => typeof g.v[0] === 'number' && g.v.length === 1 && y(g) !== undefined)
    if (j.read === 'top') for (const g of l) for (const q of want) if (q.v.length === 1 && q.v[0] !== null && q.v[0] > g.v[0] + Math.abs(g.v[0]) * 1e-9) { say(`${shown(g.n[0])} with ${words(g.v)} is the top one, and ${shown(q.n[0])} has ${words(q.v)}`); break }
    if (j.read === 'sort') { l.sort((a, b) => y(a) - y(b)); for (let k = 1; k < l.length; k++) if (l[k].v[0] < l[k - 1].v[0] - Math.abs(l[k].v[0]) * 1e-9) { say(`${shown(l[k - 1].n[0])} with ${words(l[k - 1].v)} stands before ${shown(l[k].n[0])} with ${words(l[k].v)}`); break } } }
  else if (j.sort === 'side') {
    const l = j.read === 'column' ? line(c.check, /^Column Now(?: \(.*?\))?: (.*)\.$/m) : j.read === 'soft' ? null : '', items = c.scene.items.filter(i => i.k === 'text' && i.id)
    for (const g of want) { const name = shown(g.n[0]); let s
      if (j.read === 'column') { s = after(l, g.n[0] ?? 'missing', whole); if (typeof s === 'string') s = s.replace(/ ?\((?:no rows in |[^()]*\bonly (?:to|from) )[^()]*\)$/, '') || undefined } // how far its rows go stands behind a figure
      else if (j.read === 'soft') { const t = c.check.match(/^Column Now(?: \((.*)\))?: (.*)\.$/m), one = after(t?.[2], g.n[0] ?? 'missing', want)?.match(/\(is (.*?) so(?:, [^)]*)?\)/)?.[1]; s = one ?? t?.[1]?.match(/^is (.*) so$/)?.[1]; if (s === undefined) { if (want.length > 1 || !t) continue } }
      else if (j.read === 'label') { s = items.find(i => i.id.startsWith(`${set}/${name}`) && (i.id.length === set.length + name.length + 1 || i.id[set.length + name.length + 1] === '/'))?.t; if (s === undefined) continue }
      else { const t = (c.scene.tips ?? []).find(t => t[0] === name || t.some(q => q[1] === name)); s = t?.slice(1).filter(q => q[0] !== 'Rows' && q[0] !== 'Town').at(-1)?.[1]; if (s === undefined || t.filter(q => Array.isArray(q) && q[0] !== 'Rows' && q[0] !== 'Town').length < 2) continue }
      // Labels have the same decimals all over, so a small one beside large ones is short.
      if (s === null || s === undefined && g.v.includes(null)) continue
      if (!agrees(s, g.v, rough || j.read === 'label' && Math.abs(g.v[0]) < 1)) say(`${name} comes to ${words(g.v)}, and says ${s === undefined ? 'nothing' : s}`) } }
  else chart(j, c, want, rough, say, whole)
  // What stands in for what, what `top` leaves out, and the rows that a total can't take.
  const other_rows = (w, t) => { if (!w) return false; const text = JSON.stringify(t), all = /"name":"all"/.test(text), k = shared(w, t, { db, set }); if (/"name":"shown"/.test(text) || !k.lost.length) return false; return rowsUnder(j, all ? null : joined([...k.kept, t])).length !== rowsUnder(j, all ? w : joined([w, t])).length }
  // The two years of a change are met with every test of the figure at once.
  const lost = (j.W.includes('change(') && own.length > 1 ? [joined(own)] : own).some(t => other_rows(where, t))
  if (j.its && j.its !== 'all' && j.before && !j.other) { const own = asked(j, j.its), two = rowsUnder(j, joined([asked(j, j.before), own])).length; if (two && two !== rowsUnder(j, own).length && !/by its own `where .*?` alone/.test(c.check)) say('goes by its own test alone, and the reply says nothing of it') }
  if (lost && !/in place of the (?:picture|table)'s|goes? over every row/.test(c.check)) say(`its own test stands in for one of the ${j.place === 'made' ? 'table' : 'picture'}'s, and the reply says nothing of it`)
  if (!lost && !own.some(t => other_rows(where, t)) && /in place of the (?:picture|table)'s/.test(c.check)) say('nothing stands in for anything, and the reply says so')
  if (called && !own.length) { let all = []; try { all = over(rows) } catch (e) { if (!(e instanceof Unclear || e instanceof Refuse)) throw e } if (typeof all[0] === 'number' && typeof want[0] === 'number' && Math.abs(all[0] - want[0]) > .03 * Math.abs(all[0]) && !/names what is shown/.test(c.check)) say(`is ${words(want)} for the name in the words and ${words(all)} over all, and the reply says nothing of it`) }
  if (!called && j.sort === 'one' && !j.name && j.cut && !j.its && !own.length && !filed && !tied) { let few = null; try { const on = left(j); few = over(rows.filter(r => on.has(r.town))) } catch (e) { if (!(e instanceof Unclear || e instanceof Refuse)) throw e }
    if (few && typeof few[0] === 'number' && typeof want[0] === 'number' && Math.abs(few[0] - want[0]) > .03 * Math.abs(want[0]) && !/where shown/.test(c.check)) say(`is ${words(want)} over all and ${words(few)} over those shown, and the reply doesn't name the way to the other`) }
  if (!j.name) { const n = holes(tree, { db, set, rows: stay && j.read !== 'top' ? rows.filter(r => stay.has(r.town)) : rows, about: true, where, shown: stay ? r => stay.has(r.town) : undefined, drawn: stay && j.read !== 'top' ? r => stay.has(r.town) : undefined }); for (const k of n) if (!new RegExp(stay || j.W.includes('change(') ? 'leaves out \\d+ rows? without' : `leaves out ${k} rows? without`).test(c.check)) say(`a total leaves out ${k} rows with something missing, and the reply says nothing of it`) }
  ways(j, c, j.name ? rows.filter(r => r.town === j.name) : rows, say)
  const leak = c.check.match(/\bOp\.\w+|\bNaN\b|undefined|\b(?:among|dice|pct)\(|Expr\./)?.[0]; if (leak) say(`the reply shows "${leak}" from inside Etch`)
  if (j.read === 'goal' && j.spec.includes(' x=count() ') && want.some(g => g.v.every(x => x === null)) && want.some(g => typeof g.v[0] === 'number') && !/left out/.test(c.check)) say('leaves out a town that has no goal, and the reply says nothing of it')
  if (filed && !/order of the file/.test(c.check)) say('goes by the order of the file, and the reply says nothing of it')
  if (tied && !/rows of (?:its|that) date/.test(c.check)) say('one of several rows of its date, and the reply says nothing of it')
  if (db.sets[set].rows.length > 1 && rows.some(r => r.town === 'Total') && !/looks like a total/.test(c.check)) say('a row called Total is added in without a word')
  return { bad } }

/** Where a value of the other table counts for several rows here, and once for each row there it comes to something else, the reply says how it was counted and how the other is written. */
function ways(j, c, rows, say) {
  const { db, set } = j.w; if (!rows.length || /^WRONG/.test(c.check)) return
  const totals = []; (function walk(t) { if (!t || typeof t !== 'object') return; if (/^(sum|avg|median|count|sd|p\d\d)$/.test(t.f) && t.args.length === 1) { totals.push(t); return } for (const k of ['a', 'b', 'of', 'group']) walk(t[k]); t.args?.forEach(walk) })(parse(j.W, db, set))
  for (const t of totals) { const inner = t.args[0], less = inner.op === '-' && t.f === 'sum' && inner.b.name !== undefined && inner.a.name !== undefined, cols = less ? [find(db, set, inner.b.name)] : inner.name === undefined ? [] : [find(db, set, inner.name)]; if (inner.f === 'once' || !cols.length || cols.some(q => !q || q.own)) continue
    let a, b; try { a = figure({ ...t, test: null }, db, set, rows)[0]; b = figure({ ...t, test: null, args: [{ f: 'once', args: [less ? inner.b : inner], test: null }] }, db, set, rows)[0]; if (less) a = figure({ ...t, test: null, args: [inner.b] }, db, set, rows)[0] } catch { continue }
    if (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) > Math.abs(a) * 1e-9 && !/`\w+\(once\(/.test(c.check)) return say(`${t.f}(${inner.name ?? inner.b.name}) is ${words([a])} with every row, and ${words([b])} with each of the other table once, and the reply says nothing of it`) } }

function chart(j, c, want, rough, say, whole) {
  const tips = c.scene.tips ?? [], other = j.by && pretty(j.by), met = new Set(), bare = s => s?.replace(/^\(|\)$/g, '')
  const said = /^(line|area)/.test(j.place) ? spoken(j, c) : null
  const marks = tips.filter(t => t.length > 1 && Array.isArray(t[1])).map(t => ({ t, first: t[0], two: t.slice(1).find(q => q[0] === 'Town' || q[0] === other)?.[1], fig: t.slice(1).find(q => !['Rows', 'Town', other].includes(q[0])) }))
  for (const g of want) {
    const [a, b] = g.n.map(shown), m = marks.find(m => m.fig && (g.n.length === 1 ? m.first === a && !m.two : j.place === 'cell' ? m.first === b && m.two === a : m.first === a && m.two === b)), none = g.v.includes(null)
    // Lines say their figures at the ends and in the list of all values.
    if (said) { const s = said.get(j.by ? b + '/' + a : a) ?? said.get(a); if (s === undefined) continue; if (!agrees(s, g.v, rough)) say(`${g.n.join(', ')} comes to ${words(g.v)}, and its line says ${s}`); continue }
    if (!m && !j.by) { const s = every(c, want.map(q => shown(q.n[0]))).get(a); if (s !== undefined) { if (!agrees(s, g.v, rough)) say(`${a} comes to ${words(g.v)}, and the list says ${s}`); continue } }
    if (!m) { if (j.place === 'made') continue; if (!none && !g.n.includes(null) && !(g.v[0] instanceof Date)) say(`${g.n.join(', ')} comes to ${words(g.v)} and isn't there`); continue }
    met.add(m); if (!agrees(bare(m.fig[1]), g.v, rough)) say(`${g.n.join(', ')} comes to ${words(g.v)}, and its mark says ${m.fig[1]}`) }
  sentences(j, c, want.filter(g => typeof g.v[0] === 'number' || typeof g.v[1] === 'number').map(g => ({ n: g.n, v: g.v.find(x => typeof x === 'number'), all: g.v.filter(x => typeof x === 'number'), maybe: g.v.length > 1 })), rough, say, whole.map(g => ({ all: g.v.filter(x => typeof x === 'number'), v: g.v.find(x => typeof x === 'number') ?? 0, maybe: g.v.length > 1 }))) }

/** The figures of lines, by name: from what the pointer shows and from the list in the reply. */
function spoken(j, c) { const out = new Map(); for (const t of c.scene.tips ?? []) { const l = t.slice(1).filter(Array.isArray); if (!j.by && t[0] !== '' && j.w.rows.some(r => (r.town ?? 'Not given') === t[0])) { const q = l.find(q => q[0] !== 'Rows'); if (q) out.set(t[0], q[1]) } else for (const q of l) if (q[0] !== 'missing') out.set(j.by ? `${t[0]}/${q[0]}` : q[0], q[1]) } if (!out.size && !j.by) for (const [name, s] of every(c, j.w.rows.map(r => r.town ?? 'Not given'))) out.set(name, s); return out }
/** The figures behind the names in `Every value (…): Hill 3, Vale 20 (2 rows).` */
function every(c, names) { const s = line(c.check, /^Every value (.*)\.$/m) ?? '', out = new Map(); for (const n of new Set(names)) { const m = s.match(new RegExp(`(?:\\): |, )${esc(n)} ([-−$\\d.,KMB%e]*?\\d[KMB%]?)(?= \\(|, |$)`)); if (m) out.set(n, m[1]) } return out }

/** What Etch writes by itself: the title, the line under it and the facts. Who is highest, who is lowest and what it adds up to. */
const sumsOf = l => { let out = [0]; for (const g of l) { const next = new Set(); for (const s of out) for (const x of g.maybe ? [0, ...g.all] : [g.v]) next.add(s + x); out = [...next].slice(0, 4000) } return out }
function sentences(j, c, l, rough, say, every) {
  if (!l.length || j.w.far.length && !fromPlans(j, c) && j.w.set !== 'plans' && /^drew .* from (?:\d+ rows of )?plans$/m.test(c.check)) return; const title = `${c.scene.title}. ${c.scene.sub ?? ''}`, facts = c.check.split('\n').filter(s => !/^(OK|drew|Made|Guessed|Look|Every value|Its lines|The words)/.test(s)).join('\n'), text = `${title}\n${facts}`
  const sure = l.filter(g => !g.maybe), all = sure.length ? sure : l, vs = l.flatMap(g => g.all), hi = [Math.max(...all.map(g => g.v)), Math.max(...vs), Math.max(...l.map(g => Math.min(...g.all)))], lo = [Math.min(...all.map(g => g.v)), Math.min(...vs), Math.min(...l.map(g => Math.max(...g.all))), ...l.map(g => g.v).filter(x => all.every(g => g.v >= x))], sumOf = l.reduce((p, g) => p + g.v, 0), ok = (s, x) => agrees(s, x, rough)
  const whole = new Map(); for (const g of l) whole.set(shown(g.n[0]), (whole.get(shown(g.n[0])) ?? 0) + g.v); const sums = j.by ? [...whole.values()] : [], F = '([-−+]?\\$?\\d[\\d,]*(?:\\.\\d+)?(?:K|M|B|%)?)'
  for (const [re, x, what] of [[`(?:highest|high) at ${F}`, [...hi, Math.max(...sums)], 'highest'], [`(?:lowest|low) at ${F}`, [...lo, Math.min(...sums)], 'lowest'], [`share the lowest, ${F}`, lo, 'lowest'], [`: ${F} in all`, sumsOf(every), 'total'], [`has the highest .*?, ${F}(?:$|[.;])`, [...hi, Math.max(...sums)], 'highest'], [`has the lowest .*?, ${F}(?:$|[.;])`, [...lo, Math.min(...sums)], 'lowest']])
    for (const m of text.matchAll(new RegExp(re, 'gm'))) if (!ok(m[1], x.filter(Number.isFinite))) say(`the ${what} is ${words([...new Set(x.filter(Number.isFinite))])}, and Etch writes "${m[0]}"`)
  if (addsUp(parse(j.W, j.w.db, j.w.set)) === false) { const m = facts.match(/^.*\bin all\b(?! \d).*$/m) ?? facts.match(/^.*(?:highest|lowest) at \S+ \(\d+%\).*$/m); if (m) say(`adds up what doesn't add up: ${m[0].slice(0, 160)}`) }
  // Who it says it of has that figure.
  const names = [...new Set(l.flatMap(g => j.by ? [g.n.map(shown).join(', '), [...g.n].reverse().map(shown).join(', '), shown(g.n[0]), shown(g.n[1])] : [shown(g.n[0])]))].sort((a, b) => b.length - a.length).map(esc).join('|')
  for (const m of text.matchAll(new RegExp(`(?:^|: |; |\\. )(${names}) (?:is|has the) (highest|lowest)(?: at| .*?,) ${F}(?=$|[.;,]|\\s\\()`, 'gm'))) { const has = l.filter(g => [g.n.map(shown).join(', '), [...g.n].reverse().map(shown).join(', '), shown(g.n[0])].includes(m[1])).flatMap(g => g.all); if (whole.has(m[1])) has.push(whole.get(m[1])); if (has.length && !ok(m[3], has)) say(`${m[1]} has ${words(has)}, and Etch writes "${m[0].trim()}"`) }
  if (/\brow \d+ (?:is|has)/i.test(text)) say(`a row without a name is spoken of: ${text.match(/.*\brow \d+ (?:is|has).*/i)[0]}`)
  for (const m of text.matchAll(/(\d+) share the lowest, (\S+?)\.?$/gm)) { const n = l.filter(g => ok(m[2], [g.v])).length, same = l.filter(g => Math.abs(g.v - Math.min(...l.map(q => q.v))) < 1e-9).length; if (n !== +m[1] && same !== +m[1] && !/ from (?:\d+ rows of )?plans$/m.test(c.check) && l.every(g => !g.maybe)) say(`${n} share the lowest, and Etch writes ${m[0]}`) }
  // A title of its own says which rows it is about.
  const asked = []; (function walk(t) { if (!t || typeof t !== 'object') return; if (t.test) (function leaf(t) { if (!t || typeof t !== 'object') return; if (t.str) asked.push(t.str); if (t.list) t.list.forEach(leaf); leaf(t.a); leaf(t.b); if (t.any) t.any.forEach(leaf) })(t.test); for (const k of ['a', 'b', 'of', 'group']) walk(t[k]); t.args?.forEach(walk) })({ args: [parse(j.W, j.w.db, j.w.set), ...(j.before ? [parse('count() where ' + j.before, j.w.db, j.w.set)] : [])] })
  if (j.W.startsWith('if(') || j.place === 'made' && /\bV\b/.test(title)) return
  const lost = [...new Set(asked)].filter(s => !title.toLowerCase().includes(s.toLowerCase())); if (lost.length && asked.length < 3) say(`the title says nothing of ${lost.join(' and ')}: ${title}`) }

// ---- the program
const dir = join(tmpdir(), 'etch-sweep-any-' + process.pid); mkdirSync(dir, { recursive: true })
async function worker(n) { for (let at; (at = await work(n)) !== undefined;) { const j = make(at); faults.push([at, j, ['Etch ends here without a word']]); if (only !== undefined) return console.log(j.data + '\n' + j.spec + '\n\nEtch ends here without a word') } }
async function work(n) {
  const home = join(dir, 'home' + n); mkdirSync(home, { recursive: true })
  const p = Bun.spawn([exe, 'mcp'], { cwd: home, env: { ...process.env, ETCH_NO_UPDATE: '1', ETCH_BROWSER: 'off', LOCALAPPDATA: home }, stdin: 'pipe', stdout: 'pipe', stderr: 'ignore' }), out = p.stdout.getReader(), text = new TextDecoder(); let held = [], id = 0
  const ask = async (method, params) => { p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) + '\n'); p.stdin.flush(); for (;;) { const c = await out.read(); if (c.done) return; const s = text.decode(c.value, { stream: true }); held.push(s); if (s.includes('\n')) { const m = JSON.parse(held.join('')); held = []; return m.result } } }
  await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'sweep', version: '1' } })
  while (todo.length) { const k = todo.pop(), j = make(k), r = await ask('tools/call', { name: 'redraw', arguments: { data: j.data, spec: j.spec } }); if (!r) return k; const s = r.structuredContent, c = s ? { check: s.check, scene: s.wide[0]?.scene ?? { items: [] } } : { check: 'WRONG\n' + r.content?.[0]?.text, scene: { items: [] } }
    let g; try { g = judge(j, c) } catch (e) { g = { bad: ['the check itself broke: ' + e.stack.split('\n').slice(0, 3).join(' ')] } }
    if (only !== undefined) { console.log(j.data + '\n' + j.spec + '\n\n' + c.check + '\n', c.scene.title, '|', c.scene.sub, JSON.stringify(c.scene.tips)?.slice(0, 1500), '\n', g) }
    for (const w of ['unclear', 'empty', 'nothing', 'refused']) if (g[w]) { tally[w] = (tally[w] ?? 0) + 1; if (w === 'refused' || w === 'unclear') why.push([w, k, j, g[w]]) }
    if (g.bad) { tally.read = (tally.read ?? 0) + 1; if (g.bad.length) faults.push([k, j, g.bad]) } }
  p.stdin.end(); await p.exited }
const tally = {}, faults = [], why = [], todo = only !== undefined ? [+only] : Array.from({ length: +many }, (_, k) => +many - 1 - k)
await Promise.all(Array.from({ length: only !== undefined ? 1 : 6 }, (_, n) => worker(n))); rmSync(dir, { recursive: true, force: true })
if (only === undefined) {
  console.log(`${many} charts of any shape, ${faults.length} at fault; ${tally.read ?? 0} read, ${tally.nothing ?? 0} with nothing to say, ${tally.empty ?? 0} without rows, ${tally.refused ?? 0} right ones refused, ${tally.unclear ?? 0} that the rules leave open`)
  faults.sort((a, b) => a[0] - b[0]); for (const [k, j, l] of faults.slice(0, 400)) { console.log(`[${k}] ${j.place}: ${j.spec.replace(/\n/g, ' ;; ')}`); for (const s of l.slice(0, 3)) console.log('   ' + s) }
  if (process.argv.includes('--why')) for (const [w, k, j, s] of why) console.log(`${w} [${k}] ${j.W}${j.before ? ' // ' + j.before : ''} | ${s}`) }
