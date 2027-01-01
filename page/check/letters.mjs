// Names in many writings, wherever a name can stand: `node page/check/letters.mjs PROGRAM [PART/OF]`.
// It fails where one ends the server or comes back cut in the middle of a letter.
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const exe = resolve(process.argv[2]), [part, of] = (process.argv[3] ?? '1/1').split('/').map(Number), SESSIONS = 3
const L = ['Ö', 'é', '東', 'ü€😀', 'Я', 'ß', '’', '–', '½', '１', 'ñ', '°', '€', 'e\u0301', '\u200b', 'İ']
const N = ['', '1', '12', '2024', ' 1', '-3', 'a', ' am', 'pm', 'st', '%', ':30', 'q1', ' (x)', '.csv', '€', ' kg']
// Letters of 2, 3 and 4 bytes, and ones made of several characters: accents, vowel signs, a family, a flag, a key, a tone of skin.
const M = ['é', '東', '😀', '𠮷', 'a\u0301\u0323', '\u1112\u1161\u11ab', 'क्षि', '👩‍👩‍👧', '🇩🇪', '1️⃣', '👍🏽', 'กำ']
const first = [...L.flatMap(l => N.map(n => l + n)), ...L.flatMap(l => N.filter(Boolean).map(n => n + l)), ...L.flatMap(l => L.slice(0, 6).map(m => l + m)), ...L.flatMap(l => ['Q1 ' + l, '2024 ' + l, l + ' 2024', 'W1' + l, 'h1' + l, '12' + l + '30', '2024' + l + '05', 'jan' + l + '24'])]
// The same letters at every distance from both ends, and inside texts that are cut for their length.
const word = 'Lorem ipsum dolor sit amet consetetur sadipscing elitr sed diam nonumy eirmod tempor invidunt'
const placed = M.flatMap(m => [0, 1, 2, 3, 4, 5, 6, 7].flatMap(a => [0, 1, 2, 3, 4, 5, 6, 7].filter(b => (a + b) % 2 === 0 || a * b === 0).map(b => 'Rstuvwx'.slice(0, a) + m + 'bcdfghj'.slice(0, b))))
const long = M.flatMap(m => [18, 21, 22, 23, 29, 30, 31, 36, 37, 38, 39, 43, 44, 56, 57, 58, 59, 62, 63].map(k => word.slice(0, k) + m + ' ' + m + m + m)).concat(M.flatMap(m => [m.repeat(3), m.repeat(12), m.repeat(40), m + ' ' + m, `${m} per ${m}`, `${m}_${m}`, `${m}/${m}.${m}`, `${m}s`, `${m}ies`, `Total ${m}`, `Average ${m}`, `${m}, 2025`, `${m} 2025`, `#${m}`, `#1${m}`, `#12${m}`]))
const names = [...first, ...placed, ...long]

const q = s => '"' + s.replace(/"/g, '""') + '"', t = s => '`' + s.replace(/`/g, '') + '`', w = s => s.replace(/["\n]/g, ''), j = JSON.stringify, xml = s => w(s).replace(/[<&>]/g, '')
const kn = (a, b, k) => `k,n\n${q(a)},1\n${q(b)},2\n${q(k)},4`, days = ['2025-01-01', '2025-01-02', '2025-01-03'], runs = (...l) => 'd,k,n,g\n' + l.flatMap((a, i) => days.map((d, n) => `${d},${q(a)},${(i * 5 + n * 3) % 7 + 1},${q(l[(i + 1) % l.length])}`)).join('\n')
const two = (a, b, k) => `k,${q(a)},${q(b + 'x')}\n${q(k)},1,2\n${q(a)},3,4\n${q(b)},5,4`
const D = [
  // Tables
  (a, b, k) => [kn(a, b, k), 'bar x=n y=k'], (a, b, k) => [kn(a, b, k), 'line x=k y=n'], (a, b, k) => [kn(a, b, k), `bar x=n y=time(k) where k!=${q(b)}`], (a, b, k) => [kn(a, b, k), ''], (a, b, k) => [kn(a, b, k), 'facts'],
  (a, b, k) => [`k,g,n\n${q(a)},${q(b)},1\n${q(b)},${q(b)},2\n${q(a)},${q(k)},4\n${q(b)},${q(k)},3`, `bar x=k y=n color=g group\nnote red "${w(a)}" where k=${q(a)}`], (a, b, k) => [two(a, b, k), `dot x=${t(a)} y=${t(b + 'x')} label=k`],
  (a, b, k) => [two(a, b, k), `bar x=k y=sum(${t(a)}) vs=sum(${t(b + 'x')})`], (a, b, k) => [two(a, b, k), `bar x=k y=sum(${t(a)})/sum(${t(b + 'x')})\nline x=k y=avg(${t(a)}) red`], (a, b, k) => [two(a, b, k), `level x=${t(a)} y=${t(b + 'x')}`],
  (a, b, k) => [kn(a, b, k), `"${w(a)}" "${w(b)}"\ncell x=k y=n color=n\npart "${w(k)}"\nbar x=sum(n) y=k\nfoot "${w(a)}"`], (a, b, k) => [kn(a, b, k), `stat "{sum(n)} ${w(a)}" "${w(b)}" "${w(k)} {count()}"\nbar x=n y=k\ncolumn "${w(a)} {sum(n)}" "${w(b)}"`],
  (a, b, k) => [`v,n\n${q('1' + a)},1\n${q('2' + a)},2\n${q('3' + a)},4`, 'line x=v y=n'], (a, b) => [kn(a, b, 'x'), `bar x=${t(a)} y=${b}(k)`], (a, b, k) => [kn(a, b, k), `tasks ${a} y=${b} where ${k}`],
  (a, b, k) => [runs(a, b, k), 'line x=d y=n color=k'], (a, b, k) => [runs(a, b, k), 'area x=d y=n color=k'], (a, b, k) => [runs(a, b, k), `line x=d y=n color=k focus=${q(a)}\nnote "${w(b)}" where k=${q(b)} and d=2025-01-02`], (a, b, k) => [runs(a, b, k), 'cell x=d y=k color=n'],
  (a, b, k) => [runs(a, b, k), 'bar x=d y=n color=k each=g'], (a, b, k) => [runs(a, b, k), 'dot x=n y=k color=d\nline x=n y=k by=k'], (a, b, k) => [runs(a, b, k), `bar x=sum(n) y=k top 2 k by sum(n)\n${w(a)}=red ${w(b)}=#${k}`], (a, b, k) => [runs(a, b, k), `play=d bar x=n y=k`], (a, b, k) => [runs(a, b, k), 'line x=d y=rank(n) color=k'],
  (a, b, k) => [`k,g,n\n${q(a)},${q(b)},1\n${q(b)},${q(k)},2`, 'box pack size=n in=g label=k'], (a, b, k) => [`k,g,n\n${q(a)},${q(b)},1\n${q(b)},${q(k)},2`, 'bar polar y=n color=k in=g'], (a, b, k) => [`source,target,amount\n${q(a)},${q(b)},3\n${q(b)},${q(k)},2`, 'arrow flow from=source to=target size=amount'],
  (a, b, k) => [`task,start,end,team\n${q(a)},2025-01-01,2025-02-01,${q(b)}\n${q(b)},2025-01-15,2025-03-01,${q(k)}`, 'bar y=task x=start..end color=team'], (a, b, k) => [`k,c,n\n${q(a)},${q(k)},1\n${q(b)},${q(a)},2`, 'dot x=n y=k color=c label=c'],
  // The language
  (a, b, k) => [kn(a, b, k), `def ${a}(x) = x*2\nset ${b} = data ${t(k)}=n*2\n${b} bar x=k y=${t(k)}`], (a, b, k) => [kn(a, b, k), `bar x=n y=k color=${a}\nstyle paper=${b} ink="${w(k)}" font="${w(a)}"`], (a, b, k) => [kn(a, b, k), `bar x=n y=k color="#${w(a)}"\nrule x=2 "${w(b)}" "#${w(k)}"`],
  (a, b, k) => [kn(a, b, k), `bar x=n y=k where k~${q(a)} or k=${b} and n>1${k}`], (a, b, k) => [kn(a, b, k), `bar x=n:${a} y=k tip=${b}\nbar x=round(n,1)${k} y=k`], (a, b, k) => [kn(a, b, k), `"{sum(n):.1f} ${w(a)}, {avg(${b})} and {time(k)}" "${w(k)}{"\nbar x=n y=k`],
  (a, b, k) => [`k,n\n${q(a)},1`, `step blue "${w(a)}" "${w(b)}" "${w(k)}"\nbar x=n y=k\nstep beside "${w(b)}"\nbar x=n*2 y=k`],
  // Drawings
  (a, b, k) => [`k,n\n${q(a)},1`, `<svg viewBox="0 0 300 200"><style>.${xml(a)}{fill:#${xml(b)}} .z{stroke:#12${xml(k)}}</style><rect class="${xml(a)}" id="${xml(b)}" x="10" y="10" width="90" height="60" fill="#${xml(k)}"/><text x="20 30 40 50" y="90">${xml(a)}${xml(b)}</text><text x="20" y="120">${xml(k)}<tspan font-weight="bold">${xml(a)}</tspan></text></svg>\nnote "1. ${w(a)}" "${w(b)}" x=50 y=40\nnote "${w(k)}" x=20 y=90`],
  // Other kinds of data
  (a, b, k) => [`${w(a).trim() || 'x'} -> ${w(b).trim() || 'y'}: ${w(k)}\n${w(b).trim() || 'y'} -> ${w(k).trim() || 'z'}: ${w(a)}`, 'links arrow rail label=label'], (a, b, k) => [j([{ [a]: b, n: 1, [k]: { [b]: [1, 2] } }, { [a]: k, n: 2, [k]: { [b]: [3] } }]), ''], (a, b, k) => [`{"${w(a).replace(/\\/g, '')}":[{"k":${j(b)},"n":1},{"k":${j(k)},"n":4}]}`, 'bar x=n y=k'],
  (a, b, k) => [`${w(a)}: 1\nk: ${w(b)}'x' # ${w(k)}\nl:\n  - ${w(k)}\n  - {a: ${w(a)}"y", ${w(b)}: 2}\n`, ''], (a, b, k) => [`title = "${w(k)}"\n[[p]]\nk = "${w(a)}" # ${w(b)}'s\nn = 1\n"${w(k)}" = "${w(b)}"\n[[p]]\nk = '${w(b)}'\nn = 2\n${w(k)} = [${w(a)}, '${w(b)}'x]`, ''],
  (a, b, k) => [`<r>\n<p name="${xml(a)}" n="1">${xml(b)}</p>\n<p name="${xml(k)}" n="2">${xml(a)}</p>\n</r>`, ''], (a, b, k) => [`| ${w(a)} | n |\n|---|---|\n| [${w(b)}](x) | 1 |\n| **${w(k)}** | 2 |`, ''],
  (a, b, k) => [`flowchart LR\n  A[${w(a)}] -->|${w(b)}| B(${w(k)})\n  ${w(b)} -- ${w(k)} --> A\n  subgraph ${w(k)}\n    C\n  end`, ''], (a, b, k) => [`sequenceDiagram\n  participant A as ${w(a)}\n  A->>${w(b)}: ${w(k)}\n  ${w(b)}-->>A: ${w(a)}`, ''], (a, b, k) => [`digraph {\n"${w(a)}" -> "${w(b)}" [label="${w(k)}"];\n"${w(k)}" [label="${w(a)}"];\n}`, ''],
  (a, b, k) => [`gantt\n  title ${w(a)}\n  section ${w(b)}\n  ${w(k)} :a1, 2025-01-01, 10d\n  ${w(a)} :${w(b)}, after a1, 5${w(k)}\n  Bau :crit, 2025-01-20, ${w(a)}`, ''], (a, b, k) => [`pie title ${w(a)}\n  "${w(b)}" : 3\n  "${w(k)}" : 4`, ''],
  (a, b, k) => [`erDiagram\n  ${w(a)} ||--o{ ${w(b)} : ${w(k)}\n  ${w(a)} {\n    int ${w(k)} PK\n    ${w(b)} y\n  }`, ''], (a, b, k) => [`classDiagram\n  class ${w(a)} {\n    +${w(b)} x\n    ${w(k)}()\n  }\n  ${w(a)} "1" *-- "many" ${w(k)} : ${w(b)}`, ''],
  (a, b, k) => [`2025-01-01 10:00:00 INFO ${w(a)}: ${w(b)}\n2025-01-01 10:00:01 ERROR [${w(k)}] ${w(a)} 12ms\n  at ${w(b)}\n${w(k)}\n2025-01-01 10:00:02 WARN ${w(b)} took 1${w(k)}`, ''], (a, b, k) => [`Jan  1 10:00:00 ${w(a)} ${w(b)}[1]: ${w(k)}\nJan  1 10:00:02 ${w(b)} x: ${w(a)}\n${w(k)} ${w(a)} ${w(b)} 10:00`, ''],
  (a, b, k) => [`1.1.1.1 - ${w(a)} [26/Dec/2025:05:01:02 +0000] "GET /${w(b)} HTTP/1.1" 200 512 "-" "${w(k)}"\n1.1.1.2 - - [26/Dec/2025:05:01:03 +0000] "GET /${w(k)}?${w(a)} HTTP/1.1" 404 12`, ''], (a, b, k) => [`epoch 1 ${w(a)} 0.5 ${w(b)} 70%\nepoch 2 ${w(a)} 0.4${w(k)} ${w(b)} 72%\nepoch 3 ${w(a)} 0.3 ${w(b)} 75%`, ''],
  (a, b, k) => [`commit 0123456789abcdef0123456789abcdef01234567\nAuthor: ${w(a)} <a@example.com>\nDate:   Wed Jan 1 10:00:00 2025 +0000\n\n    ${w(b)}\n\nM\t${w(k)}\n${w(a)}\t${w(b)}\n ${w(a)} | 3 ++-\n3\t1\t${w(b)}`, ''], (a, b, k) => [`main;${w(a)};${w(b)} 10\nmain;${w(a)};${w(k)} 7\nmain;${w(k)} 3\nmain;x 2`, ''],
  (a, b, k) => [`${w(a)}\t${w(b)}\n${w(k)}\t3\n1${w(a)}\t4\n-${w(b)}\t5`, ''], (a, b, k) => [`k,n\n${q(a)},1${w(b)}\n${q(k)},2${w(b)}\nx,3 ${w(b)}`, 'bar x=n y=k'], (a, b, k) => [`sep=${a}\nx${a}y\n1${a}2`, ''],
]
const E = [
  a => `"${w(a)}"`, (a, b) => `"${w(a)}" "${w(b)}"`, a => `-${a}`, (a, b) => `+ note "${w(a)}" where k=${q(b)}`, a => `where k=${q(a)}`, (a, b) => `${a}: ${b}`, a => `${a}`, a => `-"${w(a)}"`, a => `1 ${a}`, a => `color=${t(a)}`, (a, b) => `${a}=${b}`, (a, b) => `"${w(a)} to ${w(b)}"`,
  (a, b) => `change "${w(a)}" to "${w(b)}"`, (a, b) => `change all 'x' to '${w(a)}'${b}`, a => `change ${a}`, a => `change "n" to "k" ;${a}`, (a, b) => `new\nbar x=n y=k\nnote "${w(a)}" where k=${q(b)}`, (a, b) => `line 1: ${a} ${b}`, a => `1,2${a}: x=n`, a => `-1${a}`, (a, b) => `style paper=${a} ink=#1${b}`, (a, b) => `+ part "${w(a)}"\nbar x=n y=k ${b}`, a => `+ rule x=1 "${w(a)}"`, a => `top 2 k by n where k!=${q(a)}`,
]
const plain = s => w(s).replace(/[\\/:*?<>|\r]/g, '').replace(/[ .]+$/, '') || 'x'
const F = [
  (a, b, k) => ['guide', { about: `${a} ${b}` }], (a, b) => ['guide', { about: a }], (a, b, k) => ['save', { data: kn(a, b, k), spec: 'bar x=n y=k', file: `${plain(a)}.png` }], a => ['save', { data: 'a.csv', file: `${a}` }],
  (a, b) => ['draw', { data: `${a}.csv` }], (a, b) => ['draw', { data: `*${a}*` }], (a, b) => ['draw', { data: `data/${a}/*.csv,${b}` }], a => ['draw', { data: `#${a}`, spec: 'dot' }], (a, b) => ['redraw', { data: 'a.csv', spec: 'bar x=n y=k', only: `${t('k')}=${q(a)}` }],
  (a, b, k, dir) => { const f = [...plain(a)].slice(0, 40).join(''); mkdirSync(join(dir, 'f'), { recursive: true }); writeFileSync(join(dir, 'f', `${f}.csv`), kn(a, b, k)); writeFileSync(join(dir, 'f', `x${f}.csv`), kn(b, a, k)); return ['draw', { data: `f/${f}.csv,f/x${f}.csv`, spec: 'bar x=n y=k color=file' }] },
]

class Session {
  constructor() { this.top = mkdtempSync(join(tmpdir(), 'etch-letters-')); this.dir = join(this.top, 'Jörg 東京é'); mkdirSync(this.dir); writeFileSync(join(this.dir, 'a.csv'), 'k,n\nx,1\ny,2'); this.id = 0 }
  async open() {
    this.log = ''; this.wait = new Map(); let rest = ''
    const env = { ...process.env, LOCALAPPDATA: this.dir, XDG_CACHE_HOME: this.dir, ETCH_BROWSER: 'off', ETCH_NO_UPDATE: '1', ETCH_NO_SWITCH: '1', T3CODE_CLI_PATH: '', T3CODE_DESKTOP_HOST_SCOPE: '', T3CODE_THREAD_ID: '' }
    const c = this.child = spawn(exe, ['mcp'], { cwd: this.dir, env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
    c.stdin.on('error', () => {}); c.stderr.setEncoding('utf8').on('data', d => { this.log += d })
    c.stdout.setEncoding('utf8').on('data', d => { const l = (rest + d).split('\n'); rest = l.pop(); for (const m of l) { const r = JSON.parse(m), go = this.wait.get(r.id); this.wait.delete(r.id); go?.(m) } })
    this.closed = new Promise(r => c.on('close', () => { r(); for (const go of this.wait.values()) go(null) }))
    await this.ask('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'x', version: '1' } })
  }
  ask(method, params) { return new Promise(r => { this.wait.set(++this.id, r); this.child.stdin.write(j({ jsonrpc: '2.0', id: this.id, method, params }) + '\n') }) }
  async close() { this.child.stdin.end(); await this.closed; rmSync(this.top, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }) }
}

const bad = new Map(); let calls = 0, drawn = 0, most = { ms: 0 }; const seen = new Set()
const jobs = []; for (let i = 0; i < names.length; i++) for (let f = 0; f < D.length + F.length; f++) if ((i * 31 + f) % of === part - 1) jobs.push([i, f])
const pick = (i, f, k) => names[(i * 7919 + f * 104729 + k * 1299709) % names.length]
async function work(s) {
  await s.open()
  const call = async (name, args, form) => {
    calls++; s.log = ''; const t = performance.now(), late = setTimeout(() => { slow = true; s.child.kill('SIGKILL') }, 10000); let slow = false
    const r = await s.ask('tools/call', { name, arguments: args }); clearTimeout(late); const ms = performance.now() - t; if (ms > most.ms) most = { ms, args }
    let at = slow ? 'no answer in 10 s to ' + form : r === null ? (await s.closed, /blood trap: .*/.exec(s.log)?.[0] ?? 'ended: ' + s.log.slice(0, 200)) : /\ufffd/.test(r) ? 'half a letter in the reply to ' + form : ''
    if (at) { const had = bad.get(at); had ? had.n++ : bad.set(at, { n: 1, args, reply: r && /.{0,60}\ufffd.{0,30}/.exec(r)[0] }) }
    if (r === null) { await s.closed; await s.open() }
    return r && JSON.parse(r).result
  }
  for (let job; (job = jobs.pop());) {
    const [i, f] = job, a = names[i], b = pick(i, f, 1), k = pick(i, f, 2)
    if (f >= D.length) { const [name, args] = F[f - D.length](a, b, k, s.dir); await call(name, args, `${name} ${f - D.length}`); continue }
    const [data, spec] = D[f](a, b, k), r = await call('draw', { data, spec }, `form ${f}`), id = /#\w+/.exec(r?.content?.[0]?.text ?? '')?.[0]
    if (!id || r.isError) continue
    drawn++; seen.add(f); const e = (i + f) % E.length; await call('draw', { data: id, spec: E[e](pick(i, f, 3), a) }, `change ${e}`)
  }
  await s.close()
}
const from = performance.now(); await Promise.all(Array.from({ length: SESSIONS }, () => work(new Session())))
console.log(`letters: ${calls} calls with ${names.length} names, ${drawn} drawn, ${Math.round((performance.now() - from) / 1000)} s; ${bad.size ? bad.size + ' places break' : 'none breaks'}`)
for (const [at, v] of bad) console.log(`${v.n}x ${at}\n   ${v.reply ?? ''} ${j(v.args).slice(0, 500)}`)
console.log(`the slowest took ${Math.round(most.ms)} ms: ${j(most.args).slice(0, 300)}`)
const never = D.map((_, f) => f).filter(f => !seen.has(f)); if (never.length) console.log('never drawn, so not tested: form ' + never.join(', '))
process.exitCode = bad.size || never.length ? 1 : 0
