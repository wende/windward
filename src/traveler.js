import * as T from 'three'
import { shader, mesh, vec, geometry } from './paint.js'
import { TAU, sin, cos, pow, mix, abs, random } from './land.js'

const clothShader = `
  varying vec2 vUv;
  varying vec3 vN;
  uniform vec3 uColor;
  uniform float uType;
  float rhombus(vec2 p, vec2 scale){return abs(p.x)/scale.x+abs(p.y)/scale.y;}
  void main(){
    vec3 n=normalize(vN);
    float d=dot(n,normalize(vec3(-.72,.66,-.28)));
    float rim=pow(1.-abs(n.z),3.);
    vec3 col=uColor;
    float light=.67+.19*smoothstep(-.36,.1,d)+.17*smoothstep(.22,.35,d);
    vec2 p=vUv;
    if(uType==1.){
      // Embroidered hem, and the sun-kite sign on the traveler's back.
      col=mix(vec3(.69,.055,.091),vec3(1.,.254,.088),p.y);
      // Woven front borders meet at a small sun clasp beneath the collar.
      float seam=min(p.x,1.-p.x);
      float clasp=rhombus(vec2(seam,p.y-.786),vec2(.036,.103));
      if(seam<.019) col=vec3(.558,.045,.086);
      if(abs(seam-.018)<.003 || abs(clasp-.73)<.17 || clasp<.33) col=vec3(1.,.763,.285);
      float pattern=abs(fract(p.x*24.+.5)-.5);
      float line=abs(p.y-.151-pattern*.081);
      if(p.y<.064||abs(p.y-.235)<.012) col=vec3(.39,.053,.098);
      if(abs(p.y-.071)<.014||line<.014||abs(p.y-.211)<.009)col=vec3(1.05,.74,.34);
      vec2 q=p-vec2(.5,.596);
      float mark=rhombus(q,vec2(.063,.201));
      float eye=rhombus(q,vec2(.029,.095));
      float wing=abs(abs(q.x)*2.-q.y+.055);
      if(abs(mark-.88)<.115||eye<.79||(wing<.018&&abs(q.x)<.133&&abs(q.x)>.072)
          ||rhombus(q+vec2(0.,.252),vec2(.012,.054))<1.)col=vec3(1.18,.976,.55);
    }
    if(uType==2.){
      col=mix(vec3(.87,.037,.078),vec3(1.17,.31,.095),p.y);
      if(p.y<.09||p.y>.92||abs(p.x-.872)<.012||abs(p.x-.92)<.006||rhombus(p-vec2(.805,.5),vec2(.036,.265))<1.)col=vec3(1.1,.851,.35);
      light=.86+.14*d;
    }
    col*=light;
    col+=vec3(.068,.032,.006)*rim+vec3(.055,.016,.004)*max(0.,d);
    gl_FragColor=vec4(grade(col),1.);
  }`
function material(color, type = 0) {
  return shader(
    `
    varying vec3 vN;
    varying vec2 vUv;
    void main(){
      vN=mat3(modelMatrix)*normal;
      vUv=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    clothShader,
    { side: T.DoubleSide, uniforms: { uColor: { value: vec(color) }, uType: { value: type } } },
  )
}
function group(parent, x, y, z) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
function fabric(parent, m, n, kind) {
  const idx = [],
    uv = []
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= m; i++) {
      const a = j * (m + 1) + i
      uv.push(i / m, j / n)
      if (i < m && j < n) idx.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1)
    }
  const geo = geometry({ position: [new Float32Array((m + 1) * (n + 1) * 3), 3], uv: [uv, 2] }, idx)
  const o = mesh(parent, geo, material(0xffffff, kind))
  o.frustumCulled = false
  return (fn) => {
    const a = geo.attributes.position
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= m; i++) {
        const p = fn(i / m, j / n)
        a.setXYZ(j * (m + 1) + i, p[0], p[1], p[2])
      }
    a.needsUpdate = true
    geo.computeVertexNormals()
  }
}

export function traveler(scene) {
  const root = group(scene, 0, 0, 0),
    body = group(root, 0, 0, 0),
    head = group(body, 0, 1.63, -0.04)
  const navy = material(0x28213a),
    brown = material(0x492034),
    red = material(0xdf2022),
    darkred = material(0x9c1123),
    orange = material(0xff5721),
    gold = material(0xfeb951),
    ivory = material(0xfff4da),
    ivory2 = material(0xffdda2),
    skin = material(0x492430),
    eye = material(0xffdd85),
    teal = material(0x22445a)
  function ball(g, x, y, z, w, h, d, m) {
    const o = mesh(g, new T.SphereGeometry(1, 14, 10), m)
    o.scale.set(w, h, d)
    o.position.set(x, y, z)
    return o
  }
  function tube(g, x, y, z, r1, r2, h, m) {
    const o = mesh(g, new T.CylinderGeometry(r1, r2, h, 12), m)
    o.position.set(x, y, z)
    return o
  }
  const legs = [],
    arms = []
  for (const s of [-1, 1]) {
    const hip = group(body, s * 0.135, 0.88, 0),
      knee = group(hip, 0, -0.415, 0)
    legs.push({ hip, knee })
    tube(hip, 0, -0.206, 0, 0.115, 0.084, 0.433, navy)
    ball(knee, 0, 0, 0, 0.093, 0.092, 0.096, navy)
    tube(knee, 0, -0.19, 0, 0.083, 0.061, 0.37, brown)
    tube(knee, 0, -0.075, 0, 0.092, 0.094, 0.084, teal)
    tube(knee, 0, -0.113, 0, 0.095, 0.096, 0.022, gold)
    ball(knee, 0, -0.365, -0.047, 0.091, 0.088, 0.145, navy)
    const arm = group(body, s * 0.201, 1.305, 0)
    tube(arm, 0, -0.26, 0, 0.093, 0.088, 0.5, teal)
    tube(arm, 0, -0.48, 0, 0.097, 0.097, 0.045, gold)
    ball(arm, 0, -0.56, 0, 0.066, 0.094, 0.078, brown)
    arms.push(arm)
  }
  tube(body, 0, 1.008, 0, 0.213, 0.266, 0.69, navy)
  tube(body, 0, 0.701, 0, 0.274, 0.278, 0.032, gold)
  ball(head, 0, 0, 0, 0.228, 0.255, 0.218, skin)
  for (const s of [-1, 1]) {
    ball(head, s * 0.081, -0.025, -0.199, 0.019, 0.045, 0.02, eye)
    ball(head, s * 0.22, -0.027, 0, 0.042, 0.063, 0.045, gold)
  }
  // Individually tapered locks give the silhouette a windward sweep.
  ball(head, 0, 0.095, 0.033, 0.262, 0.245, 0.262, ivory)
  const rand = random(72)
  for (let i = 0; i < 19; i++) {
    const a = (i / 19) * TAU
    const x = sin(a) * 0.176,
      z = cos(a) * 0.162
    const lock = ball(
      head,
      x,
      0.056 + rand() * 0.07,
      z + 0.036,
      0.096,
      0.165 + rand() * 0.068,
      0.12,
      i % 5 === 1 ? ivory2 : ivory,
    )
    lock.rotation.x = -0.35 * cos(a)
    lock.rotation.z = 0.38 * sin(a) + 0.32
    if (z < -0.075) lock.position.y += 0.087
  }
  for (let i = 0; i < 6; i++) {
    const tuft = tube(
      head,
      -0.03 + i * 0.05,
      0.29 + 0.04 * sin(i),
      0.074 - 0.033 * i,
      0.006,
      0.094,
      0.217 + i * 0.022,
      ivory,
    )
    tuft.rotation.z = -0.42 - i * 0.15
  }
  ball(body, 0, 1.405, 0, 0.333, 0.128, 0.321, darkred)
  ball(body, 0.01, 1.46, 0, 0.337, 0.109, 0.313, red).rotation.z = 0.15
  ball(body, 0, 1.507, -0.03, 0.319, 0.081, 0.303, orange).rotation.z = -0.11
  const mantle = fabric(body, 56, 13, 1)
  const scarves = [fabric(body, 33, 3, 2), fabric(body, 33, 3, 2)]
  let stride = 0,
    flight = 0
  return (dt, time, p) => {
    const run = Math.min(1, p.speed / 7)
    flight = mix(flight, p.gliding ? 1 : 0, 1 - Math.exp(-dt * 7))
    stride += dt * (5 + run * 8) * run
    root.position.copy(p.pos)
    root.rotation.y = -p.heading
    body.position.y = 0.018 * sin(time * 2.7) + run * 0.067 * abs(sin(stride)) * (p.grounded ? 1 : 0)
    body.rotation.x = -0.115 * run - 0.2 * flight
    body.rotation.z = 0.028 * cos(stride) * run
    head.rotation.y = 0.126 * sin(time * 0.78) * (1 - run)
    head.rotation.x = 0.066 * sin(time * 1.67)
    legs.forEach(({ hip, knee }, i) => {
      const s = i === 0 ? -1 : 1,
        cycle = sin(stride) * s
      hip.rotation.x = p.grounded ? cycle * run * 0.75 : -0.28 + s * 0.35 - flight * 0.46
      knee.rotation.x = p.grounded ? -(0.035 + run * 0.72 * Math.max(0, cos(stride) * s)) : -0.5
      arms[i].rotation.z = s * (0.147 + 1.27 * flight)
      arms[i].rotation.x = -cycle * 0.355 * run
    })
    mantle((u, v) => {
      const a = (u - 0.5) * TAU,
        f = 1 - v
      const fold = 0.038 * cos(a * 8 + time * 2.1 * f) + 0.018 * sin(a * 13 - time)
      const wave = sin(a * 3 + time * 3.6)
      // Pin the front panels over the tunic. Let the back and sides billow.
      const billow = 0.21 + 0.79 * Math.min(1, 1 + cos(a))
      const r = 0.299 + f * (0.345 + fold + wave * 0.044 + 0.075 * run)
      return [
        sin(a) * (r + flight * pow(f, 0.68) * 0.83) + billow * f * f * (0.136 + 0.061 * cos(3 * time)),
        1.445 -
          f * (0.95 + 0.108 * cos(a * 2) - 0.08 * wave - 0.1 * run - flight * (0.31 + 0.46 * abs(sin(a)))),
        0.91 * r * cos(a) + 0.025 + billow * f * f * (0.19 + run * 0.225 + flight * 0.266),
      ]
    })
    scarves.forEach((fabric, k) =>
      fabric((u, v) => {
        const t = time * 3.4 + 1.18 * k
        const wave = sin(9 * u - t)
        const span = (k === 0 ? 2.36 : 1.75) * u
        const side = 1 - 0.71 * run
        const width = (k === 0 ? 0.182 : 0.104) * (1 - 0.24 * u)
        return [
          0.128 + span * side + u * 0.098 * cos(t - u * 4) + (v - 0.5) * 0.064,
          1.46 -
            0.18 * u -
            0.26 * k * u +
            (0.045 + 0.125 * u) * wave +
            0.103 * sin(u * 4 - t * 0.55) * u +
            (v - 0.5) * width +
            0.095 * flight * u,
          0.204 +
            span * (0.21 + 0.84 * run) +
            0.12 * sin(u * 8 - t) * u +
            0.085 * k +
            (v - 0.5) * sin(t - u * 7) * 0.106,
        ]
      }),
    )
  }
}
