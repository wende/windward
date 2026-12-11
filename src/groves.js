import * as T from 'three'
import { random, height, shrines, TAU, sin, cos, max, abs, hypot, floor, mix, pow } from './land.js'
import { geometry, mesh, shader, shade, tint } from './paint.js'

// A small atlas of dry-brush shapes. Trees are layered in depth so the traveler
// can pass through their shade and see the branches from every angle.
function leaves() {
  const rand = random(914)
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const p = c.getContext('2d')
  function dab(x, y, w, h, ang, k) {
    p.fillStyle = 'rgb(' + k + ',' + k + ',' + k + ')'
    p.beginPath()
    p.ellipse(x, y, w, h, ang, 0, TAU)
    p.fill()
  }
  for (let i = 0; i < 88; i++) {
    const a = rand() * TAU,
      r = pow(rand(), 0.6) * 178
    const x = 249 + cos(a) * r,
      y = 261 + sin(a) * r * 0.83
    let val = floor(197 - (y - 246) * 0.38 + rand() * 43)
    dab(x, y, 58, 43, -0.23, val)
    for (let j = 0; j < 68; j++) {
      const u = rand() * TAU,
        s = rand() * 61
      dab(
        x + cos(u) * s,
        y + sin(u) * s * 0.87,
        rand() * 14 + 5,
        rand() * 6 + 2,
        -rand() * 0.78,
        floor(val + rand() * 51 - 19),
      )
    }
  }
  // Sparse, downward curved boughs, with light catching the upper left needles.
  p.fillStyle = '#63524e'
  p.fillRect(762, 48, 13, 461)
  for (let i = 0; i < 20; i++) {
    const base = 417 - i * 20
    const radius = base * 0.34 + 19
    for (const sign of [-1, 1]) {
      const w = radius * (0.54 + rand() * 0.65)
      const curve = 0.24 + rand() * 0.32
      for (let j = 0; j < 175; j++) {
        const t = rand(),
          x = 764 + sign * t * w
        const y = base + (t - 0.48) * w * curve + rand() * (26 - t * 16)
        const light = 145 - 49 * sign + rand() * 85 - 18 * t - (i % 3) * 17
        dab(x, y, 5 + rand() * 14, 1.8 + rand() * 5, sign * curve, floor(light))
        if (rand() < 0.4)
          dab(x + 4 * sign, y + 4, 2 + rand() * 3, rand() * 13 + 3, -0.56 * sign, floor(light * 0.91))
      }
    }
  }
  const texture = new T.CanvasTexture(c)
  return texture
}

export function groves(scene, solids) {
  const rand = random(417),
    range = (a, b) => a + rand() * (b - a)
  const batches = new Map()
  function tuft(x, y, z, w, h, color, kind, k) {
    const key = floor(x / 136) + ',' + floor(z / 136)
    if (!batches.has(key)) batches.set(key, { pos: [], data: [], col: [], idx: [] })
    const b = batches.get(key),
      a = b.pos.length / 3,
      shade = tint(color, k)
    for (let i = 0; i < 4; i++) {
      b.pos.push(x, y, z)
      b.col.push(...shade)
      b.data.push((i & 1 ? 0.5 : -0.5) * w, (i & 2 ? 0.5 : -0.5) * h, kind, i)
    }
    b.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
  }
  const trunks = new Map()
  function limb(x, y, z, u, v, w, r0, r1) {
    const key = floor(x / 270) + ',' + floor(z / 270)
    if (!trunks.has(key)) trunks.set(key, { wood: [], inks: [], ids: [] })
    const { wood, inks, ids } = trunks.get(key)
    const a = wood.length / 3,
      axis = new T.Vector3(u - x, v - y, w - z).normalize()
    const right = axis
      .clone()
      .cross(new T.Vector3(0, 0, 1))
      .normalize()
    const side = right.clone().cross(axis).normalize()
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * TAU
      const normal = right.clone().multiplyScalar(cos(t)).addScaledVector(side, sin(t))
      wood.push(
        x + r0 * normal.x,
        y + r0 * normal.y,
        z + r0 * normal.z,
        u + r1 * normal.x,
        v + r1 * normal.y,
        w + r1 * normal.z,
      )
      const k = 0.74 + 0.48 * max(0, -normal.x + 0.62 * normal.y)
      inks.push(...tint(0x543439, k), ...tint(0x45323a, k))
      const q = a + 2 * i,
        f = a + ((i + 1) % 6) * 2
      ids.push(q, f, q + 1, q + 1, f, f + 1)
    }
  }
  function tree(x, z, H, autumn = true, big = false) {
    const y = height(x, z) - 0.35
    if (y < 0.3) return
    const dark = autumn ? 0x8e361d : 0x335443
    const mid = autumn ? 0xdf5c14 : 0x708338
    const hue = autumn ? 0xffad27 : 0x8ba549
    const u = x + 0.061 * H,
      v = y + 0.39 * H
    limb(x, y - 1, z, x - 0.039 * H, y + 0.25 * H, z, 0.085 * H, 0.05 * H)
    limb(x - 0.039 * H, y + 0.23 * H, z, u, v + 0.028 * H, z, 0.052 * H, 0.044 * H)
    solids.push({ x, y, z, r: H * 0.064, top: v })
    const n = big ? 14 : 7
    for (let i = 0; i < n; i++) {
      const a = i * 2.399
      const rad = pow(rand(), 0.57) * 0.416
      const dx = cos(a) * rad + 0.086,
        dz = sin(a) * rad
      const dy = 0.985 - rad * 0.83 + range(-0.06, 0.062)
      const ex = u + dx * H,
        ey = y + dy * H,
        ez = z + dz * H
      const mx = mix(u, ex, 0.6) - 0.05 * H,
        my = mix(v, ey, 0.55),
        mz = mix(z, ez, 0.48)
      limb(u, v, z, mx, my, mz, H * 0.041, H * 0.021)
      limb(mx, my, mz, ex, ey, ez, H * 0.022, H * 0.007)
      limb(mx, my, mz, ex + 0.141 * H, ey - 0.078 * H, ez + 0.022 * H, H * 0.015, H * 0.004)
      const w = range(0.245, 0.535) * H
      tuft(ex, ey - 0.06 * H, ez, w, w * 0.57, dark, 0, 0.98)
      for (let j = 0; j < (big ? 25 : 5); j++) {
        const s = range(-0.57, 0.61),
          l = range(-0.34, 0.34)
        const h = range(0.04, 0.31) - abs(s) * 0.36
        const size = w * range(big ? 0.17 : 0.37, big ? 0.62 : 0.87)
        tuft(
          ex + s * w,
          ey + h * w,
          ez + l * w,
          size,
          size * range(0.34, 0.72),
          h > 0.12 ? hue : h > -0.09 ? mid : dark,
          0,
          range(0.8, 1.22),
        )
      }
    }
    shade(x + H * 0.47, z + H * 0.22, H * 0.77, H * 0.44, 0.84, 0.39)
    shade(x, z, H * 0.16, H * 0.14, 0.75)
  }
  tree(-13.91, -4.1, 11.86, true, true)
  tree(13.9, -12, 5.1, false, true)
  tree(-27, -41, 9.3, true)
  tree(21, -47, 6.8, true)
  for (const s of shrines) {
    tree(s.x - 9, s.z - 3, 9, true, true)
    tree(s.x + 10, s.z - 9, 6.4, false)
  }
  for (let i = 0; i < 275; i++) {
    const x = range(-738, 738),
      z = range(-911, 517)
    if (hypot(x, z) < 65 || height(x, z) < 1.9) continue
    for (let j = 0; j < 3; j++) tree(x + range(-10, 10), z + range(-10, 10), range(5, 13), i % 4 !== 0)
  }
  for (let i = 0; i < 1160; i++) {
    const x = range(-871, 871),
      z = range(-1080, 620)
    const n = 1 + rand() * 18
    const c = rand() < 0.81 ? 0x204d44 : 0x476d3e
    for (let j = 0; j < n; j++) {
      const u = x + range(-22, 22),
        v = z + range(-25, 25),
        y = height(u, v)
      if (y < 2 || hypot(u, v) < 65 || shrines.some((s) => hypot(s.x - u, s.z - v) < 14)) continue
      const h = range(5.5, 19)
      tuft(u, y + h * 0.403, v, h * range(0.59, 1.06), h, c, 1, range(0.91, 1.63))
      shade(u + h * 0.22, v + h * 0.09, h * 0.55, h * 0.29, 0.63, 0.4)
    }
  }
  for (let i = 0; i < 82; i++) {
    const a = rand() * TAU,
      r = range(22, 112)
    tree(-292 + r * cos(a), -326 + r * sin(a), range(7, 16), true)
  }
  const bark = shader(
    `
    attribute vec3 pigment;
    varying vec3 vColor;
    void main(){
      vColor=fog(pigment,position);
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
    `
    varying vec3 vColor;
    void main(){gl_FragColor=vec4(grade(vColor),1.);}
  `,
    { side: T.DoubleSide },
  )
  for (const { wood, inks, ids } of trunks.values())
    mesh(scene, geometry({ position: [wood, 3], pigment: [inks, 3] }, ids), bark)
  const foil = shader(
    `
    attribute vec4 info;
    attribute vec3 pigment;
    varying vec3 vColor;
    varying vec2 vUv;
    varying vec3 vP;
    void main(){
      vec2 uv=vec2(mod(info.w,2.),floor(info.w*.5));
      vUv=vec2((uv.x+info.z)*.5,uv.y);
      vec3 p=position;
      vec3 right=vec3(viewMatrix[0][0],0.,viewMatrix[2][0]);
      p+=right*info.x;
      p.y+=info.y;
      p.x+=.128*uv.y*sin(p.x*1.58+p.z+uTime*2.4);
      vColor=pigment;
      vP=p;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    `
    uniform sampler2D uAtlas;
    varying vec2 vUv;
    varying vec3 vColor;
    varying vec3 vP;
    void main(){
      vec3 ray=vP-cameraPosition;
      float distToEye=length(ray);
      vec3 target=uHero+vec3(0.,1.24,0.)-cameraPosition;
      float depth=dot(ray,target)/dot(target,target);
      float avoid=length(ray-target*depth);
      float screen=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      float fade=1.-smoothstep(.76,1.21,depth);
      if(distToEye<2.1||(depth<1.17&&screen<fade*(1.-smoothstep(.18,.58,avoid/distToEye))))discard;
      vec4 texel=texture2D(uAtlas,vUv);
      if(texel.a<.45)discard;
      vec3 col=vColor*(texel.r*1.11+.095);
      if(vUv.x>.5){
        col*=.8+vUv.y*.48;
        col+=vec3(.11,.086,.029)*vUv.y*smoothstep(.72,.99,texel.r);
      }
      gl_FragColor=vec4(grade(fog(col,vP)),1.);
    }`,
    { uniforms: { uAtlas: { value: leaves() } }, side: T.DoubleSide },
  )
  for (const b of batches.values()) {
    const g = geometry({ position: [b.pos, 3], pigment: [b.col, 3], info: [b.data, 4] }, b.idx)
    mesh(scene, g, foil)
  }
}
