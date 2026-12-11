export const { sin, cos, abs, sqrt, min, max, exp, PI, atan2, hypot, pow, floor } = Math
export const TAU = 2 * PI
export const clamp = (x, a = 0, b = 1) => max(a, min(b, x))
export const mix = (a, b, t) => a + (b - a) * t
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export function random(seed) {
  let s = seed | 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0
    return (s >>> 0) / 4294967296
  }
}
const rng = random(8421)
const values = Float32Array.from({ length: 65536 }, () => rng() * 2 - 1)
export function noise(x, z) {
  let i = floor(x),
    j = floor(z),
    u = x - i,
    v = z - j
  u *= u * (3 - 2 * u)
  v *= v * (3 - 2 * v)
  let a = i & 255,
    b = (i + 1) & 255,
    c = (j & 255) << 8,
    d = ((j + 1) & 255) << 8
  return mix(mix(values[a + c], values[b + c], u), mix(values[a + d], values[b + d], u), v)
}

export const shrines = [
  { x: -26, z: -78, name: 'Larkspur Rise' },
  { x: 244, z: -234, name: 'The High Aqueduct' },
  { x: -292, z: -326, name: 'Copperwood' },
  { x: -132, z: -615, name: 'The Crown of Mist' },
  { x: 324, z: 139, name: 'Sunfall Tor' },
]
export const worldCenter = -220,
  boundary = 865
export function river(z) {
  return 31 + sin(0.013 * z + 0.9) * 69 + sin(0.026 * z - 0.8) * 33 + sin(0.055 * z) * 7
}
export function width(z) {
  return 21 + 26 * exp(-(((z + 225) / 83) ** 2)) + 9 * cos(0.033 * z) + 13 * exp(-(((z - 220) / 135) ** 2))
}
export function trail(z) {
  return 1.65 * sin(z * 0.206) + 0.35 * sin(0.54 * z) + z * 0.155 - 16 * smooth(22, 70, -z)
}
function mound(x, z, rx, rz) {
  return exp(-((x / rx) ** 2 + (z / rz) ** 2))
}
export function height(x, z) {
  const d = abs(x - river(z)) - width(z) + 3 * noise(x * 0.04, z * 0.045)
  const coast = smooth(-8, 135, d)
  const h =
    21 +
    21 * noise(x * 0.009 + 11, z * 0.009) +
    13 * noise(x * 0.019, z * 0.015) +
    6 * noise(x * 0.034, z * 0.041) +
    2.4 * noise(x * 0.077, z * 0.066)
  let base = (h + 17 * noise(x * 0.003, z * 0.004)) * coast - 4 + smooth(-10, 6, d) * 5.5
  base +=
    coast *
    (66 * mound(x + 290, z + 305, 126, 180) +
      65 * mound(x - 330, z + 287, 165, 136) +
      64 * mound(x - 330, z - 129, 160, 129) +
      120 * mound(x + 110, z + 625, 180, 111))
  base +=
    smooth(465, 1040, hypot(x, z - worldCenter)) *
    (140 +
      86 * noise(x * 0.007, z * 0.008) +
      36 * noise(x * 0.02, z * 0.02) +
      9 * noise(x * 0.068, z * 0.068))
  // The starting ridge is a shelf above the river, steep on its eastern flank.
  const prom =
    56 +
    0.095 * z +
    0.055 * x +
    3 * sin(0.048 * x + 0.072 * z) +
    2.5 * sin(0.084 * x - 0.018 * z) +
    3 * noise(x * 0.05, z * 0.04) +
    1.2 * noise(x * 0.11, z * 0.13)
  const ridge = 1 - smooth(0.34, 1.19, hypot((x + 12) / 92, (z - 4) / (z > 0 ? 116 : 118)))
  base = mix(base, prom, ridge)
  base -= ridge * smooth(-4, 72, -z) * 34
  base += mound(x + 32, z + 78, 23, 26) * 26
  base += 32 * mound(x - 60, z + 73, 38, 33)
  const shelf = 1 - smooth(4, 17, hypot(x, z * 0.95))
  return (
    mix(base, 56 + 0.085 * z + 0.035 * x + 0.45 * noise(x * 0.25, z * 0.18), shelf) +
    (0.41 * noise(x * 0.36, z * 0.34) + 0.17 * noise(x * 0.71, z * 0.64)) * (1 - shelf * 0.8)
  )
}
export const ground = (x, z) => max(height(x, z), 0.14)
for (const s of shrines) s.y = ground(s.x, s.z)
