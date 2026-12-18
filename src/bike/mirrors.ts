import * as THREE from 'three'
import { M } from './kit'

type Ring = THREE.Vector3[]
const V = THREE.Vector3

// Right pod in bike coordinates. Stations follow the silhouette of V4S-002
// from the stalk over the crown and back along the cut under the indicator.
// Each row pairs the outside edge (z,y) with the lens edge (z,y).
const profile = [
  [209, 987, 231, 995],
  [210,1001, 236,1003],
  [219,1028, 249,1016],
  [234,1055, 267,1029],
  [252,1072, 285,1040],
  [276,1081, 306,1049],
  [307,1087, 321,1052],
  [329,1086, 330,1050],
  [342,1077, 333,1046],
  [348,1062, 331,1035],
  [346,1044, 324,1024],
  [337,1025, 313,1016],
  [325,1014, 296,1010],
  [302,1006, 274,1003],
  [270, 997, 254, 998],
  [237, 987, 240, 995],
  [218, 983, 233, 993],
]

function outline(points: Ring): Ring {
  const path = new THREE.CatmullRomCurve3(points, true, 'catmullrom', .48)
  return path.getPoints(points.length * 4).slice(0, -1)
}

// Build strips with shared normals around the perimeter. A one-point terminal
// ring closes a solid without overlapping triangles at the pole.
function loft(part: THREE.Group, name: string, material: THREE.Material, rings: Ring[], hand: number) {
  const vertices: number[] = []
  const indices: number[] = []
  const uvs: number[] = []
  let start = 0
  rings.forEach((ring, row) => {
    const next = rings[row + 1]
    const end = start + ring.length
    ring.forEach((v, i) => {
      vertices.push(v.x, v.y, v.z * hand)
      uvs.push(i / ring.length, row / (rings.length - 1))
    })
    if (next) {
      const count = Math.max(ring.length, next.length)
      for (let i = 0; i < count; i++) {
        const a = start + i % ring.length, b = start + (i + 1) % ring.length
        const c = end + i % next.length, d = end + (i + 1) % next.length
        if (a !== b) indices.push(a, b, c)
        if (c !== d) indices.push(b, d, c)
      }
    }
    start = end
  })
  if (hand < 0) indices.reverse()

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = name
  part.add(mesh)
}

// The inboard edge sits farther forward. Reflective glass looks back, up
// and slightly towards the rider. Depth is measured along the X axis.
function backPlane(y: number, z: number) {
  return 1296 + .13 * (y - 1036) - .25 * (z - 277)
}

// Mold the indicator surface with a continuous highlight along the full
// diagonal. Local u follows the lamp, v is across the short axis.
function lampDepth(y: number, z: number) {
  const u = .89 * (z - 283) + .456 * (y - 1020)
  const v = .89 * (y - 1020) - .456 * (z - 283)
  return 1376 - .13 * u - .0044 * u * u - .013 * v * v + .15 * v
}
const edge = outline(profile.map(([z,y]) => new V(backPlane(y,z),y,z)))
const lamp = outline(profile.map(([, , z,y]) => new V(lampDepth(y,z),y,z)))
const center = new V(backPlane(1036,277),1036,277)
const lampCenter = new V(lampDepth(1020,283),1020,283)
const resize = (ring: Ring, pivot: THREE.Vector3, k: number, dx: number) =>
  ring.map(v => pivot.clone().lerp(v, k).add(new V(dx, 0, 0)))

function pod(part: THREE.Group, hand: number, silver: THREE.Material, lens: THREE.Material) {
  const rim = (k: number, dx: number) => resize(edge, center, k, dx)
  const aperture = (k: number, dx: number) => resize(lamp, lampCenter, k, 0).map(v => {
    v.x = lampDepth(v.y, v.z) + dx
    return v
  })

  // Subtle crown to the glass. The inset ring and front surround are
  // intentionally separate surfaces so each beveled lip catches light.
  const glass = (k: number) => rim(k, 4.1).map(v => {
    v.x += ((v.y - center.y) ** 2 + (v.z - center.z) ** 2) / 2400
    return v
  })
  loft(part, 'Convex silvered glass', silver, [
    [center.clone().add(new V(4.1,0,0))],
    ...[.2,.42,.64,.805,.878].map(glass),
  ], hand)
  loft(part, 'Recessed mirror gasket', M.rubber, [
    glass(.878), rim(.89,3.8), rim(.911,3.5), rim(.917,4.2),
  ], hand)
  loft(part, 'Rolled mirror bezel', M.black, [
    rim(.906,5.4), rim(.906,1.1), rim(.918,.1), rim(.946,0),
    rim(.967,.7), rim(.986,2.5), rim(1,7), rim(1,12), rim(.996,13.3),
  ], hand)
  loft(part, 'Shell parting line', M.rubber, [rim(.996,13.3), rim(.994,14.1)], hand)

  // Round the upper edge towards the lens. The underside stays flatter
  // and has a small break along the lower edge of the turn signal.
  const taper = (t: number, depth: number) => edge.map((v,i) => {
    const w = lamp[i]
    const pt = v.clone().lerp(w, t)
    pt.x = THREE.MathUtils.lerp(v.x + 14.7, w.x, depth)
    return pt
  })
  loft(part, 'Sculpted mirror housing', M.plastic, [
    rim(.994,14.1), rim(.999,14.7), taper(.003,.05), taper(.028,.18),
    taper(.12,.36), taper(.27,.56), taper(.45,.72), taper(.67,.86),
    taper(.86,.96), taper(.97,.996), lamp, aperture(.993,-1.3),
  ], hand)
  loft(part, 'Turn signal perimeter seal', M.rubber, [
    aperture(.993,-1.3), aperture(.985,-.9), aperture(.965,-.85),
  ], hand)
  loft(part, 'Smoked turn signal lens', lens, [
    aperture(.965,-.85), aperture(.952,.15), aperture(.91,.45),
    ...[.82,.72,.62,.52,.42,.32,.22,.12].map(k => aperture(k,.45)),
    [lampCenter.clone().add(new V(.45,0,0))],
  ], hand)
}

function stalk(part: THREE.Group, hand: number) {
  // Local tangent frame of the sloping fairing flange under the foot.
  const root = new V(1330.6,915.2,165.8)
  const normal = new V(.53,.65,.55).normalize()
  const long = new V(.74,-.67,.08).projectOnPlane(normal).normalize()
  const across = normal.clone().cross(long)
  function oval(c: THREE.Vector3, a: number, b: number, shape = 1, axis = normal): Ring {
    const pow = (f:number) => Math.sign(f) * Math.abs(f) ** shape
    const orient = new THREE.Quaternion().setFromUnitVectors(normal, axis)
    const u = long.clone().applyQuaternion(orient)
    const v = across.clone().applyQuaternion(orient)
    return Array.from({length: 32}, (_,i) => {
      const t = 2 * Math.PI * i / 32
      return c.clone().addScaledVector(u, a * pow(Math.cos(t)))
        .addScaledVector(v, b * pow(Math.sin(t)))
    })
  }
  const at = (h: number, dx = 0) => root.clone().addScaledVector(normal,h).addScaledVector(long,dx)
  loft(part, 'Cowl isolator', M.rubber, [
    [at(-3.5)], oval(at(-3.5),31,13,.8), oval(at(-.6),32,14.25,.8), oval(at(1.3),31.7,14,.8),
  ], hand)
  loft(part, 'Mirror foot', M.black, [
    oval(at(1.3),31.7,14,.8), oval(at(4.6),31,13.2,.8),
    oval(at(6.6),29.6,12.5,.8), oval(at(7.5),27.8,11.9,.8),
    oval(at(8),20,10,.8), [at(8.1)],
  ], hand)
  for (const offset of [-23.3,23.3]) {
    loft(part, 'Recessed mount screw', M.gunmetal, [
      oval(at(7,offset),4.4,4.4), oval(at(8.5,offset),4.2,4.2),
      oval(at(8.85,offset),3.6,3.6), oval(at(8.85,offset),2.3,2.3),
      oval(at(7.8,offset),2.1,2.1), [at(7.8,offset)],
    ], hand)
  }
  loft(part,'Folding pivot', M.rubber, [oval(at(7),17,10), oval(at(10),16.5,10.3)], hand)
  const shaft = new V(0,.86,.51).normalize()
  loft(part,'Tapered mirror arm', M.black, [
    oval(at(10),16.5,10.3), oval(at(12),16.8,10.5),
    oval(new V(1338,932,181),15.2,8.2,.84,normal.clone().lerp(shaft,.53).normalize()),
    oval(new V(1337,946,192),13.5,6.9,.85,shaft),
    oval(new V(1335,966,204),13.1,6.3,.85,shaft), oval(new V(1333,980,213),14.6,6.7,.85,shaft),
    oval(new V(1332,991,223),17.4,8.8,.9,shaft), oval(new V(1331,1002,230),19,10,1,shaft),
    [new V(1331,1003,230)],
  ], hand)
}

export function mirrors(): THREE.Group {
  const assembly = new THREE.Group()
  assembly.name = 'Road mirrors'
  const silver = new THREE.MeshStandardMaterial({
    name: 'Mirror • silvered glass', color: 0xe0ebef, roughness:.045, metalness:1,
  })
  const lens = new THREE.MeshPhysicalMaterial({
    name: 'Indicators • smoked lens', color: 0x696970, roughness:.32,
    metalness:.45, clearcoat:.94, clearcoatRoughness:.1,
  })
  for (const hand of [-1,1]) {
    const part = new THREE.Group()
    part.name = hand === 1 ? 'Right mirror' : 'Left mirror'
    stalk(part, hand)
    pod(part, hand, silver, lens)
    assembly.add(part)
  }
  return assembly
}
