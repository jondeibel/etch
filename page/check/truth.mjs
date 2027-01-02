// Are the pictures true? `bun page/check/truth.mjs [exe] [seconds] [workers] [seed]`
// Makes a table whose values it knows, asks Etch for random pictures of it, works out every group again in plain
// JavaScript, and compares both the numbers a mark tells and where the mark is drawn. It shares no code with Etch.
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const EXE = process.argv[2] || fileURLToPath(new URL('../../out/etch.exe', import.meta.url))
const secs = +(process.argv[3] || 30), workers = +(process.argv[4] || 6)
let seed = +(process.argv[5] || Date.now() % 1e6)
const first = seed
const rnd = n => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n }
const pick = a => a[rnd(a.length)], odds = n => rnd(n) === 0

// ---- A table with known values, written the messy way people write them.
const DAY = 864e5, day0 = Date.UTC(2025, 10, 3)
const iso = t => new Date(t).toISOString().slice(0, 10)
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
function table() {
  const rows = [], n = 24 + rnd(140), teams = ['Core', 'Web', 'Data', 'Mobile', 'Ops'].slice(0, 2 + rnd(4))
  for (let i = 0; i < n; i++) {
    const opened = day0 + rnd(150) * DAY
    rows.push({
      id: 'T-' + (100 + i), team: pick(teams), kind: pick(['bug', 'task', 'idea']),
      opened, closed: odds(4) ? null : opened + rnd(40) * DAY,
      win: odds(9) ? null : (300 + rnd(500)) / 10, cost: odds(12) ? null : rnd(500000) / 100,
      hours: rnd(80), net: rnd(400) - 200, score: odds(6) ? null : rnd(1000) / 100, low: 10 + rnd(30), high: 45 + rnd(40),
    })
  }
  const money = v => '"$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '"'
  const text = 'id,team,kind,opened,closed,win,cost,hours,net,score,low,high\n' + rows.map(r => [r.id, r.team, r.kind, iso(r.opened), r.closed == null ? '' : iso(r.closed), r.win == null ? '' : r.win + '%', r.cost == null ? '' : money(r.cost), r.hours, r.net, r.score ?? '', r.low, r.high].join(',')).join('\n') + '\n'
  return { rows, text }
}

// ---- The language again, small and separate: every piece is its words and what they mean.
const has = (r, f) => { const v = f(r); return v != null && Number.isFinite(v) }
const col = c => ({ s: c, f: r => r[c], pct: c === 'win' })
const plain = () => pick([
  () => col('hours'), () => col('net'), () => col('score'), () => col('win'), () => col('cost'), () => col('low'),
  () => ({ s: 'high-low', f: r => r.high - r.low }),
  () => ({ s: 'hours*2+net', f: r => r.hours * 2 + r.net }),
  () => ({ s: 'if(net>0,hours)', f: r => (r.net > 0 ? r.hours : null) }),
  () => ({ s: 'if(kind="bug",1,0)', f: r => (r.kind === 'bug' ? 1 : 0) }),
  () => ({ s: 'if(kind="bug",net,-hours)', f: r => (r.kind === 'bug' ? r.net : -r.hours) }),
  () => ({ s: 'win-50%', f: r => (r.win == null ? null : r.win - 50), pct: true }),
  () => ({ s: 'abs(net)', f: r => Math.abs(r.net) }),
  () => ({ s: 'win/100', f: r => (r.win == null ? null : r.win / 100) }),
  () => ({ s: 'cost/1000', f: r => (r.cost == null ? null : r.cost / 1000) }),
  () => ({ s: 'net*net', f: r => r.net * r.net }),
  () => ({ s: '-low^2/10', f: r => -(r.low ** 2) / 10 }),
  () => ({ s: '100*sin(hours/9)-low', f: r => 100 * Math.sin(r.hours / 9) - r.low }),
  () => ({ s: 'max(net,0)', f: r => Math.max(r.net, 0) }),
  () => ({ s: 'min(low*2,high)', f: r => Math.min(r.low * 2, r.high) }),
  () => ({ s: 'mod(net,7)*10', f: r => (r.net - Math.floor(r.net / 7) * 7) * 10 }),
  () => ({ s: 'mix(low,high,0.25)', f: r => r.low + (r.high - r.low) / 4 }),
  () => ({ s: 'floor(hours/7)*7-ceil(low/3)', f: r => Math.floor(r.hours / 7) * 7 - Math.ceil(r.low / 3) }),
  () => ({ s: 'ln(hours+1)*25', f: r => Math.log(r.hours + 1) * 25 }),
  () => ({ s: '2^(low/20)', f: r => 2 ** (r.low / 20) }),
  () => ({ s: 'atan(net,hours+1)*180/pi', f: r => Math.atan2(r.net, r.hours + 1) * 180 / Math.PI }),
  () => ({ s: 'round(cost)', f: r => (r.cost == null ? null : Math.round(r.cost)) }),
  () => ({ s: 'closed-opened', f: r => (r.closed == null ? null : (r.closed - r.opened) / DAY) }),
  () => ({ s: '(low+high)/2', f: r => (r.low + r.high) / 2 }),
])()
const nums = (rows, f) => rows.map(f).filter(v => v != null && Number.isFinite(v))
const quant = (v, p) => { const s = [...v].sort((a, b) => a - b), k = (s.length - 1) * p, i = Math.floor(k); return s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (k - i) }
const FOLD = {
  sum: v => v.reduce((a, b) => a + b, 0), avg: v => v.reduce((a, b) => a + b, 0) / v.length,
  min: v => Math.min(...v), max: v => Math.max(...v), median: v => quant(v, 0.5), p90: v => quant(v, 0.9), p25: v => quant(v, 0.25),
}
function fold() {
  if (odds(6)) return { s: 'count()', f: rs => rs.length, adds: true, whole: true }
  if (odds(9)) return { s: 'unique(kind)', f: rs => new Set(rs.map(r => r.kind)).size }
  if (odds(9)) return { s: 'count(closed)', f: rs => rs.filter(r => r.closed != null).length, adds: true }
  const p = plain(), k = pick(Object.keys(FOLD))
  return { s: `${k}(${p.s})`, f: rs => { const v = nums(rs, p.f); return v.length ? FOLD[k](v) : null }, adds: k === 'sum' }
}
function measure() {
  const a = fold()
  if (odds(6)) { const b = fold(); return { s: `${a.s}-${b.s}`, f: rs => { const x = a.f(rs), y = b.f(rs); return x == null || y == null ? null : x - y } } }
  if (odds(8)) return { s: `${a.s}/count()`, f: rs => { const x = a.f(rs); return x == null ? null : x / rs.length } }
  if (odds(8)) return { s: `${a.s}*3`, f: rs => { const x = a.f(rs); return x == null ? null : x * 3 }, adds: a.adds }
  if (odds(9)) return { s: `sum(net)/sum(hours)*100`, f: rs => { const h = FOLD.sum(rs.map(r => r.hours)); return h ? FOLD.sum(rs.map(r => r.net)) / h * 100 : null } }
  return a
}
const monday = t => t - ((new Date(t).getUTCDay() + 6) % 7) * DAY
const dims = [
  { s: 'team', f: r => r.team }, { s: 'kind', f: r => r.kind },
  { s: 'month(opened)', f: r => MONTHS[new Date(r.opened).getUTCMonth()], time: true },
  { s: 'weekday(opened)', f: r => 'Sun Mon Tue Wed Thu Fri Sat'.split(' ')[new Date(r.opened).getUTCDay()], time: true },
  { s: 'if(net>0,"up","down")', f: r => (r.net > 0 ? 'up' : 'down') },
  { s: 'if(hours<20,"short",hours<50,"middle","long")', f: r => (r.hours < 20 ? 'short' : r.hours < 50 ? 'middle' : 'long') },
  { s: 'quarter(opened)', f: r => 'Q' + (Math.floor(new Date(r.opened).getUTCMonth() / 3) + 1) },
  { s: 'team+" "+kind', f: r => r.team + ' ' + r.kind },
]
const days = [{ s: 'opened', f: r => iso(r.opened) }, { s: 'date(opened)', f: r => iso(r.opened) }]
const tests = () => pick([
  () => { const v = rnd(80); return { s: `hours>${v}`, f: r => r.hours > v } },
  () => { const v = rnd(200) - 100; return { s: `net<=${v}`, f: r => r.net <= v } },
  () => ({ s: 'team=Core,Web', f: r => ['Core', 'Web'].includes(r.team) }),
  () => ({ s: 'kind!=bug', f: r => r.kind !== 'bug' }),
  () => { const v = 35 + rnd(35); return { s: `win>=${v}%`, f: r => r.win != null && r.win >= v } },
  () => { const v = 35 + rnd(35); return { s: `win<${v}`, f: r => r.win != null && r.win < v } },
  () => { const v = rnd(4000); return { s: `cost>${v}`, f: r => r.cost != null && r.cost > v } },
  () => ({ s: 'closed=null', f: r => r.closed == null }), () => ({ s: 'closed!=null', f: r => r.closed != null }),
  () => ({ s: 'opened>=2026-01-15', f: r => r.opened >= Date.UTC(2026, 0, 15) }),
  () => ({ s: 'opened=2025-12..2026-01', f: r => r.opened >= Date.UTC(2025, 11, 1) && r.opened < Date.UTC(2026, 1, 1) }),
  () => ({ s: 'not team~o', f: r => !/o/i.test(r.team) }),
  () => ({ s: 'high-low>30', f: r => r.high - r.low > 30 }),
])()

// ---- One random picture and what it has to say: `want` is a map from the group's names to its value(s).
function picture(t) {
  let rows = t.rows, where = ''
  if (odds(2)) { const a = tests(); rows = rows.filter(a.f); where = ' where ' + a.s; if (odds(3)) { const b = tests(); rows = rows.filter(b.f); where += ' and ' + b.s } }
  const groups = (fs, rs = rows) => { const m = new Map(); for (const r of rs) { const k = fs.map(f => f(r)); if (k.some(v => v == null)) continue; const j = k.join('|'); m.has(j) || m.set(j, []); m.get(j).push(r) } return m }
  const kinds = {
    bars() {
      const d = pick(dims), c = odds(2) ? null : pick(dims.filter(x => x !== d)), m = measure(), flip = odds(3), pile = c ? pick([' group', '', ' group', ' mirror']) : ''
      const want = new Map([...groups(c ? [d.f, c.f] : [d.f])].map(([k, rs]) => [k, [m.f(rs)]]).filter(([, v]) => v[0] != null))
      return { spec: `bar ${flip ? 'y' : 'x'}=${d.s} ${flip ? 'x' : 'y'}=${m.s}${c ? ' color=' + c.s : ''}${pile}`, want, along: flip ? 'w' : 'h' }
    },
    ranges() {
      const d = pick(dims), a = fold(), b = fold(), flip = odds(2)
      const want = new Map([...groups([d.f])].map(([k, rs]) => [k, [a.f(rs), b.f(rs)]]).filter(([, v]) => v[0] != null && v[1] != null))
      return { spec: `bar ${flip ? 'y' : 'x'}=${d.s} ${flip ? 'x' : 'y'}=${a.s}..${b.s}`, want, ends: flip ? 'x' : 'y' }
    },
    dots() {
      const x = plain(), y = plain(), want = new Map(rows.filter(r => has(r, x.f) && has(r, y.f)).map(r => [r.id, [x.f(r), y.f(r)]]))
      return { spec: `dot x=${x.s} y=${y.s} label=id`, want, single: true }
    },
    means() {
      const d = pick(dims), m = measure()
      return { spec: `dot y=${d.s} x=${m.s}`, want: new Map([...groups([d.f])].map(([k, rs]) => [k, [m.f(rs)]]).filter(([, v]) => v[0] != null)), at: 'x' }
    },
    lines() {
      const d = odds(2) ? dims[2] : pick(days), c = odds(2) ? null : pick(dims.slice(0, 2)), m = measure(), run = odds(3)
      const order = d.time ? r => new Date(r.opened).getUTCFullYear() * 12 + new Date(r.opened).getUTCMonth() : r => r.opened
      let g = [...groups(c ? [d.f, c.f] : [d.f])].map(([k, rs]) => [k, m.f(rs), order(rs[0]), c ? c.f(rs[0]) : '']).filter(e => e[1] != null)
      if (run) { g.sort((a, b) => a[2] - b[2]); const sum = {}; g = g.map(([k, v, o, l]) => [k, sum[l] = (sum[l] ?? 0) + v, o, l]) }
      return { spec: `line x=${d.s} y=${run ? `cum(${m.s})` : m.s}${c ? ' color=' + c.s : ''}`, want: new Map(g.map(([k, v]) => [k, [v]])), at: 'y', months: d.time && run }
    },
    cells() {
      const [a, b] = [pick(dims.slice(0, 2)), pick(dims.slice(2))], m = measure()
      return { spec: `cell x=${b.s} y=${a.s} color=${m.s}`, want: new Map([...groups([b.f, a.f])].map(([k, rs]) => [k, [m.f(rs)]]).filter(([, v]) => v[0] != null)) }
    },
    columns() {
      const cs = pick([['low', 'high'], ['hours', 'net', 'low'], ['hours', 'high']]), d = pick(dims), k = pick(['sum', 'avg', 'max'])
      const want = new Map()
      for (const [g, rs] of groups([d.f])) for (const c of cs) want.set(g + '|' + c, [FOLD[k](nums(rs, r => r[c]))])
      return { spec: `bar x=${d.s} y=${k}(${cs.join(',')}) color=field group`, want, along: 'h' }
    },
    backlog() {
      const at = new Map()
      for (const r of rows) for (const [t, v] of [[r.opened, 1], [r.closed, -1]]) if (t != null) at.set(t, (at.get(t) ?? 0) + v)
      let s = 0
      return { spec: 'line x=opened,closed y=cum(sum(if(field="closed",-1,1)))', want: new Map([...at].sort((a, b) => a[0] - b[0]).map(([t, v]) => [iso(t), [s += v]])), at: 'y' }
    },
    each() {
      const [d, e] = [pick(dims.slice(2)), pick(dims.slice(0, 2))], m = measure()
      return { spec: `bar x=${d.s} y=${m.s} each=${e.s}`, want: new Map([...groups([d.f, e.f])].map(([k, rs]) => [k, [m.f(rs)]]).filter(([, v]) => v[0] != null)), along: 'h', panels: true }
    },
    shares() {
      const d = pick(dims.slice(0, 2)), c = pick(dims.slice(2)), m = pick([{ s: 'count()', f: rs => rs.length }, { s: 'sum(hours)', f: rs => FOLD.sum(rs.map(r => r.hours)) }])
      // The guide: a share is one of its bar when colours split it, else of everything.
      const whole = groups([d.f]), want = new Map(), parts = groups([d.f, c.f]), split = parts.size > whole.size
      for (const [k, rs] of parts) { const all = m.f(split ? whole.get(k.split('|')[0]) : rows); if (all) want.set(k, [m.f(rs) / all * 100]) }
      return { spec: `bar y=${d.s} x=share(${m.s}) color=${c.s}`, want, along: 'w' }
    },
    norms() {
      const a = pick(['hours', 'net', 'low']), b = pick(['high', 'score', 'cost'])
      const of = c => { const v = nums(rows, r => r[c]), lo = Math.min(...v), hi = Math.max(...v); return r => (r[c] == null ? null : hi === lo ? 50 : (r[c] - lo) / (hi - lo) * 100) }
      const x = of(a), y = of(b)
      return { spec: `dot x=norm(${a}) y=norm(${b}) label=id`, want: new Map(rows.filter(r => has(r, x) && has(r, y)).map(r => [r.id, [x(r), y(r)]])), single: true }
    },
    swarms() {
      const x = plain(), d = odds(2) ? null : pick(dims.slice(0, 2)), up = odds(2)
      return { spec: `dot ${up ? 'y' : 'x'}=${x.s}${d ? ` ${up ? 'x' : 'y'}=${d.s}` : ''} label=id swarm`, want: new Map(rows.filter(r => has(r, x.f)).map(r => [r.id, [x.f(r)]])), at: up ? 'y' : 'x' }
    },
    ranks() {
      const m = fold(), g = [...groups([r => r.team])].map(([k, rs]) => [k, m.f(rs)]).filter(e => e[1] != null).sort((a, b) => b[1] - a[1])
      const place = v => 1 + g.filter(e => e[1] > v + 1e-9 * Math.abs(v)).length
      return { spec: `dot y=team x=rank(${m.s})`, want: new Map(g.map(([k, v]) => [k, [place(v)]])), at: 'x' }
    },
    piles() {
      const m = pick([{ s: 'count()', f: rs => rs.length }, { s: 'sum(hours)', f: rs => FOLD.sum(rs.map(r => r.hours)) }]), d = pick(dims), c = pick(dims.slice(0, 2).filter(x => x !== d)), pile = pick(['', ' fill', ' group'])
      return { spec: `bar x=${d.s} y=${m.s} color=${c.s}${pile}`, want: new Map([...groups([d.f, c.f])].map(([k, rs]) => [k, [m.f(rs)]])), along: pile === ' fill' ? null : 'h' }
    },
    clocks() {
      const d = pick(dims.slice(2, 4)), m = pick([{ s: 'count()', f: rs => rs.length }, { s: 'sum(hours)', f: rs => FOLD.sum(rs.map(r => r.hours)) }])
      return { spec: `bar polar x=${d.s} y=${m.s}`, want: new Map([...groups([d.f])].map(([k, rs]) => [k, [m.f(rs)]])) }
    },
    tops() {
      const m = { s: 'sum(hours)', f: rs => FOLD.sum(rs.map(r => r.hours)) }, n = 2 + rnd(2)
      const g = [...groups([r => r.team])].map(([k, rs]) => [k, m.f(rs)]).sort((a, b) => b[1] - a[1])
      if (g.length > n && g[n - 1][1] === g[n][1]) return kinds.bars()
      return { spec: `bar y=team x=${m.s} top ${n} team by ${m.s}`, want: new Map(g.slice(0, n).map(([k, v]) => [k, [v]])), along: 'w' }
    },
  }
  const p = kinds[pick(Object.keys(kinds))]()
  return { ...p, spec: p.spec + where, rows: rows.length }
}

// ---- Reading a picture back.
const number = s => {
  const m = /^(-|−)?\s*[$€£]?\s*(-|−)?([\d,]+(?:\.\d+)?|\.\d+)\s*([KMB])?\s*%?$/.exec(s.trim()); if (!m) return null
  const body = m[3].replace(/,/g, ''), k = { K: 1e3, M: 1e6, B: 1e9 }[m[4]] || 1
  return { v: (m[1] || m[2] ? -1 : 1) * body * k, by: 0.5 * 10 ** -(body.split('.')[1]?.length || 0) * k }
}
const near = (said, v) => said && Math.abs(said.v - v) <= said.by * 1.02 + Math.abs(v) * 1e-9
const same = s => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const spoken = d => { const [y, m, n] = d.split('-'); return [d, `${MONTHS[m - 1]} ${+n}, ${y}`, `${MONTHS[m - 1]} ${+n}`] }

function judge(p, scene, said = "") {
  const marks = scene.items.filter(i => i.tip != null && i.id && !i.id.startsWith('line/') && !i.id.startsWith('area/') && (i.k === 'rect' || i.k === 'dot' || i.k === 'path' || i.k === 'area'))
  const seen = new Map(), out = []
  for (const i of marks) { const t = scene.tips[i.tip]; if (t && !seen.has(i.id)) seen.set(i.id, [i, [t[0], ...t.slice(1).map(q => q[1])], t]) }
  // A long line has no dots of its own: its values are in what the pointer reads along it.
  if (p.spec.startsWith('line')) { const name = Object.fromEntries((scene.legend || []).map(l => [l.c, l.t])); let n = 0
    for (const c of scene.cross || []) for (const [x, when, vals] of c.stops) for (const [c1, who, said, y] of vals) seen.set('stop' + n++, [{ k: 'dot', x, y, id: when + ' ' + who }, [when, who, name[c1] || '', said], [when, who, said]]) }
  const all = [...seen.values()], pairs = [], used = new Set()
  const flat = [...p.want.values()].every(v => (p.ends ? v[0] === v[1] : v[0] === 0))
  if (!all.length) return flat ? [] : ['no marks']
  for (const [k, v] of p.want) {
    const names = k.split('|').map(n => (/^\d{4}-\d\d-\d\d$/.test(n) ? spoken(n).map(same) : [same(n)]))
    const hit = all.find(e => !used.has(e) && names.every(ns => e[1].some(w => ns.includes(same(w)))))
    if (!hit) { if (!(Math.abs(p.ends ? v[0] - v[1] : v[0]) < 1e-9)) out.push(`no mark for ${k} (${v.map(x => +x.toFixed(3))})`); continue }
    used.add(hit); pairs.push([v, hit[0]])
    const told = hit[1].flatMap(w => w.split(' to ')).map(number).filter(Boolean)
    for (const x of v) if (!told.some(n => near(n, x))) out.push(`${k}: is ${+x.toFixed(4)}, told ${JSON.stringify(hit[2]).slice(0, 170)}`)
  }
  // A cell with rows but no value says "missing", which is right.
  const extra = p.spec.startsWith('line') ? null : all.find(e => !used.has(e) && !e[1].includes('missing'))
  if (extra) { const e = extra; out.push(`a mark nobody asked for: ${JSON.stringify(e[2]).slice(0, 140)}`) }
  // Where they are: the drawn place has to be a straight line in the value.
  const straight = (pts, what, through0) => {
    if (pts.length < 2) return
    const lo = pts.reduce((a, b) => (b[0] < a[0] ? b : a)), hi = through0 ? [0, 0] : pts.reduce((a, b) => (b[0] > a[0] ? b : a))
    const far = through0 ? pts.reduce((a, b) => (Math.abs(b[0]) > Math.abs(a[0]) ? b : a)) : lo
    if (Math.abs(hi[0] - far[0]) < 1e-9) return
    const k = (hi[1] - far[1]) / (hi[0] - far[0])
    for (const [v, at, name] of pts) if (Math.abs(far[1] + (v - far[0]) * k - at) > 1.3) { out.push(`${what} of ${name} is drawn at ${at}, belongs at ${(far[1] + (v - far[0]) * k).toFixed(1)}`); return }
  }
  // Long names turn standing bars on their side; what is as long as the value is then their width.
  const rects = pairs.filter(([, i]) => i.k === 'rect').map(([, i]) => i)
  const turned = rects.length > 1 && (p.along === 'h' || p.ends === 'y') && rects.every(i => Math.abs(i.h - rects[0].h) < 0.2) && (rects.some(i => Math.abs(i.w - rects[0].w) > 0.2) || rects.every(i => Math.abs(i.x - rects[0].x) < 0.2) || said.includes("turned sideways"))
  if (turned) p = { ...p, along: p.along && 'w', ends: p.ends && 'x' }
  const byPanel = !p.panels
  if (p.along && byPanel) straight(pairs.filter(([, i]) => i.k === 'rect').map(([v, i]) => [Math.abs(v[0]), i[p.along] < 1.6 ? Math.abs(v[0]) * 0 + i[p.along] : i[p.along], i.id]).filter(q => q[1] > 3), 'length', true)
  if (p.ends && pairs.every(([, i]) => i.k === 'rect')) {
    const w = p.ends === 'x' ? 'w' : 'h', s = p.ends === 'x' ? 1 : -1
    const ends = pairs.filter(([v, i]) => i[w] > 3).flatMap(([v, i]) => { const a = s > 0 ? i.x : i.y + i.h, b = s > 0 ? i.x + i.w : i.y; return [[Math.min(...v), a, i.id], [Math.max(...v), b, i.id]] })
    straight(ends, 'an end')
  }
  if (p.single) for (const [q, a] of [[0, 'x'], [1, 'y']]) if (pairs.every(([, i]) => i.k === 'dot')) straight(pairs.map(([v, i]) => [v[q], i[a], i.id]), 'the ' + a)
  if (p.at && pairs.length && pairs.every(([, i]) => i.k === 'dot')) straight(pairs.map(([v, i]) => [v[0], i[p.at], i.id]), 'the ' + p.at)
  for (const [, i] of pairs) { const l = i.k === 'dot' ? [i.x, i.y, i.x, i.y] : i.k === 'rect' ? [i.x, i.y, i.x + i.w, i.y + i.h] : null; if (l && (l[0] < -2 || l[1] < -2 || l[2] > scene.w + 2 || l[3] > scene.h + 2)) { out.push(`${i.id} is off the page: ${l}`); break } }
  return out
}

// ---- Ask, compare, count.
const worse = [], bad = new Map(), refused = new Map(); let asked = 0, marks = 0, empty = 0
const end = Date.now() + secs * 1000
async function worker() {
  const run = spawn(EXE, ['mcp'], { env: { ...process.env, ETCH_NO_SWITCH: '1' }, stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true })
  let held = '', done; run.stdout.setEncoding('utf8')
  run.stdout.on('data', d => { held += d; if (held.endsWith('\n')) { const h = held; held = ''; done(JSON.parse(h)) } })
  run.on('exit', () => done && done(null))
  while (Date.now() < end) {
    const t = table()
    for (let i = 0; i < 25 && Date.now() < end; i++) {
      const p = picture(t); asked++
      const slow = setTimeout(() => run.kill(), 4000)
      const r = await new Promise(ok => { done = ok; run.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'redraw', arguments: { data: t.text, spec: p.spec } } }) + '\n') })
      clearTimeout(slow)
      if (!r) { bad.set('died|' + p.spec, [p.spec, 'Etch stopped, or had no answer after 4 seconds', t.text]); worse.push([p.spec, t.text]); return worker() }
      const pics = r.result?.structuredContent?.wide, said = JSON.stringify(r.result?.structuredContent?.check ?? '')
      if (said.includes('WRONG')) { if (p.rows > 1 && p.want.size && !/`mirror` puts/.test(said)) refused.set(p.spec.split(' ')[0] + said.replace(/[\d.]+/g, '').slice(12, 60), [p.spec, said.slice(0, 300)]); else empty++; continue }
      if (!pics) { if (p.rows < 2 || p.want.size < 1) empty++; else { const why = JSON.stringify(r.result?.content ?? r.error).slice(0, 220); refused.set(why.slice(20, 70), [p.spec, why]) } continue }
      marks += p.want.size
      const wrong = judge(p, pics[0].scene, said)
      if (wrong.length) { const kind = p.spec.split(' ')[0] + wrong[0].replace(/[\d.]+|"[^"]*"/g, '').slice(0, 24) + (p.spec.match(/[a-z]+\(/g) || []).join(''); if (!bad.has(kind) || bad.get(kind)[0].length > p.spec.length) bad.set(kind, [p.spec, wrong.length + ' off, first: ' + wrong[0], t.text]) }
    }
  }
  run.kill()
}
await Promise.all(Array.from({ length: workers }, worker))
console.log(`${asked} pictures, ${marks} values compared (seed ${first}); ${bad.size} kinds of wrong, ${refused.size} kinds of refusal, ${empty} empty`)
const list = [...bad.values()].sort((a, b) => a[0].length - b[0].length)
for (const [s, w] of list.slice(0, 25)) console.log('WRONG  ' + s + '\n       ' + w)
for (const [s, w] of [...refused.values()].slice(0, 8)) console.log('REFUSED ' + s + '\n       ' + w)
if (process.env.KEEP) for (const [i, [s, data]] of [...worse, ...list.map(l => [l[0], l[2]])].slice(0, 12).entries()) { await Bun.write(`${process.env.KEEP}${i}.csv`, data); await Bun.write(`${process.env.KEEP}${i}.txt`, s) }
process.exit(bad.size ? 1 : 0)
