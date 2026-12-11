import { TAU, sin, cos, abs, max, smooth, noise, random } from './land.js'

// Azimuth, distance from the valley, relief, left and right slope, spur skew.
// Group summits into massifs with deep passes in between.
const summits = [
  [-0.74, 2400, 352, 1, 0.67, -0.5],
  [-0.56, 2260, 290, 1.17, 0.55, 0.46],
  [-0.235, 2540, 318, 0.52, 1.25, 0.28],
  [-0.129, 2190, 256, 1.09, 0.84, -0.38],
  [-0.054, 2270, 301, 0.84, 1.26, 0.27],
  [0.062, 2170, 591, 1.43, 1.18, 0.28],
  [0.184, 2370, 365, 1.27, 0.71, -0.48],
  [0.248, 2270, 317, 1.1, 0.79, 0.2],
  [0.362, 2520, 282, 1.16, 0.53, 0.54],
  [0.735, 2260, 337, 0.78, 1.31, 0.14],
]
const rand = random(819)
for (let a = 0.87; a < TAU - 0.84; a += 0.1 + rand() * 0.22) {
  summits.push([
    a,
    1960 + rand() * 530,
    178 + rand() * 315,
    0.64 + rand() * 0.84,
    0.55 + rand() * 0.86,
    rand() - 0.5,
  ])
}
const profiles = summits.map(([a, r, h, left, right, skew]) => ({
  nx: sin(a),
  nz: -cos(a),
  r,
  h,
  left,
  right,
  skew,
}))

// A warped height field, including the back slopes. Ridges split into smaller
// spurs down the face, so the profile and the shadows change with the view.
function elevation(x, z, near) {
  const dist = Math.hypot(x, z)
  const u = x + 53 * noise(x * 0.004, z * 0.004) + 20 * noise(x * 0.013, z * 0.012)
  const v = z + 44 * noise(x * 0.005 + 121, z * 0.005) + 21 * noise(x * 0.017, z * 0.017)
  let relief = 0
  for (const p of near) {
    const along = p.r - u * p.nx - v * p.nz
    const across = -u * p.nz + v * p.nx - along * p.skew
    const side = across * (across < 0 ? p.left : p.right)
    const rise = abs(along) * (along > 0 ? 0.77 : 1.04)
    const drop = max(abs(side), rise) * 0.66 + (abs(side) + rise) * 0.34
    relief = max(relief, p.h - drop)
  }
  const ridge = (a, b) => 0.52 - abs(noise(a, b))
  const broken =
    124 * ridge(u * 0.006, v * 0.006) +
    70 * ridge(u * 0.0125 - 47, v * 0.0125) +
    34 * ridge(x * 0.026, z * 0.026) +
    16 * ridge(u * 0.053, v * 0.053)
  const shoulder = 138 + noise(x * 0.003, z * 0.003) * 86 + noise(u * 0.008, v * 0.008) * 48
  const apron = smooth(1010, 1480, dist) * (1 - smooth(2420, 2790, dist))
  return -55 + apron * (93 + shoulder * 0.82 + relief + broken * (0.62 + 0.23 * smooth(0, 320, relief)))
}

// Bake sunlight into the mesh. Project each vertex along the sun's azimuth
// into narrow strips and sweep the maximum occluder height towards the east.
function sunlight(pos, outerRadius) {
  // Include both neighbouring strips even at the farthest rotated vertex.
  const half = Math.ceil((outerRadius * Math.hypot(1, 0.31)) / 8) + 2
  const stride = half * 2
  const heights = new Float32Array(stride * stride).fill(-1e4)
  const exposure = new Float32Array(pos.length / 3)
  const slot = (x, z) =>
    Math.round((x + 0.31 * z) / 8) + half + stride * (half + Math.round((z - 0.31 * x) / 8))
  for (let i = 0; i < pos.length; i += 3) {
    const k = slot(pos[i], pos[i + 2])
    heights[k] = max(heights[k], pos[i + 1])
  }
  for (let z = 0; z < stride; z++) {
    for (let i = z * stride + 1; i < (z + 1) * stride; i++) heights[i] = max(heights[i], heights[i - 1] - 4.5)
  }
  for (let i = 0; i < pos.length; i += 3) {
    const k = slot(pos[i], pos[i + 2])
    const blocker = max(heights[k], heights[k - stride] - 9, heights[k + stride] - 9)
    exposure[i / 3] = 1 - smooth(1, 38, blocker - pos[i + 1])
  }
  return exposure
}

export function mountainRange() {
  const sectors = 40,
    cols = 64,
    rows = 170,
    n = sectors * cols
  const pos = new Float32Array(n * (rows + 1) * 3)
  const idx = new Uint32Array(n * rows * 6)
  const inner = 1010,
    step = 10.5
  for (let i = 0; i < n; i++) {
    const a = (TAU * i) / n
    const sx = sin(a),
      sz = -cos(a)
    const near = profiles.filter((p) => p.nx * sx + p.nz * sz > 0.71)
    const next = (i + 1) % n
    for (let j = 0; j <= rows; j++) {
      const radius = inner + step * j
      const x = radius * sx,
        z = radius * sz
      const id = i * (rows + 1) + j,
        b = next * (rows + 1) + j
      pos[id * 3] = x
      pos[id * 3 + 1] = elevation(x, z, near)
      pos[id * 3 + 2] = z
      if (j < rows) {
        const offset = (i * rows + j) * 6
        idx[offset] = id
        idx[offset + 1] = b
        idx[offset + 2] = id + 1
        idx[offset + 3] = b
        idx[offset + 4] = b + 1
        idx[offset + 5] = id + 1
      }
    }
  }
  return { pos, idx, exposure: sunlight(pos, inner + step * rows), sectors, cols, rows }
}
