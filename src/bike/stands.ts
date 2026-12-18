import * as THREE from 'three'
import { M, bolt, box, cyl, tube } from './kit'

type P = [number, number, number]
type Profile = [number, number][]

function part(parent: THREE.Group, name: string, pos: P): THREE.Group {
  const g = new THREE.Group()
  g.name = name
  g.position.set(...pos)
  parent.add(g)
  return g
}

// Flat forged and stamped parts in the local XY plane, centered on z = 0.
function forged(parent: THREE.Group, shape: THREE.Shape, depth: number, bevel: number, mat: THREE.Material) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - 2 * bevel, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 2, curveSegments: 8,
  })
  geometry.translate(0, 0, bevel - depth / 2)
  const mesh = new THREE.Mesh(geometry, mat)
  parent.add(mesh)
  return mesh
}

function profile(parent: THREE.Group, section: Profile, material: THREE.Material) {
  const lathe = new THREE.LatheGeometry(section.map(p => new THREE.Vector2(...p)), 40)
  lathe.rotateX(Math.PI / 2)
  const wheel = new THREE.Mesh(lathe, material)
  parent.add(wheel)
  return wheel
}

// Pairs of smoke-grey polyurethane rollers with a concave hub and a recessed bearing.
function rollers(g: THREE.Group, s: number, tread: THREE.Material) {
  const axle = part(g, 'Roller axle', [137, 35, s * 214])
  cyl(axle, M.steel, [0, 0, -42], [0, 0, 42], 5, 20)
  cyl(axle, M.red, [0, 0, -21], [0, 0, 21], 9, 24)
  for (const sign of [-1, 1]) {
    const wheel = part(axle, 'Roller', [0, 0, sign * 31])
    wheel.rotation.y = sign < 0 ? Math.PI : 0
    profile(wheel, [
      [24, -8], [30, -8], [33, -7], [34.5, -5], [35, -2], [35, 2],
      [34.5, 5], [33, 7], [30, 8], [24, 8], [24, -8],
    ], tread)
    profile(wheel, [
      [6, -9], [10, -9], [11, -8], [12, -4], [21, -4], [22, -8], [24, -8],
      [25, -7], [25, 7], [24, 8], [22, 8], [21, 3], [12, 3], [11, 7],
      [10, 8], [6, 8], [6, -9],
    ], M.blackPaint)
    for (let n = 0; n < 8; n++) {
      const a = Math.PI * n / 4
      const x = Math.cos(a), y = Math.sin(a)
      const rib = box(wheel, M.blackPaint, [16.5 * x, 16.5 * y, 4.8], [12, 2, 3.8])
      rib.rotation.z = a
    }
    cyl(wheel, M.steel, [0, 0, 7.5], [0, 0, 9.3], 9, 24)
    cyl(wheel, M.black, [0, 0, 9.3], [0, 0, 9.9], 7.5, 24)
    bolt(wheel, [0, 0, 9.9], [0, 0, 1], 6)
  }
}

// The steel hook sits in the 14 mm land of the swingarm bobbin.
// Pivot the contact center with the bike, leaving the frame of the stand level.
function lifter(g: THREE.Group, s: number) {
  const a = -.025
  const x = 1477 + (71 - 1477) * Math.cos(a) - 309 * Math.sin(a)
  const y = (71 - 1477) * Math.sin(a) + 309 * Math.cos(a)
  const fork = part(g, 'Spool cradle', [x, y, 178 * s])
  const u = new THREE.Shape()
  u.moveTo(-14, 11)
  u.lineTo(-10.8, 12)
  u.lineTo(-9.2, 0)
  u.absarc(0, 0, 9.2, Math.PI, Math.PI * 2, false)
  u.lineTo(12.5, 28)
  u.quadraticCurveTo(13, 30, 16, 29)
  u.lineTo(19, 28)
  u.lineTo(17, -5)
  u.lineTo(11, -35)
  u.lineTo(-9, -35)
  u.lineTo(-15, -3)
  u.closePath()
  forged(fork, u, 10, .7, M.steel)
  // Cross-drilled square bar, opposed lock bolt and red receiver sleeve.
  box(fork, M.gunmetal, [0,-32, s * 44], [19, 19, 92], 1.1)
  box(fork, M.black, [0,-32, s * 90.2], [15, 15, .5], .2)
  box(fork, M.red, [0,-32, s * 36], [26, 26, 50], 1.8)
  cyl(fork, M.red, [-17, -32, 36 * s], [-12, -32, 36 * s], 7, 8)
  bolt(fork, [-17, -32, 36 * s], [-1, 0, 0], 5)
  cyl(fork, M.red, [0, -57, s * 36], [0, -43, s * 36], 18.5, 28, 14)
}

/** The paddock stand is stationary in the local frame of the floor. */
export function paddock(): THREE.Group {
  const stand = new THREE.Group()
  stand.name = 'Rear paddock stand'
  const tread = new THREE.MeshPhysicalMaterial({
    name: 'Smoked polyurethane', color: 0x353235, roughness: .32,
    metalness: .10, clearcoat: .6, clearcoatRoughness: .21,
  })

  // Bent powder-coated tube. Both side rails have a straight central span
  // to seat the joining sleeves flat on the concrete (V4S-005, 029, 033).
  for (const s of [-1, 1]) {
    const g = part(stand, s > 0 ? 'RH tubular leg' : 'LH tubular leg', [0, 0, 0])
    const z = 214 * s
    tube(g, M.red, [
      [79, 295, z], [85, 268, z], [111, 190, z], [139, 115, z],
      [148, 78, z], [145, 54, z], [137, 35, z], [120, 23, z],
      [99, 18, z], [75, 17, z], [43, 17, z],
    ], 16, 24)
    cyl(g, M.red, [44, 17, z], [-216, 17, z], 16, 32)
    cyl(g, M.red, [-144, 17, z], [-209, 17, z], 17, 32)
    tube(g, M.red, [
      [-215, 17, z], [-238, 18, z], [-260, 22, z],
      [-400, 54, z], [-443, 64, z], [-466, 69, 210 * s],
      [-485, 73, 198 * s], [-496, 76, 179 * s],
      [-500, 77, 155 * s], [-500, 77, 129 * s],
    ], 16, 24)
    for (const dx of [-187, -160]) {
      bolt(g, [dx, 17, s * 197.5], [0, 0, -s], 5)
    }
    lifter(g, s)
    rollers(g, s, tread)
  }
  cyl(stand, M.red, [-500, 77, -130], [-500, 77, 130], 16, 32)
  return stand
}

function spring(leg: THREE.Group) {
  const points: THREE.Vector3[] = []
  const turns = 21
  for (let i = 0; i <= turns * 10; i++) {
    const a = i * Math.PI / 5
    points.push(new THREE.Vector3(-24 + 4.6 * Math.cos(a), 19 + i * .257, -6 + 4.6 * Math.sin(a)))
  }
  const coil = new THREE.Mesh(new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points), turns * 11, 1.14, 6, false,
  ), M.steel)
  coil.name = 'Return spring'
  leg.add(coil)
  for (const [anchor, end] of [[1, 19], [91, 19 + turns * 2.57]]) {
    cyl(leg, M.steel, [-8, anchor, -6], [-24, anchor, -6], 3.4, 16)
    cyl(leg, M.gunmetal, [-24, anchor, -6], [-26, anchor, -6], 5, 16)
    tube(leg, M.steel, [[-19.4,end,-6],[-21,anchor,-10],[-22,anchor + (anchor > 1 ? 4 : -4),-6],[-21,anchor,-2]], 1.14, 6)
  }
}

/** Kickstand attached to the left of the engine. The deployed lean is inferred.
 * The references (V4S-001, 018, 033, 036) show its cast web and spring folded up.
 */
export function kickstand(): THREE.Group {
  const stand = new THREE.Group()
  stand.name = 'Deployed side stand'
  const pivot = new THREE.Vector3(625, 232, -218)

  // Orient the foot against the horizontal floor after the bike's lean and
  // the tiny fore-aft correction for the two different tire crown profiles.
  const lean = new THREE.Euler(-.208, 0, -.00098, 'XYZ')
  const normal = new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion().setFromEuler(lean).invert())
  const y = -(750 * normal.x - 345 * normal.z + 2.72) / normal.y
  const foot = part(stand, 'Cast stand foot', [750, y, -345])
  foot.quaternion.setFromEuler(lean).invert()
  const shoe = new THREE.Shape()
  shoe.moveTo(-30, -10)
  shoe.quadraticCurveTo(-29, -16, -17, -16)
  shoe.lineTo(18, -16)
  shoe.quadraticCurveTo(28, -15, 30, -6)
  shoe.lineTo(31, 4)
  shoe.quadraticCurveTo(31, 12, 22, 13)
  shoe.lineTo(-16, 20)
  shoe.quadraticCurveTo(-26, 20, -28, 15)
  shoe.closePath()
  const pad = forged(foot, shoe, 8, 1.4, M.aluminum)
  pad.rotation.x = -Math.PI / 2
  pad.position.y = 4
  cyl(foot, M.aluminum, [0, 7, 0], [-3, 16, 2], 15, 24, 12)
  // Gently angled mounting bracket, tucked inside the rearset.
  const bracket = new THREE.Shape()
  bracket.moveTo(-73, 69)
  bracket.lineTo(-13, 74)
  bracket.lineTo(12, 42)
  bracket.lineTo(15, 0)
  bracket.quadraticCurveTo(13, -19, -10, -13)
  bracket.lineTo(-66, 46)
  bracket.closePath()
  forged(stand, bracket, 17, 2, M.gunmetal).position.set(pivot.x, pivot.y, pivot.z + 22)
  for (const x of [568, 604]) {
    cyl(stand, M.gunmetal, [x, 291, -164], [x, 291, -206], 11, 20)
    bolt(stand, [x, 291, -206], [0, 0, -1], 6)
  }
  const end = new THREE.Vector3(-4, 14, 3).applyQuaternion(foot.quaternion).add(foot.position)
  const length = end.distanceTo(pivot)
  const down = end.clone().sub(pivot).normalize()
  const out = new THREE.Vector3(0, 0, -1).projectOnPlane(down).normalize()
  const along = new THREE.Vector3().crossVectors(down, out)
  const leg = part(stand, 'Side stand arm', [pivot.x, pivot.y, pivot.z])
  leg.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, down, out))

  const arm = new THREE.Shape()
  arm.moveTo(-17, 4)
  arm.bezierCurveTo(-23,-27, 20,-27, 18,2)
  arm.lineTo(16, 26)
  arm.lineTo(9, 74)
  arm.lineTo(7, length - 38)
  arm.lineTo(11, length - 10)
  arm.lineTo(11, length)
  arm.lineTo(-9, length)
  arm.lineTo(-11, length - 44)
  arm.lineTo(-14, 81)
  arm.closePath()
  const cut = new THREE.Path()
  cut.moveTo(-8, 24)
  cut.quadraticCurveTo(-8, 20, -3, 20)
  cut.lineTo(7, 20)
  cut.lineTo(7, 33)
  cut.lineTo(-3, 62)
  cut.quadraticCurveTo(-7, 65, -7, 61)
  cut.closePath()
  arm.holes.push(cut)
  forged(leg, arm, 17, 2, M.aluminum)
  cyl(stand, M.aluminum, [625, 232, -204], [625, 232, -230], 16, 28)
  cyl(stand, M.gunmetal, [625, 232, -230], [625, 232, -231], 11, 28)
  bolt(stand, [625, 232, -231], [0, 0, -1], 9)
  spring(leg)
  // Toe tang to unfold the stand with a riding boot.
  tube(leg, M.aluminum, [[-4,length-45,0],[-18,length-39,9],[-34,length-40,18],[-46,length-50,24]], 5, 12)
  cyl(leg, M.aluminum, [-43, length-47,22], [-50,length-54,26], 7, 16)
  return stand
}
