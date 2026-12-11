import * as T from 'three'
import { random, shrines, ground, PI, sin, cos, min, max, hypot, mix } from './land.js'
import { geometry, mesh, shader } from './paint.js'

function motes(scene) {
  const rand = random(482)
  const pos = []
  for (let i = 0; i < 960; i++) pos.push(rand(), rand(), rand())
  const material = shader(
    `
    varying vec4 vColor;
    void main(){
      vec3 a=position;
      float t=uTime;
      vec3 p=a*vec3(73.,29.,73.)+vec3(t*1.72,.46*sin(t*.8+a.z*72.)+.046*t,1.5*sin(t*.6+a.x*5.));
      vec3 box=vec3(73.,29.,73.);
      p=uHero+mod(p-uHero+box*.5,box)-box*.5;
      float d=distance(cameraPosition,p);
      float light=.55+.45*sin(a.x*138.+t*2.7);
      float f=smoothstep(1.7,7.,d)*(1.-smoothstep(19.,34.,d));
      vColor=vec4(mix(vec3(1.,.51,.15),vec3(1.,1.,.79),a.z),f*(.57+light*.43));
      gl_PointSize=clamp(72.*uPixelRatio*(a.x+.29)/d,1.,9.*uPixelRatio);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    `
    varying vec4 vColor;
    void main(){
      vec2 p=gl_PointCoord-.5;
      float r=length(vec2(p.x*.85+p.y*.44,p.y*1.64-p.x*.75));
      gl_FragColor=vec4(vColor.rgb,vColor.a*(1.-smoothstep(.15,.48,r)));
    }`,
    { transparent: true, depthWrite: false },
  )
  const dots = new T.Points(geometry({ position: [pos, 3] }), material)
  dots.frustumCulled = false
  scene.add(dots)
}

function swallows(scene) {
  const rand = random(413),
    pos = [],
    finfo = [],
    idx = []
  for (const [x, y, z, n, s] of [
    [-21, 75, -82, 9, 1.2],
    [32, 77, -186, 14, 1.2],
    [-107, 74, -291, 16, 2.1],
    [161, 99, -274, 19, 1.6],
    [29, 43, -237, 12, 1.22],
    [-212, 131, -441, 13, 1.45],
    [230, 98, 148, 15, 1.65],
  ]) {
    for (let i = 0; i < n; i++) {
      const px = x + (i - n / 2) * 3 * s,
        py = y + (rand() - 0.5) * 8 * s,
        pz = z + rand() * 22
      const scale = (rand() * 0.45 + 0.64) * s,
        a = pos.length / 3,
        phase = rand() * 6.28
      for (const [u, v, w] of [
        [-1, 0.16, 0.28],
        [-0.48, 0.21, 0.03],
        [0, 0, -0.17],
        [0.48, 0.21, 0.03],
        [1, 0.16, 0.28],
        [-0.46, 0.17, 0.22],
        [0.46, 0.17, 0.22],
        [0, -0.06, 0.22],
        [0, 0.02, 0.56],
      ]) {
        pos.push(px, py, pz)
        finfo.push(u * scale, v * scale, w * scale, phase)
      }
      for (const j of [0, 1, 5, 1, 2, 7, 5, 1, 7, 2, 3, 7, 3, 4, 6, 6, 3, 7, 5, 7, 8, 7, 6, 8])
        idx.push(a + j)
    }
  }
  const mat = shader(
    `
    attribute vec4 flight;
    varying vec3 vColor;
    void main(){
      float t=uTime*.156+position.z*.019;
      float a=flight.w;
      vec3 p=position+vec3(22.*cos(t)+3.*sin(a+t),3.7*sin(t+a),16.*sin(t));
      float phase=uTime*6.+a;
      vec3 wing=flight.xyz;
      wing.y+=abs(wing.x)*.58*max(.15,sin(uTime*1.2+a))*sin(phase);
      float b=-t-.6;
      p+=vec3(cos(b)*wing.x-sin(b)*wing.z,wing.y,cos(b)*wing.z+sin(b)*wing.x);
      vColor=fog(vec3(.095,.107,.177),p);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    `
    varying vec3 vColor;
    void main(){gl_FragColor=vec4(vColor,1.);}
  `,
    { side: T.DoubleSide },
  )
  mesh(scene, geometry({ position: [pos, 3], flight: [finfo, 4] }, idx), mat)
}

function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const p = c.getContext('2d')
  const grad = p.createRadialGradient(64, 64, 1, 64, 64, 64)
  for (const [r, a] of [
    [0, 1],
    [0.12, 0.8],
    [0.34, 0.34],
    [0.65, 0.083],
    [1, 0],
  ])
    grad.addColorStop(r, 'rgba(255,255,255,' + a + ')')
  p.fillStyle = grad
  p.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
}
export function wind(scene) {
  motes(scene)
  swallows(scene)
  const trail = slipstream(scene)
  const halo = glowTexture()
  const basic = (color) => new T.MeshBasicMaterial({ color, toneMapped: false })
  const beacons = shrines.map(({ x, y, z }) => {
    const group = new T.Group()
    group.position.set(x, y, z)
    scene.add(group)
    const gem = mesh(group, new T.OctahedronGeometry(1.04), basic(0xffef99))
    gem.scale.set(0.87, 1.7, 0.87)
    const frame = mesh(group, new T.TorusGeometry(2.07, 0.078, 6, 4), basic(0xffda73))
    frame.scale.y = 1.27
    const light = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: 0xffae33,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    )
    group.add(light)
    light.scale.setScalar(12)
    const beam = mesh(
      group,
      new T.PlaneGeometry(10, 83),
      shader(
        `
      varying vec2 vUv;
      void main(){
        vUv=uv;
        vec4 mv=modelViewMatrix*vec4(.0,.0,.0,1.);
        mv.xy+=position.xy;
        gl_Position=projectionMatrix*mv;
      }`,
        `
      varying vec2 vUv;
      uniform float uDone;
      void main(){
        float x=abs(vUv.x-.5);
        float b=exp(-x*16.)*.34+exp(-x*117.)*.9+exp(-x*7.)*.12;
        float fade=1.-smoothstep(.0,1.,vUv.y);
        gl_FragColor=vec4(mix(vec3(1.,.72,.24),vec3(.39,1.,.94),uDone),b*fade);
      }`,
        {
          uniforms: { uDone: { value: 0 } },
          blending: T.AdditiveBlending,
          transparent: true,
          depthWrite: false,
        },
      ),
    )
    beam.position.y = 44
    const rings = []
    for (let i = 0; i < 3; i++) {
      const mat = new T.MeshBasicMaterial({
        color: 0xffeb9b,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      })
      const r = mesh(group, new T.TorusGeometry(1, 0.018, 5, 48), mat)
      r.rotation.x = PI / 2
      rings.push(r)
    }
    return { gem, frame, light, beam, rings }
  })
  const stream = Array.from({ length: 24 }, () => {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: 0xffe690,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    scene.add(s)
    return s
  })
  const ring = mesh(
    scene,
    new T.TorusGeometry(1, 0.012, 5, 80),
    new T.MeshBasicMaterial({
      color: 0xffedb0,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  ring.rotation.x = PI / 2
  return (time, p) => {
    trail(time, p)
    beacons.forEach(({ gem, frame, light, beam, rings }, i) => {
      const done = p.found.has(i)
      gem.rotation.y = time * 1.3
      frame.rotation.y = time * 0.48
      gem.position.y = frame.position.y = light.position.y = 4.34 + sin(time * 2.1) * 0.39
      light.material.color.set(done ? 0x48ffdc : 0xffaf35)
      gem.material.color.set(done ? 0xb0fff4 : 0xffef99)
      beam.material.uniforms.uDone.value = +done
      beam.visible = !done
      rings.forEach((r, j) => {
        const t = (time * 0.46 + j / 3) % 1
        r.scale.setScalar(2.8 + 1.81 * t)
        r.position.y = 1 + t * (done ? 18 : 7)
        r.material.opacity = sin(t * PI) * 0.54
      })
    })
    ring.visible = p.age < 1.6
    ring.material.opacity = 1 - p.age / 1.6
    ring.scale.setScalar(0.3 + p.age * 13)
    ring.position.copy(p.callOrigin)
    ring.position.y += 1
    stream.forEach((s, i) => {
      s.visible = p.age < 4 && p.guide >= 0
      if (!s.visible) return
      const goal = shrines[p.guide],
        t = (p.age * 0.41 + i / 24) % 1
      const scale = min(1, 38 / hypot(goal.x - p.pos.x, goal.z - p.pos.z))
      const x = mix(p.pos.x, goal.x, t * scale) + sin(t * 6) * 0.6,
        z = mix(p.pos.z, goal.z, t * scale)
      s.position.set(
        x,
        max(ground(x, z) + 1.2, mix(p.pos.y + 1, goal.y + 4, t * scale)) + sin(t * 6) * 0.45,
        z,
      )
      s.scale.setScalar(0.54 + t * 0.94)
      s.material.opacity = min(1, 4 - p.age) * sin(t * PI)
    })
  }
}

// Tapering slips of air follow the edges of the cloak and bank into a turn.
function slipstream(scene) {
  const n = 28,
    vert = [],
    uv = [],
    idx = []
  for (let i = 0; i <= n; i++) {
    vert.push(0, 0, 0, 0, 0, 0)
    uv.push(i / n, 0, i / n, 1)
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  const opacity = { value: 0 }
  const mat = shader(
    `
    varying vec2 vUv;
    void main(){
      vUv=uv;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
    `
    varying vec2 vUv;
    uniform float uAlpha;
    void main(){
      float f=smoothstep(.0,.13,vUv.x)*(1.-smoothstep(.17,1.,vUv.x));
      gl_FragColor=vec4(1.,.932,.676,uAlpha*f*(1.-abs(vUv.y*2.-1.)));
    }`,
    {
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { uAlpha: opacity },
    },
  )
  const streams = [-1, 1].map((side) => {
    const g = geometry({ position: [vert, 3], uv: [uv, 2] }, idx)
    const o = mesh(scene, g, mat)
    o.frustumCulled = false
    return { side, object: o, attribute: g.attributes.position }
  })
  let last = 0,
    previous = 0
  return (time, p) => {
    const dt = time - last
    const target = p.gliding ? 0.56 : p.onWater && p.speed > 3 ? 0.47 : 0
    opacity.value += min(1, dt * 6) * (target - opacity.value)
    const turn = Math.atan2(sin(p.heading - previous), cos(p.heading - previous))
    previous = p.heading - turn * Math.exp(-dt * 5)
    last = time
    for (const { side, object, attribute } of streams) {
      object.visible = opacity.value > 0.015
      if (!object.visible) continue
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          a = p.heading - t * turn * 0.67
        const reach = (p.onWater ? 0.08 : 1.26) + t * (p.onWater ? 1.09 : 0.78) + 0.07 * sin(t * 8 - time * 5)
        const tail = 0.42 + t * 6.2
        const x = p.pos.x + side * reach * cos(a) - tail * sin(a)
        const y = p.onWater
          ? 0.09
          : p.pos.y + 1.07 + 0.24 * t + sin(t * 8 - time * 4 + side) * 0.14 - 0.21 * t * p.velocity.y
        const z = p.pos.z + side * reach * sin(a) + tail * cos(a)
        const w = 0.063 * (1 - t * 0.62)
        attribute.setXYZ(i * 2, x - w * cos(a), y - w * 0.6, z - w * sin(a))
        attribute.setXYZ(i * 2 + 1, x + w * cos(a), y + w * 0.6, z + w * sin(a))
      }
      attribute.needsUpdate = true
    }
  }
}
