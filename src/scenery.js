import * as T from 'three'
import {
  random,
  ground,
  height,
  trail,
  shrines,
  PI,
  TAU,
  sin,
  cos,
  min,
  max,
  abs,
  hypot,
  floor,
} from './land.js'
import { geometry, mesh, shader, shade, tint } from './paint.js'

const stone = shader(
  `
  attribute vec3 pigment;
  attribute float natural;
  varying float vRock;
  varying vec3 vP, vColor;
  void main(){
    vP=position;
    vColor=pigment;
    vRock=natural;
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  }`,
  `
  varying float vRock;
  varying vec3 vColor,vP;
  void main(){
    vec3 ray=vP-cameraPosition;
    vec3 target=uHero+vec3(0.,1.16,0.)-cameraPosition;
    float depth=dot(ray,target)/dot(target,target);
    // Keep the focus clear when passing under irregular edges and overhangs.
    if(depth<.93&&length(ray-target*depth)<.92*(1.-smoothstep(.75,.93,depth)))discard;
    vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));
    vec2 p=vec2(vP.x+vP.z*.78,vP.y+.33*vP.z);
    float d=distance(vP,cameraPosition);
    float large=clouds(p*.022)-.5;
    float grit=brush(p*.074)-.5;
    float spots=texture2D(uPaper,p*.011).b-.5;
    float light=dot(n,normalize(vec3(-.84,.77,-.32)));
    vec3 shadeColor=vColor*vec3(.48,.52,.62)+vec3(.026,.05,.106);
    vec3 lightColor=vColor*vec3(1.13,1.05,.84)+vec3(.042,.035,.02);
    float edge=smoothstep(-.12,.28,light+large*.12+grit*.13);
    vec3 col=mix(shadeColor,lightColor,edge);
    col*=.92+light*.23+large*.29+grit*.126+spots*.15;
    // Broken seams and lichen on the upper shelves, irregular stone courses
    // and pale mineral staining on the old aqueduct.
    vec2 faceUV=vec2(dot(vP.xz,vec2(.73,.83)),vP.y);
    vec4 stoneSample=texture2D(uPaper,faceUV*.094);
    float dry=stoneSample.r+.39*(stoneSample.g-.5)+.22*(spots+grit);
    if(vRock>.5){
      float top=smoothstep(.43,.88,n.y+.49*(dry-.45));
      vec3 moss=mix(vec3(.246,.293,.156),vec3(.67,.66,.23),edge);
      float mineral=texture2D(uPaper,faceUV*vec2(.069,.233)).g;
      col+=.142*(dry-.5)+.083*(mineral-.5);
      col=mix(col,moss*(.81+.49*grit),top*smoothstep(.44,.67,dry)*.64);
      col+=.12*top*smoothstep(.73,.89,mineral);
    }else{
      vec2 uv=faceUV*vec2(.297,.723);
      uv.x+=floor(uv.y)*.5;
      vec2 border=abs(fract(uv+vec2(.024*dry,.013*grit))-.5);
      float joint=smoothstep(.474,.5,max(border.x,border.y));
      float wash=texture2D(uPaper,faceUV*vec2(.08,.017)).b;
      col*=1.+.117*(dry-.5)+.156*(wash-.5);
      col*=1.-.134*joint*smoothstep(.25,.68,dry)*(1.-smoothstep(66.,158.,d));
    }
    col*=.81+shadow(vP.xz)*.19;
    col*=1.-heroShadow(vP);
    gl_FragColor=vec4(grade(fog(col,vP)),1.);
  }`,
  { side: T.DoubleSide },
)

const bannerPaint = shader(
  `
  varying vec3 vP;
  varying vec2 vUv;
  void main(){
    vUv=uv;
    vec3 p=position;
    p.x+=.6*pow(1.-uv.y,2.)*(1.3+sin(uTime*2.7+uv.y*5.7+p.x*.18));
    p.z+=.24*sin(uv.y*12.+uTime*3.1+uv.x*3.14)*(1.-uv.y);
    vP=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`,
  `
  varying vec3 vP;
  varying vec2 vUv;
  void main(){
    vec2 p=vUv;
    float x=abs(p.x-.5);
    vec3 c=mix(vec3(.58,.051,.056),vec3(.94,.221,.092),p.y);
    if(abs(x-.401)<.023||abs(p.y-.127)<.012||abs(x+abs(p.y-.68)*2.65-.275)<.039||x+abs(p.y-.68)*2.6<.086)c=vec3(1.,.762,.306);
    gl_FragColor=vec4(grade(fog(c*(.89+.13*sin(p.x*7.+p.y*6.)),vP)),1.);
  }`,
  { side: T.DoubleSide },
)

function tapestry(scene, x, y, z, w, h) {
  const pos = [],
    uv = [],
    idx = [],
    m = 8,
    n = 18
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= m; i++) {
      const u = i / m,
        v = j / n
      pos.push(x + w * (u - 0.5), y - h * (1 - v) + abs(u - 0.5) * w * 1.35 * (1 - v), z + 0.11 * sin(u * 8))
      uv.push(u, v)
      const a = j * (m + 1) + i
      if (i < m && j < n) idx.push(a, a + 1, a + m + 1, a + 1, a + m + 1, a + m + 2)
    }
  mesh(scene, geometry({ position: [pos, 3], uv: [uv, 2] }, idx), bannerPaint)
}

export function scenery(scene, vines) {
  const rand = random(281),
    between = (a, b) => a + (b - a) * rand()
  const solids = [],
    batches = new Map()
  function batch(x, z) {
    const key = floor(x / 104) + ',' + floor(z / 104)
    if (!batches.has(key)) batches.set(key, { pos: [], col: [], idx: [], rock: [] })
    return batches.get(key)
  }
  function block(x, y, z, w, h, d, color, angle = 0, k = 1) {
    const b = batch(x, z),
      a = b.pos.length / 3,
      shade = tint(color, k)
    const cx = cos(angle),
      sx = sin(angle)
    for (let i = 0; i < 8; i++) {
      const u = (i & 1 ? 1 : -1) * w * 0.5,
        v = (i & 2 ? 1 : -1) * d * 0.5
      b.pos.push(x + u * cx + v * sx, y + (i >= 4 ? h : 0), z + v * cx - u * sx)
      b.col.push(...shade)
      b.rock.push(0)
    }
    for (const n of [
      0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7, 0, 1, 4, 4, 1, 5, 2, 3, 6, 6, 3, 7, 0, 2, 4, 4, 2, 6, 1, 3, 5, 5, 3,
      7,
    ])
      b.idx.push(a + n)
  }
  function column(x, y, z, w, h, d, color, sides = 7, top = 0.75, lean = 0, rough = 0.15, br = 1) {
    const b = batch(x, z),
      a = b.pos.length / 3
    const rotation = rand() * 6.28
    for (let i = 0; i < sides; i++) {
      const t = rotation + (i / sides) * TAU
      const u = w * cos(t) * between(1 - rough, 1 + rough),
        v = d * sin(t) * between(1 - rough, 1 + rough)
      b.pos.push(
        x + u,
        y,
        z + v,
        x + lean + u * top,
        y + h * (1 + (rand() - 0.5) * rough * 1.35),
        z + v * top,
      )
      b.rock.push(0, 0)
      b.col.push(...tint(color, br * 0.79), ...tint(color, br * between(0.89, 1.1)))
      const j = a + 2 * i,
        l = a + ((2 * i + 2) % (2 * sides))
      b.idx.push(j, l, j + 1, j + 1, l, l + 1)
      if (i > 0 && i < sides - 1) b.idx.push(a + 1, j + 1, l + 1)
    }
  }
  function obstacle(x, y, z, r, top) {
    solids.push({ x, y, z, r, top })
  }
  function boulder(x, z, size, squat = 1) {
    const y = height(x, z)
    const w = between(0.67, 1.42) * size,
      d = between(0.55, 1.14) * size,
      h = size * between(0.84, 1.63) * squat
    const color = rand() < 0.48 ? 0x686465 : 0x857867
    const capWidth = between(0.45, 0.81)
    const lean = size * between(-0.37, 0.37)
    const rotation = rand() * TAU
    const b = batch(x, z),
      first = b.pos.length / 3
    for (let i = 0; i < 6; i++) {
      const a = rotation + (i * TAU) / 6
      const u = w * cos(a) * between(0.71, 1.29),
        v = d * sin(a) * between(0.71, 1.29)
      const high = between(0.76, 1.26),
        light = between(0.82, 1.15)
      const foot = size > 0.26 ? Math.min(y - 0.51 * h, height(x + u, z + v) - 0.26 * size) : y - h * 0.49
      const cap = capWidth * light
      b.pos.push(
        x + u,
        foot,
        z + v,
        x + u * 0.91 + lean * 0.2,
        y + h * (high - 0.812),
        z + v * 0.93,
        x + u * cap + lean,
        y + h * (high - 0.407),
        z + v * cap,
      )
      b.col.push(...tint(color, 0.52), ...tint(color, light * 0.87), ...tint(color, light))
      b.rock.push(1, 1, 1)
      const j = first + i * 3,
        k = first + ((i + 1) % 6) * 3
      for (let m = 0; m < 2; m++) b.idx.push(j + m, k + m, j + m + 1, j + m + 1, k + m, k + m + 1)
      if (i > 0 && i < 5) b.idx.push(first + 2, j + 2, k + 2)
    }
    if (size > 0.42) shade(x, z, w * 1.35, d * 1.41, 0.84)
    if (size > 0.22) shade(x + 0.32 * size, z + 0.26 * size, w * 1.86, d * 1.8, 0.72)
    if (size > 1.3) obstacle(x, y - h, z, min(w, d) * 0.78, y + h * 0.63)
  }
  function rubble(x, z, n, size, reach) {
    for (let i = 0; i < n; i++) {
      boulder(x + between(-1, 1) * reach, z + between(-1, 1) * reach, between(0.18, 1) * size)
    }
  }
  const ivory = 0xd6c19a,
    sand = 0xc6aa84,
    dark = 0x8e7967,
    white = 0xf5dfb2
  function arch(x, z, top, span, w, d, fragment = 0) {
    const r = (span - w) / 2,
      base = top - r * 1.33
    const parts = 17,
      dz = d * 0.5
    for (let i = 0; i < parts; i++) {
      if ((fragment > 0 && i < parts - fragment) || (fragment < 0 && i >= -fragment)) continue
      const b = batch(x, z),
        a = b.pos.length / 3
      const shade = tint(i === 8 ? white : ivory, between(0.82, 1.06))
      const inner = i === 8 ? r * 0.916 : r
      for (let j = 0; j < 2; j++) {
        const angle = ((i + j) * PI) / parts
        let cx = x + inner * cos(angle),
          cy = base + inner * sin(angle)
        const sz = dz + (i === 8 ? 0.29 : 0)
        b.pos.push(cx, cy, z - sz, cx, cy, z + sz, cx, top, z - sz, cx, top, z + sz)
        b.rock.push(0, 0, 0, 0)
        for (let l = 0; l < 4; l++) b.col.push(...shade)
      }
      for (const n of [
        0, 1, 4, 4, 1, 5, 2, 3, 6, 6, 3, 7, 0, 2, 4, 4, 2, 6, 1, 3, 5, 5, 3, 7, 0, 2, 1, 1, 2, 3, 4, 6, 5, 5,
        6, 7,
      ])
        b.idx.push(a + n)
    }
    if (!fragment) {
      block(x, top, z, span, span * 0.055, d * 1.22, white)
      block(x, top + span * 0.055, z, span, span * 0.035, d * 1.08, dark)
      for (let k = 0; k < 8; k++)
        if (rand() > 0.36)
          block(
            x + ((k - 3.5) * span) / 8,
            top + 0.09 * span,
            z,
            span * 0.123,
            between(0.019, 0.074) * span,
            d,
            sand,
            0,
            between(0.78, 1.1),
          )
      // Sample the vault profile so its deck can be landed on from above.
      for (let j = 0; j <= 8; j++) {
        const dx = (j / 4 - 1) * r
        const rise = Math.sqrt(max(0, r * r - dx * dx))
        obstacle(x + dx, base + rise, z, d * 0.52, top + 0.09 * span)
      }
    }
  }
  function pier(x, z, top, span, w, d, detail) {
    const y = height(x, z) - 8,
      H = top - y
    if (H <= 0) return
    block(x, y, z, w, H, d, sand)
    obstacle(x, y, z, w * 0.5, top)
    const cap = top - (span - w) * 0.665
    shade(x + H * 0.28, z + H * 0.165, w + H * 0.62, d * 0.92, 0.66, 0.54)
    if (cap > y) {
      block(x, cap - 1, z, w * 1.18, 1.16, d * 1.19, ivory)
      block(x, cap - 1.6, z, w * 1.08, 0.61, d * 1.1, dark)
    }
    if (detail) {
      for (const s of [-1, 1]) {
        block(x + w * s * 0.424, y, z + d * 0.478, w * 0.153, H, d * 0.19, ivory)
        block(x + w * s * 0.42, y, z - d * 0.47, w * 0.153, H, d * 0.2, ivory)
      }
      for (let i = 0; i < 8; i++) {
        const y0 = y + (i * H) / 8
        block(x, y0, z, 0.99 * w, H / 8 - 0.058, d * 1.016, sand, 0, between(0.83, 1.02))
      }
      block(x, top - 1.08, z, w * 1.17, 1.16, d * 1.22, ivory)
      block(x, top + 0.06, z, w * 1.31, 0.53, d * 1.32, white)
      block(x, top + 0.52, z, w * 0.86, 1.5, d * 0.78, sand)
      for (let i = 0; i < 4; i++)
        block(
          x + w * between(-0.31, 0.34),
          top + 1.8,
          z + between(-1.3, 1.3),
          w * between(0.16, 0.39),
          between(0.5, 2.4),
          d * 0.39,
          sand,
          between(-0.09, 0.09),
        )
      rubble(x, z, 16, w * 0.49, w * 1.14)
    }
  }
  function ivy(x, y, z, w, n) {
    for (let i = 0; i < n; i++) {
      const u = x + between(-w, w),
        length = between(0.6, 5.6)
      const green = rand() < 0.5 ? 0x777e29 : 0x4c622e
      vines.push({ x: u, y, z, length })
      column(u, y - length, z + rand() * 0.45, 0.027, length, 0.04, green, 5, 3, rand() * 0.26, 0.06)
      for (let j = 0; j < 7; j++) {
        const h = between(0, length)
        column(
          u + between(-0.26, 0.28),
          y - h,
          z + rand() * 0.43,
          0.098,
          0.36,
          0.083,
          green,
          5,
          1.4,
          0.13,
          0.31,
        )
      }
    }
  }
  const front = -83
  const top = 70,
    span = 24,
    w = 6.9,
    d = 7.6
  for (const x of [37, 61, 85]) {
    const t = x === 61 ? 77 : top
    pier(x, front, t, span, w, d, true)
    if (x < 85) arch(x + span / 2, front, top, span, w, d)
    ivy(x, t + 1, front + d * 0.64, w * 0.51, 13)
    tapestry(scene, x, t - 1.2, front + d * 0.64 + 0.25, w * 0.51, x === 61 ? 24 : 16)
    block(x, t - 1.34, front + d * 0.65 + 0.19, w * 0.7, 0.24, 0.47, 0x795028)
  }
  arch(25, front, top, span, w, d, -5)
  ivy(48, top + 1, front + d * 0.59, 5.2, 21)
  ivy(33, top, front + d * 0.59, 2, 12)
  pier(17, front + 4, 42, span, 5.3, 6.2, true)
  for (const [x, z, n, span, top] of [
    [-196, -350, 11, 34, 54],
    [97, -317, 6, 32, 63],
    [-391, 110, 8, 31, 79],
    [280, 266, 6, 29, 81],
  ]) {
    const W = 0.21 * span
    for (let i = 0; i <= n; i++) {
      const X = x + i * span
      if (i === n - 2 || (n === 11 && i === 1)) continue
      pier(X, z, top, span, W, W, i % 4 === 0)
      if (i < n) {
        arch(
          X + span / 2,
          z,
          top,
          span,
          W,
          W,
          i === n - 3 || (n === 11 && i === 0) ? 4 : i === n - 1 ? -3 : 0,
        )
      }
    }
  }
  // Hilltop citadels and isolated weathered watchtowers.
  function tower(x, z, w, h, spire = false) {
    const y = ground(x, z) - w
    column(x, y, z, w, h, w, sand, 8, 0.86, 0, 0.028)
    obstacle(x, y, z, w * 0.87, y + h)
    for (const f of [0.62, 0.86, 0.945]) {
      column(x, y + h * f, z, w * 0.99, h * 0.034, w * 0.99, ivory, 8, 0.96, 0, 0)
    }
    column(x, y + h, z, w * 1.13, h * 0.067, w * 1.13, ivory, 8, 0.99, 0, 0.026)
    if (spire) column(x, y + h * 1.067, z, w, h * 0.36, w, 0x51626d, 8, 0.05, 0, 0.03)
    else
      for (let j = 0; j < 6; j++)
        column(
          x + cos(j * 1.047) * w * 0.73,
          y + h * 1.04,
          z + sin(j * 1.047) * w * 0.73,
          w * 0.24,
          between(0.04, 0.21) * h,
          w * 0.29,
          sand,
          6,
          0.89,
        )
    shade(x + 0.4 * h, z + 0.24 * h, w + 0.52 * h, w * 1.5, 0.56, 0.52)
  }
  for (const [x, z, s] of [
    [-107, -642, 0.72],
    [-300, -390, 0.4],
    [263, -253, 0.59],
    [323, 191, 0.58],
    [-496, 84, 0.75],
  ]) {
    for (let i = 0; i < 17; i++) {
      const q = between(-53, 53) * s
      tower(
        x + q,
        z + between(-17, 17) * s,
        between(4.5, 12) * s,
        between(13, 79 - abs(q) * 0.7) * s,
        i % 3 === 0,
      )
    }
    tower(x, z, 11 * s, 96 * s, true)
  }
  tower(-124, -226, 7, 58)
  tower(-110, -230, 4, 26)
  tower(126, -385, 10, 78, true)
  tower(148, -375, 6, 57)
  for (const [x, z, h] of [
    [-7.6, -4.6, 2.38],
    [-7.4, -5.7, 2.3],
    [7.3, -7.2, 2],
    [-8, -15, 2.4],
    [5.6, 2.8, 1.22],
    [-5.2, 3, 1.11],
  ]) {
    boulder(x, z, h, 0.72)
    rubble(x, z, 11, h * 0.52, h * 0.76)
  }
  for (let i = 0; i < 194; i++) {
    const z = between(-16, 7),
      x = trail(z) + between(-1.9, 1.9)
    boulder(x, z, between(0.013, 0.113), 0.38)
  }
  for (let i = 0; i < 620; i++) {
    const x = between(-728, 728),
      z = between(-935, 503)
    if (hypot(x, z) < 44 || height(x, z) < 0) continue
    const scale = between(0.65, 7.6)
    rubble(x, z, 7, scale, scale * 2.2)
  }
  for (const s of shrines) {
    const { x, y, z } = s
    for (const sign of [-1, 1]) {
      const u = x + sign * 3.7
      pier(u, z, y + (sign < 0 ? 14 : 11), 15, 2.42, 2.5, false)
      block(u, y + (sign < 0 ? 14 : 11), z, 2.98, 0.49, 2.97, white)
      block(u, y + 4, z, 2.65, 0.42, 2.72, 0xf8bb5e)
      rubble(u, z, 9, 1.4, 2.3)
      tapestry(scene, u, y + (sign < 0 ? 13.5 : 10.4), z + 1.55, 1.65, 5.65)
    }
    if (s.name === 'The Crown of Mist' || s.name === 'Sunfall Tor') {
      const crown = s.name === 'The Crown of Mist'
      for (let j = 0; j < 12; j++) {
        if (j % 3 === 0) continue
        const a = (j * TAU) / 12,
          dist = crown ? 22 : 14
        const u = x + sin(a) * dist,
          v = z + cos(a) * dist
        const bottom = ground(u, v) - 1,
          H = between(6, crown ? 22 : 14)
        const r = crown ? 1.86 : 1.28
        column(u, bottom, v, r, H, r, crown ? ivory : sand, 6, 0.64, 0, 0.069)
        column(u, bottom + H - 0.2, v, r * 0.75, 2 * r, r * 0.75, crown ? white : 0xd08b39, 6, 0.01, 0, 0.046)
        obstacle(u, bottom, v, r * 0.86, bottom + H + 1)
        shade(u + H * 0.41, v + 0.23 * H, r + 0.52 * H, 2 * r, 0.67, 0.5)
      }
    }
    shade(x, z, 6, 3, 0.54)
    column(x, y - 0.8, z, 2.47, 1.14, 2.47, ivory, 12, 0.87, 0, 0.025)
  }

  for (const b of batches.values()) {
    const g = geometry({ position: [b.pos, 3], pigment: [b.col, 3], natural: [b.rock, 1] }, b.idx)
    mesh(scene, g, stone)
  }
  return solids
}
