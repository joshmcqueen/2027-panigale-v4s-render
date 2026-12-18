import * as THREE from 'three'
import { M, cyl } from './kit'

// Axial section, in mm. The wheel is authored around local +Z so the valve,
// wheel web and rim can later rotate as one unit, independently of the caliper.
type Section = [axial: number, radius: number]
type Vertex = [x: number, y: number, z: number, u: number, v: number]

const tau = Math.PI * 2
const { cos, sin, PI } = Math

/** Indexed rectangular patches. UV splits on the two closed axes share normals. */
function loft(rows: Vertex[][], reverse = false, closeU = false, closeV = false) {
  const xyz: number[] = [], uv: number[] = [], indices: number[] = []
  const width = rows[0].length, height = rows.length
  rows.forEach((row, i) => row.forEach(([x, y, z, u, v], j) => {
    xyz.push(x, y, z)
    uv.push(u, v)
    if (!i || !j) return
    const d = i * width + j, c = d - 1, b = d - width, a = b - 1
    if (reverse) indices.push(a, b, c, c, b, d)
    else indices.push(a, c, b, c, d, b)
  }))
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const normal = geometry.getAttribute('normal')
  const n = new THREE.Vector3(), m = new THREE.Vector3()
  function smooth(a: number, b: number) {
    n.fromBufferAttribute(normal, a).add(m.fromBufferAttribute(normal, b)).normalize()
    normal.setXYZ(a, n.x, n.y, n.z)
    normal.setXYZ(b, n.x, n.y, n.z)
  }
  if (closeU) for (let i = 0; i < height; ++i) smooth(i * width, (i + 1) * width - 1)
  if (closeV) for (let i = 0; i < width; ++i) smooth(i, (height - 1) * width + i)
  return geometry
}

function turn(section: Section[], slices: number, reverse = false) {
  let distance = 0
  const rows = section.map(([z, r], i) => {
    if (i) distance += Math.hypot(z - section[i - 1][0], r - section[i - 1][1])
    return Array.from({ length: slices + 1 }, (_, j): Vertex => {
      const a = j * tau / slices
      // 44 repeats around the barrel. V follows the actual curve over the lip.
      return [r * cos(a), r * sin(a), z, 44 * j / slices, distance / 30]
    })
  })
  return loft(rows, reverse, true, true)
}

function barrel(front: boolean) {
  // 17 x 3.50 and 17 x 6.00 bead seats. The stepped inside of the deep
  // drop centre and the rolled edge of the flange are visible at grazing angles.
  const w = (front ? 3.5 : 6) * 25.4 / 2
  const half: Section[] = [
    [0, 195], [9, 195], [13, 195.4], [16, 196.6],
    [w - 20, 205], [w - 16, 207.5], [w - 13, 208.25],
    [w - 3, 208.4], [w + 0.5, 209], [w + 3.5, 210.4],
    [w + 5.2, 212.4], [w + 5.6, 214.2], [w + 5.6, 217.2],
    [w + 5.3, 218.2], [w + 5.3, 219.2], [w + 6.1, 220.5],
    [w + 6.1, 223.6], [w + 5.4, 225], [w + 3.7, 225.7],
    [w + 1.3, 225.4], [w, 224.4], [w, 217.6],
    [w - 1, 215.9], [w - 15, 215.9], [w - 20, 214],
    [14, 203.6], [9, 202.5], [0, 202.5],
  ]
  return turn([...half, ...half.slice(0, -1).reverse().map(([z, r]): Section => [-z, r])], 192)
}

function hub(front: boolean) {
  const lo = front ? -74.5 : -105, hi = front ? 74.5 : 85.5
  const bore = front ? 13 : 15
  const web = front ? 44 : 51
  // Turned brake and sprocket mounting faces at the offsets shared with
  // brakes.ts and drivetrain.ts. Their respective fasteners stay in place.
  return turn([
    [lo, bore], [lo, 23], [lo + 1.75, 24.5], [lo + 1.75, 32],
    [lo, 34.5], [lo, 52], [lo + 1, 53], [lo + 9.5, 53],
    [lo + 11, 52], [lo + 12, 43], [lo + 14, 40],
    [-web - 6, 40], [-web - 1, 43], [-web + 2, 48], [-web + 6, 49],
    [web - 6, 49], [web - 2, 48], [web + 1, 43], [web + 6, 40],
    [hi - 14, 40], [hi - 12, 43], [hi - 11, 52],
    [hi - 9.5, 53], [hi - 1, 53], [hi, 52],
    [hi, 34.5], [hi - 1.75, 32], [hi - 1.75, 24.5], [hi, 23], [hi, bore],
    [hi - 1, bore], [lo + 1, bore], [lo, bore],
  ], 72, true)
}

// V4S-012, -018. Swept blades with a milled longitudinal pocket on
// either face and a transverse hole at the flared rim end.
function forgedBlade(front: boolean) {
  const height = front ? 34 : 42, tip = front ? 12 : 15
  const heel = front ? 36 : 54
  // Tuck the innermost section under the hub before the blade sweeps outward.
  const sweep = (x: number) => (x / 196 - 1) * heel + (heel - 15) * Math.max(0, 1 - x / 74) ** 2
  const holeX = 185, holeR = 5.8
  // X, half chord, half thickness, relief half-width, relief depth, opening.
  type Station = [number, number, number, number, number, number]
  const stations: Station[] = [
    [17, 15.5, height, 4, 0, 0], [28, 21.5, height, 4, 0, 0],
    [43, 20, height - 1, 6, 0, 0], [50, 18.5, height - 1.5, 8, 0, 0],
    [58, 17, height - 2, 9, 0, 0], [63, 16.5, height - 2.5, 7, 0, 0],
    [66, 16, height - 3, 3, 0.15, 0], [69, 15.6, height - 3.5, 6, 1.1, 0],
    [73, 15, height - 4, 9.5, 1.7, 0],
    [90, 14, height - 6.5, 10, 1.9, 0], [117, 12.5, height - 11, 8.6, 2.1, 0],
    [145, 11, tip + 6.5, 7.5, 1.9, 0], [161, 10.5, tip + 3, 6.6, 1.6, 0],
    [168, 10.4, tip + 1.8, 5.7, 1.4, 0], [172, 10.5, tip + 1, 4, 0.8, 0],
    [174, 10.8, tip + 0.6, 2.6, 0.2, 0], [176, 11.3, tip + 0.3, 3, 0, 0],
  ]
  const samples = 14
  for (let i = 0; i <= samples; ++i) {
    const a = i * PI / samples, x = holeX - holeR * cos(a), gap = holeR * sin(a)
    stations.push([x, 11.9 + .11 * (x - 179) + .065 * (x - 179) ** 2, tip,
      gap + 3.6, 0, gap])
  }
  stations.push([193, 29, tip + 1, 8, 0, 0], [196, 33, tip + 3, 8, 0, 0],
    [199, 34, tip + 4.2, 8, 0, 0])
  const halves = [-1, 1].map(sign => {
    const rows = stations.map(([x, w, d, inset, depth, opening]) => {
      const side = sweep(x)
      const flank: Section[] = [
        [opening, d - depth], [inset - 1.6, d - depth], [inset - .9, d - depth * .85],
        [inset - .35, d - depth * .23], [inset + .2, d], [w - 2, d],
        [w - .9, d - .38], [w - .22, d - 1.16], [w, d - 2.5],
      ]
      return [...flank, ...flank.slice().reverse().map(([u, z]) => [u, -z])]
        .map(([u, z]): Vertex => [x, side + u * sign, z, x / 200, u / 40])
    })
    return loft(rows, sign < 0)
  })
  // A real through-bore with a bevel on both ends, not a texture.
  const hole = [ [tip, holeR], [tip - .8, holeR - .8], [tip - 1.2, holeR - 1],
    [1.2 - tip, holeR - 1], [.8 - tip, holeR - .8], [-tip, holeR] ]
    .map(([z, radius]) => Array.from({ length: samples * 2 + 1 }, (_, j): Vertex => {
      const angle = (j / samples - 1) * PI, x = holeX + radius * cos(angle)
      return [x, sweep(x) + radius * sin(angle), z, j / (2 * samples), z / (2 * tip)]
    }))
  return [...halves, loft(hole, true, true)]
}

function carbonBlade(front: boolean) {
  // Each of five pairs is separated all the way to the rim. The broad
  // moulded roots taper to rounded rectangular cross sections (V4S-033, -070).
  const d = front ? 31 : 38, end = front ? 11 : 13.5
  const sections = [
    [18, 13.7, d], [35, 13.2, d - 1], [45, 12.4, d - 1.7],
    [59, 11.5, d - 3.1], [72, 10.6, d - 5.5], [94, 10, d - 8.5],
    [123, 9.6, end + 8], [151, 9.4, end + 3.8], [175, 9.4, end + 1],
    [181, 9.7, end + .4], [186, 10.2, end], [189, 11.7, end + .4],
    [192, 14.6, end + 1.4], [196, 20.4, end + 5], [200, 21, end + 7],
  ]
  const round = (value: number) => Math.sign(value) * Math.abs(value) ** .58
  return [-1, 1].map(sign => loft(sections.map(([x, w, h]) => {
    const axis = sign * (16 + x * .048)
    return Array.from({ length: 21 }, (_, j): Vertex => {
      const a = j * tau / 20
      return [x, axis + w * round(cos(a)), h * round(sin(a)), j / 5, x / 30]
    })
  }), true, true))
}

function carbonResin() {
  // Generate an interlaced carbon cloth beneath the smooth lacquer. Tangent
  // space follows the spokes lengthwise and wraps around the turned barrel.
  const res = 256
  const pixels = new Uint8Array(res * res * 4), normals = new Uint8Array(pixels.length)
  for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) {
    const u = (x - y) / 32, v = (x + y) / 32
    const warp = (Math.floor(u) + Math.floor(v)) & 1
    const a = warp ? u : v, b = warp ? v : u
    const across = a - Math.floor(a), along = b - Math.floor(b)
    const face = sin(PI * across), fold = sin(PI * along)
    const fibres = sin(tau * 9 * across) * .08 + cos(tau * 5 * across) * .06
    const value = 16 + (warp ? 50 : 23) * Math.pow(face * fold, .42) * (1 + fibres)
    const i = (y * res + x) * 4
    pixels.set([value, value + 1, value + 4, 255], i)
    const arc = 50 * cos(PI * across) * fold
    const end = -40 * cos(PI * along) * face
    normals.set([128 + arc + end, 128 + (warp ? -1 : 1) * (arc - end), 242, 255], i)
  }
  function tile(data: Uint8Array, name: string) {
    const texture = new THREE.DataTexture(data, res, res)
    texture.name = name
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.magFilter = THREE.LinearFilter
    texture.minFilter = THREE.LinearMipmapLinearFilter
    texture.anisotropy = 8
    texture.generateMipmaps = true
    texture.needsUpdate = true
    return texture
  }
  const map = tile(pixels, 'Wheel carbon • woven tow')
  map.colorSpace = THREE.SRGBColorSpace
  return new THREE.MeshPhysicalMaterial({
    name: 'Carbon wheel • clear resin', map, normalMap: tile(normals, 'Wheel carbon • tow direction'),
    normalScale: new THREE.Vector2(.46, .46), roughness: .34, metalness: .23,
    clearcoat: .85, clearcoatRoughness: .16,
  })
}

function valve(parent: THREE.Group, angle: number) {
  const valve = new THREE.Group()
  valve.name = 'Right-angle valve'
  valve.rotation.z = angle
  parent.add(valve)
  cyl(valve, M.rubber, [193,0,0], [197,0,0], 8, 20)
  cyl(valve, M.aluminum, [188,0,0], [194,0,0], 7.6, 6)
  cyl(valve, M.aluminum, [182,0,0], [189,0,0], 5, 16)
  cyl(valve, M.aluminum, [182,0,-5], [182,0,9], 5.4, 16)
  cyl(valve, M.brass, [182,0,9], [182,0,13], 4, 16)
  cyl(valve, M.black, [182,0,12], [182,0,21], 5.2, 24, 4.9)
  for (let i = 0; i < 16; i++) {
    const a = tau * i / 16
    cyl(valve, M.black, [182 + 5.1 * cos(a), 5.1 * sin(a), 13],
      [182 + 4.9 * cos(a), 4.9 * sin(a), 20], .35, 5)
  }
}

export function rims(carbon: boolean): THREE.Group {
  const set = new THREE.Group()
  set.name = carbon ? 'Carbon • paired spokes' : 'Forged aluminium • five spokes'
  const alloy = new THREE.MeshPhysicalMaterial({
    name: 'Forged aluminium • satin black', color: 0x24252a, metalness: .57,
    roughness: .36, clearcoat: .45, clearcoatRoughness: .22,
  })
  const shell = carbon ? carbonResin() : alloy
  for (const front of [true, false]) {
    const wheel = new THREE.Group()
    wheel.name = front ? 'Front rim • 3.50 × 17' : 'Rear rim • 6.00 × 17'
    wheel.position.set(front ? 1477 : 0, front ? 300 : 336, 0)
    const hoop = new THREE.Mesh(barrel(front), shell)
    hoop.name = 'Drop centre and bead flanges'
    const boss = new THREE.Mesh(hub(front), alloy)
    boss.name = 'Wheel hub'
    wheel.add(hoop, boss)
    const parts = carbon ? carbonBlade(front) : forgedBlade(front)
    const orientation = front ? PI * .286 : PI * .5
    for (let i = 0; i < 5; i++) {
      const spoke = new THREE.Group()
      spoke.name = (carbon ? 'Spoke pair ' : 'Forged spoke ') + (i + 1)
      spoke.rotation.z = orientation + i * tau / 5
      for (const part of parts) spoke.add(new THREE.Mesh(part, shell))
      wheel.add(spoke)
    }
    valve(wheel, orientation + PI)
    set.add(wheel)
  }
  return set
}
