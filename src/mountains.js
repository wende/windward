import * as T from 'three'
import { worldCenter } from './land.js'
import { shader, mesh } from './paint.js'
import { mountainRange } from './relief.js'

const rockPaint = shader(
  `
  attribute float exposure;
  varying float vSun;
  varying vec3 vP,vN;
  void main(){
    vP=position;
    vN=normal;
    vSun=exposure;
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  }`,
  `
  varying float vSun;
  varying vec3 vP,vN;
  void main(){
    vec3 n=normalize(vN);
    vec3 eye=vP-cameraPosition;
    float d=length(eye);
    float warm=sat(-eye.x/d*.75-eye.z/d*.42);
    // Streaks of granite, broken by the shorter strokes of exposed scree.
    vec2 uv=vec2(dot(vP.xz,vec2(.78,.65))+.39*vP.y,vP.y-.13*vP.z);
    vec4 paint=texture2D(uPaper,uv*.0023);
    vec2 scrape=vec2(uv.y,uv.x)*vec2(.0013,.00084);
    float grain=brush(scrape+paint.r*.004)-.5;
    float chip=(paint.b-.5)*.81+grain*.58+(paint.r-.5)*.44;
    float h=vP.y;
    float face=dot(n,normalize(vec3(-1.,.61,-.31)));
    float light=smoothstep(.17,.33,face+chip*.65)*smoothstep(.25,.68,vSun+chip*.48);
    float frost=h+158.*(n.y-.54)+chip*135.+56.*(paint.r-.5);
    float snow=smoothstep(420.,468.,frost);
    float ledge=smoothstep(.29,.56,n.y+chip*.48+.0016*(h-475.));
    snow*=.21+.79*ledge;
    vec3 stone=mix(vec3(.198,.331,.567),vec3(.72,.663,.67),light);
    vec3 ice=mix(vec3(.55,.72,.926),vec3(1.104,.982,.858),light);
    vec3 col=mix(stone,ice,snow);
    col+=.048*face+.086*chip+.038*grain;
    float mist=1.-smoothstep(140.,538.,h+paint.r*58.-29.);
    float air=.209+.31*smoothstep(1120.,2870.,d);
    vec3 horizon=mix(vec3(.52,.752,.884),vec3(1.,.872,.727),warm*.69);
    col=mix(col,horizon,air*(1.-.53*snow));
    col=mix(col,mix(horizon,vec3(.83,.891,.91),.22),mist*.96);
    gl_FragColor=vec4(grade(col),1.);
  }`,
  { side: T.DoubleSide },
)

export function peaks(scene) {
  const { pos, idx, exposure, sectors, cols, rows } = mountainRange()
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(pos, 3))
  g.setAttribute('exposure', new T.BufferAttribute(exposure, 1))
  g.setIndex(new T.BufferAttribute(idx, 1))
  g.translate(0, 0, worldCenter)
  g.computeVertexNormals()
  // Keep the boundary normals continuous and cull unseen sectors.
  for (let i = 0; i < sectors; i++) {
    const part = new T.BufferGeometry()
    for (const [name, attribute] of Object.entries(g.attributes)) part.setAttribute(name, attribute)
    const count = cols * rows * 6
    const indices = g.index.array.subarray(i * count, (i + 1) * count)
    const box = new T.Box3(),
      point = new T.Vector3()
    for (const k of indices) box.expandByPoint(point.fromBufferAttribute(g.attributes.position, k))
    part.setIndex(new T.BufferAttribute(indices, 1))
    part.boundingSphere = box.getBoundingSphere(new T.Sphere())
    mesh(scene, part, rockPaint)
  }
}

// Long veils of sunlit vapour crossing the passes at two different depths.
export function veils(scene) {
  const mat = shader(
    `
    varying vec2 vUv;
    void main(){
      vUv=uv;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
    `
    varying vec2 vUv;
    varying vec3 vP;
    void main(){
      vec2 uv=vUv;
      vec2 p=uv*vec2(12.,.78)-vec2(uTime*.0008,0.);
      vec4 mass=texture2D(uPaper,p);
      float detail=brush(p*vec2(1.7,.58));
      float shape=mass.r*.77+mass.b*.18+.15*detail;
      float edge=abs(uv.y-.44)*.67;
      float density=smoothstep(.57,.74,shape-edge);
      float soft=smoothstep(.31,.8,shape-edge);
      float a=(density*.44+soft*.28)*smoothstep(.0,.22,uv.y)*(1.-smoothstep(.64,.99,uv.y));
      vec3 col=mix(vec3(.804,.87,.94),vec3(1.,.955,.86),smoothstep(.34,.75,shape));
      gl_FragColor=vec4(grade(col),a);
    }`,
    { side: T.BackSide, transparent: true, depthWrite: false },
  )
  for (const [r, h, w] of [
    [1690, 352, 231],
    [1250, 217, 146],
  ]) {
    const g = new T.CylinderGeometry(r, r, w, 144, 1, true).rotateY(2.24).translate(0, h, worldCenter)
    mesh(scene, g, mat)
  }
}
