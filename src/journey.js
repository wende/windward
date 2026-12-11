import * as T from 'three'
import {
  ground,
  shrines,
  worldCenter,
  boundary,
  atan2,
  clamp,
  sin,
  cos,
  min,
  max,
  hypot,
  abs,
  mix,
  exp,
} from './land.js'

export const wrap = (a) => atan2(sin(a), cos(a))
const ease = (dt, k) => 1 - exp(-dt * k)
export const distanceTo = (pos, s) => hypot(s.x - pos.x, s.z - pos.z)
const vec3 = () => new T.Vector3()

export function journey(camera, solids, events, found = []) {
  const p = {
    pos: vec3(),
    speed: 0,
    velocity: vec3(),
    callOrigin: vec3(),
    heading: 0,
    grounded: true,
    gliding: false,
    age: 10,
    guide: -1,
    found: new Set(found),
    yaw: 0,
    pitch: 0.066,
    air: 0,
    boost: 0,
    onWater: false,
    border: false,
    walking: 0,
  }
  const keys = new Set()
  let targetYaw = 0,
    targetPitch = 0.066,
    lift = 0,
    proximity = [],
    cx = Infinity,
    cz = Infinity
  let stickX = 0,
    stickY = 0,
    lastHeld = false,
    holdTime = 0,
    zoom = 9.4,
    cameraDist = 9.4
  function nearby() {
    if (hypot(p.pos.x - cx, p.pos.z - cz) > 10) {
      cx = p.pos.x
      cz = p.pos.z
      proximity = solids.filter((o) => hypot(o.x - cx, o.z - cz) < o.r + 36)
    }
  }
  function home(clear = false) {
    keys.clear()
    if (clear) p.found.clear()
    p.pos.set(0, ground(0, 0), 0)
    p.velocity.set(0, 0, 0)
    p.walking = holdTime = 0
    p.heading = targetYaw = p.yaw = p.speed = p.air = p.boost = lift = 0
    p.pitch = targetPitch = 0.066
    p.age = 10
    p.guide = -1
    p.grounded = true
    p.gliding = false
    p.border = false
    p.onWater = false
    zoom = cameraDist = 9.4
    nearby()
    view(1)
  }
  function nearest() {
    let id = -1,
      d = Infinity
    shrines.forEach((s, i) => {
      const r = distanceTo(p.pos, s)
      if (!p.found.has(i) && r < d) {
        d = r
        id = i
      }
    })
    return id
  }
  function call() {
    if (p.age < 1.6) return
    p.guide = nearest()
    p.age = 0
    p.callOrigin.copy(p.pos)
    events('call', p.guide)
    if (!p.grounded) p.velocity.y = max(7.5, p.velocity.y)
  }
  function jump() {
    if (!p.grounded) return
    p.velocity.y = 10.4
    p.grounded = false
    p.air = 0
    events('jump')
  }
  function release() {
    keys.clear()
    stickX = stickY = 0
    lastHeld = false
  }
  function steer(x, y) {
    stickX = x
    stickY = y
  }
  function look(dx, dy) {
    targetYaw += dx
    targetPitch = clamp(targetPitch + dy, -0.23, 1.08)
  }
  function step(dt) {
    const held = keys.has('Space')
    if (held && !lastHeld) jump()
    lastHeld = held
    holdTime = held ? holdTime + dt : 0
    p.age += dt
    p.boost = max(0, p.boost - dt)
    const input = (code) => (keys.has(code) ? 1 : 0)
    targetYaw += (input('ArrowRight') - input('ArrowLeft')) * dt * 1.82
    targetPitch = clamp(targetPitch + (input('PageDown') - input('PageUp')) * dt, -0.23, 1.08)
    p.yaw += wrap(targetYaw - p.yaw) * ease(dt, 16)
    const forward = input('KeyW') + input('ArrowUp') - input('KeyS') - input('ArrowDown') + stickY
    const right = input('KeyD') - input('KeyA') + stickX
    const inputStrength = min(1, hypot(right, forward))
    p.gliding = !p.grounded && held && (holdTime > 0.16 || p.air > 0.2)
    const aim = p.yaw + atan2(right, forward)
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight')
    const pace = p.gliding ? (sprint ? 31 : 23) : sprint ? 17 : 10.4
    const wants = pace * (inputStrength || +p.gliding)
    const v = p.velocity,
      at = p.pos
    const response = ease(dt, p.gliding ? 4.6 : 10)
    v.x = mix(v.x, sin(aim) * wants, response)
    v.z = mix(v.z, -cos(aim) * wants, response)
    p.speed = hypot(v.x, v.z)
    if (p.speed > 0.42) p.heading += wrap(atan2(v.x, -v.z) - p.heading) * ease(dt, 13)
    if (p.grounded) p.walking += p.speed * dt
    at.x += v.x * dt
    at.z += v.z * dt
    const radial = hypot(at.x, at.z - worldCenter)
    p.border = radial > boundary - 11
    if (radial > boundary) {
      at.x *= boundary / radial
      at.z = worldCenter + ((at.z - worldCenter) * boundary) / radial
    }
    nearby()
    let floorY = ground(at.x, at.z)
    for (const o of proximity) {
      if (at.y + 1.6 < o.y) continue
      const dx = at.x - o.x,
        dz = at.z - o.z,
        d = hypot(dx, dz)
      if (d > o.r + 0.28) continue
      if (at.y > o.top - 0.52) {
        floorY = max(floorY, o.top)
      } else {
        const push = (o.r + 0.28 - d) / (d || 1)
        at.x += dx * push
        at.z += dz * push
        floorY = ground(at.x, at.z)
      }
    }
    lift = 0
    for (let i = 0; i < shrines.length; i++) {
      const s = shrines[i],
        d = distanceTo(at, s)
      if (d < 2.22) floorY = max(floorY, s.y + 0.33)
      if (d < 6.4 && !p.found.has(i) && abs(at.y - s.y) < 25) {
        p.found.add(i)
        p.guide = -1
        p.boost = 1.65
        p.air = 0.21
        p.grounded = false
        v.y = 16
        p.callOrigin.copy(at)
        p.age = 0
        events('found', i)
      }
      if (p.found.has(i) && d < 10 && at.y < s.y + 42) lift = 12
    }
    if (p.grounded && at.y > floorY + 0.74) p.grounded = false
    if (!p.grounded) {
      p.air += dt
      if (p.boost > 0) v.y = max(v.y, 12)
      else if (p.gliding) {
        const all = p.found.size === shrines.length
        const rise = all ? clamp((0.14 - targetPitch) * 30, -11, 6) : -2.38
        const up = lift || rise
        v.y = mix(v.y, at.y > 294 ? -3 : up, ease(dt, 2.4))
      } else v.y = max(-41, v.y - 24.65 * dt)
      at.y += v.y * dt
      if (at.y <= floorY && (v.y <= 0 || floorY - at.y > 0.22)) {
        p.grounded = true
        p.gliding = false
        p.air = 0
        events('land')
      }
    }
    if (p.grounded) {
      at.y = floorY
      v.y = 0
    }
    p.onWater = p.grounded && floorY <= 0.15
  }
  function view(dt) {
    // Orbit around the traveler's upper body and pull forward in tight spaces.
    const a = p.yaw,
      at = p.pos
    const auto = clamp(p.speed / 11)
    p.pitch = mix(p.pitch, targetPitch + auto * (p.gliding ? 0.225 : 0.129), ease(dt, 4.2))
    zoom = mix(zoom, p.gliding ? 12.4 : 9.4, ease(dt, 3.8))
    const dx = -sin(a),
      dz = cos(a),
      dy = Math.tan(p.pitch)
    const targetY = at.y + 1.14
    let dist = zoom
    let climb = 0
    for (let i = 1; i <= 9; i++) {
      const r = (i / 9) * zoom,
        px = at.x + dx * r,
        pz = at.z + dz * r
      const extra = (ground(px, pz) + 0.61 - targetY) / r - dy - 0.157
      climb = max(climb, extra)
    }
    const slope = dy + 0.157 + climb
    for (const o of proximity) {
      const vx = o.x - at.x,
        vz = o.z - at.z
      const d = dx * vx + dz * vz,
        cross = abs(dx * vz - dz * vx)
      if (d <= 0 || d > zoom + o.r || cross > o.r + 0.69) continue
      const y = targetY + d * slope
      if (y > o.y - 0.25 && y < o.top + 0.65)
        dist = min(dist, max(2.52, d - Math.sqrt((o.r + 0.69) ** 2 - cross ** 2)))
    }
    cameraDist = min(dist, mix(cameraDist, dist, ease(dt, 6)))
    const D = cameraDist / Math.sqrt(1 + slope * slope * 0.78)
    camera.position.set(at.x + dx * D, targetY + D * slope, at.z + dz * D)
    camera.rotation.order = 'YXZ'
    camera.rotation.set(-Math.atan(slope) + 0.155, -a, 0)
  }
  home()
  return { p, keys, release, home, call, look, steer, step, view, nearest }
}
