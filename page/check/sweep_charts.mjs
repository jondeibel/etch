// Draws ordinary bars, stacks, groups, lines, dots and cells over names, numbers and dates, and checks every mark, label, hover card and title against sums made here. Run by sweep.mjs.
import { writeFileSync, mkdirSync, unlinkSync } from 'node:fs'
import { pic } from './sweep_pic.mjs'
const EXE = process.argv[2], only = process.argv[3] ? new RegExp(process.argv[3]) : null, D = process.cwd().replace(/\\/g, '/') + '/out/check/sweep1/'
mkdirSync(D, { recursive: true })
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
const A = 'Ash Birch Cedar Dogwood Elm Fir Ginkgo Hazel Ivy Juniper'.split(' '), B = 'Bank Cove Dale East Field Grove Hill Isle Knoll'.split(' ')
const iso = t => new Date(t).toISOString().slice(0, 10), DAY = 864e5
const keysOf = (kind, n) => {
  const out = []
  for (let i = 0; i < n; i++) {
    if (kind === 'name') out.push(n <= 10 ? A[i] : `${A[i % 10]} ${B[Math.floor(i / 10)]}`)
    else if (kind === 'num') out.push(String(2 + i * 1 + (i > n / 2 ? 1 : 0)))
    else if (kind === 'dec') out.push(String(+(0.5 + i * 0.25).toFixed(2)))
    else if (kind === 'day') { if (n > 6 && i % 9 === 5) continue; out.push(iso(Date.UTC(2025, 1, 24) + i * DAY)) }
    else if (kind === 'week') out.push(iso(Date.UTC(2024, 10, 4) + i * 7 * DAY))
    else if (kind === 'month') out.push(iso(Date.UTC(2022, 9 + i, 1)))
    else if (kind === 'year') out.push(String(1990 + i - (n > 40 ? 60 : 0)))
  }
  return out
}
// The way a key is written on the page, back to the key.
const canon = (t, kind) => {
  if (t == null) return null
  t = t.trim()
  if (kind === 'name') return t
  if (kind === 'num' || kind === 'dec' || kind === 'year') return /^-?[\d,.]+$/.test(t) ? String(+t.replace(/,/g, '')) : null
  let m = t.match(/^(?:Week of |week of )?([A-Z][a-z]{2})[a-z]* (\d{1,2}), (\d{4})$/); if (m && MON.includes(m[1])) return iso(Date.UTC(+m[3], MON.indexOf(m[1]), +m[2]))
  m = t.match(/^([A-Z][a-z]{2})[a-z]* (\d{4})$/); if (m && MON.includes(m[1])) return iso(Date.UTC(+m[2], MON.indexOf(m[1]), 1))
  m = t.match(/^Q([1-4]) (\d{4})$/); if (m) return iso(Date.UTC(+m[2], m[1] * 3 - 3, 1))
  m = t.match(/^(\d{4})$/); if (m) return iso(Date.UTC(+m[1], 0, 1))
  return null
}
const num = t => { const m = String(t).replace(/−/g, '-').match(/^([+-]?)([\d,]*\.?\d+)\s?([KkMB]?)$/); if (!m) return null; const mul = { '': 1, K: 1e3, k: 1e3, M: 1e6, B: 1e9 }[m[3]], q = m[2].replace(/,/g, ''), dec = (q.split('.')[1] || '').length; return { v: (m[1] === '-' ? -1 : 1) * +q * mul, tol: 0.5 * 10 ** -dec * mul * 1.02 + 1e-6 } }
const near = (t, want) => { const q = num(t); return !!q && Math.abs(q.v - want) <= q.tol }
const fit = pts => { const n = pts.length, mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n; let a = 0, b = 0; for (const [x, y] of pts) { a += (x - mx) * (y - my); b += (x - mx) ** 2 } const k = b ? a / b : 0; return x => my + k * (x - mx) }
const at = (k, kind) => kind === 'num' || kind === 'dec' || kind === 'year' ? +k : Date.parse(k)

/** Weeks and days over more than a year end in a month: the first or the last of them that lies in it. */
function monthly(t, keys) {
  const m = /^([A-Z][a-z]{2}) (\d{4})$/.exec(t); if (!m || !/^\d{4}-\d\d-\d\d/.test(keys[0])) return null
  const at = `${m[2]}-${String(MON.indexOf(m[1]) + 1).padStart(2, '0')}`
  return keys[0].startsWith(at) ? keys[0] : keys.at(-1).startsWith(at) ? keys.at(-1) : null
}
function check(c, said, p) {
  const bad = [], { kind, want, tot, sums, mark, series, keys } = c; let side = c.side
  const say = s => { if (bad.length < 6) bad.push(s) }
  const known = t => labelOf(String(t).replace(/^spot /i, ''), kind, keys)
  const asked = side
  // A first or last month that the data covers only in part is told of and takes no part in what is highest and lowest. sweep_time.mjs checks when that is said.
  c.cut = new Set(); const parts = /^(?:Look: )?(.*) (?:is|are) only partly in the data, so .*not compared above/m.exec(said)
  if (parts) for (const w of parts[1].split(' and ')) {
    // A month or a quarter over several years: so many of them have it, as the rows themselves say.
    const turn = /^(?:.*\. )?(\S+) \((\d+) of (\d+) years\)$/.exec(w); if (turn) { const k = known(turn[1]), has = {}; for (const l of c.text.split('\n').slice(1)) { const d = l.match(/(\d{4})-(\d\d)-\d\d/); if (d) (has[c.keys.length > 4 ? MON[d[2] - 1] : 'Q' + Math.ceil(d[2] / 3)] ||= new Set()).add(d[1]) } if (k === null || Math.abs((has[k]?.size || 0) - turn[2]) > 1 || Math.max(...Object.values(has).map(q => q.size)) !== +turn[3]) say(`reply: ${w}, the rows have ${has[k]?.size}`); else c.cut.add(k); continue }
    const k = known(w.replace(/ \((?:from|to) [^)]*\)$|^.*\. /g, '')); if (k === null || k !== keys[0] && k !== keys.at(-1)) say(`reply: ${w} is neither the first nor the last`); else c.cut.add(k) }
  for (const [where, list] of [['wide', p.wide], ['narrow', p.narrow], ['middle', p.middle || p.wide]]) {
    const s = list?.[0]?.scene; if (!s) { say(where + ': no picture'); continue }
    const tips = s.tips || []; side = asked; if (mark === 'bar') { const r = s.items.filter(i => i.k === 'rect' && i.id && i.round); if (r.length) side = /left|right/.test(r[0].round); if (kind === 'name' && s.items.filter(i => i.k === 'text' && i.a === 'end' && known(i.t)).length > 3) side = true }
    if (mark === 'dot' && !asked) { const r = s.items.filter(i => i.k === 'dot' && i.id && i.tip != null); const lab = s.items.filter(i => i.k === 'text' && i.a === 'end' && known(i.t)); if (kind === 'name' && lab.length > 3) side = true }
    const told = i => { const t = tips[i]; if (!t) return null; const own = t.slice(1).find(q => /^(total )?spot|^when|^(month|week|quarter|year|weekday)$/i.test(q[0])), words = [...own ? [own[1]] : [], t[0], ...t.slice(1).filter(q => q !== own && !/amount|rows/i.test(q[0])).map(q => q[1])]; let k = null, g = ''; for (const w of words) { for (const line of String(w).split('\n')) { k ??= known(line); if (series.includes(line)) g = line } } const v = t.slice(1).find(q => c.vname ? /count|number of/i.test(q[0]) : /amount/i.test(q[0])); return { k, g, v: v && v[1], t } }
    if (mark === 'bar' || mark === 'cell' || mark === 'dot') {
      const kindOf = mark === 'dot' ? 'dot' : 'rect', by = new Map(), marks = []
      for (const i of s.items) if (i.k === kindOf && i.id && i.tip != null) {
        const q = told(i.tip); if (!q || q.k === null) { say(`${where}: tip without its place ${JSON.stringify(q?.t || null).slice(0, 120)}`); continue }
        const key = q.k + '|' + (series.length ? q.g : '')
        if (by.has(key)) say(`${where}: ${key} drawn twice`)
        by.set(key, i); marks.push([key, i, q])
        if (!want.has(key)) { say(`${where}: ${key} isn't in the data`); continue }
        if (q.v === undefined) say(`${where}: no amount in tip ${JSON.stringify(q.t).slice(0, 100)}`)
        else if (!near(q.v, want.get(key))) say(`${where}: tip of ${key} says ${q.v}, is ${want.get(key)}`)
      }
      if (c.nomarks) continue
      for (const [k, v] of want) if (!by.has(k) && (v !== 0 || mark !== 'bar')) say(`${where}: ${k} (${v}) isn't drawn`)
      // Lengths and places
      if (mark === 'bar') {
        const len = i => side ? i.w : i.h, f = fit([[0, 0], ...marks.flatMap(m => [[Math.abs(want.get(m[0]) || 0), len(m[1])]])])
        const big = Math.max(...marks.map(m => Math.abs(want.get(m[0]) || 0))), lb = Math.max(...marks.map(m => len(m[1])))
        for (const [k, i] of marks) { const e = Math.abs(want.get(k)) / big * lb; if (Math.abs(len(i) - e) > (c.stack ? 2.6 : 1.6)) { say(`${where}: bar of ${k} is ${len(i)} long, should be ${e.toFixed(1)}`); break } }
        const r = marks.map(m => m[1]).sort((a, b) => side ? a.y - b.y : a.x - b.x)
        for (let a = 0; a < r.length; a++) for (let b = a + 1; b < r.length; b++) { const p = r[a], q = r[b]; if (side ? q.y > p.y + p.h : q.x > p.x + p.w) break; const ox = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x), oy = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y); if (ox > 1.3 && oy > 1.3) { say(`${where}: ${p.id} and ${q.id} lie on each other`); a = 1e9; break } }
        for (const i of r) if (i.x < -1 || i.x + i.w > s.w + 1 || i.y < -1 || i.y + i.h > s.h + 1) { say(`${where}: ${i.id} runs off the picture`); break }
        if (!c.stack && marks.some(m => len(m[1]) <= 0)) say(`${where}: a bar has no length`)
      }
      if (mark === 'cell') { const r = marks.map(m => m[1]).sort((a, b) => a.x - b.x); out: for (let a = 0; a < r.length; a++) for (let b = a + 1; b < r.length; b++) { const p = r[a], q = r[b]; if (q.x > p.x + p.w) break; if (Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x) > 0.7 && Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y) > 0.7) { say(`${where}: ${p.id} and ${q.id} lie on each other`); break out } } }
      if (mark === 'dot' && !c.nopos) { // along both axes
        const vs = marks.map(m => [want.get(m[0]), side ? m[1].x : m[1].y]), f = fit(vs); for (let j = 0; j < vs.length; j++) if (Math.abs(f(vs[j][0]) - vs[j][1]) > 1.6) { say(`${where}: dot ${marks[j][0]} stands ${(f(vs[j][0]) - vs[j][1]).toFixed(1)} px off its amount`); break }
      }
      // On a phone a map with many columns stands on its side: then one series is one column, and the places run down.
      const lane = mark === 'cell' && !c.down && series.length > 1 && marks.filter(m => m[0].endsWith('|' + series[0])).map(m => m[1]), turned = !!lane && lane.length > 1 && lane.every(i => Math.abs(i.x - lane[0].x) < 1), falls = c.down || turned
      if (turned && where !== 'narrow') say(`${where}: the map stands on its side`)
      // Each place, and the labels of the axis
      const mid = new Map(); for (const [k, i] of marks) { const q = k.split('|')[0], a = side || mark === 'cell' && falls ? (i.k === 'dot' ? [i.y, i.y] : [i.y, i.y + i.h]) : i.k === 'dot' ? [i.x, i.x] : [i.x, i.x + i.w], o = mid.get(q); mid.set(q, o ? [Math.min(o[0], a[0]), Math.max(o[1], a[1])] : a) }
      const pts = [...mid].map(([k, a]) => [k, (a[0] + a[1]) / 2]), down = side || falls
      if (kind !== 'name' && !c.sorted) { const f = fit(pts.map(q => [at(q[0], kind), q[1]])); const even = pts.every(q => Math.abs(f(at(q[0], kind)) - q[1]) < 3.2); if (!even && !c.band) { const ord = [...pts].sort((a, b) => at(a[0], kind) - at(b[0], kind)); if (ord.some((q, i) => i && (q[1] - ord[i - 1][1]) * (ord[1][1] - ord[0][1]) <= 0)) say(`${where}: places are out of order`) } }
      const ticks = s.items.filter(i => i.k === 'text' && (i.s === 'tick' || i.s === 'label' && (!num(i.t) || down && i.a === 'end' || !down && i.y > s.h - 30) || i.s === 'strong' && !num(i.t)) && !(i.id && by.size && marks.some(m => m[1].id === i.id && (m[1].k === 'dot' || i.s === 'label' && num(i.t) && near(i.t, want.get(m[0]))))))
      let named = 0
      for (const i of ticks) {
        // The amounts have an axis of their own.
        const k = labelOf(i.t, kind, keys) ?? monthly(i.t, keys); if (k === null || !mid.has(k)) { continue }
        if (kind === 'num' || kind === 'dec' || kind === 'year') { const across = down ? i.a === 'end' : i.y > s.h - 60 && i.a !== 'end'; if (!across) continue; if (down && i.y > s.h - 14) continue }
        const [a, b] = mid.get(k), pos = down ? i.y - 4 : i.a === 'start' ? i.x : i.a === 'end' ? i.x : i.x
        named++
        if (mark !== 'dot' && !c.series.length || mark === 'cell') { const w = Math.abs(pos - (a + b) / 2); if (w > 3 + (b - a) * 0.12 && !(!down && (pos < 45 || pos > s.w - 45))) { say(`${where}: label ${i.t} stands ${w.toFixed(0)} px from the middle of ${k}`) } }
        // At the edge of the picture a date stands as far in as it must, but still over or under its own place.
        if (!down && i.s === 'tick' && Math.abs(pos - (a + b) / 2) <= i.t.length * 3.1 + 3 && (pos > s.w - i.t.length * 3.1 - 9 || pos < i.t.length * 3.1 + 9)) continue
        if (pos < a - (b - a > 8 ? 1 : 7) || pos > b + (b - a > 8 ? 1 : 7)) { if (!(i.r || i.turn)) say(`${where}: label ${i.t} at ${pos} is not beside ${k} (${a.toFixed(0)}..${b.toFixed(0)})`) }
      }
      if (turned && named !== mid.size) say(`${where}: ${named} of ${mid.size} places have their name beside them`)
      if (!named && !c.nolabels) say(`${where}: no place has its name on the axis`)
      if (kind !== 'name' && kind !== 'num' && kind !== 'dec') for (const i of ticks) { if (down ? i.a !== 'end' : i.a === 'end') continue; if (kind !== 'year' && /^20\d\d$/.test(i.t) && keys.some(q => String(q).startsWith(i.t + '-'))) continue; /* the year under a date */ let k = canon(i.t, kind === 'week' ? 'day' : kind); if (kind === 'month' && MON.includes(i.t)) { const l = mid.get(keys.at(-1)), y = down ? i.y - 4 : i.x; if (l && MON.indexOf(i.t) + 1 !== +keys.at(-1).slice(5, 7) && y >= l[0] && y <= l[1] + 9) say(`${where}: ${i.t} stands at the last bar, ${keys.at(-1)}`) } if (k && mark === 'bar' && !keys.includes(k) && (kind === 'day' && keys.length < 30 || (kind === 'month' || kind === 'week' || kind === 'year') && (at(k, kind) > at(keys.at(-1), kind) || at(k, kind) < at(keys[0], kind))) && !c.gaps && monthly(i.t, keys) === null) say(`${where}: the axis names ${i.t}, which isn't in the data`) }
      // Every figure in the picture
      const ok = [...want.values(), ...tot.values(), ...sums.values(), c.all]
      for (const i of s.items) if (i.k === 'text' && i.s !== 'tick' && num(i.t)) {
        const own = i.id && marks.find(m => m[1].id === i.id)
        if (own) { if (!near(i.t, want.get(own[0])) && !(kind !== 'name' && canon(i.t, kind) === own[0].split('|')[0])) say(`${where}: figure ${i.t} on ${own[0]}, is ${want.get(own[0])}`) }
        else if (!ok.some(v => near(i.t, v)) && !(kind !== 'name' && keys.includes(canon(i.t, kind)))) say(`${where}: figure ${i.t} is no amount or sum of the data`)
      }
      // The figure of a whole bar stands beside that bar
      if (c.stack && mark === 'bar') for (const i of s.items) if (i.k === 'text' && !i.id && i.s !== 'tick' && num(i.t) && !(down && i.a === 'end') && !(!down && i.y > s.h - 30)) { const q = down ? i.y - 4 : i.x; const hit = [...mid].find(([k, a]) => q >= a[0] - 1 && q <= a[1] + 1); if (hit && !near(i.t, tot.get(hit[0])) && ![...sums.values()].some(v => near(i.t, v))) say(`${where}: total ${i.t} over ${hit[0]}, is ${tot.get(hit[0])}`) }
    } else {
      // Lines and areas: one point for each amount, at its place
      const vs = [], seen = new Set()
      for (const i of s.items) if (i.k === 'path' && i.id && /^(line|area)\//.test(i.id) && i.d != null) {
        const d = typeof i.d === 'number' ? p.paths[i.d] : i.d, g = series.find(q => i.id.includes('/' + q + '/')) || ''
        if (mark === 'line') { const n = d.split(/[ML]/).filter(Boolean).map(q => q.trim().split(/[ ,]+/).map(Number)); const own = keys.filter(k => want.has(k + '|' + g)); if (/[CQ]/.test(d)) { say(`${where}: curved`); continue }
          // The way to a stretch that is cut short is dashed, a path of its own from the last whole one.
          if (i.dash && /only partly in the data/.test(said)) continue
          for (const q of s.items) if (q !== i && q.k === 'path' && q.dash && q.id === i.id) for (const z of (typeof q.d === 'number' ? p.paths[q.d] : q.d).split(/[ML]/).filter(Boolean).map(r => r.trim().split(/[ ,]+/).map(Number))) if (!n.some(r => Math.abs(r[0] - z[0]) + Math.abs(r[1] - z[1]) < 0.3)) n.push(z)
          n.sort((a, b) => side ? a[1] - b[1] : a[0] - b[0])
          if (seen.has(g)) { say(`${where}: line ${g} twice`); continue } seen.add(g)
          if (n.length !== own.length) say(`${where}: line ${g} has ${n.length} points for ${own.length} rows`)
          else { own.sort((a, b) => kind === 'name' ? 0 : at(a, kind) - at(b, kind));if (kind === 'name') { const all = s.items.filter(q => q.k === 'dot' && q.tip != null); own.sort((a, b) => 0); const pos = new Map(all.map(q => [told(q.tip)?.k, q])); if (!pos.size) continue; n.sort((a, b) => side ? a[1] - b[1] : a[0] - b[0]); own.sort((a, b) => side ? (pos.get(a)?.y ?? 0) - (pos.get(b)?.y ?? 0) : (pos.get(a)?.x ?? 0) - (pos.get(b)?.x ?? 0)) }
          own.forEach((k, j) => vs.push([k, want.get(k + '|' + g), n[j][side ? 1 : 0], n[j][side ? 0 : 1], g])) } }
      }
      if (mark === 'line') { if (seen.size !== Math.max(1, series.length)) say(`${where}: ${seen.size} lines for ${series.length || 1}`)
        if (vs.length > 2) { const f = fit(vs.map(q => [q[1], q[3]])), h = kind === 'name' ? null : fit(vs.map(q => [at(q[0], kind), q[2]])); for (const q of vs) { if (Math.abs(f(q[1]) - q[3]) > 1.6) { say(`${where}: ${q[4]} at ${q[0]} is ${(f(q[1]) - q[3]).toFixed(1)} px off`); break } if (h && Math.abs(h(at(q[0], kind)) - q[2]) > 1.6) { say(`${where}: ${q[0]} stands ${(h(at(q[0], kind)) - q[2]).toFixed(1)} px off its place`); break } }
          if (h) for (const i of s.items) if (i.k === 'text' && i.s === 'tick' && (side ? i.a === 'end' : i.y > s.h - 45 && i.a !== 'end')) { const k = canon(i.t, kind === 'week' || kind === 'month' ? 'day' : kind); if (k === null || i.t.length < 3 && kind !== 'num') continue; const w = h(at(k, kind)), q = side ? i.y - 4 : i.x; if (Math.abs(w - q) > (q < 45 || q > s.w - 60 ? 40 : 7) && !(monthly(i.t, keys) !== null && Math.abs(h(at(monthly(i.t, keys), kind)) - q) <= i.t.length * 3.1 + 3)) { say(`${where}: tick ${i.t} at ${q}, its place is ${w.toFixed(0)}`); break } } } }
      for (const i of s.items) if (i.tip != null && i.k === 'dot') { const q = told(i.tip); if (!q || q.k === null || q.v === undefined) continue; const w = want.get(q.k + '|' + (series.length ? q.g : '')); if (w === undefined || !near(q.v, w)) say(`${where}: tip ${JSON.stringify(q.t).slice(0, 90)}, is ${w}`) }
    }
    // Titles
    for (const t of [s.title, s.sub, ...(s.notes || []).map(n => (n.t || '') + ' ' + (n.say || ''))]) claims(t || '', 'title ' + where, c, say)
  }
  if (/each part in a row of its own/.test(said)) { for (let i = bad.length; i--;) if (/order|label|total|figure|its name/.test(bad[i])) bad.splice(i, 1) }
  for (const l of said.split('\n')) if (!/^(Look|Guessed|WRONG)/.test(l)) claims(l, 'reply', c, say)
  if (/^WRONG/m.test(said)) say('WRONG ' + said.split('\n').slice(0, 3).join(' / ').slice(0, 200))
  return bad
}
const labelOf = (t, kind, keys) => { if (kind === 'name') { const l = { Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed', Thursday: 'Thu', Friday: 'Fri', Saturday: 'Sat', Sunday: 'Sun' }; t = l[t] ?? t } const q = canon(t, kind); if (q !== null && keys.includes(q)) return q; if (kind === 'day' || kind === 'week') { const m = t.match(/^([A-Z][a-z]{2}) (\d{1,2})$/); if (m && MON.includes(m[1])) { const hit = keys.filter(k => +k.slice(5, 7) === MON.indexOf(m[1]) + 1 && +k.slice(8) === +m[2]); if (hit.length === 1) return hit[0] } } return null }
/** What a sentence says about the highest, the lowest and the whole. */
function claims(t, where, c, say) {
  const { want, tot, sums, kind, series, keys } = c, vals = [...want.values(), ...tot.values(), ...sums.values(), c.all]
  const name = w0 => { const ps = w0.replace(/^\d+ more; /, '').split(/, (?!\d{4}\b)/); for (const n of [2, 1]) if (ps.length >= n) { const v = named(ps.slice(-n).join(', ')); if (v !== undefined) return v } }
  const named = w1 => { let w = w1.replace(/(^|, )(?:total )?spot /i, '$1'); w = w.trim().replace(/^.*[:.] (?=[A-Z0-9])/, ''); if (sums.has(w)) return sums.get(w); const k = canon(w, kind); if (k !== null && tot.has(k)) return tot.get(k); for (const m of [w.split(/, (?=[^,]+$)/), w.split(/(?<=^[^,]+), /)]) if (m.length === 2) { for (const [a, b] of [m, [m[1], m[0]]]) { const q = canon(a, kind); if (q !== null && want.has(q + '|' + b)) return want.get(q + '|' + b) } } return undefined }
  let m
  for (const r of [/((?:[^.;:]|\.(?=\d))+?) is (highest|lowest|nearest zero) at (-?[\d,.]*\d[KMB]?)/g]) while ((m = r.exec(t))) {
    if (/tied/.test(m[1])) continue
    if (/^, \d+ times/.test(t.slice(m.index + m[0].length))) { if (!near(m[3], (m[2] === 'highest' ? Math.max : Math.min)(...want.values())) && !vals.some(q => near(m[3], q))) say(`${where}: "${m[0].slice(0, 60)}"`); continue }
    const tail = t.slice(m.index + m[0].length).match(/^ (?:in|on) ((?:[^,.;]|, (?=\d{4}))+)/), v = (tail && name(m[1] + ', ' + tail[1])) ?? name(m[1].replace(/^,? ?/, '')); if (v === undefined) { if (!vals.some(q => near(m[3], q))) say(`${where}: "${m[0].slice(0, 80)}": no such amount`); continue }
    if (!near(m[3], v)) say(`${where}: "${m[0].trim().slice(0, 80)}", is ${v}`)
    else { const left = q => new Map([...q].filter(([k]) => !c.cut?.has(k.split('|')[0]))), all = [...(c.stack || c.group ? [want, tot, sums] : [want])].map(left).filter(q => [...q.values()].includes(v)); if (m[2] !== 'nearest zero' && !all.some(q => v === (m[2] === 'highest' ? Math.max(...q.values()) : Math.min(...q.values())))) say(`${where}: "${m[0].trim().slice(0, 80)}" isn't the ${m[2]}`) }
  }
  while ((m = /(-?[\d,.]*\d[KMB]?) in all/g.exec(t))) { const way = kind !== 'name' && t.slice(m.index + m[0].length).match(/^ from (.+?) to (.+?), at most/), [a, z] = way ? [canon(way[1], kind), canon(way[2], kind)] : []; if (a && z) { const own = series.find(g => t.startsWith(g + ':')), sum = [...want].filter(([k]) => { const [d, g] = k.split('|'); return at(d, kind) >= at(a, kind) && at(d, kind) <= at(z, kind) && (!own || g === own) }).reduce((s, q) => s + q[1], 0); if (!near(m[1], sum)) say(`${where}: "${m[0]}" from ${a} to ${z}, is ${sum}`); break }
    if (!near(m[1], c.all) && ![...sums.values()].some(v => near(m[1], v))) say(`${where}: "${m[0]}", is ${c.all}`); break }
  m = t.match(/(?:[Pp]eaks?|peak) (?:at )?(-?[\d,.]*\d[KMB]?) (?:in|at|on) ((?:[^,;.]|\.(?=\d))+(?:, \d{4})?)/); if (m) { const v = name(m[2]), top = Math.max(...want.values()); if (!series.length && (!near(m[1], top) || v !== undefined && !near(m[1], v))) say(`${where}: "${m[0]}", the peak is ${top}`) }
  if (/^Every value|^Together|^In all/.test(t)) { const from = t.startsWith('In all') ? sums : t.startsWith('Together') ? tot : null; const body = t.replace(/^[^:]*: /, '').replace(/\.$/, '')
    for (const part of body.split('; ')) { let g = '', q = part; const h = part.match(/^([^:]+): (.*)$/); let turned = null; if (h && series.includes(h[1])) { g = h[1]; q = h[2] } else if (h && canon(h[1], kind) !== null) { turned = canon(h[1], kind); q = h[2] } for (const one of q.split(kind === 'year' ? ', ' : /, (?!\d{4}\b)/)) { const z = one.match(/^(.*) (-?[\d,.]*\d[KMB]?)$/); if (!z) continue; const k = turned ?? canon(z[1], kind), v = turned !== null ? want.get(k + '|' + z[1]) : from ? sums.get(z[1]) ?? tot.get(k) : want.get(k + '|' + g); if (v === undefined) { if (!/none|–/.test(z[2])) say(`${where}: "${one}" in "${t.slice(0, 30)}": not found`) } else if (!near(z[2], v)) say(`${where}: "${g} ${one}", is ${v}`) } } }
}
const round = v => +v.toFixed(6)
function make(kind, n, { series = [], rows = 1, neg = false, dec = false, holes = false, agg = 'sum' } = {}) {
  const keys = keysOf(kind, n), lines = ['spot,part,amount'], cells = new Map()
  for (const k of keys) for (const g of series.length ? series : ['']) { if (holes && series.length && rnd() < 0.15) continue; for (let r = 0; r < rows; r++) { let v = Math.floor(rnd() * 90) + 7; if (dec) v = +(v / 7).toFixed(2); if (neg && rnd() < 0.35) v = -v; const id = k + '|' + g; if (!cells.has(id)) cells.set(id, []); cells.get(id).push(v); lines.push(`${k},${g || 'x'},${v}`) } }
  const f = l => round(agg === 'avg' ? l.reduce((a, b) => a + b, 0) / l.length : l.reduce((a, b) => a + b, 0)), want = new Map([...cells].map(([k, l]) => [k, f(l)])), tot = new Map(), sums = new Map()
  for (const [k, l] of cells) { const [a, g] = k.split('|'); tot.set(a, [...(tot.get(a) || []), ...l]); if (g) sums.set(g, [...(sums.get(g) || []), ...l]) }
  const own = keys.filter(k => tot.has(k)); for (const q of [tot, sums]) for (const [k, l] of q) q.set(k, f(l))
  return { text: lines.join('\n') + '\n', kind, keys: own, series, want, tot, sums, all: f([...cells.values()].flat()) }
}
const S3 = ['North', 'South', 'West'], cases = []
const add = (name, data, spec, more) => { if (!only || only.test(name)) cases.push({ name, spec, ...data, ...more }) }
for (const kind of ['name', 'num', 'dec', 'day', 'week', 'month', 'year']) for (const n of [1, 4, 17, 45, 85]) for (const [tag, o] of [['one', {}], ['rows', { rows: 5 }], ['neg', { neg: true }], ['dec', { dec: true, rows: 3 }]]) {
  if (n === 1 && tag !== 'one') continue
  const col = kind === 'num' || kind === 'dec' ? 'spot' : 'spot', V = o.rows ? 'sum(amount)' : 'amount', id = `${kind}-${n}-${tag}`
  for (const side of [false, true]) {
    const xy = (a, b) => side ? `y=${a} x=${b}` : `x=${a} y=${b}`, w = side ? 'side' : 'up'
    add(`bar-${w}-${id}`, make(kind, n, o), `bar ${xy(col, V)}`, { mark: 'bar', side })
    if (tag === 'rows') add(`baravg-${w}-${id}`, make(kind, n, { ...o, agg: 'avg' }), `bar ${xy(col, 'avg(amount)')}`, { mark: 'bar', side })
    if (n > 1) {
      if (tag !== 'neg') add(`stack-${w}-${id}`, make(kind, n, { ...o, series: S3, holes: tag === 'dec' }), `bar ${xy(col, V)} color=part`, { mark: 'bar', side, stack: true })
      add(`group-${w}-${id}`, make(kind, n, { ...o, series: S3, holes: tag === 'dec' }), `bar ${xy(col, V)} color=part group`, { mark: 'bar', side, group: true })
      add(`dot-${w}-${id}`, make(kind, n, o), `dot ${xy(col, V)}`, { mark: 'dot', side, nolabels: true })
    }
    if (n > 1 && !(side && kind !== 'name')) { add(`line-${w}-${id}`, make(kind, n, o), `line ${xy(col, V)} thick=2`, { mark: 'line', side }); add(`lines-${w}-${id}`, make(kind, n, { ...o, series: S3 }), `line ${xy(col, V)} color=part thick=2`, { mark: 'line', side }) }
    if (n > 1) add(`cell-${w}-${id}`, make(kind, n, { ...o, series: S3, holes: tag === 'dec' }), side ? `cell y=${col} x=part color=${V}` : `cell x=${col} y=part color=${V}`, { mark: 'cell', side, down: side, nolabels: true })
  }
}
// Days gathered into weeks, months and years; histograms; panels; grids; notes
function gathered(fn, days, o = {}) {
  const { series = [], agg = 'sum', from = Date.UTC(2023, 10, 20) } = o, lines = ['when,part,amount'], cells = new Map(), tot = new Map(), sums = new Map(), names = 'Mon Tue Wed Thu Fri Sat Sun'.split(' ')
  const key = t => { const d = new Date(t); return fn === 'month' ? MON[d.getUTCMonth()] : fn === 'year' ? String(d.getUTCFullYear()) : fn === 'week' ? iso(t - ((d.getUTCDay() + 6) % 7) * DAY) : fn === 'weekday' ? names[(d.getUTCDay() + 6) % 7] : fn === 'quarter' ? 'Q' + (Math.floor(d.getUTCMonth() / 3) + 1) : iso(t) }
  const put = (m, k, v) => m.set(k, [...(m.get(k) || []), v])
  for (let i = 0; i < days; i++) for (const g of series.length ? series : ['']) { if (rnd() < 0.2) continue; const v = Math.floor(rnd() * 900) / (o.dec ? 10 : 1) + 3, t = from + i * DAY, k = key(t); lines.push(`${iso(t)},${g || 'x'},${v}`); put(cells, k + '|' + g, v); put(tot, k, v); if (g) put(sums, g, v) }
  const f = l => round(agg === 'count' ? l.length : agg === 'avg' ? l.reduce((a, b) => a + b, 0) / l.length : agg === 'max' ? Math.max(...l) : l.reduce((a, b) => a + b, 0)), all = [...cells.values()].flat()
  for (const q of [cells, tot, sums]) for (const [k, l] of q) q.set(k, f(l))
  return { text: lines.join('\n') + '\n', kind: fn === 'weekday' || fn === 'month' || fn === 'quarter' ? 'name' : fn, keys: [...tot.keys()], series, want: cells, tot, sums, all: f(all) }
}
for (const [fn, spans] of [['week', [30, 120, 400]], ['month', [70, 400, 1400]], ['quarter', [300, 1400]], ['year', [500, 2600]], ['weekday', [40, 400]]]) for (const days of spans) for (const agg of ['sum', 'avg', 'count', 'max']) for (const side of [false, true]) {
  const V = agg === 'count' ? 'count()' : `${agg}(amount)`, xy = (a, b) => side ? `y=${a} x=${b}` : `x=${a} y=${b}`, w = side ? 'side' : 'up', X = `${fn}(when)`, id = `${w}-${fn}-${days}-${agg}`, more = agg === 'count' ? { vname: 'count' } : {}
  add(`gbar-${id}`, gathered(fn, days, { agg, dec: agg === 'sum' }), `bar ${xy(X, V)}`, { mark: 'bar', side, ...more })
  add(`ggroup-${id}`, gathered(fn, days, { agg, series: S3 }), `bar ${xy(X, V)} color=part group`, { mark: 'bar', side, group: true, ...more })
  if (agg === 'sum' || agg === 'count') add(`gstack-${id}`, gathered(fn, days, { agg, series: S3 }), `bar ${xy(X, V)} color=part stack`, { mark: 'bar', side, stack: true, ...more })
  if (!side && fn !== 'weekday') add(`glines-${id}`, gathered(fn, days, { agg, series: S3 }), `line ${xy(X, V)} color=part thick=2`, { mark: 'line', side, ...more })
  add(`gcell-${id}`, gathered(fn, days, { agg, series: S3 }), side ? `cell y=${X} x=part color=${V}` : `cell x=${X} y=part color=${V}`, { mark: 'cell', side, down: side, nolabels: true, ...more })
  add(`gdot-${id}`, gathered(fn, days, { agg }), `dot ${xy(X, V)}`, { mark: 'dot', side, nolabels: true, ...more })
}
const res = [], q = cases.map((c, i) => [c, i]); let done = 0
await Promise.all(Array.from({ length: 10 }, async () => { while (q.length) { const [c, i] = q.shift(), f = D + i; writeFileSync(f + '.csv', c.text)
  const p = Bun.spawn([EXE, f + '.csv', c.spec, '-o', f + '.html', '--replace'], { env: { ...process.env, ETCH_NO_UPDATE: '1' }, stdout: 'pipe', stderr: 'pipe' }), said = await new Response(p.stdout).text(); await p.exited
  let bad; try { bad = check(c, said, pic(f + '.html')) } catch (e) { bad = ['CRASH ' + String(e).slice(0, 200)] }
  if (bad.length) res.push([i, c.name, c.spec, bad]); done++ } }))
res.sort((a, b) => a[0] - b[0])
console.log(`${done} charts, ${res.length} with something to look at`)
for (const [i, n, s, bad] of res) console.log(`[${i}] ${n}: ${s}\n   ${bad.join('\n   ')}`)
