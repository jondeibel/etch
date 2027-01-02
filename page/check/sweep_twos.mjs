// Rows with two values each, on random tables: the figures beside them, the change, the counts over the groups, the order and the first name, against the calculator in reckon.mjs, at both widths. `bun page/check/sweep_twos.mjs EXE [SEED]`
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { figure, tables } from './reckon.mjs'
const exe = process.argv[2]; let seed = parseInt(process.argv[3]) || 9
const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = l => l[Math.floor(R() * l.length)]
const dir = join(tmpdir(), 'etch-sweep-twos-' + process.pid); mkdirSync(dir, { recursive: true })
const A = ['Amber', 'Bright', 'Copper', 'Deep', 'East', 'Far', 'Green', 'High'], B = ['yard', 'gate', 'field', 'bridge', 'harbour and the old market square'], KINDS = ['Clay', 'Sand', 'Peat', 'Chalk']
const jobs = []

for (let r = 0; r < 260; r++) {
  const many = pick([3, 4, 6, 9, 14, 25, 40]), long = R() < 0.2, deep = pick([0, 0, 1, 2]), size = pick([1, 10, 100, 1000, 40000]), below = R() < 0.3, gaps = R() < 0.35, grouped = many > 5 && R() < 0.4
  const names = []; for (const b of long ? B : [...B.slice(0, 4), 'mill']) for (const a of A) names.push(`${a} ${b}`)
  names.sort(() => R() - 0.5); names.length = Math.min(names.length, many)
  const num = () => +((R() - (below ? 0.5 : 0)) * size + (below ? 0 : size / 20)).toFixed(deep), kind = names.map(() => pick(KINDS))
  const shape = pick(['wide', 'wide', 'long', 'sums', 'range', 'arrow', 'years', 'ends', 'points', 'tested']), run = ['ends', 'points'].includes(shape), [was, now] = shape === 'years' ? ['2024', '2025'] : pick([['before', 'now'], ['then', 'now'], ['before', 'after']]), rows = []
  names.forEach((name, k) => { let a = num(), b = R() < 0.08 ? a : num(); const lost = gaps && k > 1 && R() < 0.2 ? pick(['a', 'b']) : ''
    if (['wide', 'range', 'arrow'].includes(shape)) rows.push({ name, kind: kind[k], [was]: lost === 'a' ? '' : a, [now]: lost === 'b' ? '' : b })
    else if (run) { const n = 1 + Math.floor(R() * 4); for (let i = 0; i < n; i++) rows.push({ name, kind: kind[k], day: `2025-0${i + 1}-10`, v: i ? i === n - 1 ? b : num() : a }) }
    else for (const [when, v] of [[was, a], [now, b]]) { if (lost === (when === was ? 'a' : 'b')) continue; for (let i = 0; i < (shape === 'sums' || shape === 'tested' ? 1 + Math.floor(R() * 3) : 1); i++) rows.push({ name, kind: kind[k], when: when[0].toUpperCase() + when.slice(1), v: i ? num() : v, open: pick(['yes', 'yes', 'no']) }) } })
  const cols = Object.keys(rows[0]), text = cols.join(',') + '\n' + rows.map(q => cols.map(c => q[c]).join(',')).join('\n') + '\n'
  const db = tables({ rows }), told = R() < 0.5, order = R() < 0.25 ? ' sort=name' : '', each = grouped ? ' each=kind' : '', only = (shape === 'sums' || shape === 'tested') && R() < 0.5 ? ' where open=yes' : ''
  // A sum with a test of its own, beside the one of the picture or with both in one.
  const more = shape === 'tested' && !only && R() < 0.5 ? ' and open=yes' : '', own = q => `sum(v where when=${q[0].toUpperCase() + q.slice(1)}${more})`
  const mark = shape === 'wide' ? `dot x=${was},${now}` : shape === 'range' ? `bar x=${was}..${now}` : shape === 'arrow' ? `arrow x=${was}..${now}` : shape === 'ends' ? 'bar x=first(v)..last(v)' : shape === 'points' ? 'dot x=first(v),last(v)' : shape === 'tested' ? `dot x=${own(was)},${own(now)}` : `dot x=${shape === 'sums' ? 'sum(v)' : 'v'} color=when`
  const kept = only ? rows.filter(q => q.open === 'yes') : rows, W = t => t[0].toUpperCase() + t.slice(1)
  const at = (name, when) => { if (run) { const l = kept.filter(q => q.name === name); return figure(when === was ? 'first(v)' : 'last(v)', db, 'rows', l).find(x => x !== null) ?? null } if (shape === 'tested') { const l = kept.filter(q => q.name === name); if (!l.length) return null; const v = figure(own(when), db, 'rows', l); return v.find(x => x !== null) ?? null } const mine = kept.filter(q => q.name === name && (q.when === undefined || q.when === W(when))); if (!mine.length) return null; const l = figure(q0(shape, when), db, 'rows', mine), v = l.find(x => x !== null); return v === undefined || mine.every(q => q.when === undefined && q[when] === '') ? null : v }
  const want = names.map((name, k) => ({ name, kind: kind[k], a: at(name, was), b: at(name, now) })).filter(q => q.a !== null || q.b !== null)
  jobs.push({ text, spec: `"${told ? 'Which of them grew' : 'The two readings'}" "Tons"\n${mark} y=name${each}${order}${only}\nfoot "From {first(name)} to {last(name)}."`, want, grouped, told, order })
}
function q0(shape, when) { return shape === 'sums' || shape === 'long' || shape === 'years' ? 'sum(v)' : `sum(${when})` }

const num = t => { const m = t.replace(/−/g, '-').replace(/,/g, '').match(/^([+-]?)(\d+(?:\.(\d+))?)$/); return m ? { v: +(m[1] === '-' ? -m[2] : m[2]), d: (m[3] || '').length, sign: m[1] } : null }
const near = (q, v) => q && Math.abs(q.v - v) <= 0.5 * 10 ** -q.d + 1e-6 * Math.max(1, Math.abs(v)) && (v === 0 || !q.v || Math.sign(q.v) === Math.sign(v))
/** The words of one drawing, each with its place. */
const words = t => [...t.matchAll(/\{"k":"text",("(?:[^"\\]|\\.)*"|[^}"])*\}/g)].map(m => JSON.parse(m[0]))
function read(job, scene, said, bad) {
  const all = words(scene), spot = new Map(), { want } = job
  for (const q of want) { const l = all.filter(t => t.t === q.name || t.t.length > 6 && q.name.startsWith(t.t.replace(/…$/, '').trim()) && !want.some(o => o !== q && o.name.startsWith(t.t.replace(/…$/, '').trim()))); if (l.length) spot.set(q.name, l[0]) }
  if (spot.size !== want.length) return bad(`${want.length} rows and ${spot.size} names`, want.filter(q => !spot.has(q.name)).map(q => q.name))
  const both = want.filter(q => q.a !== null && q.b !== null)
  if (both.length * 2 < want.length || !both.length) return
  let deep = 0, told = 0
  for (const q of want) { const s = spot.get(q.name), below = all.find(t => t.t.includes(' → ') && Math.abs(t.y - s.y - 17.5) < 2), at = below && !all.some(t => t.t.includes(' → ') && Math.abs(t.y - s.y) < 9) ? below.y : s.y, line = all.filter(t => t !== s && Math.abs(t.y - at) < 9), pair = line.find(t => t.t.includes(' → '))
    if (!pair) { bad(`${q.name} has no figures`, line.map(t => t.t)); continue }
    const [a, b] = pair.t.split(' → '); told++
    for (const [t, v] of [[a, q.a], [b, q.b]]) if (v === null ? t !== 'n/a' : !near(num(t), v)) bad(`${q.name} is ${q.a} and ${q.b}`, pair.t)
    const by = line.filter(t => t !== pair && num(t.t)); if (q.a === null || q.b === null) { if (by.length) bad(`${q.name} has one value and still a change`, by[0].t); continue }
    if (by.length !== 1) { bad(`${q.name} changed by ${q.b - q.a}`, line.map(t => t.t)); continue }
    const n = num(by[0].t); deep = Math.max(deep, n.d); if (!near(n, q.b - q.a) || n.v !== 0 && n.sign !== (q.b > q.a ? '+' : '-')) bad(`${q.name} changed by ${q.b - q.a}`, by[0].t) }
  const down = [...want].sort((p, q) => spot.get(p.name).y - spot.get(q.name).y), flat = v => +v.toFixed(deep) === 0
  if (job.grouped) for (const g of new Set(want.map(q => q.kind))) { const mine = want.filter(q => q.kind === g), full = mine.filter(q => q.a !== null && q.b !== null), n = f => full.filter(f).length
    const up = n(q => q.b > q.a && !flat(q.b - q.a)), less = n(q => q.b < q.a && !flat(q.b - q.a)), same = n(q => flat(q.b - q.a)), open = mine.length - full.length, t = [up && `${up} up`, less && `${less} down`, same && `${same} the same`, open && `${open} missing a value`].filter(Boolean).join(', ')
    const head = all.find(x => x.t === g); if (!head) { bad(`no heading for ${g}`, ''); continue }
    if (!all.some(x => x.t === t && Math.abs(x.y - head.y) < 9)) bad(`${g}: ${t}`, all.filter(x => Math.abs(x.y - head.y) < 9).map(x => x.t)) }
  // The order: by change where the title is about it, by name where that was asked for.
  const groups = []; for (const q of down) { if (!job.grouped) q.g = 0; else q.g = q.kind; if (groups.at(-1)?.g === q.g) groups.at(-1).l.push(q); else groups.push({ g: q.g, l: [q] }) }
  if (groups.length !== new Set(down.map(q => q.g)).size) bad('a group is torn apart', down.map(q => q.g))
  for (const { l } of groups) { if (job.order) { if (l.some((q, i) => i && l[i - 1].name > q.name)) bad('not in the order of the names', l.map(q => q.name)) }
    else if (job.told && want.length > 2) { const c = l.map(q => q.a === null || q.b === null ? -Infinity : q.b - q.a); if (c.some((v, i) => i && c[i - 1] < v - 1e-9)) bad('not in the order of the change', c) } }
  if (job.told && !job.order && job.grouped && want.length > 2) { const c = groups.map(({ l }) => { const f = l.filter(q => q.a !== null && q.b !== null); return f.length ? f.reduce((n, q) => n + q.b - q.a, 0) / f.length : -Infinity }); if (c.some((v, i) => i && c[i - 1] < v - 1e-9)) bad('the groups are not in the order of their change', c) }
  const foot = all.filter(t => t.y > spot.get(down.at(-1).name).y).map(t => t.t).join(' '), line = `From ${down[0].name} to ${down.at(-1).name}.`; if (!foot.includes(line)) bad(line, foot.slice(-160))
}

const faults = [], todo = jobs.map((j, i) => [j, i]); let figures = 0
await Promise.all(Array.from({ length: 8 }, async () => { while (todo.length) { const [job, i] = todo.shift(), f = join(dir, 't' + i); writeFileSync(f + '.csv', job.text)
  const p = Bun.spawn([exe, f + '.csv', job.spec, '-o', f + '.html', '--replace'], { env: { ...process.env, ETCH_NO_UPDATE: '1' }, stdout: 'pipe', stderr: 'pipe' }), said = (await new Response(p.stdout).text()).replace(/\r/g, ''); await p.exited
  const out = []; if (/^WRONG/m.test(said) || !said) out.push('is refused | ' + said.slice(0, 200))
  else { const html = await Bun.file(f + '.html').text(), cut = html.split('"items":[').slice(1), wide = cut[0], slim = html.split('"narrow"')[1] || ''; figures += job.want.length
    read(job, wide, said, (why, what) => out.push(`${why} | ${String(what).slice(0, 230)}`)); if (slim) read(job, slim.split('"items":[')[1] || '', said, (why, what) => out.push(`phone: ${why} | ${String(what).slice(0, 230)}`)) }
  if (out.length) faults.push([i, job.spec, out]) } }))
faults.sort((a, b) => a[0] - b[0]); console.log(`${jobs.length} charts of rows with two values, ${faults.length} at fault`)
for (const [i, s, l] of faults) { console.log(`[${i}] ${s.replace(/\n/g, ' ;; ')}`); for (const x of l.slice(0, 3)) console.log('   ' + x) }
if (process.argv.includes('--keep')) console.log(dir); else rmSync(dir, { recursive: true, force: true })
