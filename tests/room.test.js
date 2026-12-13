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
      [...document.querySelectorAll('main button, #exit')]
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

test('Movimento independente, pausa para carinho e digitação', async (t) => {
  const p = await visit(t, {}, async (p) => {
    await p.clock.install({ time: new Date('2026-12-12T22:00:00Z') })
    await p.clock.pauseAt(new Date('2026-12-12T22:00:02Z'))
  })
  const pose = (id) => p.getAttribute('#' + id, 'data-pose')
  await p.click('#work')
  assert.equal(await pose('larissa'), 'reach')
  await p.clock.fastForward(200)
  assert.equal(await pose('larissa'), 'turn')
  assert.ok(await p.isVisible('.behind-chair'))
  await p.clock.fastForward(200)
  assert.equal(await pose('larissa'), 'type')
  const keyboard = p.locator('.desk img')
  assert.ok(await keyboard.isVisible())
  assert.ok(await keyboard.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).b < 0))
  await p.clock.fastForward(180)
  assert.equal(await pose('larissa'), 'key')
  await p.clock.fastForward(200)
  assert.equal(await pose('larissa'), 'tap')
  await p.clock.fastForward(3120)
  assert.equal(await pose('kenai'), 'tail')
  await p.clock.fastForward(1300)
  assert.equal(await pose('larissa'), '')
  assert.equal(await keyboard.isVisible(), false)
  assert.equal(await p.isVisible('.behind-chair'), false)
  await p.clock.fastForward(3400)
  await p.clock.fastForward(1300)
  await p.clock.fastForward(1500)
  await p.clock.runFor(400)
  assert.match(await pose('kenai'), /^step/)
  const x = await p.locator('#kenai').evaluate((el) => el.style.marginLeft)
  assert.ok(parseFloat(x) < 0)
  const cat = await p.locator('#kenai').boundingBox()
  await p.mouse.click(cat.x + cat.width / 2, cat.y + cat.height / 2)
  await p.click('[data-action=Carinho]')
  assert.equal(await pose('kenai'), 'blink')
  await p.clock.fastForward(1000)
  assert.equal(await p.locator('#kenai').evaluate((el) => el.style.marginLeft), x)
  await p.clock.fastForward(5500)
  await p.clock.runFor(400)
  assert.match(await pose('nali'), /^step/)
  assert.ok(await p.locator('#nali').evaluate((el) => parseFloat(el.style.marginLeft) > 0))
})
test('Volume salvo, som desligado na visita seguinte e interface móvel', async (t) => {
  const p = await visit(t, { viewport: { width: 390, height: 844 }, hasTouch: true })
  await p.tap('#sound')
  await p.waitForSelector('#volume')
  await p.locator('#volume').fill('23')
  await p.tap('#rain')
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await p.reload()
  assert.equal(await p.getAttribute('#sound', 'aria-pressed'), 'false')
  await p.tap('#sound')
  await p.waitForSelector('#volume')
  assert.equal(await p.inputValue('#volume'), '23')
})

test('Digitação com movimento reduzido e interrupção pelo aceno', async (t) => {
  const p = await visit(t, {
    reducedMotion: 'reduce',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  })
  await p.tap('#work')
  assert.equal(await p.getAttribute('#larissa', 'data-pose'), 'type')
  assert.ok(await p.isVisible('.desk'))
  assert.equal(await p.evaluate(() => document.getAnimations().length), 0)
  await p.tap('#larissa')
  assert.equal(await p.getAttribute('#larissa', 'data-pose'), 'play')
  assert.equal(await p.isVisible('.desk'), false)
  assert.equal(await p.isVisible('.behind-chair'), false)
})
test('Sair volta ao perfil e preserva o afeto na próxima visita', async (t) => {
  const p = await visit(t)
  const profile = 'https://github.com/laribdlp'
  await p.route(profile, (route) => route.fulfill({ contentType: 'text/html', body: 'Perfil' }))
  await p.click('[data-action=Carinho]')
  const hearts = await p.locator('#Kenai .full').count()
  await p.getByRole('link', { name: /Sair do quarto/ }).click()
  await p.waitForURL(profile)
  await p.goBack()
  assert.equal(await p.locator('#Kenai .full').count(), hearts)
})

test('A cadeira antiga fica coberta e as tatuagens ficam fixas durante as tecladas', async (t) => {
  const p = await visit(t)
  const { covered, ink, fingers } = await p.evaluate(async () => {
    const pixels = async (src, x, y, width, height) => {
      const img = new Image()
      img.src = src
      await img.decode()
      const ctx = document.createElement('canvas').getContext('2d')
      ctx.drawImage(img, -x, -y)
      return Array.from(ctx.getImageData(0, 0, width, height).data)
    }
    const covered = await Promise.all(
      [...document.querySelectorAll('.behind-chair')].map(
        async (img) => (await pixels(img.src, 130, 80, 1, 1))[3] === 255,
      ),
    )
    const frames = ['type', 'key', 'tap'].map((pose) => 'assets/sprites/larissa-' + pose + '.webp')
    const ink = await Promise.all(frames.map((src) => pixels(src, 430, 309, 128, 39)))
    const fingers = await Promise.all(frames.map((src) => pixels(src, 540, 260, 92, 38)))
    return { covered, ink, fingers }
  })
  assert.deepEqual(covered, [true, true])
  assert.deepEqual(ink[0], ink[1])
  assert.deepEqual(ink[0], ink[2])
  assert.notDeepEqual(fingers[0], fingers[1])
  assert.notDeepEqual(fingers[0], fingers[2])
})
