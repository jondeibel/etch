// Puts page.html, page.css and page.js together and writes app/page_text.blood: `bun page/build.mjs`.
// Blood can't embed a file at build time, so the page is kept as a constant. Run this after every change in page/.
import { readFileSync, writeFileSync } from 'node:fs'

const read = n => readFileSync(new URL(n, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const put = (into, mark, text) => into.split(mark).join(text)

/** The page in two halves; the picture's JSON goes between them. */
export function halves() {
  const js = read('page.js'), css = read('page.css')
  if (/<\/script/i.test(js) || /<\/style/i.test(css)) throw new Error('A closing tag inside the page would end it early.')
  new Function(js) // Throws on a script the browser couldn't read, before it is put into the program.
  // A second function with the same name silently replaces the first.
  const named = [...js.matchAll(/^(?:async )?function (\w+)/gm)].map(m => m[1]), twice = named.find((n, i) => named.indexOf(n) !== i)
  if (twice) throw new Error(`page.js has two functions named ${twice}.`)
  return put(put(read('page.html'), '/*page.css*/', css), '/*page.js*/', js).split('/*picture*/')
}
export const pageWith = picture => halves().join(JSON.stringify(picture).replace(/</g, '\\u003c'))

if (import.meta.main) {
  const [head, tail] = halves()
  const out = `/// The page around every picture. Written by page/build.mjs from page.html, page.css and page.js: change those, not this.
namespace app

pub const PAGE_HEAD: str = r####"${head}"####
pub const PAGE_TAIL: str = r####"${tail}"####
`
  writeFileSync(new URL('../app/page_text.blood', import.meta.url), out)
  console.log(`app/page_text.blood: ${out.length} characters`)
}
