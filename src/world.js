import * as T from 'three'
import { PI, TAU, abs, pow, noise, sin, cos, max, mix, height, worldCenter } from './land.js'
import { shader, mesh, geometry } from './paint.js'

const groundPaint = shader(
  `
  varying vec3 vP, vN;
  void main(){
    vP=position;vN=normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  }`,
  `
  varying vec3 vP,vN;
  void main(){
    if(vP.y<-.01)discard;
    vec2 p=vP.xz;
    float d=distance(vP,cameraPosition);
    vec3 n=normalize(vN);
    float s=dot(n,normalize(vec3(-.84,.85,-.37)));
    vec4 paint=texture2D(uPaper,p*.074);
    float grit=paint.g+.6*paint.b-.8;
    float g=brush(p*.012)-.5;
    float stroke=grit*.64+g*.64;
    vec3 grass=meadow(p,stroke);
    vec3 rock=mix(vec3(.20,.24,.31),vec3(.69,.57,.45),clamp(.24+s*.84+stroke*.28,0.,1.));
    float ledge=smoothstep(.22,.48,1.-n.y+stroke*.18);
    vec3 col=mix(grass,rock,ledge);
    float road=path(p)+stroke*.93+paint.a*.16;
    float pathMix=(1.-smoothstep(.88,1.58,road));
    vec3 sand=vec3(.92,.693,.426)+grit*.07+paint.r*.05;
    col=mix(col,sand*(.86+.14*shadow(p)),pathMix);
    col=mix(vec3(.86,.78,.51)+stroke*.09,col,smoothstep(.46,2.1,vP.y+stroke));
    col*=.83+.25*s+.043*stroke;
    float nearD=1.-smoothstep(8.,53.,d);
    col*=1.-nearD*.16*(1.-pathMix);
    col=mix(col,vec3(.13,.35,.37)+s*.077,smoothstep(200.,530.,d)*.41);
    vec3 rel=vP-uHero;
    vec2 axis=vec2(.82,.572);
    float spot=length(rel.xz);
    float longShadow=length(vec2(dot(rel.xz,axis)*.36-.27,dot(rel.xz,vec2(-axis.y,axis.x))));
    col*=1.-max(.52*(1.-smoothstep(.04,.63,spot)),.42*(1.-smoothstep(.21,.5,longShadow)))*(1.-smoothstep(.1,2.4,abs(rel.y)));
    float pulse=abs(distance(vP,uPulse.xyz)-uPulse.w);
    col+=vec3(.54,.42,.25)*(1.-smoothstep(.0,1.9,pulse))*step(.0,uPulse.w)*(1.-smoothstep(14.,42.,uPulse.w));
    gl_FragColor=vec4(grade(fog(col,vP)),1.);
  }`,
  { side: T.DoubleSide },
)

// Terrain tiles refine near the traveler. Match the coarse edge samples at LOD boundaries.
export function terrain(scene) {
  const blocks = []
  const side = 96
  function build(b, step) {
    const n = side / step,
      positions = [],
      indices = []
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= n; j++) {
        const x = b.x + j * step,
          z = b.z + i * step
        let h = height(x, z)
        if (step < 4 && (i === 0 || j === 0 || i === n || j === n)) {
          const u = (j * step) % 4,
            v = (i * step) % 4
          if (u) h = mix(height(x - u, z), height(x + 4 - u, z), u / 4)
          if (v) h = mix(height(x, z - v), height(x, z + 4 - v), v / 4)
        }
        positions.push(x, h, z)
        const k = i * (n + 1) + j
        if (i < n && j < n) indices.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2)
      }
    const g = geometry({ position: [positions, 3] }, indices)
    g.computeVertexNormals()
    if (b.object) {
      b.object.geometry.dispose()
      b.object.geometry = g
    } else b.object = mesh(scene, g, groundPaint)
    b.step = step
  }
  for (let i = -12; i <= 12; i++)
    for (let j = -12; j <= 12; j++) {
      blocks.push({ x: i * side - 48, z: j * side - 240 })
    }
  let px = Infinity,
    pz = Infinity
  return (x, z) => {
    if (Math.abs(x - px) + Math.abs(z - pz) < 9) return
    px = x
    pz = z
    for (const b of blocks) {
      const d = max(abs(x - b.x - 48), abs(z - b.z - 48))
      const step = d < 80 ? 0.5 : d < 151 ? 1 : d < 295 ? 2 : 4
      if (step !== b.step) build(b, step)
    }
  }
}

export function peaks(scene) {
  const mountain = shader(
    `
    varying vec3 vP, vN;
    varying float vLayer;
    attribute float layer;
    void main(){
      vP=position;vN=normal;vLayer=layer;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
    `
    varying vec3 vP,vN;
    varying float vLayer;
    void main(){
      vec3 n=normalize(mix(vN,normalize(cross(dFdx(vP),dFdy(vP))),.44));
      float h=vP.y;
      float face=dot(n,vec3(-.93,.32,.16));
      vec2 uv=vec2(vP.x+vP.z*.35,vP.y)*.0019;
      float st=texture2D(uPaper,uv*.83).b+brush(uv*1.6)*.46-.73;
      float lit=smoothstep(.05,.4,face+.42*st);
      float snow=smoothstep(442.,475.,h+face*58.+n.y*132.+st*188.-80.*vLayer);
      vec3 shade=mix(vec3(.102,.235,.401),vec3(.46,.538,.66),lit);
      vec3 ice=mix(vec3(.514,.664,.811),vec3(1.,.98,.872),lit);
      vec3 col=mix(shade,ice,snow);
      col+=.056*st+.052*face;
      float distanceFade=smoothstep(650.,2700.,distance(vP,cameraPosition));
      float air=.13+.33*distanceFade;
      float mist=1.-smoothstep(72.,375.+160.*vLayer,h+st*14.);
      vec3 mistColor=mix(vec3(.46,.73,.85),vec3(1.,.901,.71),.58*sat(-normalize(vP-cameraPosition).x+.25));
      col=mix(col,mistColor,air);
      col=mix(col,mix(mistColor,vec3(.99,.901,.79),.18),mist*(.78+.12*vLayer));
      gl_FragColor=vec4(grade(col),1.);
    }`,
    { side: T.DoubleSide },
  )
  for (let layer = 0; layer < 2; layer++) {
    const pos = [],
      idx = [],
      kind = []
    const N = 1540,
      M = 54
    for (let j = 0; j <= M; j++) {
      let t = j / M
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * TAU
        const sn = sin(a),
          cs = cos(a)
        let ridge =
          (1 - abs(noise(sn * 13 + 1, cs * 13 + layer * 11))) * 143 +
          noise(sn * 36, cs * 36) * 63 +
          noise(sn * 86, cs * 86) * 24
        let peak = 0
        if (layer === 1) {
          const spike = (offset, size, h) => max(0, 1 - pow(abs(atanAngle(a - offset)) / size, 0.81)) * h
          peak = max(
            spike(0.065, 0.219, 549),
            spike(0.168, 0.15, 335),
            spike(-0.073, 0.16, 296),
            spike(-0.645, 0.25, 332),
            spike(0.71, 0.2, 330),
          )
        }
        let H = (layer === 1 ? 211 : 104) + ridge * 0.91 + peak + noise(185 * sn, 185 * cs) * 19
        if (!layer && cs > 0.84) H *= 0.72
        const k = sin(t * PI) * 0.91
        const r =
          (layer ? 2250 : 1520) -
          (1 - t) * (layer ? 712 : 525) +
          noise(33 * sn + t, 33 * cs) * 106 +
          noise(sn * 86 + t * 2, cs * 86) * 51
        const da = a + 0.055 * k * noise(4 * sn + t, 4 * cs) + 0.029 * k
        const h =
          -22 +
          t * H +
          k *
            (noise(sn * 48, t * 6 + cs * 48) * 34 +
              noise(sn * 97, t * 14 + cs * 97) * 21 +
              noise(sn * 194, t * 26 + cs * 194) * 10)
        pos.push(sin(da) * r, h, worldCenter - cos(da) * r)
        kind.push(layer)
        const v = j * (N + 1) + i
        if (j < M && i < N) idx.push(v, v + 1, v + N + 1, v + 1, v + N + 2, v + N + 1)
      }
    }
    // Cull the mountains by azimuth. Share the vertices, normals and pigment.
    const g = geometry({ position: [pos, 3], layer: [kind, 1] }, idx)
    g.computeVertexNormals()
    const slices = 20
    for (let i = 0; i < slices; i++) {
      const part = new T.BufferGeometry(),
        indices = []
      for (const [name, attribute] of Object.entries(g.attributes)) part.setAttribute(name, attribute)
      const box = new T.Box3(),
        point = new T.Vector3()
      for (let j = 0; j < M; j++) {
        const start = (j * N + (i * N) / slices) * 6
        indices.push(...idx.slice(start, start + (6 * N) / slices))
      }
      for (const k of indices) box.expandByPoint(point.fromBufferAttribute(g.attributes.position, k))
      part.setIndex(indices)
      part.boundingSphere = box.getBoundingSphere(new T.Sphere())
      mesh(scene, part, mountain)
    }
  }
}
function atanAngle(a) {
  return Math.atan2(sin(a), cos(a))
}

export function water(scene) {
  // Reflection is projected with the last mirror view, so motion remains
  // registered to the shore when the reflection pass is skipped.
  const mirror = new T.PerspectiveCamera()
  const target = new T.WebGLRenderTarget(640, 384, { depthBuffer: true })
  const project = new T.Matrix4()
  const uniforms = {
    uMirror: { value: target.texture },
    uProject: { value: project },
    uReflection: { value: 0 },
  }
  let last = -1

  const material = shader(
    `
    varying vec3 vP;
    void main(){
      vP=position;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
    `
    varying vec3 vP;
    uniform sampler2D uMirror;
    uniform mat4 uProject;
    uniform float uReflection;
    void main(){
      vec3 dir=normalize(cameraPosition-vP);
      vec2 p=vP.xz;
      float d=distance(cameraPosition,vP);
      float waves=brush(p*vec2(.009,.051)+vec2(.004,.003)*uTime)+.5*brush(p*.072-vec2(uTime*.026,0.));
      vec3 col=mix(vec3(.038,.57,.64),vec3(.477,.886,.839),.56*waves);
      col+=vec3(.6,.44,.28)*smoothstep(1.02,1.18,waves);
      col+=vec3(.36,.20,.14)*pow(1.-dir.y,6.);
      if(uReflection>.01){
        vec4 mirrorCoord=uProject*vec4(vP,1.);
        vec2 uv=mirrorCoord.xy/mirrorCoord.w*.5+.5;
        float flicker=brush(p*vec2(.033,.081)+vec2(0.,uTime*.019));
        vec2 warp=vec2(waves-.73,flicker-.5)*vec2(.024,.068);
        vec3 reflection=texture2D(uMirror,uv+warp).rgb;
        float fresnel=.22+.53*pow(1.-dir.y,3.);
        vec2 border=smoothstep(vec2(.0),vec2(.053),min(uv,1.-uv));
        col=mix(col,reflection*vec3(.72,.84,.99)+vec3(.0,.08,.113),uReflection*fresnel*border.x*border.y);
      }
      float spark=texture2D(uPaper,p*vec2(.008,.04)-vec2(.007,.005)*uTime).b;
      col+=.54*smoothstep(.73,.85,spark)*smoothstep(.75,1.,waves);
      float halo=distance(uHero.xz,p);
      col+=vec3(.33,.29,.26)*smoothstep(.9,.99,sin(halo*16.-uTime*7.))*(1.-smoothstep(.28,2.1,halo))*(1.-smoothstep(.2,.8,uHero.y));
      gl_FragColor=vec4(grade(fog(col,vP)),1.);
    }`,
    { uniforms },
  )
  const plane = mesh(
    scene,
    new T.PlaneGeometry(2600, 2800).rotateX(-PI / 2).translate(0, 0, worldCenter),
    material,
  )
  return (renderer, camera, time, amount) => {
    uniforms.uReflection.value = amount
    if (amount < 0.01 || time - last < 0.057) return
    last = time
    mirror.copy(camera)
    mirror.position.y *= -1
    mirror.rotation.x *= -1
    mirror.updateMatrixWorld()
    project.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
    plane.visible = false
    renderer.setRenderTarget(target)
    renderer.render(scene, mirror)
    renderer.setRenderTarget(null)
    plane.visible = true
  }
}
