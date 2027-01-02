// Draws the same pictures with Etch and other short chart and diagram languages, one cold command each.
//   TOOLS=folder node bench/run.mjs draw   every picture once, to out/bench, with token counts
//   TOOLS=folder node bench/run.mjs time   three timed runs of each, one at a time, shuffled
// bench/README.md says what has to be in TOOLS.
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\\/g, '/'), T = process.env.TOOLS.replace(/\\/g, '/')
const work = root + 'out/bench/', python = T + '/py/Scripts/python.exe'
mkdirSync(work, { recursive: true })
const DATA = { bars: 'movies.json', lines: 'stocks.csv', bubbles: 'gapminder.json', heat: 'seattle-weather.csv', hists: 'penguins.json', treemap: 'flare.json', network: 'miserables.json', large: 'large.csv', crash: 'stocks.csv', ring: 'seattle-weather.csv', flame: 'stacks.txt' }
for (const f of Object.values(DATA)) if (f !== 'large.csv') copyFileSync(root + (existsSync(root + 'gallery/data/' + f) ? 'gallery/data/' : 'gallery/made/') + f, work + f)
if (!existsSync(work + 'large.csv')) {
  const cities = ['Lima', 'Oslo', 'Cairo', 'Perth', 'Quito']
  let s = 'date,city,temp\n', r = 1
  for (let i = 0; i < 200000; i++) { r = (r * 48271) % 2147483647; const d = new Date(Date.UTC(2025, 0, 1 + (i % 365))); s += `${d.toISOString().slice(0, 10)},${cities[r % 5]},${(10 + (r % 5) * 4 + 8 * Math.sin(i % 365 / 58) + (r % 100) / 20).toFixed(2)}\n` }
  writeFileSync(work + 'large.csv', s)
}
const PY = {
  altair: ['import altair as alt\nimport pandas as pd\n', '\nchart.save("OUT.html")\n', 'html'],
  plotly: ['import plotly.express as px\nimport pandas as pd\n', '\nchart.write_html("OUT.html")\n', 'html'],
  seaborn: ['import seaborn as sns\nimport pandas as pd\nimport matplotlib.pyplot as plt\n', '\nplt.savefig("OUT.svg")\n', 'svg'],
  plotnine: ['from plotnine import *\nimport pandas as pd\n', '\nchart.save("OUT.svg", verbose=False)\n', 'svg'],
}
const JS = `import * as Plot from "@observablehq/plot"\nimport { JSDOM } from "jsdom"\nimport { csvParse, autoType } from "d3"\nimport { readFileSync, writeFileSync } from "node:fs"\nconst { window } = new JSDOM("")\nObject.assign(globalThis, { window, document: window.document, Node: window.Node })\nconst json = f => JSON.parse(readFileSync(f, "utf8")), csv = f => csvParse(readFileSync(f, "utf8"), autoType)\n`

/** Everything needed to draw one picture: the text a person writes, the full program and the command. */
function job(task, file) {
  const tool = file.split('.')[0], name = `${task}-${tool}`, text = readFileSync(`${root}bench/specs/${task}/${file}`, 'utf8').replace(/\r/g, '').trimEnd()
  const j = (ext, cmd, args, spec = text, whole = text) => ({ task, tool, name, spec, whole, cmd, args, out: `${work}${name}.${ext}` })
  const put = (ext, s) => { writeFileSync(`${work}${name}.src.${ext}`, s); return `${name}.src.${ext}` }
  if (tool === 'etch') {
    const [a, b] = text.split('====').map(s => s.trim()), data = DATA[task] || a, spec = DATA[task] ? a : b || ''
    return j('html', root + 'out/etch.exe', [DATA[task] ? work + data : data, spec, '-o', `${work}${name}.html`], `${data}\n${spec}`, `etch ${data} "${spec}" -o page.html`)
  }
  if (PY[tool]) { const [pre, post, ext] = PY[tool], whole = pre + text + post.replace('OUT', name); return j(ext, python, [put('py', whole)], text, whole) }
  if (tool === 'plot') { const whole = JS + text + `\nwriteFileSync("${name}.html", chart.outerHTML)\n`; writeFileSync(`${T}/js/${name}.mjs`, whole); return j('html', 'node', [`${T}/js/${name}.mjs`], text, whole) }
  if (tool === 'vegalite') return j('svg', T + '/bin/vl/bin/vl-convert.exe', ['vl2svg', '-a', 'http://127.0.0.1:8123/', '-i', put('json', text.replace('"url":"', '"url":"http://127.0.0.1:8123/')), '-o', name + '.svg'])
  if (tool === 'mermaid') return j('svg', 'node', [T + '/js/node_modules/@mermaid-js/mermaid-cli/src/cli.js', '-q', '-i', put('mmd', text), '-o', name + '.svg'])
  if (tool === 'd2') return j('svg', T + '/bin/d2-v0.12.1/bin/d2.exe', [put('d2', text), name + '.svg'])
  const dot = T + '/bin/gv/Graphviz-16.1.3-win64/bin/dot.exe'
  if (file.endsWith('.dot')) return j('svg', dot, ['-Tsvg', put('dot', text), '-o', name + '.svg'])
  const whole = `import { readFileSync } from "node:fs"\nimport { spawnSync } from "node:child_process"\nconst json = f => JSON.parse(readFileSync(f, "utf8"))\n${text}\nspawnSync(process.argv[2], ["-Tsvg", "-o", "${name}.svg"], { input: chart, stdio: ["pipe", "inherit", "inherit"] })\n`
  return j('svg', 'node', [put('mjs', whole), dot], text, whole)
}
const run = j => new Promise(done => {
  rmSync(j.out, { force: true })
  const t = performance.now(); let said = ''
  const p = spawn(j.cmd, j.args, { cwd: work, windowsHide: true, env: { ...process.env, LOCALAPPDATA: work + 'local', PYTHONWARNINGS: 'ignore', ETCH_NO_SWITCH: '1' } })
  p.stdout.on('data', d => (said += d)); p.stderr.on('data', d => (said += d))
  p.on('error', e => (said += e))
  p.on('close', code => done({ ms: performance.now() - t, ok: code === 0 && existsSync(j.out), said }))
})
const http = await import('node:http')
const files = http.createServer((q, r) => { try { r.end(readFileSync(work + q.url.slice(1))) } catch { r.statusCode = 404; r.end() } }).listen(8123, '127.0.0.1')
const only = process.argv[3]
const jobs = readdirSync(root + 'bench/specs').flatMap(t => readdirSync(`${root}bench/specs/${t}`).map(f => job(t, f))).filter(j => !only || j.name.includes(only))

if (process.argv[2] === 'draw') {
  const left = [...jobs]
  await Promise.all([1, 2, 3, 4].map(async () => { for (let j; (j = left.shift());) { const r = await run(j); if (!r.ok) console.log(`FAILED ${j.name}\n${r.said.slice(-600)}`); else if (j.tool === 'etch') console.log(`${j.name}: ${r.said.slice(0, 500)}`) } }))
  writeFileSync(work + 'texts.json', JSON.stringify(jobs.map(({ name, task, tool, spec, whole }) => ({ name, task, tool, spec, whole }))))
  const counter = 'import json,tiktoken\ne=tiktoken.get_encoding("o200k_base")\nd=json.load(open("texts.json",encoding="utf-8"))\njson.dump([{**{k:x[k] for k in("name","task","tool")},"spec":len(e.encode(x["spec"])),"whole":len(e.encode(x["whole"]))} for x in d],open("tokens.json","w"))'
  await new Promise(done => spawn(python, ['-c', counter], { cwd: work, stdio: 'inherit' }).on('close', done))
} else {
  const times = Object.fromEntries(jobs.map(j => [j.name, []]))
  for (let i = 0; i < 3; i++) for (const j of jobs.map(j => [Math.random(), j]).sort((a, b) => a[0] - b[0]).map(x => x[1])) {
    const r = await run(j)
    if (r.ok) times[j.name].push(Math.round(r.ms)); else console.log('FAILED', j.name)
  }
  writeFileSync(work + 'times.json', JSON.stringify(Object.fromEntries(jobs.map(j => [j.name, { times: times[j.name].sort((a, b) => a - b), bytes: existsSync(j.out) ? statSync(j.out).size : 0 }])), null, 1))
}
files.close()
