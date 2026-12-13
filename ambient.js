// The overlays share the artwork's native 1670 × 942 coordinate system.
export function ambient(canvas, reduced) {
  const ctx = canvas.getContext('2d')
  const drops = Array.from({ length: 85 }, () => ({
    x: Math.random() * 220,
    y: Math.random() * 470,
    speed: 320 + Math.random() * 330,
  }))
  const glass = new Path2D(
    'M175 0H282V217L175 205Z M301 0H381V240L301 226Z M175 228L282 241V403L240 445L175 454Z M301 243L381 255V402L340 390L301 360Z',
  )
  let last = -100,
    frame = 0

  function windowRain(t) {
    ctx.save()
    ctx.clip(glass)
    ctx.fillStyle = '#49538375'
    ctx.fillRect(174, 0, 210, 460)
    ctx.strokeStyle = '#d4f2ffbd'
    ctx.lineWidth = 2
    ctx.beginPath()
    for (const drop of drops) {
      const y = (drop.y + t * drop.speed) % 470
      const x = 175 + ((drop.x + 220 - y * 0.13) % 220)
      ctx.moveTo(x, y)
      ctx.lineTo(x + 2, y - drop.speed / 36)
    }
    ctx.stroke()
    ctx.restore()
  }

  function fan(x, y, r, t) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(t * 4.5)
    ctx.fillStyle = '#6836cd68'
    for (let i = 0; i < 7; i++) {
      ctx.rotate((Math.PI * 2) / 7)
      ctx.beginPath()
      ctx.moveTo(0, -6)
      ctx.quadraticCurveTo(-4, -r, 6, -r + 2)
      ctx.lineTo(13, -r + 7)
      ctx.quadraticCurveTo(7, -r + 5, 3, -6)
      ctx.fill()
    }
    ctx.strokeStyle = '#fffaff'
    ctx.shadowBlur = 9
    ctx.shadowColor = '#d08aff'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, 1.5)
    ctx.stroke()
    ctx.restore()
  }

  function draw(ms) {
    frame = 0
    const paused = reduced.matches
    if (!paused && !document.hidden) frame = requestAnimationFrame(draw)
    if (!paused && ms - last < 50) return
    last = ms
    const t = paused ? 0 : ms / 1000
    ctx.clearRect(0, 0, 1670, 942)
    if (document.body.classList.contains('rainy')) windowRain(t)
    ctx.fillStyle = '#201335'
    ctx.fillRect(1066, 409, 59, 26)
    ctx.fillStyle = '#f5e3ff'
    ctx.font = 'bold 19px monospace'
    ctx.fillText(document.getElementById('clock').textContent, 1067, 429, 57)
    if (paused) return
    fan(1319, 331, 25, t)
    for (let i = 0; i < 3; i++) fan(1457, 330 + 49 * i, 22, t + i)

    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.shadowBlur = 20
    ctx.shadowColor = 'hsl(' + (275 + 32 * Math.sin(t * 0.78)) + ' 100% 75%)'
    ctx.fillStyle = '#ffc4ff'
    ctx.globalAlpha = 0.36 + 0.28 * Math.sin(t * 1.5)
    ctx.fillRect(646, 141, 615, 7)
    ctx.fillRect(789, 416, 272, 4)
    ctx.fillRect(1134, 416, 128, 4)
    ctx.fillRect(920, 218, 155, 5)
    ctx.fillStyle = 'hsl(' + (273 + 22 * Math.sin(t * 0.78)) + ' 90% 70%)'
    for (const [x, y] of [
      [1327, 89],
      [1385, 42],
      [1393, 118],
    ]) {
      ctx.beginPath()
      for (let i = 0; i < 6; i++)
        ctx.lineTo(
          x + 35 * Math.cos((i * Math.PI) / 3 - 0.1),
          y + 35 * Math.sin((i * Math.PI) / 3 - 0.1),
        )
      ctx.fill()
    }
    ctx.restore()

    // File selection, code typing and a music visualizer on the three displays.
    ctx.fillStyle = '#9da0ff55'
    ctx.fillRect(746, 228 + (Math.floor(t * 1.25) % 13) * 11, 65, 6)
    const line = Math.floor(t / 1.6) % 6
    const end = 904 + Math.floor((t % 1.6) * 11) * 5
    ctx.fillStyle = '#351f46'
    ctx.fillRect(884, 319, 147, 45)
    for (let i = 0; i <= line; i++) {
      ctx.fillStyle = ['#72e2ed', '#f87dc8', '#ffcc81'][i % 3]
      ctx.fillRect(
        891 + (i % 3) * 8,
        322 + i * 7,
        (i === line ? end : 989 - (i % 2) * 34) - 891 - (i % 3) * 8,
        2,
      )
    }
    if (t % 1 < 0.6) {
      ctx.fillStyle = '#fff'
      ctx.fillRect(end + 2, 320 + line * 7, 2, 6)
    }
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = '#ef99fc'
      ctx.fillRect(1198 + i * 5, 373, 3, -10 - 8 * Math.sin(t * 5 + i * 2))
    }
  }
  function refresh() {
    cancelAnimationFrame(frame)
    last = -100
    draw(performance.now())
  }
  reduced.addEventListener('change', refresh)
  document.addEventListener('visibilitychange', refresh)
  refresh()
  return refresh
}

export function audioControls(button, slider) {
  let context, rain, output
  function mix() {
    if (output) output.gain.setTargetAtTime(slider.valueAsNumber / 100, context.currentTime, 0.015)
  }
  slider.addEventListener('input', mix)
  let enabled = false
  function weather(on) {
    rain?.stop()
    rain = null
    if (!enabled || !on) return
    const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() - 0.5) * 0.13
    rain = context.createBufferSource()
    rain.buffer = buffer
    rain.loop = true
    const filter = context.createBiquadFilter()
    filter.frequency.value = 1250
    rain.connect(filter).connect(output)
    rain.start()
  }
  function play(notes) {
    if (!enabled) return
    notes.forEach((freq, i) => {
      const osc = context.createOscillator()
      const volume = context.createGain()
      const start = context.currentTime + i * 0.105
      osc.frequency.value = freq
      volume.gain.setValueAtTime(0.001, start)
      volume.gain.exponentialRampToValueAtTime(0.065, start + 0.02)
      volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.38)
      osc.connect(volume).connect(output)
      osc.start(start)
      osc.stop(start + 0.4)
    })
  }
  button.onclick = async () => {
    try {
      if (!context) {
        context = new AudioContext()
        output = context.createGain()
        output.gain.value = slider.valueAsNumber / 100
        output.connect(context.destination)
      }
      if (enabled) await context.suspend()
      else await context.resume()
      enabled = !enabled
      button.setAttribute('aria-pressed', enabled)
      slider.parentElement.hidden = !enabled
      weather(document.body.classList.contains('rainy'))
      play([440, 660])
    } catch {
      button.disabled = true
      button.textContent = 'Sem áudio'
    }
  }
  return { play, weather }
}
