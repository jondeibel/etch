// The numbers each finished picture really draws: node bench/marks.mjs FOLDER, writes FOLDER/marks.json as {name: [[numbers of one mark], ...]}.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { browser } from '../page/check/chrome.mjs'
const dir = process.argv[2], need = createRequire(process.env.TOOLS + '/js/x.js'), out = {}
const { default: vega } = await import('file:///' + need.resolve('vega').replace(/\\/g, '/')).then(m => ({ default: m.default ?? m })), vl = await import('file:///' + need.resolve('vega-lite').replace(/\\/g, '/'))
const num = s => { const m = /^[^\d.-]*(-?)[^\d.]*([\d,]*\.?\d+)\s*([KMB%]?)/.exec(String(s).replace(/\u2212/g, '-')); return m ? +(m[1] + m[2].replace(/,/g, '')) * ({ K: 1e3, M: 1e6, B: 1e9 }[m[3]] || 1) : NaN }
const ok = a => a.filter(Number.isFinite)
/** The numbers of a Vega-Lite mark. A stacked piece only says where it starts and ends, and what it shows is the difference. */
const sizes = d => ok(Object.entries(d).filter(([k]) => !(k.endsWith('_start') && k.replace(/_start$/, '_end') in d) && !(k.endsWith('_end') && k.replace(/_end$/, '_start') in d)).map(([, v]) => v).concat(Object.keys(d).filter(k => k.endsWith('_start')).map(k => d[k.replace(/_start$/, '_end')] - d[k])).filter(x => typeof x === 'number'))
const b = await browser()
for (const f of readdirSync(dir)) {
  if (process.argv[3] && !f.includes('vegalite')) continue
  const n = f.replace(/\.\w+$/, '')
  try {
    if (n.includes('-etch-') && f.endsWith('.html')) {
      const s = readFileSync(`${dir}/${f}`, 'utf8'), j = JSON.parse(/id="picture">(.*?)<\/script>/s.exec(s)[1]), c = j.wide.find(v => !v.made).scene
      // `fill` draws parts of a whole and names the amounts, so the part is worked out from them.
      const whole = {}, bars = c.items.filter(i => i.k === 'rect' && i.tip != null), amount = i => num(c.tips[i.tip][1][1])
      for (const i of bars) whole[i.x] = (whole[i.x] || 0) + amount(i)
      if (/\bfill\b/.test(j.wide.find(v => !v.made).spec)) out[n] = bars.map(i => [amount(i) / whole[i.x] * 100])
      else if (c.cross) out[n] = [c.cross].flat().flatMap(x => x.stops.flatMap(q => q[2].map(v => ok([num(v[2])]))))
      else { const seen = new Set(c.items.filter(i => i.tip != null && i.k !== 'text').map(i => i.tip)); out[n] = [...seen].map(t => ok(c.tips[t].slice(1).filter(v => v[0] !== 'Rows').map(v => num(v[1])))) }
    }
    if (n.includes('-vegalite-') && f.endsWith('.json')) {
      const spec = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))
      const load = vega.loader(); load.load = async u => readFileSync(`${dir}/${u.split('/').pop()}`, 'utf8')
      const v = new vega.View(vega.parse(vl.compile(spec).spec), { renderer: 'none', loader: load }); await v.runAsync()
      const lines = JSON.stringify(spec).includes('"point":true') // dots on a line repeat its numbers
      const marks = [], walk = (i, role) => { if (i.marktype && i.marktype !== 'group') { if (i.role === 'mark' && i.marktype !== 'rule' && i.marktype !== 'text' && !(lines && i.marktype === 'symbol')) for (const k of i.items) if (k.datum) marks.push(sizes(k.datum)) } else for (const k of i.items || []) walk(k) }
      walk(v.scenegraph().root); out[n] = marks
    }
    if (n.includes('-plotly-') && f.endsWith('.html')) {
      const t = await b.tab(`${dir}/${f}`, { width: 900, height: 600 }); await t.wait(500)
      out[n] = await t.eval(`(()=>{const g=document.querySelector('.js-plotly-plot'),r=[];g.calcdata.forEach((cd,i)=>{const T=g._fullData[i];if(T.type==='heatmap'){for(const w of cd[0].z)for(const v of w)if(v!=null)r.push([+v]);return}
        if(T.type==='bar'||T.type==='histogram'){const m={};for(const c of cd)if(c.s!=null&&isFinite(c.s))m[c.p]=(m[c.p]||0)+c.s;for(const k in m)r.push([m[k]]);return}
        for(const c of cd)if(typeof c.y==='number')r.push([c.y,typeof c.x==='number'?c.x:NaN])});return r.map(m=>m.filter(Number.isFinite))})()`)
      await t.close()
    }
  } catch (e) { out[n] = { error: String(e).slice(0, 300) } }
}
await b.close()
writeFileSync(dir + (process.argv[3] ? '/marks-utc.json' : '/marks.json'), JSON.stringify(out))
