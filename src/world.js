import * as T from 'three'
import { PI, abs, max, mix, height, worldCenter, noise, smooth, hypot, boundary } from './land.js'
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
    // Short, wind-facing strokes carry hints of the grass into the distance.
    float field=smoothstep(14.,42.,d)*(1.-smoothstep(102.,255.,d))*(1.-ledge);
    vec2 weave=vec2(p.y,p.x+p.y*.46);
    vec4 dry=texture2D(uPaper,weave*vec2(.017,.041));
    float straw=(dry.g-.5)*.24+(dry.r-.5)*.086;
    col*=1.+field*straw-nearD*.122*(1.-pathMix);
    col=mix(col,vec3(.13,.35,.37)+s*.077,smoothstep(200.,530.,d)*.41);
    col*=1.-heroShadow(vP);
    float pulse=abs(distance(vP,uPulse.xyz)-uPulse.w);
    col+=vec3(.54,.42,.25)*(1.-smoothstep(.0,1.9,pulse))*step(.0,uPulse.w)*(1.-smoothstep(14.,42.,uPulse.w));
    // Separate the cooler, higher shoulders of the valley from the snow line.
    float escarpment=smoothstep(710.,995.,length(p+vec2(0.,220.)));
    vec2 stoneSample=vec2(p.x+p.y*.63+vP.y*.4,vP.y- .18*p.y);
    vec4 pigment=texture2D(uPaper,stoneSample*.006);
    float split=pigment.r-.5+.35*(pigment.g-.5)+.38*(pigment.b-.5);
    float facet=smoothstep(-.17,.33,s+stroke*.61+split*.98);
    float ridge=smoothstep(73.,198.,vP.y+stroke*42.);
    vec3 slate=mix(vec3(.103,.201,.343),vec3(.39,.48,.551),facet);
    slate+=split*.165;
    slate=mix(slate,vec3(.51,.605,.621),smoothstep(.72,.93,n.y+.29*stroke)*.61);
    col=mix(col,slate,escarpment*(.39+.61*ridge));
    vec3 air=fog(col,vP);
    col=mix(air,mix(air,col,.27),ridge*escarpment);
    gl_FragColor=vec4(grade(col),1.);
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
        // The last rings of tiles are scenery outside the playable boundary.
        // Cut the rounded terrain into broken ridges in front of the massifs.
        const apron = smooth(boundary + 5, 1100, hypot(x, z - worldCenter))
        if (apron > 0) {
          const u = x + noise(x * 0.011, z * 0.011) * 22
          const v = z + noise(x * 0.007, z * 0.008) * 21
          h +=
            apron *
            (9 -
              abs(noise(u * 0.012, v * 0.012)) * 85 +
              28 * noise(u * 0.032, v * 0.032) +
              14 * noise(x * 0.079, z * 0.079))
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
