import { readSave } from './save.js'
import './style.css'
import * as T from 'three'
import { shrines, ground, min, clamp, atan2, river, width, smooth } from './land.js'
import { shared, paintSky } from './paint.js'
import { meadow } from './meadow.js'
import { traveler } from './traveler.js'
import { peaks, veils } from './mountains.js'
import { terrain, water } from './world.js'
import { groves } from './groves.js'
import { scenery } from './scenery.js'
import { wind } from './wind.js'
import { journey, distanceTo } from './journey.js'
import { sound } from './sound.js'
import { ui } from './interface.js'

const canvas = document.querySelector('#world')
const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(54, 1, 0.15, 4700)
function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.fov = 54 + clamp(1.25 - camera.aspect) * 21
  camera.updateProjectionMatrix()
  const ratio = min(1.75, devicePixelRatio, Math.sqrt(2950000 / (innerWidth * innerHeight)))
  renderer.setPixelRatio(ratio)
  shared.uPixelRatio.value = ratio
  renderer.setSize(innerWidth, innerHeight, false)
}
resize()
addEventListener('resize', resize)
paintSky(scene)
const tiles = terrain(scene)
tiles(0, 0)
peaks(scene)
veils(scene)
const reflect = water(scene)
const vines = []
const solids = scenery(scene, vines)
const woods = groves(scene, solids, vines)
const field = meadow(scene)
field(0, 0)
woods(0, 0)
const animate = traveler(scene),
  air = wind(scene),
  audio = sound()
const progress = readSave('shrines', [])
const saved = Array.isArray(progress) ? progress.filter((i) => Number.isInteger(i) && shrines[i]) : []
const game = journey(camera, solids, (...args) => overlay.event(...args), saved)
const { p } = game
const overlay = ui(game, audio)
function frame(dt) {
  if (overlay.paused) return
  for (let n = dt; n > 1e-8; n -= 1 / 90) game.step(min(n, 1 / 90))
  game.view(dt)
  tiles(p.pos.x, p.pos.z)
  field(p.pos.x, p.pos.z)
  woods(p.pos.x, p.pos.z)
  shared.uHero.value.copy(p.pos)
  shared.uPulse.value.set(p.callOrigin.x, p.callOrigin.y, p.callOrigin.z, p.age < 1.6 ? p.age * 26 : -1)
  shared.uTime.value += dt
  animate(dt, shared.uTime.value, p)
  air(shared.uTime.value, p)
  overlay.update(dt)
  audio.update(dt, p.gliding)
  const bank = Math.abs(p.pos.x - river(p.pos.z)) - width(p.pos.z)
  reflect(
    renderer,
    camera,
    shared.uTime.value,
    (1 - smooth(15, 77, camera.position.y)) * (1 - smooth(31, 83, bank)),
  )
  renderer.render(scene, camera)
}
const round = (x) => +x.toFixed(2)
const xyz = (v) => [v.x, v.y, v.z].map(round)
window.render_game_to_text = () =>
  JSON.stringify({
    mode: overlay.paused ? 'paused' : p.found.size === 5 ? 'free flight' : 'exploring',
    coordinates: 'meters [east, elevation, south], ridge at x=z=0, yaw 0 north, positive clockwise',
    player: {
      position: xyz(p.pos),
      velocity: xyz(p.velocity),
      ground: round(ground(p.pos.x, p.pos.z)),
      onWater: p.onWater,
      grounded: p.grounded,
      gliding: p.gliding,
      rising: p.boost > 0,
      atEdge: p.border,
      heading: round(p.heading),
    },
    camera: { yaw: round(p.yaw), pitch: round(p.pitch) },
    hud: !overlay.hidden,
    muted: audio.muted,
    shrines: shrines.map((s, i) => ({
      name: s.name,
      position: xyz(s),
      distance: Math.round(distanceTo(p.pos, s)),
      bearing: round(atan2(s.x - p.pos.x, p.pos.z - s.z)),
      awake: p.found.has(i),
    })),
    windCall: { ready: p.age >= 1.6, guide: p.age < 4 ? shrines[p.guide]?.name : undefined },
    controls:
      'WASD move, shift run, drag look, arrows turn or move, Space jump / hold glide, E call, Esc pause',
  })
let last = performance.now()
window.advanceTime = (ms) => {
  if (!Number.isFinite(ms)) return
  frame(clamp(ms * 0.001, 0, 60))
  last = performance.now()
}
renderer.setAnimationLoop(() => {
  const now = performance.now()
  frame(clamp((now - last) * 0.001, 0, 0.065))
  last = now
})
