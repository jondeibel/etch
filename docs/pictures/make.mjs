// Draws the pictures in the README again, light and dark: `bun docs/pictures/make.mjs [name...]`. The moving one, `plant`, needs ffmpeg.
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { browser } from '../../page/check/chrome.mjs'

const at = p => fileURLToPath(new URL('../../' + p, import.meta.url)).replace(/\\/g, '/')
const spec = name => readFileSync(at(`gallery/made/${name}.etch`), 'utf8')
// These also get a picture as wide as a phone, since GitHub shrinks the wide one until its words are too small.
const PHONE = ['compare']
const PICTURES = {
  jobs: ['gallery/data/us-employment.csv', spec('jobs')],
  ferry: ['gallery/made/ferry.csv', spec('ferry')],
  cellar: ['gallery/made/cellar.csv', spec('cellar')],
  services: ['gallery/made/shop.json', 'services box layers color=team label=name\ncalls arrow size=rps label=rps'],
  login: ['Browser -> API: POST /login\nAPI -> Database: find user by email\nDatabase -> API: user row\nAPI -> API: check password hash\nAPI -> Session store: create session\nSession store -> API: session id\nAPI -> Browser: 200 + cookie', '"What happens when you sign in"\narrow rail label=label'],
  compare: ['bench/sessions.csv', spec('compare')],
  tokens: ['bench/pictures.csv', '"Tokens to write each picture, simplest first"\ndot y=picture x=tokens color="Etch" label=none sort=i where tool=Etch\nbar y=picture x=min(tokens)..max(tokens) color="Others" label=none where tool!=Etch\ndot y=picture x=tokens color="Others" label=none where tool!=Etch and picture=Treemap,Network,"Flame graph"\ndot y=picture x=tokens color="Etch" label=none where tool=Etch'],
  times: ['bench/pictures.csv', 'def Seconds = ms/1000\ndot y=tool x=Seconds color=if(tool="Etch","Etch","Others") label=none tip=picture "Seconds for each picture, one dot each"'],
}

// GitHub's own dark background, so a picture has no box around it.
const onGitHub = page => writeFileSync(page, readFileSync(page, 'utf8').replace('</head>', '<style>@media (prefers-color-scheme: dark) { :root { --color-background-primary: #0d1117 } }</style></head>'))

/** The day at the pumped storage plant, light and dark: every moment in the data as it stands, 6 minutes apart. With every second one the wheel would turn half a blade a picture and seem to run backwards. */
async function film(b) {
  const page = at('out/pictures/plant.html')
  const run = spawnSync(at('out/etch.exe'), [at('gallery/made/plant.csv'), spec('plant'), '-o', page, '--replace'], { encoding: 'utf8' })
  console.log(`== plant\n${run.stdout}${run.stderr}`)
  if (run.status) { process.exitCode = 1; return }
  onGitHub(page)
  await Promise.all(['light', 'dark'].map(async look => {
    const shots = at(`out/pictures/plant-${look}`)
    rmSync(shots, { recursive: true, force: true }); mkdirSync(shots, { recursive: true })
    const t = await b.tab(page, { width: 720, height: 600, dark: look === 'dark', calm: true, scale: 1 })
    await t.eval(`document.body.style.padding='16px'; document.head.append(Object.assign(document.createElement('style'), { textContent: '.more, .player { display: none !important }' }))`)
    await t.size(720, Math.ceil(await t.eval('document.body.getBoundingClientRect().height') / 2) * 2)
    const moments = await t.eval(`+document.querySelector('input.track').max`)
    for (let k = 0; k <= moments; k++) {
      await t.eval(`(()=>{const r=document.querySelector('input.track');r.value=${k};r.dispatchEvent(new Event('input',{bubbles:true}))})()`)
      await t.wait(60)
      await t.shot(`${shots}/${String(k).padStart(3, '0')}.png`)
    }
    if (t.errors.length) { console.log('plant', t.errors); process.exitCode = 1 }
    await t.close()
    const gif = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '100/7', '-i', `${shots}/%03d.png`, '-vf', 'split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', at(`docs/pictures/plant-${look}.gif`)], { encoding: 'utf8' })
    if (gif.status !== 0) { console.log('plant', gif.error?.message ?? gif.stderr); process.exitCode = 1 }
  }))
}

if (import.meta.main) {
  mkdirSync(at('out/pictures'), { recursive: true })
  const b = await browser()
  const names = Object.keys(PICTURES).filter(name => process.argv.length < 3 || process.argv.includes(name))
  await Promise.all(names.flatMap(name => [[name, 760], ...(PHONE.includes(name) ? [[`${name}-phone`, 390]] : [])].map(async ([out, width]) => {
    const [data, spec] = PICTURES[name], page = at(`out/pictures/${out}.html`)
    const run = spawnSync(at('out/etch.exe'), [data.includes('->') ? data : at(data), spec, '-o', page, '--replace'], { encoding: 'utf8' })
    console.log(`== ${out}\n${run.stdout}${run.stderr}`)
    if (run.status) { process.exitCode = 1; return }
    onGitHub(page)
    for (const dark of [false, true]) {
      const t = await b.tab(page, { width, height: 600, dark, calm: true, scale: 2, touch: width < 500 })
      // The buttons under a picture do nothing in a still one.
      await t.eval(`document.body.style.padding='16px'; document.head.append(Object.assign(document.createElement('style'), { textContent: '.more { display: none !important }' }))`)
      await t.size(width, Math.ceil(await t.eval('document.body.getBoundingClientRect().height')))
      await t.wait(400)
      await t.shot(at(`docs/pictures/${out}-${dark ? 'dark' : 'light'}.png`))
      if (t.errors.length) { console.log(out, t.errors); process.exitCode = 1 }
      await t.close()
    }
  })))
  if (process.argv.length < 3 || process.argv.includes('plant')) await film(b)
  await b.close()
}
