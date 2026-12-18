import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Point = [number, number, number]
type Finish = THREE.MeshStandardMaterial
const tau = Math.PI * 2
const up = new THREE.Vector3(0, 1, 0)
const wall = -2.925
const worktop = 0.96

function finish(name: string, color: number, roughness: number, metalness = 0): Finish {
  const material = new THREE.MeshStandardMaterial({ color, roughness, metalness })
  material.name = name
  return material
}

function surface(
  name: string, w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void
) {
  const material = finish(name, 0xffffff, 0.55)
  if (typeof document === 'undefined') return material
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d')!)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  map.name = name
  material.map = map
  return material
}

function palette() {
  const led = finish('Bench task light', 0xe3f3ff, 0.46)
  led.emissive.setHex(0xa7bed2)
  return {
    enamel: finish('Graphite powder coat', 0x303439, 0.39, 0.38),
    case: finish('Satin black', 0x16191c, 0.44, 0.22),
    rubber: finish('Black rubber', 0x111315, 0.68),
    grey: finish('Cool grey steel', 0x454b50, 0.38, 0.47),
    brushed: finish('Anodized edging', 0x9da5ab, 0.39, 0.78),
    steel: finish('Tool steel', 0xa7afb6, 0.26, 0.86),
    red: finish('Carmine lacquer', 0x971718, 0.32, 0.18),
    darkRed: finish('Red rubber grip', 0x802020, 0.58),
    brass: finish('Hose coupling', 0xac8052, 0.32, 0.72),
    label: finish('Stock label', 0xbfc0b5, 0.72),
    led,
  }
}

type Materials = ReturnType<typeof palette>

// Group only the permanent pieces of each fixture by finish, so a cart or the
// helmet can be moved independently without paying for a draw per bolt.
class Fixture {
  parts = new Map<Finish, THREE.BufferGeometry[]>()

  add(m: Finish, geo: THREE.BufferGeometry, x: number, y: number, z: number) {
    if (!this.parts.has(m)) this.parts.set(m, [])
    if (!geo.index) {
      const count = geo.getAttribute('position').count
      geo.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: count }, (_, i) => i), 1))
    }
    this.parts.get(m)!.push(geo.translate(x, y, z))
  }

  box(m: Finish, at: Point, [w, h, d]: Point, radius = 0) {
    const geo = radius ? new RoundedBoxGeometry(w, h, d, 1, radius) : new THREE.BoxGeometry(w, h, d)
    this.add(m, geo, ...at)
  }

  rod(m: Finish, p: Point, q: Point, r: number, segments = 12, r2 = r) {
    const a = new THREE.Vector3(...p)
    const axis = new THREE.Vector3(...q).sub(a)
    const geo = new THREE.CylinderGeometry(r2, r, axis.length(), segments)
    a.addScaledVector(axis, 0.5)
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, axis.normalize()))
    this.add(m, geo, a.x, a.y, a.z)
  }

  tube(m: Finish, points: Point[], r: number, divisions = points.length * 3) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)))
    this.add(m, new THREE.TubeGeometry(curve, divisions, r, 6, false), 0, 0, 0)
  }

  build(name: string, x: number, y: number, z: number, yaw = 0) {
    const group = new THREE.Group()
    group.name = name
    group.position.set(x, y, z)
    group.rotation.y = yaw
    for (const [material, parts] of this.parts) {
      const geo = mergeGeometries(parts)
      const mesh = new THREE.Mesh(geo, material)
      mesh.name = name + ' · ' + material.name
      mesh.castShadow = true
      mesh.receiveShadow = true
      group.add(mesh)
    }
    return group
  }
}

function castors(f: Fixture, m: Materials, dx: number, dz: number) {
  for (const x of [-dx, dx]) for (const z of [-dz, dz]) {
    f.box(m.brushed, [x, 0.104, z], [0.044, 0.022, 0.044])
    f.rod(m.rubber, [x, 0.045, z - 0.016], [x, 0.045, z + 0.016], 0.045, 20)
    f.rod(m.grey, [x, 0.045, z - 0.017], [x, 0.045, z + 0.017], 0.028)
    for (const side of [-1, 1]) {
      f.box(m.brushed, [x, 0.071, z + side * 0.019], [0.023, 0.066, 0.004])
    }
    f.rod(m.steel, [x, 0.045, z - 0.024], [x, 0.045, z + 0.024], 0.007, 6)
  }
}

function trolley(m: Materials, x: number, index: number, red: boolean, z = wall + 0.315, yaw = 0) {
  const f = new Fixture()
  const paint = red ? m.red : m.enamel
  castors(f, m, 0.32, 0.188)
  f.box(m.case, [0, 0.503, 0], [0.766, 0.776, 0.51], 0.014)
  f.box(m.rubber, [0, 0.89, 0], [0.782, 0.025, 0.522], 0.006)
  for (const side of [-1, 1]) {
    f.box(paint, [side * 0.376, 0.505, 0.009], [0.028, 0.758, 0.51], 0.006)
    f.box(m.rubber, [side * 0.374, 0.503, 0.264], [0.032, 0.76, 0.019], 0.005)
  }
  f.box(paint, [0, 0.85, 0.256], [0.715, 0.045, 0.022], 0.003)
  f.rod(m.brushed, [0.313, 0.852, 0.268], [0.313, 0.852, 0.273], 0.013)
  f.box(m.rubber, [0.313, 0.852, 0.274], [0.012, 0.002, 0.003])
  f.box(m.label, [-0.281, 0.851, 0.268], [0.094, 0.016, 0.003])
  f.box(m.grey, [-0.259, 0.851, 0.27], [0.046, 0.004, 0.001])
  let top = 0.825
  const drawers = index % 2 ? [0.085, 0.085, 0.085, 0.128, 0.128, 0.175]
    : [0.072, 0.072, 0.072, 0.072, 0.1, 0.115, 0.183]
  for (const height of drawers) {
    f.box(paint, [0, top - height * 0.5, 0.256], [0.713, height - 0.005, 0.021], 0.003)
    f.box(m.case, [0, top - 0.021, 0.268], [0.707, 0.027, 0.006])
    f.box(m.brushed, [0, top - 0.011, 0.278], [0.686, 0.012, 0.019], 0.002)
    top -= height
  }
  return f.build('Drawer trolley ' + index, x, 0, z, yaw)
}

function bench(m: Materials) {
  const f = new Fixture()
  // Local origin is the back edge of the worktop against the wall.
  const width = 4.32
  const c = -1.2
  f.box(m.case, [c, 0.93, 0.305], [width, 0.035, 0.61], 0.004)
  f.box(m.brushed, [c, worktop - 0.009, 0.304], [width, 0.018, 0.612], 0.003)
  f.box(m.enamel, [c, 0.985, 0.043], [width, 0.05, 0.037], 0.004)
  for (const x of [-3.34, -1.626, -0.774, 0.94]) {
    for (const z of [0.045, 0.547]) {
      f.box(m.grey, [x, 0.462, z], [0.039, 0.915, 0.051])
      f.box(m.rubber, [x, 0.009, z], [0.046, 0.018, 0.06])
    }
  }
  f.box(m.case, [c, 1.4, 0.016], [width, 0.88, 0.032])
  const pegboard = surface('Perforated bench back', 2048, 420, ctx => {
    const light = ctx.createLinearGradient(0, 0, 0, 420)
    light.addColorStop(0, '#696f76')
    light.addColorStop(0.3, '#43474b')
    light.addColorStop(1, '#282a2c')
    ctx.fillStyle = light
    ctx.fillRect(0, 0, 2048, 420)
    for (let x = 9; x < 2048; x += 12) for (let y = 6; y < 420; y += 12) {
      ctx.fillStyle = '#86898c'
      ctx.fillRect(x, y + 1, 3, 3)
      ctx.fillStyle = '#101317'
      ctx.fillRect(x, y, 3, 3)
    }
  })
  f.add(pegboard, new THREE.PlaneGeometry(width, 0.88), c, 1.4, 0.0323)
  for (let i = 0; i < 6; i++) {
    const x = -3 + i * 0.72
    f.box(m.case, [x, 1.997, 0.183], [0.718, 0.365, 0.366], 0.005)
    f.box(m.enamel, [x, 2.003, 0.367], [0.711, 0.337, 0.022], 0.006)
    f.box(m.red, [x, 2.145, 0.378], [0.701, 0.014, 0.003])
    f.box(m.brushed, [x, 1.84, 0.378], [0.678, 0.011, 0.022])
    f.box(m.led, [x, 1.811, 0.253], [0.695, 0.008, 0.032])
    f.box(m.grey, [x - 0.359, 1.404, 0.035], [0.009, 0.821, 0.012])
  }
  // Full-height ventilated workshop locker at the end of the bench.
  f.box(m.case, [-3.684, 1.094, 0.28], [0.605, 2.18, 0.56], 0.006)
  f.box(m.enamel, [-3.684, 1.117, 0.562], [0.586, 2.11, 0.04], 0.007)
  f.box(m.red, [-3.684, 2.145, 0.583], [0.576, 0.014, 0.003])
  f.box(m.case, [-3.457, 1.113, 0.585], [0.048, 0.411, 0.016], 0.005)
  f.rod(m.brushed, [-3.455, 0.939, 0.602], [-3.455, 1.276, 0.602], 0.011)
  for (const y of [0.143, 1.878]) for (let i = 0; i < 6; i++) {
    f.box(m.case, [-3.684, y + i * 0.022, 0.583], [0.33, 0.01, 0.004])
    f.box(m.grey, [-3.684, y + i * 0.022 + 0.006, 0.585], [0.331, 0.004, 0.007])
  }
  return f.build('Service bench and overhead storage', 0, 0, wall)
}

function handTools(m: Materials) {
  const f = new Fixture()
  // Open-end and ring spanners suspended on individual pins.
  for (let i = 0; i < 11; i++) {
    const x = -3.161 + i * 0.073
    const r = 0.023 - i * 0.00115
    const top = 1.661
    const bottom = top - (0.331 - i * 0.018)
    f.rod(m.grey, [x, top + r * 0.55, 0.031], [x, top + r * 0.55, 0.071], 0.0026, 8)
    f.add(m.steel, new THREE.TorusGeometry(r, r * 0.24, 5, 14), x, top, 0.056)
    f.box(m.steel, [x, (top + bottom) / 2, 0.056], [r * 0.94, top - bottom - r * 2.1, 0.009], 0.003)
    f.box(m.brushed, [x, (top + bottom) / 2, 0.061], [r * 0.54, top - bottom - r * 4.2, 0.003])
    f.add(m.steel, new THREE.TorusGeometry(r * 1.27, r * 0.33, 5, 13, 4.39).rotateZ(-0.43), x, bottom, 0.056)
  }
  f.box(m.case, [-2.058, 1.464, 0.06], [0.514, 0.029, 0.065], 0.004)
  for (let i = 0; i < 9; i++) {
    const x = -2.262 + i * 0.051
    f.rod(m.steel, [x, 1.32 - (i % 3) * 0.029, 0.068], [x, 1.562, 0.068], 0.004, 8)
    f.rod(m.rubber, [x, 1.467, 0.068], [x, 1.589, 0.068], 0.015, 10, 0.018)
    f.rod(i < 5 ? m.darkRed : m.grey, [x, 1.508, 0.068], [x, 1.578, 0.068], 0.017, 10, 0.019)
  }
  // Socket rail beneath the T-handles.
  f.box(m.case, [-0.144, 1.663, 0.05], [1.042, 0.035, 0.047])
  f.box(m.grey, [-0.144, 1.17, 0.053], [1.042, 0.038, 0.053])
  for (let i = 0; i < 7; i++) {
    const x = -0.571 + i * 0.144
    const bottom = 1.28 + i * 0.023
    f.rod(m.steel, [x, bottom, 0.078], [x, 1.661, 0.078], 0.005)
    f.rod(m.steel, [x, bottom, 0.078], [x, bottom + 0.046, 0.078], 0.011)
    f.rod(m.rubber, [x - 0.058, 1.664, 0.081], [x + 0.058, 1.664, 0.081], 0.013)
    f.rod(m.darkRed, [x - 0.033, 1.664, 0.081], [x + 0.033, 1.664, 0.081], 0.014)
  }
  for (let i = 0; i < 24; i++) {
    const x = -0.611 + i * 0.04
    f.rod(m.steel, [x, 1.176, 0.057], [x, 1.224 - i * 0.0009, 0.057], 0.016 - i * 0.0004, 10)
  }

  // Air reel, hose and quick-release coupler.
  const x = 0.677, y = 1.49
  f.rod(m.grey, [x, y, 0.03], [x, y, 0.133], 0.089, 20)
  for (let i = 0; i < 5; i++) {
    f.add(m.rubber, new THREE.TorusGeometry(0.125, 0.009, 6, 30), x, y, 0.061 + i * 0.017)
  }
  f.rod(m.red, [x, y, 0.134], [x, y, 0.147], 0.147, 40)
  f.rod(m.case, [x, y, 0.147], [x, y, 0.163], 0.109, 36)
  f.rod(m.brushed, [x, y, 0.163], [x, y, 0.166], 0.037, 20)
  f.tube(m.rubber, [[x + 0.124, y, 0.124], [x + 0.138, y - 0.165, 0.121],
    [x + 0.104, 1.103, 0.178], [x, 1.081, 0.155], [x - 0.084, 1.211, 0.121]], 0.008, 32)
  f.rod(m.brass, [x - 0.083, 1.2, 0.121], [x - 0.09, 1.264, 0.117], 0.012)
  f.box(m.grey, [x - 0.09, 1.224, 0.078], [0.045, 0.022, 0.082])
  return f.build('Workshop tools and air reel', 0, 0, wall)
}

function instruments(m: Materials) {
  const f = new Fixture()
  const display = surface('Data acquisition station', 768, 432, ctx => {
    ctx.fillStyle = '#101922'
    ctx.fillRect(0, 0, 768, 432)
    ctx.fillStyle = '#26333d'
    ctx.fillRect(0, 0, 768, 37)
    ctx.fillRect(574, 50, 177, 365)
    ctx.fillStyle = '#b6ced4'
    ctx.font = 'bold 16px monospace'
    ctx.fillText('DATA    /    SESSION  01', 24, 24)
    ctx.font = '14px monospace'
    const traces = ['RPM', 'THROTTLE', 'BRAKE', 'ROLL']
    const colors = ['#c5dfec', '#5fb3ae', '#d35048', '#d2ad63']
    for (let i = 0; i < 4; i++) {
      const y = 53 + 91 * i
      ctx.fillStyle = '#30404a'
      for (let col = 0; col < 15; col++) ctx.fillRect(20 + col * 38, y, 1, 83)
      for (let row = 0; row < 5; row++) ctx.fillRect(20, y + row * 20, 532, 1)
      ctx.strokeStyle = ctx.fillStyle = colors[i]
      ctx.fillText(traces[i], 595, y + 28)
      ctx.fillRect(595, y + 44, 133 - i * 18, 4)
      ctx.lineWidth = 2
      ctx.beginPath()
      for (let px = 0; px <= 532; px++) {
        const t = px * 0.049
        const phase = 0.52 + Math.sin(t * 0.51) * 0.29 + Math.cos(t * 1.4) * 0.14
        const value = [phase + (t * 1.5 % 1) * 0.07,
          THREE.MathUtils.clamp(2.2 * phase - 0.55, 0, 1), Math.max(0, 1.12 - phase * 2.6),
          0.5 + Math.sin(t * 1.18) * Math.pow(1 - phase, 0.5) * 0.43][i]
        ctx.lineTo(20 + px, y + 74 - value * 65)
      }
      ctx.stroke()
    }
  })
  display.emissiveMap = display.map
  display.emissive.setHex(0x899ca4)
  f.box(m.case, [0, 1.408, 0.137], [0.703, 0.407, 0.046], 0.009)
  f.box(m.grey, [0, 1.408, 0.08], [0.113, 0.21, 0.1], 0.012)
  f.add(display, new THREE.PlaneGeometry(0.678, 0.381), 0, 1.408, 0.161)
  f.box(m.led, [0.31, 1.212, 0.161], [0.005, 0.002, 0.001])
  f.tube(m.rubber, [[0.164, 1.33, 0.14], [0.141, 1.093, 0.096], [0.043, 1.003, 0.055]], 0.004)
  f.box(m.case, [-0.05, 0.972, 0.412], [0.437, 0.024, 0.159], 0.006)
  for (let j = 0; j < 6; j++) {
    for (let i = 0; i < 22; i++) {
      if (j === 5 && i > 2 && i < 9) continue
      const space = i === 2 && j === 5
      f.box(m.enamel, [i * 0.019 - 0.25 + (space ? 0.057 : 0), 0.987, 0.353 + j * 0.023],
        [space ? 0.131 : 0.016, 0.009, 0.018])
    }
  }
  f.add(m.case, new THREE.SphereGeometry(1, 14, 8).scale(0.033, 0.021, 0.058), 0.254, 0.974, 0.418)

  // Workshop consumables on the far end of the counter.
  for (let i = 0; i < 5; i++) {
    const x = 1.228 + i * 0.082
    const h = worktop + (i % 2 ? 0.144 : 0.196)
    f.rod(i < 3 ? m.brushed : m.enamel, [x, worktop, 0.216], [x, h, 0.216], 0.032, 14)
    f.rod(m.case, [x, h - 0.126, 0.216], [x, h - 0.015, 0.216], 0.0326, 14)
    f.rod(i < 2 ? m.red : m.grey, [x, h, 0.216], [x, h + 0.036, 0.216], 0.031, 14)
    f.rod(m.label, [x, h - 0.049, 0.216], [x, h - 0.036, 0.216], 0.033, 14)
  }
  return f.build('Telemetry station', -1.2, 0, wall)
}

function helmet(m: Materials) {
  const f = new Fixture()
  const shellFinish = finish('Helmet pearl graphite', 0x878b8a, 0.22, 0.43)
  const shield = finish('Smoked visor', 0x161e27, 0.095, 0.58)
  // Each station stores height, half width, depth and fore/aft offset.
  type Station = [number, number, number, number]
  const shell: Station[] = [
    [0, 0.095, 0.128, 0.018], [0.022, 0.112, 0.149, 0.022],
    [0.055, 0.122, 0.161, 0.015], [0.109, 0.128, 0.156, -0.003],
    [0.181, 0.129, 0.154, -0.009], [0.212, 0.124, 0.141, -0.008],
    [0.241, 0.106, 0.122, -0.007], [0.263, 0.078, 0.098, -0.011],
    [0.278, 0.045, 0.062, -0.014], [0.283, 0.001, 0.001, -0.014]
  ]
  function loft(mat: Finish, rows: Station[], arc = Math.PI, scale = 1) {
    const pos: number[] = [], uv: number[] = [], index: number[] = []
    const segs = 32
    rows.forEach(([height, width, depth, offset], j) => {
      for (let i = 0; i <= segs; i++) {
        const angle = (2 * i / segs - 1) * arc
        pos.push(width * scale * Math.sin(angle), height, depth * scale * Math.cos(angle) + offset)
        uv.push(i / segs, j / (rows.length - 1))
        const a = j * (segs + 1) + i
        if (i > 0 && j > 0) index.push(a - segs - 2, a - segs - 1, a, a - segs - 2, a, a - 1)
      }
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(index)
    g.computeVertexNormals()
    f.add(mat, g, 0, 0, 0)
  }
  loft(shellFinish, shell)
  loft(m.case, [[0.101, 0.136, 0.163, 0], [0.183, 0.136, 0.161, -0.004], [0.201, 0.134, 0.159, -0.006]], 1.72)
  loft(shield, [[0.108, 0.138, 0.165, 0], [0.155, 0.14, 0.167, -0.002],
    [0.177, 0.139, 0.166, -0.004], [0.196, 0.136, 0.161, -0.005]], 1.61)
  loft(m.red, [[0.059, 0.123, 0.162, 0.014], [0.07, 0.125, 0.164, 0.009]], Math.PI, 1.012)
  loft(m.case, [[0, 0.099, 0.13, 0.018], [0.012, 0.108, 0.142, 0.022]])
  f.box(m.case, [0, 0.049, 0.174], [0.066, 0.035, 0.014], 0.006)
  for (const side of [-1, 1]) {
    f.rod(m.rubber, [side * 0.123, 0.146, -0.006], [side * 0.141, 0.146, -0.006], 0.021)
    f.rod(m.brushed, [side * 0.14, 0.146, -0.006], [side * 0.143, 0.146, -0.006], 0.01)
    f.tube(m.case, [[side * 0.06, 0.238, 0.091], [side * 0.059, 0.262, 0.054],
      [side * 0.051, 0.275, -0.019]], 0.007)
  }
  return f.build('Full-face helmet', -2.785, worktop, wall + 0.35, 0.54)
}

function spares(m: Materials) {
  const f = new Fixture()
  // Section of a loose racing slick, with rolled shoulders and an open bead.
  const section = [
    [0.216, -0.076], [0.218, -0.088], [0.24, -0.096], [0.27, -0.1], [0.29, -0.094],
    [0.304, -0.084], [0.316, -0.063], [0.329, -0.032], [0.332, 0], [0.329, 0.032],
    [0.316, 0.063], [0.304, 0.084], [0.29, 0.094], [0.27, 0.1], [0.24, 0.096],
    [0.218, 0.088], [0.216, 0.076], [0.269, 0.076], [0.307, 0.036], [0.307, -0.036],
    [0.269, -0.076], [0.216, -0.076]
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const slick = finish('Scrubbed slick', 0x232428, 0.78)
  const tape = finish('Stock identification tape', 0xb49a61, 0.63)
  for (let i = 0; i < 4; i++) {
    const y = i * 0.2 + 0.1
    const x = i === 2 ? 0.014 : 0
    f.add(slick, new THREE.LatheGeometry(section, 44), x, y, 0)
    const label = new THREE.CylinderGeometry(0.33225, 0.33225, 0.041, 6, 1, true, -0.67 + i * 0.33, 0.183)
    f.add(i === 3 ? tape : m.label, label, x, y, 0)
  }
  // A second spare leans against the pile, with its contact point on the floor.
  const tilt = 0.19
  const upright = new THREE.LatheGeometry(section, 44).rotateZ(Math.PI / 2 + tilt)
  upright.computeBoundingBox()
  f.add(slick, upright, 0.476, -upright.boundingBox!.min.y, 0)
  return f.build('Spare racing tires', 2.173, 0, -2.57, -0.18)
}

function transport(m: Materials) {
  const f = new Fixture()
  for (const x of [-0.76, 0.46]) {
    const h = x > 0 ? 0.83 : 0.58
    f.box(m.case, [x, h * 0.5, 0], [1.107, h, 0.634], 0.013)
    for (const side of [-1, 1]) {
      for (const z of [-0.313, 0.313]) {
        f.box(m.grey, [x + side * 0.545, h * 0.5, z], [0.029, h, 0.026], 0.004)
      }
      for (const y of [0.02, h - 0.155, h - 0.02]) {
        f.box(m.brushed, [x, y, side * 0.315], [1.114, 0.023, 0.022])
        f.box(m.grey, [x + side * 0.548, y, 0], [0.021, 0.023, 0.634])
      }
      f.box(m.brushed, [x + side * 0.34, h - 0.155, 0.33], [0.071, 0.095, 0.012], 0.006)
      f.box(m.enamel, [x + side * 0.34, h - 0.155, 0.338], [0.046, 0.035, 0.006])
    }
    f.box(m.brushed, [x, h * 0.4, 0.319], [0.188, 0.095, 0.015], 0.007)
    f.box(m.case, [x, h * 0.4, 0.328], [0.158, 0.068, 0.008])
    f.box(m.grey, [x, h * 0.4, 0.339], [0.131, 0.021, 0.023], 0.006)
  }
  return f.build('Equipment flight cases', -7.411, 0, 0.5, Math.PI / 2)
}

export function tools(): THREE.Group {
  const m = palette()
  const equipment = new THREE.Group()
  equipment.name = 'Paddock equipment'
  equipment.add(bench(m), handTools(m), instruments(m), helmet(m), spares(m), transport(m))
  ;[-2.886, -2.06, -0.34, 0.486].forEach((x, i) => equipment.add(trolley(m, x, i + 1, i === 1)))
  equipment.add(trolley(m, -3.19, 5, true, 2.52, Math.PI - 0.14))
  return equipment
}
