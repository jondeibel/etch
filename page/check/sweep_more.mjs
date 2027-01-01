// histograms, panels, tops, stacked areas, ranges, long lines and notes, against sums made here
import { writeFileSync, mkdirSync } from 'node:fs'
import { pic } from './sweep_pic.mjs'
const EXE = process.argv[2]; mkdirSync('out/check/sweep2', { recursive: true })
let seed = 11; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, int = (a, b) => a + Math.floor(rnd() * (b - a + 1))
const num = t => { const m = String(t).replace(/−/g, '-').match(/^(-?[\d,]*\.?\d+)([KM]?)$/); if (!m) return null; const k = { '': 1, K: 1e3, M: 1e6 }[m[2]], q = m[1].replace(/,/g, ''); return { v: +q * k, tol: 0.5 * 10 ** -(q.split('.')[1] || '').length * k * 1.02 + 1e-6 } }
const near = (t, w) => { const q = num(t); return !!q && Math.abs(q.v - w) <= q.tol }
const jobs = [], P = ['North', 'South', 'West'], iso = t => new Date(t).toISOString().slice(0, 10), DAY = 864e5
const add = (name, text, spec, check) => jobs.push({ name, text, spec, check })
const tipv = (t, re) => t.slice(1).find(q => re.test(q[0]))?.[1]
const marks = s => s.items.filter(i => i.id && i.tip != null && i.k !== 'path' && i.k !== 'area').map(i => [i, s.tips[i.tip]])
// histograms
for (const [tag, n, f] of [['ints', 60, () => int(0, 97)], ['small', 300, () => int(1, 9)], ['dec', 3000, () => +(12 + 6 * Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.28 * rnd())).toFixed(2)], ['big', 800, () => int(100, 9e4)], ['neg', 500, () => int(-50, 50)], ['share', 400, () => +(rnd()).toFixed(3)], ['skew', 2000, () => +(Math.exp(rnd() * 9)).toFixed(1)]]) for (const b of ['bin(v)', { ints: 'bin(v,7)', small: 'bin(v,1)', dec: 'bin(v,2.5)', big: 'bin(v,5000)', neg: 'bin(v,10)', share: 'bin(v,0.05)', skew: 'bin(v,500)' }[tag]]) for (const side of [0, 1]) for (const parts of [0, 1]) {
  const vs = Array.from({ length: n }, () => [f(), P[int(0, 2)]])
  add(`hist-${tag}-${b}-${side ? 'side' : 'up'}${parts ? '-parts' : ''}`, 'v,part\n' + vs.map(q => q.join()).join('\n') + '\n', `bar ${side ? 'y' : 'x'}=${b} ${side ? 'x' : 'y'}=count()${parts ? ' color=part' : ''}`, (s, said, say) => {
    let all = 0; const m = marks(s).filter(([i]) => i.k === 'rect'), len = i => side ? i.w : i.h, w = new Set(), seen = new Set(); let top = [0, 0]
    for (const [i, t] of m) { const c = tipv(t, /number of/i), r = tipv(t, /^V$/); const q = r?.match(/^(-?[\d,.]+[KM]?) to (-?[\d,.]+[KM]?)$/); if (!q) { const one = num(r); if (!one) { say('tip ' + JSON.stringify(t)); continue } const g = parts ? tipv(t, /part/i) : null, want = vs.filter(v => v[0] === one.v && (!g || v[1] === g)).length; if (!near(c, want)) say(`${r} says ${c}, is ${want}`); all += want; continue }
      const g = parts ? tipv(t, /part/i) : null, a = num(q[1]).v, z = num(q[2]).v, want = vs.filter(v => v[0] >= a && v[0] < z && (!g || v[1] === g)).length; if (seen.has(r + g)) say(r + ' twice'); seen.add(r + g); if (!near(c, want)) say(`${r} ${g || ''} says ${c}, is ${want}`); all += want; if (want > top[0]) top = [want, len(i)]; w.add(Math.round((side ? i.h : i.w))) }
    if (all !== n) say(`${all} rows in the bars of ${n}`); if (w.size > 2) say('bars of unlike width ' + [...w].join())
    const x = s.items.filter(i => i.k === 'rect' && i.id).sort((a, b) => side ? a.y - b.y : a.x - b.x); if (!parts) for (let k = 1; k < x.length; k++) if (side ? x[k].y < x[k - 1].y + x[k - 1].h - 0.7 : x[k].x < x[k - 1].x + x[k - 1].w - 0.7) { say('bars lie on each other'); break }
    // Where the bins end stand their numbers.
    for (const i of s.items) if (i.s === 'tick' && num(i.t) && (side ? i.a === 'end' : i.a === 'middle')) { const v = num(i.t).v, at = m.find(([, t]) => { const q = tipv(t, /^V$/)?.match(/^(-?[\d,.]+[KM]?) to/); return q && num(q[1]).v === v }); if (at) { const e = side ? at[0].y + at[0].h : at[0].x, p = side ? i.y - 4 : i.x; if (!/own/.test(said) && Math.abs(e - p) > 4 && p > 20 && p < s.w - 30) say(`tick ${i.t} at ${p}, its bin begins at ${e}`) } }
  })
}
// panels, tops, notes, ranges, areas, long lines
const names = 'Ash Birch Cedar Dogwood Elm Fir Ginkgo Hazel Ivy Juniper'.split(' ')
for (const n of [4, 10]) for (const axis of ['name', 'num', 'day', 'year']) {
  const keys = Array.from({ length: n }, (_, i) => axis === 'name' ? names[i] : axis === 'num' ? String(3 + i * 2) : axis === 'day' ? iso(Date.UTC(2025, 3, 26 + i)) : String(2012 + i)), col = axis === 'year' ? 'year' : 'spot', D = keys.flatMap(k => P.map(p => ({ k, p, v: int(4, 99) }))), text = `${col},part,amount\n` + D.map(d => `${d.k},${d.p},${d.v}`).join('\n') + '\n', tot = k => D.filter(d => d.k === k).reduce((a, d) => a + d.v, 0)
  const canon = t => { t = String(t).replace(/^(spot|year) /i, ''); const m = t.match(/^([A-Z][a-z]{2}) (\d+)(?:, (\d{4}))?$/); return m && axis === 'day' ? iso(Date.UTC(+(m[3] || 2025), 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(m[1]) / 3, +m[2])) : t }
  const cell = t => { const ks = [...t.slice(1).filter(q => /spot|year/i.test(q[0])).map(q => q[1]), t[0]].map(canon); return [ks.find(k => keys.includes(k)), P.find(p => t[0] === p || t.slice(1).some(q => q[1] === p)), t.slice(1).find(q => /amount/i.test(q[0]))?.[1]] }
  const right = (s, say, count) => { let c = 0; for (const [i, t] of marks(s)) { const [k, p, v] = cell(t); if (!k || !v) { say('tip ' + JSON.stringify(t)); continue } c++; const w = p ? D.find(d => d.k === k && d.p === p).v : tot(k); if (!near(v, w)) say(`${k} ${p || ''} says ${v}, is ${w}`) } if (count !== undefined && c !== count) say(`${c} marks for ${count}`) }
  for (const side of axis === 'num' ? [0] : [0, 1]) { const xy = (a, b) => side ? `y=${a} x=${b}` : `x=${a} y=${b}`, id = `${axis}-${n}-${side ? 'side' : 'up'}`
    add(`each-${id}`, text, `bar ${xy(col, 'amount')} each=part`, (s, said, say) => { right(s, say, D.length); const m = marks(s), r = m.map(([i, t]) => (side ? i.w : i.h) / D.find(d => d.k === cell(t)[0] && d.p === cell(t)[1]).v); if (Math.max(...r) - Math.min(...r) > 0.12) say('panels of unlike scale') })
    add(`eachline-${id}`, text, `line ${xy(col, 'amount')} each=part thick=2`, (s, said, say) => { if (!side && s.items.filter(i => i.k === 'path' && /^line/.test(i.id || '')).length !== 3) say('lines missing') })
    add(`top-${id}`, text, `bar ${xy(col, 'sum(amount)')} top 3 ${col} by sum(amount)`, (s, said, say) => { const best = [...keys].sort((a, b) => tot(b) - tot(a)), has = new Set(marks(s).map(([i, t]) => cell(t)[0])); right(s, say); if (tot(best[2]) !== tot(best[3]) && (best.slice(0, 3).some(k => !has.has(k)) || has.size !== 3)) say(`shows ${[...has]}, the top are ${best.slice(0, 3)}`) })
    add(`share-${id}`, text, `bar ${xy(col, 'share(sum(amount))')}`, (s, said, say) => { const all = D.reduce((a, d) => a + d.v, 0); for (const [i, t] of marks(s)) { const k = cell(t)[0], v = t.slice(1).map(q => q[1]).find(v => /%$/.test(v)); if (!v || !near(v.slice(0, -1), tot(k) / all * 100)) say(`${k} says ${v}, is ${(tot(k) / all * 100).toFixed(2)}`) } })
    for (const [m, spec, sum] of [['bar', `bar ${xy(col, 'sum(amount)')}`, 1], ['stack', `bar ${xy(col, 'amount')} color=part`, 1], ['dot', `dot ${xy(col, 'sum(amount)')}`, 1], ['line', `line ${xy(col, 'sum(amount)')}`, 1], ['cell', side ? `cell y=${col} x=part color=amount` : `cell x=${col} y=part color=amount`, 0]]) { const k = keys[int(0, n - 1)], g = m === 'cell' ? P[int(0, 2)] : null; if (side && m === 'line') continue
      add(`note-${m}-${id}`, text, `${spec}\nnote red "Here" where ${col}=${k}${g ? ` and part=${g}` : ''}`, (s, said, say) => { const l = said.split('\n').find(l => /^Note/.test(l)) || '', w = g ? D.find(d => d.k === k && d.p === g).v : tot(k), hit = (l.replace(/^Note[^:]*: /, '').match(/-?[\d,]+(?:\.\d+)?(?=[.;,)]|$)/g) || []); if (!hit.some(q => near(q, w))) say(`note on ${k} ${g || ''} (${w}): ${l}`) }) }
    if (!side) add(`area-${id}`, text, `area x=${col} y=amount color=part`, (s, said, say, p) => { const a = s.items.filter(i => i.k === 'area' && /^area/.test(i.id)); if (a.length !== 3) return say(a.length + ' areas'); for (const l of said.split('\n')) for (const m of l.matchAll(/(?:^Totals: |, )((?:[A-Z][a-z]+)|\d+) (\d+)(?=,|\.)/g)) if (/^Totals/.test(l) && keys.includes(m[1]) && !near(m[2], tot(m[1]))) say(`${m[0]}, is ${tot(m[1])}`) })
    add(`marks-${id}`, text, `bar ${xy(col, 'sum(amount)')} label=sum(amount)`, (s, said, say) => { for (const [i, t] of marks(s)) { const l = s.items.filter(q => q.k === 'text' && q.id === i.id && num(q.t)); if (l.length !== 1) say(`${cell(t)[0]} has ${l.length} figures`); else if (!near(l[0].t, tot(cell(t)[0]))) say(`${cell(t)[0]} is written ${l[0].t}`) } })
  }
}
for (const n of [300, 3000]) { const vs = Array.from({ length: n }, (_, i) => [iso(Date.UTC(2014, 0, 1) + i * DAY), int(5, 999)]), top = Math.max(...vs.map(v => v[1])), low = Math.min(...vs.map(v => v[1]))
  for (const m of ['line x=day y=v', 'line x=day y=v thick=1', 'area x=day y=v', 'dot x=day y=v', 'bar x=day y=v', 'bar x=month(day) y=max(v)']) add(`long-${n}-${m}`, 'day,v\n' + vs.map(v => v.join()).join('\n') + '\n', m, (s, said, say) => {
    const pk = said.match(/peak ([\d,]+)/); if (pk && !near(pk[1], top)) say(pk[0] + ', is ' + top)
    if (/^(dot|bar x=day)/.test(m)) { const c = marks(s).length; if (c !== n) say(`${c} marks for ${n}`) }
  }) }
let bad = 0, done = 0; const q = jobs.map((j, i) => [j, i]), out = []
await Promise.all(Array.from({ length: 8 }, async () => { while (q.length) { const [j, i] = q.shift(), f = 'out/check/sweep2/' + i; writeFileSync(f + '.csv', j.text); const p = Bun.spawn([EXE, f + '.csv', j.spec, '-o', f + '.html', '--replace'], { env: { ...process.env, ETCH_NO_UPDATE: '1' }, stdout: 'pipe', stderr: 'pipe' }), said = await new Response(p.stdout).text(); await p.exited; const b = [], say = s => { if (b.length < 4) b.push(s) }
  if (/^WRONG/m.test(said)) say(said.split('\n').slice(0, 3).join(' / ')); else try { const h = pic(f + '.html'); for (const w of ['wide', 'narrow']) j.check(h[w][0].scene, said, x => say(w + ': ' + x), h) } catch (e) { say('CRASH ' + String(e).slice(0, 150)) }
  done++; if (b.length) out.push(`[${i}] ${j.name}: ${j.spec.replace(/\n/g, ' / ')}\n   ${b.join('\n   ')}`) } }))
console.log(`${done} charts, ${out.length} to look at`); console.log(out.sort().join('\n'))
