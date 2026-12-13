import { ambient, audioControls } from './ambient.js'

const $ = (id) => document.getElementById(id)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const volume = $('volume')
const savedVolume = load('devroom-volume', 60)
if (Number.isFinite(savedVolume)) volume.value = savedVolume
volume.addEventListener('input', () => save('devroom-volume', volume.valueAsNumber))
const sound = audioControls($('sound'), volume)
function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}
function save(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    /* The current session still works with storage disabled. */
  }
}
let clearStatus
function say(text) {
  $('status').textContent = text
  clearTimeout(clearStatus)
  clearStatus = setTimeout(() => ($('status').textContent = ''), 2600)
}

const locale = (options) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Recife', ...options })
const time = locale({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const date = locale({ weekday: 'short', day: 'numeric' })
const weekday = locale({ weekday: 'long' })
const capitalize = (str) => str[0].toUpperCase() + str.slice(1)
let mode = load('devroom-theme', 'auto')
if (!['auto', 'day', 'night'].includes(mode)) mode = 'auto'
function updateClock() {
  const now = new Date()
  const value = time.format(now)
  const hour = Number(value.slice(0, 2))
  const day = mode === 'auto' ? hour >= 6 && hour < 18 : mode === 'day'
  $('date').textContent = capitalize(date.format(now).replace('.', ''))
  $('weekday').textContent = capitalize(weekday.format(now))
  $('clock').textContent = value
  $('clock').dateTime = value
  $('clock').title = 'Recife · ' + locale({ dateStyle: 'long' }).format(now)
  document.body.classList.toggle('day', day)
  for (const icon of document.querySelectorAll('#theme use,#auto use'))
    icon.setAttribute('href', day ? '#sun' : '#moon')
  $('theme').title = day ? 'Mudar para noite' : 'Mudar para dia'
  $('auto').setAttribute('aria-pressed', mode === 'auto')
}
updateClock()
const refresh = ambient($('ambient'), reduced)
setInterval(() => {
  updateClock()
  if (reduced.matches) refresh()
}, 10000)
function setMode(value) {
  mode = value
  save('devroom-theme', mode)
  updateClock()
  say(mode === 'auto' ? 'Ciclo automático · Recife' : mode === 'day' ? 'Modo dia' : 'Modo noite')
}
const manual = () => (document.body.classList.contains('day') ? 'day' : 'night')
$('theme').onclick = () => setMode(manual() === 'day' ? 'night' : 'day')
$('auto').onclick = () => setMode(mode === 'auto' ? manual() : 'auto')
function setRain(on) {
  document.body.classList.toggle('rainy', on)
  $('rain').setAttribute('aria-pressed', on)
  sound.weather(on)
  refresh()
}
setRain(load('devroom-rain', false) === true)
$('rain').onclick = () => {
  const on = !document.body.classList.contains('rainy')
  save('devroom-rain', on)
  setRain(on)
}

// Each sprite has an independent pose and blink schedule.
const names = ['Kenai', 'Nali']
const actors = {}
const frames = []
const codingPoses = ['reach', 'turn', 'type', 'key', 'tap']
function sprite(name, pose = '') {
  return 'assets/sprites/' + name.toLowerCase() + (pose ? '-' + pose : '') + '.webp'
}
for (const name of ['Larissa', ...names]) {
  const node = $(name.toLowerCase())
  const img = node.querySelector('img')
  const poses =
    name === 'Larissa'
      ? ['play', 'blink', ...codingPoses]
      : ['play', 'blink', 'eat', 'sleep', 'tail', 'step0', 'step1', 'step2', 'step3']
  for (const pose of [...poses, 'happy']) {
    const preload = new Image()
    preload.src = sprite(name, pose)
    frames.push(preload)
  }
  const actor = (actors[name] = { node, img, pose: '', timers: [], offset: 0 })
  function blink() {
    if (!document.hidden && !reduced.matches && !actor.pose) {
      img.src = sprite(name, 'blink')
      setTimeout(
        () => {
          if (!actor.pose) img.src = sprite(name)
        },
        name === 'Larissa' ? 150 : 335,
      )
    }
    setTimeout(blink, 3200 + Math.random() * 5300)
  }
  setTimeout(blink, 1800 + Math.random() * 4000)
}
function breathe() {
  for (const [i, { img }] of Object.values(actors).entries()) {
    img.getAnimations().forEach((animation) => animation.cancel())
    if (!reduced.matches)
      img.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-.68%)' }], {
        duration: 1900 + i * 275,
        iterations: Infinity,
        direction: 'alternate',
        easing: 'ease-in-out',
      })
  }
}
breathe()
reduced.addEventListener('change', breathe)
function pose(name, frame) {
  const actor = actors[name]
  actor.pose = frame
  actor.img.src = sprite(name, frame)
  actor.node.dataset.pose = frame
  if (name === 'Larissa') {
    const coding = codingPoses.includes(frame)
    actor.node.classList.toggle('typing', coding)
    $('room').classList.toggle('at-desk', coding && frame !== 'reach')
  }
}
function later(name, delay, callback) {
  actors[name].timers.push(setTimeout(callback, delay))
}
function reset(name) {
  const actor = actors[name]
  cancelAnimationFrame(actor.walk)
  actor.node.classList.remove('leftward')
  actor.timers.forEach(clearTimeout)
  actor.timers = []
  actor.node.getAnimations().forEach((a) => a.cancel())
  for (const item of $('effects').querySelectorAll('[data-owner="' + name + '"]')) item.remove()
  pose(name, '')
}
const dialog = document.querySelector('dialog')
const nav = document.querySelectorAll('#nav button')
function openPage(index) {
  const page = $('pages').content.children[index].cloneNode(true)
  page.querySelector('h2').id = 'heading'
  $('panel').replaceChildren(page)
  nav[index].setAttribute('aria-expanded', 'true')
  dialog.showModal()
  sound.play([523, 784])
}
nav.forEach((button, i) => {
  button.setAttribute('aria-haspopup', 'dialog')
  button.setAttribute('aria-expanded', 'false')
  button.onclick = () => openPage(i)
})
dialog.onclose = () => nav.forEach((button) => button.setAttribute('aria-expanded', 'false'))
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close()
}
$('larissa').onclick = () => {
  reset('Larissa')
  pose('Larissa', 'play')
  sound.play([392, 523, 659])
  say('Oi! Eu sou a Larissa.')
  if (!reduced.matches) later('Larissa', 1100, () => pose('Larissa', 'happy'))
  later('Larissa', 1650, () => pose('Larissa', ''))
}

let pet = 'Kenai'
const hearts = load('devroom-hearts', {})
const levels = {}
for (const name of names)
  levels[name] = Number.isInteger(hearts[name]) ? Math.min(10, Math.max(0, hearts[name])) : 5
function render() {
  for (const name of names) {
    const meter = $(name)
    meter.replaceChildren()
    meter.setAttribute('aria-label', levels[name] + ' de 10 pontos de afeto')
    meter.setAttribute('role', 'img')
    for (let i = 0; i < 5; i++) {
      const heart = document.createElement('i')
      heart.className =
        levels[name] >= 2 * i + 2 ? 'full' : levels[name] === 2 * i + 1 ? 'half' : ''
      meter.append(heart)
    }
  }
  for (const button of document.querySelectorAll('[data-pet]')) {
    button.setAttribute('aria-pressed', button.dataset.pet === pet)
  }
  document.querySelector('[data-action=Dormir] span').textContent =
    actors[pet].pose === 'sleep' ? 'Acordar' : 'Dormir'
}
document.querySelectorAll('[data-pet]').forEach((button) => {
  button.onclick = () => {
    pet = button.dataset.pet
    if (actors[pet].pose.startsWith('step')) reset(pet)
    render()
    say(
      pet +
        (actors[pet].pose === 'sleep'
          ? ' está dormindo.'
          : pet === 'Kenai'
            ? ' selecionado.'
            : ' selecionada.'),
    )
    sound.play(pet === 'Kenai' ? [392, 494] : [523, 659])
  }
})
render()

function float(name, type, count) {
  for (let i = 0; i < (reduced.matches ? 1 : count); i++) {
    const el = document.createElement(type === 'love' ? 'img' : 'span')
    if (type === 'love') el.src = 'assets/heart.svg'
    else el.textContent = 'Z'
    el.className = 'particle'
    el.dataset.owner = name
    el.style.left = (name === 'Kenai' ? 31 : 64) + actors[name].offset + (i - 1) * 2.3 + '%'
    el.style.top = type === 'love' ? '65%' : '70%'
    $('effects').append(el)
    if (!reduced.matches)
      el.animate(
        [
          { opacity: 0, transform: 'translateY(0)' },
          { opacity: 1, offset: 0.18 },
          { opacity: 0, transform: 'translateY(-240%)' },
        ],
        {
          duration: 1650,
          delay: 280 * i,
          iterations: type === 'love' ? 1 : Infinity,
          fill: 'both',
        },
      )
    if (type === 'love') later(name, 2400, () => el.remove())
  }
}
let playing
function playBall(name) {
  const ball = $('yarn')
  const start = (name === 'Kenai' ? 39 : 55) + actors[name].offset
  const end = (name === 'Kenai' ? 49 : 44) + actors[name].offset
  playing = name
  if (!reduced.matches) {
    ball.animate(
      [
        { left: start + '%', top: '73%', transform: 'rotate(0turn)' },
        { left: end + '%', top: '62%', transform: 'rotate(.8turn)', offset: 0.32 },
        { left: end + 1 + '%', top: '84%', transform: 'rotate(1.4turn)', offset: 0.65 },
        { left: end + '%', top: '78%', transform: 'rotate(1.6turn)', offset: 0.82 },
        { left: start + '%', top: '73%', transform: 'rotate(2turn)' },
      ],
      { duration: 1200, iterations: 3, easing: 'ease-in-out' },
    )
    for (const t of [380, 1580, 2780]) later(name, t, () => pose(name, 'happy'))
    for (const t of [1130, 2330]) later(name, t, () => pose(name, 'play'))
  } else {
    ball.style.left = start + '%'
    ball.style.top = '73%'
  }
  later(name, 3600, () => {
    playing = null
    ball.style.left = ''
    ball.style.top = ''
    pose(name, '')
  })
}
const actions = {
  Carinho: [' está ronronando!', [440, 554, 659]],
  Alimentar: [' recebeu um petisco!', [330, 392, 330]],
  Brincar: [' está brincando!', [523, 784, 659, 880]],
  Dormir: [' está descansando.', [440, 330, 262]],
}
function interact(name, action) {
  const waking = action === 'Dormir' && actors[name].pose === 'sleep'
  if (playing && (playing === name || action === 'Brincar')) {
    reset(playing)
    $('yarn')
      .getAnimations()
      .forEach((a) => a.cancel())
    $('yarn').style.left = ''
    $('yarn').style.top = ''
    playing = null
  }
  reset(name)
  if (waking) {
    say(name + ' acordou!')
    sound.play([392, 523])
    render()
    return
  }
  const [message, notes] = actions[action]
  say(name + message)
  sound.play(notes)
  levels[name] = Math.min(10, levels[name] + 1)
  save('devroom-hearts', levels)
  if (!reduced.matches)
    $(name).animate([{ scale: 1 }, { scale: 1.14 }, { scale: 1 }], { duration: 420 })
  if (action === 'Dormir') {
    pose(name, 'sleep')
    float(name, 'sleep', 3)
  } else if (action === 'Brincar') {
    pose(name, 'play')
    playBall(name)
    if (!actors.Larissa.pose && !reduced.matches) {
      reset('Larissa')
      pose('Larissa', 'happy')
      later('Larissa', 1350, () => pose('Larissa', ''))
    }
  } else if (action === 'Carinho') {
    pose(name, 'blink')
    float(name, 'love', 3)
    if (!reduced.matches)
      actors[name].node.animate(
        [{ rotate: '0deg' }, { rotate: name === 'Nali' ? '2deg' : '-2deg' }, { rotate: '0deg' }],
        { duration: 1000, iterations: 2 },
      )
    later(name, 2200, () => pose(name, ''))
  } else {
    pose(name, 'eat')
    if (!reduced.matches)
      actors[name].node.animate([{ translate: '0' }, { translate: '0 1.3%' }, { translate: '0' }], {
        duration: 590,
        iterations: 5,
      })
    later(name, 3150, () => pose(name, ''))
  }
  render()
}
for (const button of document.querySelectorAll('[data-action]')) {
  button.onclick = () => interact(pet, button.dataset.action)
}

// Chair, keyboard and hands share one timeline so a greeting can interrupt them together.
function typeCode() {
  if (actors.Larissa.node.classList.contains('typing')) return
  reset('Larissa')
  const show = (delay, frame) => later('Larissa', delay, () => pose('Larissa', frame))
  if (reduced.matches) {
    pose('Larissa', 'type')
  } else {
    pose('Larissa', 'reach')
    show(180, 'turn')
    show(360, 'type')
    const beats = [540, 740, 920, 1100, 1530, 1720, 1980, 2200, 2370, 2840, 3060, 3270, 3450, 3660]
    beats.forEach((beat, i) => {
      show(beat, i % 2 ? 'tap' : 'key')
      show(beat + 105, 'type')
    })
    show(3840, 'turn')
    show(4020, 'reach')
  }
  show(4200, '')
}
$('work').onclick = () => {
  typeCode()
  say('Programando...')
  sound.play([523, 659, 784])
}

// Distances are percentages of the room, independent of screen size.
// If selected mid-stride, a cat stops where it is and can play there.
function stroll(name) {
  reset(name)
  const actor = actors[name]
  const origin = actor.offset
  const destination = origin === 0 ? (name === 'Kenai' ? -12 : 15) : 0
  const duration = 1800 + Math.abs(destination - origin) * 30
  const start = performance.now()
  actor.node.classList.toggle('leftward', destination < origin)
  function stride(now) {
    const t = Math.min(1, (now - start) / duration)
    actor.offset = origin + (destination - origin) * t
    actor.node.style.marginLeft = actor.offset + '%'
    if (t === 1) {
      actor.node.classList.remove('leftward')
      pose(name, '')
      return
    }
    const step = 'step' + (Math.floor(t * 12) % 4)
    if (actor.pose !== step) pose(name, step)
    actor.walk = requestAnimationFrame(stride)
  }
  stride(start)
}
function idle(name, delay, repeat, callback) {
  function run() {
    if (
      !reduced.matches &&
      !document.hidden &&
      !dialog.open &&
      !actors[name].pose &&
      !actors[name].node.matches(':focus-visible,:hover')
    )
      callback()
    setTimeout(run, repeat)
  }
  setTimeout(run, delay)
}
idle('Larissa', 5800, 19200, typeCode)
names.forEach((name, i) => {
  idle(name, 3800 + i * 4600, 12800 + i * 900, () => {
    reset(name)
    pose(name, 'tail')
    later(name, 1050, () => pose(name, ''))
  })
  idle(name, 11300 + i * 6700, 17600 + i * 2400, () => stroll(name))
})
reduced.addEventListener('change', () => {
  if (reduced.matches) {
    for (const [name, actor] of Object.entries(actors)) {
      if (
        actor.pose.startsWith('step') ||
        actor.pose === 'tail' ||
        actor.node.classList.contains('typing')
      )
        reset(name)
    }
    for (const animation of $('room').getAnimations({ subtree: true })) animation.cancel()
  }
})
