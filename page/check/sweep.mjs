// `bun page/check/sweep.mjs EXE` : draws thousands of ordinary charts and checks that every row is in the picture and every figure matches sums made here.
// Run it once at the end of a batch. What the check itself misreads is listed in sweep_known.txt; only what isn't there counts. `--learn` writes that list anew: read every line that is added to it first.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = f => fileURLToPath(new URL(f, import.meta.url)), exe = process.argv[2], learn = process.argv.includes('--learn')
if (!exe) { console.log('bun page/check/sweep.mjs EXE [--learn]'); process.exit(2) }
const runs = await Promise.all(['sweep_charts.mjs', 'sweep_more.mjs', 'sweep_time.mjs', 'sweep_says.mjs', 'sweep_groups.mjs', 'sweep_twos.mjs', 'sweep_pages.mjs', 'sweep_rule.mjs', 'sweep_where.mjs', 'sweep_any.mjs'].map(async f => { const p = Bun.spawn(['bun', here(f), exe], { cwd: here('../..'), stdout: 'pipe', stderr: 'inherit' }), t = await new Response(p.stdout).text(); return { code: await p.exited, t } }))
const found = [], count = runs.reduce((n, r) => n + +(r.t.match(/^(\d+) charts/)?.[1] || 0), 0)
for (const r of runs) { let chart = ''; for (const l of r.t.split('\n')) { if (l.startsWith('[')) chart = l.replace(/^\[\d+\] /, ''); else if (l.startsWith('   ') && l.trim()) found.push(chart + ' | ' + l.trim()) } }
if (learn) { writeFileSync(here('sweep_known.txt'), [...new Set(found)].sort().join('\n') + '\n'); console.log(`${count} charts, ${found.length} lines learned`); process.exit(0) }
const known = new Set(existsSync(here('sweep_known.txt')) ? readFileSync(here('sweep_known.txt'), 'utf8').split(/\r?\n/) : []), fresh = [...new Set(found)].filter(l => !known.has(l))
for (const l of fresh.slice(0, 400)) console.log('FAIL  ' + l)
const broken = runs.some(r => r.code) || count < 1500
console.log(broken ? `the sweep itself broke after ${count} charts` : `${count} charts, ${fresh.length} new faults, ${found.length} known misreadings`)
process.exit(fresh.length || broken ? 1 : 0)
