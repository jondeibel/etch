// Random tables with everything that makes a sentence go wrong: gaps, falls, ties, zeros, negatives, jumps, lines that start late, one group or several.
export function maker(seed0) {
  let seed = seed0; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = l => l[int(0, l.length - 1)]
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(6.283185 * rnd())
  const DAY = 864e5, NAMES = ['Fern', 'Moss', 'Reed', 'Hazel', 'Birch', 'Alder', 'Rowan']
  const course = (n, kind) => { const x = []; let v = kind === 'wild' ? 100 : int(20, 90); const at = int(3, Math.max(3, n - 4)), at2 = Math.min(n - 1, at + int(3, 9)), far = (rnd() < 0.5 ? -1 : 1) * int(15, 60)
    for (let i = 0; i < n; i++) x.push(kind === 'walk' ? (v += gauss() * 4) : kind === 'wild' ? (v = Math.max(2, v * (1 + gauss() * 0.09))) : kind === 'jump' ? v + (i >= at ? far : 0) + gauss() * 2 : kind === 'dip' ? v + (i >= at && i < at2 ? far : 0) + gauss() * 2 : kind === 'climb' ? v + i * far / n + gauss() * 3 : kind === 'season' ? v + 20 * Math.sin(i / 12 * 6.283185) + gauss() * 2 : kind === 'zeros' ? (rnd() < 0.5 ? 0 : int(0, 9)) : kind === 'ties' ? int(1, 4) * 10 : kind === 'flat' ? v : v + gauss() * 10)
    return x }
  const KINDS = ['walk', 'wild', 'jump', 'dip', 'climb', 'season', 'zeros', 'ties', 'flat', 'noise']
  /** A table with a date, a name and a measure, with its yardstick when asked for. */
  function runs({ groups = int(1, 5), step = pick(['month', 'month', 'day', 'week']), n = int(4, 60), base = rnd() < 0.3, measure = pick(['visits', 'price', 'temp', 'orders', 'level', 'minutes', 'profit']), places = int(0, 2), gaps = rnd() < 0.4, late = rnd() < 0.3, kind } = {}) {
    const y0 = int(2012, 2024), when = i => step === 'month' ? Date.UTC(y0, i, 1) : Date.UTC(y0, 2, 3) + i * DAY * (step === 'week' ? 7 : 1), rows = [], under = rnd() < 0.25 ? int(30, 90) : 0, yard = pick(['budget', 'plan', 'last_year', 'target'])
    for (let g = 0; g < groups; g++) { const xs = course(n, kind || pick(KINDS)), from = late && g ? int(0, n >> 1) : 0, out = new Set(); if (gaps) for (let k = 0; k < int(1, 3); k++) { const a = int(0, n - 1); for (let q = a; q < a + int(1, 4); q++) out.add(q) }
      xs.forEach((x, i) => { if (i < from || out.has(i)) return; rows.push({ t: when(i), who: NAMES[g], v: +(x - under).toFixed(places), b: base ? +(x - under + gauss() * 6 + 3).toFixed(places) : undefined }) }) }
    rows.sort((a, b) => a.t - b.t || (a.who < b.who ? -1 : 1))
    const iso = t => step === 'month' ? new Date(t).toISOString().slice(0, 7) : new Date(t).toISOString().slice(0, 10)
    return { rows, groups, step, measure, yard: base ? yard : '', text: `date,who,${measure}${base ? ',' + yard : ''}\n` + rows.map(r => [iso(r.t), r.who, r.v, ...base ? [r.b] : []].join(',')).join('\n') + '\n' } }
  /** One row for each name, or several. */
  function names({ n = int(2, 14), each = pick([1, 1, 3, 8]), measure = pick(['visits', 'price', 'profit', 'orders', 'share_pct', 'minutes']), places = int(0, 2), kind = pick(['noise', 'ties', 'zeros', 'signed']) } = {}) {
    const rows = [], W = ['Oak', 'Elm', 'Ash', 'Yew', 'Fir', 'Bay', 'Lime', 'Pear', 'Plum', 'Teak', 'Beech', 'Larch', 'Cedar', 'Maple']
    for (let g = 0; g < n; g++) for (let k = 0; k < each; k++) rows.push({ who: W[g], kind: pick(['tall', 'low', 'wide']), v: +(kind === 'ties' ? int(1, 4) * 10 : kind === 'zeros' ? (rnd() < 0.4 ? 0 : int(0, 9)) : kind === 'signed' ? gauss() * 40 : 5 + rnd() * 90).toFixed(places), w: +(10 + rnd() * 50).toFixed(1) })
    return { rows, each, measure, text: `who,kind,${measure},width\n` + rows.map(r => [r.who, r.kind, r.v, r.w].join(',')).join('\n') + '\n' } }
  return { rnd, int, pick, gauss, runs, names, KINDS }
}
