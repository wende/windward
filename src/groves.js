import * as T from 'three'
import { random, height, shrines, TAU, sin, cos, max, hypot, floor } from './land.js'
import { geometry, mesh, shader, shade, tint } from './paint.js'
import { nearFirs } from './firs.js'
import { foliageAtlas, leafFall } from './foliage.js'

export function groves(scene, solids, vines) {
  const rand = random(417),
    range = (a, b) => a + rand() * (b - a)
  const batches = new Map()
  const firs = [],
    deciduous = []
  const atlas = foliageAtlas()
  function tuft(x, y, z, w, h, kind, value, hue, tilt) {
    const key = floor(x / 136) + ',' + floor(z / 136)
    if (!batches.has(key)) batches.set(key, { pos: [], data: [], col: [], idx: [] })
    const b = batches.get(key),
      a = b.pos.length / 3,
      shade = [value, hue, tilt]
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
      const k = 0.78 + 0.72 * max(0, -normal.x + 0.62 * normal.y)
      inks.push(...tint(0x5e3d39, k), ...tint(0x4d353d, k))
      const q = a + 2 * i,
        f = a + ((i + 1) % 6) * 2
      ids.push(q, f, q + 1, q + 1, f, f + 1)
    }
  }
  function tree(x, z, H, autumn = true, big = false) {
    const y = height(x, z) - 0.31
    if (y < 0.3) return
    if (autumn) deciduous.push({ x, y, z, h: H, big })
    const hue = autumn ? range(0.02, 0.88) : range(1.1, 1.94)
    const stretch = range(0.85, 1.12)
    const yaw = rand() * TAU
    // Roots, wind-bent trunk and scaffold limbs. Branches start at different
    // heights along the trunk. Extend into the joints to avoid visible gaps.
    const point = (dx, dy, dz) => new T.Vector3(x + dx * H, y + dy * H, z + dz * H)
    function wood(a, b, start, end) {
      const offset = b
        .clone()
        .sub(a)
        .normalize()
        .multiplyScalar(H * 0.52)
      const u = a.clone().addScaledVector(offset, -start)
      const v = b.clone().addScaledVector(offset, end)
      limb(u.x, u.y, u.z, v.x, v.y, v.z, H * start, H * end)
    }
    const root = point(0, -0.08, 0)
    const base = point(-0.035, 0.172, 0.016)
    const elbow = point(0.045, 0.356, 0.025)
    const fork = point(0.013, 0.531, -0.017)
    const tip = point(0.117, 0.817, 0.004)
    wood(root, base, 0.078, 0.047)
    wood(base, elbow, 0.048, 0.042)
    wood(elbow, fork, 0.043, 0.033)
    wood(fork, tip, 0.033, 0.014)
    if (big)
      for (let i = 0; i < 6; i++) {
        const a = i * 2.39
        wood(base, point(cos(a) * 0.161, -0.019, sin(a) * 0.161), 0.038, 0.017)
      }
    solids.push({ x, y, z, r: H * 0.06, top: elbow.y })
    function crown(center, r, light) {
      const dx = center.x - x,
        dz = center.z - z
      const value = light - (dx * 0.168 + dz * 0.11) / H
      const density = big ? 15 : 7
      for (let j = 0; j < density; j++) {
        const angle = j * 2.4 + yaw
        const reach = j === 0 ? 0 : range(0.25, 1.035)
        const offset = j === 0 ? -0.086 : range(-0.34, 0.57) - reach * 0.19
        const width = r * (j === 0 ? 2.36 : range(0.86, 1.78))
        tuft(
          center.x + cos(angle) * r * reach,
          center.y + offset * r,
          center.z + sin(angle) * r * reach,
          width,
          width * range(0.49, 0.85),
          floor(rand() * 4),
          value + offset * 0.39 + range(-0.09, 0.09),
          hue,
          range(-0.24, 0.39),
        )
      }
      if (big) shade(center.x + H * 0.55, center.z + H * 0.235, r * 1.41, r * 0.95, 0.48, 0.29)
    }
    // Sweep the lower limbs out, then arc upwards into the crown.
    const count = big ? 12 : 8
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1),
        angle = i * 2.4 + yaw
      const distance = (0.507 - 0.35 * t) * range(0.73, 1.2) * stretch
      const dx = cos(angle) * distance,
        dz = sin(angle) * distance
      const attach =
        t < 0.46 ? elbow.clone().lerp(fork, 0.12 + t * 1.65) : fork.clone().lerp(tip, (t - 0.46) * 1.24)
      const end = point(0.136 + dx, 0.635 + t * 0.35 + range(-0.074, 0.085), dz)
      const knee = attach.clone().lerp(end, 0.51)
      knee.y -= 0.068 * H
      knee.x += range(-0.052, 0.028) * H
      const wrist = knee.clone().lerp(end, 0.63)
      wrist.z += 0.043 * H
      wrist.y += 0.028 * H
      wood(attach, knee, 0.025 - 0.009 * t, 0.014)
      wood(knee, wrist, 0.014, 0.008)
      wood(wrist, end, 0.009, 0.002)
      const brightness = 0.34 + 0.316 * t + range(-0.043, 0.05)
      const radius = range(0.132, 0.223) * H
      crown(end, radius, brightness)
      if (big || i % 3 === 0) {
        const branch = point(0.163 + dx - dz * 0.45, (end.y - y) / H - range(0.031, 0.138), dz + dx * 0.42)
        const node = knee.clone().lerp(branch, 0.61)
        node.y -= H * 0.037
        wood(knee, node, 0.012, 0.006)
        wood(node, branch, 0.006, 0.0018)
        crown(branch, radius * 0.57, brightness - 0.064)
      }
    }
    shade(x + H * 0.48, z + H * 0.22, H * 0.77, H * 0.44, 0.65, 0.39)
    shade(x, z, H * 0.16, H * 0.14, 0.83)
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
    const c = rand() < 0.81 ? range(0.06, 0.32) : range(0.4, 0.96)
    for (let j = 0; j < n; j++) {
      const u = x + range(-22, 22),
        v = z + range(-25, 25),
        y = height(u, v)
      if (y < 2 || hypot(u, v) < 65 || shrines.some((s) => hypot(s.x - u, s.z - v) < 14)) continue
      const h = range(5.5, 19)
      const width = h * range(0.49, 0.84),
        sprite = 4 + floor(rand() * 3),
        value = range(0.4, 0.68)
      firs.push({ x: u, y, z: v, h, width, value, hue: c })
      tuft(u, y + h * 0.425, v, width, h, sprite, value, c, range(-0.032, 0.032))
      shade(u + h * 0.22, v + h * 0.09, h * 0.55, h * 0.29, 0.63, 0.4)
    }
  }
  for (let i = 0; i < 82; i++) {
    const a = rand() * TAU,
      r = range(22, 112)
    tree(-292 + r * cos(a), -326 + r * sin(a), range(7, 16), true)
  }
  // Trail the same brushwork down the broken arches and through the
  // understorey, joining the green canopies with the meadow.
  for (const { x, y, z, length } of vines) {
    for (let i = 0; i <= length; i += 0.28) {
      const size = (1 - (i * 0.63) / length) * range(0.84, 1.78)
      tuft(
        x + 0.22 * sin(i * 1.62 + x),
        y - i,
        z + range(0.04, 0.31),
        size,
        size * range(1, 1.68),
        floor(rand() * 4),
        0.6 - 0.42 * (i / length),
        1.69,
        range(-0.17, 0.23),
      )
    }
  }
  for (const fir of firs) {
    if (rand() > 0.36) continue
    for (let j = 0; j < 4; j++) {
      const u = fir.x + range(-4, 4),
        v = fir.z + range(-3, 3)
      const y = height(u, v)
      if (y < 1.6) continue
      const size = range(1.16, 4.14)
      tuft(
        u,
        y + size * 0.137,
        v,
        size,
        size * 0.762,
        floor(rand() * 4),
        range(0.23, 0.48),
        range(1.16, 1.91),
        range(-0.39, 0.45),
      )
      shade(u + size * 0.27, v, size * 0.72, size * 0.51, 0.6, 0.51)
    }
  }
  const bark = shader(
    `
    attribute vec3 pigment;
    varying vec3 vColor,vP;
    void main(){
      vP=position;
      vColor=pigment;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
    `
    varying vec3 vColor,vP;
    void main(){
      vec2 uv=vec2(vP.x+vP.z*.78,vP.y)*vec2(.31,.038);
      float streak=texture2D(uPaper,uv).r-.5;
      vec3 bark=vColor*(1.+streak*.56);
      bark+=vec3(.132,.08,.019)*smoothstep(.2,.37,streak);
      gl_FragColor=vec4(grade(fog(bark,vP)),1.);
    }
  `,
    { side: T.DoubleSide },
  )
  for (const { wood, inks, ids } of trunks.values())
    mesh(scene, geometry({ position: [wood, 3], pigment: [inks, 3] }, ids), bark)
  const foil = shader(
    `
    attribute vec4 info;
    attribute vec3 pigment;
    varying vec4 vPaint;
    varying vec2 vUv;
    varying vec3 vP;
    void main(){
      vec2 uv=vec2(mod(info.w,2.),floor(info.w*.5));
      vUv=(vec2(mod(info.z,4.),floor(info.z*.25))+uv)*vec2(.25,.5);
      vec3 right=vec3(viewMatrix[0][0],0.,viewMatrix[2][0]);
      vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
      float fir=step(4.,info.z);
      float a=pigment.z+.027*sin(uTime*1.34+position.x*.72+position.z);
      vec2 offset=mat2(cos(a),sin(a),-sin(a),cos(a))*info.xy;
      vec3 p=position+right*offset.x+mix(up,vec3(0.,1.,0.),fir)*offset.y;
      float gust=sin(position.x*.81+position.z*.49-uTime*1.68);
      p.x+=uv.y*(.105*gust+.044*sin(p.x*3.+p.z*1.92+uTime*2.89));
      vPaint=vec4(pigment.xy,fir,distance(position,uHero));
      vP=p;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    `
    uniform sampler2D uAtlas;
    varying vec2 vUv;
    varying vec4 vPaint;
    varying vec3 vP;
    vec3 canopy(float l,float tint){
      float g=step(1.,tint);
      float h=fract(tint);
      vec3 dark=mix(vec3(.32,.107,.136),vec3(.066,.199,.18),g);
      vec3 mid=mix(mix(vec3(.821,.232,.088),vec3(.96,.428,.079),h),
        mix(vec3(.205,.416,.212),vec3(.501,.548,.161),h),g);
      vec3 sun=mix(mix(vec3(1.,.559,.121),vec3(1.,.791,.138),h),
        mix(vec3(.565,.725,.221),vec3(.816,.828,.266),h),g);
      vec3 rim=mix(vec3(1.,.934,.497),vec3(.97,.939,.482),g);
      vec3 c=mix(dark,mid,smoothstep(.04,.475,l));
      c=mix(c,sun,smoothstep(.434,.759,l));
      return mix(c,rim,smoothstep(.733,1.02,l));
    }
    void main(){
      vec4 texel=texture2D(uAtlas,vUv);
      float edge=smoothstep(.25,.59,texel.a);
      if(edge<.04) discard;
      vec3 ray=vP-cameraPosition;
      float d=length(ray);
      vec3 target=uHero+vec3(0.,1.24,0.)-cameraPosition;
      float depth=dot(ray,target)/dot(target,target);
      float avoid=length(ray-target*depth);
      float screen=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      if(vPaint.z>.5 && screen>=smoothstep(61.,93.,vPaint.w))discard;
      float fade=1.-smoothstep(.76,1.21,depth);
      if(d<1.35||(depth<1.17&&screen<fade*(1.-smoothstep(.102,.318,avoid/d))))discard;
      float mark=texel.r/texel.a;
      float tint=vPaint.y;
      float value=vPaint.x+.73*(mark-.5);
      vec3 col=canopy(value,tint);
      if(vPaint.z>.5){
        float l=clamp(value+.147*(vUv.y*2.-1.5),0.,1.);
        vec3 sun=mix(vec3(.229,.506,.36),vec3(.58,.65,.246),tint);
        col=mix(vec3(.057,.164,.199),sun,l*l);
        col+=vec3(.136,.134,.042)*smoothstep(.72,.99,l);
      }
      gl_FragColor=vec4(grade(fog(col,vP)),edge);
    }`,
    {
      uniforms: { uAtlas: { value: atlas } },
      side: T.DoubleSide,
      alphaToCoverage: true,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.ZeroFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
    },
  )
  for (const b of batches.values()) {
    const g = geometry({ position: [b.pos, 3], pigment: [b.col, 3], info: [b.data, 4] }, b.idx)
    g.computeBoundingSphere()
    g.boundingSphere.radius += 12
    mesh(scene, g, foil)
  }
  leafFall(scene, deciduous)
  return nearFirs(scene, firs, atlas)
}
