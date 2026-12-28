// Draws the pictures in the README again, light and dark: `bun docs/pictures/make.mjs [name...]`.
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { browser } from '../../page/check/chrome.mjs'

const at = p => fileURLToPath(new URL('../../' + p, import.meta.url)).replace(/\\/g, '/')
const PICTURES = {
  gapminder: ['gallery/made/countries.csv', '"Smaller families, longer lives"\ndot x=fertility y=life_expect size=pop color=region label=country where year=2005'],
  stocks: ['gallery/data/stocks.csv', '"The 2008 crash hit all five"\nline x=date y=price color=symbol\nnote "The crash" x=2008-09..2009-03'],
  services: ['gallery/made/shop.json', 'services box layers color=team label=name\ncalls arrow size=rps label=rps'],
  login: ['Browser -> API: POST /login\nAPI -> Database: find user by email\nDatabase -> API: user row\nAPI -> API: check password hash\nAPI -> Session store: create session\nSession store -> API: session id\nAPI -> Browser: 200 + cookie', '"What happens when you sign in"\narrow rail label=label'],
  profile: ['gallery/made/stacks.txt', '"Where the time goes"\nframes box tree size=total label=name\nnote "Waiting on the database" where name~wait'],
  weather: ['gallery/data/seattle-weather.csv', '"A year of Seattle weather"\nbar polar=year x=date y=temp_min..temp_max color=temp_max where date=2015'],
  compare: ['bench/results.csv', 'bar y=tool x=Seconds,`Tokens written`,`Tokens in and out` each=field free across focus=Etch "From a plain question to a finished chart"'],
  tokens: ['bench/pictures.csv', '"Tokens to write each picture, simplest first"\ndot y=picture x=tokens color="Etch" label=none sort=i where tool=Etch\nbar y=picture x=min(tokens)..max(tokens) color="Others" label=none where tool!=Etch\ndot y=picture x=tokens color="Others" label=none where tool!=Etch and picture=Treemap,Network,"Flame graph"\ndot y=picture x=tokens color="Etch" label=none where tool=Etch'],
  times: ['bench/pictures.csv', 'def Seconds = ms/1000\ndot y=tool x=Seconds color=if(tool="Etch","Etch","Others") label=none tip=picture "Seconds for each picture, one dot each"'],
}

if (import.meta.main) {
  mkdirSync(at('out/pictures'), { recursive: true })
  const b = await browser()
  await Promise.all(Object.entries(PICTURES).filter(([name]) => process.argv.length < 3 || process.argv.includes(name)).map(async ([name, [data, spec]]) => {
    const page = at(`out/pictures/${name}.html`)
    const run = spawnSync(at('out/etch.exe'), [data.includes('->') ? data : at(data), spec, '-o', page], { encoding: 'utf8' })
    console.log(`== ${name}\n${run.stdout}${run.stderr}`)
    if (run.status) { process.exitCode = 1; return }
    // On GitHub's own dark background, so the picture has no box around it.
    writeFileSync(page, readFileSync(page, 'utf8').replace('</head>', '<style>@media (prefers-color-scheme: dark) { :root { --color-background-primary: #0d1117 } }</style></head>'))
    for (const dark of [false, true]) {
      const t = await b.tab(page, { width: 760, height: 600, dark, calm: true, scale: 2 })
      // The buttons under a picture do nothing in a still one.
      await t.eval(`document.body.style.padding='16px'; document.head.append(Object.assign(document.createElement('style'), { textContent: '.more { display: none !important }' }))`)
      await t.size(760, Math.ceil(await t.eval('document.body.getBoundingClientRect().height')))
      await t.wait(400)
      await t.shot(at(`docs/pictures/${name}-${dark ? 'dark' : 'light'}.png`))
      if (t.errors.length) { console.log(name, t.errors); process.exitCode = 1 }
      await t.close()
    }
  }))
  await b.close()
}
