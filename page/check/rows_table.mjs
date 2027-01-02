// Which rows a figure counts, for every place it can stand in, every `where` of the picture and every one of its own.
// `n` of each row is another power of two, so a sum says exactly which rows went into it. What is expected is worked out here from the rows alone.
// `bun page/check/rows_table.mjs EXE [EXE2 ...]` checks the first program and shows what the others say; `--md` writes the table, `--blood` the cells for the tests.
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const exes = process.argv.slice(2).filter(a => !a.startsWith('--')), dir = join(tmpdir(), 'etch-rows-' + process.pid); mkdirSync(dir, { recursive: true })

const ROWS = [['2025-07-03', 'Hill', 'S1'], ['2025-08-03', 'Vale', 'S2'], ['2026-06-03', 'Hill', 'S1'], ['2026-07-03', 'Hill', 'S1'], ['2026-07-20', 'Vale', 'S2'], ['2026-08-03', 'Vale', 'S2'], ['2026-08-05', 'Dale', 'S3'], ['2026-09-01', 'Hill', 'S2'], ['2025-07-09', 'Dale', 'S3'], ['2024-05-05', 'Vale', 'S4']]
  .map(([date, town, sev], i) => ({ date, town, sev, n: 2 ** i }))
// The second table has every town several times, so no row of the first has one row there.
const VISITS = [['Hill', 'day'], ['Hill', 'night'], ['Vale', 'day'], ['Dale', 'night'], ['Dale', 'day']].map(([town, shift], i) => ({ town, shift, m: 3 ** i }))
const file = join(dir, 'sales.csv'), pair = join(dir, 'pair.json'); writeFileSync(file, 'date,town,sev,n\n' + ROWS.map(r => Object.values(r).join()).join('\n') + '\n'); writeFileSync(pair, JSON.stringify({ sales: ROWS, visits: VISITS }))

/** Both ways to write a figure with a test: `sum(n where sev=S1)`, and with `--after` `sum(n) where sev=S1`, which older programs know. */
const after = process.argv.includes('--after'), braced = t => !t ? 'sum(n)' : after ? `sum(n) where ${t}` : `sum(n where ${t})`
const TOWNS = ['Hill', 'Vale', 'Dale'], sum = l => l.reduce((a, r) => a + (r.n ?? r.m), 0)
const PICTURE = { 'none': ['', () => true], 'date>=2026-07-01': ['date>=2026-07-01', r => r.date >= '2026-07-01'] }
/** Each test of a figure: how it is written, which rows pass, and what it is beside the picture's. */
const OWN = {
  'none': ['', null], 'same column, fits': ['month(date)=7', r => r.date.slice(5, 7) === '07'], 'same column, never fits': ['year(date)=2025', r => r.date.startsWith('2025')], 'other column': ['sev=S1', r => r.sev === 'S1'], 'other column, never together': ['sev=S4', r => r.sev === 'S4'],
  'two tests, never together': ['town=Hill and sev=S4', () => false], 'not in the data': ['sev=S9', () => false], 'all': ['all', () => true], 'all and a test': ['all and sev=S1', r => r.sev === 'S1'], 'a test and all': ['sev=S1 and all', r => r.sev === 'S1'], 'shown': ['shown', () => true], 'shown and a test': ['shown and sev=S1', r => r.sev === 'S1'] }
const CUT = { 'no top': '', 'top 1': ' top 1 town by sum(n)' }

const line = (s, re) => s.match(re)?.[1], num = t => t === undefined ? undefined : +t.replace(/,/g, '')
const figures = (s, name) => num(line(s, new RegExp(`^Figures: .*?${name} ([\\d,]+)`, 'm')))
const listed = (s, re) => { const t = line(s, re); return t && Object.fromEntries(TOWNS.map(q => [q, num(t.match(new RegExp(`${q} (-?[\\d,]*\\d)`))?.[1])])) }
/** W is the figure in braces or as an axis has it, T a `where` on the line. `per`: one figure for each town. */
const PLACES = {
  'stat, its own line': { spec: (b, t) => `stat "{sum(n)}" "Now"${t && ` where ${t}`}\n${b}`, alone: true, read: s => figures(s, 'Now') },
  'stat, in braces': { spec: (b, t) => `stat "{${braced(t)}}" "Now"\n${b}`, read: s => figures(s, 'Now') },
  'title': { spec: (b, t) => `"It is {${braced(t)}} there"\n${b}`, read: s => num(line(s, /It is ([\d,]+) there/)) },
  'note about Hill': { spec: (b, t) => `${b}\nnote "It is {${braced(t)}} there" where town=Hill`, one: 'Hill', read: s => num(line(s, /^Note, "It is ([\d,]+) there/m)) },
  'column, its own line': { spec: (b, t) => `${b}\ncolumn "{sum(n)}" "Now"${t && ` where ${t}`}`, per: true, alone: true, read: s => listed(s, /^Column Now(?: \([^)]*\))?: (.*)$/m) },
  'column, in braces': { spec: (b, t) => `${b}\ncolumn "{${braced(t)}}" "Now"`, per: true, read: s => listed(s, /^Column Now(?: \([^)]*\))?: (.*)$/m) },
  'axis': { axis: true, spec: (b, t) => b.replace('x=sum(n)', `x=sum(n${t && ` where ${t}`})`), per: true, read: (s, c) => c.tips },
  'label': { spec: (b, t) => b.replace('x=sum(n)', `x=sum(n) label=sum(n${t && ` where ${t}`})`), per: true, read: (s, c) => c.labels },
  'hover': { spec: (b, t) => b.replace('x=sum(n)', `x=sum(n) tip=sum(n${t && ` where ${t}`})`), per: true, read: (s, c) => c.tips },
}

/** The rule. The rows a figure goes over, or why there are none. */
function rule(place, pic, own, cut) {
  const has = PICTURE[pic][1], [text, ok] = OWN[own], p = PLACES[place], drawn = ROWS.filter(has), order = [...TOWNS].sort((a, b) => sum(drawn.filter(r => r.town === b)) - sum(drawn.filter(r => r.town === a))), left = cut === 'no top' ? TOWNS : order.slice(0, 1)
  const all = text.includes('all'), shown = text.includes('shown'), there = drawn.filter(r => left.includes(r.town)); let rows, why = ''
  if (p.one && !left.includes(p.one)) return { refused: true, left }
  if (!text) rows = drawn
  else if (own === 'not in the data') return { refused: true, left }
  else if (all) rows = ROWS.filter(ok)
  else if (shown) rows = there.filter(ok)
  else if (own === 'two tests, never together') { rows = []; why = 'no row of sales has' }
  else if (p.alone) rows = ROWS.filter(ok)
  else { rows = drawn.filter(ok); if (!rows.length && own === 'same column, never fits') { rows = ROWS.filter(ok); why = 'in place of the picture' } else if (!rows.length) why = 'no row of sales has' }
  if (shown && !rows.length) why = 'nothing that is shown has'
  if (all && rows.length > drawn.filter(r => ok(r) && (!p.one || r.town === p.one)).length && !p.alone) why = 'goes over every row'
  if (p.alone && text && !all && !shown && rows.length) { const two = drawn.filter(ok).length; if (two && two !== rows.length) why = 'goes by its own `where' }
  // A note is about one town; `all` and `shown` in braces are the same whatever the figure stands at.
  if (p.one && own === 'other column, never together') why = 'no row of sales has'
  const whole = (all || shown && !p.one) && !p.alone; if (p.one && !whole) rows = rows.filter(r => r.town === p.one)
  if (p.per) return { left, why, want: Object.fromEntries(left.map(q => [q, sum(whole ? rows : rows.filter(r => r.town === q))])), any: sum(rows) }
  return { left, why, want: sum(rows) } }

const cells = []; for (const place in PLACES) for (const pic in PICTURE) for (const own in OWN) for (const cut in CUT) {
  if (OWN[own][0] === '' && PLACES[place].axis) continue
  const bars = `bar y=town x=sum(n)${PICTURE[pic][0] && ` where ${PICTURE[pic][0]}`}${CUT[cut]}`; cells.push({ place, pic, own, cut, file, spec: PLACES[place].spec(bars, OWN[own][0]), ...rule(place, pic, own, cut) }) }
// Words with columns that only the second table has go over that one, each of its rows once, whatever the picture's `where` asks. Only where the page draws that table: else nobody can tell what is meant, and it is refused.
const TWO = [['stat, its own line', t => `stat "{sum(m)}" "Now"${t && ` where ${t}`}\nBARS`, s => figures(s, 'Now')], ['stat, in braces', t => `stat "{sum(m${t && ` where ${t}`})}" "Now"\nBARS`, s => figures(s, 'Now')], ['title', t => `"It is {sum(m${t && ` where ${t}`})} there"\nBARS`, s => num(line(s, /It is ([\d,]+) there/))]]
for (const [place, spec, read] of TWO) for (const pic in PICTURE) for (const [own, ok] of [['', () => true], ['shift=day', r => r.shift === 'day'], ['town=Hill', r => r.town === 'Hill'], ['shift=dusk', null], ['all', () => true]]) for (const cut in CUT) for (const also of [true, false])
  cells.push({ place: `${place}, second table${also ? '' : ' that the page doesn\'t draw'}`, pic, own: own || 'none', cut, file: pair, read, spec: spec(own).replace('BARS', `sales bar y=town x=sum(n)${PICTURE[pic][0] && ` where ${PICTURE[pic][0]}`}${CUT[cut]}${also ? '\npart "Visits"\nvisits bar y=town x=sum(m)' : ''}`), refused: !ok || !also, why: '', want: ok && sum(VISITS.filter(ok)) })
// Shares of the picture and shares of rows that it leaves out.
for (const [own, want] of [['sev=S1', 8 / 248], ['month(date)=7', 24 / 248], ['year(date)=2025', null], ['sev=S4', 0]]) for (const [as, spec, read] of [['title', w => `"It is {${w}} there"\nBARS`, s => +line(s, /It is ([\d.]+)%? there/)], ['stat', w => `stat "{${w}}" "Now"\nBARS`, s => +line(s, /^Figures: .*?Now ([\d.]+)/m)]])
  cells.push({ place: `share, ${as}`, pic: 'date>=2026-07-01', own, cut: 'no top', file, read, spec: spec(`round(1000*sum(n where ${own})/sum(n))`).replace('BARS', 'bar y=town x=sum(n) where date>=2026-07-01'), refused: want === null, why: want === 0 ? 'no row of sales has' : '', want: want === null ? undefined : Math.round(1000 * want) })

// `change(sum(n),year(date))`: the last over the first year, or month, among the rows that the figure's own test keeps. All names compare the same two, and with one step left it is refused.
const STEP = { 'year(date)': r => +r.date.slice(0, 4), 'month(date)': r => +r.date.slice(5, 7) }, percent = s => s === undefined ? undefined : +s.replace(/[%,]/g, '')
const perName = t => t && Object.fromEntries(TOWNS.map(q => [q, percent(t.match(new RegExp(`${q} (-?[\\d,.]+%)`))?.[1])]))
const CHANGES = {
  'stat, its own line': [(f, t) => `stat "{${f('')}}" "Now"${t && ` where ${t}`}\nBARS`, s => percent(line(s, /^Figures: .*?Now (-?[\d,.]+%)/m)), { alone: true }],
  'stat, in braces': [(f, t) => `stat "{${f(t)}}" "Now"\nBARS`, s => percent(line(s, /^Figures: .*?Now (-?[\d,.]+%)/m)), {}],
  'title': [(f, t) => `"It is {${f(t)}} there"\nBARS`, s => percent(line(s, /It is (-?[\d,.]+%) there/)), {}],
  'title, test behind it': [(f, t) => `"It is {${f('')}${t && ` where ${t}`}} there"\nBARS`, s => percent(line(s, /It is (-?[\d,.]+%) there/)), {}],
  'note about Hill': [(f, t) => `BARS\nnote "It is {${f(t)}} there" where town=Hill`, s => percent(line(s, /^Note, "It is (-?[\d,.]+%) there/m)), { one: 'Hill' }],
  'column, its own line': [(f, t) => `BARS\ncolumn "{${f('')}}" "Now"${t && ` where ${t}`}`, s => perName(line(s, /^Column Now(?: \([^)]*\))?: (.*)$/m)), { per: true, alone: true }],
  'column, in braces': [(f, t) => `BARS\ncolumn "{${f(t)}}" "Now"`, s => perName(line(s, /^Column Now(?: \([^)]*\))?: (.*)$/m)), { per: true }],
  'axis': [(f, t) => 'BARS'.replace('BARS', `AXIS${f(t)}AXIS`), (s, c) => c.changes, { per: true }] }
for (const place in CHANGES) for (const by in STEP) for (const pic in PICTURE) for (const own in OWN) {
  const [spec, read, p] = CHANGES[place], f = t => `change(sum(n${t && ` where ${t}`}),${by})`, pw = PICTURE[pic][0], bars = `bar y=town x=sum(n)${pw && ` where ${pw}`}`
  const r = rule(p.per ? 'column, in braces' : 'title', pic, own, 'no top'), [text, ok] = OWN[own], drawn = ROWS.filter(PICTURE[pic][1])
  // The rows of the figure, as `rule` has them for a sum.
  let rows = r.refused ? [] : !text ? drawn : text.includes('all') || p.alone && !text.includes('shown') ? ROWS.filter(ok) : drawn.filter(ok); if (!r.refused && !rows.length && own === 'same column, never fits') rows = ROWS.filter(ok)
  const whole = !p.alone && (text.includes('all') || text.includes('shown') && !p.one); if (p.one && !whole) rows = rows.filter(q => q.town === p.one)
  const at = STEP[by], steps = rows.map(at), lo = Math.min(...steps), hi = Math.max(...steps), of = l => { const a = sum(l.filter(q => at(q) === hi)), b = sum(l.filter(q => at(q) === lo)); return b ? 100 * (a / b - 1) : null }
  const it = spec(f, text), one = !(lo < hi); cells.push({ place: `change along ${by}, ${place}`, pic, own, cut: 'no top', file, read, near: true, spec: it.startsWith('AXIS') ? `bar y=town x=${it.replaceAll('AXIS', '')}${pw && ` where ${pw}`}` : it.replace('BARS', bars), refused: one, why: '', quiet: true, want: one ? undefined : p.per ? Object.fromEntries(TOWNS.map(q => [q, of(whole ? rows : rows.filter(x => x.town === q))])) : of(rows) }) }

async function ask(exe) {
  const out = [], todo = cells.map((c, i) => [c, i]); let made = 0
  await Promise.all(Array.from({ length: 4 }, async () => {
    const home = join(dir, `home${made += 1}-${Math.random()}`); mkdirSync(home, { recursive: true })
    const p = Bun.spawn([exe, 'mcp'], { cwd: home, env: { ...process.env, ETCH_NO_UPDATE: '1', ETCH_BROWSER: 'off', LOCALAPPDATA: home }, stdin: 'pipe', stdout: 'pipe', stderr: 'ignore' }), from = p.stdout.getReader(), text = new TextDecoder(); let held = '', id = 0
    const call = async (method, params) => { p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) + '\n'); p.stdin.flush(); for (;;) { const k = held.indexOf('\n'); if (k >= 0) { const l = held.slice(0, k); held = held.slice(k + 1); const m = JSON.parse(l); if (m.id === id) return m.result; continue } const c = await from.read(); if (c.done) return { content: [] }; held += text.decode(c.value) } }
    await call('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'rows', version: '1' } })
    while (todo.length) { const [c, i] = todo.shift(), r = await call('tools/call', { name: 'redraw', arguments: { data: c.file, spec: c.spec } }), s = r.structuredContent; out[i] = { said: s ? s.check : 'WRONG\n' + r.content?.[0]?.text, ...marksOf(s?.wide?.[0]?.scene ?? {}) } }
    p.stdin.end(); await p.exited }))
  return out }
/** What stands beside each bar and in its hover, out of the scene that goes to the page. */
function marksOf(scene) {
  const labels = {}, tips = {}, changes = {}; for (const i of scene.items ?? []) if (i.k === 'text' && i.id) for (const q of TOWNS) if (i.id.endsWith('/' + q) && /^[\d,]+$/.test(i.t)) labels[q] = num(i.t)
  for (const t of scene.tips ?? []) { const l = t.slice(1).filter(q => Array.isArray(q) && q[0] !== 'Rows' && q[0] !== 'Town'), q = TOWNS.find(q => t[0] === q); if (q && l.length) { tips[q] = num(l.at(-1)[1]); if (/%$/.test(l.at(-1)[1])) changes[q] = percent(l.at(-1)[1]) } }
  return { labels, tips, changes } }

/** The same to the three figures that are shown. */
const close = (a, b) => b === null ? a === undefined || Number.isNaN(a) : a !== undefined && Math.abs(a - b) <= Math.max(0.051, Math.abs(b) * 0.006)
const agrees = (c, got) => c.near ? c.want && typeof c.want === 'object' ? got && Object.keys(c.want).every(q => close(got[q], c.want[q])) : close(got, c.want) : c.want && typeof c.want === 'object' ? got && Object.keys(c.want).every(q => got[q] === c.want[q] || c.want[q] === 0 && got[q] === undefined) : got === c.want
const shows = v => v === undefined ? '–' : typeof v === 'object' ? TOWNS.filter(q => v[q] !== undefined).map(q => `${q} ${v[q]}`).join(', ') || '–' : String(v)
const answers = await Promise.all(exes.map(ask)); let faults = 0
const got = (c, a) => /^WRONG/.test(a.said) ? 'refused' : (c.read ?? PLACES[c.place].read)(a.said, a)
cells.forEach((c, i) => {
  c.got = answers.map(l => got(c, l[i])); const a = answers[0][i], g = c.got[0], bad = []
  if (c.refused ? g !== 'refused' : g === 'refused' || !agrees(c, g)) bad.push(`is ${shows(g)} and comes to ${c.refused ? 'nothing, so it is refused' : shows(c.want)}`)
  if (g !== 'refused' && !c.quiet) { if (c.why && !a.said.includes(c.why)) bad.push(`doesn't say "${c.why}"`); for (const t of ["in place of the picture's", 'no row of sales has', 'nothing that is shown has', 'goes by its own `where']) if (a.said.includes(t) && !(c.why && t.includes(c.why.slice(0, 9)))) bad.push(`says "${t}" for nothing`) }
  if (bad.length) { faults += 1; console.log(`[${i}] ${c.place} | picture ${c.pic} | own ${c.own} | ${c.cut}\n   ${c.spec.replace(/\n/g, ' ;; ')}\n   ${bad.join('\n   ')}\n   ${a.said.split('\n').filter(l => /^WRONG|^line|^"|^Guessed|^Look/.test(l)).join(' | ').slice(0, 420)}`) } })
console.log(`${cells.length} cells, ${faults} at fault`)
if (process.argv.includes('--md')) { const out = [`| stands in | picture's \`where\` | its own | top | counts | says |${exes.slice(1).map(e => ` ${e.split(/[\\/]/).at(-1).replace(/^etch-local-|\.exe$/g, '')} |`).join('')}`, `|---|---|---|---|---|---|${'---|'.repeat(exes.length - 1)}`]; for (const c of cells) out.push(`| ${c.place} | ${c.pic} | ${OWN[c.own] && c.own !== 'none' ? `${c.own}: \`${OWN[c.own][0]}\`` : c.own} | ${c.cut} | ${c.refused ? 'refused' : shows(c.want)} | ${c.why} |${c.got.slice(1).map(g => ` ${g === 'refused' ? g : typeof g === 'string' ? g : shows(g)} |`).join('')}`); writeFileSync('out/two/rows.md', out.join('\n') + '\n') }
// The same cells for the tests of the engine: a line for each place, picture and top, and in it what each `where` comes to and what the reply says of it.
const SAYS = { 'in place of the picture': 'r', 'no row of sales has': 'z', 'nothing that is shown has': 's', 'goes over every row': 'e', 'goes by its own `where': 'a' }
const held = readFileSync(new URL('../../core/rows_tests.blood', import.meta.url), 'utf8'), lines = []
for (const place in PLACES) for (const pic in PICTURE) for (const cut in CUT) { const l = cells.filter(c => c.place === place && c.pic === pic && c.cut === cut); lines.push([place, PICTURE[pic][0] || '-', cut === 'no top' ? '-' : cut, ...Object.keys(OWN).map(o => { const c = l.find(c => c.own === o); return !c ? '.' : c.refused ? 'x' : (typeof c.want === 'object' ? Object.values(c.want).join('/') : c.want) + (SAYS[c.why] ?? '') })].join(' | ')) }
// The same for a change, to a tenth of a percent: `.` where a name has nothing to compare with.
const tenth = v => v === null ? '.' : String(Math.round(v * 10) / 10), heldEnds = readFileSync(new URL('../../core/ends_tests.blood', import.meta.url), 'utf8'), ends = []
for (const place in CHANGES) for (const by in STEP) for (const pic in PICTURE) ends.push([place, by, PICTURE[pic][0] || '-', ...Object.keys(OWN).map(o => { const c = cells.find(c => c.place === `change along ${by}, ${place}` && c.pic === pic && c.own === o); return c.refused ? 'x' : typeof c.want === 'object' && c.want ? Object.values(c.want).map(tenth).join('/') : tenth(c.want) })].join(' | '))
if (process.argv.includes('--ends')) console.log(ends.join('\n')); else for (const l of ends) if (!heldEnds.includes(l)) { faults += 1; console.log('core/ends_tests.blood has another line than\n   ' + l) }
if (process.argv.includes('--blood')) console.log(lines.join('\n')); else for (const l of lines) if (!held.includes(l)) { faults += 1; console.log('core/rows_tests.blood has another line than\n   ' + l) }
if (process.argv.includes('--json')) writeFileSync('out/two/rows.json', JSON.stringify(cells.map(({ place, pic, own, cut, spec, want, refused, why, got }) => ({ place, pic, own, cut, spec, want, refused, why, got })), null, 1))
rmSync(dir, { recursive: true, force: true })
