// The parts of a page in the order they were written, on random pages: read across and then down, no part stands before an earlier one, at every width, and none is lost. `bun page/check/sweep_pages.mjs EXE [SEED] [--than=OLDER_EXE] [--keep]`; with an older program it says how much longer or shorter the pages are.
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const exe = process.argv[2]; let seed = parseInt(process.argv[3]) || 5
const than = process.argv.find(t => t.startsWith('--than='))?.slice(7), R = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = l => l[Math.floor(R() * l.length)]
const dir = join(tmpdir(), 'etch-sweep-pages-' + process.pid); mkdirSync(dir, { recursive: true })
const SHOPS = ['Amber yard', 'Bright gate', 'Copper field', 'Deep bridge', 'East mill', 'Far harbour', 'Green lane', 'High street', 'Inner court', 'Jade hill', 'Kings wharf', 'Long acre'], KINDS = ['Tea', 'Cake', 'Soup'], DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
const rows = ['shop,kind,day,month,old,late,n'], jobs = []
for (const shop of SHOPS) for (let m = 1; m < 9; m++) rows.push([shop, pick(KINDS), pick(DAYS), `2025-0${m}`, 10 + Math.floor(R() * 80), 10 + Math.floor(R() * 80), 5 + Math.floor(R() * 90)].join(','))
const file = join(dir, 'shops.csv'); writeFileSync(file, rows.join('\n') + '\n')
// Names that look like an order, a pair or a change, and some that don't.
const NAMES = ['Before the move', 'After the move', 'First things', 'Last things', 'What came next', 'The old shops', 'The new shops', 'Who leads', 'By month', 'Where it goes', 'The long tail', 'In short']
const some = () => `where shop in (${[...SHOPS].sort(() => R() - 0.5).slice(0, 2 + Math.floor(R() * 9)).map(t => `"${t}"`).join(', ')})`
const PARTS = [() => `bar y=shop x=sum(n) ${some()}`, () => 'bar x=kind y=sum(n)', () => 'line x=month y=sum(n)', () => 'line x=month y=sum(n) color=kind', () => 'cell x=month y=kind color=sum(n)', () => `dot x=avg(old),avg(late) y=shop ${some()}`, () => `bar x=min(n)..max(n) y=shop ${some()}`, () => '', () => '']
for (let i = 0; i < 150; i++) {
  const n = 2 + Math.floor(R() * 7), numbered = R() < 0.6, only = R() < 0.25, names = [...NAMES].sort(() => R() - 0.5), parts = []
  for (let k = 0; k < n; k++) { const mark = only ? '' : pick(PARTS)(), name = numbered ? `${k + 1}. ${names[k]}` : names[k]; parts.push([name, `part "${name}" "${pick(['Short and plain.', 'A line that says somewhat more than the others do about it.', 'By shop'])}"${mark ? '\n' + mark : ''}`]) }
  jobs.push({ names: parts.map(p => p[0]), spec: `"What the shops sold" "In eight months"\n${R() < 0.7 ? 'line x=month y=sum(n)\n' : ''}${parts.map(p => p[1]).join('\n')}` })
}
async function drawn(program, spec, to) {
  const p = Bun.spawn([program, file, spec, '-o', to, '--replace'], { env: { ...process.env, ETCH_NO_UPDATE: '1' }, stdout: 'pipe', stderr: 'pipe' }), said = await new Response(p.stdout).text(); await p.exited
  if (/^WRONG/m.test(said) || !said) return { said }
  // The page holds its scenes as JSON; the object that has "wide" is the one.
  const html = await Bun.file(to).text(), at = html.lastIndexOf('{', html.indexOf('"wide":[')); let deep = 0, i = at, quoted = false
  for (; i < html.length; i++) { const c = html[i]; if (quoted) { if (c === '\\') i++; else if (c === '"') quoted = false } else if (c === '"') quoted = true; else if (c === '{') deep++; else if (c === '}' && !--deep) break }
  return { said, all: JSON.parse(html.slice(at, i + 1)) }
}
const faults = [], todo = jobs.map((j, i) => [j, i]), longer = { wide: [], narrow: [] }; let seen = 0, across = 0
await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) { const [job, i] = todo.shift(), now = await drawn(exe, job.spec, join(dir, `p${i}.html`)), out = []
  if (!now.all) { faults.push([i, job, ['is refused | ' + now.said.slice(0, 240)]]); continue }
  for (const width of ['wide', 'middle', 'narrow', 'roomy']) { const scene = now.all[width]?.[0]?.scene ?? (width === 'roomy' ? now.all.roomy?.[0] : null); if (!scene) continue; seen++
    const spots = job.names.map(name => scene.items.find(t => t.k === 'text' && t.t === name)), lost = job.names.filter((_, k) => !spots[k]); if (lost.length) { out.push(`${width}: no heading ${lost}`); continue }
    if (spots.some((s, k) => k && Math.abs(s.y - spots[k - 1].y) < 2)) across++
    for (let k = 1; k < spots.length; k++) { const a = spots[k - 1], b = spots[k]; if (b.y < a.y - 2 || Math.abs(b.y - a.y) <= 2 && b.x <= a.x) out.push(`${width}: "${job.names[k]}" at ${b.x},${b.y} stands before "${job.names[k - 1]}" at ${a.x},${a.y}`) }
    for (const s of spots) if (s.x < -1 || s.y > scene.h || s.x > scene.w) out.push(`${width}: a heading is off the page`) }
  if (than) { const old = await drawn(than, job.spec, join(dir, `o${i}.html`)); for (const w of ['wide', 'narrow']) if (old.all?.[w]?.[0]) longer[w].push([now.all[w][0].scene.h / old.all[w][0].scene.h, i]) }
  if (out.length) faults.push([i, job, out]) } }))
faults.sort((a, b) => a[0] - b[0]); console.log(`${jobs.length} charts as pages of several parts, ${seen} layouts, ${across} with parts side by side, ${faults.length} at fault`)
for (const [i, j, l] of faults) { console.log(`[${i}] ${j.spec.replace(/\n/g, ' ;; ')}`); for (const x of l.slice(0, 3)) console.log('   ' + x) }
if (than) for (const w of ['wide', 'narrow']) { const l = longer[w].sort((a, b) => a[0] - b[0]); console.log(`${w}: height beside the older one: median ${l[l.length >> 1][0].toFixed(2)}, longest ${l.slice(-3).map(q => `${q[0].toFixed(2)} [${q[1]}]`).join(' ')}, shortest ${l[0][0].toFixed(2)}`) }
if (process.argv.includes('--keep')) console.log(dir); else rmSync(dir, { recursive: true, force: true })
