import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { journey } from '../src/journey.js'
import { ground, shrines, boundary, worldCenter } from '../src/land.js'

function setup(solids = [], found = []) {
  const events = []
  const camera = new PerspectiveCamera()
  const game = journey(camera, solids, (...event) => events.push(event), found)
  function advance(seconds, ...keys) {
    game.keys.clear()
    keys.forEach((k) => game.keys.add(k))
    const n = Math.ceil(seconds * 90)
    for (let i = 0; i < n; i++) game.step(seconds / n)
    game.view(seconds)
  }
  return { ...game, events, camera, advance }
}

test('Walking follows the terrain, running is faster, and the camera clears the hillside', () => {
  const { p, advance, home, camera } = setup()
  advance(1, 'KeyW')
  const walk = -p.pos.z
  assert.ok(walk > 8 && walk < 11)
  assert.equal(p.pos.y, ground(p.pos.x, p.pos.z))
  home()
  advance(1, 'KeyW', 'ShiftLeft')
  assert.ok(-p.pos.z > walk * 1.5)
  assert.ok(camera.position.y > ground(camera.position.x, camera.position.z))
})

test('Jump, hold to glide, wind call replenishes lift, release to land', () => {
  const { p, advance, call, events } = setup()
  advance(0.08, 'Space', 'KeyW')
  assert.equal(p.grounded, false)
  assert.equal(p.gliding, false)
  advance(2, 'Space', 'KeyW')
  assert.equal(p.gliding, true)
  assert.ok(p.velocity.y < 0)
  call()
  assert.ok(p.velocity.y > 0)
  assert.equal(p.guide, 0)
  call()
  assert.equal(events.filter(([name]) => name === 'call').length, 1)
  advance(4)
  assert.equal(p.grounded, true)
  assert.equal(p.gliding, false)
})

test('Every shrine activates once and the fifth unlocks sustained flight', () => {
  const { p, advance, events, home, nearest } = setup()
  for (const s of shrines) {
    p.pos.set(s.x, s.y, s.z)
    advance(0.05)
    assert.ok(p.boost > 0)
    advance(0.2)
  }
  assert.equal(events.filter(([name]) => name === 'found').length, 5)
  assert.equal(nearest(), -1)
  home()
  advance(5, 'KeyW', 'Space')
  assert.equal(p.found.size, 5)
  assert.ok(p.velocity.y > 0)
  home(true)
  assert.equal(p.found.size, 0)
  assert.equal(nearest(), 0)
})

test('Obstacle collision stops the traveler and the map edge is bounded', () => {
  const { p, advance } = setup([{ x: 0, z: -5, r: 1, y: 50, top: 65 }])
  advance(2, 'KeyW')
  assert.ok(p.pos.z > -4)
  advance(58, 'KeyS', 'ShiftLeft')
  assert.equal(p.border, true)
  assert.ok(Math.hypot(p.pos.x, p.pos.z - worldCenter) <= boundary + 0.0001)
})

test('River crossing supports the traveler and does not erase discoveries', () => {
  const { p, advance, home } = setup([], [0, 3])
  p.pos.set(-24, 0.14, -184)
  advance(0.7, 'KeyW')
  assert.equal(p.onWater, true)
  assert.equal(p.pos.y, 0.14)
  home()
  assert.deepEqual([...p.found], [0, 3])
})
