(() => {
'use strict'

// ---- Small helpers

const NS = 'http://www.w3.org/2000/svg'
const root = document.documentElement
const page = document.getElementById('page')
const framed = window.parent !== window
root.classList.add(framed ? 'framed' : 'alone')

function el(tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text != null) e.textContent = text
  return e
}
function svg(tag, cls) {
  const e = document.createElementNS(NS, tag)
  if (cls) e.setAttribute('class', cls)
  return e
}
const mix = (a, b, k) => a + (b - a) * k
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const n2 = v => Math.round(v * 100) / 100
const calm = matchMedia('(prefers-reduced-motion: reduce)')

// ---- Colour

const SLOTS = {
  light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
  dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
}
const RAMP = ['#cce3fd', '#b6d5f8', '#9dc8f7', '#84b9f3', '#6aabf1', '#519ced', '#338ced', '#257de0', '#2370cd', '#1b64be', '#1757ac', '#0f4a96', '#0e3d7e']
/** For what lies under a chart, so that it is never taken for something in it. */
const WARM = ['#fdeccb', '#fbdda3', '#f8c978', '#f3b250', '#e99834', '#d97e24', '#c2661c', '#a55018', '#863e15']
const POLES = {
  light: { low: ['#efefef', '#84b9f3', '#2370cd'], high: ['#efefef', '#f39f9c', '#d03a3c'] },
  dark: { low: ['#383838', '#2a64a8', '#4b95e8'], high: ['#383838', '#a5403f', '#e2615f'] },
}
const FIXED = { light: { other: '#a3aab4', past: '#8791a0', base: '#5d6673', good: '#0aac23', bad: '#d63637' }, dark: { other: '#6d747e', past: '#8690a0', base: '#a4adb9', good: '#0aac23', bad: '#e2615f' } }

const probe = document.createElement('canvas')
probe.width = probe.height = 1
const ink2d = probe.getContext('2d', { willReadFrequently: true })
/** Any CSS colour as [r, g, b], or undefined when it isn't one. */
function rgbOf(css) {
  if (!css || !CSS.supports('color', css)) return
  ink2d.clearRect(0, 0, 1, 1)
  ink2d.fillStyle = css
  ink2d.fillRect(0, 0, 1, 1)
  const p = ink2d.getImageData(0, 0, 1, 1).data
  if (p[3] > 200) return [p[0], p[1], p[2]]
}
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const css = c => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`
const blend = (a, b, k) => [0, 1, 2].map(i => mix(a[i], b[i], k))
const along = (stops, k) => {
  const at = clamp(k, 0, 1) * (stops.length - 1), i = Math.min(Math.floor(at), stops.length - 2)
  return blend(hex(stops[i]), hex(stops[i + 1]), at - i)
}
const luma = c => 0.2126 * (c[0] / 255) ** 2.4 + 0.7152 * (c[1] / 255) ** 2.4 + 0.0722 * (c[2] / 255) ** 2.4

let mode = 'light', surface = [255, 255, 255], ink = [25, 25, 25], soft = [102, 102, 102]
let known = new Map()

// ---- A look of the agent's own: its colours are kept, and what it left out is made to go with them

const PLAIN = {}
/** The look of the scene on screen, and the colours worked out from it for this theme. */
let look = PLAIN, tints = null

const open255 = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
/** [r, g, b] as lightness, strength and direction of colour (OKLCH), where equal steps look equal. */
function toLch(rgb) {
  const [r, g, b] = rgb.map(v => open255(v / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, c = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [L, Math.hypot(a, c), Math.atan2(c, a)]
}
/** Back to [r, g, b], paler where the screen can't show it that strong. */
function fromLch([L, C, h]) {
  for (let c = C; ; c -= 0.01) {
    const a = Math.max(c, 0) * Math.cos(h), b = Math.max(c, 0) * Math.sin(h)
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
    const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    if (c <= 0 || rgb.every(v => v > -0.002 && v < 1.002)) return rgb.map(v => { const u = clamp(v, 0, 1); return 255 * (u <= 0.0031308 ? 12.92 * u : 1.055 * u ** (1 / 2.4) - 0.055) })
  }
}
const lightness = c => { const [r, g, b] = c.map(v => open255(v / 255)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const contrast = (a, b) => { const x = lightness(a), y = lightness(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
/** A colour for words that lie on another one: the same hue, moved away from it until they can be read. Light words on a strong colour read sooner than the numbers say. */
function legible(c, back) {
  const above = lightness(c) >= lightness(back)
  for (const up of [above, !above]) {
    const lch = toLch(c), least = up ? 3 : 4.5
    let out = c
    for (let k = 0; k < 66 && contrast(out, back) < least; k++) { lch[0] = clamp(lch[0] + (up ? 0.015 : -0.015), 0.05, 1); out = fromLch(lch) }
    if (contrast(out, back) >= least) return out
  }
  return onFill(back)
}
/** A colour as it was given, or just as much lighter or darker as it needs to be seen on this paper. */
function seen(c, least) {
  const lch = toLch(c), up = mode === 'dark' ? 0.015 : -0.015
  let out = c
  for (let k = 0; k < 50 && contrast(out, surface) < least; k++) { lch[0] = clamp(lch[0] + up, 0.05, 0.98); out = fromLch(lch) }
  return out
}
const turnOf = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
/** The colours given and enough new ones for twelve, each in the widest gap between the directions already used. The eighth is kept red for what went wrong. */
function palette(given) {
  const out = given.map(c => (c === 'ink' ? ink : hex(c))), lch = out.map(toLch), vivid = lch.filter(c => c[1] > 0.04), mid = l => l.slice().sort((a, b) => a - b)[l.length >> 1]
  const L = clamp(mid(lch.map(c => c[0])), 0.45, 0.8), C = vivid.length ? clamp(mid(vivid.map(c => c[1])), 0.07, 0.17) : 0, turns = vivid.map(c => c[2])
  if (!turns.length) {
    // Greys stay greys, set where the ones given leave the most room.
    const all = lch.map(c => c[0]), [a, b] = [0.3, 0.86]
    while (out.length < 12) { let best = a, gap = -1; for (let v = a; v <= b; v += 0.02) { const g = Math.min(...all.map(q => Math.abs(q - v))); if (g > gap) { gap = g; best = v } } all.push(best); out.push(fromLch([best, 0, 0])) }
    return out
  }
  if (given.length < 8) turns.push(0.42)
  while (out.length < 12) {
    if (out.length === 7) { out.push(hex(FIXED[mode].bad)); continue }
    let best = 0, gap = -1
    for (let k = 0; k < 72; k++) { const h = k / 72 * 2 * Math.PI, g = Math.min(...turns.map(t => turnOf(t, h))); if (g > gap + 1e-9) { gap = g; best = h } }
    turns.push(best)
    out.push(fromLch([L + (out.length % 2 ? 0.06 : -0.06), C, best]))
  }
  return out
}
/** Pale to strong in one direction of colour, starting near the paper. */
function shades(c) {
  const [, C, h] = toLch(c), from = clamp(toLch(surface)[0] + (mode === 'dark' ? 0.1 : -0.07), 0.24, 0.95), to = mode === 'dark' ? 0.93 : 0.34
  return Array.from({ length: 9 }, (_, k) => { const t = k / 8; return fromLch([mix(from, to, t), C * (0.22 + 0.78 * Math.sin(Math.PI * clamp(0.12 + t * 0.62, 0, 1))), h]) })
}
function worked() {
  const { colors, ramp, poles, paper } = look
  if (!colors && !ramp && !poles && !paper) return null
  const t = {}, neutral = blend(surface, ink, mode === 'dark' ? 0.16 : 0.08)
  if (paper) t.slots = SLOTS[mode].map(c => seen(hex(c), mode === 'dark' ? 2 : 1.7))
  if (colors) t.slots = palette(colors).map((c, k) => seen(c, k < colors.length ? (mode === 'dark' ? 2.2 : 1.15) : 2.4))
  if (ramp) t.ramp = ramp.length > 1 ? ramp.map(hex) : shades(hex(ramp[0]))
  else if (colors) t.ramp = shades(t.slots.slice(0, colors.length).find(c => toLch(c)[1] > 0.04) || t.slots[0])
  let ends = poles && poles.length > 1 ? [hex(poles[0]), hex(poles[poles.length - 1])] : null
  if (!ends && colors) {
    // The coolest and the warmest of the colours given, when they point different ways.
    const list = t.slots.slice(0, colors.length).filter(c => toLch(c)[1] > 0.05), warm = c => Math.cos(toLch(c)[2] - 0.85), byWarmth = list.sort((a, b) => warm(a) - warm(b))
    if (list.length > 1 && turnOf(toLch(byWarmth[0])[2], toLch(byWarmth[list.length - 1])[2]) > 1.4) ends = [byWarmth[0], byWarmth[list.length - 1]]
  }
  const zero = poles && poles.length > 2 ? hex(poles[1]) : neutral
  if (ends) t.poles = ends.map(c => [zero, blend(zero, c, 0.55), c])
  else if (paper) t.poles = ['low', 'high'].map(k => [zero, hex(POLES[mode][k][1]), hex(POLES[mode][k][2])])
  if (paper) t.other = blend(surface, ink, 0.4)
  return t
}
const stopsAt = (stops, k) => { const at = clamp(k, 0, 1) * (stops.length - 1), i = Math.min(Math.floor(at), stops.length - 2); return blend(stops[i], stops[i + 1], at - i) }

const FONTS = {
  sans: 'system-ui, "Segoe UI", Roboto, sans-serif',
  serif: '"Iowan Old Style", Charter, "Sitka Text", Cambria, Georgia, serif',
  mono: 'ui-monospace, "Cascadia Mono", "SF Mono", Menlo, Consolas, monospace',
  narrow: '"Avenir Next Condensed", "Roboto Condensed", "Bahnschrift SemiCondensed", "Arial Narrow", sans-serif',
  slab: 'Rockwell, "Roboto Slab", "Sitka Text", Georgia, serif',
  heavy: '"Avenir Next Heavy", "Segoe UI Black", "Arial Black", Impact, sans-serif',
  hand: '"Chalkboard SE", "Segoe Print", "Comic Neue", "Comic Sans MS", cursive',
}
const fontOf = f => (f ? FONTS[f.toLowerCase()] || `"${f}", ${FONTS.sans}` : FONTS.sans)
/** Puts on the look of a scene. Says whether anything changed. */
function wearLook(next) {
  next = next || PLAIN
  if (JSON.stringify(next) === JSON.stringify(look)) return false
  look = next
  family = fontOf(look.font)
  // The words were given room for the usual letters, so wider ones are set a little smaller.
  const sample = 'Revenue by region, 2024 to 2026: 1,234,567', wide = f => { wide2d.font = '400 40px ' + f; return wide2d.measureText(sample).width }
  root.style.setProperty('--font', family)
  root.style.setProperty('--title', fontOf(look.title || look.font))
  root.style.setProperty('--fit', n2(clamp(wide(FONTS.sans) / wide(family), 0.82, 1.06)))
  root.classList.toggle('titled', !!look.title)
  root.classList.toggle('papered', !!look.paper)
  readTheme()
  return true
}

function tone(c) {
  let v = known.get(c)
  if (!v) known.set(c, v = findTone(String(c)))
  return v
}
/** A pale grey steps back on a light page and would be the brightest thing on a dark one, so there it stands out from the page as little as it did from white. */
function quieted(c) {
  const plain = contrast(c, [255, 255, 255])
  if (Math.max(...c) - Math.min(...c) > 28 || plain < 1.2 || plain > 3) return c
  let [lo, hi] = [0, 1]
  for (let i = 0; i < 12; i++) { const k = (lo + hi) / 2; if (contrast(blend(surface, c, k), surface) < plain) lo = k; else hi = k }
  return blend(surface, c, hi)
}
function findTone(c) {
  let m
  if (/^[ag]#/.test(c)) return artTone(c)
  // Part of a colour, with the page showing through.
  if ((m = /^x(\d+):(.+)$/.exec(c))) return blend(surface, tone(m[2]), m[1] / 100)
  // On a light page a colour is what was asked for, however pale; a line only has to be there at all.
  if (c[0] === '#') return seen(mode === 'dark' && !look.paper ? quieted(hex(c)) : hex(c), mode === 'dark' ? 2.2 : 1.15)
  if ((m = /^s(\d+)$/.exec(c))) return tints && tints.slots ? tints.slots[(m[1] - 1) % tints.slots.length] : hex(SLOTS[mode][(m[1] - 1) % 8])
  if (tints && tints.ramp && (m = /^[qw](\d+(?:\.\d+)?)$/.exec(c))) return stopsAt(tints.ramp, m[1] / 100)
  if (tints && tints.poles && (m = /^d(-?\d+(?:\.\d+)?)$/.exec(c))) return stopsAt(tints.poles[m[1] < 0 ? 0 : 1], Math.abs(m[1]) / 100)
  if (c === 'other' && tints && tints.other) return tints.other
  if ((m = /^q(\d+(?:\.\d+)?)$/.exec(c))) return along(mode === 'dark' ? [...RAMP].reverse() : RAMP, m[1] / 100)
  if ((m = /^w(\d+)$/.exec(c))) return along(mode === 'dark' ? [...WARM].reverse() : WARM, m[1] / 100)
  if ((m = /^d(-?\d+(?:\.\d+)?)$/.exec(c))) return along(POLES[mode][m[1] < 0 ? 'low' : 'high'], Math.abs(m[1]) / 100)
  if (FIXED[mode][c]) return hex(FIXED[mode][c])
  const dark = mode === 'dark'
  switch (c) {
    case 'soft': return soft
    case 'grid': return blend(surface, ink, dark ? 0.11 : 0.1)
    case 'axis': return blend(surface, ink, dark ? 0.22 : 0.26)
    // Lines between things carry meaning, so they stand out more than an axis does.
    case 'link': return blend(surface, ink, dark ? 0.38 : 0.4)
    case 'land': return blend(surface, ink, dark ? 0.13 : 0.085)
    case 'frame': return blend(surface, ink, dark ? 0.055 : 0.035)
    case 'row': case 'card': return blend(surface, dark ? ink : [255, 255, 255], dark ? 0.09 : 1)
    case 'surface': return surface
  }
  return ink
}

/** Perceived contrast of text on a fill (APCA), signed. It ranks white on mid-tones the way people do; WCAG's ratio doesn't. */
function reads(text, back) {
  const y = c => { const v = luma(c); return v > 0.022 ? v : v + (0.022 - v) ** 1.414 }
  const t = y(text), b = y(back)
  return Math.abs(b > t ? b ** 0.56 - t ** 0.57 : b ** 0.65 - t ** 0.62)
}
const PAPER = [255, 255, 255], NIGHT = [11, 11, 11]
/** Near a tie white wins, so neighbouring blocks don't flip between the two. */
const onFill = back => (reads(PAPER, back) >= reads(NIGHT, back) * 0.85 ? PAPER : NIGHT)

const darkPage = matchMedia('(prefers-color-scheme: dark)')
let hostTheme, hostVars = {}

function readTheme() {
  const own = getComputedStyle(root)
  const pick = (...names) => {
    for (const n of names) { const c = rgbOf((hostVars[n] || own.getPropertyValue(n) || '').trim()); if (c) return c }
  }
  const back = pick('--color-background-primary', '--background')
  mode = hostTheme === 'dark' || hostTheme === 'light' ? hostTheme : back ? (luma(back) < 0.2 ? 'dark' : 'light') : darkPage.matches ? 'dark' : 'light'
  const night = mode === 'dark', nth = l => hex(l[night ? l.length - 1 : 0])
  surface = back || (night ? [25, 25, 25] : [255, 255, 255])
  if (look.paper) { surface = nth(look.paper); mode = contrast(PAPER, surface) > contrast(NIGHT, surface) ? 'dark' : 'light' }
  const dark = mode === 'dark'
  ink = (!look.paper && pick('--color-text-primary', '--foreground')) || (dark ? [239, 239, 239] : [25, 25, 25])
  soft = (!look.paper && pick('--color-text-secondary', '--muted-foreground')) || (dark ? [176, 176, 176] : [82, 82, 82])
  // Numbers and names on a scale are what a chart is read by: quieter than the title, and never pale.
  for (let k = 0; k < 8 && contrast(soft, surface) < 7 && contrast(ink, surface) > 7; k++) soft = blend(soft, ink, 0.25)
  if (look.paper || look.ink) {
    ink = look.ink ? seen(nth(look.ink), 5.5) : seen(ink, 7)
    if (contrast(ink, surface) < 4.5) ink = dark ? [255, 255, 255] : [0, 0, 0]
    // Quiet words are the same ink, thinner, and still dark enough to read.
    for (let k = 0.36; k >= 0; k -= 0.04) { soft = blend(ink, surface, k); if (contrast(soft, surface) >= 6) break }
  }
  tints = worked()
  known = new Map()
  const set = (n, c) => root.style.setProperty(n, css(c))
  root.style.colorScheme = mode
  set('--ink', ink); set('--soft', soft); set('--surface', surface)
  set('--line', blend(surface, ink, dark ? 0.16 : 0.13))
  set('--wash', blend(surface, ink, 0.05))
  set('--raised', dark ? blend(surface, ink, 0.07) : surface)
  set('--focus', tone('s1'))
}

// ---- Paths. A shape in motion is a list of commands and a list of numbers, all absolute.

const SIZE = { M: 2, L: 2, C: 6, Q: 4, Z: 0 }

function parse(d) {
  const c = [], n = []
  let x = 0, y = 0, sx = 0, sy = 0
  for (const [, cmd, rest] of String(d).matchAll(/([a-zA-Z])([^a-zA-Z]*(?:e-?\d[^a-zA-Z]*)*)/g)) {
    const v = (rest.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) || []).map(Number)
    const rel = cmd !== cmd.toUpperCase()
    let C = cmd.toUpperCase()
    if (C === 'Z') { c.push('Z'); x = sx; y = sy; continue }
    if (C === 'H' || C === 'V') {
      for (const a of v) {
        if (C === 'H') x = rel ? x + a : a; else y = rel ? y + a : a
        c.push('L'); n.push(x, y)
      }
      continue
    }
    const step = SIZE[C]
    if (!step) return sampled(d)
    for (let i = 0; i + step <= v.length; i += step) {
      const p = v.slice(i, i + step)
      if (rel) for (let k = 0; k < step; k += 2) { p[k] += x; p[k + 1] += y }
      x = p[step - 2]; y = p[step - 1]
      if (C === 'M') { sx = x; sy = y }
      c.push(C); n.push(...p)
      if (C === 'M') C = 'L'
    }
  }
  return { c, n }
}
/** Arcs and shorthand curves: let the browser walk them. */
function sampled(d) {
  const p = svg('path')
  p.setAttribute('d', d)
  const len = p.getTotalLength(), c = [], n = [], steps = clamp(Math.round(len / 5), 12, 96)
  for (let i = 0; i <= steps; i++) {
    const q = p.getPointAtLength(len * i / steps)
    c.push(i ? 'L' : 'M'); n.push(q.x, q.y)
  }
  if (/z\s*$/i.test(d)) c.push('Z')
  return { c, n }
}
function write(p) {
  let out = '', i = 0
  for (const c of p.c) {
    out += c
    for (let k = SIZE[c]; k > 0; k--) out += n2(p.n[i++]) + (k > 1 ? ' ' : '')
  }
  return out
}
/** Straight pieces, one list of points per stroke. */
function flat(p) {
  const all = []
  let at = null, i = 0, x = 0, y = 0
  for (const c of p.c) {
    if (c === 'Z') { if (at) at.push(at[0], at[1]); continue }
    const v = p.n.slice(i, i += SIZE[c])
    if (c === 'M') all.push(at = [v[0], v[1]])
    else if (c === 'L') at.push(v[0], v[1])
    else for (let k = 1; k <= 10; k++) {
      const t = k / 10, u = 1 - t
      at.push(...[0, 1].map(o => c === 'C'
        ? u * u * u * [x, y][o] + 3 * u * u * t * v[o] + 3 * u * t * t * v[2 + o] + t * t * t * v[4 + o]
        : u * u * [x, y][o] + 2 * u * t * v[o] + t * t * v[2 + o]))
    }
    x = v[v.length - 2]; y = v[v.length - 1]
  }
  return all
}
/** `count` points spaced evenly along the longest stroke. */
function evenly(p, count) {
  const pts = flat(p).sort((a, b) => b.length - a.length)[0] || [0, 0]
  const far = [0]
  for (let i = 2; i < pts.length; i += 2) far.push(far[far.length - 1] + Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]))
  const total = far[far.length - 1], out = []
  for (let i = 0, s = 0; i < count; i++) {
    const want = total * i / (count - 1)
    while (s < far.length - 2 && far[s + 1] < want) s++
    const span = far[s + 1] - far[s] || 1, k = far.length > 1 ? clamp((want - far[s]) / span, 0, 1) : 0
    const a = s * 2, b = Math.min(a + 2, pts.length - 2)
    out.push(mix(pts[a], pts[b], k), mix(pts[a + 1], pts[b + 1], k))
  }
  return out
}
const joined = (pts, closed) => ({ c: pts.reduce((c, _, i) => (i % 2 ? c : (c.push(i ? 'L' : 'M'), c)), []).concat(closed ? ['Z'] : []), n: pts })
/** Two outlines as the same number of points, started so that the fewest cross over on the way. */
function paired(a, b, closed, count) {
  if (a.c.join('') === b.c.join('')) return [a, b]
  const p = evenly(a, count), q = evenly(b, count)
  if (!closed) return [joined(p), joined(q)]
  const area = v => { let s = 0; for (let i = 0; i < v.length; i += 2) { const j = (i + 2) % v.length; s += v[i] * v[j + 1] - v[j] * v[i + 1] } return s }
  const mid = v => { let x = 0, y = 0; for (let i = 0; i < v.length; i += 2) { x += v[i]; y += v[i + 1] } return [x * 2 / v.length, y * 2 / v.length] }
  p.length -= 2; q.length -= 2
  if (area(p) * area(q) < 0) { const r = []; for (let i = p.length - 2; i >= 0; i -= 2) r.push(p[i], p[i + 1]); p.splice(0, p.length, ...r) }
  const [ax, ay] = mid(p), [bx, by] = mid(q)
  let best = 0, least = Infinity
  for (let s = 0; s < p.length; s += 2) {
    let sum = 0
    for (let i = 0; i < p.length; i += 2) { const j = (i + s) % p.length; sum += (p[j] - ax - q[i] + bx) ** 2 + (p[j + 1] - ay - q[i + 1] + by) ** 2 }
    if (sum < least) { least = sum; best = s }
  }
  return [joined([...p.slice(best), ...p.slice(0, best)], true), joined(q, true)]
}
function arrowhead(x, y, dx, dy, sw) {
  const len = 5 + sw * 1.5, far = Math.hypot(dx, dy) || 1, ux = dx / far, uy = dy / far, bx = x - ux * len, by = y - uy * len, half = len * 0.46
  return `M${n2(x)} ${n2(y)}L${n2(bx - uy * half)} ${n2(by + ux * half)}L${n2(bx + uy * half)} ${n2(by - ux * half)}Z`
}
/** The line stops inside its arrowhead, so its round end never shows past the tip. */
function withHead(p, sw) {
  const n = p.n.slice(), e = n.length
  const x = n[e - 2], y = n[e - 1]
  let k = e - 4
  while (k > 0 && Math.hypot(x - n[k], y - n[k + 1]) < 0.5) k -= 2
  const dx = x - n[k], dy = y - n[k + 1], far = Math.hypot(dx, dy) || 1, back = Math.min((5 + sw * 1.5) * 0.7, far * 0.9)
  n[e - 2] = x - dx / far * back; n[e - 1] = y - dy / far * back
  return [write({ c: p.c, n }), arrowhead(x, y, dx, dy, sw)]
}

/** A rectangle with four corner sizes; a dot is one whose corners meet. */
function box(v) {
  const [x, y, w, h, a, b, c, d] = v, k = 0.5523, X = x + w, Y = y + h
  if (!(a || b || c || d)) return `M${n2(x)} ${n2(y)}H${n2(X)}V${n2(Y)}H${n2(x)}Z`
  const corner = (r, s) => (r ? s : '')
  return `M${n2(x + a)} ${n2(y)}H${n2(X - b)}` + corner(b, `C${n2(X - b + b * k)} ${n2(y)} ${n2(X)} ${n2(y + b - b * k)} ${n2(X)} ${n2(y + b)}`) +
    `V${n2(Y - c)}` + corner(c, `C${n2(X)} ${n2(Y - c + c * k)} ${n2(X - c + c * k)} ${n2(Y)} ${n2(X - c)} ${n2(Y)}`) +
    `H${n2(x + d)}` + corner(d, `C${n2(x + d - d * k)} ${n2(Y)} ${n2(x)} ${n2(Y - d + d * k)} ${n2(x)} ${n2(Y - d)}`) +
    `V${n2(y + a)}` + corner(a, `C${n2(x)} ${n2(y + a - a * k)} ${n2(x + a - a * k)} ${n2(y)} ${n2(x + a)} ${n2(y)}`) + 'Z'
}

// ---- A scene made ready to draw: geometry, layers and lookups, worked out once per scene

const FONT = { label: '400 12px', strong: '600 12px', tick: '400 11px', axis: '400 11px', head: '600 13px', inside: '600 12px', note: '400 12px', words: '400 13px', quiet: '400 12px' }
let family = FONTS.sans
const wide2d = document.createElement('canvas').getContext('2d')
const fitted = () => +root.style.getPropertyValue('--fit') || 1
/** `f22` is type of 22 pixels and `F22` the same in bold. */
const big = s => /^f\d+$/i.test(s || '') && [s[0] === 'F' ? 700 : 400, +s.slice(1)]
function textWidth(t, s) {
  const b = big(s)
  wide2d.font = `${b ? `${b[0]} ${b[1]}px` : FONT[s] || FONT.label} ${family}`
  return wide2d.measureText(t).width * fitted()
}

// ---- Looks of marks: hollow, hatched, hand-drawn

/** What stands for data, as opposed to grid lines and frames. */
const forData = c => /^(s\d|q|w\d|d-?\d|#|good|bad|past|other|base|ink|link)/.test(c || '')
/** A wobble that depends only on the thing and the way along its outline, so it holds still while things move. */
function rough(d, name) {
  let h = 7
  for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) % 9973
  const p = typeof d === 'string' ? parse(d) : d, closed = p.c[p.c.length - 1] === 'Z'
  let out = ''
  for (const l of flat(p)) {
    let along = 0, pen = 'M'
    const put = (x, y) => { out += pen + n2(x + 0.9 * Math.sin(along / 17 + h) + 0.5 * Math.sin(along / 6.1 + h * 3)) + ' ' + n2(y + 0.9 * Math.sin(along / 15 + h * 2) + 0.5 * Math.sin(along / 7.3 + h * 5)); pen = 'L' }
    put(l[0], l[1])
    for (let i = 2; i < l.length; i += 2) {
      const x = l[i - 2], y = l[i - 1], far = Math.hypot(l[i] - x, l[i + 1] - y), n = Math.max(1, Math.round(far / 5))
      for (let k = 1; k <= n; k++) { along += far / n; put(mix(x, l[i], k / n), mix(y, l[i + 1], k / n)) }
    }
  }
  return out + (closed ? 'Z' : '')
}
/** An outline drawn half its width inside, so hollow bars end where full ones do. */
const shrunk = (v, by) => (v[2] > 2 * by && v[3] > 2 * by ? [v[0] + by, v[1] + by, v[2] - 2 * by, v[3] - 2 * by, ...v.slice(4).map(r => Math.max(0, r - by))] : v)
const outlineOf = (p, v) => { const d = box(p.edge ? shrunk(v, p.edge / 2) : v); return p.wr && p.wr.sketch ? rough(d, p.who ?? p.i) : d }
const strokeOf = (p, g) => (p.wr && p.wr.sketch ? rough(g, p.who ?? p.i) : typeof g === 'string' ? g : write(g))
const patterns = new Map()
/** Slanted lines in one colour. Different colours slant differently, so they tell apart without colour too. */
function hatched(c) {
  if (!patterns.has(c)) {
    const p = svg('pattern'), l = svg('path'), back = svg('rect'), id = 'hatch' + patterns.size
    for (const [k, v] of Object.entries({ id, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: `rotate(${[45, -45, 0, 90, 20, -20][patterns.size % 6]})` })) p.setAttribute(k, v)
    back.setAttribute('width', 6); back.setAttribute('height', 6); back.setAttribute('fill', c); back.setAttribute('fill-opacity', 0.14)
    l.setAttribute('d', 'M0 3H6'); l.setAttribute('stroke', c); l.setAttribute('stroke-width', 1.8)
    p.append(back, l)
    hatches.append(p)
    patterns.set(c, `url(#${id})`)
  }
  return patterns.get(c)
}
const washes = new Map()
/** A fill that changes on its way over the shape: from one colour into another, or lit from above so that flat shapes look round. */
function washed(p, rgb) {
  const [w, h] = [p.b[2] - p.b[0], p.b[3] - p.b[1]], white = [255, 255, 255], dark = [12, 14, 28]
  // A ball is lit at one spot, a bead or a candle along its length.
  const wr = p.wr || {}, how = wr.to ? 'down' : !wr.shine ? 'lit' : w < h * 0.6 ? 'along' : w > h * 1.6 ? 'down' : 'ball', c = css(rgb), over = how === 'lit' ? p.lit.map(Math.round) : null, name = how + c + (wr.to || '') + (over || '')
  if (!washes.has(name)) {
    if (washes.size > 500) { const [old, g] = washes.entries().next().value; g.remove(); washes.delete(old) }
    const g = svg(how === 'ball' ? 'radialGradient' : 'linearGradient')
    g.id = 'wash' + (washed.n = (washed.n || 0) + 1)
    for (const [k, v] of Object.entries(how === 'ball' ? { cx: 0.5, cy: 0.5, r: 0.62, fx: 0.36, fy: 0.3 } : how === 'along' ? {} : over ? { gradientUnits: 'userSpaceOnUse', x1: 0, y1: over[0], x2: 0, y2: over[1] } : { x1: 0, y1: 0, x2: 0, y2: 1 })) g.setAttribute(k, v)
    const stops = wr.to ? [[0, rgb], [1, hex(wr.to)]] : how === 'lit' ? [[0, blend(rgb, white, 0.13)], [0.45, rgb], [1, blend(rgb, dark, 0.13)]] : how === 'ball' ? [[0, blend(rgb, white, 0.6)], [0.4, blend(rgb, white, 0.16)], [0.75, rgb], [1, blend(rgb, dark, 0.24)]]
      : [[0, blend(rgb, white, 0.14)], [0.2, blend(rgb, white, 0.42)], [0.5, rgb], [1, blend(rgb, dark, 0.26)]]
    for (const [at, v] of stops) { const s = svg('stop'); s.setAttribute('offset', at); s.setAttribute('stop-color', css(v)); g.append(s) }
    hatches.append(g)
    washes.set(name, g)
  }
  return `url(#${washes.get(name).id}) ${c}`
}
const isShape = it => it.k === 'rect' || it.k === 'dot'
const plain = new Set(['grid', 'axis', 'link', 'frame', 'row'])
const who = it => it.id ?? (it.tip != null ? 'tip ' + it.tip : undefined)

/** Whether a shape is long and thin, by how much its edge holds. A circle is 1, a square 0.8. */
function slender(lines) {
  let area = 0, edge = 0
  for (const l of lines) for (let k = 0, j = l.length - 2; k < l.length; j = k, k += 2) { area += l[j] * l[k + 1] - l[k] * l[j + 1]; edge += Math.hypot(l[k] - l[j], l[k + 1] - l[j + 1]) }
  return 2 * Math.PI * Math.abs(area) < 0.35 * edge * edge
}
const ready = new WeakMap()
function prepare(scene) {
  let s = ready.get(scene)
  if (s) return s
  const items = (scene.items || []).filter(it => it && it.k)
  let written = null
  const dots = items.reduce((n, it) => n + (it.k === 'dot'), 0)
  s = { scene, w: scene.w || 720, h: scene.h || 400, items, tips: scene.tips || [], byId: new Map(), linked: new Map(), cross: [].concat(scene.cross || []).filter(c => c.stops && c.stops.length) }
  const whole = (scene.style || PLAIN).wear, own = scene.wears || []
  let glowing = 0
  // A line under hollow dots ends at their rim. Among dots alone the inside stays open, so that others show through.
  s.lined = items.some(it => it.k === 'path' && forData(it.c))
  s.parts = items.map((it, i) => {
    const p = { it, i, who: who(it) }, wr = it.k !== 'text' && forData(it.c) && (whole || it.wr) ? { ...whole, ...own[it.wr - 1] } : null
    if (wr) {
      p.wr = wr
      if (wr.fade) p.fade = wr.fade
      if (it.k !== 'path' && (wr.outline || wr.soft || wr.hatch || wr.sketch || wr.dash)) { p.edge = wr.thick ? clamp(wr.thick / 2, 1, 4) : 1.6; p.open = !!(wr.outline || wr.soft || wr.hatch || wr.dash); p.shut = p.open && it.k === 'dot' && s.lined && !wr.soft && !wr.hatch }
      if (wr.glow || wr.shadow) glowing++
    } else if (whole && whole.sketch && (it.c === 'grid' || it.c === 'axis')) p.wr = { sketch: 1 }
    if (scene.style && scene.style.plain && it.c === 'grid') p.off = true
    // The outline of a shape in a drawing: the shape itself is what is seen.
    // `*` is a drawn piece: a drawing used as a mark, once for every row.
    if (it.of) p.off = true
    if (isShape(it)) {
      p.g = 'shape'
      if (it.k === 'dot') {
        const r = it.r || 4
        p.v = [it.x - r, it.y - r, 2 * r, 2 * r, r, r, r, r]
        p.ring = r < 2.5 ? 0 : r <= 4.5 || dots > 150 ? 1 : 2
      } else {
        const inset = it.c === 'card' ? 0.5 : 0, w = Math.max(0, it.w - 2 * inset), h = Math.max(0, it.h - 2 * inset), side = it.round || 'all'
        // Corners asked for on the line itself are round all the way; those of the whole look only where a mark has corners.
        const asked = it.wr && own[it.wr - 1] && own[it.wr - 1].round, all = asked !== undefined && asked !== 0
        const r = Math.min(all ? asked : wr && wr.round !== undefined && (it.r || /^[qwd]/.test(it.c)) ? wr.round : it.r || 0, w / (all || side !== 'left' && side !== 'right' ? 2 : 1), h / (all || side !== 'top' && side !== 'bottom' ? 2 : 1))
        const on = names => (all || names.includes(side) ? r : 0)
        p.v = [it.x + inset, it.y + inset, w, h, on(['all', 'top', 'left']), on(['all', 'top', 'right']), on(['all', 'bottom', 'right']), on(['all', 'bottom', 'left'])]
        p.ring = 0
      }
      p.b = [p.v[0], p.v[1], p.v[0] + p.v[2], p.v[1] + p.v[3]]
    } else if (it.k === 'art') {
      p.g = 'art'
      p.b = [it.x, it.y, it.x + it.w, it.y + it.h]
      p.pc = !!it.pc
      p.f = []
    } else if (it.k === 'text') {
      p.g = 'text'
      p.tw = textWidth(it.t, it.s)
      // Words that go on after others start where those end, whatever the font makes of them.
      if (it.a === 'after' && written) it.x = written.it.x + written.tw + 5
      written = p
      p.dx = it.a === 'end' ? -p.tw : it.a === 'middle' ? -p.tw / 2 : 0
      const tall = big(it.s) ? big(it.s)[1] / 12 : 1
      p.b = it.up ? [it.x - 7, it.y - 4 - p.tw / 2, it.x + 7, it.y - 4 + p.tw / 2] : [it.x + p.dx, it.y - 10 * tall, it.x + p.dx + p.tw, it.y + 3 * tall]
      if (it.rot) {
        const a = it.rot * Math.PI / 180, far = [p.dx, p.dx + p.tw].map(q => [it.x + q * Math.cos(a), it.y - 4 + q * Math.sin(a)])
        p.b = [Math.min(far[0][0], far[1][0]) - 5, Math.min(far[0][1], far[1][1]) - 5, Math.max(far[0][0], far[1][0]) + 5, Math.max(far[0][1], far[1][1]) + 5]
      }
    } else {
      p.g = it.k === 'area' ? 'area' : 'path'
      p.p = parse(it.d)
      p.f = flat(p.p)
      p.sw = it.sw ?? (plain.has(it.c) ? 1 : 2)
      if (wr && wr.thick && it.k === 'path' && (it.c !== 'link' || own[it.wr - 1]?.thick) && p.sw <= 6) p.sw *= wr.thick / 2
      let b = [Infinity, Infinity, -Infinity, -Infinity]
      for (const l of p.f) for (let k = 0; k < l.length; k += 2) b = [Math.min(b[0], l[k]), Math.min(b[1], l[k + 1]), Math.max(b[2], l[k]), Math.max(b[3], l[k + 1])]
      p.b = b
      p.crisp = plain.has(it.c) && p.f.every(l => l.every((v, k) => k < 2 || v === l[k - 2] || (k % 2 ? l[k - 1] === l[k - 3] : l[k + 1] === l[k - 1])))
    }
    if (p.who !== undefined) (s.byId.get(p.who) || s.byId.set(p.who, []).get(p.who)).push(p)
    if (it.ends) for (const e of it.ends) (s.linked.get(e) || s.linked.set(e, []).get(e)).push(p)
    return p
  })
  s.glow = glowing <= 150
  // What belongs together in a drawing: the ids one thing goes by, its parts, and what to say about it.
  s.kin = new Map(); s.wholes = new Map()
  for (const k of scene.kin || []) {
    for (const id of k.ids) s.kin.set(id, k)
    for (const id of k.of || []) (s.wholes.get(id) || s.wholes.set(id, []).get(id)).push(k)
  }
  const tones = new Set((scene.legend || []).map(l => l.c)), told = it => { const t = it.tip != null && s.tips[it.tip]; return !!t && (t.length > 1 || t[0] !== '' && !(s.byId.get(who(it)) || []).some(p => p.g === 'text' && p.it.t === t[0])) }
  // In a drawing, what has nothing to say beyond the name written on it is only there to be looked at.
  const alive = id => !scene.free || s.kin.has(id) || s.wholes.has(id) || s.linked.has(id) || (s.byId.get(id) || []).some(p => p.it.ends || told(p.it))
  // Grid and axes don't fade when something is picked out: they are how the rest is read.
  const context = scene.free ? p => !p.it.ends && !(p.who !== undefined && alive(p.who)) && !tones.has(p.it.c) : p => p.who === undefined && !p.it.ends && !/^(s\d|q|d-?\d|#)/.test(p.it.c || '')
  let a = 0, b = s.parts.length
  while (a < b && context(s.parts[a])) a++
  while (b > a && context(s.parts[b - 1])) b--
  // Pale ground under part of a plot lies under everything there, and words may stand on it.
  const ground = p => !scene.free && p.g === 'shape' && p.it.k === 'rect' && p.who === undefined && p.it.tip == null && (p.it.o ?? 1) < 0.25
  for (const p of s.parts) p.layer = p.i < a || ground(p) ? 'back' : p.i >= b || (context(p) && (p.it.s === 'tick' || p.it.s === 'axis')) ? 'front' : 'main'
  // The plate of a picture that lies on another stays as it is when marks fade, unless it covers some of them.
  for (const q of s.parts) if (q.it.lay && !s.parts.some(p => p.i < q.i && p.layer !== 'back' && overlap(p.b, q.b) > 0 && (!p.f || p.f.some(l => { for (let k = 2; k < l.length; k += 2) if (enters(l[k - 2], l[k - 1], l[k], l[k + 1], q.b)) return true })))) for (const p of s.parts) if (p.i >= q.i && context(p) && p.g !== 'text' && p.b[0] >= q.b[0] - 1 && p.b[2] <= q.b[2] + 1 && p.b[1] >= q.b[1] - 1 && p.b[3] <= q.b[3] + 1) p.layer = 'back'
  // A drawing with data in its shapes steps back behind the one picked out, as marks do.
  if (s.parts.some(p => p.it.of)) for (const p of s.parts) if (p.g === 'art') p.layer = 'main'
  // What each piece of text lies on decides its ink and its halo.
  const fills = s.parts.filter(p => (p.g === 'shape' || p.g === 'area') && (p.it.o ?? 1) * (p.fade || 1) >= 0.6)
  // Pale ground lets the paper through, and the edge around words on it has the colour of the two together.
  const washes = s.parts.filter(p => p.g === 'shape' && p.it.k === 'rect' && p.it.c && (p.it.o ?? 1) * (p.fade || 1) < 0.25)
  const holds = (f, x, y) => { let on = false; for (const l of f.f) for (let k = 0, j = l.length - 2; k < l.length; j = k, k += 2) if (l[k + 1] > y !== l[j + 1] > y && x < (l[j] - l[k]) * (y - l[k + 1]) / (l[j + 1] - l[k + 1]) + l[k]) on = !on; return on }
  for (const p of s.parts) {
    if (p.g !== 'text') continue
    p.wash = washes.filter(f => f.i < p.i && f.b[0] <= p.b[0] + 1 && f.b[2] >= p.b[2] - 1 && f.b[1] <= p.b[1] + 2 && f.b[3] >= p.b[3] - 2)
    if (p.it.on === 'band') { p.bare = p.calm = true; continue }
    if (p.it.on) { p.on = p.it.on; const own = p.who !== undefined && s.byId.get(p.who).find(q => q.g !== 'text'); p.calm = !!(own && own.wr && own.wr.soft); if (own) p.thin = (own.it.o ?? 1) * (own.fade || 1); if (own ? own.open : p.on !== 'card' && fills.some(f => f.open && f.it.c === p.on)) p.bare = true; continue }
    const x = (p.b[0] + p.b[2]) / 2, y = p.it.y - 4
    for (let k = fills.length - 1; k >= 0; k--) {
      const f = fills[k]
      // A rail or a rule that a word crosses is not what it lies on.
      if (f.b[3] - f.b[1] < (p.b[3] - p.b[1]) * 0.45) continue
      if (f.i < p.i && x >= f.b[0] && x <= f.b[2] && y >= f.b[1] && y <= f.b[3] && (f.g === 'shape' || [p.b[0] + 2, x, p.b[2] - 2].every(q => holds(f, q, y)))) {
        p.on = f.it.c; p.bare = f.open; p.thin = (f.it.o ?? 1) * (f.fade || 1)
        // Where one colour runs into another, the words lie on the shade at their height.
        if (f.wr && f.wr.to && f.it.c[0] === '#') p.on = '#' + blend(hex(f.it.c), hex(f.wr.to), clamp((y - f.b[1]) / (f.b[3] - f.b[1] || 1), 0, 1)).map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
        break
      }
    }
  }
  // A line across a bar in a colour of its own, such as a target, is as light or dark as it takes to be seen there.
  const dyed = fills.filter(f => f.g === 'shape' && f.it.c[0] === '#')
  if (dyed.length) for (const p of s.parts) if (p.g === 'path' && p.it.c === 'ink' && p.who !== undefined) {
    const x = (p.b[0] + p.b[2]) / 2, y = (p.b[1] + p.b[3]) / 2, f = dyed.find(f => f.i < p.i && x >= f.b[0] && x <= f.b[2] && y >= f.b[1] && y <= f.b[3])
    if (f) p.lies = f.it.c
  }
  // A pale eye on a fish or a wide pale sky is seen well enough as it was given; only what lies on the paper itself has to stand out from it.
  if (s.parts.length <= 3000) for (const p of s.parts) {
    if (p.g === 'text' || !p.it.c || p.it.c[0] !== '#') continue
    if ((p.b[2] - p.b[0]) * (p.b[3] - p.b[1]) > 0.2 * s.w * s.h) { p.given = true; continue }
    const mid = p.f && p.f[0] ? p.f[0].length >> 2 << 1 : 0, [x, y] = p.g === 'path' && p.f[0] ? [p.f[0][mid], p.f[0][mid + 1]] : [(p.b[0] + p.b[2]) / 2, (p.b[1] + p.b[3]) / 2]
    p.given = fills.some(f => f.i < p.i && f.it.c !== p.it.c && x >= f.b[0] && x <= f.b[2] && y >= f.b[1] && y <= f.b[3] && (f.g === 'shape' || holds(f, x, y)))
  }
  // The things of a free drawing are lit softly from above. Shades that stand for amounts stay as they are.
  if (scene.free) for (const p of s.parts) {
    // See-through strands show each other where they cross; a gap around them would eat their thin ends.
    p.bareEdge = p.g === 'area' && !!(p.wr && p.wr.fade) && slender(p.f)
    if ((p.g !== 'area' && p.it.k !== 'rect') || p.edge || p.wr && (p.wr.hatch || p.wr.fade) || !/^(#|s\d|other)/.test(p.it.c || '')) continue
    p.rim = p.g === 'area' && !!p.it.sw
    p.lit = (p.it.o ?? 1) >= 0.85 && Math.min(p.b[2] - p.b[0], p.b[3] - p.b[1]) >= 12 ? [p.b[1], p.b[3]] : null
  }
  // Pieces of one colour that touch are one thing, such as icing and its drips, and share their light.
  const lit = s.parts.filter(p => p.lit)
  if (lit.length < 400) for (let more = true, k = 0; more && k < 6; k++) {
    more = false
    for (const p of lit) for (const q of lit) {
      if (p === q || p.it.c !== q.it.c || p.b[0] > q.b[2] || q.b[0] > p.b[2] || p.b[1] > q.b[3] || q.b[1] > p.b[3]) continue
      const y0 = Math.min(p.lit[0], q.lit[0]), y1 = Math.max(p.lit[1], q.lit[1])
      if (p.lit[0] !== y0 || p.lit[1] !== y1 || q.lit[0] !== y0 || q.lit[1] !== y1) { p.lit = [y0, y1]; q.lit = [y0, y1]; more = true }
    }
  }
  s.pick = s.parts.filter(p => p.who !== undefined && p.b[0] <= p.b[2] && alive(p.who))
  s.plates = s.parts.filter(p => p.it.lay)
  s.many = new Set(s.pick.map(p => p.who)).size > 40
  // What lies under a solid shape can't be pointed at through it, even if that shape has nothing to say.
  s.cover = scene.free ? s.parts.filter(p => (p.g === 'area' || p.g === 'shape') && !p.open && (p.it.o ?? 1) * (p.fade || 1) >= 0.75 && !(p.who !== undefined && alive(p.who))) : []
  const named = id => { const l = s.byId.get(id) || [], t = l.find(p => p.it.tip != null && s.tips[p.it.tip]); return t ? s.tips[t.it.tip][0] : l.find(p => p.g === 'text')?.it.t }
  s.tipOf = id => {
    const l = s.byId.get(id) || [], k = s.kin.get(id)
    if (k) return s.tips[k.tip]
    for (const p of l) if (p.it.tip != null && s.tips[p.it.tip]) return s.tips[p.it.tip]
    const arrow = l.find(p => p.it.ends), ends = arrow && arrow.it.ends.map(named)
    if (ends && ends[0] && ends[1]) return [`${ends[0]} → ${ends[1]}`]
  }
  ready.set(scene, s)
  return s
}
/** Marks drawn later and lying inside this one. */
function inside(s, p) {
  if (p.inner) return p.inner
  const b = p.b, e = 0.5
  return p.inner = p.it.k !== 'rect' ? [] : s.parts.filter(q => q.i > p.i && q.who !== p.who && q.b[0] >= b[0] - e && q.b[1] >= b[1] - e && q.b[2] <= b[2] + e && q.b[3] <= b[3] + e)
}

/** A filled shape on a light page has just the colour it was given. */
const fillOf = c => (c[0] === '#' && mode === 'light' ? hex(c) : tone(c))
/** So pale that nothing would tell the shape from the paper, unless it lies on something else. */
const pale = p => p.g === 'shape' && p.it.c[0] === '#' && !p.given && mode === 'light' && contrast(hex(p.it.c), surface) < 1.12
function colourOf(p) {
  const it = p.it
  if (p.lies) return onFill(fillOf(p.lies))
  if (p.g !== 'text') return it.sh ? blend(tone(it.c), mode === 'dark' ? [8, 10, 16] : [20, 24, 40], it.sh / 100) : p.given ? hex(it.c) : p.g === 'path' ? tone(it.c) : fillOf(it.c)
  // Words in a drawing keep their colour, as light or dark as it takes to be read on what lies under them.
  if (/^[ag]#/.test(p.on || '') || /^[ag]#/.test(it.tc || '')) { const back = p.on ? tone(p.on) : surface, strong = /^[ag]?#/.test(p.on || '') && toLch(hex(p.on.slice(-7)))[1] > 0.1, own = it.tc ? (strong && /^[ag]#/.test(it.tc) ? hex(it.tc.slice(1, 8)) : tone(it.tc)) : it.s === 'quiet' ? soft : ink; return legible(own, back) }
  if (p.bare) return it.s === 'tick' || it.s === 'axis' || it.s === 'quiet' ? soft : ink
  if (it.s === 'inside' || (p.on && !/^(card|frame|grid|surface)$/.test(p.on))) return onFill(p.on ? groundOf(p) : surface)
  if (it.tc) return readable(tone(it.tc))
  if (it.c && it.c !== 'ink') return tone(it.c)
  return it.s === 'tick' || it.s === 'axis' || it.s === 'quiet' ? soft : ink
}
/** What words on a mark lie on: its colour, with the paper that shows through it. */
const groundOf = p => (p.thin < 1 ? blend(surface, fillOf(p.on), p.thin) : fillOf(p.on))
const paperBy = p => (p.wash || []).reduce((c, f) => blend(c, tone(f.it.c), (f.it.o ?? 1) * (f.fade || 1)), surface)
const haloOf = p => (p.calm || /^[ag]#/.test(p.on || '') ? null : p.bare ? surface : p.it.s === 'inside' ? null : p.on ? groundOf(p) : paperBy(p))

// ---- What is on the screen

const top = {
  tabs: el('div', 'tabs'), title: el('h1'), ways: el('div', 'ways'), sub: el('p', 'sub'), live: el('button', 'live'), legend: el('div', 'legend'), only: el('div', 'cuts'), notes: el('div', 'notes'), ramp: el('div', 'ramp'),
  stage: el('div', 'stage'), pane: el('div', 'pane'), player: el('div', 'player'), more: el('div', 'more'), lost: el('p', 'lost'), said: el('div', 'unseen'), tip: el('div', 'tip'),
}
top.pane.append(top.stage)
for (const t of [top.tabs, top.ways]) t.setAttribute('role', 'tablist')
top.ways.setAttribute('aria-label', 'Show as')
top.said.setAttribute('aria-live', 'polite')
top.tip.setAttribute('aria-hidden', 'true')
const layers = {}
for (const name of ['back', 'main', 'over', 'front']) {
  layers[name] = svg('svg', name)
  layers[name].setAttribute('aria-hidden', 'true')
  top.stage.append(layers[name])
}
const ghosts = svg('g'), crossline = svg('g'), hatches = svg('defs'), heads = svg('g', 'heads'), masks = svg('defs'), store = svg('svg', 'store')
store.append(hatches, masks)
top.stage.append(store)
const crowd = el('canvas')
crowd.setAttribute('aria-hidden', 'true')
crowd.hidden = true
layers.back.after(crowd)
const crowd2d = crowd.getContext('2d')
top.stage.tabIndex = 0
top.stage.setAttribute('role', 'group')

let picture = { wide: [], narrow: [], data: '', spec: '' }
let at = 0, beat = 0, narrow = '', now = null, nodes = [], leaving = [], scale = 1
let canCall = false

const hides = o => Math.min(1, o * 4)
function paint(n, rgb, o) {
  n.rgb = rgb; n.o = o
  if (!n.e) return
  const c = css(rgb)
  if (n.c !== c) {
    n.c = c
    const p = n.p, w = p.wr
    if (p.g === 'art') { n.e.setAttribute('fill', p.pc ? css(ink) : c); n.e.style.color = p.pc ? c : ''; for (const [e, k, v] of n.inks) e.setAttribute(k, v === '=own' ? 'currentColor' : artCss(v)) }
    else if (p.g === 'path') n.e.setAttribute('stroke', c)
    else if (p.edge) {
      n.e.setAttribute('fill', w.hatch ? hatched(c) : p.open && !w.soft ? (p.shut ? css(surface) : 'none') : c)
      if (w.soft && !w.hatch) n.e.setAttribute('fill-opacity', mode === 'dark' ? 0.3 : 0.22)
      n.e.setAttribute('stroke', p.open ? c : css(blend(rgb, ink, 0.45))); n.e.setAttribute('stroke-width', n2(p.edge))
    } else {
      n.e.setAttribute('fill', w && (w.shine || w.to) || p.lit ? washed(p, rgb) : c)
      // Its own colour, a little deeper, parts it from what it lies on.
      if (p.rim) n.e.setAttribute('stroke', css(blend(rgb, mode === 'dark' ? [6, 8, 18] : [18, 20, 40], 0.3)))
    }
    if (w && w.shadow && p.g !== 'text' && now && now.glow) n.e.style.filter = `drop-shadow(0 2px 3px rgba(10, 14, 30, ${mode === 'dark' ? 0.7 : 0.35}))`
    if (w && w.glow && p.g !== 'text') {
      if (now && now.glow) n.e.style.filter = `drop-shadow(0 0 ${mode === 'dark' ? 5 : 4}px ${c})`
      else if (p.g !== 'path' && !p.edge) { n.e.setAttribute('stroke', c); n.e.setAttribute('stroke-opacity', 0.3); n.e.setAttribute('stroke-width', 4) }
    }
    if (n.head) n.head.setAttribute('fill', c)
  }
  if (n.so !== o) {
    n.so = o
    // A pale hollow dot has a pale rim, and still hides the line below it.
    const all = n.p.shut ? hides(o) : o
    if (n.p.shut) if (o >= all) n.e.removeAttribute('stroke-opacity'); else n.e.setAttribute('stroke-opacity', n2(o / all))
    for (const e of n.head ? [n.e, n.head] : [n.e]) if (all >= 1) e.removeAttribute('opacity'); else e.setAttribute('opacity', n2(all))
  }
}
function edges(n) {
  const p = n.p
  if (p.edge) return
  if (p.g === 'shape') {
    const card = p.it.c === 'card' || pale(p)
    if (!card && !p.ring) n.e.removeAttribute('stroke')
    else {
      n.e.setAttribute('stroke', css(card ? tone('axis') : surface))
      n.e.setAttribute('stroke-width', card ? 2 : p.ring * 2)
    }
  } else if (p.g === 'area' && p.it.sw) {
    // Borders on a map are gaps, as between blocks.
    if (p.bareEdge) return
    if (!p.rim) n.e.setAttribute('stroke', css(surface))
    n.e.setAttribute('stroke-width', p.it.sw); n.e.setAttribute('stroke-linejoin', 'round')
  } else if (p.g === 'text') {
    const h = haloOf(p)
    if (h) { n.e.setAttribute('stroke', css(h)); n.e.setAttribute('stroke-width', 3) }
  }
}
function rest(n) {
  const p = n.p
  if (!n.e) { n.geo = p.v; return }
  if (p.g === 'art') return
  if (p.g === 'shape') { n.geo = p.v; n.e.setAttribute('d', outlineOf(p, p.v)) }
  else if (p.g === 'text') {
    n.geo = [p.it.x + p.dx, p.it.y]
    n.e.setAttribute('x', p.it.x); n.e.setAttribute('y', p.it.y)
    if (p.it.a && p.it.a !== 'start' && p.it.a !== 'after') n.e.setAttribute('text-anchor', p.it.a)
    if (p.it.iso) n.e.setAttribute('transform', `translate(${p.it.x} ${p.it.y}) matrix(.866 -.5 .866 .5 0 0) translate(${-p.it.x} ${-p.it.y + 4})`)
    if (p.it.rot) n.e.setAttribute('transform', `rotate(${p.it.rot} ${p.it.x} ${p.it.y - 4})`)
  } else {
    n.geo = p.p
    if (n.head) { const [d, h] = withHead(p.p, p.sw); n.e.setAttribute('d', strokeOf(p, d)); n.head.setAttribute('d', h) }
    else n.e.setAttribute('d', strokeOf(p, p.it.d))
  }
}
const make = p => dress({ p, geo: null, rgb: null, o: 1 })
// ---- A drawing made by hand

/** How the names of tags and attributes are really written, by how they arrive. */
const CAMEL = new Map('viewBox gradientUnits gradientTransform spreadMethod patternUnits patternContentUnits patternTransform clipPathUnits maskUnits maskContentUnits markerWidth markerHeight markerUnits refX refY stdDeviation attributeName repeatCount keyTimes keySplines calcMode preserveAspectRatio filterUnits primitiveUnits pathLength baseFrequency numOctaves stitchTiles tableValues linearGradient radialGradient clipPath animateTransform animateMotion feGaussianBlur feOffset feMerge feMergeNode feFlood feComposite feBlend feColorMatrix feDropShadow feTurbulence feComponentTransfer feFuncR feFuncG feFuncB feFuncA feMorphology'.split(' ').map(w => [w.toLowerCase(), w]))
const camel = w => CAMEL.get(w) || w
const PAINT = new Set(['fill', 'stroke', 'stop-color', 'flood-color', 'color'])
let arts = 0
function artTag([tag, at, kids = []], pre, inks) {
  if (/^(animate|set)/.test(tag) && calm.matches) return null
  const e = svg(camel(tag))
  for (const [k, v] of Object.entries(at)) {
    if (PAINT.has(k) && !/^(none|url)/.test(v)) inks.push([e, k, v])
    else e.setAttribute(camel(k), k === 'id' ? pre + v : k === 'href' ? '#' + pre + v.slice(1) : v.startsWith('url(#') ? 'url(#' + pre + v.slice(5) : v)
  }
  for (const c of kids) { const k = typeof c === 'string' ? document.createTextNode(c) : artTag(c, pre, inks); if (k) e.append(k) }
  return e
}
function artOf(it, inks) {
  const e = svg('svg', it.pc ? 'art piece' : 'art')
  e.dataset.pre = `art${arts + 1}-`
  if (it.over) e.style.overflow = 'hidden'
  for (const [k, v] of [['x', it.x], ['y', it.y], ['width', it.w], ['height', it.h], ['viewBox', it.vb]]) e.setAttribute(k, v)
  const g = artTag(it.art, `art${++arts}-`, inks)
  if (g) e.append(g)
  return e
}
/** A colour of a drawing. On a dark page the ground (`g#…`) turns dark like the paper it stands for. A thing stays as light or dark as it was next to other things, since that can be what the drawing is about: only the darkest greys come up a little, and the lightest go down. */
function artTone(c) {
  if (c[0] === '=') return tone(c.slice(1))
  const h = /^[ag]#/.test(c) ? c.slice(1) : c
  if (h[0] !== '#') return tone(h)
  const rgb = hex(h.slice(0, 7))
  if (mode !== 'dark') return rgb
  const [L, C, a] = toLch(rgb), strong = clamp((C - 0.02) / 0.12, 0, 1)
  if (c[0] === 'g') return fromLch([mix(mix(toLch(surface)[0], toLch(ink)[0], (1 - L) ** 0.85), clamp(L, 0.5, 0.82), strong), L > 0.8 && strong < 0.6 ? Math.min(C * 1.4, 0.1) : C, a])
  return fromLch([mix(L < 0.6 ? 0.26 + 0.567 * L : 0.6 + (L - 0.6) * 0.65, clamp(L, 0.5, 0.84), strong), C, a])
}
const artCss = c => { const [r, g, b] = artTone(c).map(Math.round), a = /#.{8}$/.test(c) ? parseInt(c.slice(-2), 16) / 255 : 1; return a < 1 ? `rgba(${r}, ${g}, ${b}, ${n2(a)})` : css([r, g, b]) }

function dress(n) {
  const p = n.p, it = p.it
  if (p.g === 'art') { n.inks = []; n.e = artOf(it, n.inks); return n }
  if (p.g === 'text') {
    n.e = svg('text', (FONT[it.s] ? it.s : 'label') + (it.up ? ' up' : ''))
    if (it.b) n.e.append(...it.b.map(([t, on]) => { const e = svg('tspan'); e.textContent = t; if (on) e.style.fontWeight = 650; return e })); else n.e.textContent = it.t
    if (big(it.s)) { n.e.style.fontSize = `calc(${big(it.s)[1]}px * var(--fit))`; n.e.style.fontWeight = big(it.s)[0] }
  } else {
    n.e = svg('path', p.edge ? 'edged' : p.g === 'shape' ? 'shape' : p.crisp && !p.wr ? 'crisp' : '')
    if (p.off) n.e.setAttribute('visibility', 'hidden')
    if (p.edge && p.wr.dash) n.e.setAttribute('stroke-dasharray', '5 3.5')
    if (p.g === 'path') {
      n.e.setAttribute('fill', 'none')
      n.e.setAttribute('stroke-width', n2(p.sw)); if (p.sw > 6) n.e.style.strokeLinecap = 'butt'
      if (it.dash || (p.wr && p.wr.dash)) n.e.setAttribute('stroke-dasharray', p.sw > 3 ? `${n2(p.sw * 2)} ${n2(p.sw * 1.8)}` : '6 4')
      // What moves shows which way it goes.
      if (it.arrow && !(it.lap && !it.ends && !calm.matches)) n.head = svg('path')
    }
  }
  edges(n)
  return n
}

/** Marks keep their identity by id; labels by id and words; grid and ticks by being the same thing in the same place. */
function keyed(list) {
  const keys = new Map(), count = new Map()
  let drawn = 0
  for (const n of list) {
    const it = n.p.it
    let k
    if (n.p.g === 'art' && !n.p.pc) { keys.set('art\n' + drawn++, n); continue }
    if (n.p.who !== undefined) k = (n.p.pc ? 'piece' : n.p.g === 'text' ? 'text ' + it.t : n.p.g === 'path' ? 'path' + (it.part ?? '') : 'fill') + '\n' + n.p.who
    else k = JSON.stringify([it.k, it.t, it.s, it.x, it.y, it.w, it.h, it.d, it.c])
    const seen = count.get(k) || 0
    count.set(k, seen + 1)
    keys.set(k + '\n' + seen, n)
  }
  return keys
}

const NUMBER = /-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g
/** What is different between two states of one drawing and can move from the first to the second: level, place, angle, size, colour. `null` when it is another drawing. */
function between(a, b, out = []) {
  if (a.tagName !== b.tagName || a.childNodes.length !== b.childNodes.length) return null
  for (const { name, value } of [...b.attributes]) {
    const was = a.getAttribute(name) ?? (/opacity$/.test(name) ? '1' : null)
    if (was === null || was === value || /art\d+-/.test(value) || value.includes('#')) continue
    const form = value.replace(NUMBER, '#')
    if (was.replace(NUMBER, '#') === form) out.push([b, name, was.match(NUMBER).map(Number), value.match(NUMBER).map(Number), form])
  }
  for (let i = 0; i < b.children.length; i++) if (!between(a.children[i], b.children[i], out)) return null
  return out
}

const TIME = 360
const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2)
const easeOut = k => 1 - (1 - k) ** 3
let motion = null
/** What a live picture knows about its source, and when each of its lines last got longer, by its id. */
let feed = null, masked = 0, onScreen = true
const grew = new Map()

function show(scene, how, pacing) {
  const { time = TIME, flat: steady = false } = pacing || {}
  if (how === 'flow') { move_on(scene, time, steady); return }
  const s = prepare(scene), first = !now
  drop()
  const old = [...nodes, ...leaving]
  const interrupted = !!motion
  if (motion) { cancelAnimationFrame(motion.frame); for (const n of leaving) paint(n, n.rgb, n.o * motion.gone) }
  const moving = how === 'move' && !first && !calm.matches && document.visibilityState !== 'hidden'
  const from = moving ? keyed(old) : new Map()
  now = s
  for (const l of [...Object.values(layers), drawnOn, underlay]) l.replaceChildren()
  ghosts.replaceChildren()
  leaving = []
  // Past this many shapes the move is drawn on a canvas, and the shapes become elements again when they arrive.
  const shapes = l => l.reduce((c, n) => c + ((n.p || n).g === 'shape'), 0)
  const heavy = moving && shapes(s.parts) + shapes(old) > 800
  nodes = s.parts.map(p => (heavy && p.g === 'shape' ? { p, geo: null, rgb: null, o: 1, e: null } : make(p)))
  const group = { back: [], main: [], front: [] }, moves = [], fresh = []
  const to = keyed(nodes), used = new Set()
  if (moving) for (const [k, n] of to) {
    const m = from.get(k)
    if (m && n.p.g === 'art') { paint(n, colourOf(n.p), n.p.pc ? (n.p.it.o ?? 1) * (n.p.fade || 1) * dim(n.p) : 1); const turns = between(m.e, n.e); if (turns) { n.turns = turns; used.add(m) } } else if (m && m.geo) { n.was = m; used.add(m) }
  }
  // From one moment to the next a word that changes is swapped at once, so that it can be read all the time.
  if (moving && pacing) for (const [n, m] of swapped(nodes, old, used)) { n.was = m; used.add(m); m.o = (n.p.it.o ?? 1) * (n.p.fade || 1) * dim(n.p) }
  const paths = nodes.reduce((c, n) => c + (n.was && n.p.p ? 1 : 0), 0), fine = paths > 150 ? 16 : 48
  let i = 0
  for (const n of nodes) {
    const goal = colourOf(n.p), o = (n.p.it.o ?? 1) * (n.p.fade || 1) * dim(n.p), m = n.was
    if (n.e) group[n.p.layer].push(n.e)
    if (n.turns) { if (n.turns.length) { const move = { n, turns: n.turns, wait: 0 }; moves.push(move); step(move, 0) }; n.o = o; n.turns = null; continue }
    if (n.head) group[n.p.layer].push(n.head)
    rest(n)
    if (m) {
      const move = { n, rgb0: m.rgb, rgb1: goal, o0: m.o, o1: o, wait: 0, same: m.rgb.every((v, j) => v === goal[j]) }
      const a = m.geo, b = n.geo
      if (Array.isArray(a) && Array.isArray(b)) { move.a = a; move.b = b; move.still = a.every((v, j) => Math.abs(v - b[j]) < 0.05) }
      else {
        const closed = n.p.g !== 'path'
        ;[move.a, move.b] = paired(Array.isArray(a) ? parse(box(a)) : a, Array.isArray(b) ? parse(box(b)) : b, closed, fine)
        move.still = m.p.it.d !== undefined && m.p.it.d === n.p.it.d
      }
      if (move.still && move.o0 === o && move.same) { paint(n, goal, o); continue }
      if (n.p.who !== undefined) move.wait = i++
      n.was = null
      moves.push(move)
      // A halo in the colour of where the label is going would blot it out on the way.
      if (n.p.g === 'text') { if (move.same) edges(n); else n.e.removeAttribute('stroke'); move.swift = !!pacing }
      step(move, 0)
    } else if (moving && !(steady && n.p.g === 'text')) { paint(n, goal, 0); fresh.push([n, o]) }
    else paint(n, goal, o)
  }
  for (const m of moves) m.wait = i > 1 && !steady ? m.wait / i * 70 : 0
  for (const m of old) if (moving && !used.has(m) && !(pacing && m.p.g === 'text') && m.o > 0.02 && (m.e || heavy)) { leaving.push(m); if (heavy && m.p.g === 'shape') m.e = null; if (m.e) ghosts.append(m.e); if (m.head) ghosts.append(m.head) }
  layers.main.append(ghosts)
  for (const [name, list] of Object.entries(group)) layers[name].append(...list)
  layers.front.append(heads, drawnOn, band, crossline); layers.back.append(underlay)
  const tall = Math.max(floor, moving && motion ? Math.max(motion.h, s.h) : moving ? Math.max(shownHeight, s.h) : s.h)
  fit(tall)
  if (!moving) { motion = null; crowd.hidden = true; settled(); return }
  top.stage.setAttribute('aria-busy', 'true')
  const flying = heavy ? [leaving.filter(n => !n.e), nodes.filter(n => !n.e)] : null
  crowd.hidden = !heavy
  if (heavy) swarm(flying, 1)
  const run = motion = { moves, fresh, h: tall, gone: 1, start: performance.now(), curve: steady ? k => k : interrupted ? easeOut : ease }
  const tick = t => {
    const ms = t - run.start
    let live = false
    for (const m of moves) {
      const k = clamp((ms - m.wait) / time, 0, 1)
      if (k < 1) live = true
      if (!m.done) step(m, k === 1 ? 1 : run.curve(k))
      if (k === 1 && !m.done) { m.done = true; if (m.n.e) edges(m.n); rest(m.n) }
    }
    run.gone = 1 - clamp(ms / 130, 0, 1)
    ghosts.setAttribute('opacity', n2(run.gone))
    const come = clamp((ms - time * 0.65) / (time * 0.45), 0, 1)
    if (come !== run.come) for (const [n, o] of fresh) paint(n, n.rgb, o * come)
    run.come = come
    if (heavy) swarm(flying, run.gone)
    if (live || come < 1) { run.frame = requestAnimationFrame(tick); return }
    motion = null
    leaving = []
    ghosts.replaceChildren()
    if (heavy) {
      const full = { back: [], main: [ghosts], front: [] }
      for (const n of nodes) {
        if (!n.e) { const { rgb, o } = n; dress(n); rest(n); paint(n, rgb, o) }
        full[n.p.layer].push(n.e)
        if (n.head) full[n.p.layer].push(n.head)
      }
      for (const [name, list] of Object.entries(full)) layers[name].replaceChildren(...list)
      layers.front.append(heads, drawnOn, band, crossline); layers.back.append(underlay)
      crowd.hidden = true
    }
    fit(Math.max(s.h, floor))
    settled()
  }
  run.frame = requestAnimationFrame(tick)
}
/** The words that take the place of others: of the same thing, in the same spot, or the same one in the row of all that are left in that look. */
function swapped(nodes, old, used) {
  const out = [], words = l => l.filter(n => n.p.g === 'text'), now = new Set(words(nodes).filter(n => !n.was)), had = new Set(words(old).filter(n => n.geo && !used.has(n)))
  const look = it => it.s + (it.a || ''), ways = [it => it.id === undefined ? null : it.id + '\n' + look(it), it => [it.x, it.y, look(it)].join(), look]
  for (const way of ways) {
    const left = new Map(), count = new Map()
    for (const m of had) { const k = way(m.p.it); if (k !== null) left.set(k, [...(left.get(k) || []), m]) }
    for (const n of now) { const k = way(n.p.it); count.set(k, (count.get(k) || 0) + 1) }
    for (const n of now) {
      const k = way(n.p.it), l = left.get(k)
      if (!l || !l.length || way === look && count.get(k) !== l.length + (l.taken || 0)) continue
      l.taken = (l.taken || 0) + 1
      const m = l.shift(); out.push([n, m]); now.delete(n); had.delete(m)
    }
  }
  return out
}
/** While a picture plays, a pinned thing stays bright and the rest stands back. */
let spot = null
function dim(p) {
  if (!spot || p.layer === 'back' || p.layer === 'front') return 1
  return spot.tone ? (p.it.c === spot.tone ? 1 : 0.15) : p.who === spot.id || (p.it.ends && p.it.ends.includes(spot.id)) ? 1 : 0.15
}
const inks = new WeakMap()
function swarm([old, fresh], gone) {
  const k = scale * (window.devicePixelRatio || 1), w = Math.round(now.w * k), h = Math.round(shownHeight * k), g = crowd2d
  if (crowd.width !== w || crowd.height !== h) { crowd.width = w; crowd.height = h; crowd.style.width = now.w * scale + 'px'; crowd.style.height = shownHeight * scale + 'px' }
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.clearRect(0, 0, w, h)
  g.setTransform(k, 0, 0, k, 0, 0)
  g.strokeStyle = css(surface)
  const put = (n, fade) => {
    const o = n.o * fade, [x, y, w, h, a, b, c, d] = n.geo
    if (o < 0.01) return
    g.globalAlpha = o
    let ink = inks.get(n.rgb)
    if (!ink) inks.set(n.rgb, ink = css(n.rgb))
    g.fillStyle = ink
    g.beginPath()
    if (a === b && b === c && c === d) { if (a * 2 >= w - 0.01 && w === h) g.arc(x + a, y + a, a, 0, 7); else if (a) g.roundRect(x, y, w, h, a); else g.rect(x, y, w, h) } else g.roundRect(x, y, w, h, [a, b, c, d])
    if (n.p.edge) {
      g.globalAlpha = o * (!n.p.open ? 1 : n.p.wr.soft || n.p.wr.hatch ? 0.25 : 0)
      if (n.p.shut) { g.globalAlpha = hides(o); g.fillStyle = css(surface) }
      g.fill()
      g.globalAlpha = o; g.strokeStyle = ink; g.lineWidth = n.p.edge
      g.stroke()
      g.strokeStyle = css(surface)
      return
    }
    const gap = n.p.ring * 2 + (n.gap || 0)
    if (gap > 0.1) { g.lineWidth = gap; g.stroke() }
    g.fill()
  }
  if (gone > 0) for (const n of old) put(n, gone)
  for (const n of fresh) put(n, 1)
}
function step(m, k) {
  if (m.turns) { for (const [e, name, a, b, form] of m.turns) { let i = 0; e.setAttribute(name, form.replace(/#/g, () => { const v = k >= 1 ? b[i] : mix(a[i], b[i], k); i++; return +v.toFixed(3) })) } return }
  const n = m.n
  // Marks crossing each other in one colour stay apart by a hairline of background that comes and goes with the move.
  n.gap = 2 * Math.sin(Math.PI * k)
  if (!m.still) {
    if (Array.isArray(m.a)) {
      const g = n.geo = m.g || (m.g = m.a.slice())
      for (let i = 0; i < g.length; i++) g[i] = mix(m.a[i], m.b[i], k)
      if (!n.e) { /* The canvas draws it. */ }
      else if (n.p.g === 'shape') {
        n.e.setAttribute('d', outlineOf(n.p, g))
        if (n.p.it.c !== 'card' && !n.p.edge) { if (!m.ring) n.e.setAttribute('stroke', m.ring = css(surface)); n.e.setAttribute('stroke-width', n2(n.p.ring * 2 + n.gap)) }
      }
      else { n.e.setAttribute('x', n2(g[0] - n.p.dx)); n.e.setAttribute('y', n2(g[1])) }
    } else {
      const g = n.geo = { c: m.b.c, n: m.a.n.map((v, i) => mix(v, m.b.n[i], k)) }
      if (n.head) { const [d, h] = withHead(g, n.p.sw); n.e.setAttribute('d', strokeOf(n.p, d)); n.head.setAttribute('d', h) }
      else n.e.setAttribute('d', strokeOf(n.p, g))
    }
  }
  // Halfway between two colours a word would be as grey as what it stands on.
  paint(n, m.same ? m.rgb1 : m.swift ? (k < 0.5 ? m.rgb0 : m.rgb1) : blend(m.rgb0, m.rgb1, k), mix(m.o0, m.o1, k))
}
const ROUND = 16, moves = p => p.g === 'path' && (p.it.mv || p.it.lap || p.it.go)
const animate = (kind, o) => { const e = svg(kind); for (const k in o) e.setAttribute(k, o[k]); e.setAttribute('repeatCount', 'indefinite'); return e }
/** One thing on its way, with the name it carries. */
function traveller(p, r) {
  const g = svg('g'), c = svg('circle'), t = tone(p.it.c)
  c.setAttribute('r', n2(r)); c.setAttribute('fill', css(p.it.c === 'link' ? blend(t, ink, 0.55) : p.it.c === 'axis' ? ink : t))
  if (r > 3) { c.setAttribute('stroke', css(surface)); c.setAttribute('stroke-width', 1.5) }
  g.append(c)
  if (p.it.tag) {
    const l = svg('text')
    l.textContent = p.it.tag; l.setAttribute('x', n2(r + 5)); l.setAttribute('y', 4)
    l.setAttribute('fill', css(ink)); l.setAttribute('stroke', css(surface)); l.setAttribute('stroke-width', 3)
    g.append(l)
  }
  return [g, c]
}
/** The spot a share of the way along the lines of a path. */
function partWay(lines, k) {
  const long = lines.map(l => { let s = 0; for (let i = 2; i < l.length; i += 2) s += Math.hypot(l[i] - l[i - 2], l[i + 1] - l[i - 1]); return s })
  let left = long.reduce((a, b) => a + b, 0) * k
  for (const [j, l] of lines.entries()) {
    if (left > long[j]) { left -= long[j]; continue }
    for (let i = 2; i < l.length; i += 2) {
      const s = Math.hypot(l[i] - l[i - 2], l[i + 1] - l[i - 1])
      if (left <= s && s > 0) return [mix(l[i - 2], l[i], left / s), mix(l[i - 1], l[i + 1], left / s)]
      left -= s
    }
  }
  const l = lines.at(-1)
  return [l.at(-2), l.at(-1)]
}
/** A line drawn as time goes by, with a dot at its end. */
function byClock(p) {
  const out = svg('g'), at = p.it.at.split(';').map(Number), go = p.it.go.split(';'), rs = p.it.rs && p.it.rs.split(';'), a = at[0], b = at.at(-1)
  const [who, c] = traveller(p, rs ? +rs[0] : clamp(p.sw + 2.6, 3.5, 6)), done = svg('path')
  const xy = go.map(s => s.split(',').map(Number)), far = [0]
  for (let k = 1; k < xy.length; k++) far.push(far[k - 1] + Math.hypot(xy[k][0] - xy[k - 1][0], xy[k][1] - xy[k - 1][1]))
  if (p.it.c !== 'axis') {
    done.setAttribute('d', 'M' + xy.map(q => q.join(' ')).join('L')); done.setAttribute('fill', 'none'); done.setAttribute('stroke', css(tone(p.it.c))); done.setAttribute('stroke-width', p.sw + 0.6); done.setAttribute('stroke-linejoin', 'round')
    out.append(done)
  }
  if (calm.matches) { who.setAttribute('transform', `translate(${xy.at(-1)})`); if (rs) c.setAttribute('r', rs.at(-1)); out.append(who); return out }
  // Before its first moment and after its last a thing stays where it is.
  const full = v => [...(a > 0 ? [v[0]] : []), ...v, ...(b < 1 ? [v.at(-1)] : [])].join(';'), times = full(at.map((t, i) => t)).split(';')
  if (a > 0) times[0] = 0
  if (b < 1) times[times.length - 1] = 1
  const when = { dur: ROUND + 's', begin: '0s', calcMode: 'linear', keyTimes: times.join(';') }
  who.append(animate('animateMotion', { ...when, values: full(go) }))
  if (rs) c.append(animate('animate', { ...when, attributeName: 'r', values: full(rs) }))
  const total = Math.max(far.at(-1), 0.1)
  done.setAttribute('stroke-dasharray', `${n2(total + 1)} ${n2(total + 1)}`)
  done.append(animate('animate', { ...when, attributeName: 'stroke-dashoffset', values: full(far.map(f => n2(total + 1 - f))) }))
  if (a > 0 || b < 0.93) who.append(animate('animate', { attributeName: 'opacity', dur: ROUND + 's', begin: '0s', calcMode: 'discrete', keyTimes: [0, ...(a > 0 ? [a] : []), ...(b < 0.93 ? [b + 0.012] : [])].join(';'), values: [a > 0 ? 0 : 1, ...(a > 0 ? [1] : []), ...(b < 0.93 ? [0] : [])].join(';') }))
  out.append(who)
  return out
}
/** What moves along a path; `k` is its place among all that do, which spreads their starts. */
function traffic(p, k = p.lane || 0) {
  if (p.it.go) return byClock(p)
  if (p.it.lap) {
    const secs = Math.abs(p.it.lap), from = (k * 0.618) % 1, [g] = traveller(p, p.it.tr || clamp(p.sw * 0.7 + 2, 3, 6))
    if (calm.matches) { g.setAttribute('transform', `translate(${partWay(p.f, p.it.lap < 0 ? 1 - from : from)})`); return g }
    g.append(animate('animateMotion', { path: p.it.d, dur: n2(secs) + 's', begin: -n2(secs * from) + 's', ...(p.it.lap < 0 ? { calcMode: 'linear', keyPoints: '1;0', keyTimes: '0;1' } : {}) }))
    return g
  }
  const g = svg('g'), long = p.f.reduce((s, l) => { for (let k = 2; k < l.length; k += 2) s += Math.hypot(l[k] - l[k - 2], l[k + 1] - l[k - 1]); return s }, 0)
  if (long < 12) return g
  const wide = p.sw > 7, many = clamp(Math.round(long / 100 * (0.7 + (wide ? 2 + p.sw / 14 : p.sw / 2))), 1, 26), secs = Math.max(long / 60, 0.8)
  g.setAttribute('fill', css(blend(tone(p.it.c), ink, p.it.c === 'link' ? 0.55 : 0.2)))
  for (let k = 0; k < many; k++) {
    const c = svg('circle'), go = svg('animateMotion'), off = wide ? ((k * 0.618) % 1 - 0.5) * (p.sw - 5) : 0
    c.setAttribute('r', n2(wide ? 1.7 : clamp(p.sw * 0.5 + 1.1, 1.7, 3)))
    if (off) c.setAttribute('cy', n2(off))
    go.setAttribute('path', p.it.d); go.setAttribute('dur', n2(secs) + 's'); go.setAttribute('begin', n2(-secs * (k + (wide ? (k * 0.382) % 1 : 0)) / many) + 's'); go.setAttribute('repeatCount', 'indefinite')
    c.append(go)
    g.append(c)
  }
  return g
}
function settled() {
  top.stage.removeAttribute('aria-busy')
  if (now) {
    const all = now.parts.filter(p => moves(p) && !(calm.matches && p.it.mv))
    all.slice(0, all.some(p => p.it.mv) ? 150 : 600).forEach((p, k) => { p.lane = k; layers.main.append(traffic(p)) })
  }
  if (pinned && !(pinned.tone ? now.parts.some(p => p.it.c === pinned.tone) : now.byId.has(pinned.id))) pinned = null
  drawMarkup()
  drawHeads()
  light()
  if (pointer) point(pointer)
}

let shownHeight = 0
/** The width inside the margins a paper of its own gets. */
function roomOf() {
  if (!page.clientWidth) return 0
  const c = getComputedStyle(page)
  return page.clientWidth - (parseFloat(c.paddingLeft) || 0) - (parseFloat(c.paddingRight) || 0)
}
function fit(h) {
  if (!now) return
  const room = roomOf()
  // Small screens may draw a little larger than life; a wide scene is only ever made smaller.
  scale = room && picture.still ? room / now.w : room ? Math.min(room / now.w, views() === picture.narrow ? 1.31 : views() === picture.middle ? 1.25 : now.w > 900 ? 1.09 : Math.max(1, 720 / now.w)) : 1
  // Past the point where words can be read, a picture slides sideways instead of shrinking.
  const slides = room > 0 && scale < 0.7
  if (slides) scale = 0.85
  top.pane.classList.toggle('slides', slides)
  shownHeight = h ?? shownHeight
  const w = now.w * scale
  for (const l of Object.values(layers)) {
    l.setAttribute('viewBox', `0 0 ${now.w} ${shownHeight}`)
    l.setAttribute('width', w); l.setAttribute('height', shownHeight * scale)
  }
  top.stage.style.width = w + 'px'
  // What the picture can do is said at its own edge, not at that of a wider window.
  top.more.style.setProperty('--past', Math.max(room - w, 0) + 'px')
  top.stage.style.height = shownHeight * scale + 'px'
  if (slides) follow()
  fades()
}
function fades() {
  const p = top.pane, on = p.classList.contains('slides')
  p.classList.toggle('before', on && p.scrollLeft > 4)
  p.classList.toggle('after', on && p.scrollLeft < p.scrollWidth - p.clientWidth - 4)
}
top.pane.addEventListener('scroll', fades, { passive: true })

/** The one box in colour among plain ones is what the picture is about, so a wide picture opens there. */
function find() {
  if (now.found) return
  now.found = true
  const boxes = (now.scene.items || []).filter(it => it.k === 'rect' && it.id !== undefined), lit = boxes.filter(it => /^(s\d|#)/.test(it.c || ''))
  if (lit.length !== 1 || boxes.length < 4) return
  top.pane.scrollLeft = (lit[0].x + lit[0].w / 2) * scale - top.pane.clientWidth / 2
}
/** While a wide sequence plays, the newest message stays on the screen. */
function follow() {
  find()
  const list = beat > 0 && now.scene.items ? now.scene.items.filter(it => it.arrow && it.ends && (it.o ?? 1) === 1) : []
  const it = list[list.length - 1], xs = it && [...it.d.matchAll(/[ML](-?[\d.]+)|H(-?[\d.]+)/g)].map(m => +(m[1] ?? m[2]))
  const pane = top.pane, room = pane.clientWidth
  if (beat === 0) { if (pane.scrollLeft && playing) pane.scrollTo({ left: 0 }); return }
  if (!xs || !xs.length) return
  const lo = Math.min(...xs) * scale - 40, hi = Math.max(...xs) * scale + 40
  if (lo >= pane.scrollLeft && hi <= pane.scrollLeft + room) return
  pane.scrollTo({ left: Math.max(0, (lo + hi) / 2 - room / 2), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}

// ---- Flame graphs: a click makes one box as wide as the picture

let zoom = null, zoomedOnce = false
const framesOf = s => { const f = s && s.flame; if (!f) return null; if (!f.map) f.map = new Map(f.rows.map(r => [r[0], r])); return f.map }
/** Whether one box lies under another, or is the same one. Starts and widths are parts in a million, with one decimal. */
const under = (r, top) => r === top || r[3] > top[3] && r[1] >= top[1] - 0.06 && r[1] + r[2] <= top[1] + top[2] + 0.16
const signs = new Intl.Segmenter()
function fitted_name(name, amount, room) {
  const full = name + '  ' + amount
  if (textWidth(full, 'inside') <= room) return full
  if (textWidth(name, 'inside') <= room) return name
  // In the letters a reader sees, so that no accent or emoji is cut in two.
  const letters = Array.from(signs.segment(name), q => q.segment)
  while (letters.length && textWidth(letters.join('') + '…', 'inside') > room) letters.pop()
  return letters.length > 5 ? letters.join('').trimEnd() + '…' : ''
}
/** The same picture with `id` across all of it, what it was called by above and what it calls below. */
function zoomed(scene, id) {
  const map = framesOf(scene), me = map && id != null && map.get(id), f = scene.flame
  if (!me || me[2] > 999999) return scene
  if (!f.made) f.made = new Map()
  if (f.made.has(id)) return f.made.get(id)
  const items = scene.items.filter(it => !map.has(it.id)), k = f.w / me[2]
  let low = scene.h
  for (const q of f.rows) {
    const [who, from, wide, deep, name, c, amount, tip] = q, above = q !== me && under(me, q)
    if (!above && !under(q, me)) continue
    const w = above ? f.w : wide * k
    if (w < 0.35) continue
    const x = f.x + (above ? 0 : (from - me[1]) * k), y = f.y + deep * f.step, b = Math.max(w - 1.5, 0.6)
    low = Math.max(low, y + f.step + 4)
    items.push({ k: 'rect', x, y, w: b, h: f.tall, r: Math.min(3, b / 2), c, id: who, tip, ...(above ? { o: 0.5 } : null) })
    const t = b < 36 ? '' : fitted_name(above && !deep ? '← Show everything' : name, above && !deep ? '' : amount, b - 12).trimEnd()
    if (t) items.push({ k: 'text', x: x + 6, y: y + f.tall / 2 + 4.2, t, s: 'inside', id: who, on: c })
  }
  const next = { ...scene, items, h: low }
  f.made.set(id, next)
  return next
}
function zoomTo(id) {
  const scene = sceneOf(views()[at]), map = framesOf(scene), me = map && map.get(id)
  id = !me || me[2] > 999999 || id === zoom ? null : id
  if (id === zoom) return
  zoom = id; zoomedOnce = true; pointer = null; keyed_at = null
  show(zoomed(scene, zoom), 'move')
  top.said.textContent = zoom ? `${me[4]}, ${me[6]}, fills the picture` : 'Everything is shown'
}
/** Something too small to read among everything opens with what it lies in. */
function openingZoom(scene) {
  const map = framesOf(scene), list = map ? (scene.notes || []).flatMap(n => n.ids).map(id => map.get(id)).filter(Boolean) : []
  if (!list.length || Math.max(...list.map(r => r[2])) / 1e6 * scene.flame.w >= 60) return null
  const sum = list.reduce((a, r) => a + r[2], 0)
  // With some room around it where that leaves it readable, or else right under what calls it.
  const holds = least => scene.flame.rows.reduce((best, r) => (r[2] >= least && !list.includes(r) && list.every(q => under(q, r)) && (!best || r[3] > best[3]) ? r : best), null)
  const roomy = holds(sum * 1.7), best = roomy && Math.max(...list.map(r => r[2])) / roomy[2] * scene.flame.w >= 40 ? roomy : holds(0)
  return best && best[2] < 7e5 ? best[0] : null
}

// ---- Notes: what was found, and the marks it is about

let noted = null, chosen = null, turn = 0
const notesOf = () => (now && now.scene.notes) || []
/** The marks of a note. In a flame graph all that runs under them belongs to them. */
function idsOf(list) {
  const map = framesOf(now.scene), out = new Set()
  for (const n of list) for (const id of n.ids) {
    const me = map && !n.only && map.get(id)
    if (!me) { out.add(id); if (n.to) for (const q of n.to.ids) out.add(q) }
    else for (const r of now.scene.flame.rows) if (under(r, me)) out.add(r[0])
  }
  return [...out]
}
function drawNotes(scene) {
  const list = scene.notes || [], many = list.filter(n => n.ids.length && !n.as).length > 1
  noted = chosen = null
  // Steps with a note each keep the room of the one with the most, so the picture stays where it is.
  const most = Math.max(...(stepsOf(views()[at]) || [{ scene }]).map(s => (s.scene.notes || []).filter(n => (n.t || n.say) && !n.as).length))
  top.notes.hidden = !most
  top.notes.style.minHeight = most ? most * 28 + 'px' : ''
  let k = 0
  top.notes.replaceChildren(...list.map((n, i) => {
    const b = el(n.ids.length ? 'button' : 'p', 'note'), words = el('span', '', n.t)
    if (n.say) words.append(' ', el('small', '', n.say))
    b.hidden = !n.t && !n.say
    if (n.as) b.classList.add('unseen')
    if (many && n.ids.length && !n.as) b.append(numberOf(n, ++k))
    if (n.key) { const e = el('i', 'key'); e.style.background = css(tone(n.c || 'other')); b.append(e) }
    b.append(words)
    if (!n.ids.length) return b
    b.type = 'button'
    b.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') { noted = i; light() } })
    b.addEventListener('pointerleave', () => { noted = null; light() })
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) { noted = i; light() } })
    b.addEventListener('blur', () => { noted = null; light() })
    b.addEventListener('click', () => {
      if (motion || playing) return
      const map = framesOf(now.scene)
      if (map) {
        // Each further press goes to the next place it was called from.
        const all = n.ids.filter(id => map.has(id) && map.get(id)[2] < 999999)
        turn = chosen === i ? turn + 1 : 0
        chosen = turn < all.length ? i : null
        zoomTo(chosen === null ? null : all[turn])
      } else { chosen = chosen === i ? null : i; pinned = null; light() }
      for (const [j, q] of [...top.notes.children].entries()) q.classList.toggle('on', j === chosen)
    })
    return b
  }))
}
/** Whether the words of a note stand above the picture, by themselves or because they found no place in it. */
const outside = n => !n.as || n.ids.length > 0 && n.as.every(t => t === 'mark') && !!(n.t || n.say) && !inPicture.has(notesOf().indexOf(n))
/** The notes above the picture that have a number, on them and at what they are about: all of them when there are several, when one had to leave the picture, or when it has a colour that nothing else would show. */
const countedNotes = () => { const l = notesOf().filter(n => n.ids.length && outside(n)); return l.length > 1 || l.some(n => n.as || n.c) ? l : [] }
/** What the notes light up while nothing else is picked out. */
function noteLight() {
  const all = notesOf(), i = noted ?? (framesOf(now.scene) ? null : chosen)
  // Words that stand beside their mark point at it already, so nothing else has to step back.
  const list = (i === null ? all.filter(outside) : [all[i]]).filter(n => n && n.ids.length)
  // A point of a line or a band is no piece of its own: what it lies on stays bright with it.
  return list.length ? { ids: [...idsOf(list), ...list.flatMap(n => (n.at || []).map(q => q[0]))], box: 'note ' + (i ?? 'all') + zoom, notes: list } : null
}
/** The stretch of a line that a note is about, or a single point of it. */
function drawStretch(g, n) {
  // A date marked across the plot is no point of the lines it crosses.
  if (n.in) return
  for (const [id, d] of [...n.at || [], ...n.to && n.to.at || []]) {
    const line = (now.byId.get(id) || []).find(p => p.g === 'path' && p.it.c !== 'axis'), one = !d.includes('L'), c = n.c ? tone(n.c) : line ? tone(line.it.c) : ink
    const spot = d.slice(1).split('L')[0].split(' ')
    for (const [paint, more] of [[surface, 3], [c, 0]]) {
      const o = svg(one ? 'circle' : 'path')
      if (one) { o.setAttribute('cx', spot[0]); o.setAttribute('cy', spot[1]); o.setAttribute('r', 5 + more / 2); o.setAttribute('fill', css(paint)) } else { o.setAttribute('d', d); o.setAttribute('fill', 'none'); o.setAttribute('stroke', css(paint)); o.setAttribute('stroke-width', 4 + more); o.setAttribute('stroke-linecap', 'round'); o.setAttribute('stroke-linejoin', 'round') }
      g.append(o)
    }
  }
}
/** The colour a note takes from what it is about, when that colour sets it apart from the rest. */
function toneOf(n) {
  if (n.c) return tone(n.c)
  const seen = new Set(), here = new Set(), lit = new Set(idsOf([n]))
  for (const [id] of n.at || []) lit.add(id)
  for (const p of now.parts) if (p.g !== 'text' && p.layer === 'main' && forData(p.it.c)) { seen.add(p.it.c); if (lit.has(p.who)) here.add(p.it.c) }
  const [c] = here
  return !n.in && here.size === 1 && seen.size > 1 && /^(s\d|#|good|bad)/.test(c) ? tone(c) : ink
}
/** Outlines around what a note is about, and its number when there are several. */
function drawBadges(g, list) {
  const numbered = countedNotes()
  for (const n of list) {
    const own = n.c ? tone(n.c) : ink, on = n.c ? against(n.c) : surface
    if (!outside(n)) continue
    drawStretch(g, n)
    if (n.at && n.at.length && numbered.length) {
      const pts = n.at[0][1].slice(1).split('L').map(q => q.split(' ').map(Number)), q = pts.length === 2 ? [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2] : pts[pts.length >> 1]
      // Beside it where the name of the axis stands above.
      const high = q[1] < 36
      badge(g, q[0] + (high ? (q[0] > now.w - 40 ? -17 : 17) : 0), q[1] - (high ? 0 : 15), numbered.indexOf(n) + 1, own, on)
    }
    if (n.at && n.at.length) continue
    const wide = p => (p.b[2] - p.b[0]) * (p.b[3] - p.b[1]), parts = n.ids.flatMap(id => now.byId.get(id) || []).filter(p => p.g !== 'text').sort((a, b) => wide(b) - wide(a))
    if (!parts.length) continue
    // Around slivers side by side the outlines would be all there is to see.
    for (const p of parts.slice(0, 80)) if (p.g !== 'path' && (p === parts[0] || (p.b[2] - p.b[0]) * scale >= 6)) {
      const o = svg('path')
      o.setAttribute('d', p.g === 'shape' ? box(p.v) : p.it.d)
      o.setAttribute('fill', 'none'); o.setAttribute('stroke', css(own)); o.setAttribute('stroke-width', n.c ? 2 : 1.5)
      g.append(o)
    }
    const p = parts[0], small = Math.max(p.b[2] - p.b[0], p.b[3] - p.b[1]) * scale
    // One speck in a large picture is only found with a ring around it.
    if (!numbered.length && small < 30 && parts.length < 4) {
      const c = svg('circle')
      c.setAttribute('cx', (p.b[0] + p.b[2]) / 2); c.setAttribute('cy', (p.b[1] + p.b[3]) / 2); c.setAttribute('r', small / scale / 2 + 8)
      c.setAttribute('fill', 'none'); c.setAttribute('stroke', css(own)); c.setAttribute('stroke-width', 2)
      g.append(c)
    }
    if (!numbered.length) continue
    const l = p.g === 'path' && p.f[0]
    badge(g, l ? l[l.length - 2] : p.b[2] - (p.it.k === 'dot' ? 0 : 5), l ? l[l.length - 1] : p.b[1] + (p.it.k === 'dot' ? 0 : 1), numbered.indexOf(n) + 1, own, on)
  }
}
// ---- What a note draws on the picture: boxes, circles, underlay, brackets and arrows, with its words beside them

const drawnOn = svg('g', 'markup'), underlay = svg('g')
/** The notes whose words stand in the picture itself; the others keep theirs above it. */
let inPicture = new Set()
const grown = (b, by) => [b[0] - by, b[1] - by, b[2] + by, b[3] + by]
const spanOf = list => list.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], [Infinity, Infinity, -Infinity, -Infinity])
const liesIn = (b, o) => o[0] >= b[0] - 0.5 && o[1] >= b[1] - 0.5 && o[2] <= b[2] + 0.5 && o[3] <= b[3] + 0.5
const overlap = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]))
const pointsOf = d => d.slice(1).split('L').map(q => q.split(' ').map(Number))
/** Whether the line from p to q comes into the box. */
function enters(p0, p1, q0, q1, b) {
  let lo = 0, hi = 1
  for (const [p, d, a, z] of [[p0, q0 - p0, b[0], b[2]], [p1, q1 - p1, b[1], b[3]]]) {
    if (Math.abs(d) < 1e-9) { if (p < a || p > z) return false; continue }
    const s = (a - p) / d, t = (z - p) / d
    lo = Math.max(lo, Math.min(s, t)); hi = Math.min(hi, Math.max(s, t))
  }
  return lo <= hi
}
/** Where the marks of an aim lie, as boxes. */
function placesOf(aim) {
  if (aim.at && aim.at.length) return aim.at.map(([, d]) => spanOf(pointsOf(d).map(([x, y]) => [x - 5, y - 5, x + 5, y + 5])))
  const out = []
  for (const id of aim.ids) {
    const all = now.byId.get(id) || [], marks = all.filter(p => p.g !== 'text')
    let b = spanOf((marks.length ? marks : all).map(p => p.b))
    // The name or number written on a mark belongs to it.
    if (marks.length && !marks.some(p => p.g === 'path')) for (const p of all) if (p.g === 'text' && p.it.s !== 'tick' && p.it.s !== 'axis' && overlap(grown(b, 12), p.b) > 0) b = spanOf([b, p.b])
    if (b[0] <= b[2] && b[2] > 0 && b[0] < now.w) out.push([Math.max(b[0], 0), b[1], Math.min(b[2], now.w), b[3]])
  }
  return out
}
/** Things that lie together are marked as one, as long as nothing else would be taken in with them. */
function gathered(list, ids) {
  if (list.length < 2) return list
  const others = now.parts.filter(p => p.g !== 'text' && p.g !== 'path' && p.layer === 'main' && p.who !== undefined && !ids.has(p.who)).map(p => p.b)
  const alone = b => !others.some(o => liesIn(b, o))
  const whole = spanOf(list)
  if (alone(whole)) return [whole]
  let near = []
  for (const b of list) {
    let mine = b
    const apart = []
    for (const q of near) if (overlap(grown(q, 5), grown(mine, 5)) > 0 && alone(spanOf([q, mine]))) mine = spanOf([q, mine]); else apart.push(q)
    near = [...apart, mine]
  }
  for (let again = near.length <= 14; again;) {
    again = false
    for (let i = 0; i < near.length && !again; i++) for (let j = i + 1; j < near.length && !again; j++) {
      const b = spanOf([near[i], near[j]])
      if (alone(b)) { near = near.filter((_, k) => k !== i && k !== j).concat([b]); again = true }
    }
  }
  // Outlines that would run into each other become one, whatever lies between.
  for (let was = 0; was !== near.length;) {
    was = near.length
    for (let i = 0; i < near.length; i++) for (let j = near.length - 1; j > i; j--) if (overlap(grown(near[i], 6), grown(near[j], 6)) > 0) { near[i] = spanOf([near[i], near[j]]); near.splice(j, 1) }
  }
  return near
}
const roundBox = (b, r) => box([b[0], b[1], b[2] - b[0], b[3] - b[1], ...Array(4).fill(Math.max(0, Math.min(r, (b[2] - b[0]) / 2, (b[3] - b[1]) / 2)))])
function inkLine(g, d, c, w, under) {
  for (const [paint, more] of under ? [[surface, 3], [c, 0]] : [[c, 0]]) {
    const o = svg('path')
    for (const [k, v] of Object.entries({ d, fill: 'none', stroke: css(paint), 'stroke-width': w + more, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) o.setAttribute(k, v)
    if (paint === surface) o.setAttribute('stroke-opacity', 0.8)
    g.append(o)
  }
}
function washOver(b, c, o, r) {
  const p = svg('path')
  p.setAttribute('d', roundBox(b, r)); p.setAttribute('fill', css(c)); p.setAttribute('fill-opacity', o)
  underlay.append(p)
}
/** The point of a box nearest to another one, from which an arrow leaves. */
const edgeTo = (b, x, y) => [clamp(x, b[0], b[2]), clamp(y, b[1], b[3])]
function bentArrow(g, from, to, c, out) {
  const dx = to[0] - from[0], dy = to[1] - from[1], far = Math.hypot(dx, dy)
  if (far < 5) return
  // A little bent, so that it doesn't look like a line of the picture.
  const bend = Math.min(far * 0.14, 26) * (dx * dy > 0 ? 1 : -1), wide = Math.min(far * 0.3, 50)
  const mid = out ? [out[0] ? Math.max(from[0], to[0]) + wide : (from[0] + to[0]) / 2, out[1] ? Math.min(from[1], to[1]) - wide * 0.6 : (from[1] + to[1]) / 2] : [(from[0] + to[0]) / 2 - dy / far * bend, (from[1] + to[1]) / 2 + dx / far * bend]
  if (out) mid[0] = Math.min(mid[0], now.w - 2)
  const on = k => [0, 1].map(i => (1 - k) ** 2 * from[i] + 2 * k * (1 - k) * mid[i] + k * k * to[i])
  const a = Math.atan2(to[1] - mid[1], to[0] - mid[0]), n = Math.min(8, far * 0.45), wing = s => `${n2(to[0] - n * Math.cos(a + s))} ${n2(to[1] - n * Math.sin(a + s))}`
  inkLine(g, `M${n2(from[0])} ${n2(from[1])}Q${n2(mid[0])} ${n2(mid[1])} ${n2(to[0])} ${n2(to[1])}M${wing(0.5)}L${n2(to[0])} ${n2(to[1])}L${wing(-0.5)}`, c, 1.75, true)
  return Array.from({ length: 15 }, (_, i) => on(i / 14))
}
function lined(t, style, room) {
  const wrap = most => {
    const out = []
    let line = ''
    for (const w of t.split(/\s+/)) { const next = line ? line + ' ' + w : w; if (line && textWidth(next, style) > most) { out.push(line); line = w } else line = next }
    if (line) out.push(line)
    return out
  }
  // As narrow as it gets with as many lines, so that no word is left over at the end.
  let out = wrap(room)
  if (out.length > 1) for (let r = room - 8; r > room * 0.5; r -= 8) { const q = wrap(r); if (q.length > out.length) break; out = q }
  return out
}
/** Where an arrow meets a shape that doesn't fill its box, such as a slice or a country. */
function rimOf(n, b, from) {
  if (n.as.length > 1) return null
  const all = n.ids.flatMap(id => now.byId.get(id) || []).filter(p => p.g === 'area' && overlap(p.b, b) > 0)
  let best = null, least = Infinity
  for (const p of all) for (const l of p.f) for (let k = 0; k < l.length; k += 2) { const d = Math.hypot(l[k] - from[0], l[k + 1] - from[1]); if (d < least) { least = d; best = [l[k], l[k + 1]] } }
  return best && least > 8 ? [best[0] + (from[0] - best[0]) / least * 4, best[1] + (from[1] - best[1]) / least * 4] : null
}
/** The best place for a note's words: near what they are about, on nothing that is read. */
function placeWords(w, h, about, far, taken, inner, lit, zones, under, wires) {
  const W = now.w, H = Math.max(now.h, shownHeight), [x0, y0, x1, y1] = about, list = []
  // Words stay in the part of the page they are about: lines from edge to edge divide those.
  const cuts = now.parts.filter(p => p.it.k === 'rect' && p.it.c === 'grid' && p.it.h <= 1.5 && p.it.w >= W * 0.98).map(p => p.it.y), low = Math.max(0, ...cuts.filter(y => y <= (y0 + y1) / 2)), high = Math.min(H, ...cuts.filter(y => y > (y0 + y1) / 2))
  // Over another panel of the same picture they would seem to be about that one.
  const mid = [(x0 + x1) / 2, (y0 + y1) / 2], boxes = (now.scene.cuts || []).map(c => c.box).filter(Boolean), home = boxes.find(q => mid[0] >= q[0] - 1 && mid[0] <= q[2] + 1 && mid[1] >= q[1] - 1 && mid[1] <= q[3] + 1)
  // The name of that panel stands over it and is part of it.
  const others = home ? boxes.filter(q => q !== home && overlap(q, home) === 0).map(q => [q[0], q[1] - 24, q[2], q[3]]) : []
  const add = (x, y, cost) => { if (x >= 0 && y >= low && x + w <= W && y + h <= high) list.push([x, y, cost]) }
  // What a date stands for is written beside the top of its line.
  if (inner && x1 - x0 < 1.5) for (const y of [y0 + 1, y0 + 1 + h * 0.6]) for (const [x, more] of [[x1 + 5, 0], [x0 - 5 - w, 0.01]]) add(x, y, more + (y - y0) / 400)
  // Over a plot that is full from edge to edge there is room kept for them.
  if (home) for (const x of [(x0 + x1 - w) / 2, x0, x1 - w, home[0]]) add(x, home[1] - h - 4, 0.12)
  // Over a narrow one they may reach past its edges a little.
  if (inner && x1 - x0 < w + 12 && x1 - x0 > 40 && w - (x1 - x0) < 40) for (const y of [y0 + 5, y1 - h - 5]) if (y1 - y0 >= h + 10) add((x0 + x1 - w) / 2, y, 0.03)
  if (inner && x1 - x0 >= w + 12) for (const y of [y0 + 5, y1 - h - 5]) if (y1 - y0 >= h + 10) for (const x of [(x0 + x1 - w) / 2, x0 + 7, x1 - w - 7]) add(x, y, 0)
  for (const [k, gap] of (far ? [30, 46, 66, 92, 126, 170] : [7, 18, 34, 56, 86, 124, 165, 210]).entries()) {
    const cost = 0.05 + k * 0.09
    // Beside something tall the words can stand anywhere along it.
    if (y1 - y0 > h * 3) for (const x of [x1 + gap, x0 - gap - w]) for (let y = y0 + h; y < y1 - h; y += Math.max(16, (y1 - y0) / 10)) add(x, y, cost + 0.02 + (y - y0) / (y1 - y0) * 0.1)
    // Where a row made room below it, that is where they go.
    for (const y of [y0 - gap - h, y1 + gap]) for (const [x, more] of [[(x0 + x1 - w) / 2, 0], [x0, 0.01], [x1 - w, 0.01], [x0 - w - gap * 0.6, 0.05], [x1 + gap * 0.6, 0.05], [clamp((x0 + x1 - w) / 2, 2, W - w - 2), 0.04]]) add(x, y, cost + more + (under && y < y0 ? 0.3 : 0))
    for (const x of [x1 + gap, x0 - gap - w]) for (const [y, more] of [[(y0 + y1 - h) / 2, 0.02], [y0, 0.03], [y1 - h, 0.03], [y1 - h - 9, 0.04]]) add(x, y, cost + more)
  }
  // A little closer than usual where that is all the room there is.
  if (!far) for (const y of [y0 - 3 - h, y1 + 3]) add((x0 + x1 - w) / 2, y, 0.1 + (under && y < y0 ? 0.3 : 0))
  let best = null, least = Infinity
  const parts = now.parts.filter(p => (p.layer !== 'back' || p.g === 'text') && !p.off)
  const small = parts.length > 1500 ? [] : parts.filter(p => p.g !== 'text' && p.g !== 'path' && p.b[2] - p.b[0] <= 14 && p.b[3] - p.b[1] <= 14).map(p => p.b)
  // Nor may that line run through another bar or box on its way, and through words or a number least of all.
  const solid = parts.length > 1500 ? [] : parts.filter(p => p.g !== 'path' && p.g !== 'area' && !lit.has(p.who) && (p.g === 'text' || p.b[2] - p.b[0] > 14 || p.b[3] - p.b[1] > 14))
  for (const [x, y, cost] of list) {
    const b = [x - 3, y - 2, x + w + 3, y + h + 2], all = (b[2] - b[0]) * (b[3] - b[1])
    let sum = cost
    if (cost > 0.2) {
      const p = edgeTo(b, (x0 + x1) / 2, (y0 + y1) / 2), z = edgeTo(about, ...p)
      if (taken.some(q => overlap(q, about) === 0 && enters(...p, ...z, q))) sum += taken.some(q => q.said && enters(...p, ...z, q)) ? 4 : 0.8
      // The thin line that will lead there shouldn't run over another point, which would seem to be the one that is meant.
      if (!inner && small.some(q => overlap(q, about) === 0 && enters(...p, ...z, q))) sum += 0.45
    }
    // The line of another note would strike these words through.
    for (const q of wires) if (enters(...q, b)) sum += 4
    for (const q of zones) sum += overlap(b, q) / all * 0.8
    for (const q of others) sum += overlap(b, q) / all * 4
    for (const q of now.plates) if (overlap(q.b, about) === 0 || x0 < q.b[0]) sum += overlap(b, q.b) > 0 ? 6 : 0
    for (const q of taken) sum += overlap(b, q) / all * 14 + (overlap(b, q) > 0 ? 5 : 0)
    for (const p of parts) {
      if (sum >= least) break
      const o = p.b
      if (o[0] > b[2] || o[2] < b[0] || o[1] > b[3] || o[3] < b[1]) continue
      const mine = lit.has(p.who)
      if (p.g === 'text' && /^F(1[7-9]|[2-9]\d)$/.test(p.it.s)) sum += 8
      else if (p.g === 'text') sum += (mine ? 3 : 1.6) * overlap(b, o) / all + (mine ? 2.4 : 2)
      else if (under && p.it.c === 'grid') continue
      else if (p.g === 'path') { let hits = 0; for (const l of p.f) for (let k = 2; k < l.length && hits < 6; k += 2) if (enters(l[k - 2], l[k - 1], l[k], l[k + 1], b)) hits++; // A goal or an average is a line to be read, which these words would cut in two while it struck them through.
        sum += (mine ? 0.7 : boxes.length > 1 ? 0.3 : 0.16) * Math.min(hits, 6) + (hits && p.it.dash ? 1 : 0) }
      // A bar under the words can't be compared any more, and a dot under them is gone.
      else if (o[2] - o[0] > 12 && o[3] - o[1] > 8) { const on = lainOn(p, b) / all; if (on) sum += (mine ? 1.8 : 1.5) * on + (mine ? 0.35 : 0.3) }
      else sum += (mine ? 1.6 : 0.6) * overlap(b, o) / all + (mine ? 0.3 : 0.22)
    }
    if (sum < least && !inner && !far && solid.length) {
      const p = edgeTo(b, (x0 + x1) / 2, (y0 + y1) / 2), z = edgeTo(about, ...p)
      if (Math.hypot(p[0] - z[0], p[1] - z[1]) > 16 && (solid.some(q => overlap(q.b, about) === 0 && enters(...p, ...z, q.b)))) sum += solid.some(q => q.g === 'text' && enters(...p, ...z, q.b)) ? 2 : 1.2
    }
    if (sum < least) { least = sum; best = [x, y, sum - cost, sum] }
  }
  return best
}
/** How much of a box lies on a piece. The outline of a filled area says little about where it is, so that one is felt at 20 spots. */
function lainOn(p, b) {
  if (p.g !== 'area' || !overlap(b, p.b)) return overlap(b, p.b)
  let hits = 0
  for (const u of [0.05, 0.28, 0.5, 0.72, 0.95]) for (const v of [0.08, 0.36, 0.64, 0.92]) if (within(p.f, mix(b[0], b[2], u), mix(b[1], b[3], v))) hits++
  return hits / 20 * (b[2] - b[0]) * (b[3] - b[1])
}
/** How much of a box lies on bars, cells and other solid pieces. */
function covered(b) {
  let sum = 0
  for (const p of now.parts) if (p.g !== 'text' && p.g !== 'path' && !p.off && p.layer !== 'back' && p.b[2] - p.b[0] > 12 && p.b[3] - p.b[1] > 8) sum += lainOn(p, b)
  return sum / ((b[2] - b[0]) * (b[3] - b[1]))
}
const thin = b => b[2] - b[0] < 1.5 || b[3] - b[1] < 1.5
function drawMarkup() {
  drawnOn.replaceChildren(); underlay.replaceChildren()
  // A picture opens with its notes on it; later ones come in softly.
  drawnOn.classList.toggle('later', performance.now() > 1500)
  inPicture = new Set()
  if (!now) return
  const list = notesOf(), taken = [], wires = [], works = [], k = scale < 1 ? 1 / Math.max(scale, 0.6) : 1
  for (const [i, n] of list.entries()) {
    if (!n.as) continue
    const g = svg('g'), own = toneOf(n), has = w => n.as.includes(w), lit = new Set(idsOf([n]))
    const aim = placesOf(n), spans = n.in || [], goal = n.to ? gathered(placesOf(n.to), new Set(n.to.ids)) : []
    if (!aim.length && !spans.length) continue
    g.dataset.note = i
    drawStretch(g, n)
    const inside = b => [Math.max(b[0], 1), Math.max(b[1], 1), Math.min(b[2], now.w - 1), b[3]]
    const around = spans.length && !has('arrow') ? spans : gathered(aim.length ? aim : spans, new Set(n.ids))
    // A band runs through the whole plot; without one it is a wash over the thing itself.
    if (has('band')) for (const b of spans.length ? spans : around) {
      const rooms = spans.length ? [b] : (n.rooms || []).filter(r => overlap(grown(r, 6), grown(b, 1)) > 0), pad = 3
      // One day or one value is a thin dashed line, which can't be taken for data.
      if (thin(b)) { inkLine(g, `M${n2(b[0])} ${n2(b[1])}L${n2(b[2])} ${n2(b[3])}`, n.c ? own : blend(surface, ink, 0.62), 1.25); g.lastChild.setAttribute('stroke-dasharray', '4 4'); continue }
      for (const r of rooms.length ? rooms : [grown(b, 4)]) washOver(spans.length || !rooms.length ? (n.run ? [r[0], r[1], r[2], n.run] : r) : n.flat ? [r[0], b[1] - pad, r[2], b[3] + pad] : [b[0] - pad, r[1], b[2] + pad, r[3]], own, n.c ? (spans.length ? 0.09 : 0.16) : spans.length ? 0.06 : 0.08, spans.length ? 0 : 2)
    }
    if (has('highlight')) for (const b of around) washOver(inside(grown(b, 4)), n.c ? own : mode === 'dark' ? [214, 158, 20] : [255, 214, 64], mode === 'dark' ? 0.3 : 0.38, 5)
    let edge = around
    if (has('box')) { edge = around.map(b => (spans.includes(b) ? b : inside(grown(b, framesOf(now.scene) ? 2 : 5)))); for (const b of edge) if (spans.includes(b)) inkLine(underlay, roundBox(b, 5), own, 2); else inkLine(g, roundBox(b, 5), own, 2, true) }
    if (has('circle')) {
      const rings = around.map(b => { const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, rx = Math.max((b[2] - b[0]) / 2 * 1.22 + 5, 10), ry = Math.max((b[3] - b[1]) / 2 * 1.22 + 5, 10), m = b[2] - b[0] < 26 && b[3] - b[1] < 26 ? Math.max(rx, ry) : 0; return [cx - (m || rx), cy - (m || ry), cx + (m || rx), cy + (m || ry)] })
      for (const [j, b] of rings.entries()) {
        const q = around[j], long = (q[2] - q[0]) / (q[3] - q[1] || 1)
        // Around something long and thin a pill sits closer than an ellipse.
        if (Math.max(q[2] - q[0], q[3] - q[1]) > 40 && (long > 2.6 || long < 0.38)) { rings[j] = grown(q, 7); inkLine(g, roundBox(rings[j], 99), own, 2, true); continue }
        const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, rx = (b[2] - b[0]) / 2, ry = (b[3] - b[1]) / 2; inkLine(g, `M${n2(cx - rx)} ${n2(cy)}A${n2(rx)} ${n2(ry)} 0 1 1 ${n2(cx + rx)} ${n2(cy)}A${n2(rx)} ${n2(ry)} 0 1 1 ${n2(cx - rx)} ${n2(cy)}Z`, own, 2, true) }
      edge = has('box') ? edge.map((b, j) => spanOf([b, rings[j]])) : rings
    }
    if (has('underline')) for (const b of around) { inkLine(g, `M${n2(b[0])} ${n2(b[3] + 4)}H${n2(b[2])}`, own, 2.5, true); edge = edge.map(q => (q === b ? [b[0], b[1], b[2], b[3] + 6] : q)) }
    if (has('cross')) for (const b of around) inkLine(g, `M${n2(b[0])} ${n2(b[1])}L${n2(b[2])} ${n2(b[3])}M${n2(b[2])} ${n2(b[1])}L${n2(b[0])} ${n2(b[3])}`, own, 2, true)
    if (has('bracket')) edge = edge.map(b => {
      const r = 5
      // Beside the longest bar there may be no room for it.
      if (n.flat && b[2] + 16 >= now.w) { const q = grown(b, 5); inkLine(g, roundBox(q, 5), own, 2, true); return q }
      if (n.flat || !n.at && b[3] - b[1] > (b[2] - b[0]) * 1.4) {
        const right = b[2] + 16 < now.w, x = right ? b[2] + 6 : b[0] - 6, s = right ? 1 : -1, y = (b[1] + b[3]) / 2, h = Math.max(b[3] - b[1], 14) / 2
        inkLine(g, `M${n2(x)} ${n2(y - h)}Q${n2(x + s * r)} ${n2(y - h)} ${n2(x + s * r)} ${n2(y - h + r)}V${n2(y + h - r)}Q${n2(x + s * r)} ${n2(y + h)} ${n2(x)} ${n2(y + h)}M${n2(x + s * r)} ${n2(y)}H${n2(x + s * (r + 5))}`, own, 2, true)
        return right ? [b[0], b[1], x + r + 6, b[3]] : [x - r - 6, b[1], b[2], b[3]]
      }
      const over = b[1] > 30, y = over ? b[1] - 6 : b[3] + 6, s = over ? -1 : 1, x = (b[0] + b[2]) / 2, w = Math.max(b[2] - b[0], 14) / 2
      inkLine(g, `M${n2(x - w)} ${n2(y)}Q${n2(x - w)} ${n2(y + s * r)} ${n2(x - w + r)} ${n2(y + s * r)}H${n2(x + w - r)}Q${n2(x + w)} ${n2(y + s * r)} ${n2(x + w)} ${n2(y)}M${n2(x)} ${n2(y + s * r)}V${n2(y + s * (r + 5))}`, own, 2, true)
      return over ? [b[0], y - r - 6, b[2], b[3]] : [b[0], b[1], b[2], y + r + 6]
    })
    let mid = null
    if (goal.length) {
      // Between bars it goes from end to end, since that is where they differ.
      const end = b => (n.flat ? [b[2], b[1], b[2], b[3]] : n.tall ? [b[0], b[1], b[2], b[1]] : b), a = end(edge[0]), c = [(a[0] + a[2]) / 2, (a[1] + a[3]) / 2]
      if (n.flat || n.tall) for (const q of goal.map(end)) mid = bentArrow(g, n.flat ? [a[2] + 5, c[1]] : [c[0], a[1] - 5], n.flat ? [q[2] + 5, (q[1] + q[3]) / 2] : [(q[0] + q[2]) / 2, q[1] - 5], own, n.flat ? [1, 0] : [0, 1]) || mid
      else for (const b of goal.slice(0, 6)) { const z = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], q = grown(b, 4), p = bentArrow(g, edgeTo(grown(a, 3), ...z), edgeTo(q, ...c), own); mid = mid || p }
      taken.push(...goal.map(b => grown(b, 3)), ...(mid || []).map(([x, y]) => [x - 5, y - 5, x + 5, y + 5]))
      mid = mid && mid[7]
    }
    taken.push(...edge.map(b => (spans.includes(b) || has('band') ? [b[0], b[1], b[0], b[1]] : b)))
    works.push({ n, i, g, own, edge, lit, mid, spans, pointing: has('arrow') && !goal.length, inner: spans.length > 0 && !goal.length && spans.some(b => b[2] - b[0] > 40 || b[3] - b[1] > 40) })
  }
  for (const { n, i, g, own, edge, lit, mid, inner, pointing } of works) {
    drawnOn.append(g)
    const big = edge.reduce((a, b) => (!a || (b[2] - b[0]) * (b[3] - b[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? b : a), null)
    if (!n.t && !n.say) { inPicture.add(i); continue }
    const about = mid ? [mid[0] - 4, mid[1] - 4, mid[0] + 4, mid[1] + 4] : big, others = works.filter(q => q.i !== i).flatMap(q => q.spans), within = (big[2] - big[0]) / k - 20
    // Words about a stretch may also be cut to its width, to stand inside it.
    let said, more, w, h, at = null
    for (const room of [Math.min(now.w * 0.46, 220), ...inner && within >= 34 && within < 220 ? [Math.max(within, 84)] : [], 124]) {
      // Folded narrower only when they find no good place as they are.
      if (room === 124 && (!said || at && at[3] < 0.6 || w <= 124)) continue
      const a = n.t ? lined(n.t, 'strong', room) : [], b = n.say ? lined(n.say, 'label', room) : [], wide = Math.max(...a.map(t => textWidth(t, 'strong')), ...b.map(t => textWidth(t, 'label'))) * k + 10, high = (a.length * 16 + b.length * 15) * k + 6
      const q = a.length + b.length > 6 ? null : placeWords(wide, high, about, pointing, taken, inner, lit, others, n.under, wires)
      if (!said || q && (!at || q[3] < at[3])) { said = a; more = b; w = wide; h = high; at = q }
    }
    // Words over other words can't be read at all.
    if (at) { const b = [at[0], at[1], at[0] + w, at[1] + h]; if (now.parts.some(p => p.g === 'text' && !p.off && overlap(b, p.b) > 0.2 * (p.b[2] - p.b[0]) * (p.b[3] - p.b[1]))) at = null }
    // Where there is only the choice of what to cover, the words go above the picture.
    if (!at || n.as.length === 1 && n.as[0] === 'mark' && !inner && (at[2] >= 1.6 || covered([at[0], at[1], at[0] + w, at[1] + h]) > 0.35)) continue
    inPicture.add(i)
    // A line under each part they are about, where the parts stand side by side.
    if (n.under && at[1] >= big[3]) for (const q of edge) if (Math.abs(q[3] - big[3]) < 2) inkLine(g, `M${n2(q[0] + 2)} ${n2(q[3] + 4)}H${n2(q[2] - 2)}`, own, 2)
    const b = [at[0], at[1], at[0] + w, at[1] + h], c = svg('g', 'callout'), back = svg('path')
    // Letters keep a rim in the colour of the paper; only over something solid do they get a ground of their own.
    const midst = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], paper = paperBy({ wash: now.parts.filter(p => p.layer === 'back' && p.g === 'shape' && p.it.c && (p.it.o ?? 1) < 0.25 && p.b[0] < midst[0] && p.b[2] > midst[0] && p.b[1] < midst[1] && p.b[3] > midst[1]) })
    const washed = works.find(q => q.n.as.includes('band') && q.spans.some(s => !thin(s) && s[0] <= midst[0] && s[2] >= midst[0] && s[1] <= midst[1] && (q.n.run || s[3]) >= midst[1])), rim = washed ? blend(paper, washed.own, washed.n.c ? 0.09 : 0.06) : paper
    back.setAttribute('d', roundBox(b, 4)); back.setAttribute('fill', css(paper)); back.setAttribute('fill-opacity', covered(b) > 0.02 ? 0.86 : 0)
    c.append(back)
    let y = at[1] + 3
    const middle = Math.abs((b[0] + b[2]) / 2 - (about[0] + about[2]) / 2) < 4, x = middle ? at[0] + w / 2 : b[2] <= about[0] ? b[2] - 5 : at[0] + 5, side = middle ? 'middle' : b[2] <= about[0] ? 'end' : 'start'
    for (const [lines, style, tall] of [[said, 'strong', 16], [more, 'label', 15]]) for (const t of lines) {
      const e = svg('text', style)
      y += tall * k
      e.setAttribute('x', n2(x)); e.setAttribute('y', n2(y - 4 * k)); e.setAttribute('text-anchor', side)
      if (k !== 1) e.style.fontSize = 12 * k + 'px'
      e.setAttribute('fill', css(style === 'strong' ? (n.c ? readable(own) : ink) : tone('soft')))
      e.setAttribute('stroke', css(rim)); e.setAttribute('stroke-width', 4)
      e.textContent = t
      c.append(e)
    }
    // An arrow leads from the words to every place; words that ended up further off get a thin line.
    if (pointing) for (const q of edge.slice(0, 6)) { const z = [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2], near = edgeTo(grown(b, 1), ...z); bentArrow(g, near, rimOf(n, q, near) || edgeTo(grown(q, 4), ...near), own) }
    else if (!mid && !inner) { const p = edgeTo(b, (big[0] + big[2]) / 2, (big[1] + big[3]) / 2), q = edgeTo(big, ...p); if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 16) { wires.push([...p, ...q]); inkLine(g, `M${n2(p[0])} ${n2(p[1])}L${n2(q[0])} ${n2(q[1])}`, own, 1.25, true) } }
    else if (!mid && big[2] - big[0] > 1.5) { const right = b[0] - big[2], left = big[0] - b[2], y = (b[1] + b[3]) / 2; if (Math.max(right, left) > 24 && y > big[1] && y < big[3]) inkLine(g, right > 0 ? `M${n2(b[0])} ${n2(y)}H${n2(big[2])}` : `M${n2(b[2])} ${n2(y)}H${n2(big[0])}`, own, 1.25, true) }
    g.append(c)
    taken.push(Object.assign(grown(b, 2), { said: true }))
    c.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') { noted = i; light() } })
    c.addEventListener('pointerleave', () => { noted = null; light() })
    for (const k of ['pointerdown', 'pointerup', 'pointermove']) c.addEventListener(k, e => e.stopPropagation())
    c.addEventListener('click', e => { e.stopPropagation(); top.notes.children[i].click() })
  }
  placedNotes()
}
/** The colour of a note, dark or light enough to be read as words. */
function readable(c) {
  let q = c
  for (let k = 0; k < 8 && contrast(q, surface) < 4.5; k++) q = blend(q, ink, 0.2)
  return q
}
/** The number of a note, in its colour. */
function numberOf(n, k) {
  const e = el('i', '', String(k))
  if (n.c) { e.style.background = css(tone(n.c)); e.style.color = css(against(n.c)) }
  return e
}
/** Words that stand in the picture aren't repeated above it. */
function placedNotes() {
  let above = 0
  const list = notesOf(), counted = countedNotes(), strayed = counted.length === 1 || counted.some(n => n.as)
  for (const [i, b] of [...top.notes.children].entries()) {
    const n = list[i]
    b.classList.toggle('unseen', inPicture.has(i))
    if (!inPicture.has(i) && !b.hidden) above++
    // Words that had to leave the picture get a number in their colour, and so do the others beside them.
    if (n && (n.as || strayed)) b.querySelector('i:not(.key)')?.remove()
    if (strayed && counted.includes(n)) b.prepend(numberOf(n, counted.indexOf(n) + 1))
  }
  if (above) top.notes.hidden = false
  top.notes.classList.toggle('none', !above && notesOf().length > 0 && notesOf().every(n => n.as))
}
function badge(g, x, y, no, own, on) {
  const c = svg('circle'), t = svg('text')
  x = clamp(x, 9, now.w - 9); y = clamp(y, 9, shownHeight - 9)
  c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 8.5)
  c.setAttribute('fill', css(own)); c.setAttribute('stroke', css(surface)); c.setAttribute('stroke-width', 1.5)
  t.setAttribute('x', x); t.setAttribute('y', y + 3.8); t.setAttribute('text-anchor', 'middle'); t.setAttribute('fill', css(on)); t.setAttribute('class', 'badge')
  t.textContent = no
  g.append(c, t)
}
/** Black or white, whichever is read more easily on a colour. */
const against = c => { const [r, g, b] = tone(c); return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? [20, 20, 20] : [255, 255, 255] }

// ---- Picking things out: hover, focus, pin, follow

let hovered = null, pinned = null, pointer = null, lit = null

/** The same thing under its other ids, what it is made of, and what it is a part of. */
function kinfolk(s, id, far) {
  const own = s.kin.get(id), same = own ? own.ids : [id], add = (list, hop) => { for (const a of list) if (!far.has(a)) far.set(a, hop) }
  add(same, 0)
  const parts = own && own.of || []
  add(parts, 0.5)
  for (const a of [...same, ...parts]) for (const k of s.wholes.get(a) || []) add(k.ids, 1)
  for (const a of parts) add((s.kin.get(a) || { ids: [] }).ids, 0.5)
  return far
}
/** Everything on the way to and from these ids, with how many steps away it is. */
function flow(s, id) {
  const far = new Map(), counts = [0, 0]
  const start = (s.byId.get(id) || []).filter(p => p.it.ends)
  const walk = (seeds, out) => {
    const seen = new Set(seeds)
    let edge = seeds, hop = 1
    while (edge.length) {
      const next = []
      for (const a of edge) for (const p of s.linked.get(a) || []) {
        if (p.it.ends[out ? 0 : 1] !== a) continue
        const b = p.it.ends[out ? 1 : 0]
        if (p.who !== undefined && !far.has(p.who)) far.set(p.who, hop - 0.5)
        if (p.who === undefined) far.set(p, hop - 0.5)
        if (seen.has(b)) continue
        seen.add(b); next.push(b)
        if (!far.has(b)) far.set(b, hop)
      }
      edge = next; hop++
    }
    return seen.size - seeds.length
  }
  const next = (seeds, out) => new Set(seeds.flatMap(a => (s.linked.get(a) || []).filter(p => p.it.ends[out ? 0 : 1] === a).map(p => p.it.ends[out ? 1 : 0])).filter(b => !seeds.includes(b))).size
  kinfolk(s, id, far)
  if (start.length) {
    const [a, b] = start[0].it.ends
    far.set(a, 0.5); far.set(b, 0.5)
    walk([a], false); walk([b], true)
    return { far }
  }
  const seeds = [id, ...(s.byId.get(id) || []).flatMap(p => inside(s, p)).map(p => p.who).filter(w => w !== undefined)]
  for (const w of seeds) far.set(w, 0)
  const all = [...new Set(seeds)]
  // First what is linked directly, which is what the arrows show, then everything along the way.
  counts[0] = walk(all, false); counts[1] = walk(all, true); counts.push(next(all, false), next(all, true))
  return { far, counts }
}
function around(s, id) {
  const far = kinfolk(s, id, new Map())
  const own = s.byId.get(id) || [], ids = [id]
  for (const p of own) {
    if (p.it.ends) for (const e of p.it.ends) far.set(e, 1)
    for (const q of inside(s, p)) { if (q.who !== undefined) { far.set(q.who, 0); ids.push(q.who) } else far.set(q, 0) }
  }
  for (const a of ids) for (const p of s.linked.get(a) || []) {
    far.set(p.who ?? p, 0.5)
    for (const e of p.it.ends) if (!far.has(e)) far.set(e, 1)
  }
  return far
}

/** Shows `want` at full strength over a faded picture. The fading is one layer's opacity, so it costs the same with 3,000 marks as with 3. */
function light() {
  if (!now || motion || playing && !notesOf().length) return
  const flames = framesOf(now.scene), over = hovered && hovered.cross ? hovered.near && { id: hovered.near } : hovered
  // Boxes of a flame graph only get an outline: fading everything at each of hundreds would flicker.
  const pick = playing ? noteLight() : held && held.ids ? held : pinned || (noted === null && !(flames && over && flames.has(over.id)) && over) || noteLight()
  const key = pick && (pick.ids ? 'held ' + pick.box : pick.tone ? 'tone ' + pick.tone : 'id ' + pick.id) + (pinned ? ' pinned' : '')
  mark(pick)
  for (const g of drawnOn.children) g.style.opacity = !pick || pick.notes && (noted === null || +g.dataset.note === noted) ? '' : 0.25
  if (key === lit) return
  lit = key
  for (const g of layers.over.children) {
    if (g.classList.contains('out')) continue
    g.classList.add('out')
    setTimeout(() => g.remove(), calm.matches ? 0 : 160)
  }
  if (!pick) { layers.main.style.opacity = ''; return }
  const s = now, g = svg('g')
  let far
  if (pick.ids) { far = new Map(); for (const id of pick.ids) far.set(id, 0); if (pick.notes && zoom && flames) for (const r of now.scene.flame.rows) if (!r[3]) far.set(r[0], 0) } else if (pick.tone) {
    far = new Map()
    for (const p of s.parts) if (p.it.c === pick.tone && p.layer === 'main') far.set(p.who ?? p, 0)
  } else far = pinned ? flow(s, pick.id).far : around(s, pick.id)
  const free = !!s.scene.free, same = pick.tone || pick.ids ? [] : (s.kin.get(pick.id) || { ids: [pick.id] }).ids, own = same.flatMap(id => s.byId.get(id) || [])
  const wide = p => Math.max(p.b[2] - p.b[0], p.b[3] - p.b[1]) * scale
  // A height among contours, or one thing in a crowd, gets a line around it. Dimming the whole picture for each of hundreds would only flicker.
  const height = /^level\//.test(pick.id), quiet = height || free && s.many && own.length > 0 && far.size <= same.length
  const reached = p => far.get(p) ?? (p.who !== undefined ? far.get(p.who) : undefined)
  // A box that lights up is drawn over the picture, so what it holds has to come along or it would be hidden.
  const within_lit = new Map()
  if (!quiet && !flames) for (const p of s.parts) {
    if (p.layer !== 'main' || p.it.k !== 'rect') continue
    const hop = reached(p)
    if (hop !== undefined) for (const q of inside(s, p)) if (!within_lit.has(q)) within_lit.set(q, hop)
  }
  let links = false
  if (!quiet) for (const n of nodes) {
    const p = n.p, hop = reached(p) ?? within_lit.get(p)
    if (hop === undefined || p.layer !== 'main') continue
    if (p.it.ends) links = true
    // A drawn piece comes with the outline that is pointed at, once.
    if (p.pc) continue
    if (p.it.of) { const c = p.it.more ? null : shapeOf(p); if (c) g.append(c); continue }
    for (const e of n.head ? [n.e, n.head] : [n.e]) {
      const c = e.cloneNode(true)
      if (pinned && hop > 0) { c.classList.add('hop'); c.style.animationDelay = Math.min(hop * 70, 700) + 'ms' }
      if (!pick.tone && p.who === pick.id && e === n.e && p.g === 'path' && !p.it.ends) c.setAttribute('stroke-width', p.sw + 1)
      // Greyed because the story is about something else; picked out it shows its own colour.
      if (p.it.own && p.it.c === 'other' && e === n.e) paint({ p: { ...p, it: { ...p.it, c: p.it.own } }, e: c }, tone(p.it.own), n.o)
      g.append(c)
    }
    if (moves(p) && !(calm.matches && p.it.mv)) g.append(traffic(p))
  }
  // Of circles in circles only the outermost needs a line around it.
  const filled = own.filter(p => (p.g === 'shape' || p.g === 'area' || height) && !p.it.more), covers = (q, p) => q !== p && q.b[0] <= p.b[0] + 1 && q.b[1] <= p.b[1] + 1 && q.b[2] >= p.b[2] - 1 && q.b[3] >= p.b[3] - 1 && (q.i > p.i || wide(q) > wide(p) + 1)
  let ringed = filled.filter(p => !free || height || filled.length > 40 || !filled.some(q => covers(q, p)))
  if (quiet && !height) {
    // What is only a few pixels wide gets a ring, and small pieces that touch share one.
    const near = []
    for (const p of ringed) { const b = [...p.b], hit = near.find(q => q.b[0] <= b[2] + 1 && q.b[2] >= b[0] - 1 && q.b[1] <= b[3] + 1 && q.b[3] >= b[1] - 1); if (hit) { hit.b = [Math.min(hit.b[0], b[0]), Math.min(hit.b[1], b[1]), Math.max(hit.b[2], b[2]), Math.max(hit.b[3], b[3])]; hit.of.push(p) } else near.push({ b, of: [p] }) }
    ringed = near.flatMap(q => wide(q) < (q.of.length > 1 ? 44 : 16) ? [q] : q.of)
  }
  if (!pick.tone) for (const p of ringed) {
    const o = svg('path')
    if (p.of) {
      const w = Math.max((p.b[2] - p.b[0]) / 2 + 3 / scale, 6 / scale), h = Math.max((p.b[3] - p.b[1]) / 2 + 3 / scale, 6 / scale), r = Math.min(w, h)
      o.setAttribute('d', box([(p.b[0] + p.b[2]) / 2 - w, (p.b[1] + p.b[3]) / 2 - h, w * 2, h * 2, r, r, r, r]))
    } else o.setAttribute('d', p.g === 'shape' ? box(p.v) : p.it.d)
    o.setAttribute('fill', 'none'); o.setAttribute('stroke', css(ink)); o.setAttribute('stroke-width', 1.5)
    g.append(o)
  }
  // At rest a chart keeps all its colours, since they are what is read; the ring around what a note is about finds it. In a diagram the rest steps back.
  const rests = pick.notes && noted === null && chosen === null && (now.scene.ramp || (now.scene.cuts || []).some(c => c.x || c.y) || now.parts.some(p => p.g === 'text' && p.it.s === 'tick'))
  const left = quiet || rests ? '' : pick.notes ? (pick.notes.every(n => n.as) ? 0.5 : 0.35) : free ? (pinned || pick.tone || pick.ids ? 0.2 : far.size > same.length ? 0.28 : 0.45) : pinned || pick.tone || pick.ids ? 0.14 : links ? 0.3 : 0.45
  // What a note is about stands out for as long as the page is open, so the words of the rest have to be read as well.
  if (pick.notes && left) for (const n of nodes) {
    const p = n.p
    if (p.g !== 'text' || p.layer !== 'main' || p.off || reached(p) !== undefined || within_lit.has(p)) continue
    const c = n.e.cloneNode(true), rgb = stepped(p, left)
    c.setAttribute('fill', css(rgb)); c.removeAttribute('stroke'); c.removeAttribute('opacity'); c.classList.add('still'); g.prepend(c)
  }
  if (pick.notes) drawBadges(g, pick.notes)
  layers.over.append(g)
  layers.main.style.opacity = left
}
/** The colour of words that step back with what they stand on, of which `left` is still to be seen: as soft as can be and still be read. */
function stepped(p, left) {
  const on = p.g === 'text' && p.on && p.on !== 'surface' ? blend(surface, fillOf(p.on), left) : surface, full = onFill(on)
  for (const k of [0.62, 0.72, 0.84]) { const c = blend(on, full, k); if (contrast(c, on) >= 4.5) return c }
  return full
}
/** One shape of a drawing by itself, with the groups around it for their places. */
function shapeOf(p) {
  if (p.it.of === '*') { const n = nodes.find(n => n.p.pc && n.p.i === p.i - 1), c = n && n.e.cloneNode(true); if (c) c.removeAttribute('opacity'); return c }
  const art = nodes.find(n => n.p.g === 'art' && n.p.b[0] <= p.b[2] && n.p.b[2] >= p.b[0] && n.p.b[1] <= p.b[3] && n.p.b[3] >= p.b[1] && n.e.querySelector(`[id="${CSS.escape(n.e.dataset.pre + p.it.of)}"]`))
  if (!art) return null
  const e = art.e.querySelector(`[id="${CSS.escape(art.e.dataset.pre + p.it.of)}"]`)
  let c = e.cloneNode(true)
  for (let up = e.parentNode; up; up = up === art.e ? null : up.parentNode) { const w = up.cloneNode(false); w.append(c); c = w }
  for (const q of [c, ...c.querySelectorAll('[id]')]) q.removeAttribute('id')
  return c
}
/** The legend and the ramp answer too. */
function mark(pick) {
  const c = pick && (pick.tone || (now.byId.get(pick.ids ? undefined : pick.id) || []).map(p => p.it.c).find(c => legendTones.has(c)))
  top.legend.classList.toggle('some', !!c)
  for (const [t, b] of legendTones) { b.classList.toggle('on', t === c); b.setAttribute('aria-pressed', String(!!pinned && pinned.tone === t)) }
  if (!top.ramp.hidden && rampAt) {
    const id = hovered && !hovered.cross ? hovered.id : pinned && pinned.id
    const q = id !== undefined && id !== null && (now.byId.get(id) || []).map(p => /^(q|d|w)(-?[\d.]+)$/.exec(p.it.c)).find(Boolean)
    rampAt.hidden = !q
    if (q) rampAt.style.left = (q[1] !== 'd' ? +q[2] : (+q[2] + 100) / 2) + '%'
  }
}
function drop() {
  hovered = null; lit = null; held = null; grip = null; band.replaceChildren(); top.tip.classList.remove('held')
  layers.main.style.opacity = ''
  crossline.replaceChildren()
  hideTip()
}

function toLine(f, x, y) {
  let best = Infinity
  for (const l of f) for (let i = 0; i + 3 < l.length; i += 2) {
    const dx = l[i + 2] - l[i], dy = l[i + 3] - l[i + 1], k = clamp(((x - l[i]) * dx + (y - l[i + 1]) * dy) / (dx * dx + dy * dy || 1), 0, 1)
    best = Math.min(best, Math.hypot(l[i] + dx * k - x, l[i + 1] + dy * k - y))
  }
  return best
}
function within(f, x, y) {
  let odd = false
  for (const l of f) for (let i = 0, j = l.length - 2; i < l.length; j = i, i += 2) {
    if ((l[i + 1] > y) !== (l[j + 1] > y) && x < (l[j] - l[i]) * (y - l[i + 1]) / (l[j + 1] - l[i + 1]) + l[i]) odd = !odd
  }
  return odd
}
/** A shape of a drawing too small to hit without help, such as a planet among hundreds. */
const speck = p => !!now.scene.free && (p.g === 'area' || p.g === 'shape') && Math.max(p.b[2] - p.b[0], p.b[3] - p.b[1]) * scale < 20
function nearest(x, y) {
  const p = closest(x, y)
  return p && now.cover.some(q => q.i > p.i && x >= q.b[0] && x <= q.b[2] && y >= q.b[1] && y <= q.b[3] && (q.g === 'shape' || within(q.f, x, y))) ? null : p
}
/** The plate of a picture that lies on another, where this place is on one. */
const plateAt = (x, y) => now.plates.findLast(p => x >= p.b[0] && x <= p.b[2] && y >= p.b[1] && y <= p.b[3])
/** Whether a mark can be meant from here: on a plate only what is on it, and beside one nothing of it. */
const inReach = (p, on) => !now.plates.length || (on ? p.i > on.i && (p.b[0] + p.b[2]) / 2 >= on.b[0] && (p.b[0] + p.b[2]) / 2 <= on.b[2] && (p.b[1] + p.b[3]) / 2 >= on.b[1] && (p.b[1] + p.b[3]) / 2 <= on.b[3] : !now.plates.some(q => p.i > q.i && p.b[0] >= q.b[0] - 1 && p.b[2] <= q.b[2] + 1 && p.b[1] >= q.b[1] - 1 && p.b[3] <= q.b[3] + 1))
/** The mark under the pointer, or the nearest small one within a 24 px target. */
function closest(x, y) {
  const reach = 12 / scale
  let under = null, near = null, close = reach
  const on = plateAt(x, y)
  for (const p of now.pick) {
    const b = p.b
    if (x < b[0] - reach || x > b[2] + reach || y < b[1] - reach || y > b[3] + reach || !inReach(p, on)) continue
    if (p.it.k === 'dot' || speck(p)) {
      const half = Math.max(b[2] - b[0], b[3] - b[1]) / 2, d = Math.hypot(x - (b[0] + b[2]) / 2, y - (b[1] + b[3]) / 2)
      if (d <= Math.max(p.it.k === 'dot' ? reach : 8 / scale, half)) { const over = d <= half ? d / 1000 : d; if (over <= close) { close = over; near = p } }
    } else if (p.g === 'path') {
      const d = toLine(p.f, x, y)
      if (d < close && !(d * scale > 3 && /^level\//.test(p.who))) { close = d; near = p }
    } else if (p.g === 'area') { if (within(p.f, x, y)) under = p }
    else {
      const dx = Math.max(b[0] - x, 0, x - b[2]), dy = Math.max(b[1] - y, 0, y - b[3]), d = Math.hypot(dx, dy)
      if (d === 0) under = p; else if (p.g === 'shape' && d < close) { close = d; near = p }
    }
  }
  if (!under || !near) return near || under
  if (near.i < under.i) return under
  return near.it.k === 'dot' || speck(near) || close <= 3 || inside(now, under).some(q => q.who !== undefined && q.g !== 'text') ? near : under
}
function yAt(p, x) {
  for (const l of p.f) for (let i = 0; i + 3 < l.length; i += 2) {
    const a = l[i], b = l[i + 2]
    if (x >= Math.min(a, b) - 0.5 && x <= Math.max(a, b) + 0.5) return a === b ? l[i + 1] : mix(l[i + 1], l[i + 3], clamp((x - a) / (b - a), 0, 1))
  }
}
function crossUnder(x, y) {
  const on = plateAt(x, y)
  for (const c of now.cross) {
    if (x < c.x0 - 6 || x > c.x1 + 6 || y < c.y0 || y > c.y1 || on && (c.x0 < on.b[0] || c.x1 > on.b[2] || c.y0 < on.b[1] || c.y1 > on.b[3])) continue
    let i = 0
    c.stops.forEach((s, k) => { if (Math.abs(s[0] - x) < Math.abs(c.stops[i][0] - x)) i = k })
    return { cross: c, i, y }
  }
}

/** `where` is in scene units; `anchor` puts the tooltip on the thing instead of the pointer. */
function hover(h) {
  hovered = h
  crossline.replaceChildren()
  if (h && h.cross) readCross(h)
  else if (h) { readTip(h); ringFrames(h.id) }
  else if (pinned && !pinned.tone) readTip({ id: pinned.id })
  else hideTip()
  light()
}
/** The box pointed at, and thinner the same function wherever else it runs. */
function ringFrames(id) {
  const map = framesOf(now.scene), me = map && map.get(id)
  if (!me) return
  for (const r of now.scene.flame.rows) {
    if (r[4] !== me[4]) continue
    const p = (now.byId.get(r[0]) || []).find(q => q.g === 'shape')
    if (!p) continue
    const o = svg('path')
    o.setAttribute('d', box(p.v)); o.setAttribute('fill', 'none'); o.setAttribute('stroke', css(ink)); o.setAttribute('stroke-width', r === me ? 2 : 1)
    if (r !== me) o.setAttribute('opacity', 0.7)
    crossline.append(o)
  }
}
function point(e) {
  if (!now || motion || playing || held || dragged) return
  const r = top.stage.getBoundingClientRect(), x = (e.x - r.left) / scale, y = (e.y - r.top) / scale
  const c = crossUnder(x, y)
  if (c) {
    const l = lineNear(x, y)
    top.stage.classList.toggle('can', !!l)
    // Among many lines, the one under the pointer steps forward.
    if (l && l.who !== undefined && c.cross.stops[c.i][2].length > 8) c.near = l.who
    hover(c)
    return
  }
  const p = nearest(x, y)
  top.stage.classList.toggle('can', !!p)
  hover(p ? { id: p.who, p, x, y } : null)
}
/** The line a click on a crosshair chart means. */
function lineNear(x, y) {
  let best = null, close = 14 / scale
  for (const p of now.parts) if (p.g === 'path' && !plain.has(p.it.c) && !/^(ink|soft)$/.test(p.it.c)) { const d = toLine(p.f, x, y); if (d < close) { close = d; best = p } }
  return best
}
function pin(p) {
  pinned = p
  drawOnly()
  hovered = null
  light()
  if (p && !p.tone) readTip(p)
}

// ---- Tooltip

function key(c) {
  const i = el('i')
  i.style.color = css(tone(c))
  return i
}
function readTip(h) {
  const s = now, parts = s.byId.get(h.id) || [], tip = s.tipOf(h.id)
  const p = h.p || parts.find(q => q.g !== 'text') || parts[0]
  const follow = pinned && !pinned.tone && pinned.id === h.id ? flow(s, h.id).counts : null
  if (!p || (!tip && !follow)) { hideTip(); return }
  const list = [], [name, ...rows] = tip || ['']
  if (name !== '' && name != null) {
    const b = el('b', '', name), c = parts.map(q => q.it.c).find(c => /^(s\d|q|d-?\d|#|good|bad|other)/.test(c || ''))
    if (c) b.prepend(key(c))
    list.push(b)
  }
  if (rows.length) {
    const dl = el('dl')
    for (const [k, v] of rows) k ? dl.append(el('dt', '', k), el('dd', '', v)) : dl.append(el('dd', 'own', v))
    list.push(dl)
  }
  if (follow && follow[0] + follow[1]) {
    const words = []
    const [far0, far1, near0, near1] = follow, all = (n, m) => m > n ? ` (${m} with what is behind ${n === 1 ? 'it' : 'them'})` : ''
    if (near0) words.push(`${near0} lead here${all(near0, far0)}`.replace(/^1 lead /, '1 leads '))
    if (near1) words.push(`leads to ${near1}${all(near1, far1)}`)
    list.push(el('p', '', words.join(', ')))
  }
  const frame = !zoomedOnce && framesOf(s.scene) && framesOf(s.scene).get(h.id)
  if (frame && frame[2] < 999999 && h.id !== zoom) list.push(el('p', '', 'Click to zoom in'))
  if (!list.length) { hideTip(); return }
  const small = p.g === 'shape' && p.v[2] < 120 && p.v[3] < 120, b = p.b
  const free = !h.p || small || p.g === 'text'
  const spot = free ? [(b[0] + b[2]) / 2, b[1], b[3]] : [h.x, h.y - 4, h.y + 12]
  placeTip(list, spot[0], spot[1], spot[2])
  // What lights up with it should stay in sight.
  if (s.kin.has(h.id) || s.wholes.has(h.id)) asideTip(s, around(s, h.id), free ? b : [h.x - 4, h.y - 4, h.x + 4, h.y + 12])
}
/** Pictures stacked over the same axis are read together: the one pointed at first, then the others. */
function stackOf(cross) {
  return [cross, ...now.cross.filter(c => c !== cross && Math.abs(c.x0 - cross.x0) < 1 && Math.abs(c.x1 - cross.x1) < 1)]
}
/** The same line name in two of them would be read as one line, so then only the one pointed at is listed. */
const apart = lists => { const all = lists.flatMap(l => [...new Set(l)]); return new Set(all).size === all.length }
function readCross({ cross, i, y }) {
  const [x, name] = cross.stops[i]
  const read = c => {
    const line = svg('path', 'crisp'), stop = c === cross ? cross.stops[i] : c.stops.find(s => s[1] === name && Math.abs(s[0] - x) < 1)
    // The line passes behind a picture that lies on this one.
    let d = '', from = c.y0
    for (const q of now.plates.filter(q => x > q.b[0] && x < q.b[2] && q.b[1] > c.y0 - 1 && q.b[3] < c.y1 + 1).sort((a, b) => a.b[1] - b.b[1])) { d += `M${n2(x)} ${from}V${n2(q.b[1])}`; from = n2(q.b[3]) }
    line.setAttribute('d', d + `M${n2(x)} ${from}V${c.y1}`)
    line.setAttribute('stroke', css(tone('axis')))
    crossline.append(line)
    return (stop ? stop[2] : []).map(([tint, t, v, high, half]) => {
      let at = high
      if (at !== undefined) return { c: tint, t, v, at, half }
      for (const p of now.parts) if (p.g === 'path' && p.it.c === tint && (!p.it.dash || /^line/.test(p.it.id || '')) && (at = yAt(p, x)) !== undefined && at >= c.y0 - 1 && at <= c.y1 + 1) break
      return { c: tint, t, v, at }
    })
  }
  const lists = stackOf(cross).map(read)
  const all = lists.flat()
  let rows = all
  if (!apart(lists.map(l => l.map(r => r.t)))) rows = lists[0]
  if (rows.every(r => r.at !== undefined)) rows.sort((a, b) => a.at - b.at)
  const gap = r => (r.at === undefined || y === undefined ? Infinity : Math.max(0, Math.abs(r.at - y) - (r.half || 0)))
  const best = rows.reduce((a, r) => (gap(r) < gap(a) ? r : a), rows[0])
  const hidden = rows.length > 12 ? rows.length - 7 : 0
  if (hidden) { const keep = new Set([...rows].sort((a, b) => gap(a) - gap(b)).slice(0, 7)); rows = rows.filter(r => keep.has(r)) }
  // A band of a stack is wide enough to find without a point on it.
  for (const r of hidden ? rows : all) if (r.at !== undefined && r.half === undefined) {
    const d = svg('circle')
    d.setAttribute('cx', x); d.setAttribute('cy', n2(r.at)); d.setAttribute('r', 4)
    d.setAttribute('fill', css(tone(r.c))); d.setAttribute('stroke', css(surface)); d.setAttribute('stroke-width', 2)
    crossline.append(d)
  }
  const dl = el('dl')
  for (const r of rows) {
    const dt = el('dt', rows.length > 1 && r === best && gap(r) < Infinity ? 'near' : '', r.t)
    dt.prepend(key(r.c))
    dl.append(dt, el('dd', '', r.v))
  }
  const list = [el('b', '', name), dl]
  if (hidden > 0) list.push(el('p', '', `${hidden} more`))
  placeTip(list, x, y ?? cross.y0 + 20, null)
}
/** Moves the tooltip to the side of `b` where it hides the least of what is lit. */
function asideTip(s, far, b) {
  const t = top.tip, r = top.stage.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight, W = root.clientWidth, H = window.innerHeight
  const spots = []
  for (const [id, hop] of far) for (const p of s.byId.get(id) || []) {
    if (p.g === 'path' || p.g === 'area') { for (const l of p.f) { const step = Math.max(2, Math.ceil(l.length / 60) * 2); for (let i = 0; i < l.length; i += step) spots.push([l[i], l[i + 1], 1]) } } else for (const k of [0.1, 0.5, 0.9]) spots.push([mix(p.b[0], p.b[2], k), (p.b[1] + p.b[3]) / 2, hop ? 4 : 8])
  }
  const x0 = r.left + b[0] * scale, x1 = r.left + b[2] * scale, y0 = r.top + b[1] * scale, y1 = r.top + b[3] * scale, mx = (x0 + x1) / 2, my = (y0 + y1) / 2
  let best = null, least = Infinity
  // On a phone there may be no room beside anything, only over or under the whole drawing.
  for (const [x, y, off = 0] of [[mx - w / 2, y0 - 10 - h], [mx - w / 2, y1 + 10], [x1 + 14, my - h / 2], [x0 - 14 - w, my - h / 2], [x1 + 10, y0 - 6 - h], [x0 - 10 - w, y0 - 6 - h], [x1 + 10, y1 + 6], [x0 - 10 - w, y1 + 6], [mx - w / 2, r.bottom + 4, 12], [mx - w / 2, r.top - h - 4, 16]]) {
    const u = clamp(x, 4, Math.max(4, W - w - 4)), v = clamp(y, 2, Math.max(2, H - h - 2))
    // Pushed in from the edge it may lie on the thing itself, which is worse than on anything that goes with it.
    let sum = off + (u < x1 && u + w > x0 && v < y1 && v + h > y0 ? 1e4 : 0)
    for (const [a, c, much] of spots) { const X = r.left + a * scale, Y = r.top + c * scale; if (X > u && X < u + w && Y > v && Y < v + h) sum += much }
    if (sum < least - 2) { least = sum; best = [u, v] }
  }
  if (best) t.style.transform = `translate(${Math.round(best[0])}px,${Math.round(best[1])}px)`
}
/** `low` is where a tooltip that doesn't fit above may start; without it the tooltip goes beside x. */
function placeTip(list, x, y, low) {
  const t = top.tip, r = top.stage.getBoundingClientRect()
  t.replaceChildren(...list)
  const w = t.offsetWidth, h = t.offsetHeight, W = root.clientWidth, H = window.innerHeight
  let left = r.left + x * scale, up = r.top + y * scale
  if (low === null) {
    left = left + 14 + w > W - 4 ? left - 14 - w : left + 14
    up -= h / 2
  } else {
    left -= w / 2
    if (up - h - 10 >= 2) up -= h + 10
    else if (r.top + low * scale + 10 + h <= H - 2) up = r.top + low * scale + 10
    else { up -= h / 2; left = r.left + x * scale + 16 + w <= W ? r.left + x * scale + 16 : r.left + x * scale - 16 - w }
  }
  t.style.transform = `translate(${Math.round(clamp(left, 4, Math.max(4, W - w - 4)))}px,${Math.round(clamp(up, 2, Math.max(2, H - h - 2)))}px)`
  t.classList.add('on')
}
function hideTip() { top.tip.classList.remove('on') }

// ---- Dragging across the picture: how much changed between two places, or what a group has in common

let grip = null, held = null, dragged = false
const band = svg('g')
/** "$1.5K" as 1500; undefined when it isn't one plain number. */
function amount(t) {
  const m = /^([-−+]?)[$€£]?([-−]?[\d,]*\.?\d+)\s?(K|M|B|%)?$/.exec(String(t).trim())
  if (!m) return
  const v = +m[2].replace(/,/g, '').replace('−', '-') * ({ K: 1e3, M: 1e6, B: 1e9 }[m[3]] || 1)
  return m[1] === '-' || m[1] === '−' ? -v : v
}
const signed = v => (v < 0 ? '−' : '+') + (Math.abs(v) >= 100 ? Math.round(Math.abs(v)).toLocaleString('en-US') : +Math.abs(v).toFixed(1))
function change(a, b, plus) {
  const p = amount(a), q = amount(b)
  if (p === undefined || q === undefined) return ''
  if (/%\s*$/.test(a)) return signed(q - p) + ' points'
  return p > 0 && q >= 0 && !plus ? signed((q - p) / p * 100) + '%' : signed(q - p)
}
function drawBand(b) {
  const p = svg('path', 'crisp')
  p.setAttribute('d', `M${n2(b[0])} ${n2(b[1])}H${n2(b[2])}V${n2(b[3])}H${n2(b[0])}Z`)
  p.setAttribute('fill', css(ink)); p.setAttribute('fill-opacity', mode === 'dark' ? 0.09 : 0.06)
  p.setAttribute('stroke', css(tone('axis')))
  band.replaceChildren(p)
}
/** The stretch of a crosshair chart between two of its stops. */
function readSpan(cross, i, j) {
  if (i > j) [i, j] = [j, i]
  const part = cross.stops.slice(i, j + 1), [x0, x1] = [part[0][0], part[part.length - 1][0]]
  const read = c => {
    const lines = new Map()
    for (const [x, , vals] of c.stops) if (x >= x0 - 0.5 && x <= x1 + 0.5) for (const [tint, t, v] of vals) { const l = lines.get(tint + t); if (l) l.b = v; else lines.set(tint + t, { c: tint, t, a: v, b: v, plus: c.plus }) }
    return [...lines.values()].map(l => { const p = amount(l.a), q = amount(l.b); return { ...l, by: p > 0 ? (q - p) / p : q - p } }).sort((a, b) => b.by - a.by)
  }
  const all = stackOf(cross), lists = all.map(read), rows = apart(lists.map(l => l.map(r => r.t))) ? lists.flat() : lists[0]
  held = { cross, i, j, box: [x0, Math.min(...all.map(c => c.y0)), x1, Math.max(...all.map(c => c.y1))] }
  drawBand(held.box)
  const grid = el('div', 'spans')
  for (const r of rows.slice(0, 12)) {
    const name = el('span', 'name', r.t)
    name.prepend(key(r.c))
    grid.append(name, el('span', '', r.a), el('span', 'to', '→'), el('span', '', r.b), el('strong', '', change(r.a, r.b, r.plus)))
  }
  const list = [el('b', '', `${part[0][1]} to ${part[part.length - 1][1]}`), grid]
  if (rows.length > 12) list.push(el('p', '', `${rows.length - 12} more`))
  showHeld(list)
  return [list[0].textContent, ...rows.map(r => `${r.t} ${r.a} to ${r.b}, ${change(r.a, r.b, r.plus)}`)].join(', ')
}
/** Marks that can be gathered by dragging: shapes, and the outlines on a map. */
const gathers = p => p.g === 'shape' || (p.g === 'area' && !(p.it.of && p.it.c === 'land') && p.who !== undefined && (now.scene.cuts || []).some(c => c.who))
/** Whether any of an outline lies in the box: an edge of it runs through, or the box is inside as a whole. */
const reaches = (p, [x0, y0, x1, y1]) => p.f.some(l => {
  for (let i = 0, j = l.length - 2; i + 1 < l.length; j = i, i += 2) {
    // The part of the edge that is between the sides, then of that what is between top and foot.
    let a = 0, b = 1
    for (const [from, to, lo, hi] of [[l[j], l[i], x0, x1], [l[j + 1], l[i + 1], y0, y1]]) {
      if (from === to) { if (from < lo || from > hi) b = -1; continue }
      const u = (lo - from) / (to - from), v = (hi - from) / (to - from)
      a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v))
    }
    if (a <= b) return true
  }
}) || within(p.f, (x0 + x1) / 2, (y0 + y1) / 2)
function readGroup(box) {
  const s = now, ids = new Set()
  let all = 0
  const every = new Set()
  for (const p of s.pick) {
    if (!gathers(p) || p.it.c === 'frame') continue
    if (!every.has(p.who)) { every.add(p.who); all++ }
    const b = p.b, x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2
    if (p.g === 'area' ? reaches(p, box) : p.it.k === 'dot' ? x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3] : b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1]) ids.add(p.who)
  }
  if (!ids.size) { band.replaceChildren(); return }
  held = { ids, box }
  drawBand(box)
  const list = [el('b', '', `${ids.size.toLocaleString('en-US')} of ${all.toLocaleString('en-US')}`)], tints = new Map(), fields = new Map(), names = []
  for (const id of ids) {
    const c = (s.byId.get(id) || []).map(p => p.it.c).find(c => legendTones.has(c)), tip = s.tipOf(id)
    if (c) tints.set(c, (tints.get(c) || 0) + 1)
    if (!tip) continue
    names.push(tip[0])
    for (const [k, v] of tip.slice(1)) { const n = amount(v); if (n !== undefined) (fields.get(k) || fields.set(k, []).get(k)).push([n, v]) }
  }
  const dl = el('dl')
  if (tints.size && legendTones.size > 1) for (const [c, n] of [...tints].sort((a, b) => b[1] - a[1])) { const dt = el('dt', '', legendTones.get(c).textContent); dt.prepend(key(c)); dl.append(dt, el('dd', '', n.toLocaleString('en-US'))) }
  let spread = 0
  fields.delete('Rows')
  // The colours above already count these.
  if (tints.size && legendTones.size > 1) { const said = new Set([...legendTones.values()].map(b => b.textContent.trim())); for (const [k, l] of fields) if (l.every(v => said.has(v[1]))) fields.delete(k) }
  const few = names.length <= 6 && names.every(Boolean) && new Set(names).size === names.length
  if (ids.size > 1) for (const [k, l] of fields) {
    if (l.length < ids.size * 0.6 || spread++ >= 4) continue
    // Sums and counts add up; anything else is described by its spread.
    if (/^(Total|Number of) /.test(k) && !l.some(v => /%/.test(v[1]))) {
      const t = l.reduce((a, v) => a + v[0], 0)
      dl.append(el('dt', '', k), el('dd', '', `${(+t.toPrecision(4)).toLocaleString('en-US')} together`))
      if (few) continue
    }
    l.sort((a, b) => a[0] - b[0])
    const lo = l[0][1], hi = l[l.length - 1][1]
    dl.append(el('dt', '', k), el('dd', '', lo === hi ? lo : l.length < 3 ? `${lo} and ${hi}` : `${lo} to ${hi}, middle ${l[(l.length - 1) >> 1][1]}`))
  }
  if (few) list.push(el('p', '', names.join(', ')))
  if (dl.children.length) list.push(dl)
  lit = null
  light()
  showHeld(list)
  return list.map(e => e.textContent).join(', ')
}
function showHeld(list) {
  const want = cutFor(held.box, !!held.cross, held.ids)
  if (want) {
    const b = el('button', 'only', 'Keep only this')
    b.addEventListener('click', () => { const w = want; letGo(); keep([...only, w]) })
    list.push(b)
  }
  const [x0, y0, x1] = held.box
  top.tip.classList.add('held')
  placeTip(list, held.cross ? x1 : (x0 + x1) / 2, held.cross ? (y0 + held.box[3]) / 3 : y0, held.cross ? null : held.box[3])
}
function letGo() {
  if (!held && !grip) return
  held = null; grip = null
  band.replaceChildren()
  top.tip.classList.remove('held')
  hideTip()
  lit = 'held'
  light()
}

// A part of the picture can be kept: the filter goes over every view, and the drawing is made again to fit it.
let only = []
const quoteName = t => '`' + t + '`', quoteText = t => (t.includes('"') ? `'${t}'` : `"${t}"`)
const canKeep = () => canCall && !!picture.data && !!picture.spec && !stepsOf(views()[at])
function cutFor(box, across, ids) {
  if (!canKeep()) return
  const cuts = (now.scene.cuts || []).filter(c => box[0] < c.box[2] && box[2] > c.box[0] && box[1] < c.box[3] && box[3] > c.box[1]), on = plateAt((box[0] + box[2]) / 2, (box[1] + box[3]) / 2)
  const c = (on && cuts.find(c => c.box[0] >= on.b[0] && c.box[2] <= on.b[2] && c.box[1] >= on.b[1] && c.box[3] <= on.b[3])) || cuts[0]
  if (!c) return
  const parts = [], words = []
  for (const side of across ? ['x'] : ['x', 'y']) {
    const a = c[side], by = a && (a.as || quoteName(a.col)), lo = box[side === 'x' ? 0 : 1], hi = box[side === 'x' ? 2 : 3]
    if (!a) { if (across) return; continue }
    if (a.long && ids && [...ids].some(id => (now.byId.get(id) || []).some(m => m.it.k === 'rect'))) continue
    if (a.names) {
      const hit = a.names.filter(([at], i) => { const w = a.names.length > 1 ? Math.abs(a.names[1][0] - a.names[0][0]) / 2 : 1e9; return at + w * 0.9 > lo && at - w * 0.9 < hi }).map(q => q[1])
      if (!hit.length || hit.length === a.names.length || hit.length > 40) continue
      parts.push(`${by}=${hit.map(quoteText).join(',')}`)
      words.push(hit.length > 3 ? `${hit.length} of ${a.names.length} ${a.col}` : hit.join(', '))
      continue
    }
    const v = p => a.lo + (a.hi - a.lo) * (p - a.a) / (a.b - a.a), ends = [v(lo), v(hi)].sort((x, y) => x - y)
    // Bars are kept whole, those that count as held, and end where the next one begins.
    const mids = [...(ids || [])].flatMap(id => (now.byId.get(id) || []).filter(m => m.it.k === 'rect').map(m => v(side === 'x' ? (m.b[0] + m.b[2]) / 2 : (m.b[1] + m.b[3]) / 2)))
    const ones = (a.ones || []).filter(([f, t]) => mids.length ? mids.some(m => m >= f && m < t) : t > ends[0] && f < ends[1]), whole = ones.length > 0
    const [p, q] = whole ? [ones[0][0], ones[ones.length - 1][1]] : ends, under = whole ? '<' : '<='
    if (a.time) {
      if (q - p < 3 * 864e5) return
      const day = ms => new Date(ms).toISOString().slice(0, 10)
      const at = ms => (whole && ms % 864e5 ? `'${new Date(ms).toISOString().slice(0, 16).replace('T', ' ')}'` : day(ms))
      parts.push(`${by}>=${at(p)} and ${by}${under}${at(q)}`)
      words.push(`${day(p)} to ${day(whole ? q - 1 : q)}`)
    } else {
      const digits = Math.max(0, 2 - Math.floor(Math.log10(Math.abs(a.hi - a.lo) || 1))), f = Math.min(8, digits), t = x => (whole ? String(+x.toPrecision(12)) : x.toFixed(f))
      // A minus sign would be read as a subtraction, so negative ends are written from zero.
      const put = x => (x < 0 ? `(0-${t(-x)})` : t(x))
      parts.push(`${by}>=${put(p)} and ${by}${under}${put(q)}`)
      words.push(`${a.col} ${+t(p)} to ${+t(q)}`)
    }
  }
  // Shapes on a map go by their names.
  const names = c.who && ids ? [...new Set([...ids].map(id => (now.tipOf(id) || [])[0]).filter(Boolean))] : []
  if (names.length && names.length <= 40) { parts.push(`${quoteName(c.who)}=${names.map(quoteText).join(',')}`); words.push(names.length > 3 ? `${names.length} marked` : names.join(', ')) }
  if (parts.length) return { text: parts.join(' and '), say: words.join(', ') }
}
async function keep(next) {
  const before = only
  only = next
  drawOnly()
  if (!await redraw(picture.data, picture.spec)) { only = before; drawOnly() }
}
/** What the picture is narrowed to, each with a way back, and an offer to narrow it to the colour picked out. */
function drawOnly() {
  const list = only.map(o => {
    const b = el('button', 'cut', o.say)
    b.append(el('span', 'x', '×'))
    b.setAttribute('aria-label', `Stop showing only ${o.say}`)
    b.addEventListener('click', () => keep(only.filter(q => q !== o)))
    return b
  })
  const s = now && now.scene, pick = pinned && pinned.tone && s && s.tint && canKeep() && legendTones.get(pinned.tone) && s.legend.find(l => l.c === pinned.tone)
  if (pick && (pick.v || pick.c !== 'other')) {
    const name = pick, raw = name.v || name.t, b = el('button', 'only', `Keep only ${name.t}`)
    b.addEventListener('click', () => { pinned = null; keep([...only, { text: `${quoteName(s.tint)}=${quoteText(raw)}`, say: name.t }]) })
    list.push(b)
  }
  top.only.hidden = !list.length
  top.only.replaceChildren(...list)
}

// ---- Pointer and keys

let queued = 0
const spotOf = e => { const r = top.stage.getBoundingClientRect(); return [clamp((e.clientX - r.left) / scale, 0, now.w), clamp((e.clientY - r.top) / scale, 0, now.h)] }
top.stage.addEventListener('pointermove', e => {
  if (grip && (dragged || Math.hypot(e.clientX - grip.sx, e.clientY - grip.sy) > 6)) { drag(e); return }
  pointer = { x: e.clientX, y: e.clientY }
  if (!queued) queued = requestAnimationFrame(() => { queued = 0; if (pointer) point(pointer) })
})
top.stage.addEventListener('pointerleave', e => {
  if (e.pointerType === 'touch' || dragged) return
  pointer = null
  if (now && !motion && !held) hover(null)
})
top.stage.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') { pointer = { x: e.clientX, y: e.clientY }; point(pointer) }
  if (!now || motion || playing || e.button || (e.pointerType === 'touch' && !now.cross.length)) return
  const [x, y] = spotOf(e), cross = crossUnder(x, y)
  dragged = false
  if (cross || now.pick.some(gathers)) grip = { x, y, sx: e.clientX, sy: e.clientY, cross }
})
function drag(e) {
  if (!dragged) { dragged = true; pinned = null; held = null; top.tip.classList.remove('held'); hover(null); try { top.stage.setPointerCapture(e.pointerId) } catch { /* The pointer is already gone. */ } }
  const [x, y] = spotOf(e), g = grip
  if (g.cross) {
    const c = g.cross.cross, at = crossUnder(clamp(x, c.x0, c.x1), clamp(y, c.y0, c.y1))
    if (at && at.i !== g.cross.i) readSpan(c, g.cross.i, at.i)
  } else drawBand(g.box = [Math.min(g.x, x), Math.min(g.y, y), Math.max(g.x, x), Math.max(g.y, y)])
}
top.stage.addEventListener('pointerup', () => {
  const g = grip
  grip = null
  if (dragged && g && g.box) top.said.textContent = readGroup(g.box) || ''
})
top.stage.addEventListener('pointercancel', () => { dragged = false; letGo() })
document.addEventListener('click', e => {
  if (dragged) { dragged = false; return }
  if (!now || motion || playing || e.target.closest('button, input, textarea, a, .panel, .player, .tip')) return
  if (held) { letGo(); if (pointer) point(pointer); return }
  let want = null
  if (top.stage.contains(e.target)) {
    const r = top.stage.getBoundingClientRect(), x = (e.clientX - r.left) / scale, y = (e.clientY - r.top) / scale
    if (crossUnder(x, y)) {
      const l = lineNear(x, y)
      if (l) want = l.who !== undefined && !legendTones.has(l.it.c) ? { id: l.who } : { tone: l.it.c }
    } else { const p = nearest(x, y); if (p) want = { id: p.who, p, x, y } }
  }
  if (want && !want.tone && framesOf(now.scene) && framesOf(now.scene).has(want.id)) { pinned = null; chosen = null; for (const q of top.notes.children) q.classList.remove('on'); zoomTo(want.id); return }
  const same = want && pinned && (want.tone ? want.tone === pinned.tone : want.id === pinned.id)
  if (!want && !pinned) return
  pin(same ? null : want)
  if (!pinned && pointer) point(pointer)
})
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && held) { letGo(); e.preventDefault(); return }
  if (e.key === 'Escape' && zoom) { zoomTo(null); e.preventDefault(); return }
  if (e.key === 'Escape' && (pinned || hovered)) { pinned = null; hover(null); e.preventDefault() }
})
let keyed_at = null
top.stage.addEventListener('keydown', e => {
  const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
  if (!now || motion || !(way || e.key === 'Enter' || e.key === ' ')) return
  e.preventDefault()
  if (now.cross.length) {
    if (!way) return
    const last = hovered && hovered.cross ? hovered : { cross: now.cross[0], i: way[0] < 0 ? now.cross[0].stops.length : -1 }
    const h = { cross: last.cross, i: clamp(last.i + (way[0] || -way[1]), 0, last.cross.stops.length - 1) }
    hover(h)
    const [, name, vals] = h.cross.stops[h.i]
    top.said.textContent = [name, ...vals.map(v => `${v[1]} ${v[2]}`)].join(', ')
    return
  }
  let marks = now.pick.filter(p => (p.g !== 'text' || (now.kin.has(p.who) && !now.kin.get(p.who).ids.some(id => (now.byId.get(id) || []).some(q => q.g !== 'text')))) && !p.it.ends)
  if (!marks.length) marks = now.pick
  if (!marks.length) return
  if (!way) { const p = keyed_at && now.byId.has(keyed_at) ? keyed_at : null; if (p && framesOf(now.scene) && framesOf(now.scene).has(p)) { zoomTo(p); return }; if (p) pin(pinned && pinned.id === p ? null : { id: p }); return }
  const mid = p => [(p.b[0] + p.b[2]) / 2, (p.b[1] + p.b[3]) / 2]
  const from = marks.find(p => p.who === keyed_at)
  let best = null, least = Infinity
  if (!from) best = marks[0]
  else {
    const [x, y] = mid(from)
    for (const p of marks) {
      if (p.who === keyed_at) continue
      const [a, b] = mid(p), go = (a - x) * way[0] + (b - y) * way[1], off = Math.abs((a - x) * way[1]) + Math.abs((b - y) * way[0])
      if (go > 0.5 && go + off * 2.5 < least) { least = go + off * 2.5; best = p }
    }
  }
  if (!best) return
  keyed_at = best.who
  hover({ id: best.who })
  const tip = now.tipOf(best.who)
  if (tip) top.said.textContent = [tip[0], ...tip.slice(1).map(r => r.join(' '))].join(', ')
})
// Pressing a button in the summary takes the focus away, and the summary has to outlast that press.
top.stage.addEventListener('blur', () => { keyed_at = null; if (!pointer && !held && now && !motion) hover(null) })

// ---- Everything around the picture

let legendTones = new Map(), rampAt = null, open = false, draft = null, reply = ''

const views = () => (narrow && picture[narrow] && picture[narrow].length ? picture[narrow] : picture.wide)
function setText(e, t) { e.textContent = t || ''; e.hidden = !t }

/** Views Etch added show the same thing another way; they belong to the view before them. */
const baseOf = i => { const l = views(); while (i > 0 && l[i] && l[i].made) i--; return i }
function drawTabs() {
  const list = views(), base = baseOf(at), held = top.tabs.contains(document.activeElement) ? top.tabs : top.ways.contains(document.activeElement) ? top.ways : null
  const own = list.map((v, i) => i).filter(i => !list[i].made), ways = list.map((v, i) => i).filter(i => baseOf(i) === base)
  const button = (i, name, on) => {
    const b = el('button', '', name)
    b.dataset.t = name
    b.setAttribute('role', 'tab')
    b.setAttribute('aria-selected', String(on))
    b.tabIndex = on ? 0 : -1
    b.addEventListener('click', () => go(i))
    return b
  }
  top.tabs.hidden = own.length < 2
  top.tabs.replaceChildren(...own.map(i => button(i, list[i].name, i === base)))
  top.ways.hidden = ways.length < 2
  top.ways.replaceChildren(...(ways.length < 2 ? [] : ways.map(i => button(i, list[i].way || list[i].name, i === at))))
  if (held) held.querySelector('[aria-selected=true]')?.focus()
}
for (const row of [top.tabs, top.ways]) row.addEventListener('keydown', e => {
  const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
  if (!d) return
  const all = [...row.children], i = all.indexOf(document.activeElement)
  if (i < 0) return
  e.preventDefault()
  all[(i + d + all.length) % all.length].click()
})
/** The clock of what moves, or how fast its ends go; a press stops everything and starts it again. */
function goes(k, t, lo, hi, a, b, at) {
  const s = el('button', 'size ' + k), said = el('span', 'now')
  s.type = 'button'; s.title = 'Pause or go on'
  if (k === 'clock') {
    s.append(el('b', '', t), said)
    const tick = () => {
      if (!s.isConnected && said.textContent) return clearInterval(run)
      const part = calm.matches ? 1 : Math.min((layers.main.getCurrentTime() % ROUND) / ROUND / 0.94, 1)
      said.textContent = at[Math.round(part * (at.length - 1))]
    }
    const run = calm.matches ? 0 : setInterval(tick, 80)
    tick()
    s.style.setProperty('--ch', Math.max(...at.map(x => x.length)) + 'ch')
  } else {
    const track = secs => { const i = el('i'), d = el('i'); d.style.animationDuration = secs + 's'; i.append(d); return i }
    s.append(el('b', '', t), track(a), el('span', '', lo), track(b), el('span', '', hi))
  }
  s.addEventListener('click', () => { const on = layers.main.animationsPaused(); for (const l of [layers.main, layers.over]) on ? l.unpauseAnimations() : l.pauseAnimations(); s.classList.toggle('held', !on) })
  return s
}
function drawLegend(scene) {
  legendTones = new Map()
  const list = scene.legend || []
  top.legend.hidden = !list.length && !scene.sizes
  top.legend.replaceChildren(...list.map(({ c, t, ring }) => {
    // Dots and boxes stand for themselves; a link only borrows their colour.
    const b = el('button', '', t), same = (scene.items || []).filter(it => it.c === c && it.k !== 'text' && !(it.o <= .1)), first = same.find(it => it.k !== 'path' || !it.ends) || same[0] || (scene.items || []).find(it => it.k !== 'text' && !it.ends && it.id !== undefined)
    const i = el('i', first && first.k === 'path' ? 'line' : first && first.k === 'dot' ? ring ? 'dot ring' : 'dot' : '')
    i.style.color = css(tone(c))
    b.prepend(i)
    b.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch' && !pinned) hover({ tone: c }) })
    b.addEventListener('pointerleave', () => { if (!pinned && hovered && hovered.tone === c) hover(null) })
    b.addEventListener('focus', () => { if (!pinned && b.matches(':focus-visible')) hover({ tone: c }) })
    b.addEventListener('blur', () => { if (!pinned && hovered && hovered.tone === c) hover(null) })
    b.addEventListener('click', () => { if (!motion) { hideTip(); pin(pinned && pinned.tone === c ? null : { tone: c }) } })
    legendTones.set(c, b)
    return b
  }), ...(scene.sizes || []).map(({ k, t, lo, hi, a, b, at }) => {
    if (k === 'clock' || k === 'lap') return goes(k, t, lo, hi, a, b, at)
    const s = el('span', 'size ' + k)
    s.append(el('b', '', t), ...(lo ? [el('span', '', lo)] : []), el('i'), el('i'), ...(hi ? [el('span', '', hi)] : []))
    return s
  }))
  const r = scene.ramp
  top.ramp.hidden = !r
  if (!r) return
  const two = /^d/.test(r.c), bar = el('span', 'bar'), stops = []
  for (let k = 0; k <= 10; k++) stops.push(css(tone(two ? 'd' + (k * 20 - 100) : (r.c === 'warm' ? 'w' : 'q') + k * 10)))
  bar.style.background = `linear-gradient(90deg,${stops.join(',')})`
  rampAt = el('span', 'at')
  rampAt.hidden = true
  bar.append(rampAt)
  top.ramp.replaceChildren(...(r.t ? [el('b', '', r.t)] : []), el('span', '', r.lo), bar, el('span', '', r.hi))
}

const numeric = v => /^[-+−$€£]?\s?[\d.,]+\s?[%a-zA-Z°]{0,3}$/.test(String(v).trim())
function tables(s) {
  const kinds = new Map()
  s.tips.forEach((t, i) => {
    const heads = t.slice(1).map(r => r[0]), k = heads.join('\n')
    if (!kinds.has(k)) kinds.set(k, { heads, rows: [] })
    kinds.get(k).rows.push([i, t[0], ...t.slice(1).map(r => r[1])])
  })
  for (const c of s.cross) {
    const heads = [...new Set(c.stops.flatMap(p => p[2].map(v => v[1])))]
    kinds.set(c, { heads, rows: c.stops.map(p => [null, p[1], ...heads.map(h => (p[2].find(v => v[1] === h) || [])[2] ?? '')]) })
  }
  return [...kinds.values()].map(({ heads, rows }) => {
    const wrap = el('div', 'rows'), table = el('table'), thead = el('thead'), hr = el('tr'), body = el('tbody')
    wrap.tabIndex = 0
    const right = heads.map((_, k) => rows.slice(0, 50).every(r => r[k + 2] === '' || numeric(r[k + 2])))
    const corner = el('td')
    corner.append(el('span', 'unseen', 'Name'))
    hr.append(corner)
    heads.forEach((h, k) => { const th = el('th', right[k] ? 'n' : '', h); th.scope = 'col'; hr.append(th) })
    thead.append(hr)
    for (const [tip, name, ...vals] of rows) {
      const tr = el('tr'), th = el('th', '', name)
      th.scope = 'row'
      tr.append(th, ...vals.map((v, k) => el('td', right[k] ? 'n' : '', v)))
      const p = tip !== null && s.parts.find(q => q.it.tip === tip)
      if (p) {
        tr.addEventListener('pointerenter', () => { if (!pinned && now === s && !motion) { hovered = { id: p.who }; light() } })
        tr.addEventListener('pointerleave', () => { if (!pinned && now === s && !motion) { hovered = null; light() } })
      }
      body.append(tr)
    }
    table.append(thead, body)
    wrap.append(table)
    return wrap
  })
}
function drawMore() {
  // Drawn afresh each time, so whoever is typing or tabbing in here keeps their place.
  const held = top.more.contains(document.activeElement) ? document.activeElement : null, caret = held && held.selectionStart
  fillMore()
  const again = held && top.more.querySelector(held.tagName === 'TEXTAREA' ? 'textarea' : held.className === 'go' ? 'textarea' : 'button')
  if (again) { again.focus({ preventScroll: true }); if (held.tagName === 'TEXTAREA') again.setSelectionRange(caret, caret) }
}
function fillMore() {
  const view = views()[at], s = now
  const has = s && (s.tips.length || s.cross.length), spec = picture.spec || (view && view.spec) || ''
  top.more.hidden = !view || !has && !spec
  if (top.more.hidden) return
  const b = el('button', '', open ? 'Hide data' : 'Show data')
  b.setAttribute('aria-expanded', String(open))
  b.addEventListener('click', () => { open = !open; drawMore() })
  top.more.replaceChildren(b)
  const hint = s && !stepsOf(view) && (s.cross.length ? 'Drag across to compare two points' : s.pick.filter(p => p.it.k === 'dot').length > 12 && !s.parts.some(p => p.it.s === 'words') ? 'Drag over marks to sum them up' : '')
  if (hint) top.more.append(el('span', 'hint', hint))
  if (!open) return
  const panel = el('div', 'panel')
  if (canCall && picture.data) {
    const label = el('label', '', 'What to draw'), area = el('textarea'), row = el('div', 'row'), run = el('button', 'go', 'Redraw'), said = el('p', 'said', reply)
    label.htmlFor = area.id = 'spec'
    area.spellcheck = false
    area.value = draft ?? spec
    area.rows = clamp(area.value.split('\n').length, 1, 12)
    said.setAttribute('role', 'status')
    const send = () => { if (!run.disabled) redraw(picture.data, area.value) }
    const ready = () => { run.disabled = working || area.value === picture.spec }
    area.addEventListener('input', () => { draft = area.value; area.rows = clamp(area.value.split('\n').length, 1, 12); ready() })
    area.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send() } })
    run.addEventListener('click', send)
    ready()
    row.append(run, said)
    panel.append(label, area, row)
  } else if (spec) panel.append(el('div', 'what', 'Drawn from'), el('pre', '', spec))
  if (has) panel.append(...tables(s))
  top.more.append(panel)
}

// ---- Pictures that play: steps with captions, or the moments of `play=`

let playing = false, floor = 0, next = 0, told = null
const stepsOf = v => (v && v.steps && v.steps.length ? v.steps : null)
const sceneOf = v => (stepsOf(v) ? v.steps[beat].scene : v.scene)
const icon = d => { const s = svg('svg'), p = svg('path'); s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s }
const PLAY = 'M5 3.2v9.6L13 8Z', PAUSE = 'M4.5 3.5h2.4v9H4.5ZM9.1 3.5h2.4v9H9.1Z', AGAIN = 'M8 3a5 5 0 1 0 4.9 6h-1.6A3.5 3.5 0 1 1 8 4.5c1 0 1.8.4 2.5 1L8.7 7.3H13V3l-1.4 1.4A5 5 0 0 0 8 3Z'
const button = el('button', 'play'), track = el('input', 'track'), clock = el('output', 'clock'), marks = el('div', 'marks')
track.type = 'range'; track.min = 0; track.step = 1
const rail = el('div', 'rail')
rail.append(marks, track)
top.player.append(button, rail, clock)
// The moment also stands large behind the marks, where the eyes already are.
const ghost = el('div', 'ghost')
ghost.setAttribute('aria-hidden', 'true')
top.stage.prepend(ghost)

/** Steps with captions wait to be read; moments follow each other without a stop. */
function pace(list, i) {
  const s = list[i], after = list[i + 1]
  // A message needs reading, unlike a line that moves on.
  if (s.read) return { time: 450, wait: 850, flat: false }
  const run = s.at && after && after.at && after.say === s.say
  if (run) { const n = list.filter(q => q.at && q.say === s.say).length, ms = clamp(9000 / n, 110, 900); return { time: ms, wait: ms, flat: true } }
  // A few words of its own for every moment, such as each swap of a sort, read faster than a sentence.
  if (s.at && s.say && s.say.length < 60 && list.length > 6 && [list[i - 1], after].every(q => !q || q.at && q.say !== s.say)) return { time: 550, wait: 350 + 130 * s.say.split(/\s+/).length, flat: false }
  return { time: 700, wait: 1500 + 330 * (s.say || '').split(/\s+/).length, flat: false }
}
function drawPlayer(list) {
  top.player.hidden = !list
  if (!list) { ghost.textContent = ''; return }
  const last = list.length - 1, s = list[beat], first = +list[0].at
  const counted = (first === 0 || first === 1) && list.every((q, i) => +q.at === first + i)
  const clockAt = (q, i) => counted ? `${q.at} of ${list[last].at}` : q.at || `${i + 1} of ${list.length}`
  if (told !== list) {
    told = list
    track.max = last
    clock.style.minWidth = Math.max(...list.map((q, i) => clockAt(q, i).length)) + 'ch'
    // A mark for every caption; moments run together into one stretch.
    marks.replaceChildren(...list.flatMap((q, i) => (i === 0 || q.say !== list[i - 1].say || !q.at ? [i] : [])).map(i => { const m = el('i'); m.style.left = (last ? i / last * 100 : 0) + '%'; return m }))
    marks.hidden = marks.children.length < 2 || list.length > 60 && list.every(q => q.at)
  }
  track.value = beat
  track.style.setProperty('--at', (last ? beat / last * 100 : 0) + '%')
  // A year or a date belongs behind the picture; a plain step number says it once, beside the track.
  ghost.textContent = counted || list.railed || (s.scene.items || []).some(it => it.art && !it.pc) ? '' : s.at
  clock.textContent = clockAt(s, beat)
  track.setAttribute('aria-label', 'Step')
  track.setAttribute('aria-valuetext', [s.at, s.say].filter(Boolean).join(': '))
  const over = beat === last && played, what = playing ? 'Pause' : over ? 'Play again' : 'Play'
  if (button.dataset.what !== what) { button.dataset.what = what; button.setAttribute('aria-label', what); button.title = what; button.replaceChildren(icon(playing ? PAUSE : over ? AGAIN : PLAY)) }
}
/** What is built up step by step opens finished, so it can be read without playing it. */
let played = false
function opening(view) {
  const list = stepsOf(view)
  if (!list || !list[0].at) return 0
  const count = (s, test) => new Set((s.scene.items || []).filter(it => it.id !== undefined && test(it)).map(it => it.id)).size
  const a = list[0], b = list[list.length - 1]
  return [it => it.arrow, it => it.k === 'rect'].some(t => count(b, t) > 2 && count(b, t) >= 2 * count(a, t)) ? list.length - 1 : 0
}
function to(i, how) {
  const list = stepsOf(views()[at])
  if (!list) return
  beat = clamp(i, 0, list.length - 1)
  draw('move', how)
}
function forward() {
  const list = stepsOf(views()[at])
  if (!playing || !list) return
  if (beat >= list.length - 1) { stop(); return }
  const p = pace(list, beat), begun = performance.now()
  to(beat + 1, p)
  const q = pace(list, beat)
  // The next moment starts from the clock, not from when this one was drawn, so a slow frame doesn't add up.
  next = setTimeout(forward, Math.max(0, (beat === list.length - 1 ? p.time : p.flat && q.flat ? p.time : p.time + q.wait) - (performance.now() - begun)))
}
function play() {
  const list = stepsOf(views()[at])
  if (!list) return
  playing = played = true
  spot = pinned
  layers.over.replaceChildren(); layers.main.style.opacity = ''; hideTip()
  if (beat === list.length - 1) to(0, { time: 350 })
  drawPlayer(list)
  next = setTimeout(forward, pace(list, beat).flat ? 350 : 900)
}
function stop() {
  clearTimeout(next)
  if (!playing) return
  playing = false
  const had = spot
  spot = null
  drawPlayer(stepsOf(views()[at]))
  if (had && now) { if (motion) { cancelAnimationFrame(motion.frame); motion = null } pinned = had; show(now.scene, 'cut') }
  drawMore()
}
button.addEventListener('click', () => (playing ? stop() : play()))
track.addEventListener('input', () => { stop(); to(+track.value, { time: 200 }) })

/** The key words of a sentence in bold, in the colour of what they are about. */
function stress(e, bold) {
  for (const [t, c] of bold || []) for (const n of [...e.childNodes]) {
    const k = n.nodeType === 3 ? n.data.indexOf(t) : -1
    if (k < 0) continue
    const b = el('b', '', t)
    b.style.color = c ? css(readable(tone(c))) : 'var(--ink)'
    const rest = n.splitText(k)
    rest.data = rest.data.slice(t.length)
    e.insertBefore(b, rest)
    break
  }
}

/** Every caption keeps its room, so the picture under them never jumps. */
function drawSub(view, scene) {
  const list = stepsOf(view), says = list ? [...new Set(list.map(s => s.say).filter(Boolean))] : []
  top.sub.classList.toggle('telling', says.length > 1)
  if (says.length < 2) { setText(top.sub, scene.sub); stress(top.sub, scene.bold); return }
  top.sub.hidden = false
  if (top.sub.dataset.for !== says.join('\n')) { top.sub.dataset.for = says.join('\n'); top.sub.replaceChildren(...says.map(t => el('span', '', t))) }
  const say = list[beat].say
  for (const e of top.sub.children) { const on = e.textContent === say; e.classList.toggle('on', on); e.setAttribute('aria-hidden', String(!on)) }
}

let legendOf = '', notesOn = '', shownBeat = 0
function draw(how, pacing) {
  const list = views()
  at = clamp(at, 0, Math.max(0, list.length - 1))
  const view = list[at]
  if (!view) { now = null; for (const k of ['tabs', 'title', 'ways', 'sub', 'notes', 'legend', 'only', 'ramp', 'stage', 'player', 'more']) top[k].hidden = true; return }
  const steps = stepsOf(view)
  beat = steps ? clamp(beat, 0, steps.length - 1) : 0
  floor = steps ? steps.reduce((h, s) => Math.max(h, s.scene.h || 0), 0) : 0
  const scene = sceneOf(view)
  if (!framesOf(scene)?.has(zoom) || steps && shownBeat !== beat) zoom = openingZoom(scene)
  shownBeat = beat
  if (wearLook(scene.style) && motion) { cancelAnimationFrame(motion.frame); motion = null }
  top.stage.hidden = false
  setText(top.lost, '')
  if (!pacing) drawTabs()
  setText(top.title, scene.title); drawSub(view, scene)
  document.title = scene.title || view.name || 'Picture'
  top.stage.setAttribute('aria-label', `${scene.title || view.name}. Arrow keys move through it, Enter keeps a choice.`)
  const legend = JSON.stringify([scene.legend, scene.ramp, scene.sizes, mode, look])
  if (!pacing || legend !== legendOf) { legendOf = legend; drawLegend(scene) }
  if (!pacing) drawOnly()
  const says = JSON.stringify(scene.notes || 0)
  if (!pacing || says !== notesOn) { notesOn = says; drawNotes(scene) }
  drawPlayer(steps)
  show(zoomed(scene, zoom), how, pacing)
  if (!playing) drawMore()
}
function go(i) {
  if (i === at) return
  stop()
  at = i; zoom = null
  beat = opening(views()[at])
  played = false
  draw('move')
}
/** In a told story each step keeps what was there quiet and what it adds in full colour. A line that got longer is cut where it was. The last step shows everything in full. */
function quieten(steps) {
  const same = (a, b) => a.d === b.d && a.c === b.c && ['x', 'y', 'w', 'h', 'r'].every(q => Math.abs((a[q] ?? 0) - (b[q] ?? 0)) < 0.6)
  for (let k = steps.length - (steps.length > 2 ? 2 : 1); k > 0; k--) {
    const was = new Map(), list = steps[k].scene.items || [], out = []
    if (steps[k].at || steps[k].same || (steps[k].scene.notes || []).length || list.some(it => it.c === 'other')) continue
    for (const it of steps[k - 1].scene.items || []) if (it.id !== undefined) was.set(it.k + it.id, it)
    // A step that starts over with less has nothing to set apart.
    if (list.some(it => it.k === 'path' && !it.ends && it.id !== undefined && (was.get('path' + it.id) || it).d.length > it.d.length)) continue
    let fresh = 0, stale = 0
    for (const it of list) {
      const before = it.id === undefined ? null : was.get(it.k + it.id)
      const quiet = it.k === 'text' ? 0.6 : 0.35
      if (it.id === undefined) out.push(it)
      else if (!before || (it.k === 'rect' && !same(it, before))) { fresh += it.k !== 'text'; out.push(it) }
      else if (it.k === 'path' && !it.ends && it.d !== before.d && it.d.startsWith(before.d)) {
        const end = before.d.match(/(-?[\d.]+)[ ,]+(-?[\d.]+)$/)
        if (!end) { out.push(it); continue }
        fresh++
        out.push({ ...it, d: before.d, o: (it.o ?? 1) * quiet }, { ...it, d: `M${end[1]} ${end[2]}${it.d.slice(before.d.length)}`, part: k })
      } else { stale += it.k !== 'text'; out.push({ ...it, o: (it.o ?? 1) * quiet }) }
    }
    if (fresh && stale + fresh > 1 && stale) steps[k].scene.items = out
  }
}
/** A conversation played message by message shows who takes part from the start, and the newest message stands out. */
function railed(steps) {
  const last = steps[steps.length - 1].scene, all = last.items || []
  if (!steps[0].at || !all.some(it => it.dash && it.ends && it.ends.length === 1)) return
  const said = new Set(all.filter(it => it.arrow && it.id !== undefined).map(it => it.id))
  const known = steps.map(s => new Set((s.scene.items || []).map(it => it.id)))
  for (let k = 0; k < steps.length - 1; k++) {
    if (![...known[k]].every(id => id === undefined || known[known.length - 1].has(id))) return
  }
  steps.railed = true
  for (let k = 0; k < steps.length - 1; k++) {
    const items = all.filter(it => !said.has(it.id) || known[k].has(it.id))
      .map(it => k && said.has(it.id) && known[k - 1].has(it.id) ? { ...it, o: (it.o ?? 1) * (it.k === 'text' ? 0.6 : 0.4) } : it)
    steps[k].scene = { ...last, items }
    steps[k].read = steps.length <= 40
  }
}
// An outline used by several scenes is sent once, and items name it by number.
const traced = ([, at, kids = []], paths) => { if (typeof at.d === 'number') at.d = paths[at.d]; for (const k of kids) if (typeof k !== 'string') traced(k, paths) }
/** A drawing that is like an earlier one says only what is different: `same` is the one it is like, `set` what some of its tags say, counted in the order they are written. */
function redrawn(shots, paths) {
  const full = []
  for (const s of shots) for (const it of (s.scene && s.scene.items) || []) {
    if (it.art) full.push(it.art)
    if (!it.set) continue
    const tags = [], copy = n => { if (typeof n === 'string') return n; const t = [n[0], n[1]]; tags.push(t); if (n[2]) t.push(n[2].map(copy)); return t }
    it.art = copy(full[it.same])
    for (const [k, says] of it.set) {
      const at = tags[k][1] = { ...tags[k][1] }
      for (const [name, v] of Object.entries(says)) if (v === null) delete at[name]; else at[name] = typeof v === 'number' ? paths[v] : v
    }
    delete it.set
  }
}
const EVERY = ['wide', 'narrow', 'middle', 'roomy']
function whole(p) {
  // A wide window's page is the same picture laid out again, so it comes without its name and its lines.
  const own = (p.roomy || []).map((scene, i) => scene ? { ...p.wide[i], scene } : null)
  if (p.roomy) p.roomy = own.filter(Boolean)
  const all = EVERY.flatMap(k => p[k] || [])
  redrawn(all.flatMap(v => v.steps || [v]), p.paths)
  // A step that only says something else about the same picture names the one it looks like.
  for (const v of all) for (const s of v.steps || []) if (s.scene && s.scene.like !== undefined) { const { like, ...own } = s.scene; s.scene = { ...v.steps[like].scene, notes: undefined, ...own }; s.same = true }
  if (p.paths) for (const v of all) for (const s of v.steps || [v]) for (const it of (s.scene && s.scene.items) || []) if (it.art) traced(it.art, p.paths); else if (typeof it.d === 'number') it.d = p.paths[it.d]
  for (const v of all) if (v.steps) { railed(v.steps); quieten(v.steps) }
  if (p.roomy) p.roomy = p.wide.map((v, i) => own[i] || v)
  return p
}
function load(p, how) {
  stop()
  zoom = null
  const { name, way } = views()[at] || {}
  picture = whole(p)
  narrow = layout()
  const same = views().findIndex(v => v.name === name && v.way === way)
  at = same >= 0 ? same : Math.max(0, views().findIndex(v => v.name === name))
  beat = opening(views()[at]); played = false
  draw(how)
  followed()
}

let settling = 0, room0 = 0
/** Which layout suits the width of the page: one for a phone, one for a pane beside a chat, the wide one, and for a page of several parts one with room for them side by side. */
function layout() {
  const w = page.clientWidth, room = roomOf(), wideOf = l => Math.max(0, ...(l || []).map(v => ((v.steps ? v.steps[0].scene : v.scene) || {}).w || 0))
  if (!w) return ''
  if (picture.roomy && room >= wideOf(picture.roomy) * 0.94) return 'roomy'
  return w >= 520 && room >= wideOf(picture.wide.slice(0, 1)) * 0.94 ? '' : w >= 520 ? 'middle' : 'narrow'
}
function resized() {
  const room = roomOf(), was = views()
  if (!room || !now || room === room0) return
  room0 = room
  narrow = layout()
  if (views() !== was) draw('move'); else fit()
  if (!motion && (hovered || pinned)) { clearTimeout(settling); hideTip(); settling = setTimeout(() => { if (!motion) hover(pointer || keyed_at ? hovered : null) }, 120) }
}
function rethemed() {
  readTheme()
  if (!now) return
  // Colours are worked out per theme, so a picture in motion is finished first.
  if (motion) { cancelAnimationFrame(motion.frame); motion = null }
  drawLegend(now.scene)
  show(now.scene, 'cut')
}

// ---- Following data that is still being written

/** Where a number lies on a scale of the picture before, given where it lies now, and back. A scale is [a, b, lo, hi]: places, then numbers. */
const carried = (p, to, from) => (to && from ? (from[2] + (from[3] - from[2]) * (p - from[0]) / (from[1] - from[0]) - to[2]) / (to[3] - to[2]) * (to[1] - to[0]) + to[0] : null)
const FIGURE = /-?\d[\d,]*(?:\.\d+)?/g
/** A number on its way to the next one, written the same way. */
function rolled(a, b, k) {
  const p = a.match(FIGURE), q = b.match(FIGURE)
  if (k >= 1 || a === b || !p || !q || p.length !== q.length || a.replace(FIGURE, '#') !== b.replace(FIGURE, '#')) return b
  let i = 0
  return b.replace(FIGURE, t => {
    const v = mix(+p[i++].replace(/,/g, ''), +t.replace(/,/g, ''), k), digits = (t.split('.')[1] || '').length
    return t.includes(',') ? v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }) : v.toFixed(digits)
  })
}
/** How high a line is at `x`. */
function heightAt(f, x) {
  for (const l of f) for (let i = l.length - 4; i >= 0; i -= 2) if (l[i] <= x && x <= l[i + 2]) return mix(l[i + 1], l[i + 3], l[i + 2] - l[i] ? (x - l[i]) / (l[i + 2] - l[i]) : 1)
  return null
}
const seriesOf = s => s.parts.filter(p => p.g === 'path' && p.who !== undefined && !plain.has(p.it.c) && p.it.c !== 'axis' && !p.it.ends)
/** A dot that beats at the tip of every line that is still growing. */
function drawHeads() {
  const list = feed && now && !stepsOf(views()[at]) ? seriesOf(now).filter(p => grew.get(p.who) > Date.now() - feed.quiet()) : []
  if (list.length > 12) list.length = 0
  const had = new Map([...heads.children].map(g => [g.dataset.who, g]))
  for (const p of list) {
    const l = p.f[p.f.length - 1], key = String(p.who)
    let g = had.get(key)
    if (!g) {
      g = svg('g'); g.dataset.who = key
      const ring = svg('circle', 'beat'), dot = svg('circle')
      ring.setAttribute('r', 4); dot.setAttribute('r', 3.5)
      g.append(ring, dot); heads.append(g)
    }
    had.delete(key)
    g.style.color = css(tone(p.it.c))
    g.lastChild.setAttribute('stroke', css(surface))
    g.setAttribute('transform', `translate(${n2(l[l.length - 2])} ${n2(l[l.length - 1])})`)
  }
  for (const g of had.values()) g.remove()
}
/** To the same picture with newer data: the scales move on, everything keeps its place among the numbers, and lines grow at their tips. */
function move_on(scene, time, steady) {
  const was = now && now.scene.scales, next = scene.scales
  if (motion) { cancelAnimationFrame(motion.frame); if (motion.land) motion.land(); else { motion = null; show(scene, 'cut'); return } }
  const paired_up = was && next && was.length === next.length && next.every((s, i) => !s.x === !was[i].x && !s.y === !was[i].y)
  if (!paired_up || calm.matches || document.visibilityState === 'hidden') { show(scene, paired_up || calm.matches || !now ? 'cut' : 'move'); return }
  const old = nodes, tall = shownHeight
  show(scene, 'cut')
  if (nodes.length + old.length > 4000) return
  drawnOn.replaceChildren(); underlay.replaceChildren(); layers.over.replaceChildren()
  const away = (x, y, b) => Math.hypot(Math.max(b[0] - x, x - b[2], 0), Math.max(b[1] - y, y - b[3], 0))
  const panel = (x, y, list) => list.reduce((best, s, i) => (away(x, y, s.box) < away(x, y, list[best].box) ? i : best), 0)
  const boxed = (v, a, b, i) => (v - a[i]) / (a[i + 2] - a[i] || 1) * (b[i + 2] - b[i]) + b[i]
  /** From places in one picture to places in the other. */
  const between = (k, from, to) => [x => carried(x, to[k].x, from[k].x) ?? boxed(x, from[k].box, to[k].box, 0), y => carried(y, to[k].y, from[k].y) ?? boxed(y, from[k].box, to[k].box, 1)]
  const back = next.map((s, k) => between(k, next, was)), on = next.map((s, k) => between(k, was, next))
  const middle = p => [(p.b[0] + p.b[2]) / 2, (p.b[1] + p.b[3]) / 2]
  const sideOf = (p, s) => { const [x, y] = middle(p); return y > s.box[3] ? 'x' : x < s.box[0] ? 'y' : '' }
  const key = (p, list) => {
    const k = panel(...middle(p), list)
    if (p.g === 'text') return p.who !== undefined ? `t ${p.who} ${p.it.s}` : `t ${p.it.s} ${sideOf(p, list[k])} ${k} ${p.it.t}`
    return p.who !== undefined ? `${p.g} ${p.who} ${p.it.part ?? ''}` : ''
  }
  const from = new Map(), moves = []
  for (const n of old) { const k = key(n.p, was); if (k && n.geo) from.has(k) ? from.get(k).push(n) : from.set(k, [n]) }
  const used = new Set(), growing = []
  const within = (v, lo, hi) => 1 - clamp(Math.max(lo - v, v - hi, 0) / 14, 0, 1)
  /** Lines of the scale: level ones move up and down, upright ones sideways, and each reaches as far as the panel does. */
  const ruled = (p, bx, by) => { const f = p.n.slice(); for (let i = 0; i + 3 < f.length; i += 4) { const level = Math.abs(f[i + 1] - f[i + 3]) < 0.01; for (const j of [i, i + 2]) { f[j] = level ? f[j] : bx(f[j]); f[j + 1] = level ? by(f[j + 1]) : f[j + 1] } } return f }
  const lines = p => p.c.length % 2 === 0 && p.c.every((c, i) => c === (i % 2 ? 'L' : 'M'))
  for (const n of nodes) {
    const p = n.p, o = n.o, k = panel(...middle(p), next), [bx, by] = back[k], id = key(p, next), m = id && (from.get(id) || []).find(q => !used.has(q))
    if (m) used.add(m)
    if (p.g === 'text') {
      const side = p.who === undefined ? sideOf(p, next[k]) : ''
      let a = [p.it.x, p.it.y], o0 = 0
      if (m) { a = [m.p.it.x, m.p.it.y]; o0 = m.o }
      else if (side === 'x') a = [bx(p.it.x), p.it.y]
      else if (side === 'y') a = [p.it.x, by(p.it.y - 4) + 4]
      const to = [p.it.x, p.it.y], b0 = next[k].box
      const seen = m ? () => 1 : side === 'x' ? x => within(x, b0[0] - 4, b0[2] + 4) : side === 'y' ? (x, y) => within(y - 4, b0[1] - 4, b0[3] + 4) : () => 1
      if (m && m.p.it.t === p.it.t && Math.abs(a[0] - to[0]) + Math.abs(a[1] - to[1]) < 0.05) continue
      moves.push(q => {
        const x = mix(a[0], to[0], q), y = mix(a[1], to[1], q)
        n.geo = [x + p.dx, y]
        n.e.setAttribute('x', n2(x)); n.e.setAttribute('y', n2(y))
        if (m) n.e.textContent = rolled(m.p.it.t, p.it.t, q)
        paint(n, n.rgb, mix(o0, o, q) * (q < 1 ? seen(x, y) : 1))
      })
    } else if (p.g === 'shape') {
      const b = p.v, dot = p.it.k === 'dot', side = m ? m.geo : dot ? [bx(b[0] + b[2] / 2) - b[2] / 2, by(b[1] + b[3] / 2) - b[3] / 2, ...b.slice(2)] : (() => { const x = [bx(b[0]), bx(b[0] + b[2])], y = [by(b[1]), by(b[1] + b[3])]; return [Math.min(...x), Math.min(...y), Math.abs(x[1] - x[0]), Math.abs(y[1] - y[0]), ...b.slice(4)] })()
      if (m && side.every((v, i) => Math.abs(v - b[i]) < 0.05) && m.o === o && m.rgb.every((v, i) => v === n.rgb[i])) continue
      const rgb = n.rgb
      moves.push(q => {
        const g = n.geo = b.map((v, i) => mix(side[i], v, q))
        n.e.setAttribute('d', outlineOf(p, g))
        paint(n, m && q < 1 ? blend(m.rgb, rgb, q) : rgb, mix(m ? m.o : 0, o, m ? q : clamp(q * 1.6 - 0.6, 0, 1)))
      })
    } else if (p.who === undefined || p.it.c === 'axis' || !next[k].x) {
      const a = lines(p.p) && p.it.c === 'grid' ? ruled(p.p, bx, by) : null
      // The same lines, only moved, needn't fade.
      const twin = a && old.find(q => !used.has(q) && q.p.g === 'path' && q.p.it.c === 'grid' && q.p.p.n.length === a.length && q.p.p.n.every((v, i) => Math.abs(v - a[i]) < 1.5))
      if (twin) used.add(twin)
      const same = !a && old.find(q => !used.has(q) && q.p.g === p.g && q.p.it.d === p.it.d && q.p.it.c === p.it.c)
      if (same) { used.add(same); continue }
      moves.push(q => {
        if (a) { n.geo = { c: p.p.c, n: p.p.n.map((v, i) => mix(a[i], v, q)) }; n.e.setAttribute('d', strokeOf(p, q === 1 ? p.it.d : n.geo)) }
        paint(n, n.rgb, o * (twin ? 1 : a ? q : clamp(q * 2.5 - 1.5, 0, 1)))
      })
    } else {
      // The part that was there starts out exactly as it was, and whatever is new lies where the old scale would have put it.
      const b = p.p.n, a = b.map((v, i) => (i % 2 ? by(v) : bx(v))), rgb = n.rgb
      if (p.p.c.some(c => c === 'A')) { continue }
      let end = null, tip = p.b[2]
      if (m) {
        const g = m.p.p, count = p.g === 'path' && g.c.length <= p.p.c.length && g.c.every((c, i) => c === p.p.c[i]) ? g.n.length : 0
        let shifted = 0
        for (let i = 0; i < count; i += 2) shifted = Math.max(shifted, Math.abs(g.n[i] - a[i]))
        if (count && shifted < 1.5) for (let i = 0; i < count; i++) a[i] = g.n[i]
        const last = on[k][0](m.p.b[2])
        if (tip > last + 0.3) end = last
      } else end = p.b[0]
      const still = m && end === null && a.every((v, i) => Math.abs(v - b[i]) < 0.05)
      if (still) continue
      let edge = null
      if (end !== null) {
        const mask = svg('clipPath'), room = svg('rect'), id = 'grow' + masked++
        mask.id = id; room.setAttribute('x', -50); room.setAttribute('y', -2000); room.setAttribute('height', 9000)
        mask.append(room); masks.append(mask)
        n.e.setAttribute('clip-path', `url(#${id})`)
        edge = room
        if (p.g === 'path') { grew.set(p.who, Date.now()); growing.push({ p, k, end, tip }) }
      }
      moves.push(q => {
        const g = n.geo = { c: p.p.c, n: b.map((v, i) => mix(a[i], v, q)) }
        n.e.setAttribute('d', strokeOf(p, q === 1 ? p.it.d : g))
        if (edge) { const h = mix(end, tip, q); edge.setAttribute('width', Math.max(0, n2(mix(bx(h), h, q) + 50 + (q === 1 ? 9 : 0)))) }
        paint(n, m && q < 1 ? blend(m.rgb, rgb, q) : rgb, m ? mix(m.o, o, q) : o)
      })
    }
  }
  // What the new scale has no place for goes along with it, and out.
  for (const n of old) {
    if (used.has(n) || !n.e || !(n.o > 0.02)) continue
    const p = n.p, k = panel(...middle(p), was), [fx, fy] = on[k], side = p.g === 'text' && p.who === undefined ? sideOf(p, was[k]) : ''
    n.e.removeAttribute('clip-path')
    ghosts.append(n.e)
    const o = n.o, grid = p.g === 'path' && p.it.c === 'grid' && lines(p.p) ? ruled(p.p, fx, fy) : null, b0 = next[k].box
    const tx = side === 'x' ? fx(p.it.x) : 0, ty = side === 'y' ? fy(p.it.y - 4) + 4 : 0
    moves.push(q => {
      let seen = 1
      if (side === 'x') { const x = mix(p.it.x, tx, q); n.e.setAttribute('x', n2(x)); seen = within(x, b0[0] - 4, b0[2] + 4) }
      if (side === 'y') { const y = mix(p.it.y, ty, q); n.e.setAttribute('y', n2(y)); seen = within(y - 4, b0[1] - 4, b0[3] + 4) }
      if (grid) n.e.setAttribute('d', strokeOf(p, { c: p.p.c, n: p.p.n.map((v, i) => mix(v, grid[i], q)) }))
      paint(n, n.rgb, o * (side || grid ? 1 - q : clamp(1 - q * 3, 0, 1)) * seen)
    })
  }
  layers.back.prepend(ghosts)
  drawHeads()
  const tips = growing.map(g => ({ ...g, e: [...heads.children].find(e => e.dataset.who === String(g.p.who)) })).filter(g => g.e)
  const run = motion = { gone: 1, h: Math.max(scene.h, tall), frame: 0, start: performance.now() }
  fit(run.h)
  top.stage.setAttribute('aria-busy', 'true')
  const place = q => {
    for (const m of moves) m(q)
    for (const g of tips) { const x = mix(g.end, g.tip, q), y = heightAt(g.p.f, x); if (y !== null) g.e.setAttribute('transform', `translate(${n2(mix(back[g.k][0](x), x, q))} ${n2(mix(back[g.k][1](y), y, q))})`) }
  }
  run.land = () => {
    place(1)
    for (const n of nodes) if (n.p.g !== 'shape') n.e.removeAttribute('clip-path')
    ghosts.replaceChildren(); masks.replaceChildren(); leaving = []
    motion = null
    fit(Math.max(now.h, floor))
    settled()
  }
  const step_on = t => {
    const k = clamp((t - run.start) / time, 0, 1)
    if (k === 1) { run.land(); return }
    place(steady ? k : ease(k))
    run.frame = requestAnimationFrame(step_on)
  }
  place(0)
  run.frame = requestAnimationFrame(step_on)
}

/** What a live picture knows about its source: when that last changed, how often it does, and whether it can still be reached. */
function followed() {
  clearTimeout(feed && feed.next)
  clearInterval(feed && feed.clock)
  const live = picture.live
  if (!live) { feed = null; top.live.hidden = true; grew.clear(); drawHeads(); return }
  feed = { gap: 0, paused: false, lost: '', last: 0, next: 0, asking: false, ...(feed && { gap: feed.gap, paused: feed.paused, last: feed.last }) }
  // A run that hasn't written for a good while longer than it usually takes is quiet.
  feed.quiet = () => Math.max(60000, feed.gap * 4)
  feed.clock = setInterval(() => { sayLive(); drawHeads() }, 1000)
  sayLive()
  await_next(200)
}
const ago = ms => { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? `${s} s` : s < 3600 ? `${Math.round(s / 60)} min` : s < 172800 ? `${Math.round(s / 3600)} h` : `${Math.round(s / 86400)} days` }
function sayLive() {
  const f = feed, age = Date.now() - picture.live.at, fresh = age < f.quiet()
  top.live.hidden = false
  const state = f.lost ? 'lost' : f.paused ? 'paused' : !canCall ? 'off' : fresh ? 'on' : 'quiet'
  if (top.live.dataset.state !== state) {
    top.live.dataset.state = state
    top.live.firstChild.replaceChildren(...(state === 'paused' ? [icon(PLAY)] : []))
  }
  const say = f.lost || (f.paused ? 'Paused. Go on' : state === 'on' ? `Live, updated ${ago(age)} ago` : state === 'off' ? `As of ${ago(age)} ago` : `Live, nothing new for ${ago(age)}`)
  if (top.live.lastChild.textContent !== say) top.live.lastChild.textContent = say
  top.live.title = f.paused ? 'Follow the data again' : canCall ? 'Hold the picture still' : ''
  top.live.disabled = !canCall
}
top.live.append(el('i'), el('span'))
top.live.hidden = !picture.live
top.live.addEventListener('click', () => { if (!feed) return; feed.paused = !feed.paused; feed.lost = ''; sayLive(); if (!feed.paused) await_next(0) })
new IntersectionObserver(list => { const was = onScreen; onScreen = list[list.length - 1].isIntersecting; if (onScreen && !was && feed) await_next(0) }).observe(document.body)
document.addEventListener('visibilitychange', () => { if (feed && document.visibilityState !== 'hidden') await_next(0) })
function await_next(ms) {
  clearTimeout(feed.next)
  feed.next = setTimeout(look_again, ms)
}
const typing = () => { const a = document.activeElement; return !!a && (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT') && draft !== null }
async function look_again() {
  const f = feed
  if (!f || f.paused || f.asking || !canCall) return
  // Nothing changes under someone who is dragging, writing or watching it play, or where nobody sees it.
  if (document.visibilityState === 'hidden' || !onScreen) return
  if (working || held || playing || motion || typing()) { await_next(300); return }
  const shown = picture, begun = performance.now()
  f.asking = true
  let p = null
  try {
    const r = await Promise.race([
      ask('tools/call', { name: 'redraw', arguments: { data: shown.data, spec: shown.spec, only: only.map(o => o.text).join(' and '), since: shown.live.since, format: FORMAT } }),
      new Promise((_, fail) => setTimeout(() => fail(new Error('')), 30000)),
    ])
    if (r.isError || !r.structuredContent) throw new Error('data')
    p = r.structuredContent
    f.lost = ''
  } catch (e) { f.lost = /not running/.test(e.message) ? 'Stopped. Write a message in this thread to go on' : e.message === 'data' ? 'The data can’t be read right now' : 'Not connected right now' }
  f.asking = false
  if (feed !== f || picture !== shown) return
  if (p && typeof p.page === 'string') { inherit(p.page); return }
  if (p && p.same) shown.live.at = p.at
  if (p && p.wide && p.wide.length && !f.paused) {
    if (working || held || playing || motion || typing()) { await_next(300); return }
    if (p.live) { const gap = p.live.at - shown.live.at; if (gap > 0 && shown.live.at) f.gap = f.gap ? f.gap * 0.6 + gap * 0.4 : gap }
    carry_on(p)
  }
  sayLive()
  const took = performance.now() - begun, age = Date.now() - picture.live.at
  await_next(Math.max(f.lost ? 8000 : age < 120000 ? 1000 : age < 1800000 ? 3000 : 10000, Math.min(took * 4, 10000)))
}
/** The same view, pin and place in it, with what is new. */
function carry_on(p) {
  const view = views()[at] || {}, step = beat, last = view.steps && step === view.steps.length - 1, since = performance.now() - (feed.last || -1e9)
  feed.last = performance.now()
  picture = whole(p)
  narrow = layout()
  if (!picture.live) { followed(); return }
  const list = views(), same = list.findIndex(v => v.name === view.name && v.way === view.way)
  at = same >= 0 ? same : Math.min(at, list.length - 1)
  const steps = stepsOf(list[at])
  if (steps) beat = last ? steps.length - 1 : Math.min(step, steps.length - 1)
  shownBeat = beat
  // Data that keeps coming moves without a stop; someone reading a value under the pointer isn't kept waiting for it.
  const reading = pointer || keyed_at !== null || hovered
  draw(reading || steps ? 'cut' : 'flow', { time: clamp(since * 0.95, 450, 1500), flat: since < 2500 })
  drawTabs()
  drawMore()
}

// ---- The host: JSON-RPC over postMessage (MCP Apps)

/** The number of the format of drawings that this page reads, as in server.blood. */
const FORMAT = 1
const waiting = new Map()
let calls = 0, greeted = false, working = false
const post = m => window.parent.postMessage({ jsonrpc: '2.0', ...m }, '*')
/**
 * A server of another version sent its own page: it takes this one's place and speaks to the host through it, which answers its greeting.
 * What a later page can count on: `ui/initialize` is answered with `etch: { only }`, the filters the picture was narrowed by.
 */
let heir = null, welcome = {}
function inherit(html) {
  const frame = el('iframe'), before = [...document.body.children]
  frame.style.cssText = 'display:block;width:100%;height:0;border:0;color-scheme:' + getComputedStyle(root).colorScheme
  frame.srcdoc = html
  heir = { frame, up: false }
  if (feed) { clearInterval(feed.clock); clearTimeout(feed.next); feed = null }
  stop()
  document.body.append(frame)
  heir.greeted = () => { heir.up = true; for (const e of before) e.remove() }
  // Where a page may not hold another one, this one stays.
  setTimeout(() => { if (heir && !heir.up) { frame.remove(); heir = null; top.live.hidden = true; reply = 'This picture was drawn by another version of Etch. Ask for it again.'; draft = picture.spec; drawMore() } }, 4000)
}
function passOn(e, m) {
  if (e.source === window.parent) {
    // What the host answers to the page that took over goes to it under its own number.
    if (m.method === undefined) { if (typeof m.id === 'string' && m.id.startsWith('heir ')) heir.frame.contentWindow.postMessage({ ...m, id: JSON.parse(m.id.slice(5)) }, '*'); return }
    // The call that this page belongs to is known.
    if (/^ui\/notifications\/tool-/.test(m.method)) return
    if (m.method === 'ui/notifications/host-context-changed') welcome.hostContext = { ...welcome.hostContext, ...m.params }
    heir.frame.contentWindow.postMessage(m, '*')
    return
  }
  if (e.source !== heir.frame.contentWindow) return
  if (m.method === 'ui/initialize') { heir.frame.contentWindow.postMessage({ jsonrpc: '2.0', id: m.id, result: { ...welcome, etch: { only } } }, '*'); heir.greeted(); return }
  if (m.method === 'ui/notifications/initialized') return
  if (m.method === 'ui/notifications/size-changed' && m.params) heir.frame.style.height = m.params.height + 'px'
  window.parent.postMessage(m.method !== undefined && m.id !== undefined ? { ...m, id: 'heir ' + JSON.stringify(m.id) } : m, '*')
}
const ask = (method, params) => new Promise((done, fail) => { const id = ++calls; waiting.set(id, { done, fail }); post({ id, method, params }) })

let sent = ''
function report() {
  if (!framed || !greeted || heir) return
  const width = Math.ceil(root.clientWidth), height = Math.ceil(document.body.getBoundingClientRect().height) || (width && !views().length ? 1 : 0), k = width + ' ' + height
  if (!height || k === sent) return
  sent = k
  post({ method: 'ui/notifications/size-changed', params: { width, height } })
}
function context(c) {
  if (!c) return
  if (c.theme) hostTheme = c.theme
  if (c.styles && c.styles.variables) hostVars = { ...hostVars, ...c.styles.variables }
  if (c.theme || c.styles) rethemed()
}
/** T3 Code reads the page once per call from one address, so two calls at once can leave this page holding the other one's picture. */
function belongs(args) {
  const own = picture.call || picture, d = String(args.data ?? ''), mine = own.data || ''
  return (own.spec || '') === String(args.spec ?? '') && (mine === d || (mine[0] === '#' && +mine.split('-')[1] === new TextEncoder().encode(d).length))
}
async function redraw(data, spec, swap) {
  if (swap) only = []
  if (working) return false
  working = true
  reply = ''
  if (swap) { top.stage.hidden = true; top.player.hidden = top.title.hidden = top.sub.hidden = top.legend.hidden = top.only.hidden = top.ramp.hidden = top.more.hidden = top.tabs.hidden = top.ways.hidden = true }
  else { top.stage.classList.add('busy'); const b = top.more.querySelector('.go'); if (b) b.disabled = true }
  let p, trouble = ''
  try {
    const r = await ask('tools/call', { name: 'redraw', arguments: { data, spec, only: only.map(o => o.text).join(' and '), format: FORMAT } })
    p = r.structuredContent
    if (p && typeof p.page === 'string') { working = false; inherit(p.page); return true }
    if (r.isError || !p) trouble = (r.content || []).map(c => c.text).filter(Boolean).join('\n') || 'Nothing came back.'
  } catch (e) { trouble = e.message || 'Nothing came back.' }
  working = false
  top.stage.classList.remove('busy')
  if (p && p.check && !/^OK\b/.test(p.check)) reply = p.check
  if (trouble) reply = trouble
  if (p && p.wide && p.wide.length) { draft = reply ? spec : null; load(p, swap ? 'cut' : 'move') }
  // A guess that drew nothing was for the agent, whose next call has the picture.
  else if (swap && p && !trouble) { load(p, 'cut'); report() }
  else if (swap) { draw('cut'); for (const k of ['tabs', 'title', 'ways', 'sub', 'notes', 'legend', 'only', 'ramp', 'stage', 'player', 'more']) top[k].hidden = true; setText(top.lost, 'This picture couldn’t be loaded. Ask for it again.') }
  else { draft = spec; drawMore() }
  return !!(p && p.wide && p.wide.length)
}
window.addEventListener('message', e => {
  const m = e.data
  if (heir && m && m.jsonrpc === '2.0') { passOn(e, m); return }
  if (e.source !== window.parent || !framed || !m || m.jsonrpc !== '2.0') return
  if (m.method === undefined) {
    const w = waiting.get(m.id)
    if (!w) return
    waiting.delete(m.id)
    if (m.error) w.fail(new Error(m.error.message)); else w.done(m.result || {})
    return
  }
  if (m.id !== undefined) {
    if (m.method === 'ping' || m.method === 'ui/resource-teardown') post({ id: m.id, result: {} })
    else post({ id: m.id, error: { code: -32601, message: 'Method not found' } })
    return
  }
  if (m.method === 'ui/notifications/host-context-changed') context(m.params)
  if (m.method === 'ui/notifications/tool-input' && m.params && m.params.arguments && !belongs(m.params.arguments)) {
    const a = m.params.arguments
    if (canCall) redraw(String(a.data ?? ''), String(a.spec ?? ''), true)
  }
})

// ---- Start

readTheme()
const headline = el('div', 'headline')
headline.append(top.title, top.ways)
const keys = el('div', 'keys')
keys.append(top.ramp, top.legend)
for (const e of [top.tabs, headline, top.sub, top.live, top.notes, keys, top.only, top.pane, top.player, top.more, top.lost, top.said, top.tip]) page.append(e)
top.lost.hidden = true
try { const p = JSON.parse(document.getElementById('picture').textContent); if (p && p.wide) { picture = whole(p); if (p.still) root.classList.add('still') } } catch { /* No picture yet: the host's tool-input brings one. */ }
narrow = layout()
room0 = roomOf()
beat = opening(views()[at])
draw('cut')
if (picture.live) followed()
new ResizeObserver(resized).observe(page)
new ResizeObserver(report).observe(document.body)
darkPage.addEventListener('change', rethemed)
if (framed) {
  ask('ui/initialize', { protocolVersion: '2026-01-26', appInfo: { name: 'etch', version: '1' }, appCapabilities: { availableDisplayModes: ['inline', 'fullscreen'] } }).then(r => {
    canCall = !!(r.hostCapabilities && r.hostCapabilities.serverTools)
    welcome = r
    if (r.etch && Array.isArray(r.etch.only)) only = r.etch.only
    context(r.hostContext)
    greeted = true
    post({ method: 'ui/notifications/initialized', params: {} })
    report()
    if (open || canCall) drawMore()
    drawOnly()
    if (picture.live) followed()
  }, () => {})
  // A plain HTML frame never answers, but may still listen for the height.
  setTimeout(() => { greeted = true; report() }, 300)
}
})()
