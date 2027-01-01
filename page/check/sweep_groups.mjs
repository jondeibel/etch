// Ranks, shares, running totals and changes over several groups, cents, titles over plain years and gaps, on random tables, against sums of its own. `bun page/check/sweep_groups.mjs EXE [SEED]`
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { same } from './says_truth.mjs'
const exe = process.argv[2]; let seed = +(process.argv[3] || 5); const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, dir = join(tmpdir(), 'etch-sweep-groups-' + process.pid); mkdirSync(dir, { recursive: true })
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], NAMES = ['Mill', 'Hill', 'Lake', 'Fern', 'Moss'], sum = l => l.reduce((a, b) => a + b, 0), when = i => `${MON[i % 12]} ${2023 + Math.floor(i / 12)}`, iso = i => `${2023 + Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`
const jobs = [], add = (text, spec, read) => jobs.push({ text, spec, read })
/** The figures of `Every value (…): Mill: Jan 2023 3, Feb 2023 1; Hill: …` as a map from "Mill|Jan 2023" to what is written. */
function values(said, names) { const l = said.split('\n').find(x => /^Every value \(/.test(x))?.replace(/ \(\d+ rows\)/g, ''); if (!l) return null; const out = new Map(), body = l.replace(/\.\s*$/, '').replace(/^Every value \(.*?\): /, '')
  for (const run of body.split('; ')) { const m = run.match(/^([^:]+): (.*)$/); if (!m && names > 1) return null; for (const q of (m ? m[2] : run).split(', ')) { const p = q.match(/^(.*) (\S+)$/); if (!p) return null; out.set((m ? m[1] : '') + '|' + p[1], p[2]) } } return out }
const against = (want, names = 2) => (said, bad) => { const got = values(said, names); if (!got) return bad('tells no values', said.slice(0, 200)); for (const [k, v] of want) { const s = got.get(k) ?? got.get(k.split('|').reverse().join('|')); if (v === null) { if (s !== undefined && s !== '–') bad(`${k} has no value`, s) } else if (s === undefined) bad(`leaves out ${k}, ${v}`, ''); else if (!same(s, v) && !(s.endsWith('%') && Math.abs(parseFloat(s.replace(/,/g, '')) - v) < 0.51)) bad(`${k} is ${v}`, s) } }

for (let r = 0; r < 24; r++) {
  const n = 2 + r % 4, m = 3 + Math.floor(R() * 5), per = r % 3 === 2 ? 2 : 1, gaps = r % 2 === 1, rows = []
  for (let i = 0; i < m; i++) for (const w of NAMES.slice(0, n)) { if (gaps && i > 0 && R() < 0.15) continue; for (let k = 0; k < per; k++) rows.push({ i, w, v: 1 + Math.floor(R() * 900) }) }
  rows.sort(() => R() - 0.5); const text = 'month,town,sales\n' + rows.map(x => `${iso(x.i)},${x.w},${x.v}`).join('\n') + '\n', S = per > 1 ? 'sum(sales)' : 'sales'
  const at = new Map(); for (const x of rows) at.set(`${x.w}|${x.i}`, (at.get(`${x.w}|${x.i}`) ?? 0) + x.v)
  const spots = [...at].map(([k, v]) => { const [w, i] = k.split('|'); return { w, i: +i, v } }), run = w => spots.filter(q => q.w === w).sort((a, b) => a.i - b.i), beside = q => spots.filter(p => p.i === q.i), each = f => new Map(spots.map(q => [`${q.w}|${when(q.i)}`, f(q)]))
  const rank = each(q => 1 + beside(q).filter(p => p.v > q.v).length), share = each(q => q.v / sum(beside(q).map(p => p.v)) * 100), cum = each(q => sum(run(q.w).filter(p => p.i <= q.i).map(p => p.v))), change = each(q => (q.v / run(q.w)[0].v - 1) * 100)
  for (const [f, want] of [['rank', rank], ['share', share], ['cum', cum], ['change', change]]) {
    if (f !== 'share') add(text, `line x=month y=${f}(${S}) color=town`, against(want)); else add(text, `area x=month y=share(${S}) color=town`, against(want))
    add(text, `cell x=month y=town color=${f}(${S})`, against(want))
    if (f !== 'share') add(text, `line x=month y=${f}(${S}) by=town`, against(want)) }
  // Every row by itself, where several share a spot, has to come to the same as their sum.
  if (per > 1) for (const [f, want] of [['rank', rank], ['cum', cum]]) add(text, `line x=month y=${f}(sales) color=town`, against(want))
  // Totals: the share is of everything, also when only the top is shown.
  const tot = new Map(NAMES.slice(0, n).map(w => [w, sum(run(w).map(p => p.v))])), all = sum([...tot.values()]), top = [...tot].sort((a, b) => b[1] - a[1])
  if (n > 2 && top[1][1] !== top[2][1] && top[0][1] !== top[1][1]) add(text, `bar y=town x=share(sum(sales)) top 2 town by sum(sales)`, (said, bad) => { const got = values(said, 1) ?? new Map(), l = said.split('\n').find(x => /highest at/.test(x)) || ''; const q = l.match(/ (\w+) is highest at ([\d.]+%)/) || l.match(/(\w+) is highest at ([\d.]+%)/); if (!q || q[1] !== top[0][0] || !same(q[2], top[0][1] / all * 100)) bad(`${top[0][0]} has ${top[0][1] / all * 100}%`, l || said.slice(0, 200)); for (const [w, v] of top.slice(0, 2)) { const s = got.get('|' + w); if (s && !same(s, v / all * 100)) bad(`${w} has ${v / all * 100}%`, s) } })
  add(text, `bar y=town x=1-share(sum(sales))`, (said, bad) => { const got = values(said, 1); for (const [w, v] of tot) { const s = got?.get('|' + w); if (s && !same(s, 100 - v / all * 100)) bad(`${w} leaves ${100 - v / all * 100}%`, s) } })
}
// Amounts of money next to a whole one: what isn't whole never looks it.
for (let r = 0; r < 12; r++) { const vs = [0, 1, 2, 3].map(k => +(100 + Math.floor(R() * 890) + [0.01, 0.02, 0.04, 0.95, 0.97, 0.99, 0.5, 0][Math.floor(R() * 8)]).toFixed(2)), text = 'shop,price\n' + vs.map((v, k) => `${NAMES[k]},$${v.toFixed(2)}`).join('\n') + '\n'
  add(text, 'bar y=shop x=price', (said, bad) => { for (const q of said.matchAll(/\$([\d,]+(?:\.\d+)?)/g)) { const x = +q[1].replace(/,/g, ''); if (x < 1000 && Number.isInteger(x) && !q[1].includes('.') && !vs.includes(x) && Math.abs(sum(vs) - x) > 1e-9) bad(`no price is exactly ${q[0]}: ${vs}`, said.split('\n').find(l => l.includes(q[0]))) } }) }
// Titles over years that are plain numbers.
for (let r = 0; r < 12; r++) { const rows = NAMES.slice(0, 3).map(w => [0, 1, 2, 3].map(() => 100 + Math.floor(R() * 900))), by = rows.map(l => l[3] - l[0]), hi = Math.max(...by), text = 'year,town,rent\n' + rows.flatMap((l, k) => l.map((v, i) => `${2019 + i},${NAMES[k]},${v}`)).join('\n') + '\n'; if (hi <= 0 || by.filter(x => x === hi).length > 1) continue
  NAMES.slice(0, 3).forEach((w, k) => add(text, `"${w} gained the most"\nline x=year y=rent color=town`, (said, bad) => { const warned = /Look: .*gained (the most|more)/.test(said); if (warned === (by[k] === hi)) bad(warned ? 'doubts a title that holds' : `lets a wrong title stand, ${by}`, w) })) }
// Lines with regular readings break where some are missing and nowhere else.
const DAY = 864e5, day = t => new Date(t).toISOString().slice(0, 10), said_day = t => { const d = new Date(t); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}` }
for (let r = 0; r < 40; r++) { const kind = ['day', 'week', 'month', 'office', 'uneven'][r % 5], n = 30 + Math.floor(R() * 40), t0 = Date.UTC(2023, 0, 2), out = new Set(); if (kind !== 'uneven' && r % 10 > 4) for (let k = 0; k < 1 + r % 3; k++) { const a = 3 + Math.floor(R() * (n - 8)), w = kind === 'office' ? 7 : 1 + Math.floor(R() * 3); for (let j = 0; j < w; j++) if (a + j < n - 2) out.add(a + j) }
  let t = t0; const ts = [...Array(n).keys()].map(i => kind === 'day' || kind === 'office' ? t0 + i * DAY : kind === 'week' ? t0 + i * 7 * DAY : kind === 'month' ? Date.UTC(2020, i, 1) : (t += DAY * (1 + Math.floor(R() * 14)))).filter((x, i) => !out.has(i) && !(kind === 'office' && [0, 6].includes(new Date(x).getUTCDay())))
  const text = 'date,level\n' + ts.map(x => `${kind === 'month' ? day(x).slice(0, 7) : day(x)},${10 + Math.floor(R() * 50)}`).join('\n') + '\n', far = { day: 1.5, week: 10, month: 40, office: 6, uneven: 1e9 }[kind] * DAY, holes = ts.slice(1).map((x, i) => [ts[i], x]).filter(([a, b]) => b - a > far)
  for (const mark of ['line', 'area']) add(text, `${mark} x=date y=level`, (said, bad, html) => { const l = said.split('\n').find(x => /nothing was measured between/.test(x)) || '', w = x => kind === 'month' ? `${MON[new Date(x).getUTCMonth()]} ${new Date(x).getUTCFullYear()}` : said_day(x)
    if (!holes.length !== !l) bad(`${kind}: ${holes.length} holes`, l); else if (holes.length) { if (holes.slice(0, 3).some(([a, b]) => !l.includes(`between ${w(a)} and ${w(b)}`))) bad(`${kind}: the holes are ${holes.map(h => h.map(w).join(' to ')).join(', ')}`, l) }
    const d = [...html.split('"narrow"')[0].matchAll(/"k":"path","d":(\d+|"[^"]*")[^}]*"id":"line\//g)][0]; if (d) { const p = d[1][0] === '"' ? d[1] : ''; if (p && (p.match(/M/g) || []).length !== holes.length + 1) bad(`${kind}: ${holes.length} holes, and the line has ${(p.match(/M/g) || []).length} pieces`, '') } })
  // A running total stays as it was over a hole, and says so; the line has one piece.
  add(text, 'line x=date y=cum(level)', (said, bad, html) => { const l = said.split('\n').find(x => /stays level there/.test(x)); if (!holes.length !== !l) bad(`${kind}: a running total over ${holes.length} holes`, said.slice(0, 300)); if (/breaks? there/.test(said)) bad('a running total never breaks', said.slice(0, 300))
    const p = html.split('"narrow"')[0].match(/"k":"path","d":"([^"]*)"[^}]*"id":"line\//); if (p && p[1].split('M').length !== 2) bad(`a running total in ${p[1].split('M').length - 1} pieces`, p[1].slice(0, 200)) })
  // Its bars stand on at the same height, one for every time that should be there.
  if (kind !== 'uneven' && n < 48) { const full = [...Array(n).keys()].map(i => kind === 'month' ? Date.UTC(2020, i, 1) : t0 + i * (kind === 'week' ? 7 : 1) * DAY).filter(x => x <= ts.at(-1) && !(kind === 'office' && [0, 6].includes(new Date(x).getUTCDay()))), w = x => kind === 'month' ? `${MON[new Date(x).getUTCMonth()]} ${new Date(x).getUTCFullYear()}` : said_day(x), lost = full.filter(x => !ts.includes(x))
    add(text, 'bar x=date y=cum(level)', (said, bad, html) => { const l = said.split('\n').find(x => /stays level where nothing adds to it/.test(x)) || ''; if (!lost.length !== !l || lost.slice(0, 3).some(x => !l.includes(w(x)))) bad(`${kind}: nothing on ${lost.map(w).join(', ')}`, l || said.slice(0, 300))
      const at = [...html.split('"narrow"')[0].matchAll(/"id":"bar\/0\/([^"]*)"/g)].length; if (at && at !== full.length) bad(`${kind}: ${full.length} times and ${at} bars`, '') }) }
  // What a filter takes out was measured all the same.
  if (!holes.length && kind !== 'uneven' && kind !== 'office') { const level = text.trim().split('\n').slice(1).map(q => +q.split(',')[1]), least = Math.min(...level.slice(1, -1)), inside = level.slice(1, -1).includes(least) && level[0] > least && level.at(-1) > least; if (inside) add(text, `line x=date y=level where level>${least}`, (said, bad) => {
    if (/nothing was measured/.test(said)) bad('says that nothing was measured where the filter took something out', said.slice(0, 300)); const l = said.split('\n').find(x => /the filter leaves out what was read between/.test(x)), k = level.indexOf(least); if (!l) bad('does not say what the filter left out', said.slice(0, 300)) }) } }

const faults = [], q = jobs.map((j, i) => [j, i]); await Promise.all(Array.from({ length: 10 }, async () => { while (q.length) { const [{ text, spec, read }, i] = q.shift(), f = join(dir, 't' + i); writeFileSync(f + '.csv', text)
  const p = Bun.spawn([exe, f + '.csv', spec, '-o', f + '.html', '--replace'], { env: { ...process.env, ETCH_NO_UPDATE: '1' }, stdout: 'pipe', stderr: 'pipe' }), said = (await new Response(p.stdout).text()).replace(/\r/g, ''); await p.exited
  const out = [], bad = (why, what) => out.push(`${why} | ${String(what).slice(0, 230)}`); if (/^WRONG/m.test(said) || !said) bad('is refused', said.slice(0, 200)); else read(said, bad, await Bun.file(f + '.html').text()); if (out.length) faults.push([i, spec, out]) } }))
faults.sort((a, b) => a[0] - b[0]); console.log(`${jobs.length} charts of groups, ${faults.length} at fault`); for (const [i, s, l] of faults) { console.log(`[${i}] ${s.replace(/\n/g, ' ;; ')}`); for (const x of l.slice(0, 3)) console.log('   ' + x) }
if (process.argv.includes('--keep')) console.log(dir); else rmSync(dir, { recursive: true, force: true })
