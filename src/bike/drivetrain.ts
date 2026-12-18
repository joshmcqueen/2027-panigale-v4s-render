import * as T from 'three'
import {mergeGeometries, mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {M, bolt, cyl} from './kit'

// 520 chain, 42T rear, 16T front per Ducati US MY27. V4S-012, 018 and
// 063 show the plate scallops, the drilled web and the flanged hardware.
const pitch = 15.875
const tau = 2 * Math.PI
const pitchRadius = (n: number) => pitch / (2 * Math.sin(Math.PI / n))
const rearRadius = pitchRadius(42), frontRadius = pitchRadius(16)
const rearPhase = Math.PI / 2 - Math.PI / 42
const spanLinks = 43

// The concealed countershaft location is estimated. Use two straight runs
// plus 22 + 8 chords around the sprockets to fit a whole number of links.
const drop = rearRadius * Math.sin(rearPhase) - frontRadius
const distance = pitch / 2 + Math.sqrt((spanLinks * pitch) ** 2 - drop ** 2)
const incline = Math.asin((438 - 336) / distance)
const polar = (r: number, angle: number) => new T.Vector2(r * Math.cos(angle), r * Math.sin(angle))

function pins() {
  const joints: T.Vector2[] = []
  for (let i = 0; i <= 22; i++) {
    joints.push(polar(rearRadius, rearPhase + i * tau / 42))
  }
  const top = joints[0], bottom = joints[22]
  const lower = new T.Vector2(distance, -frontRadius)
  const upper = new T.Vector2(distance, frontRadius)
  // Deflect the slack run across its chord to keep link pitches uniform.
  const sag = new T.Vector2(lower.y - bottom.y, bottom.x - lower.x).setLength(4)
  for (let i = 1; i < spanLinks; i++) {
    const t = i / spanLinks
    joints.push(bottom.clone().lerp(lower, t).addScaledVector(sag, 4 * t * (1 - t)))
  }
  for (let i = 0; i <= 8; i++) {
    const p = polar(frontRadius, -Math.PI / 2 + i * tau / 16)
    p.x += distance
    joints.push(p)
  }
  for (let i = 1; i < spanLinks; i++) joints.push(upper.clone().lerp(top, i / spanLinks))
  return joints
}

// The side plates have a rounded waist between the two circular pin bosses.
function plate(outer: boolean) {
  const radius = outer ? 6.6 : 7.05
  const hs = pitch / 2
  const outline = new T.Shape()
  const angle = 2.04
  const neck = hs + radius * Math.cos(angle), height = radius * Math.sin(angle)
  outline.moveTo(neck, -height)
  outline.absarc(hs, 0, radius, -angle, angle, false)
  outline.quadraticCurveTo(0, height - 2.6, -neck, height)
  outline.absarc(-hs, 0, radius, Math.PI - angle, Math.PI + angle, false)
  outline.quadraticCurveTo(0, -height + 2.6, neck, -height)
  const bevel = 0.23
  const geometry = new T.ExtrudeGeometry(outline, {
    depth: 2 - 2 * bevel, curveSegments: 4,
    bevelSegments: 1, bevelSize: bevel, bevelThickness: bevel,
  })
  return mergeVertices(geometry.translate(0, 0, bevel - 1))
}

function chain() {
  const group = new T.Group()
  group.name = '520 roller chain'
  const joints = pins()
  const inner = plate(false), outer = plate(true)
  const roll = new T.CylinderGeometry(5.06, 5.06, 6.5, 12, 1, true).rotateX(Math.PI / 2)
  const seal = new T.CylinderGeometry(5.3, 5.3, 1.32, 10, 1, true).rotateX(Math.PI / 2)
  const head = new T.CylinderGeometry(1.99, 2.75, 1.18, 10).rotateX(Math.PI / 2)
  const plates: T.BufferGeometry[] = [], barrels: T.BufferGeometry[] = []
  const rivets: T.BufferGeometry[] = [], seals: T.BufferGeometry[] = []
  joints.forEach((a, i) => {
    const b = joints[(i + 1) % joints.length]
    const theta = Math.atan2(b.y - a.y, b.x - a.x)
    const isOuter = i % 2 === 0
    const link = isOuter ? outer : inner
    barrels.push(roll.clone().translate(a.x, a.y, 0))
    for (const sign of [-1, 1]) {
      plates.push(link.clone().rotateZ(theta).translate(
        (a.x + b.x) / 2, (a.y + b.y) / 2, sign * (isOuter ? 7.5 : 4.25)))
      seals.push(seal.clone().translate(a.x, a.y, sign * 5.875))
      rivets.push(head.clone().rotateX(sign < 0 ? Math.PI : 0).translate(a.x, a.y, sign * 9.06))
    }
  })
  // Keep each set of repeated details in one mesh for draw cost and glTF.
  function batch(name: string, parts: T.BufferGeometry[], material: T.Material) {
    const mesh = new T.Mesh(mergeGeometries(parts), material)
    mesh.name = name
    group.add(mesh)
  }
  batch('Nickel side plates', plates, M.aluminum)
  batch('Hardened rollers', barrels, M.gunmetal)
  batch('Oil seals', seals, M.rubber)
  batch('Peened pins', rivets, M.steel)
  return group
}

function roundHole(shape: T.Shape, angle: number, offset: number, r: number) {
  const center = polar(offset, angle)
  const hole = new T.Path()
  hole.absarc(center.x, center.y, r, 0, tau, true)
  shape.holes.push(hole)
}

function rearCutouts(web: T.Shape) {
  // A circular port and two rounded, tapered ports in each 72-degree sector.
  for (let sector = 0; sector < 5; sector++) {
    const center = Math.PI / 2 + sector * tau / 5
    roundHole(web, center, 62.5, 11.35)
    roundHole(web, center, 88.5, 2.4)
    for (const side of [-1, 1]) {
      const angle = center + side * tau / 15
      const slot: T.Vector2[] = []
      for (let i = 0; i < 16; i++) {
        const phase = i * tau / 16
        const r = 11.55 + 1.15 * Math.cos(3 * phase)
        const vertex = polar(r, phase)
        vertex.x += 78
        slot.push(vertex.rotateAround(new T.Vector2(), angle))
      }
      web.holes.push(new T.Path(slot))
    }
  }
}

function sprocket(teeth: 42 | 16) {
  const rear = teeth === 42
  const radius = pitchRadius(teeth)
  const phase = rear ? rearPhase : -Math.PI / 2
  const group = new T.Group()
  group.name = rear ? '42T rear sprocket' : '16T countershaft'
  const points: T.Vector2[] = []
  for (let i = 0; i < teeth; i++) {
    // Each circular seat is concentric with a roller. Tips fall halfway
    // between seats, allowing clearance once the profile is chamfered.
    const theta = phase + i * tau / teeth
    for (let n = -3; n <= 3; n++) {
      const a = n * 0.44
      const seat = new T.Vector2(radius - 5.5 * Math.cos(a), 5.5 * Math.sin(a))
      points.push(seat.rotateAround(new T.Vector2(), theta))
    }
    for (const sign of [-1, 1]) {
      points.push(polar(radius + 4, theta + Math.PI / teeth + sign * 0.75 / radius))
    }
  }
  const web = new T.Shape(points)
  roundHole(web, 0, 0, rear ? 31 : 14)
  if (rear) rearCutouts(web)
  else for (let i = 0; i < 6; i++) roundHole(web, tau * i / 6, 24, 4.75)

  const geometry = new T.ExtrudeGeometry(web, {
    depth: 5.1, curveSegments: 12, bevelThickness: 0.32, bevelSize: 0.32, bevelSegments: 1,
  }).translate(0, 0, -2.55)
  const disc = new T.Mesh(geometry, M.black)
  disc.name = 'Drilled steel web and teeth'
  group.add(disc)

  // Hub ends at z=-105 in bike space. The rear carrier nests against it.
  if (rear) {
    cyl(group, M.gunmetal, [0,0,15], [0,0,2.85], 53, 48)
    cyl(group, M.steel, [0,0,2.9], [0,0,-3.3], 28, 40)
    cyl(group, M.black, [0,0,-3.3], [0,0,-7], 22, 32)
    for (let i = 0; i < 5; i++) {
      const {x,y} = polar(46.5, Math.PI / 2 + (i + 0.5) * tau / 5)
      cyl(group, M.aluminum, [x,y,-2.85], [x,y,-4.7], 9.1, 24, 8.75)
      cyl(group, M.steel, [x,y,-4.7], [x,y,-11], 7.05, 12, 6.6)
      cyl(group, M.chrome, [x,y,-11], [x,y,-11.6], 6.6, 12, 6)
      cyl(group, M.black, [x,y,-11.6], [x,y,-11.8], 4.4, 16)
      cyl(group, M.aluminum, [x,y,-11.8], [x,y,-12.3], 3.5, 12, 3)
    }
  } else {
    cyl(group, M.gunmetal, [0,0,17], [0,0,-3], 17.5)
    cyl(group, M.steel, [0,0,-3], [0,0,-11], 16, 6)
    cyl(group, M.black, [0,0,-11], [0,0,-12], 7.5)
  }
  return group
}

// The small molded cover between the generator case and the swingarm
// pivot hides the countershaft in V4S-001. Leave the rear of the case open.
function countershaftCover() {
  const cover = new T.Group()
  cover.name = 'Countershaft cover'
  function panel(section: number[][], z: number, depth: number, bevel: number) {
    const shape = new T.Shape(section.map(([x,y]) => new T.Vector2(x,y)))
    const shell = new T.ExtrudeGeometry(shape, {
      depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3,
    })
    const piece = new T.Mesh(shell, M.plastic)
    piece.position.z = z
    cover.add(piece)
  }
  panel([[625,436],[627,484],[658,506],[681,506],[719,482],[735,449],
    [735,397],[720,380],[671,381],[650,396]], -146, 9, 2.8)
  panel([[630,443],[632,464],[677,474],[719,462],[724,437],[690,416],
    [653,404]], -150, 3, 2)
  for (const [x,y] of [[669,499],[726,403]]) {
    cyl(cover, M.black, [x,y,-98], [x,y,-149], 7, 20)
    bolt(cover, [x,y,-149], [0,0,-1], 5, M.gunmetal)
  }
  return cover
}

export function drivetrain(): T.Group {
  const drive = new T.Group()
  drive.name = 'Final drive'
  const transmission = new T.Group()
  transmission.position.set(0, 336, -120)
  transmission.rotation.z = incline
  const front = sprocket(16)
  front.position.x = distance
  transmission.add(sprocket(42), front, chain())
  drive.add(transmission, countershaftCover())
  return drive
}
