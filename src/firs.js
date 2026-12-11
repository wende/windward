import * as T from 'three'
import { TAU, random, sin, cos, pow } from './land.js'
import { mesh, shader } from './paint.js'

// One detailed, reusable fir. Spirals of overlapping, pitched branch fans
// remain full from the air as well as under the canopy.
function firGeometry() {
  const rand = random(6483)
  const points = [],
    brush = [],
    index = []
  for (let i = 0; i < 93; i++) {
    const t = 1 - pow(1 - i / 93, 1.26)
    const a = 2.4 * i + rand() * 0.36
    const r = (0.305 + rand() * 0.17) * pow(1 - t, 0.8) + 0.02
    const root = 0.216 + t * 0.754 + 0.037 * (rand() - 0.5)
    const slope = 0.16 + rand() * 0.36
    const k = points.length / 3
    for (let j = 0; j <= 2; j++) {
      const s = j * 0.5
      for (let m = -1; m <= 1; m++) {
        const span = (0.47 + rand() * 0.18) * m * r
        const rise = s * r * (0.28 * t - slope) + 0.023 * sin(s * 4.9) * r
        const curl = (0.21 + 0.21 * t) * r * Math.abs(m)
        points.push(cos(a) * r * s - sin(a) * span, root + rise - curl, sin(a) * r * s + cos(a) * span)
        brush.push(s, m * 0.5 + 0.5, rand() * 0.08 + 0.21 * t + 0.16 * s - 0.084 * Math.abs(m))
        const b = k + j * 3 + m + 1
        if (m < 1 && j < 2) index.push(b, b + 1, b + 3, b + 1, b + 4, b + 3)
      }
    }
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * TAU
    const b = points.length / 3
    points.push(cos(a) * 0.033, -0.12, sin(a) * 0.033, cos(a) * 0.002, 0.96, sin(a) * 0.002)
    brush.push(-1, 0, 0, -1, 1, 0)
    if (i < 6) index.push(b, b + 1, b + 2, b + 1, b + 3, b + 2)
  }
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('spray', new T.Float32BufferAttribute(brush, 3))
  geo.setIndex(index)
  return geo
}

export function nearFirs(scene, trees, atlas) {
  const paint = shader(
    `
    attribute vec3 spray;
    attribute vec4 origin;
    attribute vec4 profile;
    varying vec3 vP;
    varying vec2 vUv;
    varying vec3 vPaint;
    void main(){
      vec2 axis=vec2(cos(profile.w),sin(profile.w));
      vec2 dir=mat2(axis.x,axis.y,-axis.y,axis.x)*position.xz;
      vec3 p=origin.xyz+vec3(dir.x*profile.x,position.y*origin.w,dir.y*profile.x);
      float gust=sin(origin.x*.81+origin.z*.49-uTime*1.68);
      p.x+=position.y*.115*gust;
      p.y+=.078*sin(uTime*2.7+p.x+p.z)*max(0.,spray.x);
      vP=p;
      vUv=spray.xy;
      float sun=-dir.x*.54-dir.y*.17;
      vPaint=vec3(profile.y+spray.z+sun-.205,profile.z,distance(origin.xyz+vec3(0.,origin.w*.425,0.),uHero));
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    `
    uniform sampler2D uAtlas;
    varying vec2 vUv;
    varying vec3 vPaint;
    varying vec3 vP;
    void main(){
      float screen=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      if(screen<smoothstep(61.,93.,vPaint.z))discard;
      vec3 ray=vP-cameraPosition;
      vec3 target=uHero+vec3(0.,1.24,0.)-cameraPosition;
      float depth=dot(ray,target)/dot(target,target);
      float avoid=length(ray-target*depth);
      if(length(ray)<1.25 || (depth<1.17&&screen<(1.-smoothstep(.76,1.21,depth))*(1.-smoothstep(.11,.285,avoid/length(ray)))))discard;
      vec4 texel=texture2D(uAtlas,vec2(.75,.5)+vUv*vec2(.25,.5));
      vec3 col;
      if(vUv.x<0.){
        col=mix(vec3(.161,.121,.121)+.093*brush(vP.xz*.19),vec3(.06,.172,.143),vUv.y);
      }else{
        if(texel.a<.36)discard;
        float l=clamp(vPaint.x+.72*(texel.r/texel.a-.48),0.,1.);
        vec3 sun=mix(vec3(.258,.529,.374),vec3(.612,.694,.269),vPaint.y);
        col=mix(vec3(.048,.152,.181),sun,l*l);
        col+=vec3(.149,.142,.054)*smoothstep(.74,1.,l);
      }
      gl_FragColor=vec4(grade(fog(col,vP)),1.);
    }`,
    { side: T.DoubleSide, uniforms: { uAtlas: { value: atlas } } },
  )
  const geo = firGeometry()
  const origin = new T.InstancedBufferAttribute(new Float32Array(trees.length * 4), 4).setUsage(
    T.DynamicDrawUsage,
  )
  const profile = new T.InstancedBufferAttribute(new Float32Array(trees.length * 4), 4).setUsage(
    T.DynamicDrawUsage,
  )
  geo.setAttribute('origin', origin)
  geo.setAttribute('profile', profile)
  mesh(scene, geo, paint).frustumCulled = false
  let px = Infinity,
    pz = Infinity
  return (x, z) => {
    if (Math.abs(x - px) + Math.abs(z - pz) < 7) return
    px = x
    pz = z
    let count = 0
    for (const tree of trees) {
      if ((x - tree.x) ** 2 + (z - tree.z) ** 2 > 101 ** 2) continue
      origin.setXYZW(count, tree.x, tree.y, tree.z, tree.h)
      profile.setXYZW(count, tree.width, tree.value, tree.hue, tree.x + tree.z)
      count++
    }
    for (const attr of [origin, profile]) {
      attr.clearUpdateRanges()
      if (count) attr.addUpdateRange(0, count * 4)
      attr.needsUpdate = true
    }
    geo.instanceCount = count
  }
}
