// Pictures of every fixture in light and dark, 728 and 390 px wide: `bun page/check/shots.mjs [name...]`, written to out/shots.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { pageWith } from '../build.mjs'
import { browser } from './chrome.mjs'

const at = p => fileURLToPath(new URL('../../' + p, import.meta.url)).replace(/\\/g, '/')
mkdirSync(at('out/shots'), { recursive: true })
const names = process.argv.length > 2 ? process.argv.slice(2) : ['scatter', 'lines', 'files', 'layers', 'sequence', 'cells']
const b = await browser()
await Promise.all(names.flatMap(name => {
  const file = at(`out/shots/${name}.html`)
  writeFileSync(file, pageWith(JSON.parse(readFileSync(at(`page/fixtures/${name}.json`), 'utf8'))))
  return [728, 390].flatMap(width => [false, true].map(async dark => {
    const t = await b.tab(file, { width, dark, height: 600 })
    await t.size(width, Math.ceil(await t.eval('document.body.getBoundingClientRect().height')))
    await t.wait(120)
    await t.shot(at(`out/shots/${name}-${width}-${dark ? 'dark' : 'light'}.png`))
    if (t.errors.length) console.log(name, width, t.errors)
    await t.close()
  }))
}))
await b.close()
console.log(`${names.length * 4} pictures in out/shots`)
