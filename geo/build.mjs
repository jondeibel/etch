// node geo/build.mjs COUNTRIES.geojson STATES.geojson : packs Natural Earth's 1:50m outlines (public domain) into geo/shapes.blood.
// Files: ne_50m_admin_0_countries_lakes and ne_50m_admin_1_states_provinces_lakes from github.com/nvkelso/natural-earth-vector.
import { readFileSync, writeFileSync } from 'node:fs'
const [countries, states] = process.argv.slice(2), GRID = 20
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
const num = v => { let z = v < 0 ? -2 * v - 1 : 2 * v, s = ''; do { const low = z % 32; z = Math.floor(z / 32); s += A[low + (z ? 32 : 0)] } while (z); return s }
const EXTRA = {
  'United States of America': 'USA;US;United States;America', 'United Kingdom': 'UK;GB;Great Britain;Britain;England', Russia: 'Russian Federation', 'South Korea': 'Korea, South;Korea;Korea, Rep.;Republic of Korea', 'North Korea': 'Korea, North;Korea, Dem. Rep.',
  Czechia: 'Czech Republic', "Côte d'Ivoire": "Ivory Coast;Cote d'Ivoire", 'Dem. Rep. Congo': 'DR Congo;DRC;Congo, Dem. Rep.;Congo (Kinshasa);Democratic Republic of the Congo', Congo: 'Congo, Rep.;Congo (Brazzaville);Republic of the Congo', Myanmar: 'Burma',
  Turkey: 'Türkiye;Turkiye', Iran: 'Iran, Islamic Rep.', Egypt: 'Egypt, Arab Rep.', Syria: 'Syrian Arab Republic', Laos: 'Lao PDR', Vietnam: 'Viet Nam', Venezuela: 'Venezuela, RB', Yemen: 'Yemen, Rep.', Slovakia: 'Slovak Republic', Kyrgyzstan: 'Kyrgyz Republic', Gambia: 'Gambia, The;The Gambia', Bahamas: 'Bahamas, The;The Bahamas', eSwatini: 'Swaziland;Eswatini', 'North Macedonia': 'Macedonia', 'Timor-Leste': 'East Timor', 'Cabo Verde': 'Cape Verde', Taiwan: 'Taiwan, Province of China', 'Hong Kong': 'Hong Kong, China;Hong Kong SAR', Netherlands: 'Holland', 'West Bank and Gaza': 'Palestine',
}
const pick = (p, ...ks) => ks.map(k => p[k] ?? p[k.toLowerCase()] ?? p[k.toUpperCase()]).filter(v => typeof v === 'string' && v && v !== '-99')
const seen = [0, 0]
function pack(f, kind) {
  const p = f.properties, g = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
  let rings = []
  for (const poly of g) poly.forEach((ring, hole) => {
    const pts = []
    for (const [x, y] of ring) { const q = [Math.round(x * GRID), Math.round(y * GRID)], l = pts[pts.length - 1]; if (!l || l[0] !== q[0] || l[1] !== q[1]) pts.push(q) }
    if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop()
    if (pts.length < 3) return
    let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1] }
    rings.push({ pts, area: Math.abs(area / 2) / GRID / GRID, hole })
  })
  const big = Math.max(...rings.map(r => r.area), 0)
  // Specks are kept only for places made of nothing else.
  rings = rings.filter(r => r.area >= (r.hole ? 0.08 : 0.03) || r.area === big).sort((a, b) => b.area - a.area)
  if (!rings.length) return null
  const code = rings.map(({ pts }) => { let x = 0, y = 0, s = ''; for (const q of pts) { s += num(q[0] - x) + num(q[1] - y); x = q[0]; y = q[1] } seen[kind] += pts.length; return s }).join(' ')
  const name = kind ? p.name : p.NAME
  const alts = kind ? [...pick(p, 'postal', 'name_en', 'iso_3166_2'), ...(p.admin === 'United States of America' ? [] : [])] : [...pick(p, 'NAME_LONG', 'NAME_EN', 'ADMIN', 'FORMAL_EN', 'ISO_A2_EH', 'ISO_A3_EH', 'ISO_A2', 'ISO_A3', 'ADM0_A3'), ...(EXTRA[name] || EXTRA[p.ADMIN] || '').split(';')]
  const at = kind ? [p.longitude, p.latitude] : [p.LABEL_X, p.LABEL_Y]
  return [kind ? p.admin : '', name, [...new Set(alts.filter(a => a && a !== name))].join(';'), num(Math.round(at[0] * GRID)) + num(Math.round(at[1] * GRID)), code].map(s => s.replaceAll('|', ' ')).join('|')
}
const read = f => JSON.parse(readFileSync(f, 'utf8')).features
const lines = [...read(countries).map(f => pack(f, 0)), ...read(states).map(f => pack(f, 1))].filter(Boolean)
const text = lines.join('\n')
if (/"#/.test(text)) throw Error('the text would end its own string')
writeFileSync(new URL('shapes.blood', import.meta.url), `/// Made by geo/build.mjs from Natural Earth (public domain): countries, then the states of the largest ones.\n/// Each line: country, name, other names, where its label goes, then its rings in twentieths of a degree.\nnamespace geo\n\npub const SHAPES: str = r##"${text}"##\n`)
console.log(lines.length, 'places,', seen, 'points,', text.length, 'characters')
