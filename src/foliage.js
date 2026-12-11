import * as T from 'three'
import { mesh, geometry, shader } from './paint.js'
import { random, TAU, sin, cos, clamp, floor, abs, pow } from './land.js'

// Paint an atlas once at load time. The red channel is the value of the
// brushstroke, remapped to a different gradient for each tree in the shader.
export function foliageAtlas() {
  const rand = random(914)
  const range = (a, b) => a + (b - a) * rand()
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 1024
  const p = canvas.getContext('2d')
  function ink(value) {
    const c = floor(clamp(value) * 255)
    p.fillStyle = 'rgb(' + c + ',0,0)'
  }
  // Wedges with a split tip, varying the aspect and slant of the brush.
  function stroke(x, y, w, h, ang, value) {
    const u = cos(ang),
      v = sin(ang)
    ink(value)
    p.beginPath()
    p.moveTo(x - u * w, y - v * w)
    p.lineTo(x - u * w * 0.23 + v * h, y - v * w * 0.23 - u * h)
    p.lineTo(x + u * w * 0.8 + v * h * 0.66, y + v * w * 0.8 - u * h * 0.66)
    p.lineTo(x + u * w * 0.48, y + v * w * 0.48)
    p.lineTo(x + u * w, y + v * w)
    p.lineTo(x + u * w * 0.1 - v * h * 0.84, y + v * w * 0.1 + u * h * 0.84)
    p.lineTo(x - u * w * 0.73 - v * h * 0.47, y - v * w * 0.73 + u * h * 0.47)
    p.fill()
  }
  function spray(index) {
    const groups = []
    for (let i = 0; i < 30; i++) {
      const a = i * 2.4,
        r = pow(rand(), 0.64)
      const x = 246 + cos(a) * r * 181,
        y = 252 + sin(a) * r * 141 + abs(x - 251) * 0.3 + (x - 251) * (index - 1.6) * 0.17
      const value = 0.53 + (252 - y) * 0.00145 + range(-0.16, 0.16)
      groups.push({ x, y, value })
    }
    groups.sort((a, b) => b.y - a.y)
    for (const { x, y, value } of groups) {
      const size = range(0.65, 1.15)
      for (let j = 0; j < 13; j++) {
        const a = rand() * TAU,
          r = rand() * 53 * size
        const u = x + cos(a) * r,
          v = y + sin(a) * r
        const phi = range(-0.94, 0.39)
        const light = value + range(-0.11, 0.12) - 0.002 * (v - y)
        stroke(u, v, range(16, 35) * size, range(12, 21) * size, phi, light - 0.07)
        for (let l = 0; l < 12; l++) {
          const theta = rand() * TAU,
            reach = range(5, 41) * size
          const dx = cos(theta) * reach,
            dy = sin(theta) * reach
          const w = range(5, 19) * size
          stroke(
            u + dx,
            v + dy,
            w,
            w * range(0.31, 0.77),
            phi + range(-0.6, 0.64),
            light + range(-0.13, 0.14) - dy * 0.003,
          )
        }
      }
      for (let j = 0; j < 19; j++) {
        const a = rand() * TAU,
          r = range(61, 89) * size
        stroke(
          x + r * cos(a),
          y + r * sin(a),
          range(5, 13),
          range(4, 8),
          range(-1.25, 0.25),
          value + range(0, 0.27),
        )
      }
    }
  }

  function fir(index) {
    const base = range(395, 457)
    const lean = range(-20, 20)
    const center = (y) => 256 + lean * (1 - y / 512) + 3 * sin(y * 0.042 + index)
    ink(0.055)
    p.beginPath()
    p.moveTo(244, 510)
    p.lineTo(center(20), 20)
    p.lineTo(269, 510)
    p.fill()
    const tiers = 15 + index * 2
    for (let i = 0; i < tiers; i++) {
      const t = 1 - i / tiers
      const y = 25 + (base - 40) * t
      const span = (171 + index * 9) * pow(t, 0.82)
      for (const sign of [1, -1]) {
        const w = span * range(0.61, 1.11)
        const root = y + range(-9, 9)
        const depth = range(0.18, 0.48)
        const level = range(0.3, 0.51) + 0.14 * (1 - t) - 0.164 * sign
        const tip = root + depth * w * 0.61
        const x = center(root)
        for (let j = 0; j < 20; j++) {
          const s = j / 20,
            u = x + sign * w * s
          const v = root + (tip - root) * s + w * 0.067 * sin(s * 3.14)
          const light = level + range(-0.12, 0.13) + s * 0.085
          const len = range(15, 26) * (1.36 - s * 0.78) * (0.76 + 0.33 * t)
          stroke(u, v, len, len * 0.53, depth * sign, light - 0.15)
          for (let l = 0; l < 7; l++) {
            const offset = rand(),
              down = offset * len
            const a = sign * range(0.05, 1.02)
            stroke(
              u + sign * (l - 3) * 3,
              v + down - 10,
              len * range(0.32, 0.85),
              range(2, 7),
              a,
              light - offset * 0.26 + range(-0.09, 0.12),
            )
          }
          if (rand() < 0.46) stroke(u, v - 8, len * 0.65, 5, -sign * range(0.31, 1.41), light + 0.09)
        }
      }
    }
    stroke(center(30), 30, 25, 5, 1.59, 0.73)
  }
  // A single bough. Dark wood runs down the spine, with secondary
  // sprays and stray needles picking up the sun at their tips.
  function bough() {
    stroke(252, 256, 251, 12, -0.01, 0.14)
    for (let i = 0; i < 35; i++) {
      const t = i / 35
      const x = t * 433
      for (const sign of [-1, 1]) {
        const spread = (1 - t * 0.84) * range(128, 217)
        const slant = range(0.35, 0.68)
        const sun = range(0.34, 0.55) + 0.12 * t
        for (let j = 0; j < 20; j++) {
          const s = j / 20
          const u = x + slant * spread * s + range(-13, 13),
            v = 256 + sign * spread * s
          const light = sun + range(-0.16, 0.11) + 0.13 * s
          stroke(u, v, range(28, 53), range(11, 25), sign * range(0.28, 0.92), light)
          for (let k = 0; k < 4; k++) {
            stroke(
              u + range(-8, 28),
              v + range(-17, 17),
              range(12, 31),
              range(3, 10),
              sign * range(0.03, 0.94),
              light + range(-0.11, 0.16),
            )
          }
        }
      }
    }
  }
  for (let i = 0; i < 8; i++) {
    p.save()
    p.translate((i % 4) * 512, i < 4 ? 512 : 0)
    p.beginPath()
    p.rect(3, 3, 506, 506)
    p.clip()
    if (i < 4) spray(i)
    else if (i === 7) bough()
    else fir(i - 4)
    p.restore()
  }
  const tex = new T.CanvasTexture(canvas)
  tex.premultiplyAlpha = true
  return tex
}

// A few copper leaves detach in the wind. Folded vanes with different
// normals catch the light as they turn. Positions stay tied to each crown.
export function leafFall(scene, trees) {
  const rand = random(1216)
  const pos = [],
    params = [],
    idx = []
  for (const tree of trees) {
    for (let i = 0; i < (tree.big ? 21 : 6); i++) {
      const n = pos.length / 3,
        a = rand() * TAU
      const x = tree.x + tree.h * (0.165 + 0.37 * cos(a)),
        z = tree.z + tree.h * 0.35 * sin(a)
      const phase = rand(),
        seed = rand()
      for (const [u, v] of [
        [-1, 0],
        [-0.44, 0.52],
        [0.46, 0.32],
        [1, 0],
        [0.16, -0.48],
        [-0.71, -0.25],
        [0, 0],
      ]) {
        pos.push(x, tree.y + tree.h * 0.763, z)
        params.push(u, v, phase, seed)
      }
      for (let j = 0; j < 6; j++) idx.push(n + 6, n + j, n + ((j + 1) % 6))
    }
  }
  const paint = shader(
    `
    attribute vec4 leaf;
    varying vec3 vColor;
    void main(){
      float seed=leaf.w;
      float age=fract(uTime*(.096+seed*.067)+leaf.z);
      float spin=uTime*(2.3+seed*3.1)+65.*seed;
      float eddy=uTime*.86+seed*55.;
      vec3 p=position+vec3(age*(11.+5.*seed)+sin(eddy)*1.46,
        -age*9.+.65*sin(eddy*1.67),age*2.1+cos(eddy)*2.);
      float dist=length(cameraPosition-p);
      float size=(.052+.094*seed)*smoothstep(1.8,5.,dist)*(1.-smoothstep(28.,80.,dist));
      size*=smoothstep(0.,.11,age)*(1.-smoothstep(.77,1.,age));
      float a=sin(eddy)*1.71;
      vec3 axis=vec3(cos(a),sin(a),0.);
      vec3 edge=vec3(-sin(a)*cos(spin),cos(a)*cos(spin),sin(spin));
      p+=size*(axis*leaf.x+edge*leaf.y+vec3(0.,.44*abs(leaf.y),0.));
      vec3 col=mix(vec3(.84,.206,.047),vec3(1.15,.774,.125),seed)+.143*cos(spin+leaf.y);
      vColor=fog(col,p);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    `
    varying vec3 vColor;
    void main(){gl_FragColor=vec4(grade(vColor),1.);}
  `,
    { side: T.DoubleSide },
  )
  mesh(scene, geometry({ position: [pos, 3], leaf: [params, 4] }, idx), paint)
}
