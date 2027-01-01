// A headless Chrome driven over the DevTools protocol. Nothing opens on the desktop.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { rm } from 'node:fs/promises'
import { basename, join } from 'node:path'

export const CHROME = process.env.CHROME || { win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe', darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }[process.platform] || 'google-chrome'

// A profile takes some 30 MB, so none may stay behind: not after a check that fails or is stopped, and one that was killed is cleared by the next.
const NAME = 'etch-chrome-', open = new Map(), nap = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
const keys = own => process.platform === 'win32' ? ['Google\\Chrome', 'Microsoft\\Edge'].map(who => ['delete', `HKCU\\Software\\${who}\\PreferenceMACs\\${own}`, '/f']) : [], QUIET = { windowsHide: true, stdio: 'ignore' }
/** Windows holds files for a moment after Chrome has ended, so this tries for up to five seconds. */
async function clear(home, tries = 50) {
  for (let k = 0; k < tries && existsSync(home); k++) { await rm(home, { recursive: true, force: true }).catch(() => { /* still held */ }); if (existsSync(home)) await new Promise(r => setTimeout(r, 100)) }
  if (!existsSync(home)) await Promise.all(keys(basename(home)).map(a => new Promise(r => spawn('reg', a, QUIET).on('exit', r).on('error', r))))
}
/** The same when the process is about to end and nothing can be waited for. */
function clearNow(home, tries = 50) {
  for (let k = 0; k < tries && existsSync(home); k++) { try { rmSync(home, { recursive: true, force: true }) } catch { /* still held */ } if (existsSync(home)) nap(100) }
  if (!existsSync(home)) for (const a of keys(basename(home))) spawnSync('reg', a, QUIET)
}
const alive = pid => { try { process.kill(pid, 0); return true } catch (e) { return e.code === 'EPERM' } }
async function clearLeft() {
  for (const f of readdirSync(tmpdir())) { const m = /^etch-chrome-(\d+)-\w+$/.exec(f); if (m && !alive(+m[1])) await clear(join(tmpdir(), f), 1) }
}
process.on('exit', () => { for (const [home, run] of open) { if (run.exitCode !== null) { /* ended by itself */ } else if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(run.pid), '/t', '/f'], { windowsHide: true, stdio: 'ignore' }); else run.kill('SIGKILL'); clearNow(home) } })
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(1))

export async function browser() {
  if (!open.size) await clearLeft()
  // Chrome keeps signs of a profile in the registry of Windows under the name of its folder, so with a name of its own it leaves a person's alone.
  const home = mkdtempSync(join(tmpdir(), `${NAME}${process.pid}-`)), own = basename(home)
  const run = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${home}`, `--profile-directory=${own}`, '--no-first-run', '--hide-scrollbars', '--force-color-profile=srgb', '--disable-features=IsolateSandboxedIframes,MetricsReporting',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true })
  open.set(home, run)
  const url = await new Promise((done, fail) => {
    let said = ''
    run.stderr.on('data', b => { said += b; const m = /ws:\/\/\S+/.exec(said); if (m) done(m[0]) })
    run.on('exit', () => fail(new Error('Chrome ended: ' + said)))
  })
  const ws = new WebSocket(url), waiting = new Map(), hear = new Set()
  await new Promise(r => (ws.onopen = r))
  let id = 0
  ws.onmessage = e => {
    const m = JSON.parse(e.data)
    if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.fail(new Error(m.error.message)) : w.done(m.result) } else for (const h of hear) h(m)
  }
  const send = (method, params = {}, sessionId) => new Promise((done, fail) => { waiting.set(++id, { done, fail }); ws.send(JSON.stringify({ id, method, params, sessionId })) })

  async function tab(file, { width = 760, height = 900, dark = false, calm = false, touch = false, scale = 1 } = {}) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
    const S = (m, p) => send(m, p, sessionId), errors = []
    hear.add(m => {
      if (m.sessionId !== sessionId) return
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value).join(' '))
      if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text)
    })
    const size = (w, h = height) => S('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: touch })
    const theme = d => S('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: d ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: calm ? 'reduce' : 'no-preference' }] })
    await Promise.all([S('Emulation.setFocusEmulationEnabled', { enabled: true }), S('Page.enable'), S('Runtime.enable'), S('Log.enable'), size(width), theme(dark)])
    if (touch) await S('Emulation.setTouchEmulationEnabled', { enabled: true })
    const loaded = new Promise(done => { const h = m => { if (m.sessionId === sessionId && m.method === 'Page.loadEventFired') { hear.delete(h); done() } }; hear.add(h) })
    await S('Page.navigate', { url: 'file:///' + file.replace(/\\/g, '/') })
    await loaded
    const t = {
      errors, size, theme, send: S,
      wait: ms => new Promise(r => setTimeout(r, ms)),
      /** Runs in the page; `inner` runs it in the app's frame of the fake host. */
      async eval(code) {
        const r = await S('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true })
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
        return r.result.value
      },
      async until(code, what = code, ms = 4000) {
        const end = Date.now() + ms
        while (Date.now() < end) { if (await t.eval(code)) return; await t.wait(20) }
        // On a busy computer this process may have stood still until the time was up, so the page gets one more look.
        await t.wait(250); if (await t.eval(code)) return
        throw new Error('Never happened: ' + what)
      },
      /** What `get` gives once `good` likes it. A slow computer fades a tooltip in long after the page has put it there, so a wait of a fixed length isn't enough. */
      async soon(get, good, what, ms = 4000) {
        const end = Date.now() + ms
        for (;;) { const v = await get(); if (good(v)) return v; if (Date.now() > end) throw new Error(`${what}: ${JSON.stringify(v)}`); await t.wait(20) }
      },
      move: (x, y) => S('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }),
      async click(x, y, held = 0) {
        await t.move(x, y)
        await S('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
        if (held) await t.wait(held)
        await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 })
      },
      /** A real click on the `i`th match: the mouse goes there, presses and lets go as slowly as a hand does, so whatever covers it, moves it or takes its focus counts. `t.within` runs code in the frame it is in. */
      async hit(what, i = 0) {
        const inside = t.within || t.eval
        const look = () => inside(`(()=>{const e=document.querySelectorAll(${JSON.stringify(what)})[${i}];if(!e)return [0,0,'missing'];e.scrollIntoView({block:'nearest',inline:'nearest'});const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,h=document.elementFromPoint(x,y);return [x,y,h&&(e===h||e.contains(h))?'':'covered by '+(h?h.className||h.tagName:'nothing')]})()`)
        const [x, y] = await t.soon(look, r => !r[2], `Can't click ${what}`)
        const [l, u] = t.within ? await t.eval(`(()=>{const r=document.querySelector('iframe').getBoundingClientRect();return [r.left,r.top]})()`) : [0, 0]
        await t.click(x + l, y + u, 120)
      },
      /** Pulls the mouse from one place to another with the button down. */
      async drag([x0, y0], [x1, y1]) {
        const M = (type, x, y, more = {}) => S('Input.dispatchMouseEvent', { type, x, y, button: 'left', ...more })
        await t.move(x0, y0); await M('mousePressed', x0, y0, { clickCount: 1 })
        for (let k = 1; k <= 6; k++) await M('mouseMoved', x0 + (x1 - x0) * k / 6, y0 + (y1 - y0) * k / 6, { buttons: 1 })
        await M('mouseReleased', x1, y1, { clickCount: 1 }); await t.wait(80)
      },
      async press(key, code = key, extra = {}) {
        const vk = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Enter: 13, Escape: 27, Tab: 9 }[key]
        const text = key === 'Enter' ? { text: '\r' } : {}
        await S('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, ...text, ...extra })
        await S('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, ...extra })
      },
      async shot(to) {
        const { data } = await S('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
        writeFileSync(to, Buffer.from(data, 'base64'))
      },
      close: () => send('Target.closeTarget', { targetId }),
    }
    return t
  }
  return {
    tab,
    async close() {
      const gone = new Promise(r => run.on('exit', r))
      send('Browser.close').catch(() => {})
      await gone
      ws.close()
      await clear(home)
      open.delete(home)
    },
  }
}
