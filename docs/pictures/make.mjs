// Draws the pictures in the README again, light and dark: `bun docs/pictures/make.mjs [name...]`.
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { browser } from '../../page/check/chrome.mjs'

const at = p => fileURLToPath(new URL('../../' + p, import.meta.url)).replace(/\\/g, '/')
const AREAS = '"South Asia","Europe and Central Asia","Sub-Saharan Africa","Americas","East Asia and Pacific","Middle East and North Africa"'
const PICTURES = {
  gapminder: ['gallery/data/gapminder.json', `dot x=fertility y=life_expect size=pop color=pick(cluster,${AREAS}) label=country where year=2005 "Smaller families, longer lives"`],
  stocks: ['gallery/data/stocks.csv', 'line x=date y=price color=symbol "The 2008 crash hit all five"\nnote "The crash" x=2008-09..2009-03'],
  services: ['gallery/made/shop.json', 'services box layers color=team label=name\ncalls arrow size=rps label=rps'],
  login: ['gallery/made/login.json', 'calls arrow rail label=what "What happens when you sign in"'],
  profile: ['gallery/made/stacks.txt', 'frames box tree size=total label=name "Where the time goes"\nnote "Waiting on the database" where name~wait'],
  weather: ['gallery/data/seattle-weather.csv', 'bar polar=year x=date y=temp_min..temp_max color=temp_max each=year(date) "Four years of Seattle weather"'],
  compare: ['bench/results.csv', 'bar y=tool x=`Seconds per picture`,`Tokens per picture`,`Right out of 72` each=field free across focus=Etch "Fast and short, but not yet the most accurate"'],
  times: ['bench/pictures.csv', 'def Seconds = ms/1000\ndot y=tool x=Seconds color=if(tool="Etch","Etch","Others") label=none tip=picture "Seconds for each picture, one dot each"'],
}

if (import.meta.main) {
  mkdirSync(at('out/pictures'), { recursive: true })
  const b = await browser()
  await Promise.all(Object.entries(PICTURES).filter(([name]) => process.argv.length < 3 || process.argv.includes(name)).map(async ([name, [data, spec]]) => {
    const page = at(`out/pictures/${name}.html`)
    const run = spawnSync(at('out/etch.exe'), [at(data), spec, '-o', page], { encoding: 'utf8' })
    console.log(`== ${name}\n${run.stdout}${run.stderr}`)
    if (run.status) { process.exitCode = 1; return }
    for (const dark of [false, true]) {
      const t = await b.tab(page, { width: 760, height: 600, dark, calm: true, scale: 2 })
      await t.eval(`document.body.style.padding='16px'`)
      await t.size(760, Math.ceil(await t.eval('document.body.getBoundingClientRect().height')))
      await t.wait(400)
      await t.shot(at(`docs/pictures/${name}-${dark ? 'dark' : 'light'}.png`))
      if (t.errors.length) { console.log(name, t.errors); process.exitCode = 1 }
      await t.close()
    }
  }))
  await b.close()
}
