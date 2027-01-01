// A drawing that tries everything to fetch something, on a saved page and in an app, beside a server that counts who asks: `bun page/check/silent.mjs [etch.exe]`.
import { spawnSync } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { browser } from './chrome.mjs'
import { at, server, watch } from './feed.mjs'

const exe = process.argv[2] || at('out/etch.exe'), home = at('out/feed/silent-' + process.pid)
mkdirSync(home, { recursive: true })
const ok = (v, what) => { if (!v) throw new Error(what) }
// The page that nobody stops has addresses of its own, since the last of what it asks for comes in after it was closed.
const asked = [], free = [], counter = createServer((q, a) => { (q.url.startsWith('/free/') ? free : asked).push(q.url); a.end() })
await new Promise(done => counter.listen(0, '127.0.0.1', done))
const far = `http://127.0.0.1:${counter.address().port}`
let n = 0
const url = what => `${far}/${what}-${++n}.svg`

/** Every way to name something elsewhere. `tricks` go on shapes of their own, so that one that is left out doesn't hide the next. */
const tricks = [
  ...['fill', 'stroke', 'filter', 'mask', 'clip-path', 'marker-end', 'cursor'].flatMap(k => [`${k}="url(${url(k)}#a)"`, `${k}="URL( '${url(k)}#a' )"`, `style="${k}:url(${url(k)}#a)"`, `${k}="u\\72l(${url(k)}#a)"`]),
  `filter="blur(1px) url(${url('second')}#a)"`, `style="background-image:image-set('${url('set')}' 1x)"`, `style="filter:var(--x,url(${url('var')}#a))"`,
]
const moves = ['fill', 'filter', 'mask', 'clip-path', 'href', 'xlink:href', 'style', 'class'].flatMap(k => [
  `<animate attributeName="${k}" values="url(#own);url(${url('values')}#a)" dur=".1s" repeatCount="indefinite"/>`, `<animate attributeName="${k}" from="${url('from')}" to="url(${url('to')}#a)" dur=".1s" fill="freeze"/>`,
  `<set attributeName="${k}" to="${k.endsWith('href') ? url('set') : `url(${url('set')}#a)`}" begin="0s"/>`])
const pictures = ['href', 'xlink:href'].flatMap(k => [`<image width="20" height="20" ${k}="${url('image')}"/>`, `<image width="20" height="20"><animate attributeName="${k}" values="${url('moved')}" dur=".1s" repeatCount="indefinite"/></image>`,
  `<image width="20" height="20"><set attributeName="${k}" to="${url('set-image')}"/></image>`, `<use ${k}="#own"><animate attributeName="${k}" values="${url('use-moved')}#a" dur=".1s" repeatCount="indefinite"/></use>`,
  `<pattern id="p${k.length}" width="9" height="9"><image width="9" height="9" ${k}="${url('pattern')}"/></pattern>`])
const drawing = `<svg viewBox="0 0 400 300" xmlns:xlink="http://www.w3.org/1999/xlink"><style>@import url(${url('import')}); @font-face{font-family:q;src:url(${url('font')})} rect{filter:url(${url('sheet')}#a);background:url(${url('back')})} .own{mask:url(${url('sheet-mask')}#a)}</style>
<defs><g id="own"><rect width="9" height="9" fill="teal"/></g></defs><rect class="own" x="8" y="8" width="90" height="60" fill="orange"/><rect x="200" y="8" width="40" height="40" fill="{colour}" filter="{way}"/>
${tricks.map((k, i) => `<rect x="${i * 9 % 380}" y="${100 + i}" width="8" height="8" ${k}/>`).join('\n')}
${moves.map((k, i) => `<rect x="${i * 9 % 380}" y="${180 + i}" width="8" height="8" fill="red">${k}</rect>`).join('\n')}
${pictures.join('\n')}<foreignObject width="50" height="50"><img src="${url('html')}"/></foreignObject><text x="20" y="90">{words}</text></svg>`
// Etch refuses this one at once, and a browser would fetch it.
const raw = drawing.replace('</svg>', `<use href="${url('use')}#a"/></svg>`)
// What stands in the data can't do more than what is written in the drawing.
const data = JSON.stringify([{ colour: `url(${url('data')}#a)`, way: `blur(1px) url(${url('data-way')}#a)`, words: `<image href="${url('data-tag')}"/>` }])

const b = await browser()
try {
  // The counter counts, and a browser does ask for all of this when nobody stops it.
  writeFileSync(`${home}/open.html`, `<!doctype html><meta charset="utf-8"><body>${raw.replaceAll(far, far + '/free')}`)
  const open = await b.tab(`${home}/open.html`)
  await open.wait(500); await open.close()
  const before = free.length
  ok(free.length > 5 && asked.length === 0, `an open page asks for something: ${free.length}, and only for its own: ${asked.length}`)

  const saved = `${home}/saved.html`, run = spawnSync(exe, [data, drawing, '-o', saved], { encoding: 'utf8', windowsHide: true, env: { ...process.env, ETCH_NO_UPDATE: '1', LOCALAPPDATA: home } })
  ok(run.stdout.startsWith('OK'), run.stdout + run.stderr)
  const t = await b.tab(saved)
  await t.until(`!!document.querySelector('.art rect')`, 'the drawing is there')
  await t.wait(600)
  ok(asked.length === 0, `a saved page asked for ${asked.join(' ')}`)
  ok(t.errors.length === 0, `not even an attempt is left: ${t.errors.slice(0, 2).join(' | ')}`)
  const words = await t.eval(`[...document.querySelectorAll('.stage text')].map(e=>e.textContent).join('|')`)
  ok(words.includes('<image'), `a value stays words: ${words}`)
  // Even what would get past Etch is held back by the page itself.
  await t.eval(`(()=>{const e=document.createElement('div');e.innerHTML=${JSON.stringify(raw)};document.body.append(e)})()`)
  await t.wait(600)
  ok(asked.length === 0, `past the filter a saved page asked for ${asked.join(' ')}`)
  await t.close()

  // In an app the page has the policy of the app. Here the app has none.
  const s = server(exe, home), r = await s.draw(data, drawing)
  ok(!r.result.isError, r.result.content[0].text)
  const w = await watch(b, s, 'silent', await s.page(), { data, spec: drawing })
  await w.until(`!!f.contentDocument.querySelector('.art rect')`, 'the drawing is there')
  await w.wait(600)
  ok(asked.length === 0, `the page in an app asked for ${asked.join(' ')}`)
  s.end()

  // An ordinary picture has all it needs.
  const plain = `${home}/plain.html`
  spawnSync(exe, ['name,n\na,3\nb,5', 'bar y=name x=n', '-o', plain], { windowsHide: true, env: { ...process.env, ETCH_NO_UPDATE: '1', LOCALAPPDATA: home } })
  ok(readFileSync(plain, 'utf8').includes('Content-Security-Policy'), 'a saved page has its policy')
  const q = await b.tab(plain)
  await q.until(`document.querySelectorAll('.stage path').length>1`, 'the bars are there')
  ok(q.errors.length === 0, q.errors.join('\n'))
  console.log(`1 passed: ${n} ways to fetch something, 0 requests; the open page made ${free.length}, ${free.length - before} of them after it was closed`)
} catch (e) { console.log('FAILED ' + e.message); process.exitCode = 1 }
await b.close(); counter.close(); process.exit()
