import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Point = [number, number, number]
type Finish = THREE.MeshStandardMaterial

// All dimensions in meters. The pit apron begins at x = 3.5. The back and
// side walls are a compressed working bay, built to surround an orbit camera.
const FRONT = 3.5
const BACK = -8
const HALF_WIDTH = 3
const CEILING = 4.5
const OPENING = 5.6
const LINTEL = 3
const KICK = 1.15

// Keep the important pieces separable while batching the many small fittings.
class Assembly {
  parts = new Map<Finish, THREE.BufferGeometry[]>()

  add(m: Finish, g: THREE.BufferGeometry) {
    if (!this.parts.has(m)) this.parts.set(m, [])
    this.parts.get(m)!.push(g.index ? g.toNonIndexed() : g)
  }

  box(m: Finish, size: Point, at: Point, edge = 0) {
    const geo = edge > 0
      ? new RoundedBoxGeometry(...size, 1, edge)
      : new THREE.BoxGeometry(...size)
    this.add(m, geo.translate(...at))
  }

  bar(m: Finish, from: Point, to: Point, r: number, segments = 12) {
    const begin = new THREE.Vector3(...from)
    const end = new THREE.Vector3(...to)
    const mid = new THREE.Vector3().lerpVectors(begin, end, 0.5)
    const v = end.sub(begin)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize())
    const g = new THREE.CylinderGeometry(r, r, v.length(), segments)
    this.add(m, g.applyQuaternion(q).translate(mid.x, mid.y, mid.z))
  }

  finish(parent: THREE.Group, name: string) {
    const group = new THREE.Group()
    group.name = name
    for (const [mat, geos] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(geos), mat)
      mesh.name = name + ' · ' + mat.name
      mesh.receiveShadow = true
      group.add(mesh)
    }
    this.parts.clear()
    parent.add(group)
  }
}

function material(name: string, color: number, roughness: number, metalness = 0): Finish {
  return new THREE.MeshStandardMaterial({ name, color, roughness, metalness })
}

// Tileable, deterministic concrete. Smooth broad variations in cement tone,
// vertical form marks and fine aggregate keep the large wall areas from
// reading as flat sheets. These maps are also available without a DOM.
function castSurface() {
  const n = 512
  const a = new Float32Array(n * n)
  let seed = 27
  const noise = () => ((seed = Math.imul(1664525, seed) + 1013904223 | 0) >>> 0) / 4294967296 - 0.5
  function layer(nx: number, ny: number, weight: number) {
    const v = Float32Array.from({ length: nx * ny }, () => noise() * weight)
    for (let y = 0; y < n; y++) {
      const vy = y * ny / n
      const y0 = Math.floor(vy)
      const y1 = (y0 + 1) % ny
      const f = vy - y0
      for (let x = 0; x < n; x++) {
        const vx = x * nx / n
        const x0 = Math.floor(vx)
        const x1 = (x0 + 1) % nx
        const t = vx - x0
        a[y * n + x] += (v[y0 * nx + x0] * (1 - t) + v[y0 * nx + x1] * t) * (1 - f)
          + (v[y1 * nx + x0] * (1 - t) + v[y1 * nx + x1] * t) * f
      }
    }
  }
  layer(6, 5, 19)
  layer(26, 16, 11)
  layer(115, 80, 10)
  layer(260, 6, 7)
  const rgba = new Uint8Array(n * n * 4)
  for (let i = 0; i < a.length; i++) {
    const x = i % n, y = Math.floor(i / n)
    const edge = Math.min(x, n - 1 - x, y, n - 1 - y)
    const pit = noise() > 0.492 ? 32 : 0
    const value = Math.round(153 + a[i] + 17 * noise() - pit - Math.max(0, 12 - edge) * 2.0)
    rgba[4 * i] = value
    rgba[4 * i + 1] = value + 1
    rgba[4 * i + 2] = value + 3
    rgba[4 * i + 3] = 255
  }
  const t = new THREE.DataTexture(rgba, n, n)
  t.name = 'Board cast aggregate'
  t.colorSpace = THREE.SRGBColorSpace
  t.generateMipmaps = true
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.magFilter = THREE.LinearFilter
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

function finishes() {
  const aggregate = castSurface()
  const wall = material('Cast concrete', 0xa3a5a7, 0.88)
  const base = material('Charcoal paint', 0x41454a, 0.74)
  wall.map = base.map = aggregate
  const light = material('Opal diffuser', 0xe8edef, 0.55)
  light.emissive.setHex(0xe5f2ff)
  light.emissiveIntensity = 2.1
  return {
    wall, base, light,
    recess: material('Recess', 0x11161a, 0.88),
    panel: material('Anodized ribbed panel', 0x41484e, 0.59, 0.35),
    steel: material('Structural steel', 0x292f34, 0.55, 0.48),
    track: material('Galvanized zinc', 0x777d81, 0.46, 0.61),
    graphite: material('Graphite powder coat', 0x33393f, 0.49, 0.22),
    pipe: material('Red fire line', 0x79241e, 0.49, 0.16),
    glass: material('Dark wired glass', 0x14252e, 0.18, 0.42),
    digit: material('Bay stencil', 0x32383c, 0.84),
    enamel: material('Off-white enamel', 0xafb3b3, 0.5, 0.2),
  }
}

type Materials = ReturnType<typeof finishes>

function sideWalls(root: THREE.Group, m: Materials) {
  const walls = new Assembly()
  const structure = new Assembly()
  const services = new Assembly()
  const grids = [BACK, -4.65, 1.5, FRONT]
  const center = (FRONT + BACK) / 2
  const width = FRONT - BACK
  for (const s of [-1, 1]) {
    const z = (depth: number) => s * (HALF_WIDTH - depth)
    walls.box(m.recess, [width, CEILING, .1], [center, CEILING / 2, z(-.07)])
    for (let bay = 0; bay < grids.length - 1; bay++) {
      const span = grids[bay + 1] - grids[bay]
      const count = Math.round(span / 1.5)
      const w = span / count
      for (let k = 0; k < count; k++) {
        const x = grids[bay] + (k + .5) * w
        walls.box(m.base, [w - .006, KICK - .004, .09], [x, KICK / 2, z(.01)], .003)
        // Formwork joints and four recessed form-tie marks in each panel.
        for (let j = 0; j < 3; j++) {
          const h = (CEILING - KICK) / 3
          const y = KICK + (j + .5) * h
          walls.box(m.wall, [w - .006, h - .006, .05], [x, y, z(-.025)], .004)
          if (j < 2) {
            for (const dx of [-w / 2 + .155, w / 2 - .155]) {
              for (const dy of [-.39, .39]) {
                walls.bar(m.graphite, [x + dx, y + dy, z(-.003)], [x + dx, y + dy, z(.001)], .015, 10)
              }
            }
          }
        }
      }
    }
    // A folded metal kicker protects the lower wall. No protrusion into
    // the cabinet backs at ±2.925 m.
    walls.box(m.steel, [width, .106, .021], [center, .053, z(.063)])
    walls.box(m.graphite, [width, .035, .078], [center, KICK, z(.025)], .004)
    walls.box(m.track, [width, .006, .012], [center, KICK + .011, z(.063)])

    for (const x of [-7.83, -4.65, 1.5]) {
      structure.box(m.wall, [.288, CEILING, .216], [x, CEILING / 2, z(.095)], .012)
      structure.box(m.base, [.292, KICK, .22], [x, KICK / 2, z(.098)], .01)
      structure.box(m.steel, [.31, .1, .234], [x, .05, z(.10)], .005)
      structure.box(m.steel, [.312, .084, .37], [x, 3.946, z(.145)], .006)
      for (const dx of [-.119, .119]) {
        structure.box(m.track, [.017, 1.14, .015], [x + dx, .61, z(.213)], .002)
        for (const y of [.21, 1.07]) {
          structure.bar(m.steel, [x + dx, y, z(.217)], [x + dx, y, z(.227)], .008, 6)
        }
      }
    }
    // High level acoustic wall cladding above a pair of service conduits.
    walls.box(m.graphite, [width, 1.42, .056], [center, 3.61, z(.027)])
    for (let x = BACK + .08; x < FRONT; x += .098) {
      walls.box(m.panel, [.052, 1.42, .026], [x, 3.61, z(.068)])
    }
    for (const y of [2.9, 4.32]) {
      walls.box(m.steel, [width, .028, .084], [center, y, z(.05)])
    }
    for (const y of [2.34, 2.42, 2.69]) {
      const radius = y > 2.5 ? .033 : .016
      const pipe = y > 2.5 ? m.pipe : m.track
      services.bar(pipe, [-7.8, y, z(.249)], [2.79, y, z(.249)], radius)
      // Return into the side wall before reaching the shutter guide.
      const elbow = new THREE.CubicBezierCurve3(
        new THREE.Vector3(2.79, y, z(.249)), new THREE.Vector3(2.862, y, z(.249)),
        new THREE.Vector3(2.92, y, z(.191)), new THREE.Vector3(2.92, y, z(.119))
      )
      services.add(pipe, new THREE.TubeGeometry(elbow, 8, radius, 12))
      services.bar(pipe, [2.92, y, z(.119)], [2.92, y, z(.011)], radius)
      services.bar(m.steel, [2.92, y, z(.014)], [2.92, y, z(-.003)], radius + .017)
      for (let x = -7.38; x < 2.79; x += 1.12) {
        services.bar(m.steel, [x - .016, y, z(.249)], [x + .016, y, z(.249)], radius + .004)
        services.box(m.steel, [.024, .024, .23], [x, y, z(.132)])
      }
    }

    // Cable ladder. Open rungs cast fine shadows into the darker top of
    // the bay and pick up a long edge highlight from the pit side.
    for (const gap of [.47, .79]) {
      services.box(m.track, [10.2, .09, .012], [-2.71, 3.875, z(gap)])
    }
    for (let x = -7.69; x < 2.39; x += .225) {
      services.box(m.track, [.025, .02, .32], [x, 3.84, z(.63)])
    }
    for (let i = 0; i < 4; i++) {
      const gap = .53 + .057 * i
      services.bar(m.recess, [-7.8, 3.877, z(gap)], [2.4, 3.877, z(gap)], .026, 8)
    }
  }
  walls.finish(root, 'Precast sides and liner')
  structure.finish(root, 'Structural piers')
  services.finish(root, 'Distribution runs')
}

// Two-part stencils painted on the rear precast bay. Flat vector surfaces
// keep the lettering crisp in a close shot and in reflected views.
function numberPanel(root: THREE.Group, m: Materials) {
  const mark = new Assembly()
  const origin = new THREE.Vector3(-5.49, 1.73, -2.998)
  function stencil(mat: Finish, dx: number, points: [number, number][]) {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x + .12 * y, y)))
    const geo = new THREE.ShapeGeometry(shape).scale(.65, .65, 1)
    mark.add(mat, geo.translate(origin.x + dx, origin.y - .325, origin.z))
  }
  stencil(m.digit, -.434, [[0,.69],[0,.87],[.13,1],[.49,1],[.62,.87],[.62,.56],[.41,.4],[.22,.5],[.42,.65],[.42,.78],[.37,.82],[.24,.82],[.19,.77],[.19,.69]])
  stencil(m.digit, -.434, [[.20,.48],[.39,.38],[.21,.24],[.21,.18],[.62,.18],[.62,0],[0,0],[0,.33]])
  stencil(m.digit, .036, [[0,1],[.61,1],[.61,.84],[.385,.43],[.19,.43],[.4,.82],[0,.82]])
  stencil(m.digit, .036, [[.182,.406],[.375,.406],[.19,0],[-.02,0]])
  stencil(m.pipe, -.572, [[0,1],[.055,1],[.055,0],[0,0]])
  mark.finish(root, 'Pit bay 27')
}

function ceiling(root: THREE.Group, m: Materials) {
  const roof = new Assembly()
  const lamps = new Assembly()
  const width = FRONT - BACK
  const center = (FRONT + BACK) / 2
  roof.box(m.graphite, [width, .16, 6], [center, CEILING + .08, 0])
  for (let x = BACK + .1; x < FRONT; x += .21) {
    roof.box(m.steel, [.07, .064, 6], [x, CEILING - .032, 0])
  }
  for (const x of [-7.83, -4.65, 1.5, 3.21]) {
    roof.box(m.steel, [.038, .414, 5.92], [x, 4.205, 0])
    for (const y of [3.996, 4.416]) {
      roof.box(m.steel, [.23, .032, 5.95], [x, y, 0])
    }
    for (const z of [-2.63, -1.9, -.68, .68, 1.9, 2.63]) {
      roof.box(m.steel, [.197, .39, .02], [x, 4.206, z])
    }
  }

  // Exposed underside is at 3.45 m. The matching area lights live with
  // the app light rig, not in this set.
  for (const x of [1.4, -.7, -2.8, -4.9, -7]) {
    // The two front lamps sit below the raised door on side-supported
    // cross rails. Hanging cables through the door would impede its track.
    lamps.box(m.steel, [.072, .065, 5.99], [x, 3.554, 0], .003)
    lamps.box(m.graphite, [.165, .062, 4.39], [x, 3.495, 0], .006)
    lamps.box(m.enamel, [.133, .013, 4.33], [x, 3.462, 0], .003)
    lamps.box(m.light, [.105, .01, 4.3], [x, 3.455, 0], .004)
    for (const z of [-2.81, 2.81]) {
      lamps.box(m.steel, [.136, .135, .032], [x, 3.542, z], .003)
      if (x < -.3) {
        lamps.bar(m.track, [x, 3.575, z], [x, CEILING, z], .006, 8)
      }
    }
  }
  roof.finish(root, 'Ceiling beams and soffit')
  lamps.finish(root, 'Suspended batten lights')
}

function pitDoor(root: THREE.Group, m: Materials) {
  const door = new Assembly()
  const lintel = new Assembly()
  lintel.box(m.wall, [.17, CEILING - LINTEL, 6.13], [FRONT + .065, (CEILING + LINTEL) / 2, 0], .008)
  lintel.box(m.steel, [.20, .052, 5.74], [FRONT + .05, LINTEL + .026, 0])
  const jamb = (2 * HALF_WIDTH - OPENING) / 2
  for (const s of [-1, 1]) {
    const z = s * (HALF_WIDTH - jamb / 2)
    lintel.box(m.wall, [.31, LINTEL, jamb], [FRONT -.005, LINTEL / 2, z], .01)
    lintel.box(m.graphite, [.33, 1.15, .21], [FRONT -.005, .575, z], .006)
    lintel.box(m.steel, [.046, 3, .13], [3.326, 1.5, z])
    lintel.box(m.recess, [.045, 3, .021], [3.36, 1.5, s * 2.804])

    // Continuous return channels with a 550 mm radius to the horizontal.
    const corner = new THREE.CurvePath<THREE.Vector3>()
    const side = s * 2.8
    const y = 3.095
    const r = .55
    const a = new THREE.Vector3(3.29, y, side)
    const b = new THREE.Vector3(3.29 - r, y + r, side)
    const k = r * .552285
    corner.add(new THREE.LineCurve3(new THREE.Vector3(a.x, .045, side), a))
    corner.add(new THREE.CubicBezierCurve3(a, a.clone().add(new THREE.Vector3(0, k, 0)), b.clone().add(new THREE.Vector3(k, 0, 0)), b))
    corner.add(new THREE.LineCurve3(b, new THREE.Vector3(-.52, b.y, side)))
    const channel = new THREE.Shape()
    channel.moveTo(-.029, -.026)
    channel.lineTo(.029, -.026)
    channel.lineTo(.029, .026)
    channel.lineTo(.020, .026)
    channel.lineTo(.020, -.017)
    channel.lineTo(-.020, -.017)
    channel.lineTo(-.020, .026)
    channel.lineTo(-.029, .026)
    channel.closePath()
    door.add(m.track, new THREE.ExtrudeGeometry(channel, { extrudePath: corner, steps: 78, bevelEnabled: false }))
    for (const h of [.16, .65, 1.48, 2.31, 2.88]) {
      door.box(m.track, [.076, .063, .091], [3.30, h, s * 2.855])
      door.bar(m.steel, [3.248, h, s * 2.873], [3.27, h, s * 2.873], .012, 6)
    }
    for (const x of [-.462, .65, 1.81, 2.65]) {
      door.box(m.track, [.04, .862, .043], [x, 4.07, side])
    }
    door.bar(m.graphite, [3.268, 3.91, s * 2.52], [3.268, 3.91, s * 2.69], .122, 24)
    door.box(m.track, [.2, .288, .043], [3.371, 3.91, s * 2.72])
  }
  door.bar(m.track, [3.268, 3.91, -2.73], [3.268, 3.91, 2.73], .032)
  for (let p = 0; p < 6; p++) {
    const x = .012 + p * .49
    door.box(m.graphite, [.484, .051, 5.48], [x, 3.645, 0], .004)
    for (const z of [-2.66, -1.34, 0, 1.34, 2.66]) {
      door.box(m.track, [.104, .007, .055], [x - .243, 3.616, z])
      door.bar(m.steel, [x - .243, 3.61, z - .036], [x - .243, 3.61, z + .036], .01, 8)
    }
    for (const s of [-1, 1]) {
      door.bar(m.track, [x, 3.645, s * 2.68], [x, 3.645, s * 2.794], .013, 8)
    }
  }
  lintel.finish(root, 'Pit lane portal')
  door.finish(root, 'Raised sectional door and return rails')
}

function paddockDoor(root: THREE.Group, m: Materials) {
  const door = new Assembly()
  door.box(m.wall, [.145, CEILING, 6.05], [BACK - .0725, CEILING / 2, 0])
  // Closed paddock-side door and its upper inspection windows.
  door.box(m.recess, [.022, 3.14, 4.2], [-7.989, 1.57, 0])
  for (let i = 0; i < 7; i++) {
    const y = .224 + .448 * i
    door.box(m.panel, [.023, .443, 4.08], [-7.967, y, 0], .005)
    if (i === 5) {
      for (let j = 0; j < 5; j++) {
        const z = (j - 2) * .785
        door.box(m.recess, [.01, .303, .736], [-7.952, y, z], .004)
        door.box(m.glass, [.006, .272, .705], [-7.946, y, z], .002)
      }
    } else {
      for (const offset of [-.136, -.068, 0, .068, .136]) {
        door.box(m.graphite, [.008, .009, 4.07], [-7.954, y + offset, 0])
      }
    }
  }
  for (const z of [-2.08, 2.08]) {
    door.box(m.steel, [.059, 3.155, .102], [-7.971, 1.5775, z])
  }
  door.box(m.steel, [.059, .086, 4.24], [-7.971, 3.159, 0])
  door.finish(root, 'Paddock shutter')
}

export function architecture(): THREE.Group {
  const root = new THREE.Group()
  root.name = 'Portimão · Pit 27'
  const m = finishes()
  sideWalls(root, m)
  numberPanel(root, m)
  ceiling(root, m)
  pitDoor(root, m)
  paddockDoor(root, m)
  return root
}
