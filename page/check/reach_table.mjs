// What a comparison between two periods may say, for every kind of period, every way the data can begin and end, one row per period or many, and every place it can stand in.
// Each source has the list of dates it would have written if it had never stopped, and the file holds those from its first day to its last. So what is missing of a period is known here from that list alone.
// Seasons that are over, holes in the middle, and rows of several kinds that end at different times are made here too; how far each goes is known from how they were made.
// `bun page/check/reach_table.mjs EXE [EXE2 ...]` checks the first program and counts the faults of the others; `--md` writes the table, `--show` every fault, `--only=TEXT` some cells.
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
const flag = n => process.argv.find(a => a.startsWith(n)), exes = process.argv.slice(2).filter(a => !a.startsWith('--')).map(a => resolve(a)), dir = join(tmpdir(), 'etch-reach-' + process.pid); mkdirSync(dir, { recursive: true })
const DAY = 864e5, HOUR = 36e5, U = Date.UTC, iso = t => new Date(t).toISOString(), day = t => iso(t).slice(0, 10), Y = t => new Date(t).getUTCFullYear(), M = t => new Date(t).getUTCMonth(), D = t => new Date(t).getUTCDate(), W = t => new Date(t).getUTCDay()
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const days = (from, to, ok = () => true) => { const l = []; for (let t = from; t < to; t += DAY) if (ok(t)) l.push(t); return l }, months = (from, to, at = 1, by = 1) => { const l = []; for (let i = 0; ; i += by) { const t = U(from, i + (at ? 0 : 1), at || 0); if (t >= U(to, 0)) return l; l.push(t) } }
/** Three shops; East closed for good at the end of 2025, so its year is a true fall to nothing. */
const SHOPS = ['North', 'South', 'East'], left = (s, t) => s === 'East' && Y(t) > 2025
/** The dates of a source, and the last one that is in the file. `whole` says of what the end is a whole one. */
const season = (a, z) => t => { const k = (M(t) + 1) * 100 + D(t); return a <= z ? k >= a && k <= z : k >= a || k <= z }, hole = (a, z) => t => day(t) < a || day(t) > z
const SOURCES = {
  'daily': { all: days(U(2024, 0, 1), U(2028, 0, 1)), ends: { 'whole year': '2026-12-31', 'whole month': '2026-06-30', 'inside a month': '2026-08-12' }, begins: { 'whole year': '2025-01-01', 'inside a month': '2025-03-15' } },
  'working days': { all: days(U(2024, 0, 1), U(2028, 0, 1), t => W(t) % 6), ends: { 'whole month': '2026-05-29', 'inside a month': '2026-08-12' }, begins: { 'whole year': '2025-01-01' } },
  'one row a week': { all: days(U(2024, 0, 1), U(2028, 0, 1), t => W(t) === 1), ends: { 'whole month': '2026-08-31', 'inside a month': '2026-08-10' }, begins: { 'whole year': '2025-01-06' } },
  'one row a month': { all: months(2024, 2028), ends: { 'whole year': '2026-12-01', 'whole month': '2026-08-01' }, begins: { 'whole year': '2025-01-01', 'whole month': '2025-03-01' } },
  'one row on the last of a month': { all: months(2024, 2028, 0), ends: { 'whole month': '2026-08-31' }, begins: { 'whole year': '2025-01-31' } },
  'one row a quarter': { all: months(2024, 2028, 1, 3), ends: { 'whole year': '2026-10-01', 'whole quarter': '2026-04-01' }, begins: { 'whole year': '2025-01-01' } },
  'one row a year': { all: [2021, 2022, 2023, 2024, 2025, 2026].map(y => U(y, 0, 1)), ends: { 'whole year': '2026-01-01' }, begins: { 'whole year': '2023-01-01' } },
  'a season, daily': { all: days(U(2024, 0, 1), U(2028, 0, 1), season(501, 930)), ends: { 'inside a month': '2026-08-12', 'whole season': '2026-09-30' }, begins: { 'whole season': '2025-05-01' } },
  'a season that begins inside a month': { all: days(U(2024, 0, 1), U(2028, 0, 1), season(415, 1020)), ends: { 'inside a month': '2026-07-08' }, begins: { 'whole season': '2025-04-15' } },
  'a season over New Year': { all: days(U(2024, 0, 1), U(2028, 0, 1), season(1101, 228)), ends: { 'inside a month': '2026-12-10', 'whole month': '2026-11-30' }, begins: { 'whole year': '2025-01-01' } },
  'a season, one row a month': { all: months(2024, 2028).filter(season(501, 930)), ends: { 'whole month': '2026-08-01', 'whole season': '2026-09-01' }, begins: { 'whole season': '2025-05-01' } },
  'daily with a hole': { all: days(U(2024, 0, 1), U(2028, 0, 1), hole('2026-03-20', '2026-05-31')), gap: ['2026-03-20', '2026-05-31', 'from Mar 20 to May 31, 2026'], ends: { 'whole year': '2026-12-31', 'inside a month': '2026-08-12' }, begins: { 'whole year': '2025-01-01' } },
  'working days with a hole': { all: days(U(2024, 0, 1), U(2028, 0, 1), t => W(t) % 6 && hole('2026-06-01', '2026-07-31')(t)), gap: ['2026-06-01', '2026-07-31', 'from Jun 1 to Jul 31, 2026'], ends: { 'whole year': '2026-12-31' }, begins: { 'whole year': '2025-01-01' } },
  'one row a month with a hole': { all: months(2024, 2028).filter(hole('2026-04-01', '2026-05-31')), gap: ['2026-04-01', '2026-05-31', 'from Apr to May 2026'], ends: { 'whole year': '2026-12-01' }, begins: { 'whole year': '2025-01-01' } },
}
const HOURS = { 'hourly': { all: days(U(2026, 2, 1), U(2026, 2, 28)).flatMap(t => Array.from({ length: 24 }, (_, h) => t + h * HOUR)), ends: { 'whole day': '2026-03-20T23', 'inside a day': '2026-03-20T14' }, begins: { 'whole day': '2026-03-02T00', 'inside a day': '2026-03-02T09' } } }
// `--random=40 --seed=7` takes that many tables drawn by chance instead: any pace, beginning and end, with a season, a hole or neither.
const many = +(flag('--random=')?.slice(9) ?? 0); let state_ = +(flag('--seed=')?.slice(7) ?? 1)
const chance = () => { state_ = state_ + 0x6D2B79F5 | 0; let t = Math.imul(state_ ^ state_ >>> 15, 1 | state_); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }, among = l => l[Math.floor(chance() * l.length)], between = (l, a, z) => among(l.filter(t => day(t) >= a && day(t) <= z))
if (many) { for (const k in SOURCES) delete SOURCES[k]; for (const k in HOURS) delete HOURS[k]
  const full = days(U(2024, 0, 1), U(2028, 0, 1)), PACE = { 'daily': full, 'working days': full.filter(t => W(t) % 6), 'one row a week': full.filter(t => W(t) === 1), 'one row a month': months(2024, 2028), 'one row on the last of a month': months(2024, 2028, 0) }
  for (let i = 1; i <= many; i++) { const way = among(['plain', 'season', 'hole']), pace = way === 'plain' ? among(Object.keys(PACE)) : way === 'season' ? among(['daily', 'working days', 'one row a month']) : among(['daily', 'working days']), all = PACE[pace], text = t => `${MON[M(t)]} ${D(t)}`
    if (way === 'season') { const a = Math.floor(chance() * 12), long = 3 + Math.floor(chance() * 6), ok = t => (M(t) - a + 12) % 12 < long, l = all.filter(ok), year = among([2024, 2025]), first = l.find(t => Y(t) >= year && M(t) === a), last = between(l, '2026-01-10', '2026-12-31')
      if (first === undefined || (last - first) / DAY < 380) { i -= 1; continue }
      SOURCES[`a season of ${long} months from ${MON[a]}, ${pace}, ${i}`] = { all: l, years: true, ends: { [day(last)]: day(last) }, begins: { [day(first)]: day(first) } }; continue }
    const from = chance() < 0.4 ? all.find(t => day(t) >= '2025-01-01') : between(all, '2025-01-01', '2025-10-31'), to = chance() < 0.2 ? all.filter(t => day(t) < '2027-01-01').at(-1) : between(all, '2026-02-10', '2026-12-31'); let gap, l = all
    if (way === 'hole') { const mon = between(full.filter(t => W(t) === 1), day(from + 30 * DAY), day(to - 90 * DAY)); if (mon === undefined) { i -= 1; continue } const end = mon + (39 + 7 * Math.floor(chance() * 5)) * DAY; gap = [day(mon), day(end), `from ${text(mon)}${Y(mon) === Y(end) ? '' : `, ${Y(mon)}`} to ${text(end)}, ${Y(end)}`]; l = all.filter(hole(gap[0], gap[1])) }
    SOURCES[`${pace}${gap ? ' with a hole' : ''}, ${i}`] = { all: l, gap, years: !!gap, ends: { [day(to)]: day(to) }, begins: { [day(from)]: day(from) } } } }

/** What is compared: `step` names the period of a date, `code` a test for it, `name` what the reply calls it. */
const STEPS = {
  'years': { by: 'year(date)', of: Y, name: x => `${x}` },
  'quarters of a year': { by: 'quarter(date)', of: t => Math.floor(M(t) / 3), name: x => `Q${x + 1}`, only: 2026 },
  'months of a year': { by: 'month(date)', of: M, name: x => MON[x], only: 2026 },
  'days': { by: 'day(date)', of: D, name: x => `${x}`, hours: true },
}
/** Where it stands. `item` is the period that each mark is of, beside its shop. */
const month = { by: 'month(date)', of: M, name: x => MON[x] }, quarter = { by: 'quarter(date)', of: t => Math.floor(M(t) / 3), name: x => `Q${x + 1}` }, hour = { by: 'hour(date)', of: t => new Date(t).getUTCHours(), name: x => `${x}` }
const PLACES = {
  'a bar for each shop': { spec: f => `bar y=shop x=${f}`, shop: true, read: c => c.tips },
  'a bar for each month': { spec: f => `bar x=month(date) y=${f}`, item: month, read: c => c.tips },
  'a line along months': { spec: f => `line x=month(date) y=${f}`, item: month, read: c => c.tips },
  'a bar for each quarter': { spec: f => `bar x=quarter(date) y=${f}`, item: quarter, read: c => c.tips },
  'a bar for each hour': { spec: f => `bar x=hour(date) y=${f}`, item: hour, read: c => c.tips },
  'a picture for each month': { spec: f => `bar y=shop x=${f} each=month(date)`, item: month, shop: true, read: c => c.tips },
  'cells': { spec: f => `cell x=shop y=month(date) color=${f}`, item: month, shop: true, read: c => c.tips },
  'a column beside shops': { spec: f => `bar y=shop x=sum(n)\ncolumn "{${f}}" "Now"`, shop: true, read: c => c.column },
  'a column beside months': { spec: f => `bar y=month(date) x=sum(n)\ncolumn "{${f}}" "Now"`, item: month, read: c => c.column },
  'a stat': { spec: f => `stat "{${f}}" "Now"\nbar y=shop x=sum(n)`, read: c => ({ '': c.stat }) },
  'a title': { spec: f => `"It is {${f}} there"\nbar y=shop x=sum(n)`, read: c => ({ '': c.title }) },
  'a table of months made before': { spec: f => `set t = data m=month(date) y=year(date) total=sum(n)\nbar x=m y=${f.replace('sum(n)', 'sum(total)').replaceAll('year(date)', 'y')}`, item: month, read: c => c.tips, years: true },
}
const FORMS = { 'change()': (s, a, b, own) => `change(sum(n${own ? ` where ${own}` : ''}),${s.by})`, 'written out': (s, a, b) => `sum(n where ${s.by}=${b})/sum(n where ${s.by}=${a})-1` }

/** The shops whose rows end before a period that is compared, and the hole that lies in one of the two. */
const beyond = (s, q, p, rows, there, items, a, b, at, blank) => ({ kin: p.shop && SHOPS.some(z => rows.some(r => r.shop === z) && items.some(i => [a, b].some(x => { const l = there.filter(t => q.of(t) === x && (i === null || p.item.of(t) === i)), own = rows.filter(r => r.shop === z); return l.length && l[0] > own.at(-1).t }))) ? ['East', `to ${MON[M(rows.filter(r => r.shop === 'East').at(-1).t)]}`] : null,
  gap: s.gap && days(at(s.gap[0]), at(s.gap[1]) + 1).some(t => (q.of(t) === a || q.of(t) === b) && (!q.only || Y(t) === q.only) && s.all.length && (items[0] === null || items.includes(p.item.of(t)) && !blank.includes(p.item.name(p.item.of(t))))) ? s.gap[2] : null })
const cells = []
for (const [kind, s] of Object.entries({ ...SOURCES, ...HOURS })) for (const [bw, from] of Object.entries(s.begins)) for (const [ew, to] of Object.entries(s.ends)) for (const [step, q] of Object.entries(STEPS)) {
  if (!!q.hours !== kind in HOURS || s.years && step !== 'years') continue
  const at = x => Date.parse(x.length > 10 ? x + ':00:00Z' : x), here = t => t >= at(from) && t <= at(to) && (!q.only || Y(t) === q.only), every = (q.only && /^a season(?! over)/.test(kind) ? kind.includes('a month') && !kind.includes('inside') ? months(2024, 2028) : days(U(2024, 0, 1), U(2028, 0, 1)) : s.all).filter(t => !q.only || Y(t) === q.only), there = s.all.filter(t => here(t) && (!q.only || Y(t) === q.only)), names = [...new Set(there.map(q.of))].sort((a, b) => a - b); if (names.length < 2) continue
  if (s.gap && q.of !== Y && (q.only ? days(at(s.gap[0]), at(s.gap[1]) + 1) : []).some(t => q.of(t) === names[0] || q.of(t) === names.at(-1)) && kind.startsWith('one row')) continue
  const alone = q.only && kind === 'a season over New Year' ? ['2026-03-01', '2026-10-31', 'from Mar 1 to Oct 31, 2026'] : null
  const [a, b] = [names[0], names.at(-1)], rows = there.flatMap((t, i) => SHOPS.filter(z => !left(z, t)).map((shop, k) => ({ t, shop, n: 40 + 20 * k + (t / DAY | 0) * 7 % 11 + (q.of(t) === b ? 9 : 0) })))
  const file = join(dir, `${kind}-${bw}-${ew}-${step}.csv`.replace(/[ ,]+/g, '_')); writeFileSync(file, 'date,shop,n\n' + rows.map(r => `${q.hours ? iso(r.t).slice(0, 16).replace('T', ' ') : day(r.t)},${r.shop},${r.n}`).join('\n') + '\n')
  for (const [place, p] of Object.entries(PLACES)) for (const [form, f] of Object.entries(FORMS)) {
    if (p.item && (p.item === hour) !== !!q.hours || p.item && step !== 'years' && step !== 'days' || p.years && form !== 'change()' || p.item && kind === 'one row a year') continue
    // One figure for each mark: of the days its period asks for, how many the file has.
    const items = p.item ? [...new Set(there.map(p.item.of))].sort((x, y) => x - y) : [null], want = {}, part = {}, blank = []; let edge = false
    for (const i of items) {
      const in_ = (x, l) => l.filter(t => q.of(t) === x && (i === null || p.item.of(t) === i)), [ideal, have] = [every, there].map(l => [in_(a, l), in_(b, l)]), shut = x => s.gap && !days(at(s.gap[0]), at(s.gap[1]) + 1).every(t => q.of(t) !== x || i !== null && p.item.of(t) !== i || q.only && Y(t) !== q.only), state = ideal.map((l, k) => !have[k].length ? !l.length && shut([a, b][k]) ? 'whole' : 'none' : l.length - have[k].length > (l.length > 200 || kind.includes('working days') && l.length > 60 ? 3 : kind.includes('working days') && l.length > 15 ? 2 : 0) ? 'part' : 'whole'), nm = i === null ? '' : p.item.name(i)
      // A month without its last working day or two may be called whole or not.
      if (ideal.some((l, k) => have[k].length < l.length)) edge = true
      const sum = (x, z) => rows.filter(r => q.of(r.t) === x && (i === null || p.item.of(r.t) === i) && (!z || r.shop === z)).reduce((u, r) => u + r.n, 0)
      if (state.includes('none')) blank.push(nm); if (state.includes('part') && !state.includes('none')) part[nm] = state
      for (const z of p.shop ? SHOPS : ['']) { const w = [z, nm].filter(Boolean).join('/'), base = sum(a, z); want[w] = state.includes('none') || !base ? null : (sum(b, z) / base - 1) * 100 } }
    cells.push({ kind, begins: bw, ends: ew, step, place, form, file, spec: p.spec(f(q, q.of === Y ? a : q.of === D ? a : `"${q.name(a)}"`, q.of === Y || q.of === D ? b : `"${q.name(b)}"`)), want, part, blank, ...beyond(alone ? { ...s, gap: alone } : s, q, p, rows, there, items, a, b, at, blank), read: p.read, item: !!p.item, anyGap: s.gap, edge, q, p, a, b, rows, make: FORMS[form] }) } }
// Rows of two kinds in one table: what was planned goes on where what was done stops, or begins before it.
const KINDS = { 'daily': { at: days(U(2025, 0, 1), U(2027, 0, 1)), cuts: [['2025-01-01', '2026-08-12'], ['2025-01-01', '2026-09-30'], ['2025-04-01', '2026-12-31'], ['2025-02-10', '2026-10-05'], ['2025-01-01', '2026-12-31']] }, 'working days': { at: days(U(2025, 0, 1), U(2027, 0, 1), t => W(t) % 6), cuts: [['2025-01-01', '2026-08-12'], ['2025-01-01', '2025-12-31']] }, 'one row a month': { at: months(2025, 2027), cuts: [['2025-01-01', '2026-08-01'], ['2025-01-01', '2026-11-01'], ['2025-03-01', '2026-12-01'], ['2025-01-01', '2026-12-01']] } }
if (many) for (const [n, k] of Object.entries(KINDS)) k.cuts = Array.from({ length: Math.ceil(many / 8) }, () => [chance() < 0.5 ? day(k.at[0]) : day(between(k.at, '2025-01-01', '2025-10-31')), day(between(k.at, '2026-01-10', '2026-12-31'))])
const OWN = { 'change()': w => `change(sum(n${w ? ` where ${w}` : ''}),year(date))`, 'written out': w => `sum(n where year(date)=2026${w ? ` and ${w}` : ''})/sum(n where year(date)=2025${w ? ` and ${w}` : ''})-1` }, K = 'kind=done'
const TWO = {
  'a title under a where': { spec: f => `"It is {${f('')}} there"\nbar y=shop x=sum(n) where ${K}`, read: c => ({ '': c.title }) },
  'a stat with its own test': { spec: f => `stat "{${f(K)}}" "Now"\nbar y=shop x=sum(n)`, read: c => ({ '': c.stat }) },
  'a bar for each shop under a where': { spec: f => `bar y=shop x=${f('')} where ${K}`, by: 'shop', read: c => c.tips },
  'a column with its own test': { spec: f => `bar y=shop x=sum(n)\ncolumn "{${f(K)}}" "Now"`, by: 'shop', read: c => c.column },
  'a bar for each kind': { spec: f => `bar y=kind x=${f('')}`, by: 'kind', read: c => c.tips },
  'months under a where': { spec: f => `bar x=month(date) y=${f('')} where ${K}`, item: month, read: c => c.tips },
  'months with its own test': { spec: f => `line x=month(date) y=${f(K)}`, item: month, read: c => c.every },
  'months in small pictures': { spec: f => `bar x=month(date) y=${f('')} each=shop where ${K}`, item: month, by: 'shop', read: c => c.tips },
  'cells of months and kinds': { spec: f => `cell x=month(date) y=kind color=${f('')}`, item: month, by: 'kind', read: c => c.tips },
  'months, a colour for each kind': { spec: f => `line x=month(date) y=${f('')} color=kind`, item: month, by: 'kind', read: c => c.every },
}
for (const [kind, k] of Object.entries(KINDS)) for (const [from, to] of k.cuts) {
  const rows = k.at.flatMap((t, i) => [['North', 50], ['South', 30]].flatMap(([shop, n], j) => [['done', 3], ['planned', 0]].filter(([z]) => z === 'planned' || day(t) >= from && day(t) <= to).map(([z, m]) => ({ t, shop, kind: z, n: n + m + (i * 7 + j) % 11 + (Y(t) === 2026 ? 6 : 0) })))), file = join(dir, `kinds-${kind}-${from}-${to}.csv`.replace(/[ ,]+/g, '_')); writeFileSync(file, 'date,shop,kind,n\n' + rows.map(r => `${day(r.t)},${r.shop},${r.kind},${r.n}`).join('\n') + '\n')
  const done = rows.filter(r => r.kind === 'done'), whole = from === day(k.at[0]) && to === day(k.at.at(-1)) || k.at.every(t => day(t) >= from && day(t) <= to), md = t => iso(t).slice(5, 10), lo = from > '2025-01-01' ? from.slice(5) : '00', hi = to < '2026' ? '' : to.slice(5), last = done.at(-1).t, word = t => kind === 'one row a month' ? `${MON[M(t)]} ${Y(t)}` : `${MON[M(t)]} ${D(t)}, ${Y(t)}`
  for (const [place, p] of Object.entries(TWO)) for (const [form, f] of Object.entries(OWN)) {
    const want = {}, per = (l, x) => l.filter(r => Y(r.t) === x).reduce((u, r) => u + r.n, 0), pick = (l, own) => own ? l.filter(r => md(r.t) >= lo && md(r.t) <= hi) : l, like = {}
    for (const i of p.item ? MON.map((_, m) => m) : [null]) for (const z of p.by ? p.by === 'shop' ? ['North', 'South'] : ['done', 'planned'] : ['']) { const l = rows.filter(r => (i === null || M(r.t) === i) && (!z || r[p.by] === z) && (p.by === 'kind' || r.kind === 'done')), nm = [z, i === null ? '' : MON[i]].filter(Boolean).join('/'), w = l => per(l, 2025) ? (per(l, 2026) / per(l, 2025) - 1) * 100 : null; want[nm] = w(l); like[nm] = w(pick(l, 1)) }
    cells.push({ kind: `${kind}, two kinds`, begins: from, ends: to, step: 'years', place, form, file, spec: p.spec(f), want, like: p.item || !hi ? null : like, part: {}, blank: Object.keys(want).filter(n => want[n] === null), one: !hi && p.by !== 'kind' && form === 'change()', kin: whole ? null : ['done', day(last) < day(k.at.at(-1)) ? `to ${word(last)}` : `from ${word(done[0].t)}`], read: p.read, item: !!p.item, two: true, p: { spec: g => p.spec(() => g) } }) } }
const only = flag('--only=')?.slice(7), todo_ = only ? cells.filter(c => `${c.kind}, ${c.begins} to ${c.ends}, ${c.step}, ${c.place}, ${c.form}`.includes(only)) : cells

function marks(scene, check) {
  const tips = {}, pct = t => /^[-−+]?[\d,.]+%$/.test(t ?? '') ? +t.replace('−', '-').replace(/[,%+]/g, '') : undefined
  for (const t of scene.tips ?? []) { const l = t.slice(1).filter(Array.isArray), v = l.map(q => pct(q[1])).find(q => q !== undefined), names = [...l.filter(q => /^(Shop|Kind)$/.test(q[0]) && q[1] !== t[0]).map(q => q[1]), t[0], ...l.filter(q => /^(Month|Quarter|Hour|M)$/.test(q[0])).map(q => q[1])]; if (names[0] && !/^Change/.test(names[0]) && v !== undefined && !l.some(q => /^(Jan|Dec)$/.test(q[0]))) tips[names.map(n => String(n).replace(/^Hour /i, '')).join('/')] ??= v }
  const col = check.match(/^Column Now(?: \(.*?\))?: (.*)$/m)?.[1], column = col && Object.fromEntries(col.replace(/\.$/, '').split('; ').map(q => { const k = q.match(/^(.*?) ([-+]?[\d,.]+%|–)(?:,? .*)?$/); return k ? [k[1], pct(k[2])] : [q, undefined] }))
  // A line that goes straight on has no tips of its own; the reply has each of its values.
  const every = Object.fromEntries((check.match(/^Every value \(.*?\): (.*)$/m)?.[1] ?? '').split('; ').flatMap(l => { const [, of, all] = l.match(/^(?:(\w+): )?(.*)$/) ?? []; return [...(all ?? '').matchAll(/([A-Z][a-z]{2}) (-?[\d,.]+%)/g)].map(m => [of ? `${of}/${m[1]}` : m[1], pct(m[2])]) }))
  return { tips, every, column, check, stat: pct(check.match(/^Figures: .*?Now ([-+]?[\d,.]+%)/m)?.[1]), title: pct(check.match(/It is ([-+]?[\d,.]+%) there/)?.[1]), texts: (scene.items ?? []).filter(i => i.k === 'text').map(i => i.t) } }
async function ask(exe, l) { const out = [], todo = l.map((c, i) => [c, i]); let made = 0
  await Promise.all(Array.from({ length: 5 }, async () => { const home = join(dir, `h${made += 1}-${Math.random()}`); mkdirSync(home, { recursive: true })
    const p = Bun.spawn([exe, 'mcp'], { cwd: home, env: { ...process.env, ETCH_NO_UPDATE: '1', ETCH_BROWSER: 'off', LOCALAPPDATA: home }, stdin: 'pipe', stdout: 'pipe', stderr: 'ignore' }), from = p.stdout.getReader(), text = new TextDecoder(); let held = '', id = 0
    const call = async (method, params) => { p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) + '\n'); p.stdin.flush(); for (;;) { const k = held.indexOf('\n'); if (k >= 0) { const l = held.slice(0, k); held = held.slice(k + 1); const m = JSON.parse(l); if (m.id === id) return m.result; continue } const c = await from.read(); if (c.done) return { content: [] }; held += text.decode(c.value, { stream: true }) } }
    await call('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'reach', version: '1' } })
    while (todo.length) { const [c, i] = todo.shift(), s = (await call('tools/call', { name: 'redraw', arguments: { data: c.file, spec: c.spec } })).structuredContent; out[i] = marks(s?.wide?.[0]?.scene ?? {}, s?.check ?? 'WRONG no answer') }
    p.stdin.end(); await p.exited }))
  return out }
const near = (x, y) => Math.abs(x - y) <= Math.max(0.06, Math.abs(y) * 0.006), HALF = /only (?:to|from|partly)|\((?:to|from) [A-Z\d]/

/** "East runs only to Dec 31, 2025", which tells of some rows and not of the data. */
const KIN = /(?:`[^`]*`|[\w, ]+?) runs? only (?:(?:from|to) [A-Z][a-z]{2}(?: \d+)?,? \d{4}(?:, \d+:00)?(?: |))+/g
/** What is wrong with one answer: a figure, a blank, or a note that is missing or too much. */
function faults(c, r) {
  const out = [], got = c.read(r) ?? {}, all = Object.values(c.want), none = all.every(v => v === null)
  if (r.check.startsWith('WRONG')) return none || c.one && /there is only one here/.test(r.check) ? [] : [`refused: ${r.check.split('\n')[1]}`]
  if (none && /^a column/.test(c.place) && /stay blank, since/.test(r.check)) return []
  if (none) return ['nothing can be compared, and it says OK']
  for (const [k, v] of Object.entries(c.want)) { const g = got[k]; if (v === null) { if (g !== undefined) out.push(`${k || 'it'} is ${g}% and should be blank`) } else if (g === undefined) out.push(`${k || 'it'} is missing, ${v.toFixed(1)}%`); else if (!near(g, v)) out.push(`${k || 'it'} is ${g}% and should be ${v.toFixed(1)}%`) }
  const kins = r.check.match(KIN) ?? []
  if (c.kin && !/^Look: .*no row of/m.test(r.check) && !kins.some(t => t.includes(c.kin[0]) && t.includes(c.kin[1]))) out.push(`${c.kin[0]} stops before the table does (${c.kin[1]}), and nothing says so`)
  if (!c.kin && kins.length) out.push(`says that some rows stop, and none do: ${kins[0]}`)
  if (c.gap && !r.check.includes(`no rows ${c.gap}`)) out.push(`there is a hole ${c.gap}, and nothing says so`)
  if (!c.gap && !c.anyGap && /the data has no rows/.test(r.check)) out.push('says there is a hole, and there is none')
  // Beside each month a hole is named only where it lies.
  if (c.anyGap && c.place === 'a column beside months') { const in_ = new Set(days(Date.parse(c.anyGap[0]), Date.parse(c.anyGap[1]) + 1).map(t => MON[M(t)])); for (const [, m] of (r.check.match(/^Column Now.*$/m)?.[0] ?? '').matchAll(/(?:: |; )([A-Z][a-z]{2}) [^;]*?\(no rows/g)) if (!in_.has(m)) out.push(`${m} names a hole that lies elsewhere`) }
  // A figure that stays blank in such a column needs no note.
  const halves = Object.keys(c.part).filter(h => c.place !== 'a column beside months' || c.want[h] !== null), said = r.check.replace(KIN, '').replace(/^.*(?:no rows, since|only to Dec 31, 2025\)).*$/gm, '').split('\n').filter(l => HALF.test(l) && !/ of \d+ years\)/.test(l)).join('\n')
  if (halves.length && !said) out.push(`${halves.join(', ') || 'a period'} is there only in part, and nothing says so`)
  if (halves.length && c.item) for (const h of halves) if (!said.includes(h)) out.push(`${h} is there only in part and isn't named`)
  if (!halves.length && said && !c.edge) out.push(`says something is there in part, and nothing is: ${said.slice(0, 160)}`)
  if (c.two) { const l = out.filter(t => !/there in part, and nothing is/.test(t)); return l }
  if (c.blank.length && !/blank|isn't in the data|no data/.test(r.check)) out.push(`${c.blank.join(', ')} stay blank, and nothing says why`)
  return out }
/** The like-for-like spelling that the reply gives: drawn in its place it has to work, and to need no note. */
const advice = r => r.check.match(/`(\(*(?:change|sum)\([^`]*)` compares (?:the same|both per|like)/)?.[1]
for (const [n, exe] of exes.entries()) {
  const got = await ask(exe, todo_), bad = todo_.map((c, i) => faults(c, got[i])), tried = []
  todo_.forEach((c, i) => { const f = advice(got[i]); if (f) tried.push({ ...c, spec: c.p.spec(f), from: i, said: f }); else if (Object.keys(c.part).length && !c.item && !got[i].check.startsWith('WRONG') && !/leaves (?:it|them) out/.test(got[i].check)) bad[i].push('gives no spelling that compares like with like') })
  const again = await ask(exe, tried)
  tried.forEach((c, k) => { const r = again[k], seen = Object.values(c.read(r) ?? {}).filter(v => v !== undefined); if (c.like && !r.check.startsWith('WRONG') && !/both per/.test(got[c.from].check)) for (const [n, x] of Object.entries(c.like)) { const g = (c.read(r) ?? {})[n]; if (x !== null && !near(g, x)) bad[c.from].push(`its spelling gives ${g}% and like for like it is ${x.toFixed(1)}%: ${c.said}`) }
    if (r.check.startsWith('WRONG')) bad[c.from].push(`its spelling is refused: ${c.said}: ${r.check.split('\n')[1]}`); else if (!seen.length) bad[c.from].push(`its spelling shows nothing: ${c.said}`); else if (HALF.test(r.check.replace(KIN, ''))) bad[c.from].push(`its spelling is no better: ${c.said}`) })
  const wrong = bad.filter(b => b.length).length; console.log(`${exe.replace(/^.*[\\/]/, '')}: ${todo_.length} cells, ${wrong} at fault, ${tried.length} spellings tried`)
  if (n === 0 && !flag('--md')) { const seen = {}; todo_.forEach((c, i) => { if (bad[i].length) { const k = flag('--show') ? i : bad[i][0].replace(/-?[\d.]+%/g, '#').replace(/^\S+ is/, '. is'); (seen[k] ??= []).push(i) } }); for (const [, l] of Object.entries(seen).sort((x, y) => y[1].length - x[1].length).slice(0, +(flag('--most=')?.slice(7) ?? 14))) { const c = todo_[l[0]]; console.log(`${l.length}x ${c.kind}, ${c.begins} to ${c.ends}, ${c.step}, ${c.place}, ${c.form}\n   ${c.spec.replaceAll('\n', ' ;; ')}\n   ${bad[l[0]].slice(0, 3).join(' | ')}`) } }
  if (n === 0 && flag('--md')) { const rows = {}; todo_.forEach((c, i) => { const r = rows[`${c.kind} | ${c.begins} to ${c.ends} | ${c.step}`] ??= {}; (r[c.place] ??= []).push(bad[i].length ? 'wrong' : Object.values(c.want).every(v => v === null) ? 'refused' : [Object.keys(c.part).length ? `part: ${Object.keys(c.part).join(' ') || 'noted'}` : 'whole', c.blank.length ? `blank: ${c.blank.join(' ')}` : ''].filter(Boolean).join('; ')) }); const P = Object.keys(PLACES); console.log(`| rows | begins to ends | compares | ${P.join(' | ')} |\n|${'---|'.repeat(P.length + 3)}`); for (const [k, r] of Object.entries(rows)) console.log(`| ${k} | ${P.map(p => [...new Set(r[p] ?? ['-'])].join(' / ')).join(' | ')} |`) }
  if (n === 0) process.exitCode = wrong ? 1 : 0 }
rmSync(dir, { recursive: true, force: true })
