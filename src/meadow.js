import * as T from 'three'
import { shader, mesh, geometry } from './paint.js'
import { height, random, noise, trail, abs, clamp, smooth, hypot, floor, max } from './land.js'

const blades = shader(
  `
  attribute vec4 tuft;
  attribute vec3 style;
  varying vec3 vColor;
  void main(){
    vec2 p=position.xz;
    float dist=length(position-cameraPosition);
    float h=tuft.x, w=tuft.y,t=tuft.z;
    float seed=style.x, kind=style.y;
    bool flower=kind>2.5;
    if(flower)t=1.;
    float flow=breeze(p);
    float flutter=sin(4.5*uTime+seed*3.86+p.y*.85-p.x*1.63);
    vec3 camRight=vec3(viewMatrix[0][0],0.,viewMatrix[2][0]);
    float lean=.44+flow*.89+.11*flutter+style.z;
    float alive=smoothstep(.72,2.1,dist)*(1.-smoothstep(12.+seed*11.,30.,dist));
    if(kind<-.5){
      alive=smoothstep(14.,27.,dist)*(1.-smoothstep(43.+seed*21.,84.,dist));
    }
    vec3 pos=position+camRight*w*tuft.w*alive;
    pos.y+=h*t*alive-.038;
    pos.x+=lean*h*t*(.44+.66*t)*alive;
    pos.z+=.1*sin(p.x*3.+t+uTime*2.5)*t*alive;
    if(flower){
      // Keep petals on the stem when gusts hit or the traveler brushes past.
      vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
      float tilt=.44*flutter+seed-.39;
      pos+=w*alive*(up*(tuft.z-tilt*tuft.w)+camRight*(tilt*tuft.z+.14*tuft.z*flutter));
    }
    vec2 delta=p-uHero.xz;
    float contact=(1.-smoothstep(.0,.68,length(delta)))*(1.-smoothstep(.7,1.9,abs(position.y-uHero.y)));
    pos.xz+=delta*1.56*t*contact*alive;
    pos.y-=h*t*.61*contact;
    vec3 col=meadow(p,seed-.5);
    float field=smoothstep(.04,.44,flow);
    float glint=smoothstep(.76,1.,seed+.26*field);
    float lit=shadow(p);
    col=mix(col*vec3(.7,.64,.54),col*vec3(1.09,1.15,1.07)+vec3(.084,.06,.03),t);
    col+=vec3(.14,.13,.09)*field*t;
    col*=.814+seed*.347;
    col=mix(col,vec3(1.,.925,.57),glint*t*.68*lit);
    if(kind>.5){
      col=mix(vec3(.33,.31,.078),vec3(.79,.66,.23),seed)*(.45+.55*lit);
      if(kind>1.5)col=mix(vec3(.97,.64,.24),vec3(1.,.977,.76),seed)*(.58+.42*lit);
      if(flower){
        float light=smoothstep(-.25,1.08,tuft.z-.15*tuft.w);
        vec3 poppy=mix(vec3(.576,.032,.092),vec3(1.17,.239,.074),light)+vec3(.135,.119,.026)*seed;
        vec3 flax=mix(vec3(.82,.523,.122),vec3(1.13,1.061,.841),light);
        col=(kind>3.5?flax:poppy)*(.73+.27*lit);
        if(kind>4.5)col=vec3(1.,.667,.105)*(.77+.23*lit);
      }
    }
    if(p.y< -410.){
      float heather=smoothstep(410.,535.,-p.y);
      col=mix(col,kind>2.5?vec3(.77,.58,1.):col*vec3(.92,.97,1.18),heather);
    }
    if(kind<-.5){
      float slopeFade=1.-smoothstep(49.,88.,dist);
      col=mix(meadow(p,0.),col,slopeFade*.73);
      col=fog(col,pos);
    }
    vColor=col*(1.-heroShadow(position)*(.82-.41*t));
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
  }`,
  `
  varying vec3 vColor;
  void main(){gl_FragColor=vec4(grade(vColor),1.);}
`,
  { side: T.DoubleSide },
)

const petals = [
  [0, -0.22],
  [0.17, -0.65],
  [0.72, -1],
  [1.02, -0.88],
  [0.94, -0.41],
  [0.69, -0.32],
  [1.15, -0.13],
  [1.19, 0.25],
  [0.82, 0.38],
  [0.94, 0.83],
  [0.67, 1.03],
  [0.19, 0.68],
  [-0.04, 0.21],
]

function patch(scene, i, j, coarse) {
  const rand = random((i * 25867 + j * 185149 + 729) | 0)
  const pos = [],
    tuft = [],
    style = [],
    indices = []
  let x, y, z, h, w, seed, kind, lean
  function vertex(t, b) {
    pos.push(x, y, z)
    tuft.push(h, w, t, b)
    style.push(seed, kind, lean)
  }
  function blade() {
    const a = pos.length / 3
    vertex(0, -1)
    vertex(0, 1)
    vertex(0.58, -0.54)
    vertex(0.58, 0.54)
    vertex(1, 0)
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a + 2, a + 3, a + 4)
  }
  const span = coarse ? 30 : 10
  for (let n = 0; n < (coarse ? 1050 : 2650); n++) {
    x = (i + rand()) * span
    z = (j + rand()) * span
    y = height(x, z)
    if (y < 1.6) continue
    const dist = abs(x - trail(z)) + max(0, -z - 73, z - 18) * 0.45
    if (dist < 0.9 && rand() > 0.014) continue
    const edge = smooth(0.74, 1.9, dist + noise(x * 1.1, z * 1.1) * 0.34)
    const thick = noise(x * 0.72, z * 0.6)
    const tall = clamp(0.65 + 0.37 * thick + 0.32 * noise(x * 0.23, z * 0.23), 0.21, 1)
    h = (0.38 + rand() * 0.45) * tall * (0.21 + 0.79 * edge)
    w = (0.012 + rand() * 0.049) * (0.4 + tall * 0.84) * (0.45 + edge * 0.55)
    if (z > 1 && z < 5 && abs(x) < 1.07) h *= 0.44 + 0.56 * smooth(0.28, 1.07, abs(x))
    seed = rand()
    lean = rand() * 0.67 - 0.35
    // A lower-density second ring keeps meadows textured in middle distance.
    if (coarse) {
      kind = -1
      w *= 2.38
      h *= 1.24
      const a = pos.length / 3
      vertex(0, -1.2)
      vertex(0, 1.2)
      vertex(1, 1)
      vertex(0.73, -0.84)
      indices.push(a, a + 1, a + 2, a, a + 1, a + 3)
      continue
    }
    kind = 0
    blade()
    if (rand() < 0.25) {
      lean -= 0.44
      seed *= 0.7
      h *= 0.7
      w *= 0.7
      blade()
    }
    const flowers = noise(x * 0.41 + 4, z * 0.5)
    let k = rand()
    const blossom = flowers > 0.16 && k < 0.096 && dist > 1.2
    if (blossom || (k < 0.076 && dist > 1.26 && thick > -0.24)) {
      kind = 1
      w = 0.008 + rand() * 0.005
      h =
        (blossom ? 0.41 + rand() * 0.38 : 0.55 + rand() * 0.58) * (0.51 + tall * 0.54) * (0.45 + 0.55 * edge)
      lean *= 0.43
      blade()
      const a = pos.length / 3
      if (blossom) {
        kind = flowers > 0.49 || rand() < 0.44 ? 3 : 4
        w = 0.039 + rand() * 0.063
        // A scalloped cup of petals and a small sunlit heart.
        vertex(0.44, 0)
        for (const [dy, dx] of petals) vertex(dy, dx)
        for (let l = 0; l < petals.length; l++) indices.push(a, a + 1 + l, a + 1 + ((l + 1) % petals.length))
        kind = 5
        const tip = pos.length / 3
        vertex(0.43, -0.25)
        vertex(0.72, -0.09)
        vertex(0.61, 0.26)
        indices.push(tip, tip + 1, tip + 2)
      } else {
        kind = 2
        w = 0.013 + rand() * 0.033
        seed = rand() * 0.63 + 0.37
        vertex(0.74, 0)
        vertex(0.91, -1)
        vertex(0.88, 0.9)
        vertex(1.11, 0)
        indices.push(a, a + 1, a + 2, a + 1, a + 2, a + 3)
      }
    }
  }
  const g = geometry({ position: [pos, 3], tuft: [tuft, 4], style: [style, 3] }, indices)
  return mesh(scene, g, blades)
}
function ring(scene, coarse) {
  const span = coarse ? 30 : 10
  const tiles = new Map()
  let prev = ''
  return (x, z) => {
    const a = floor(x / span),
      b = floor(z / span)
    if (prev === a + ',' + b) return
    prev = a + ',' + b
    const keep = new Set()
    for (let i = a - 4; i <= a + 4; i++)
      for (let j = b - 4; j <= b + 4; j++) {
        if (hypot(a - i, b - j) > 3.7) continue
        const key = i + ',' + j
        keep.add(key)
        if (!tiles.has(key)) tiles.set(key, patch(scene, i, j, coarse))
      }
    for (const [key, object] of tiles)
      if (!keep.has(key)) {
        object.geometry.dispose()
        scene.remove(object)
        tiles.delete(key)
      }
  }
}

export function meadow(scene) {
  const close = ring(scene, false),
    far = ring(scene, true)
  return (x, z) => {
    close(x, z)
    far(x, z)
  }
}
