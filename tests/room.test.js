import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { chromium } from 'playwright'

let browser, server, base
before(async () => {
  server = spawn('python3', ['-u', '-m', 'http.server', '0', '--bind', '127.0.0.1'])
  const [line] = await once(server.stdout, 'data')
  base = 'http://127.0.0.1:' + line.toString().match(/port (\d+)/)[1]
  const executablePath =
    process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
  browser = await chromium.launch({ executablePath })
})
after(async () => {
  server?.kill()
  await browser?.close()
})

async function visit(t, options = {}, init) {
  const page = await browser.newPage(options)
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  t.after(async () => {
    await page.close()
    assert.deepEqual(errors, [])
  })
  if (init) await init(page)
  await page.goto(base)
  await page.evaluate(() => document.fonts.ready)
  return page
}
for (const [width, height] of [
  [1366, 768],
  [390, 844],
  [320, 568],
  [844, 390],
  [768, 1024],
  [820, 850],
]) {
  test('Navegação e alvos de toque ' + width + ' × ' + height, async (t) => {
    const touch = width < 1000
    const p = await visit(t, { viewport: { width, height }, hasTouch: touch, isMobile: touch })
    const press = (locator) => (touch ? locator.tap() : locator.click())
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    assert.ok(
      await p.evaluate(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0)),
    )
    const controls = await p.evaluate(() =>
      [...document.querySelectorAll('main button')]
        .filter((btn) => {
          const b = btn.getBoundingClientRect()
          return (
            b.left < 0 ||
            b.right > innerWidth ||
            !btn.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
          )
        })
        .map((b) => b.outerHTML),
    )
    assert.deepEqual(controls, [])
    for (const [i, title] of [
      'Larissa Pereira',
      'Projetos',
      'Habilidades',
      'Missões',
      'Contatos',
    ].entries()) {
      await press(p.locator('#nav button').nth(i))
      assert.equal(await p.innerText('#heading'), title)
      if (touch) await p.tap('dialog button')
      else await p.keyboard.press('Escape')
      assert.equal(await p.isVisible('dialog'), false)
    }
    await press(p.locator('#larissa'))
    assert.equal(await p.getAttribute('#larissa', 'data-pose'), 'play')
    await press(p.locator('#nali'))
    await press(p.locator('[data-action=Carinho]'))
    assert.equal(await p.getAttribute('#nali', 'data-pose'), 'blink')
    assert.equal(await p.locator('#Nali .full').count(), 3)
  })
}
test('Interações independentes, interrupção, sono, limite e persistência', async (t) => {
  const p = await visit(t)
  const act = (name) => p.click('[data-action=' + name + ']')
  const pose = (name) => p.getAttribute('#' + name, 'data-pose')
  await act('Alimentar')
  assert.equal(await pose('kenai'), 'eat')
  await act('Dormir')
  await p.click('#nali')
  await act('Brincar')
  assert.equal(await pose('nali'), 'play')
  assert.equal(await pose('kenai'), 'sleep')
  await p.click('#kenai')
  assert.equal(await p.innerText('[data-action=Dormir] span'), 'Acordar')
  await act('Dormir')
  assert.equal(await pose('kenai'), '')
  await act('Brincar')
  assert.equal(await pose('nali'), '')
  await act('Carinho')
  await act('Dormir')
  await p.click('#nali')
  await act('Alimentar')
  await p.waitForFunction(() => document.getElementById('nali').dataset.pose === '')
  assert.equal(await pose('kenai'), 'sleep')
  for (let i = 0; i < 3; i++) await act('Carinho')
  await act('Brincar')
  await p.waitForFunction(() => document.getElementById('nali').dataset.pose === '')
  assert.equal(await p.locator('#effects .particle').count(), 3)
  await p.reload()
  assert.equal(await p.locator('#Nali .full').count(), 5)
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('devroom-hearts'))), {
    Kenai: 10,
    Nali: 10,
  })
})
test('Hora de Recife, transição automática, modo manual, som e chuva', async (t) => {
  const p = await visit(t, {}, (p) => p.clock.install({ time: new Date('2026-02-01T20:59:30Z') }))
  assert.equal(await p.innerText('#clock'), '17:59')
  assert.ok(await p.isVisible('body.day'))
  await p.clock.fastForward(40000)
  assert.equal(await p.innerText('#clock'), '18:00')
  assert.equal(await p.isVisible('body.day'), false)
  await p.click('#theme')
  assert.ok(await p.isVisible('body.day'))
  await p.click('#rain')
  assert.equal(await p.getAttribute('#sound', 'aria-pressed'), 'false')
  await p.click('#sound')
  await p.waitForSelector('#sound[aria-pressed=true]')
  await p.click('#rain')
  await p.click('#rain')
  await p.click('#sound')
  await p.waitForSelector('#sound[aria-pressed=false]')
  await p.reload()
  assert.ok(await p.isVisible('body.day.rainy'))
  await p.click('#auto')
  assert.equal(await p.isVisible('body.day'), false)
})
test('Movimento reduzido e armazenamento indisponível', async (t) => {
  const p = await visit(t, { reducedMotion: 'reduce' }, (p) =>
    p.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('blocked')
        },
      })
    }),
  )
  await p.click('[data-action=Brincar]')
  assert.equal(await p.getAttribute('#kenai', 'data-pose'), 'play')
  await p.click('#rain')
  assert.equal(await p.evaluate(() => document.getAnimations().length), 0)
  await p.click('[data-action=Dormir]')
  assert.equal(await p.getAttribute('#kenai', 'data-pose'), 'sleep')
})
