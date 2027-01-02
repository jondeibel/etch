// Reads what Etch writes about data and works every figure out again, from the rows alone. A sentence with a figure in it that no line here knows is a fault as well: what can't be checked shouldn't be written.
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DAY = 864e5
export const sum = l => l.reduce((a, b) => a + b, 0), mean = l => sum(l) / l.length
export const median = l => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
const day = t => { const d = new Date(t); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}` }, month = t => { const d = new Date(t); return `${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}` }
const M = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)', WHEN = `${M}(?: \\d{1,2},)? \\d{4}`, N = '[-+−]?\\$?\\d[\\d,]*(?:\\.\\d+)?(?:K|M|B|%| points)?'
const re = (s, f = '') => new RegExp('^' + s.replace(/NUM/g, `(${N})`).replace(/WHEN/g, `(${WHEN})`) + '$', f)
/** A figure as written: what it is worth, and by how much rounding may have moved it. */
export function fig(s) { const m = s.replace('−', '-').match(/^([-+]?)\$?([\d,]+)(\.\d+)?(K|M|B)?(%| points)?$/); if (!m) return null
  const u = { K: 1e3, M: 1e6, B: 1e9 }[m[4]] || 1, whole = m[2].replace(/,/g, ''), v = +(whole + (m[3] || '')) * u * (m[1] === '-' ? -1 : 1), places = m[3] ? m[3].length - 1 : 0
  // Four figures are kept of a long number, so 12,345 may be written 12,350 only when it is shortened or had places to lose.
  return { v, off: 0.5 * 10 ** -places * u, money: s.includes('$'), pct: !!m[5] } }
export const same = (s, x) => { const f = fig(s); return !!f && Math.abs(f.v - x) <= f.off * 1.0001 + Math.abs(x) * 1e-9 }
const low = s => s.toLowerCase().replace(/_/g, ' ')

/** What a chart shows: `pts` with their names, `lines` over time by group, `total` when its figures add up. */
export class Shown {
  constructor(pts, more = {}) { Object.assign(this, { pts, pct: false, adds: false, time: false, by: 'month', ...more }); this.vals = pts.map(p => p.v); this.max = Math.max(...this.vals); this.min = Math.min(...this.vals)
    this.lines = new Map(); if (this.time) for (const p of pts) { if (!this.lines.has(p.g)) this.lines.set(p.g, []); this.lines.get(p.g).push(p) } for (const l of this.lines.values()) l.sort((a, b) => a.t - b.t) }
  when(t) { return this.by === 'month' ? month(t) : day(t) }
  at(line, w) { return line.find(p => this.when(p.t) === w) }
  /** The marks that a name can stand for: all of its parts are theirs. Bars of several parts also go by the name of the whole bar. */
  named(s) { const parts = low(s).split(/, (?!\d{4})/), l = this.pts.filter(p => parts.every(q => p.names.some(n => low(n) === q))); const full = l.filter(p => p.names.length === parts.length); return full.length ? full : l }
  line(name) { for (const [g, l] of this.lines) if (low(g) === low(name)) return l; return null }
}

const steps_of = l => l.slice(1).map((p, i) => p.t - l[i].t), usual = l => median(steps_of(l))
/** One line's own account: "A in X to B in Y, up 5%; peak ..; jumps from ..". */
function course(S, l, text, bad) {
  const whole = text; let m
  if (!l?.length) return bad('speaks of a line that is not there', whole)
  // the facts write the start and the end without dates when they are those of the whole run
  if (m = text.match(re(`NUM(?: (?:in|on) WHEN)? to NUM(?: (?:in|on) WHEN)?(.*)`))) { const a = m[2] ? S.at(l, m[2]) : l[0], b = m[4] ? S.at(l, m[4]) : l.at(-1)
    if (!a || a !== l[0] || !same(m[1], a.v)) bad(`starts at ${l[0].v} on ${S.when(l[0].t)}`, whole); if (!b || b !== l.at(-1) || !same(m[3], b.v)) bad(`ends at ${l.at(-1).v} on ${S.when(l.at(-1).t)}`, whole)
    text = m[5].replace(/^, /, '').replace(/^ \(/, '('); const A = l[0].v, B = l.at(-1).v
    if (m = text.match(re(`(up|down) NUM(.*)`))) { const f = fig(m[2]), d = f.pct && !m[2].includes('points') && !(S.pct) ? (B - A) / Math.abs(A) * 100 : B - A; if ((B > A) !== (m[1] === 'up') || !same(m[2], Math.abs(d))) bad(`changes by ${d}`, whole); text = m[3] }
    else if (m = text.match(/^unchanged(.*)$/)) { if (Math.abs(A - B) > 1e-9) bad(`changes from ${A} to ${B}`, whole); text = m[1] }
    else if (m = text.match(re(`NUM times as much(.*)`))) { if (!same(m[1], B / A) || A <= 0) bad(`is ${B / A} times as much`, whole); text = m[2] } }
  const vs = l.map(p => p.v), hi = Math.max(...vs), lo = Math.min(...vs)
  if (m = text.match(re(`\\(average NUM(?:, NUM in all)?(?:, lowest NUM, highest NUM)?\\)(.*)`))) { if (!same(m[1], mean(vs))) bad(`averages ${mean(vs)}`, whole); if (m[2] && !same(m[2], sum(vs))) bad(`adds up to ${sum(vs)}`, whole); if (m[3] && (!same(m[3], lo) || !same(m[4], hi))) bad(`runs from ${lo} to ${hi}`, whole); text = m[5] }
  if (m = text.match(re(`\\(lowest NUM, highest NUM\\)(?:, NUM in all(?: \\(NUM\\))?)?(.*)`))) { if (!same(m[1], lo) || !same(m[2], hi)) bad(`runs from ${lo} to ${hi}`, whole); if (m[3] && !same(m[3], sum(vs))) bad(`adds up to ${sum(vs)}`, whole); if (m[4] && !same(m[4], sum(vs) / S.yard_sum(l) * 100)) bad(`is ${sum(vs) / S.yard_sum(l) * 100}% of the yardstick`, whole); text = m[5] }
  text = text.replace(/^[;,] /, '')
  if (/^never another/.test(text)) { if (hi !== lo) bad(`runs from ${lo} to ${hi}`, whole); text = text.replace(/^never another[;,]? ?/, '') }
  for (const [w, x] of [['peak', hi], ['low', lo], ['best', lo], ['worst', hi]]) if (m = text.match(re(`${w} NUM (?:in|on) WHEN(.*)`))) { if (!same(m[1], x) || !same(m[1], S.at(l, m[2])?.v)) bad(`${w} is ${x}`, whole); text = m[3].replace(/^[;,] /, '') }
  if (m = text.match(re(`largest step NUM (?:(?:in|on) WHEN|between WHEN and WHEN, with nothing read in between)(.*)`))) { const d = l.slice(1).map((p, i) => p.v - l[i].v), top = Math.max(...d.map(Math.abs)), i = l.findIndex(p => S.when(p.t) === (m[2] || m[4]))
    if (i < 1 || Math.abs(Math.abs(d[i - 1]) - top) > 1e-6 || !same(m[1], d[i - 1])) bad(`largest step is ${top}`, whole); else gap_told(S, l, i, m[3], whole, bad); text = m[5].replace(/^[;,] /, '') }
  if (/^(jumps|drops)/.test(text)) text = jumps(S, l, text, bad, whole)
  if (text.trim().replace(/\.$/, '')) bad('unread', text) }
function gap_told(S, l, i, from, whole, bad) { const wide = l[i].t - l[i - 1].t > usual(l) * 1.5; if (wide !== !!from) bad(wide ? 'leaves out that nothing was read before it' : 'tells of a gap that is not there', whole); if (from && S.when(l[i - 1].t) !== from) bad(`the reading before is of ${S.when(l[i - 1].t)}`, whole) }
/** Every jump told: the word fits the step, the averages are those of the stretches between, and "stays there" is meant. */
function jumps(S, l, text, bad, whole) {
  const each = re(`(jumps|drops) from NUM to NUM (?:(?:in|on) WHEN|between WHEN and WHEN, with nothing read in between)(.*)`), found = []; let m
  while (m = text.match(each)) { let tail = m[7], one = { up: m[1] === 'jumps', a: m[2], b: m[3], from: m[5], w: m[4] || m[6] }, q
    if (q = tail.match(re(`(?:,)? stays there until WHEN \\(NUM on average\\) and goes back to about NUM(.*)`))) Object.assign(one, { until: q[1], mid: q[2], back: q[3] }), tail = q[4]
    else if (q = tail.match(re(`(,? and stays there)?: NUM on average before, NUM (since|until the next change)(.*)`))) Object.assign(one, { stays: !!q[1], before: q[2], after: q[3], last: q[4] === 'since' }), tail = q[5]
    found.push(one); text = tail.replace(/^[;,.] ?/, '') }
  const at = found.map(f => l.findIndex(p => S.when(p.t) === f.w)), ends = []; found.forEach((f, k) => { ends.push(at[k]); if (f.until) ends.push(l.findIndex(p => S.when(p.t) === f.until) + 1) }); ends.sort((a, b) => a - b)
  found.forEach((f, k) => { const i = at[k]; if (i < 1) return bad('tells of a jump at a date that is not there', whole)
    const d = l[i].v - l[i - 1].v; if (!same(f.a, l[i - 1].v) || !same(f.b, l[i].v) || (d > 0) !== f.up || !d) bad(`goes from ${l[i - 1].v} to ${l[i].v}`, whole); gap_told(S, l, i, f.from, whole, bad)
    const from = ends.filter(e => e < i).at(-1) ?? 0, to = ends.find(e => e > i) ?? l.length, A = l.slice(from, i).map(p => p.v), B = l.slice(i, to).map(p => p.v), a = mean(A), b = mean(B), far = b - a
    if (far * d <= 0) bad(`the averages go the other way, ${a} to ${b}`, whole)
    if (f.before && (!same(f.before, a) || !same(f.after, b))) bad(`averages ${a} before and ${b} after`, whole); if (f.last && to !== l.length) bad('is not the last change', whole)
    if (f.mid) { const C = l.slice(to, ends.find(e => e > to) ?? l.length).map(p => p.v); if (!same(f.mid, b)) bad(`averages ${b} meanwhile`, whole); if (!same(f.back, mean(C))) bad(`averages ${mean(C)} afterwards`, whole); if (Math.abs(mean(C) - a) > Math.abs(far) * 0.25) bad('does not go back', whole) }
    if (f.stays || f.mid || f.before) { const off = Math.max(...B.map(v => Math.abs(v - b))); if (off > Math.abs(far) * 0.5 || Math.abs(l[i].v - b) > Math.abs(far) * 0.34) bad(`does not stay there: up to ${off.toFixed(2)} away from ${b.toFixed(2)}, with a change of ${far.toFixed(2)}`, whole) } })
  return text }

const HIGH = { highest: 1, largest: 1, lowest: -1, smallest: -1 }
/** The lines that get to the end, or as good as. */
const ending = S => { const all = S.pts.map(p => p.t), z = Math.max(...all), a = Math.min(...all); return [...S.lines.values()].filter(l => l.at(-1).t >= z - (z - a) * 0.05) }
/** Splits at the ends of sentences, but not inside a date or a name. */
const parts = s => s.split(/(?<=[.;]) (?=\S)/).map(p => p.replace(/[.;]$/, '')).filter(Boolean)
const listed = s => s.replace(new RegExp(`(${M} \\d{1,2}), (\\d{4})`, 'g'), '$1~$2').split(', ').map(p => p.replace('~', ', '))
const IDLE = [/^OK$/, /^drew [\d,]+ /, /^Guessed: /, /^Look: (?!nothing was measured|the filter leaves out what|shows the top|.* have the same values|.* rests on only)/, /^The page leaves out /, /^Every value of one: /, /^Hover shows/, /^Shown as a start:$/, /^---$/, /^Changed: /, /^\d+ of \d+ readings are missing/, /^`/, /^who sorted /, /^bars stacked/, /^a finer step /, /^Table by /, /^\S+ sorted (?:largest|smallest)/]

/** A stacked bar has a height of its own: a sentence may speak of the bars or of their parts, but it must hold for one of the two. */
function clause(S, s, bad, head) { const one = []; clause1(S, s, (a, b) => one.push([a, b]), head); if (one.length && S.bars) { const two = []; clause1(S.bars, s, (a, b) => two.push([a, b]), head); if (two.length < one.length) return two.forEach(([a, b]) => bad(a, b)) } one.forEach(([a, b]) => bad(a, b)) }
/** Checks a whole reply with its title and the line under it. `bad(why, what)` is called for each fault. */
export function check(S, reply, title, sub, bad) {
  for (const raw of reply.split(/\r?\n/)) { const line = raw.trim(); if (line && !IDLE.some(r => r.test(line)) && !/^(line|bar|dot|cell|area|box) /.test(line)) told(S, line, bad) }
  for (const s of [title, sub]) if (s && !IDLE.some(r => r.test(s))) told(S, s, bad, true) }
/** Each "between A and B" must be two readings that follow each other on one of the lines. */
function holes(S, lines, text, bad) { const all = [...text.matchAll(new RegExp(re('between WHEN and WHEN').source.replace(/^\^|\$$/g, ''), 'g'))]; if (!all.length) bad('no dates in it', text); for (const m of all) if (!lines.some(l => l.some((p, i) => i && S.when(p.t) === m[2] && S.when(l[i - 1].t) === m[1]))) bad('no such gap', m[0]) }
function told(S, line, bad, head = false) { let m
  const label = S.label && low(line).startsWith(low(S.label) + ': ') ? line.slice(S.label.length + 2) : null
  if (m = line.match(/^Every value(?: \((.*?)\))?: (.*)$/)) return every(S, m[2], bad)
  if (m = line.match(/^(?:.*? )on average over (\d+) equal stretches from (.*?) to (.*?): (.*)$/)) return stretches(S, +m[1], m[4].replace(/\.$/, ''), bad)
  if (m = line.match(/^Biggest changes?(?: \(averages of (\d+) readings before and after\))?: (.*)$/)) return biggest(S, +(m[1] || 0), m[2].replace(/\.$/, ''), bad)
  if (m = line.match(/^(In all|Together|Whole bars|Highest of each|Median of each row, drawn as a line): (.*)$/)) return together(S, m[1], m[2].replace(/\.$/, ''), bad)
  if (m = line.match(/^(Look: |.*; )some lines have no reading where others do, and (?:break|stay level) there: (.*?)\.?$/)) {
    const l = m[2].split('; '), rest = []
    for (const p of l) { const at = p.indexOf(' between '), own = S.lines.get(p.slice(0, at)); if (own) holes(S, [own], p.slice(at + 1), bad); else if (!/^and \d+ more$/.test(p)) rest.push(p) }
    if (rest.length === l.length) bad('no such line', m[2])
    const left = [m[1].replace(/^Look: |; $/g, ''), ...rest].filter(Boolean).join('; ')
    return left && told(S, 'Look: ' + left, bad, head) }
  if (m = line.match(/^Look: (?:nothing was measured|the filter leaves out what was read) (between .*), so the (?:line|area|running total) (?:breaks|stays level) there\.?$/)) return holes(S, [...S.lines.values()], m[1], bad)
  if (m = line.match(/^Look: shows the top (\d+) of (\d+) values of /)) { if (+m[1] !== S.pts.length || S.of && +m[2] !== S.of) bad(`shows ${S.pts.length} of ${S.of}`, line); return }
  if (m = line.match(/^Look: (.+) have the same values, so /)) { const n = m[1].split(', ').map(g => S.line(g)); if (n.some(l => !l || l.length !== n[0].length || l.some((p, i) => Math.abs(p.v - n[0][i].v) > 1e-9 || p.t !== n[0][i].t))) bad('their values differ', line); return }
  if (m = line.match(/^Look: (.+) rests on only (\d+) rows? \(the middle group has ([\d.,]+)\)/)) { const p = S.named(m[1])[0]; if (p?.n !== +m[2] || !same(m[3], median(S.pts.map(p => p.n)))) bad(`${p?.n} rows, the middle ${median(S.pts.map(p => p.n))}`, line); return }
  if (S.time) { const body = (label ?? line).replace(/\.$/, ''), g = [...S.lines.keys()].find(g => low(body).startsWith(low(g) + ': ')); const own = g ? body.slice(g.length + 2) : S.lines.size === 1 || S.focus ? body : null
    if (own && /^(largest step|jumps from|drops from) /.test(own)) return course(S, S.line(g || [...S.lines.keys()][0]), own, bad)
    if (own && new RegExp(`^${N}(?: (?:in|on) ${WHEN})? to ${N}`).test(own)) return course(S, S.line(g || S.focus || [...S.lines.keys()][0]), own, bad) }
  for (const p of parts(label ?? line)) clause(S, p, bad, head) }

function clause1(S, s, bad, head) { let m; const top = S.max, bottom = S.min, all = sum(S.vals), edge = w => HIGH[w] > 0 ? top : bottom
  const of = S.whole ?? all, share = (p, x) => { if (p && !same(p, x / of * 100)) bad(`is ${x / of * 100}% of the total`, s) }, tied = v => S.pts.filter(p => Math.abs(p.v - v) < 1e-9)
  if (m = s.match(re(`NUM in all(?:, NUM of it shown)?`))) { if (!same(m[1], S.whole ?? all)) bad(`adds up to ${S.whole ?? all}`, s); if (m[2] && !same(m[2], all)) bad(`shows ${all}`, s); return }
  if (m = s.match(re(`(.+) (?:is|are) (highest|lowest|largest|smallest) at NUM(?: \\(NUM\\))?(?:, then (.+) NUM)?(?:, (\\d+) times)?(?: (?:in|on) WHEN)?`))) { const v = edge(m[2]), who = S.named(m[1]).filter(p => !m[8] || S.when(p.t) === m[8])
    if (!same(m[3], v)) bad(`the ${m[2]} is ${v}`, s); if (!who.some(p => Math.abs(p.v - v) < 1e-9)) bad(`${m[1]} has ${who.map(p => p.v)}`, s); share(m[4], v); if (tied(v).length !== +(m[7] || 1)) bad(`${tied(v).length} share that value`, s)
    if (m[5]) { const rest = [...S.vals].sort((a, b) => HIGH[m[2]] * (b - a))[1], q = S.named(m[5]); if (!same(m[6], rest) || !q.some(p => Math.abs(p.v - rest) < 1e-9)) bad(`next is ${rest}`, s) } return }
  if (m = s.match(re(`(.+) has the (highest|lowest) (.+), NUM`))) { const v = edge(m[2]); if (!same(m[4], v) || !S.named(m[1]).some(p => Math.abs(p.v - v) < 1e-9)) bad(`the ${m[2]} is ${v}`, s); if (tied(v).length > 1) bad(`${tied(v).length} share that value`, s); return }
  if (m = s.match(re(`(.+) and (.+) are tied for (highest|lowest|largest|smallest) at NUM(?: \\(NUM\\))?`))) { const v = edge(m[3]); if (!same(m[4], v) || tied(v).length !== 2) bad(`${tied(v).length} have ${v}`, s); if (low(m[1]) === low(m[2])) bad('ties a name with itself', s); for (const n of [m[1], m[2]]) if (!S.named(n).some(p => Math.abs(p.v - v) < 1e-9)) bad(`${n} does not have ${v}`, s); share(m[5], v); return }
  if (m = s.match(re(`(\\d+) share the (highest|lowest|largest|smallest), NUM(?: \\(NUM\\))?(?:, (.+) among them)?`))) { const v = edge(m[2]); if (!same(m[3], v) || tied(v).length !== +m[1]) bad(`${tied(v).length} have ${v}`, s); if (m[5] && !S.named(m[5]).some(p => Math.abs(p.v - v) < 1e-9)) bad(`${m[5]} does not have ${v}`, s); share(m[4], v); return }
  if (m = s.match(re(`The (highest|lowest), NUM, comes up (\\d+) times(?:: (.+))?`))) { const v = edge(m[1]); if (!same(m[2], v) || tied(v).length !== +m[3]) bad(`${tied(v).length} have ${v}`, s); return }
  if (m = s.match(re(`[Aa]ll (\\d+) are equal at NUM`))) { if (top - bottom > 1e-9 || S.pts.length !== +m[1] || !same(m[2], top)) bad(`runs from ${bottom} to ${top}`, s); return }
  if (m = s.match(re(`(.+) is nearest zero at NUM`))) { const v = S.vals.reduce((a, b) => Math.abs(b) < Math.abs(a) ? b : a); if (!same(m[2], v)) bad(`nearest zero is ${v}`, s); return }
  if (m = s.match(re(`(.+?) (?:peaks at|is lowest at) NUM (?:in|on) WHEN`))) { const l = S.line(m[1]) || [...S.lines.values()][0], v = s.includes('peaks') ? Math.max(...l.map(p => p.v)) : Math.min(...l.map(p => p.v)); if (!same(m[2], v) || !same(m[2], S.at(l, m[3])?.v)) bad(`it is ${v}`, s); return }
  if (m = s.match(re(`(.+?) is (up|down) NUM since WHEN`))) return since(S, m[1], m[2], m[3], m[4], s, bad)
  if (m = s.match(re(`(.+?) ends highest at NUM(?:, (up|down) NUM since WHEN|, NUM times as much since WHEN)?`))) { const l = S.line(m[1]), rest = ending(S).map(x => x.at(-1).v)
    if (!l || !ending(S).includes(l) || !same(m[2], l.at(-1).v) || l.at(-1).v < Math.max(...rest) - 1e-9) bad(`the highest at the end is ${Math.max(...rest)}`, s); if (rest.filter(v => Math.abs(v - l?.at(-1).v) < 1e-9).length > 1) bad('others end as high', s)
    if (m[3]) since(S, m[1], m[3], m[4], m[5], s, bad); if (m[6] && !same(m[6], l.at(-1).v / l[0].v)) bad(`is ${l.at(-1).v / l[0].v} times as much`, s); return }
  if (m = s.match(re(`(.+?) ends first, at rank NUM`))) { const l = S.line(m[1]) || [...S.lines.values()][0], e = ending(S).map(l => l.at(-1).v); if (!same(m[2], l.at(-1).v) || l.at(-1).v !== Math.min(...e) || e.filter(v => v === l.at(-1).v).length > 1) bad(`the best rank at the end is ${Math.min(...e)}`, s); return }
  if (m = s.match(re(`(\\d+) lines end (first, at rank|highest at) NUM, (.+) among them`))) { const l = S.line(m[4]), v = l?.at(-1).v, e = ending(S).map(l => l.at(-1).v), far = m[2] === 'highest at' ? Math.max(...e) : Math.min(...e); if (!l || !same(m[3], v) || v !== far || e.filter(x => x === v).length !== +m[1]) bad(`${e.filter(x => x === v).length} end at ${far}`, s); return }
  if (m = s.match(re(`(.+) grew most, (?:up NUM|NUM times as much) since WHEN`))) { const g = l => l[0].v > 0 ? l.at(-1).v / l[0].v : 0, l = S.line(m[1]), far = Math.max(...[...S.lines.values()].map(g)); if (!l || S.when(l[0].t) !== m[4] || !same(m[2] || m[3], m[2] ? (g(l) - 1) * 100 : g(l))) bad(`grew by ${l && g(l)}`, s); else if (g(l) < far - 1e-9) bad(`another grew by ${far}`, s); return }
  if (m = s.match(re(`(.+) fell most, down NUM since WHEN`))) { const g = l => l[0].v > 0 && l.at(-1).v > 0 ? l.at(-1).v / l[0].v : 9, l = S.line(m[1]), far = Math.min(...[...S.lines.values()].map(g)); if (!l || S.when(l[0].t) !== m[3] || !same(m[2], m[2].includes('%') ? (1 - g(l)) * 100 : l[0].v - l.at(-1).v)) bad(`fell to ${l && g(l)}`, s); else if (g(l) > far + 1e-9) bad(`another fell to ${far}`, s); return }
  if (m = s.match(re(`(.+?) is NUM times as much since WHEN`))) { const l = S.line(m[1]) || [...S.lines.values()][0]; if (!same(m[2], l.at(-1).v / l[0].v) || S.when(l[0].t) !== m[3]) bad(`is ${l.at(-1).v / l[0].v} times as much`, s); return }
  if (m = s.match(re(`(.+?) is unchanged since WHEN`))) { const l = S.line(m[1]) || [...S.lines.values()][0]; if (Math.abs(l.at(-1).v - l[0].v) > 1e-9 || S.when(l[0].t) !== m[2]) bad(`goes from ${l[0].v} to ${l.at(-1).v}`, s); return }
  if (m = s.match(re(`Peaks at NUM (?:in|on) WHEN`))) { if (!same(m[1], top) || !S.pts.some(p => S.when(p.t) === m[2] && p.v === top)) bad(`the peak is ${top}`, s); return }
  if (m = s.match(re(`Lowest NUM (?:in|on) WHEN, highest NUM (?:in|on) WHEN`))) { const has = (w, v) => S.pts.some(p => S.when(p.t) === w && p.v === v); if (!same(m[1], bottom) || !same(m[3], top) || !has(m[2], bottom) || !has(m[4], top)) bad(`runs from ${bottom} to ${top}`, s); return }
  if (m = s.match(re(`(.+) ranges from NUM to NUM`))) { if (!same(m[2], bottom) || !same(m[3], top)) bad(`runs from ${bottom} to ${top}`, s); return }
  if (m = s.match(re(`(.+) went from NUM (?:in|on) WHEN to NUM (?:in|on) WHEN(?:, with a (peak|low) of NUM (?:in|on) WHEN)?`))) { const l = S.line(S.focus || '') || [...S.lines.values()][0], w = m[6] === 'low' ? Math.min(...l.map(p => p.v)) : Math.max(...l.map(p => p.v)); if (!same(m[2], l[0].v) || !same(m[4], l.at(-1).v) || S.when(l[0].t) !== m[3] || S.when(l.at(-1).t) !== m[5]) bad(`goes from ${l[0].v} to ${l.at(-1).v}`, s); if (m[6] && (!same(m[7], w) || !same(m[7], S.at(l, m[8])?.v))) bad(`its ${m[6]} is ${w}`, s); return }
  if (m = s.match(re(`(.+) to (.+) is the most common, with (\\d+) of (\\d+)`))) { if (+m[3] !== top || +m[4] !== all || !S.named(`${m[1]} to ${m[2]}`).some(p => p.v === top)) bad(`the most is ${top} of ${all}`, s); if (tied(top).length > 1) bad('others are as common', s); return }
  if (m = s.match(re(`(.+) (rose|fell) most, NUM to NUM`))) { const d = S.ends, up = m[2] === 'rose', far = Math.max(...d.map(e => up ? e.b - e.a : e.a - e.b)), e = d.find(e => low(e.g) === low(m[1])); if (!e || !same(m[3], e.a) || !same(m[4], e.b) || (e.b > e.a) !== up || Math.abs(Math.abs(e.b - e.a) - far) > 1e-9) bad(`the largest change is ${far}`, s); return }
  if (/^Every range(?: \([^)]*\))?: /.test(s)) { for (const q of s.replace(/^Every range(?: \([^)]*\))?: /, '').split(/, (?=[^,]+ \S+ to \S+(?:,|$))/)) { const w = q.match(re(`(.+) NUM to NUM`)), e = w && S.ends.find(e => low(e.g) === low(w[1])); if (!e || !same(w[2], e.a) || !same(w[3], e.b)) bad(`the range is ${e ? `${e.a} to ${e.b}` : 'of nobody'}`, q) } return }
  if (m = s.match(re(`(Widest range|narrowest): (.+), NUM to NUM`, 'i'))) { const w = S.ends.map(e => Math.abs(e.b - e.a)), far = /widest/i.test(m[1]) ? Math.max(...w) : Math.min(...w), e = S.ends.find(e => low(e.g) === low(m[2])); if (!e || Math.abs(Math.abs(e.b - e.a) - far) > 1e-9 || !same(m[3], e.a) || !same(m[4], e.b)) bad(`the ${m[1]} is ${far}`, s); return }
  if (m = s.match(re(`(.+) (?:is|are) (above|below) (.+) in (\\d+) of (\\d+)(?:, most of all (?:(?:in|on) WHEN|for (.+)), by NUM)?`))) { const w = S.pts.filter(p => m[2] === 'above' ? p.v > 1e-9 : p.v < -1e-9), far = m[2] === 'above' ? top : bottom; if (w.length !== +m[4] || S.pts.length !== +m[5]) bad(`${w.length} of ${S.pts.length}`, s); if (m[8] && (!same(m[8], Math.abs(far)) || !same(m[8], Math.abs(m[7] ? S.named(m[7])[0]?.v : S.pts.find(p => S.when(p.t) === m[6])?.v)))) bad(`the farthest is ${far}`, s); return }
  if (m = s.match(re(`(.+) (?:is|are) (above|below) (.+) in all (\\d+), by up to NUM (?:for (.+)|(?:in|on) WHEN)`))) { const far = m[2] === 'above' ? top : bottom, w = S.pts.filter(p => m[2] === 'above' ? p.v > 0 : p.v < 0); if (w.length !== S.pts.length || +m[4] !== w.length || !same(m[5], Math.abs(far)) || (m[6] && !S.named(m[6]).some(p => Math.abs(p.v - far) < 1e-9))) bad(`the farthest is ${far}, ${w.length} of ${S.pts.length}`, s); return }
  if (m = s.match(re(`The distance changes most between WHEN and WHEN, from NUM to NUM`))) { const l = apart(S), d = l.slice(1).map((p, i) => Math.abs(p.v - l[i].v)), i = l.findIndex(p => S.when(p.t) === m[2]); if (i < 1 || !same(m[3], l[i - 1].v) || !same(m[4], l[i].v) || S.when(l[i - 1].t) !== m[1] || Math.abs(d[i - 1] - Math.max(...d)) > 1e-9) bad(`the biggest step is ${Math.max(...d)}`, s); return }
  if (m = s.match(re(`(.+) (?:is|are) (above|below) (.+) throughout, by up to NUM (?:in|on) WHEN`))) return beside(S, m[1], m[3], m[2], true, m[4], m[5], s, bad)
  if (m = s.match(re(`(.+) (moves|move|falls|fall) (above|below) (.+) (?:in|on) WHEN`))) { const l = S.lines.size === 1 ? [...S.lines.values()][0] : apart(S, m[1]), up = m[3] === 'above', turns = l.filter((p, i) => { const q = l.slice(0, i).findLast(q => q.v); return p.v && q && p.v > 0 !== q.v > 0 }); if (turns.length !== 1 || S.when(turns[0].t) !== m[5] || turns[0].v > 0 !== up) bad(`changes sides ${turns.length} times`, s); return }
  if (m = s.match(re(`(.+) (?:is|are) never (above|below) (.+), and up to NUM (?:above|below) (?:in|on) WHEN`))) return beside(S, m[1], m[3], m[2] === 'above' ? 'below' : 'above', false, m[4], m[5], s, bad)
  if (m = s.match(re(`All together: (.+)`))) { const by = new Map(); for (const p of S.pts) by.set(p.t, (by.get(p.t) || 0) + p.v); const l = [...by].sort((a, b) => a[0] - b[0]).map(([t, v]) => ({ t, v })); return course(S, l, m[1], bad) }
  if (m = s.match(/^(Hardly any straight-line link between|.+ (?:rises|falls) as) .+? \(correlation (-?[\d.]+)\)$/)) { const xs = S.xy.map(p => p[0]), ys = S.xy.map(p => p[1]), a = mean(xs), b = mean(ys), r = sum(S.xy.map(([x, y]) => (x - a) * (y - b))) / Math.sqrt(sum(xs.map(x => (x - a) ** 2)) * sum(ys.map(y => (y - b) ** 2))); if (!same(m[2], r) || (/ rises as /.test(s) && r < 0) || (/ falls as /.test(s) && r > 0) || (/Hardly/.test(s) && Math.abs(r) > 0.3)) bad(`the correlation is ${r}`, s); S.r = r; return }
  if (S.xy && (m = s.match(re(`(\\S+) NUM at NUM`)))) { const l = S.xy.filter(p => low(p[2]) === low(m[1])); if (!same(m[2], median(l.map(p => p[1]))) || !same(m[3], median(l.map(p => p[0])))) bad(`medians are ${median(l.map(p => p[1]))} at ${median(l.map(p => p[0]))}`, s); return }
  if (S.xy && (m = s.match(re(`(?:Medians of .+?: )?(\\S+) NUM and NUM \\((\\d+)\\)`)))) { const l = S.xy.filter(p => low(p[2]) === low(m[1])); if (!same(m[2], median(l.map(p => p[0]))) || !same(m[3], median(l.map(p => p[1]))) || l.length !== +m[4]) bad(`medians are ${median(l.map(p => p[0]))} and ${median(l.map(p => p[1]))} of ${l.length}`, s); return }
  if (m = s.match(re(`(.+?):? (?:only )?NUM(?: (?:in|on) WHEN)?`))) { const l = S.named(m[1]).filter(p => !m[3] || S.when(p.t) === m[3]); if (l.length) { if (l.length > 1 || !same(m[2], l[0].v)) bad(`${m[1]} is ${l.map(p => p.v)}`, s); return } }
  if (m = s.match(re(`Without the regular ups and downs, as a (?:12-month|7-day) average: NUM (?:in|on|at) WHEN to NUM (?:in|on|at) WHEN(?:, (up|down) NUM|, unchanged)?`))) { const l = [...S.lines.values()][0], a = trend(l, s.includes('7-day') ? 7 : 12); const p = a.find(p => S.when(p.t) === m[2]), q = a.find(p => S.when(p.t) === m[4]), near = (w, x) => same(w, x) || a.holes && Math.abs(fig(w).v - x) < (top - bottom) * 0.08; if (!p || !q || !near(m[1], p.v) || !near(m[3], q.v) || m[5] && (m[5] === 'up') !== fig(m[3]).v > fig(m[1]).v) bad(`the average is ${p?.v} and ${q?.v}`, s); return }
  if (/by its 12-month average$/.test(s) && (m = s.match(re(`(.+) is (?:(up|down) NUM|level) since WHEN, by its 12-month average`)))) { const a = trend([...S.lines.values()][0]), p = a.find(p => S.when(p.t) === m[4]), q = a.at(-1); if (!p || (m[2] ? !same(m[3], Math.abs(m[3].includes('%') ? (q.v / p.v - 1) * 100 : q.v - p.v)) || (q.v > p.v) !== (m[2] === 'up') : Math.abs(q.v / p.v - 1) > 0.02)) bad(`the average goes from ${p?.v} to ${q?.v}`, s); return }
  if (head || !/\d/.test(s.replace(/\b12-month\b/, ''))) { if (!/\d/.test(s) || head && (S.names || []).some(r => r.test(s))) return }
  bad('unread', s) }
/** The average of a whole cycle with the reading in the middle, half of the one at each end when it is even. A missing reading counts as the usual one of its place. */
export function trend(l, n = 12) { const t0 = l[0].t, at = p => n === 7 ? Math.round((p.t - t0) / DAY) : (new Date(p.t).getUTCFullYear() - new Date(t0).getUTCFullYear()) * 12 + new Date(p.t).getUTCMonth() - new Date(t0).getUTCMonth(), all = [], h = n >> 1; for (const p of l) all[at(p)] = p
  const v = Array.from(all, (p, i) => p ? p.v : mean(l.filter(q => at(q) % n === i % n).map(q => q.v))), out = Array.from(all).flatMap((p, i) => !p || i < h || i + h >= v.length ? [] : [{ t: p.t, own: p.v, v: n % 2 ? mean(v.slice(i - h, i + h + 1)) : (v[i - h] / 2 + sum(v.slice(i - h + 1, i + h)) + v[i + h] / 2) / n }]); out.holes = Array.from(all).some(p => !p); return out }
function since(S, name, way, n, w, s, bad) { const l = S.line(name) || (S.lines.size === 1 ? [...S.lines.values()][0] : null); if (!l) return bad('no such line', s); const A = l[0].v, B = l.at(-1).v, pct = n.endsWith('%') && !S.pct ? (B - A) / Math.abs(A) * 100 : B - A; if ((B > A) !== (way === 'up') || !same(n, Math.abs(pct)) || S.when(l[0].t) !== w) bad(`goes from ${A} to ${B}, ${pct}`, s) }
/** The distance between the two lines of a chart, or the one distance it draws. */
function apart(S, first) { const g = [...S.lines.keys()]; if (g.length !== 2) return [...S.lines.values()][0]; const a = first && low(first) === low(g[1]) ? 1 : 0, A = S.lines.get(g[a]), B = S.lines.get(g[1 - a]); return A.flatMap(p => { const q = B.find(q => q.t === p.t); return q ? [{ t: p.t, v: p.v - q.v }] : [] }) }
function beside(S, a, b, way, strict, n, w, s, bad) { let A = S.line(a), B = S.line(b); if (S.lines.size === 1 && !A && !B) { A = [...S.lines.values()][0]; B = A.map(p => ({ t: p.t, v: 0 })) } if (!A || !B) return bad('no such lines', s); const d = A.flatMap(p => { const q = B.find(q => q.t === p.t); return q ? [{ t: p.t, v: (p.v - q.v) * (way === 'above' ? 1 : -1) }] : [] }), far = Math.max(...d.map(p => p.v))
  if (d.some(p => strict ? p.v <= 0 : p.v < 0) || !same(n, far) || !same(n, d.find(p => S.when(p.t) === w)?.v)) bad(`differs by ${Math.min(...d.map(p => p.v))} to ${far}`, s) }

/** "Every value": each one there, once, with its right figure. */
function every(S, text, bad) { const left = new Set(S.pts), more = /\d+ more|…/.test(text); let g = '', side = ''
  const chunks = text.replace(/\.$/, '').split('; ')
  for (const c of chunks) { let body = c, m = c.match(/^([^:]+): (.*)$/); if (m) { g = m[1]; body = m[2]; side = m[1].match(/^(At or above|Above|Below) /)?.[1]; if (side) g = '' } else if (chunks.length > 1) g = ''
    for (const item of listed(body)) { const q = item.match(new RegExp(`^(.*?) ?(${N}|none)(?: \\((\\d+) rows?\\))?$`)); if (!q) { if (!/more|…/.test(item)) bad('unread', 'Every value .. ' + item); continue } if (q[2] === 'none') continue
      const names = [q[1], g].filter(Boolean).join(', '), hit = [...left].filter(p => S.named(names).includes(p) || S.time && S.when(p.t) === q[1] && (!g || low(p.g) === low(g) || S.sides)); const ok = hit.find(p => same(q[2], p.v) && (!side || (side === 'Below' ? p.v < 0 : side === 'Above' ? p.v > 0 : p.v >= 0))); if (!ok) { bad(`${names} is ${hit.map(p => p.v)}`, 'Every value .. ' + item); continue } if (q[3] && ok.n !== undefined && ok.n !== +q[3]) bad(`${names} has ${ok.n} rows`, 'Every value .. ' + item); left.delete(ok) } }
  if (left.size && !more) bad(`${left.size} are missing, such as ${[...left][0].names}`, 'Every value') }
function stretches(S, n, text, bad) { const all = [...S.lines.values()].flat().map(p => p.t), t0 = Math.min(...all), t1 = Math.max(...all)
  const whole = S.lines.size === 1 && !/^[^:]+: /.test(text) ? [[[...S.lines.keys()][0], text]] : text.split('; ').map(c => c.split(/: (.*)/s))
  for (const [g, list] of whole) { const l = S.line(g); if (!l) { bad('no such line', g); continue } const boxes = Array.from({ length: n }, () => []); for (const p of l) boxes[Math.min(n - 1, Math.floor((p.t - t0) / (t1 - t0) * n))].push(p.v)
    const w = list.split(', '); if (w.length !== n) bad(`${w.length} of ${n} stretches`, g); w.forEach((x, i) => { if (x === 'none' ? boxes[i].length : !boxes[i].length || !same(x, mean(boxes[i]))) bad(`stretch ${i + 1} is ${boxes[i].length ? mean(boxes[i]) : 'empty'}`, `${g} ${x} on average`) }) } }
function biggest(S, k, text, bad) { text.split('; ').forEach((c, n) => { let m
    if (k ? m = c.match(re(`(?:(.+?) )?NUM to NUM (?:around |across the gap from (?:${WHEN}) to )WHEN(?:, next to a gap from WHEN to WHEN|, where nothing was measured)?`)) : m = c.match(re(`(?:(.+?) )?NUM to NUM (?:between WHEN and WHEN|across the gap from WHEN to WHEN, where nothing was measured)`))) { const l = m[1] ? S.line(m[1]) : [...S.lines.values()][0]; if (!l) return bad('no such line', c)
      if (k) { const i = l.findIndex(p => S.when(p.t) === m[4]), a = mean(l.slice(i - k, i).map(p => p.v)), b = mean(l.slice(i, i + k).map(p => p.v)); if (i < k || !same(m[2], a) || !same(m[3], b)) return bad(`averages ${a} and ${b}`, c)
        if (!n) { const far = Math.max(...[...S.lines.values()].flatMap(l => l.map((_, i) => i < k || i + k > l.length ? 0 : Math.abs(mean(l.slice(i, i + k).map(p => p.v)) - mean(l.slice(i - k, i).map(p => p.v)))))); if (Math.abs(b - a) < far * 0.999) bad(`the biggest is ${far}, this is ${Math.abs(b - a)}`, c) } }
      else { const i = l.findIndex(p => S.when(p.t) === (m[5] || m[7])); if (i < 1 || S.when(l[i - 1].t) !== (m[4] || m[6]) || !same(m[2], l[i - 1].v) || !same(m[3], l[i].v)) return bad(`goes from ${l[i - 1]?.v} to ${l[i]?.v}`, c); if (m[6] && l[i].t - l[i - 1].t <= usual(l) * 1.5) bad('tells of a gap that is not there', c)
        if (!n) { const far = Math.max(...[...S.lines.values()].flatMap(l => l.slice(1).map((p, i) => Math.abs(p.v - l[i].v)))); if (Math.abs(l[i].v - l[i - 1].v) < far * 0.999) bad(`the biggest is ${far}`, c) } } }
    else bad('unread', c) }) }
/** Sums by one side of the picture, the highest of each line, the median of each row. */
function together(S, what, text, bad) { const m0 = text.match(re(`(.*), \\d+ more; (.+) lowest at NUM`)), items = text.split('; ').length > 1 && !m0 ? text.split('; ') : listed(m0 ? m0[1] : text.replace(/, \d+ more$/, '')), seen = new Set()
  if (m0 && S.bars && (!same(m0[3], S.bars.min) || !S.bars.named(m0[2]).some(p => Math.abs(p.v - S.bars.min) < 1e-9))) bad(`the lowest bar is ${S.bars.min}`, `${what}: ${m0[2]} ${m0[3]}`)
  for (const it of items) { const m = it.match(new RegExp(`^(.*) (${N})(?: \\((.+)\\))?$`)); if (!m) { bad('unread', `${what}: ${it}`); continue } const own = S.pts.filter(p => [...p.names, p.g || ''].some(n => low(n) === low(m[1])) || S.time && S.when(p.t) === m[1]); if (!own.length) { bad(`nothing is called ${m[1]}`, `${what}: ${it}`); continue }
    seen.add(low(m[1])); const vs = own.map(p => p.v), v = what === 'Highest of each' ? Math.max(...vs) : what.startsWith('Median') ? median(vs) : sum(vs); if (!same(m[2], v)) bad(`${m[1]} is ${v}`, `${what}: ${it}`); if (what === 'Highest of each' && m[3] && !own.some(p => Math.abs(p.v - v) < 1e-9 && p.names.concat(S.time ? S.when(p.t) : '').some(n => low(n) === low(m[3])))) bad(`${m[1]} is highest elsewhere`, `${what}: ${it}`) } }
