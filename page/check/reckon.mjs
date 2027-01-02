// A small calculator for the figures of the language, written from the guide's rules and from nothing in Etch. It takes any tables and the text of a formula and gives the value.
// Where the rules leave a text open it throws Unclear, and a check then asks that Etch refuses it or says how it was read.
//   const db = tables({ orders: [{town:'Hill',n:3}], plans: [{town:'Hill',target:9}] });  figure('sum(n)/sum(plans.target)', db, 'orders')
export class Unclear extends Error {}
/** What has no one answer by the rules, so Etch has to refuse it and say why. */
export class Refuse extends Error {}
const low = s => String(s).toLowerCase(), empty = v => v === null || v === undefined || v === '', isNum = v => typeof v === 'number', isDate = v => v instanceof Date

/** Tables as lists of rows. A column of one that is named like the first column of another, and holds the same names, links the two, both ways. */
export function tables(sets) {
  const db = { sets: {}, links: [] }
  for (const [name, rows] of Object.entries(sets)) db.sets[name] = { name, rows, cols: [...new Set(rows.flatMap(r => Object.keys(r)))] }
  const all = Object.values(db.sets)
  for (const a of all) for (const b of all) if (a !== b) { const key = b.cols[0]; if (a.cols.includes(key)) for (const l of [{ from: a.name, to: b.name, key }, { from: b.name, to: a.name, key }]) if (!db.links.some(q => q.from === l.from && q.to === l.to)) db.links.push(l) }
  return db }
const repeats = (rows, key) => { const l = rows.map(r => r[key]).filter(v => !empty(v)).map(low); return new Set(l).size < l.length }
/** How a table leads to another: by a key that stands once there (`one`), or, where it stands several times there and once here, to all rows of the name (`many`). */
function way(db, set, to) { const l = db.links.find(q => q.from === set && q.to === to), k = l.key; return { key: k, how: !repeats(db.sets[to].rows, k) ? 'one' : !repeats(db.sets[set].rows, k) ? 'many' : 'none' } }

// ---- the text as a tree
const AGG = ['count', 'sum', 'avg', 'median', 'min', 'max', 'unique', 'first', 'last', 'sd', 'p10', 'p25', 'p75', 'p90'], ROW = ['abs', 'round', 'floor', 'ceil', 'sqrt', 'if', 'year', 'month', 'quarter', 'exp', 'ln', 'sign', 'once'], ALONG = ['share', 'rank', 'cum']
export function parse(text, db, set) {
  let i = 0; const ws = () => { while (/\s/.test(text[i] ?? '')) i++ }, at = s => { ws(); return text.startsWith(s, i) }, eat = s => at(s) && (i += s.length, true)
  const fail = why => { throw new Unclear(`${why} at ${i} of ${text}`) }, need = s => { if (!eat(s)) fail(`needs ${s}`) }
  const wordAt = w => { ws(); return low(text.slice(i, i + w.length)) === w && !/[\w]/.test(text[i + w.length] ?? '') }, eatWord = w => wordAt(w) && (i += w.length, true)
  const or = () => { let a = and(); while (eatWord('or')) a = { op: 'or', a, b: and() }; return a }
  const and = () => { let a = not(); while (eatWord('and')) a = { op: 'and', a, b: not() }; return a }
  const not = () => eatWord('not') ? { op: 'not', a: not() } : cmp()
  let lists = 0
  function cmp() { const a = add(); ws(); const m = /^(!=|>=|<=|=|<|>|!?~)/.exec(text.slice(i)); if (!m) return a; i += m[0].length
    const op = m[0], got = [side(a)]
    if (eat('..')) return { op: 'and', a: { op: '>=', a, b: got[0] }, b: { op: '<=', a, b: side(a), upto: true } }
    // `town=Hill,Vale` goes on for as long as names follow; inside a call a number after the comma is what the call takes next.
    if (lists && op !== '<' && op !== '>') while (at(',')) { const was = i; i++; ws(); const named = text[i] === '"' || text[i] === "'" || longest(a); if (named) { got.push(side(a)); continue } if (lists > 1 || !/[-\d.]/.test(text[i] ?? '')) { i = was; break } got.push(side(a)) }
    return got.length === 1 ? { op, a, b: got[0] } : { op: op === '!=' ? 'none' : 'any', a, list: got } }
  const colOf = a => a.name ? find(db, set, a.name) : null
  /** The longest value of the column that stands here, so that names of several words need no quotes. */
  function longest(a) { const c = colOf(a); if (!c) return null; ws(); let best = null; for (const r of db.sets[c.set].rows) { const v = r[c.col]; if (typeof v === 'string' && v && low(text.slice(i, i + v.length)) === low(v) && !/[\w]/.test(text[i + v.length] ?? '') && (!best || v.length > best.length)) best = v } return best }
  function side(a) { ws(); if (at('(')) { const was = i; i++; const l = []; do l.push(side(a)); while (eat(',')); if (eat(')')) return l.length > 1 ? { any: l } : l[0]; i = was }
    if (text[i] === '"' || text[i] === "'") return prim(); const v = longest(a); if (v) { i += v.length; return { str: v } }
    const m = /^\d{4}-\d\d(-\d\d)?/.exec(text.slice(i)); if (m) { i += m[0].length; return { when: m[0] } }
    return add() }
  function add() { let a = mul(); for (;;) { ws(); const c = text[i]; if (c !== '+' && c !== '-') return a; i++; a = { op: c, a, b: mul() } } }
  function mul() { let a = un(); for (;;) { ws(); const c = text[i]; if (c !== '*' && c !== '/') return a; i++; a = { op: c, a, b: un() } } }
  function un() { ws(); if (text[i] === '-') { i++; return { op: '-', a: { num: 0 }, b: un() } } const a = prim(); if (eat('^')) return { op: '^', a, b: un() }; return a }
  function call(name) { const args = []; let test = null
    if (!at(')')) for (;;) { if (wordAt('where') && !/^\s*where\s*([-+*\/<>=),]|!=)/i.test(text.slice(i)) && eatWord('where')) { lists += 2; const t = or(); lists -= 2; if (args.length === 0 || AGG.includes(name) || ALONG.includes(name)) test = t; else args[args.length - 1] = { of: args.at(-1), test: t } } else args.push(name === 'if' && args.length === 0 ? or() : or())
        if (at(',')) { i++; continue } if (at(')')) break; if (!wordAt('where')) fail('something else') }
    need(')'); return { f: name, args, test } }
  function prim() { ws(); const c = text[i]
    if (c === '(') { i++; const a = or(); let t = null; if (eatWord('where')) { lists += 2; t = or(); lists -= 2 } need(')'); return t ? { of: a, test: t } : { group: a } }
    if (c === '"' || c === "'") { let s = ''; i++; while (text[i] !== c) { if (i >= text.length) fail('open quote'); if (text[i] === '\\') i++; s += text[i++] } i++; return { str: s } }
    let m = /^(\d+(\.\d+)?|\.\d+)(%)?(?!\w)/.exec(text.slice(i)); if (m) { i += m[0].length; return { num: +m[1] / (m[3] ? 100 : 1) } }
    const names = []; do { if (text[i] === '`') { const e = text.indexOf('`', i + 1); if (e < 0) fail('open tick'); names.push(text.slice(i + 1, e)); i = e + 1 } else { m = /^[A-Za-z_\u00c0-\uffff][\w\u00c0-\uffff]*/.exec(text.slice(i)); if (!m) fail('a name'); names.push(m[0]); i += m[0].length } } while (text[i] === '.' && /[A-Za-z_`]/.test(text[i + 1] ?? '') && ++i)
    if (names.length === 1 && at('(')) { const f = low(names[0]); if (![...AGG, ...ROW, ...ALONG, 'change'].includes(f)) fail(`no function ${f}`); i++; return call(f) }
    if (names.length === 1 && low(names[0]) === 'null' && !find(db, set, names[0])) return { nothing: true }
    return { name: names.join('.'), path: names } }
  let a = or(); if (eatWord('where')) { lists = 1; a = { of: a, test: or() } } ws(); if (i < text.length) fail('more than one formula'); return a }

/** Where a name is found: in the table itself, after a table's name in that one, or in one that the table leads to. */
export function find(db, set, name) {
  const parts = name.split('.'), here = db.sets[set], hit = (s, n) => s.cols.find(c => c === n) ?? s.cols.find(c => low(c) === low(n))
  const own = hit(here, name); if (own !== undefined) return { set, col: own, own: true }
  if (parts.length > 1) { const s = Object.values(db.sets).find(q => low(q.name) === low(parts[0])), c = s && hit(s, parts.slice(1).join('.')); if (c === undefined || !s) return null; if (s === here) return { set, col: c, own: true }
    return db.links.some(l => l.from === set && l.to === s.name) ? { set: s.name, col: c, named: true } : null }
  const far = db.links.filter(l => l.from === set).map(l => ({ set: l.to, col: hit(db.sets[l.to], name) })).filter(q => q.col !== undefined); if (far.length > 1) throw new Unclear(`${name} is in several tables`); return far[0] ?? null }

// ---- the value of a tree
/** `env.none`: what a sum over no rows is, 0 or nothing; the guide leaves both open. */
export function value(t, env) {
  if ('num' in t) return t.num
  if ('str' in t) return t.str
  if (t.nothing) return null
  if (t.group) return value(t.group, env)
  if (t.of?.f === 'change') return changed(t.of, env, t.test)
  if (t.of) return value(t.of, hasTotal(t.of) ? ownRows(t.test, env) : kept(t.test, env))
  if (t.f) return called(t, env)
  if (t.name !== undefined) { if (env.row) return cell(t, env.row, env)
    // Beside totals a column is what all rows of the name have in common.
    const l = env.rows.map(r => cell(t, r, env)).filter(v => !empty(v)); if (new Set(l.map(key)).size > 1) throw new Refuse(`${t.name} has several values here`); return l[0] ?? null }
  if (t.op) { if (['and', 'or', 'not', '=', '!=', '<', '>', '<=', '>=', '~', '!~', 'any', 'none'].includes(t.op)) return passes(t, env)
    if (t.op === '/' && env.about && crooked(t, env)) throw new Refuse('a share of rows that the whole leaves out')
    const a = number(value(t.a, env)), b = number(value(t.b, env)); if (a === null || b === null) return null
    const x = t.op === '+' ? a + b : t.op === '-' ? a - b : t.op === '*' ? a * b : t.op === '/' ? a / b : a ** b; return Number.isFinite(x) ? x : null }
  throw new Unclear('a list where one value is needed') }
const key = v => isDate(v) ? +v : v ?? null
const core = t => t.group ? core(t.group) : t.op === '*' && 'num' in t.a ? core(t.b) : t.op === '*' && 'num' in t.b ? core(t.a) : t
/** `count(where kind=Tea)/count()` where the picture has no Tea: what is counted above isn't among what is counted below, so it is a share of nothing. */
function crooked(t, env) {
  let a = core(t.a), b = core(t.b), test = a.test; if (!test || b.test) return false; if (a.of) a = core(a.of); if (!['count', 'sum', 'unique'].includes(a.f) || a.f !== b.f || JSON.stringify(a.args) !== JSON.stringify(b.args)) return false
  if (env.outer) test = { op: 'and', a: env.outer, b: test }; return shared(env.where, test, env).lost.length > 0 }
const number = v => { if (empty(v)) return null; if (v === true) return 1; if (v === false) return 0; if (isNum(v)) return v; if (isDate(v)) return +v; throw new Unclear(`${v} is no number`) }
const kept = (test, env) => ({ ...env, rows: env.rows.filter(r => passes(test, { ...env, row: r })) })
// Which rows a figure goes over. The picture's `where` holds for all its figures, and what `top` shows of the picture is no matter to them. A figure's own test holds beside it. Only where no row of the table passes both does it stand in for the parts of the picture's `where` that ask something of the same column; that is settled once for the whole picture, not name by name. Of a date the year, the time of year, the weekday and the hour are matters of their own. `all` is every row of the table and `shown` every row behind what is drawn, whatever name the figure stands at.
/** The parts of a test that `and` joins. */
export const parts = t => !t ? [] : t.group ? parts(t.group) : t.op === 'and' ? [...parts(t.a), ...parts(t.b)] : [t]
const word = (t, w, env) => t.name !== undefined && low(t.name) === w && !find(env.db, env.set, t.name)
function matters(t, env, part = '', out = []) { if (!t || typeof t !== 'object' || t.beside) return out; if (t.name !== undefined) { const c = find(env.db, env.set, t.name); if (c) out.push([`${c.set}/${c.col}`, part]) }
  const own = { year: 'year', month: 'season', quarter: 'season' }[t.f] ?? part; for (const k of ['a', 'b', 'of', 'group']) matters(t[k], env, own, out); t.args?.forEach(a => matters(a, env, own, out)); t.list?.forEach(a => matters(a, env, own, out)); t.any?.forEach(a => matters(a, env, own, out)); return out }
const clash = (a, b, env) => { const p = matters(a, env), q = matters(b, env); return p.some(x => q.some(y => x[0] === y[0] && (!x[1] || !y[1] || x[1] === y[1]))) }
/** The parts of the picture's `where` that a figure with this test keeps and those that its test replaces. */
export function shared(where, test, env) {
  const l = parts(where), own = parts(test); if (own.some(t => word(t, 'all', env))) return { kept: [], lost: l }
  const lost = l.filter(t => clash(t, test, env)), kept = l.filter(t => !lost.includes(t)); if (!lost.length) return { kept, lost }
  const mine = own.filter(t => !word(t, 'shown', env) && !t.beside), some = tests => env.db.sets[env.set].rows.some(r => [...tests, ...mine].every(t => passes(t, { ...env, row: r })))
  return some(l) || !some(kept) ? { kept: l, lost: [] } : { kept, lost } }
/** No row passes all of these tests. Whether each of them holds somewhere, those on the same column taken together: then the figure is a true 0, and otherwise a slip. */
export function apart(tests, env) {
  const groups = []; for (const t of tests) { let g = { of: matters(t, env).map(m => m[0]), l: [t] }; for (const q of groups.filter(q => q.of.every(c => g.of.includes(c)) && g.of.every(c => q.of.includes(c)))) { groups.splice(groups.indexOf(q), 1); g = { of: g.of, l: [...q.l, ...g.l] } } groups.push(g) }
  return groups.length > 1 && groups.every(g => env.db.sets[env.set].rows.some(r => g.l.every(t => passes(t, { ...env, row: r })))) }
/** `env.where` is the picture's test, `env.belongs` tells the rows of the name the figure stands at, `env.drawn` those of any name in the picture, and `env.shown` those behind what is drawn. */
function ownRows(test, env) {
  if (!env.about) return kept(test, env); if (env.outer) test = { op: 'and', a: env.outer, b: test }
  const own = parts(test), all = own.some(t => word(t, 'all', env)), shown = own.some(t => word(t, 'shown', env)), tests = [...shared(env.where, test, env).kept, ...own.filter(t => !word(t, 'all', env) && !word(t, 'shown', env))]
  let rows = env.db.sets[env.set].rows.filter(r => tests.every(t => passes(t, { ...env, row: r }))); const some = rows.length; if (shown && env.shown) rows = rows.filter(env.shown)
  const zero = !rows.length && (shown && some > 0 || apart([...parts(env.where).filter(t => !clash(t, test, env)), ...own.filter(t => !word(t, 'all', env) && !word(t, 'shown', env))], env))
  if (!all && !shown) rows = rows.filter(env.drawn ?? (() => true)); if (!rows.length && !zero) throw new Refuse('no row passes the test of the figure')
  if (!all && !shown && env.belongs) rows = rows.filter(env.belongs); return { ...env, rows, outer: test, zero } }
function farRow(to, row, env) { const l = way(env.db, env.set, to); if (l.how !== 'one') throw new Refuse(`a name stands several times in ${to}`); return env.db.sets[to].rows.find(r => !empty(row[l.key]) && low(r[l.key]) === low(row[l.key])) ?? null }
function cell(t, row, env) { const c = find(env.db, env.set, t.name); if (!c) throw new Unclear(`no column ${t.name}`); if (c.own) return row[c.col] ?? null; return farRow(c.set, row, env)?.[c.col] ?? null }

/** `not n>15` is `n<=15`, so an empty cell passes neither, and `not kind=Tea` is `kind!=Tea`, which it passes. */
function opposite(t) { if (t.group) return opposite(t.group); if (t.op === 'not') return t.a; if (t.op === 'and' || t.op === 'or') return { op: t.op === 'and' ? 'or' : 'and', a: opposite(t.a), b: opposite(t.b) }
  const o = { '=': '!=', '!=': '=', '<': '>=', '>=': '<', '>': '<=', '<=': '>', '~': '!~', '!~': '~', any: 'none', none: 'any' }[t.op]; return o ? { ...t, op: o } : { op: 'no', a: t } }
function passes(t, env) {
  if (t.group) return passes(t.group, env)
  if (t.op === 'and') return passes(t.a, env) && passes(t.b, env); if (t.op === 'or') return passes(t.a, env) || passes(t.b, env); if (t.op === 'not') return passes(opposite(t.a), env); if (t.op === 'no') { const v = value(t.a, env); return !(v === true || isNum(v) && v !== 0 || typeof v === 'string' && v !== '') }
  if (t.op === 'any') return t.list.some(b => passes({ op: '=', a: t.a, b }, env)); if (t.op === 'none') return !t.list.some(b => passes({ op: '=', a: t.a, b }, env))
  if (t.b?.any) { if (t.op !== '=' && t.op !== '!=') throw new Unclear('a list beside < or >'); const hit = t.b.any.some(b => passes({ op: '=', a: t.a, b }, env)); return t.op === '=' ? hit : !hit }
  if (!t.op) { const v = value(t, env); return v === true || isNum(v) && v !== 0 || typeof v === 'string' && v !== '' }
  const a = value(t.a, env); if (t.b.nothing || t.b.str === '') { const none = empty(a); return t.op === '=' ? none : t.op === '!=' ? !none : false }
  if (t.b.when) { if (!isDate(a)) { if (empty(a)) return t.op === '!='; throw new Unclear('a date beside something else') } const [y, m, d] = t.b.when.split('-').map(Number), from = Date.UTC(y, m - 1, d || 1), till = d ? from + 864e5 : Date.UTC(y, m, 1); return { '=': a >= from && a < till, '!=': !(a >= from && a < till), '<': a < from, '>': a >= till, '>=': a >= from, '<=': a < till }[t.op] }
  let b = value(t.b, env); if (t.op === '~' || t.op === '!~') return String(b).split('|').some(q => low(a ?? '').includes(low(q))) === (t.op === '~')
  // Nothing is neither more nor less than anything, and not the same as anything.
  if (empty(a) || empty(b)) { if (!env.row && t.op !== '=' && t.op !== '!=') throw new Nothing(); return t.op === '!=' }
  if (isNum(a) !== isNum(b)) { if (typeof b === 'string' && isNum(a) && b.trim() !== '' && isFinite(b)) b = +b; else if (typeof a === 'string' && isNum(b)) b = String(b); else throw new Unclear('a number beside a name') }
  if (typeof a === 'string') { if (t.op === '=' || t.op === '!=') return (low(a) === low(b)) === (t.op === '='); throw new Unclear('names in order') }
  // 14.875 and 14.875000000000002 are the same number.
  if (isNum(a) && a !== b && Math.abs(a - b) <= Math.abs(a) * 1e-12) b = a
  return { '=': a === b, '!=': a !== b, '<': a < b, '>': a > b, '<=': a <= b, '>=': a >= b }[t.op] }
class Nothing extends Error {}
/** The test of an `if`: yes, no, or null where a number it compares is missing and the rest doesn't settle it. */
function known(t, env) {
  if (t.group) return known(t.group, env); if (t.op === 'not') { const a = known(t.a, env); return a === null ? null : !a }
  if (t.op === 'and' || t.op === 'or') { const l = [known(t.a, env), known(t.b, env)], ends = t.op === 'or'; return l.includes(ends) ? ends : l.includes(null) ? null : !ends }
  if (['<', '>', '<=', '>='].includes(t.op) && !t.b.any) { if (empty(value(t.a, env)) || !t.b.when && empty(value(t.b, env))) return null }
  return passes(t, env) }

/** The columns whose values a formula takes, without those it only tests. */
function takes(t, out = []) { if (t.name !== undefined) out.push(t); else if (t.f) (t.f === 'if' ? t.args.slice(1) : t.args).forEach(a => takes(a, out)); else if (t.of) takes(t.of, out); else if (t.group) takes(t.group, out); else if (t.op) { takes(t.a, out); if (t.b) takes(t.b, out) } return out }
const hasTotal = t => !!t && typeof t === 'object' && (AGG.includes(t.f) && !(t.args.length > 1 && (t.f === 'min' || t.f === 'max')) || [t.a, t.b, t.of, t.group, ...(t.args ?? [])].some(hasTotal))
export { hasTotal }

/** `change(sum(v),year(date))` in words: the total of the last year over that of the first, minus 1. Beside rows the two years are the same for every row. They are the first and the last of the rows that its own test keeps. */
function changed(t, env, test) { const { of, ends } = steps(t, env, test), [b, a] = ends.map(q => number(value({ of, test: q }, env))); return a === null || b === null || b === 0 ? null : a / b - 1 }
/** What a change goes over, and the tests of its first and its last step. */
function steps(t, env, test) {
  let [of, along] = t.args; if (of?.test && (of.of || of.f)) { test = test ? { op: 'and', a: of.test, b: test } : of.test; of = of.of ?? { ...of, test: null } } if (t.args.length !== 2 || !hasTotal(of) || hasTotal(along)) throw new Unclear('change() of something else')
  const every = env.belongs ? env.db.sets[env.set].rows.filter(r => (!env.where || passes(env.where, { ...env, row: r })) && env.drawn(r)) : env.rows, rows = test ? ownRows(test, { ...env, rows: every, belongs: undefined }).rows : every; if (!rows.length) throw new Refuse('no row passes the test of the change')
  // Months of less than a year stand in the order of time, so November comes before January where they run over New Year.
  const part = { month: 12, quarter: 4 }[along.f], turn = part ? rows.map(r => value(along.args[0], { ...env, row: r })).filter(isDate).map(t => t.getUTCFullYear() * part + Math.floor(t.getUTCMonth() / (12 / part))) : [], start = Math.min(...turn), run = part && Math.max(...turn) - start < part ? x => (x - 1 - start % part + part) % part : x => x
  const l = rows.map(r => value(along, { ...env, row: r })).filter(v => !empty(v)); if (l.some(v => !isNum(v))) throw new Unclear('steps that are no numbers')
  const by = [...l].sort((a, b) => run(a) - run(b)), lo = by[0], hi = by.at(-1); if (!l.length || lo === hi) throw new Refuse('there is one step only'); return { of, ends: [lo, hi].map(x => { const own = { op: '=', a: along, b: { num: x }, beside: true }; return test ? { op: 'and', a: test, b: own } : own }) } }
function called(t, env) {
  const { f, args } = t; if (f === 'change') return changed(t, env, t.test); if (t.test) { const to = manyOf(t.test, env); if (to && AGG.includes(f)) return value({ ...t, test: null, there: t.test }, env); return value({ ...t, test: null }, ALONG.includes(f) ? env : AGG.includes(f) ? ownRows(t.test, env) : kept(t.test, env)) }
  if (AGG.includes(f) && !(args.length > 1 && (f === 'min' || f === 'max'))) { if (env.row) throw new Unclear(`${f}() of a single row`); return total(f, args, env, t.there) }
  if (f === 'once') throw new Unclear('once() stands inside a total')
  if (ALONG.includes(f)) throw new Unclear(`${f}() needs a picture`)
  if (f === 'if') { const yes = known(args[0], env); return yes === null || args.length < 2 ? null : yes ? value(args[1], env) : args[2] ? value(args[2], env) : null }
  const v = args.map(a => value(a, env))
  if (f === 'year' || f === 'month' || f === 'quarter') { if (empty(v[0])) return null; if (!isDate(v[0])) throw new Unclear(`${f} of no date`); return f === 'year' ? v[0].getUTCFullYear() : f === 'month' ? v[0].getUTCMonth() + 1 : Math.floor(v[0].getUTCMonth() / 3) + 1 }
  const x = v.map(number); if (f === 'min' || f === 'max') { const l = x.filter(q => q !== null); return l.length ? Math[f](...l) : null }
  if (x.some(q => q === null)) return null
  if (f === 'round') { const k = 10 ** (x[1] ?? 0); return Math.sign(x[0]) * Math.round(Math.abs(x[0]) * k + 1e-9) / k }
  const y = { abs: Math.abs, floor: Math.floor, ceil: Math.ceil, sqrt: Math.sqrt, exp: Math.exp, ln: Math.log, sign: Math.sign }[f](...x); return Number.isFinite(y) ? y : null }

export const quantile = (l, q) => { const s = [...l].sort((a, b) => a - b), at = q * (s.length - 1), i = Math.floor(at); return s[i] + ((s[i + 1] ?? s[i]) - s[i]) * (at - i) }
/** The table that a name here leads to with all its rows of the same name, if any of these columns is from one. */
function manyOf(t, env) { const l = names(t).map(n => find(env.db, env.set, n.name)).filter(c => c && !c.own && way(env.db, env.set, c.set).how === 'many'); return l[0]?.set }
function names(t, out = []) { if (!t || typeof t !== 'object') return out; if (t.name !== undefined) out.push(t); for (const k of ['a', 'b', 'of', 'group', 'test']) names(t[k], out); t.args?.forEach(a => names(a, out)); return out }
/** The date a table goes by: that of the picture, or its only one. */
function dateOf(env) { const s = env.db.sets[env.set], l = s.cols.filter(c => s.rows.some(r => isDate(r[c])) && s.rows.every(r => empty(r[c]) || isDate(r[c]))); return env.along && l.includes(env.along) ? env.along : l.length === 1 ? l[0] : null }
function total(f, args, env, there) {
  if (args.length === 0) { if (f !== 'count') throw new Unclear(`${f}() of nothing`); return env.rows.length }
  if (args.length > 1) throw new Unclear(`${f}() of several`)
  let a = args[0]; if (hasTotal(a)) throw new Unclear('a total of totals')
  const once = a.f === 'once'; if (once) a = a.args[0]; const cols = names(a).map(n => find(env.db, env.set, n.name)); if (cols.some(c => !c)) throw new Unclear('no such column')
  // A value of another table is taken at every row here, as a join does. `once()` takes each row of that table once, and so does a total over a table with several rows for each name here.
  const far = [...new Set(cols.filter(c => !c.own).map(c => c.set))], to = manyOf(a, env) ?? (there && manyOf(there, env)) ?? (once && far[0])
  if (once && far.length && (far.length > 1 || cols.some(c => c.own))) throw new Unclear('once() of two tables')
  if (to) { const k = way(env.db, env.set, to).key, met = new Set(env.rows.map(r => r[k]).filter(v => !empty(v)).map(low)); env = { ...env, set: to, rows: env.db.sets[to].rows.filter(r => !empty(r[k]) && met.has(low(r[k]))) }; if (there) env = kept(there, env); if (f === 'count' && !cols.length) return env.rows.length }
  let rows = env.rows; const some = rows.length; if (env.zero && !some) { if (!['count', 'sum', 'unique'].includes(f)) throw new Refuse(`${f}() of no rows at all`); return 0 }
  if (f === 'first' || f === 'last') { const d = dateOf(env), v = r => value(a, { ...env, row: r }), l = rows.filter(r => !empty(v(r)) && (!d || !empty(r[d]))), sides = new Set(l.map(r => String(key(v(r)))))
    if (!l.length) return null; if (!d) { if (sides.size > 1) env.filed?.(); return v(f === 'first' ? l[0] : l.at(-1)) }
    const end = Math[f === 'first' ? 'min' : 'max'](...l.map(r => +r[d])), at = l.filter(r => +r[d] === end); if (new Set(at.map(r => String(key(v(r))))).size > 1) env.tied?.(); return v(f === 'first' ? at[0] : at.at(-1)) }
  const test = ['and', 'or', 'not', '=', '!=', '<', '>', '<=', '>=', '~', '!~', 'any', 'none'].includes((a.group ?? a).op), l = rows.map(r => value(a, { ...env, row: r })).filter(v => !empty(v))
  if (f === 'count') return test ? l.filter(v => v === true).length : l.length
  if (f === 'unique') return new Set(l.map(v => typeof v === 'string' ? v : key(v))).size
  const x = l.map(number); if (!x.length) return f === 'sum' && !some ? env.none ?? null : null
  if (f === 'sum') return x.reduce((p, q) => p + q, 0); if (f === 'avg') return x.reduce((p, q) => p + q, 0) / x.length
  if (f === 'min') return Math.min(...x); if (f === 'max') return Math.max(...x)
  if (f === 'sd') { if (x.length < 2) return null; const m = x.reduce((p, q) => p + q, 0) / x.length; return Math.sqrt(x.reduce((p, q) => p + (q - m) ** 2, 0) / (x.length - 1)) }
  return quantile(x, f === 'median' ? .5 : +f.slice(1) / 100) }

/** Whether the figures of several names add up to one of all: totals and counts do, and what is divided, averaged or picked out doesn't. `null` where the rules don't say. */
export function addsUp(t) { if (t.group) return addsUp(t.group); if (t.of) return addsUp(t.of); if (t.f === 'sum' || t.f === 'count') return true; if (AGG.includes(t.f)) return false; if (t.f) return null
  if (t.op === '/' || t.op === '*') { const n = [t.a, t.b].map(hasTotal); if (n[0] && n[1] || t.op === '/' && n[1]) return false; return n[0] ? addsUp(t.a) : n[1] ? addsUp(t.b) : null } if (t.op === '+' || t.op === '-') { const l = [t.a, t.b].filter(hasTotal).map(addsUp); return l.includes(false) ? false : null } return null }

/** Rows that a total of several columns leaves out, since one of them is missing there and another isn't. A change takes only its first and its last step. */
export function holes(t, env, out = []) { if (!t || typeof t !== 'object') return out; const step = t.f === 'change' ? t : t.of?.f === 'change' ? t.of : null; if (step) { try { const { of, ends } = steps(step, env, t.test); ends.forEach(test => holes({ of, test }, env, out)) } catch (e) { if (!(e instanceof Refuse)) throw e } return out }
  if (t.f && ['sum', 'avg', 'median', 'sd', 'min', 'max', 'p10', 'p25', 'p75', 'p90'].includes(t.f) && t.args.length === 1 && !t.test && !manyOf(t.args[0], env)) { const l = names(t.args[0]).filter((n, i, a) => a.findIndex(q => low(q.name) === low(n.name)) === i); if (l.length > 1 && t.args[0].op && env.rows.length) { const n = env.rows.filter(r => { const c = l.map(q => empty(cell(q, r, env))); return c.includes(true) && c.includes(false) }).length; if (n) out.push(n) } return out }
  if (t.test && (t.f || hasTotal(t.of))) { if (manyOf(t.test, env)) return out; try { return holes(t.f ? { ...t, test: null } : t.of, env.about ? ownRows(t.test, env) : kept(t.test, env), out) } catch (e) { if (e instanceof Refuse) return out; throw e } } if (t.of || t.test) return out; for (const k of ['a', 'b', 'group']) holes(t[k], env, out); t.args?.forEach(a => holes(a, env, out)); return out }

/** What the text comes to over these rows: every value it may have where a sum of nothing may be 0 or nothing. */
export function figure(text, db, set, rows = db.sets[set].rows, more = {}) { const t = typeof text === 'string' ? parse(text, db, set) : text, out = []; for (const none of [null, 0]) { let v; try { v = value(t, { db, set, rows, none, ...more }) } catch (e) { if (!(e instanceof Nothing)) throw e; v = null } if (!out.some(q => q === v)) out.push(v) } return out }
