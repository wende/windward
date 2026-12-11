import { writeSave } from './save.js'
import { shrines, TAU, atan2, hypot, max } from './land.js'
import { wrap, distanceTo } from './journey.js'
const $ = (s) => document.querySelector(s)
export function ui(game, audio) {
  const { p, keys } = game,
    hud = $('#hud'),
    panel = $('dialog'),
    canvas = $('canvas')
  const labels = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  const bearings = []
  for (let i = 0; i < 72; i++) {
    const tick = document.createElement('span')
    tick.className = 'tick'
    if (i % 3 === 0) tick.classList.add('major')
    if (i % 9 === 0) tick.innerHTML = '<b>' + labels[i / 9] + '</b>'
    $('#bearings').append(tick)
    bearings.push({ el: tick, angle: (i * TAU) / 72 })
  }
  shrines.forEach((s, i) => {
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    icon.setAttribute('class', 'icon bearing')
    icon.innerHTML = '<use href="#kite"/>'
    $('#bearings').append(icon)
    bearings.push({ el: icon, i, s })
  })
  let notice = 0,
    moved = 0,
    lastCount = -1
  function confirm(on) {
    $('#confirm').hidden = !on
    $('.actions').hidden = on
  }
  function announce(small, title, body, time = 4) {
    $('#notice small').textContent = small
    $('#notice strong').textContent = title
    $('#notice span').textContent = body
    notice = time
  }
  function update(dt) {
    if (p.speed > 0.3) moved += dt
    $('#controls').style.opacity = moved > 4 ? 0 : 1
    notice = max(0, notice - dt)
    $('#notice').classList.toggle('show', notice > 0)
    $('#edge').classList.toggle('show', p.border)
    if (notice && p.guide >= 0) {
      const meter = $('#notice span')
      const distance = Math.round(distanceTo(p.pos, shrines[p.guide])) + ' m away'
      if (meter.textContent !== distance) meter.textContent = distance
    }
    if (lastCount !== p.found.size) {
      lastCount = p.found.size
      $('#count').textContent = lastCount + ' / ' + shrines.length
      $('#objective').textContent =
        lastCount === 5
          ? 'All five shrines sing. Hold glide and look up to climb. Explore as long as you like.'
          : 'Awaken the five wind shrines. Call the wind to find the nearest one or catch a lift in midair.'
    }
    for (const b of bearings) {
      const angle = b.s ? atan2(b.s.x - p.pos.x, p.pos.z - b.s.z) : b.angle
      const x = 50 + wrap(angle - p.yaw) * 38.2
      b.el.style.visibility = x < 0 || x > 100 ? 'hidden' : 'visible'
      if (x >= 0 && x <= 100) b.el.style.left = x + '%'
      if (b.s) b.el.classList.toggle('found', p.found.has(b.i))
    }
  }
  function event(type, i) {
    if (type === 'found') {
      const all = p.found.size === shrines.length
      writeSave('shrines', [...p.found])
      if (all)
        announce('All five shrines awakened', 'The sky is yours', 'Hold glide and look up to soar freely', 7)
      else announce('Shrine awakened', shrines[i].name, 'Hold glide to ride the rising wind')
      audio.play(all ? 'complete' : 'found')
    } else if (type === 'call') {
      if (i >= 0)
        announce(
          'The wind calls',
          shrines[i].name,
          Math.round(distanceTo(p.pos, shrines[i])) + ' m away',
          2.45,
        )
      else announce('Sunveil Valley', 'The sky is yours', 'All five shrines awakened', 2.5)
      audio.play(type)
    } else audio.play(type)
  }
  function audioButton() {
    const label = audio.muted ? 'Enable sound' : 'Mute sound'
    $('#audio use').setAttribute('href', audio.muted ? '#muted' : '#sound')
    $('#audio').title = label + ' (M)'
    $('#audio').setAttribute('aria-label', label)
  }
  function pause(on) {
    game.release()
    document.body.classList.toggle('paused', on)
    if (on) {
      confirm(false)
      panel.showModal()
    } else {
      panel.close()
      document.activeElement?.blur()
    }
    audio.pause(on)
  }
  function reset(clear) {
    game.home(clear)
    if (clear) writeSave('shrines', null)
    moved = notice = 0
    hud.classList.remove('hidden')
    pause(false)
  }
  $('#audio').onclick = (e) => {
    audio.toggle()
    audioButton()
    e.currentTarget.blur()
  }
  $('#menu').onclick = () => pause(true)
  $('#resume').onclick = () => pause(false)
  panel.oncancel = (e) => {
    e.preventDefault()
    pause(false)
  }
  $('#home').onclick = () => reset(false)
  $('#reset').onclick = () => confirm(true)
  $('#back').onclick = () => confirm(false)
  $('#clear').onclick = () => reset(true)
  audioButton()
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return
    if (panel.open) {
      if (e.code === 'KeyP') pause(false)
      return
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault()
      pause(true)
      return
    }
    if (e.code === 'KeyM') {
      $('#audio').click()
      return
    }
    if (e.code === 'KeyH') {
      hud.classList.toggle('hidden')
      return
    }
    if (e.code === 'KeyF') {
      if (document.fullscreenElement) document.exitFullscreen()
      else document.documentElement.requestFullscreen?.().catch(() => {})
      return
    }
    if (
      ![
        'KeyW',
        'KeyS',
        'KeyA',
        'KeyD',
        'KeyE',
        'ShiftLeft',
        'ShiftRight',
        'Space',
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'PageUp',
        'PageDown',
      ].includes(e.code)
    )
      return
    if (e.target instanceof HTMLButtonElement && e.code === 'Space') return
    e.preventDefault()
    audio.start()
    if (e.code === 'KeyE') game.call()
    keys.add(e.code)
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener('blur', () => game.release())
  let pointer, x0, y0
  canvas.onpointerdown = (e) => {
    if (pointer != null) return
    pointer = e.pointerId
    canvas.setPointerCapture(pointer)
    x0 = e.clientX
    y0 = e.clientY
    audio.start()
  }
  canvas.onpointermove = (e) => {
    if (e.pointerId !== pointer) return
    const scale = 3.35 / max(460, innerWidth)
    game.look((e.clientX - x0) * scale, (e.clientY - y0) * scale * 0.78)
    x0 = e.clientX
    y0 = e.clientY
  }
  canvas.onlostpointercapture = () => {
    pointer = null
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  const stick = $('#stick')
  stick.onpointerdown = (e) => {
    stick.setPointerCapture(e.pointerId)
    audio.start()
    stick.onpointermove(e)
  }
  stick.onpointermove = (e) => {
    if (!stick.hasPointerCapture(e.pointerId)) return
    const r = stick.getBoundingClientRect()
    const dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2
    const k = 1 / max(34, hypot(dx, dy))
    game.steer(dx * k, -dy * k)
    $('#stick span').style.transform = 'translate(' + dx * k * 28 + 'px,' + dy * k * 28 + 'px)'
  }
  stick.onlostpointercapture = () => {
    game.steer(0, 0)
    $('#stick span').style.transform = ''
  }
  $('#glide').onpointerdown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    audio.start()
    keys.add('Space')
  }
  $('#glide').onlostpointercapture = () => keys.delete('Space')
  $('#call').onclick = () => {
    audio.start()
    game.call()
  }
  return {
    event,
    update,
    get paused() {
      return panel.open
    },
    get hidden() {
      return hud.classList.contains('hidden')
    },
  }
}
