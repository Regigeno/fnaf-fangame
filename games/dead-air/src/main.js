import './style.css'
import { Night, rooms } from './night.js'
import { StationAudio } from './audio.js'

const $ = selector => document.querySelector(selector)
const all = selector => [...document.querySelectorAll(selector)]
const pad = n => String(n).padStart(2, '0')
const audio = new StationAudio()
const app = $('#app')
const dialog = $('#dialog')
const screens = all('.screen')
const menu = all('nav button')
const cameras = all('[data-action=camera]')
const sides = ['West', 'East']
const hints = {
  sol: 'Sol got through. Close the knocking side and wait for the impact to stop before opening it.',
  moth: 'Moth found the signal. Watch CAM 02 until interference falls to zero. The shutters can’t help.',
  power: 'The backup cells ran dry. Reopen each shutter as soon as the hall clears.',
  dawn: 'The morning crew is here. Both hosts are back on set. Neither was plugged in.',
}
let scene = 'menu'
let night, panel, caption, captionUntil, lastFrame
let sceneTime = 0
let lastNoise = 0
let tapeUntil = 0
let selected = 0
let loaded = false
let failure = false
let prefs = { volume: 65, mute: false, captions: true, reduce: matchMedia('(prefers-reduced-motion: reduce)').matches }
try { Object.assign(prefs, JSON.parse(localStorage.getItem('wskt'))) } catch { /* private browsing */ }

$('#controls').innerHTML = sides.map((side, i) => `
  <div class="bank"><span>${side}</span>
    <button data-action="door" data-id="${i}" aria-label="${side} shutter">
      <svg><use href="#door"/></svg><kbd>${'AD'[i]}</kbd><span>Shut</span>
    </button>
    <button data-action="lamp" data-id="${i}" aria-label="${side} light">
      <svg><use href="#lamp"/></svg><kbd>${'QE'[i]}</kbd>Light
    </button>
  </div>`).join('')
const banks = all('.bank')
const doors = all('[data-action=door]')
const lamps = all('[data-action=lamp]')
const halls = all('.hall')

const images = ['sol', 'moth', 'solkill', 'mothkill', 'office/office', 'office/lit', 'office/closed',
  ...rooms.map((_, i) => `feeds/${i + 1}`)].map(file => {
  const img = new Image()
  img.src = `./${file}.webp`
  return img
})
Promise.all(images.map(img => img.decode())).then(() => { loaded = true }).catch(() => { failure = true })

function mix() {
  audio.sync(prefs.mute ? 0 : prefs.volume / 100, dialog.open ? 'paused' : scene, night)
}

function settings() {
  app.classList.toggle('reduced', prefs.reduce)
  $('#volume').value = prefs.volume
  $('#percent').textContent = `${prefs.volume}%`
  $('#reduce').checked = prefs.reduce
  $('#captions').checked = prefs.captions
  const muted = prefs.mute || !prefs.volume
  const label = muted ? 'Enable audio' : 'Mute audio'
  const button = $('[data-action=sound]')
  button.setAttribute('aria-label', label)
  button.title = label + ' (M)'
  button.querySelector('use').setAttribute('href', muted ? '#mute' : '#sound')
  try { localStorage.setItem('wskt', JSON.stringify(prefs)) } catch { /* session only */ }
  mix()
}
settings()
$('#settings').addEventListener('input', ({ target }) => {
  prefs[target.id] = target.type === 'checkbox' ? target.checked : Number(target.value)
  if (target.id === 'volume') prefs.mute = false
  settings()
  audio.play('hover')
})

function show(next) {
  scene = next
  sceneTime = 0
  app.dataset.scene = scene
  app.classList.remove('monitor', 'blackout', 'burst')
  screens.forEach(el => { el.hidden = el.id !== (scene === 'play' ? 'game' : scene) })
  mix()
}

function openPanel(id) {
  panel = id
  $('#panel-title').textContent = { paused: 'Shift paused', help: 'How to play', settings: 'Settings' }[id]
  for (const name of ['paused', 'help', 'settings']) $(`#${name}`).hidden = id !== name
  $('#done').hidden = id === 'paused'
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  if (id === 'paused') $('#paused button').focus()
  mix()
}

function back() {
  if (scene === 'play' && panel !== 'paused') return openPanel('paused')
  dialog.close()
  lastFrame = performance.now()
  mix()
}
dialog.addEventListener('cancel', event => { event.preventDefault(); back() })

function animate(element, name) {
  element.classList.remove(name)
  void element.offsetWidth
  element.classList.add(name)
}

function cue(action, side) {
  audio.play(action, side)
  const place = sides[side]
  const messages = {
    steps: place ? `Heavy steps · ${place} hall` : 'Heavy steps · Check the halls',
    rattle: `${place} shutter rattling`, clear: `${place} hall clear`,
    reveal: `Sol · ${place} door`, flutter: 'Wings in the tape vault',
    screech: 'Shrieking on channel 02', reset: 'Tape vault quiet',
    low: 'Low battery', blackout: 'Power lost',
    hour: night.hour === 2 ? 'Stereo lost · Use lights to locate Sol' : `Station bell · ${night.hour} AM`,
  }
  if (messages[action]) {
    caption = messages[action]
    captionUntil = night.time + (action === 'hour' ? 4 : 2.6)
  }
  if (action === 'monitor' || action === 'tune' ||
    (night.monitor && ['steps', 'knock', 'clear'].includes(action))) animate(app, 'burst')
  if (['ambient', 'knock', 'screech'].includes(action)) animate($('#office'), 'blink')
  mix()
}

function start() {
  night = new Night(cue)
  tapeUntil = 0
  text('#loading', 'Stay alive until 6 AM')
  caption = 'Watch both halls · Check CAM 02 often'
  captionUntil = 6
  show('intro')
  audio.play('start')
}

function finish() {
  const won = night.result === 'dawn'
  $('#end').classList.toggle('dawn', won)
  $('#outcome').textContent = won ? 'Shift complete' : `Signal lost  //  ${night.hour || 12} AM`
  $('#end h2').textContent = won ? '6 AM' : 'Game over'
  $('#end p').textContent = hints[night.result]
  $('#end [data-action=start]').textContent = won ? 'Play again' : 'Retry shift'
  if (won) {
    show('end')
    audio.play('dawn')
  } else {
    $('#scare img').src = night.result === 'moth' ? './mothkill.webp' : './solkill.webp'
    show('scare')
    audio.play('scare')
  }
}

function act(action, index) {
  if (action === 'sound') {
    if (!prefs.volume) { prefs.volume = 65; prefs.mute = false }
    else prefs.mute = !prefs.mute
    settings()
    audio.play('select')
  } else if (action === 'full') {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    else document.documentElement.requestFullscreen?.().catch(() => {})
  } else if (action === 'start') start()
  else if (action === 'back') back()
  else if (action === 'menu') {
    dialog.close()
    show('menu')
    select(0)
  } else if (['help', 'settings', 'pause'].includes(action)) {
    audio.play('select')
    openPanel(action === 'pause' ? 'paused' : action)
  } else if (scene === 'play' && !dialog.open) {
    if (action === 'tape' && night.power && night.time >= tapeUntil) {
      tapeUntil = night.time + 8
      audio.play('tune')
      audio.play('ambient')
    } else night.control(action, index)
    render()
  }
}

function select(index) {
  if (index !== selected) audio.play('hover')
  selected = index
  menu.forEach((b, i) => b.classList.toggle('selected', i === index))
}
menu.forEach((button, index) => {
  button.addEventListener('pointerenter', () => select(index))
  button.addEventListener('focus', () => select(index))
})
if (!document.fullscreenEnabled) $('[data-action=full]').hidden = true
document.addEventListener('pointerdown', () => { audio.unlock(); mix() })
document.addEventListener('click', e => {
  const button = e.target.closest('button')
  if (button) act(button.dataset.action, Number(button.dataset.id))
})
document.addEventListener('keydown', e => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
  audio.unlock()
  mix()
  if (dialog.open) return
  if (e.code === 'KeyM') return act('sound')
  if (e.code === 'KeyF') return act('full')
  if (scene === 'menu') {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      menu[(selected + (e.key === 'ArrowDown' ? 1 : 2)) % 3].focus()
    }
    if (e.key === 'Enter' && !document.activeElement.matches('button')) menu[selected].click()
    return
  }
  if (scene !== 'play') return
  const keys = {
    Escape: ['pause'], KeyP: ['pause'], Space: ['monitor'],
    KeyA: ['door', 0], KeyD: ['door', 1], KeyQ: ['lamp', 0], KeyE: ['lamp', 1],
  }
  const command = keys[e.code] || (/^[1-4]$/.test(e.key) && ['camera', Number(e.key) - 1])
  if (command) {
    e.preventDefault()
    act(...command)
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && scene === 'play' && !dialog.open) openPanel('paused')
  lastFrame = performance.now()
})

function text(selector, value) {
  const el = $(selector)
  if (el.textContent !== value) el.textContent = value
}

function feed() {
  const { camera, solCamera, moth } = night
  const vault = camera === 1
  const room = $('#room')
  const actor = $('#actor')
  const url = `./feeds/${camera + 1}.webp`
  if (room.getAttribute('src') !== url) room.src = url
  cameras.forEach((button, i) => {
    button.setAttribute('aria-pressed', camera === i)
    button.classList.toggle('danger', i === 1 && !vault && moth >= .65)
  })
  actor.hidden = !vault && camera !== solCamera
  if (actor.hidden) return
  const host = vault ? './moth.webp' : './sol.webp'
  if (actor.getAttribute('src') !== host) actor.src = host
  const close = night.moveAt - night.time < 3
  const [left, top, width] = [
    [49, 8, 16.7], [49, 10 - moth * 14, 15.5 + moth ** 2 * 80],
    close ? [48, 7, 35] : [55, 10, 18],
    close ? [50, 7, 35] : [43, 10, 18],
  ][camera]
  actor.style.cssText = `left:${left}%;top:${top}%;width:${width}%;height:${width * 3.45}%`
  if (vault) {
    const percentage = `${Math.ceil(moth * 100)}%`
    text('#tracking span', percentage)
    $('#tracking b').style.width = percentage
  }
}

const tapes = ['Do not air\nTape 08', 'Last show\n09.08.89', 'Mono fault\nUse lights', 'We recorded\nthis tomorrow', 'The audience\nis still here', 'Smile.\nYou’re live.']
const archive = ['Tape 08\n09.08.89', 'Sol went\noff script.', 'He said my\nreal name.', 'I never\ntold him.']

function office() {
  const { sol, side, doors: shut, lamps: lit, moth, hour, time } = night
  for (let i = 0; i < 2; i++) {
    halls[i].classList.toggle('lit', !!lit[i])
    halls[i].classList.toggle('shut', shut[i])
    banks[i].classList.toggle('warn', sol === 'door' && (hour >= 2 && !lit[side] || side === i))
    doors[i].setAttribute('aria-pressed', shut[i])
    text(`.bank:nth-child(${i + 1}) button span`, shut[i] ? 'Open' : 'Shut')
    lamps[i].setAttribute('aria-pressed', !!lit[i])
    lamps[i].disabled = shut[i]
  }
  $('#visitor').hidden = sol !== 'door' || !lit[side]
  $('#visitor').classList.toggle('right', side === 1)
  const haunted = moth > .51 && time >= tapeUntil
  $('#crt').classList.toggle('haunted', haunted)
  const message = time < tapeUntil ? archive[Math.floor(4 - (tapeUntil - time) / 2)] : time % 15 < 5 ? tapes[hour] : ''
  text('#crt span', haunted ? '' : message)
}

function render() {
  const { monitor, camera, hour, power, moth, sol, side, time } = night
  app.classList.toggle('blackout', !power)
  app.classList.toggle('monitor', monitor)
  $('#office').hidden = $('#controls').hidden = monitor
  $('#map').hidden = $('#feed').hidden = !monitor
  $('#tracking').hidden = !monitor || camera !== 1
  text('#channel', monitor ? `CAM ${pad(camera + 1)}` : 'WSKT-TV')
  text('#location', monitor ? rooms[camera] : 'Control room')
  text('#monitor-toggle span', monitor ? 'Office' : 'Cameras')
  text('#clock', `${hour || 12} AM`)
  text('#power strong', `${Math.ceil(power)}%`)
  $('#power').classList.toggle('low', power < 16)
  $('.battery b').style.width = power + '%'
  text('#usage span', '▮'.repeat(power ? Math.ceil(night.drain * 4) : 0))
  let warning = ''
  if (power && moth >= .65 && !(monitor && camera === 1)) warning = 'CAM 02 · Interference'
  if (power && sol === 'door' && prefs.captions) {
    warning = hour < 2 || night.lamps[side] ? `Shut ${sides[side]} shutter` : 'Knocking · Check lights'
  }
  text('#alert', warning)
  text('#caption', prefs.captions && time < captionUntil && !(warning && sol === 'door') ? caption : '')
  if (monitor) feed()
  else office()
}

// Low-resolution moving noise lets the still renders stay sharp even on mobile.
const ctx = $('#snow').getContext('2d', { alpha: false })
const snow = ctx.createImageData(ctx.canvas.width, ctx.canvas.height)
const pixels = new Uint32Array(snow.data.buffer)
for (let i = 0; i < 100; i++) {
  const fleck = document.createElement('b')
  const size = .7 + Math.random() * 2.4
  fleck.style.cssText = `width:${size}px;height:${size}px;left:${Math.random() * 100}%;top:${Math.random() * 110}%;opacity:${Math.random() * .6};animation-delay:-${Math.random() * 14}s`
  $('.dust').append(fleck)
}

function frame(now) {
  requestAnimationFrame(frame)
  if (document.hidden || dialog.open || now - lastFrame < 1000 / 60 - 1) return
  const dt = Math.min(.25, Math.max(0, (now - (lastFrame ?? now)) / 1000))
  lastFrame = now
  sceneTime += dt
  if (scene === 'menu') {
    const seconds = Math.floor(sceneTime)
    text('#counter', [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60, Math.floor(sceneTime * 24) % 24].map(pad).join(':'))
  } else if (scene === 'intro') {
    if (failure) text('#loading', 'Signal unavailable. Reload to reconnect.')
    else if (loaded && sceneTime >= 2.2) {
      show('play')
      render()
      animate(app, 'burst')
    } else if (sceneTime > 2.2) text('#loading', 'Connecting to studio…')
  } else if (scene === 'play') {
    night.tick(dt)
    if (night.result) finish()
    else render()
  } else if (scene === 'scare' && sceneTime > 1.12) {
    show('end')
    animate(app, 'burst')
  }
  if (now - lastNoise > 80) {
    lastNoise = now
    if (scene === 'play') mix()
    if (prefs.reduce) return
    const line = Math.floor(Math.random() * ctx.canvas.height)
    for (let i = 0; i < pixels.length; i++) {
      const bright = Math.abs(line - Math.floor(i / ctx.canvas.width)) < 1
      pixels[i] = 0xff000000 | (Math.random() * (bright ? 255 : 166) | 0) * 0x10101
    }
    ctx.putImageData(snow, 0, 0)
  }
}
requestAnimationFrame(frame)
