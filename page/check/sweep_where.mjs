// Random figures in titles, `stat`, `note` and `column`: tests on one part of a formula, formulas inside formulas, two tables, and texts with a slip in them.
// Every figure is worked out again from the rows alone. One that is refused is no fault, but few may be; one that is wrong always is.
// `bun page/check/sweep_where.mjs EXE [SEED]`
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { same, sum, mean, median } from './says_truth.mjs'
const exe = process.argv[2]; let seed = +(process.argv[3] || 5)
const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, int = (a, b) => a + Math.floor(R() * (b - a + 1)), pick = l => l[int(0, l.length - 1)]
const dir = join(tmpdir(), 'etch-sweep-where-' + process.pid); mkdirSync(dir, { recursive: true })
const two = n => String(n).padStart(2, '0'), TOWNS = ['Hill', 'Old Town', 'Vale', 'Mill End'], KINDS = ['Tea', 'Coffee', 'Hot soup'], COLS = ['visits', 'stock', 'score']

// ---- tables
const tables = Array.from({ length: 6 }, (_, t) => {
  const rows = []; for (const town of TOWNS) for (let k = 0; k < int(3, 7); k++) rows.push({ town, kind: pick(KINDS), opened: Date.UTC(2023 + int(0, 1), int(0, 11), int(1, 28)), visits: int(1, 90), stock: int(-20, 60), score: +(R() * 50).toFixed(1) })
  const file = join(dir, `t${t}.csv`); writeFileSync(file, 'town,kind,opened,visits,stock,score\n' + rows.map(r => [r.town, r.kind, new Date(r.opened).toISOString().slice(0, 10), r.visits, r.stock, r.score].join(',')).join('\n') + '\n')
  return { rows, file } })
const pairs = Array.from({ length: 4 }, (_, t) => {
  const plans = TOWNS.map(town => ({ town, target: int(50, 400), staff: int(1, 9) })), orders = []; for (const town of TOWNS) for (let k = 0; k < int(2, 5); k++) orders.push({ town, kind: pick(KINDS), qty: int(1, 30) })
  const file = join(dir, `p${t}.json`); writeFileSync(file, JSON.stringify({ orders, plans })); return { orders, plans, file } })

// ---- tests and figures, each as it is written and as it is worked out
const quoted = s => /^\w+$/.test(s) ? s : `"${s}"`
function test(simple) {
  const one = () => { const k = int(0, 7)
    if (k === 0) { const t = pick(TOWNS); return [`town=${quoted(t)}`, r => r.town === t] }
    if (k === 1) { const t = pick(KINDS); return [`kind=${quoted(t)}`, r => r.kind === t] }
    if (k === 2) { const t = pick(KINDS); return [`kind!=${quoted(t)}`, r => r.kind !== t] }
    if (k === 3) { const c = pick(COLS), n = int(5, 40), op = pick(['>', '<', '>=', '<=']); return [`${c}${op}${n}`, r => ({ '>': r[c] > n, '<': r[c] < n, '>=': r[c] >= n, '<=': r[c] <= n })[op]] }
    if (k === 4) { const [a, b] = [pick(TOWNS), pick(TOWNS)]; return [`town=(${quoted(a)},${quoted(b)})`, r => r.town === a || r.town === b] }
    const at = r => new Date(r.opened)
    if (k === 5) { const m = int(1, 12), op = pick(['=', '>', '<=', '!=']); return [`month(opened)${op}${m}`, r => { const x = at(r).getUTCMonth() + 1; return { '=': x === m, '>': x > m, '<=': x <= m, '!=': x !== m }[op] }] }
    if (k === 6) { const y = int(2023, 2024), m = int(1, 12), op = pick(['=', '>', '>=', '<', '<=', '!=']), n = y * 12 + m - 1; return [`month(opened)${op}${y}-${two(m)}`, r => { const x = at(r).getUTCFullYear() * 12 + at(r).getUTCMonth(); return { '=': x === n, '>': x > n, '>=': x >= n, '<': x < n, '<=': x <= n, '!=': x !== n }[op] }] }
    const y = int(2023, 2024); return [`year(opened)=${y}`, r => at(r).getUTCFullYear() === y] }
  const a = one(); a[1].tests = [[about(a[0]), a[1]]]; if (simple || R() < 0.65) return a
  const b = one(), and = R() < 0.6, both = r => a[1](r) && b[1](r); both.tests = [[about(a[0]), a[1]], [about(b[0]), b[1]]]; if (and) return [`${a[0]} and ${b[0]}`, both]; const either = r => a[1](r) || b[1](r); either.tests = [[[...new Set([about(a[0]), about(b[0])])].sort().join(' '), either]]; return [`${a[0]} or ${b[0]}`, either] }
const OF = { sum, avg: l => l.length ? mean(l) : NaN, min: l => l.length ? Math.min(...l) : NaN, max: l => l.length ? Math.max(...l) : NaN, median: l => l.length ? median(l) : NaN }
/** The column that a test looks at. */
const about = w => w.match(/^(?:month|year)\((\w+)/)?.[1] ?? w.match(/^\w+/)[0]
/** The rows of a test. One on the town takes the place of the town that a note is about where no row passes both. Nothing is left where no row passes: `apart` when each column's tests hold somewhere, so that how many there are is a true 0, and else a slip. */
let none = false
const on = (l, w, ok) => {
  const all = l.all ?? l, own = l.all && /\btown/.test(w), both = l.filter(ok), out = both.length || !own ? both : all.filter(ok); if (l.all && out === both) out.all = own ? all : all.filter(ok)
  const whole = l.whole ?? all, had = [...(l.had ?? []), ...(ok.tests ?? [['', ok]])]; if (l.all && out === both || !l.all) { out.whole = whole; out.had = had }
  if (!out.length && l.length) { const by = {}; for (const [c, f] of had) (by[c] ??= []).push(f); const some = Object.values(by).every(fs => whole.some(r => fs.every(f => f(r)))), parts = Object.keys(by).length + (l.all && !own ? 1 : 0); if (none !== 'slip') none = some && parts > 1 ? 'apart' : 'slip' } else if (!out.length && !none) none = 'apart'
  return out }
const at = (rows, town) => { const l = rows.filter(r => r.town === town); l.all = rows; return l }
const come = f => { none = false; const want = f(); return { want, none } }
/** One total with or without a test of its own, in each way it can be written. */
function part(always) {
  const has = always || R() < 0.6, [w, ok] = has ? test() : ['', () => true]
  if (R() < 0.2) return [has ? pick([`count(where ${w})`, `(count() where ${w})`]) : 'count()', l => (has ? on(l, w, ok) : l).length]
  const f = pick(Object.keys(OF)), c = pick(COLS), inner = R() < 0.25 ? [`${c}*2`, r => r[c] * 2] : [c, r => r[c]]
  return [has ? pick([`${f}(${inner[0]} where ${w})`, `(${f}(${inner[0]}) where ${w})`]) : `${f}(${inner[0]})`, l => OF[f]((has ? on(l, w, ok) : l).map(inner[1]))] }
/** A figure over no rows at all is null: nothing to say, or 0. */
function figure() {
  const k = int(0, 8), a = part(true), b = part()
  if (k === 0) return a
  if (k === 1) return [`round(100*${a[0]}/${b[0]})`, l => 100 * a[1](l) / b[1](l), 0.5]
  if (k === 2) return [`${a[0]}-${b[0]}`, l => a[1](l) - b[1](l)]
  if (k === 3) return [`${a[0]}/${b[0]}`, l => a[1](l) / b[1](l)]
  if (k === 4) return [`round(${a[0]},1)`, l => a[1](l), 0.05]
  if (k === 5) return [`abs(${a[0]}-${b[0]})`, l => Math.abs(a[1](l) - b[1](l))]
  if (k === 6) { const [w, ok] = test(), c = part(); return [`${b[0]}-${c[0]} where ${w}`, l => { const m = on(l, w, ok); return m.length ? b[1](m) - c[1](m) : null }] }
  if (k === 7) { const [w, ok] = test(); return [pick([`share(visits where ${w})`, `share(visits) where ${w}`]), l => 100 * sum(on(l, w, ok).map(r => r.visits)) / sum(l.map(r => r.visits)), 0, '%'] }
  const c = part(true); return [`(${a[0]}+${b[0]})/${c[0]}`, l => (a[1](l) + b[1](l)) / c[1](l)] }
/** The same over two tables: at every row here, as a join does. */
function across(p) {
  const f = pick(['sum', 'avg', 'min', 'max']), c = pick(['target', 'staff']), t = pick(TOWNS), k = pick(KINDS), any = R() < 0.4, plans = l => l.map(r => p.plans.find(q => q.town === r.town)).filter(Boolean)
  const far = any ? [`${f}(plans.${c})`, l => OF[f](plans(l).map(q => q[c]))] : R() < 0.5 ? [`${f}(plans.${c} where town=${quoted(t)})`, l => OF[f](plans(l).filter(q => q.town === t).map(q => q[c]))] : [`${f}(plans.${c}) where kind=${quoted(k)}`, l => OF[f](plans(l.filter(r => r.kind === k)).map(q => q[c])), 0, '', true]
  if (far[4] || R() < 0.4) return far
  return R() < 0.5 ? [`sum(qty)/${far[0]}`, l => sum(l.map(r => r.qty)) / far[1](l)] : [`${far[0]}-sum(qty where town=${quoted(t)})`, l => far[1](l) - sum(l.filter(r => r.town === t).map(r => r.qty))] }

// ---- pages
const jobs = [], bars = 'bar y=town x=sum(visits)'
const reads = { title: s => s.match(/^The words say: It is (.*?) there/m)?.[1], stat: s => s.match(/^Figures: (?:Now )(.*?)\.$/m)?.[1], note: s => s.match(/^Note, "It is (.*?) there/m)?.[1] }
const near = (s, x, off = 0) => { if (s === undefined) return false; const t = s.replace(/^\+/, ''); return same(t, x) || off > 0 && Math.abs(+t.replace(/[,%−]/g, c => c === '−' ? '-' : '') - x) <= off * 1.001 }
for (let n = 0; n < 700; n++) {
  const t = pick(tables), [w, of, off] = figure(), town = pick(TOWNS), where = pick(['title', 'title', 'stat', 'note', 'column'])
  if (where === 'title') jobs.push({ file: t.file, spec: `"It is {${w}} there"\n${bars}`, where, ...come(() => of(t.rows)), off })
  if (where === 'stat') jobs.push({ file: t.file, spec: `"Shops"\nstat "{${w}}" "Now"\n${bars}`, where, ...come(() => of(t.rows)), off })
  if (where === 'note') jobs.push({ file: t.file, spec: `"Shops"\n${bars}\nnote "It is {${w}} there" where town=${quoted(town)}`, where, ...come(() => of(at(t.rows, town))), off, rank: /share/.test(w) })
  if (where === 'column') jobs.push({ file: t.file, spec: `"Shops"\n${bars}\ncolumn "{${w}}" "Now"`, where, want: TOWNS.map(q => [q, of(t.rows.filter(r => r.town === q))]), none: come(() => of(t.rows)).none, off, rank: /share/.test(w) })
}
for (let n = 0; n < 160; n++) { const p = pick(pairs), [w, of, off] = across(p); jobs.push({ file: p.file, spec: `"It is {${w}} there"\norders bar y=town x=sum(qty)`, where: 'title', want: of(p.orders), off }) }
for (const p of pairs) for (const c of ['target', 'staff']) jobs.push({ file: p.file, spec: `orders bar y=town x=sum(plans.${c})`, where: 'bars', want: p.plans.map(q => [q.town, q[c] * p.orders.filter(r => r.town === q.town).length]) })
for (let n = 0; n < 120; n++) { const t = pick(tables), [w, of] = part(true); if (!/^(\(?sum|count)/.test(w)) continue; jobs.push({ file: t.file, spec: `bar y=town x=${w}`, where: 'bars', want: TOWNS.map(q => [q, of(t.rows.filter(r => r.town === q))]), none: come(() => of(t.rows)).none }) }
// A text with one slip in it: what it is read as must come to what the right one comes to.
const slips = [w => w.replace(/="(\w+ \w+)"/g, '=$1'), w => w.replace(/\)([^)]*)$/, '$1'), w => w.replace(/\b(visits|stock|score)\b/, 'data.$1'), w => w.replace(/\b(visits|stock|score)\b/g, 'data.$1'), w => w.replace('count()', 'count(data)'), w => w.replace(/\)$/, '))'), w => w.replace(/ where /, '  where  '), w => w.replace('sum(', 'summ('), w => w.replace('avg(', 'average('), w => w.replace('median(', 'medain('), w => w.replace('visits', 'visit'), w => w.replace('stock', 'stocks')]
for (let n = 0; n < 420; n++) { const t = pick(tables), [w, of, off] = figure(), b = pick(slips)(w); if (b === w) continue; jobs.push({ file: t.file, spec: `"It is {${b}} there"\n${bars}`, where: 'title', want: of(t.rows), off, broken: true, right: w }) }

// ---- the program, asked over one line after another
async function worker() {
  const home = join(dir, 'home' + R()); mkdirSync(home, { recursive: true })
  const p = Bun.spawn([exe, 'mcp'], { cwd: home, env: { ...process.env, ETCH_NO_UPDATE: '1', ETCH_BROWSER: 'off', LOCALAPPDATA: home }, stdin: 'pipe', stdout: 'pipe', stderr: 'ignore' }), from = p.stdout.getReader(), text = new TextDecoder(); let held = '', id = 0
  const ask = async (method, params) => { p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) + '\n'); p.stdin.flush(); for (;;) { const k = held.indexOf('\n'); if (k >= 0) { const l = held.slice(0, k); held = held.slice(k + 1); const m = JSON.parse(l); if (m.id === id) return m.result; continue } const c = await from.read(); if (c.done) throw new Error('Etch ended'); held += text.decode(c.value, { stream: true }) } }
  await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'sweep', version: '1' } })
  while (todo.length) { const j = todo.shift(); j.said = (await ask('tools/call', { name: 'draw', arguments: { data: j.file, spec: j.spec } })).content.map(c => c.text ?? '').join('\n') }
  p.stdin.end(); await p.exited }
const todo = [...jobs]; await Promise.all(Array.from({ length: 6 }, worker))

const faults = []; let refused = 0, plain = 0, mended = 0, broken = 0
jobs.forEach((j, i) => {
  const out = [], s = j.said, many = Array.isArray(j.want), fine = many ? j.want.every(q => Number.isFinite(q[1])) : Number.isFinite(j.want)
  if (j.broken) broken += 1; else plain += 1
  if (/^WRONG/.test(s)) { if (!j.broken && fine && !(j.none === 'slip' && /nothing to go over/.test(s))) { refused += 1; if (!/isn.t clear|it isn.t clear| has no `/.test(s)) out.push(`is refused, and comes to ${many ? j.want.map(q => q[1].toFixed(2)).join(' ') : j.want.toFixed(2)}: ${s.split('\n')[1]?.slice(0, 260)}`) } }
  else if (j.where === 'column' || j.where === 'bars') {
    const l = j.where === 'column' ? s.match(/^Column Now(?: \(.*?\))?: (.*)\.$/m)?.[1] : null
    for (const [name, x] of j.want) { const m = l !== null && l !== undefined ? l.split('; ').find(q => q.startsWith(name + ' '))?.slice(name.length + 1) : s.match(/^Every value.*$/m)?.[0].match(new RegExp(`(?:: |, )${name} ([-−]?\\d[\\d,]*(?:\\.\\d+)?)(?=[,.]? |\\.?$)`, 'm'))?.[1]
      if (j.where === 'bars' && m === undefined) { if (!same(s.match(/^Total \w+: ([\d,.]+) in all/m)?.[1] ?? '', sum(j.want.map(q => q[1])))) out.push(`the bars add up to ${sum(j.want.map(q => q[1]))} | ${s.split('\n')[2]}`); break }
      if (Number.isFinite(x) ? !near(m, x, j.off) : m !== undefined && /\d/.test(m) && !(x === null && near(m, 0))) { if (!j.rank) out.push(`${name} is ${x?.toFixed(3)} | ${m}`) } } }
  else { const m = reads[j.where](s); if (j.broken) mended += 1
    if (j.none === 'slip' && !j.broken) out.push(`has a test that no row passes, and says ${m}`)
    if (j.rank) return
    if (fine ? !near(m, j.want, j.off) : m === undefined || !(j.want === null && near(m ?? '0', 0)) && (m === undefined || m.trim() === '' || /\d/.test(m))) out.push(`is ${Number.isFinite(j.want) ? j.want.toFixed(3) : 'nothing'}${j.right ? ` as {${j.right}}` : ''} | ${m ?? s.split('\n').slice(0, 3).join(' / ').slice(0, 200)}`) }
  if (out.length) faults.push([i, j.spec, out]) })
console.log(`${jobs.length} charts with figures in words, ${faults.length} at fault, ${refused} of ${plain} right ones refused, ${mended} of ${broken} with a slip read`)
for (const [i, s, l] of faults) { console.log(`[${i}] ${s.replace(/\n/g, ' ;; ')}`); for (const x of l.slice(0, 3)) console.log('   ' + x) }
if (process.argv.includes('--keep')) console.log(dir); else rmSync(dir, { recursive: true, force: true })
