import skyURL from './assets/sky.png'
import * as T from 'three'
import { random, noise, clamp, floor } from './land.js'

export const rgb = (hex) => [((hex >>> 16) & 255) / 255, ((hex >>> 8) & 255) / 255, (hex & 255) / 255]
export const tint = (hex, k) => rgb(hex).map((v) => v * k)
export const vec = (hex) => new T.Vector3(...rgb(hex))
function paperTexture() {
  const size = 512,
    pixels = new Uint8Array(size * size * 4),
    rand = random(975)
  // Tileable value noise. Each color channel is a different scale or brush direction.
  function tile(x, y, n) {
    const i = floor(x),
      j = floor(y),
      a = x - i,
      b = y - j
    return (
      (noise(i % n, j % n) * (1 - a) + noise((i + 1) % n, j % n) * a) * (1 - b) +
      (noise(i % n, (j + 1) % n) * (1 - a) + noise((i + 1) % n, (j + 1) % n) * a) * b
    )
  }
  for (let i = 0; i < size * size; i++) {
    let u = (i % size) / size,
      v = floor(i / size) / size
    const a = tile(u * 8, v * 8, 8),
      b = tile(u * 16, v * 16, 16),
      c = tile(u * 32, v * 32, 32)
    const d = tile(u * 64, v * 64, 64),
      e = tile(u * 128, v * 128, 128)
    const brush = tile(u * 48, (v * 4 + u) * 48 + 3 * a + 2 * c, 48)
    pixels[4 * i] = clamp(0.5 + 0.43 * a + 0.245 * b + 0.119 * c + 0.076 * d + 0.042 * e) * 255
    pixels[4 * i + 1] = clamp(0.5 + 0.42 * brush + 0.12 * d + 0.16 * e) * 255
    pixels[4 * i + 2] = clamp(0.5 + 0.42 * c + 0.21 * d + 0.1 * e) * 255
    pixels[4 * i + 3] = 255 * rand()
  }
  const tex = new T.DataTexture(pixels, size, size)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}

const shadowMap = document.createElement('canvas')
shadowMap.width = shadowMap.height = 3072
const ctx = shadowMap.getContext('2d')
ctx.fillStyle = '#fff'
ctx.fillRect(0, 0, shadowMap.width, shadowMap.height)
ctx.translate(1536, 1536 + 220 * 1.5)
ctx.scale(1.5, 1.5)
const shadeTex = new T.CanvasTexture(shadowMap)
shadeTex.flipY = false
export function shade(x, z, rx, rz = rx, alpha = 0.72, angle = 0) {
  ctx.save()
  ctx.translate(x, z)
  ctx.rotate(angle)
  ctx.scale(rx, rz)
  const grad = ctx.createRadialGradient(0, 0, 0.03, 0, 0, 1)
  grad.addColorStop(0, 'rgba(0,0,0,' + alpha + ')')
  grad.addColorStop(0.71, 'rgba(0,0,0,' + alpha * 0.78 + ')')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = grad
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()
}

export const shared = {
  uTime: { value: 0 },
  uPaper: { value: paperTexture() },
  uShadow: { value: shadeTex },
  uHero: { value: new T.Vector3() },
  uPulse: { value: new T.Vector4(0, 0, 0, -1) },
  uPixelRatio: { value: 1 },
}
const common = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uPaper, uShadow;
  uniform vec3 uHero;
  uniform vec4 uPulse;
  uniform float uPixelRatio;
  float sat(float a){return clamp(a,0.,1.);}
  float brush(vec2 p){return texture2D(uPaper,p).g;}
  float clouds(vec2 p){return texture2D(uPaper,p).r;}
  float shadow(vec2 p) {
    vec2 uv=(p+vec2(1024.,1244.))/2048.;
    return texture2D(uShadow,uv).r;
  }
  float heroShadow(vec3 p){
    vec3 rel=p-uHero;
    vec2 axis=vec2(.82,.572);
    float spot=length(rel.xz);
    float longShadow=length(vec2(dot(rel.xz,axis)*.36-.27,dot(rel.xz,vec2(-axis.y,axis.x))));
    return max(.67*(1.-smoothstep(.075,.52,spot)),.42*(1.-smoothstep(.21,.5,longShadow)))*(1.-smoothstep(.15,2.4,abs(rel.y)));
  }
  float path(vec2 p){
    float z=p.y;
    float x=1.65*sin(z*.206)+.35*sin(.54*z)+z*.155-16.*smoothstep(22.,70.,-z);
    return abs(p.x-x)+max(0.,max(-z-73.,z-18.))*.45;
  }
  float breeze(vec2 p){
    return clouds(p*.036-vec2(uTime*.046,0.008*uTime))-.5;
  }
  vec3 meadow(vec2 p, float seed) {
    float a=clouds(p*.008+vec2(.4,.1))+.18*seed;
    float b=clouds(p*.031)+.4*seed;
    float cool=smoothstep(.35,.68,a)*.57+.32*smoothstep(.35,.62,b);
    float field=smoothstep(32.,240.,length(p))*.54;
    float sun=smoothstep(.31,.44,clouds((p+vec2(39.,7.))*.0023)+seed*.09);
    float shadeA=mix(1.,sun,smoothstep(8.,60.,length(p)));
    vec3 col=mix(vec3(.94,.655,.19),vec3(.69,.694,.18),cool);
    col=mix(col, mix(vec3(.80,.72,.24),vec3(.32,.54,.24),cool),field);
    float highlands=smoothstep(405.,610.,-p.y+32.*b);
    float copper=1.-smoothstep(70.,184.,distance(p,vec2(-292.,-326.))+b*18.);
    float east=smoothstep(95.,269.,p.x)*smoothstep(65.,200.,-p.y);
    col=mix(col,mix(vec3(.74,.76,.53),vec3(.39,.55,.49),cool),highlands);
    col=mix(col,mix(vec3(.87,.41,.13),vec3(.66,.32,.167),cool),copper);
    col=mix(col,mix(vec3(.72,.76,.24),vec3(.24,.56,.27),cool),east*.88);
    col*=.94+seed*.15+b*.11;
    col=mix(col*vec3(.55,.65,.82)+vec3(.0,.046,.09),col,shadeA);
    return mix(col*vec3(.43,.51,.73)+vec3(.0,.017,.089),col,shadow(p));
  }
  vec3 fog(vec3 col, vec3 p) {
    vec3 v=p-cameraPosition;
    float d=length(v);
    float warm=sat(-v.x/d*.82-v.z/d*.36);
    float ray=exp(-max(0.,p.y-25.)*.009);
    float f=1.-exp(-d*(.00115+.00115*ray));
    vec3 haze=mix(vec3(.42,.715,.84),vec3(.97,.883,.74),warm*.54);
    haze=mix(haze,vec3(.81,.9,.88),ray*smoothstep(55.,580.,d)*.65);
    col=mix(col,haze,f);
    return col;
  }
  #ifdef FRAGMENT_PAINT
  vec3 grade(vec3 col) {
    vec2 p=gl_FragCoord.xy;
    float grain=fract(52.982*fract(dot(p,vec2(.06711056,.00583715))))-.5;
    return col+grain*.027;
  }
  #endif
`
export function shader(vertexShader, fragmentShader, options = {}) {
  const { uniforms, ...rest } = options
  return new T.ShaderMaterial({
    uniforms: { ...shared, ...uniforms },
    vertexShader: common + vertexShader,
    fragmentShader: '#define FRAGMENT_PAINT\n' + common + fragmentShader,
    ...rest,
  })
}
export function geometry(data, index) {
  const g = new T.BufferGeometry()
  for (const [key, [arr, size]] of Object.entries(data))
    g.setAttribute(key, new T.Float32BufferAttribute(arr, size))
  if (index) g.setIndex(index)
  return g
}
export function mesh(parent, g, m) {
  const o = new T.Mesh(g, m)
  parent.add(o)
  return o
}

export function paintSky(scene) {
  const sky = new T.TextureLoader().load(skyURL)

  const mat = shader(
    `
    varying vec3 vDir;
    void main(){
      vDir=position;
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position.z=gl_Position.w*.99999;
    }`,
    `
    varying vec3 vDir;
    uniform sampler2D uSky;
    void main(){
      vec3 dir=normalize(vDir);
      float az=atan(dir.x,-dir.z);
      float el=asin(dir.y);
      // Overlap successive cloud banks and vary their height around the dome.
      float u=az*.47746483+.129*sin(az*2.)+.05*sin(az)+.618+sin(uTime*.016)*.009;
      float v=el*(1.46+.19*sin(az*3.)*sin(az))+.079+.052*(1.-cos(az));
      float x=fract(u)*.826;
      vec3 sky=textureLod(uSky,vec2(x,v),0.).rgb;
      if(x<.174){
        vec3 previous=textureLod(uSky,vec2(x+.826,v),0.).rgb;
        float seam=clouds(vec2(x,v*.46)*.53)-.5;
        sky=mix(previous,sky,smoothstep(.008,.165,x+.036*seam));
      }
      vec3 zenith=vec3(.075,.35,.746)+.035*(clouds(dir.xz*.87)-.5);
      sky=mix(sky,zenith,smoothstep(.78,.999,v));
      sky=mix(vec3(1.,.945,.794),sky,smoothstep(-.075,.18,el));
      sky=mix(sky,vec3(1.,.91,.73),.21*pow(max(0.,dot(dir,normalize(vec3(-.5,.3,-1.)))),12.));
      gl_FragColor=vec4(grade(sky),1.);
    }`,
    { side: T.BackSide, depthWrite: false, uniforms: { uSky: { value: sky } } },
  )
  const o = mesh(scene, new T.SphereGeometry(50, 32, 20), mat)
  o.frustumCulled = false
  o.renderOrder = -10
}
