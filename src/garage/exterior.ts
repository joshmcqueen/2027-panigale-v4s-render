import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type XYZ = [number, number, number]
type Random = () => number
const STAND_CENTER = 21
const STAND_SPAN = 80

// The exterior is a set extension for the open door. The low, pale roof,
// floodlights, track paint and olive hills take their cues from V4S-026/129.
// The track itself and the exact layout of the paddock are outside this set.
export function exterior(): THREE.Group {
  const outside = new THREE.Group()
  outside.name = 'Portimão | Pit lane and horizon'
  let seed = 825389
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }

  surface(outside, random)
  barrier(outside, random)
  grandstand(outside, random)
  skyline(outside, random)
  return outside
}

function add(parent: THREE.Group, name: string, geometry: THREE.BufferGeometry,
             options: THREE.MeshStandardMaterialParameters) {
  const material = new THREE.MeshStandardMaterial(options)
  material.name = name
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = name
  parent.add(mesh)
  return mesh
}

// Batch small repeated parts while retaining distinct material finishes.
class Sections {
  private segments: THREE.BufferGeometry[] = []

  private section(color: number, xyz: XYZ, dimensions: XYZ, rotation: THREE.Quaternion) {
    const geometry = new THREE.BoxGeometry(...dimensions)
    geometry.applyQuaternion(rotation).translate(...xyz)
    const rgb = new THREE.Color(color)
    const colors = new THREE.BufferAttribute(new Float32Array(3 * geometry.attributes.position.count), 3)
    for (let i = 0; i < colors.count; ++i) colors.setXYZ(i, rgb.r, rgb.g, rgb.b)
    geometry.setAttribute('color', colors)
    this.segments.push(geometry)
  }

  box(color: number, xyz: XYZ, dimensions: XYZ, roll = 0) {
    const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll)
    this.section(color, xyz, dimensions, rotation)
  }

  beam(color: number, start: XYZ, end: XYZ, width: number) {
    const a = new THREE.Vector3(...start)
    const b = new THREE.Vector3(...end)
    const d = b.clone().sub(a)
    const length = d.length()
    const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
    this.section(color, a.lerp(b, 0.5).toArray(), [width, length, width], rotation)
  }

  finish(parent: THREE.Group, name: string, roughness: number, metalness = 0) {
    const geometry = mergeGeometries(this.segments)
    add(parent, name, geometry, {vertexColors: true, roughness, metalness})
    this.segments = []
  }
}

function drawnTexture(width: number, height: number,
                      draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 4
  return texture
}

function surface(parent: THREE.Group, random: Random) {
  // The ground starts just beneath the garage threshold to prevent a light leak.
  const road = drawnTexture(1024, 1024, ctx => {
    const im = ctx.createImageData(1024, 1024)
    for (let i = 0; i < im.data.length; i += 4) {
      const value = 186 + 50 * (random() + random() - 1) - (random() < 0.04 ? 58 : 0)
      im.data[i] = value
      im.data[i + 1] = value
      im.data[i + 2] = value + 2
      im.data[i + 3] = 255
    }
    ctx.putImageData(im, 0, 0)
    // Very faint rubber, not competing with the contact patches in the garage.
    for (let i = 0; i < 14; ++i) {
      const x = random() * 1024
      ctx.strokeStyle = 'rgba(35,30,27,0.042)'
      ctx.lineWidth = 3 + 14 * random()
      ctx.beginPath()
      ctx.moveTo(x, -8)
      ctx.bezierCurveTo(x + 7, 270, x - 15, 690, x, 1032)
      ctx.stroke()
    }
  })
  const slab = (name: string, start: number, end: number, color: number) => {
    const geometry = new THREE.PlaneGeometry(end - start, 216)
    geometry.rotateX(-Math.PI / 2).translate((start + end) / 2, -0.002, 0)
    const uv = geometry.getAttribute('uv')
    for (let i = 0; i < uv.count; ++i) {
      uv.setXY(i, uv.getX(i) * (end - start) / 6, uv.getY(i) * 36)
    }
    const m = add(parent, name, geometry, {color, roughness: 0.88, map: road})
    m.receiveShadow = true
  }
  slab('Pit apron | coarse concrete', 3.47, 10.2, 0xd4d0c9)
  slab('Fast lane and asphalt', 10.2, 65, 0x89898c)

  const paint = new Sections()
  const stripe = (x: number, w: number, color: number) => {
    paint.box(color, [x, -0.002, 0], [w, 0.004, 216])
  }
  stripe(3.69, 0.11, 0x3e4141)
  stripe(3.62, 0.012, 0x97989a)
  stripe(3.76, 0.012, 0x97989a)
  stripe(4.28, 0.088, 0xf1eedd)
  stripe(9.96, 0.46, 0x537ead)
  stripe(9.67, 0.12, 0xf4f1df)
  stripe(10.26, 0.13, 0xf4f1df)
  stripe(15.7, 0.14, 0xf2efe6)
  stripe(16.48, 1.4, 0x436c9d)
  stripe(17.26, 0.16, 0xf2efe6)
  stripe(20.5, 0.14, 0xfff9ed)
  stripe(38.1, 1.32, 0x3d669c)
  for (let i = -12; i < 12; ++i) {
    paint.box(0x868686, [6.83, -0.002, i * 6], [6.1, 0.0025, 0.018])
    paint.box(0xf6f1dc, [6.99, -0.002, i * 6 + 2.69], [4.58, 0.004, 0.078])
    paint.box(0xf6f1dc, [8.61, -0.002, i * 6 + 2.4], [0.112, 0.004, 0.49])
  }
  for (let i = -53; i < 53; ++i) {
    paint.box(i % 2 ? 0xbe393a : 0xeee6d5, [36.8, -0.002, 1 + i * 2], [1.18, 0.01, 2])
  }
  paint.finish(parent, 'Painted limits and starting grid', 0.78)
}

function barrier(parent: THREE.Group, random: Random) {
  const wall = new Sections()
  const rail = new Sections()
  const fenceCenter = 18.95
  wall.box(0x63676b, [19, 0.39, 0], [0.46, 0.78, 168])
  wall.box(0x9b9c9a, [19, 0.89, 0], [0.51, 0.08, 168])
  wall.box(0x666862, [18.72, 0.084, 0], [0.12, 0.17, 168])
  wall.box(0x8c8b7d, [18.71, 0.81, 0], [0.14, 0.078, 168])
  rail.box(0xe1e4e8, [18.73, 0.904, 0], [0.22, 0.085, 168])
  rail.box(0x9ca6b5, [18.76, 1.31, 0], [0.082, 0.09, 168])
  for (let i = -28; i < 28; ++i) {
    const z = i * 3
    wall.box(i % 3 ? 0xc6c5c0 : 0xc1bfba, [19, 0.423, z + 1.5], [0.5, 0.846, 2.982])
    rail.box(0x8f9599, [fenceCenter, 1.96, z], [0.108, 2.1, 0.088])
    rail.beam(0x838b91, [fenceCenter, 3, z], [19.34, 3.48, z], 0.079)
    rail.box(0x63696d, [18.92, 1.1, z], [0.12, 0.26, 0.18])
    rail.box(0x6b7782, [18.76, 1.08, z], [0.065, 0.46, 0.065])
  }
  for (const y of [1.12, 2.98, 3.18, 3.44]) {
    rail.box(0x727a7d, [y < 3 ? 18.96 : 18.95 + (y - 3) * 0.8, y, 0], [0.033, 0.032, 168])
  }
  for (const h of [0.18, 0.45, 0.72]) rail.box(0x848c91, [40.5, h, 0], [0.16, 0.24, 180], -0.08)
  wall.finish(parent, 'Cast pit wall sections', 0.88)
  rail.finish(parent, 'Galvanized catch fence and track rails', 0.53, 0.42)

  // Accumulated grime darkens the base of each panel and runs down in
  // narrow streaks from the attachment holes just below the safety rail.
  const grain = drawnTexture(1024, 128, ctx => {
    const im = ctx.createImageData(1024, 128)
    for (let x = 0; x < 1024; ++x) {
      const marks = 15 * random() + (x % 62 < 3 ? random() * 40 : 0)
      for (let y = 0; y < 128; ++y) {
        const i = (y * 1024 + x) * 4
        const v = 210 + 55 * random() - marks * Math.exp(-y * .02) - 82 * (y / 128) ** 4
        im.data[i] = v
        im.data[i + 1] = v - 1
        im.data[i + 2] = v - 5
        im.data[i + 3] = 255
      }
    }
    ctx.putImageData(im, 0, 0)
    for (let j = 0; j < 3; ++j) {
      for (const dx of [35, 307]) {
        for (const y of [16, 96]) {
          ctx.fillStyle = '#797771'
          ctx.fillRect(j * 1024 / 3 + dx, y, 4, 4)
        }
      }
    }
  })
  grain.repeat.set(18, 1)
  const facing = new THREE.PlaneGeometry(162, 0.72)
  facing.rotateY(-Math.PI / 2).translate(18.73, 0.478, 0)
  add(parent, 'Weathered barrier face', facing, { map: grain, roughness: 0.92 })

  // Thin translucent weave with mipmapping avoids aliasing in the distant fence.
  const map = drawnTexture(128, 128, ctx => {
    ctx.strokeStyle = '#515a5e'
    ctx.lineWidth = 2.3
    for (let i = -4; i < 4; ++i) {
      ctx.beginPath()
      ctx.moveTo(0, i * 32)
      ctx.lineTo(128, i * 32 + 128)
      ctx.moveTo(128, i * 32)
      ctx.lineTo(0, i * 32 + 128)
      ctx.stroke()
    }
  })
  map.repeat.set(336, 4)
  const wire = new THREE.PlaneGeometry(168, 2)
  wire.rotateY(-Math.PI / 2).translate(19.01, 1.96, 0)
  add(parent, 'Trackside wire mesh', wire, {
    map, transparent: true, depthWrite: false, roughness: 0.76, opacity: 0.68,
  })
}

function grandstand(parent: THREE.Group, random: Random) {
  const structure = new Sections()
  const steel = new Sections()
  const concrete = 0xada9a3
  const shade = 0x676e72
  const center = STAND_CENTER
  const span = STAND_SPAN
  const rows = 24
  const rise = 0.39
  const run = 0.78

  // Shaded grandstand opposite the fast lane. Seats can be represented with
  // markings on stepped risers at this distance, leaving the open roof visible.
  const map = drawnTexture(2048, 512, ctx => {
    ctx.fillStyle = '#565f64'
    ctx.fillRect(0, 0, 2048, 512)
    for (let row = 0; row < rows; ++row) {
      const dy = 512 / rows
      for (let j = 0; j < 160; ++j) {
        const x = j * 12.8
        const y = 512 - (row + 1) * dy
        const aisle = j % 20 < 2
        const pale = (Math.floor(j / 4) + Math.floor(row / 4)) % 2
        ctx.fillStyle = aisle ? '#b7b1a8' : random() > 0.75
          ? '#7c7b75' : (pale ? '#abb3b4' : '#4a6774')
        ctx.fillRect(x, y, aisle ? 12.8 : 10.9, dy * 0.8)
        ctx.fillStyle = 'rgba(241,235,206,0.23)'
        ctx.fillRect(x, y, 11, 2)
      }
    }
    const overhang = ctx.createLinearGradient(0, 0, 0, 512)
    overhang.addColorStop(0, 'rgba(5,14,29,.62)')
    overhang.addColorStop(.75, 'rgba(9,18,34,.37)')
    overhang.addColorStop(.78, 'rgba(9,18,34,.12)')
    overhang.addColorStop(1, 'rgba(9,18,34,.05)')
    ctx.fillStyle = overhang
    ctx.fillRect(0,0,2048,512)
  })
  const seats = new THREE.PlaneGeometry(span, rows * Math.hypot(rise, run))
  // Plane u follows the pit straight, v climbs the rake.
  seats.rotateX(-Math.atan(run / rise)).rotateY(-Math.PI / 2)
  seats.translate(44 + rows * run * 0.5, 1.6 + rows * rise * 0.5, center)
  add(parent, 'Tribuna | checked seating rake', seats, {map, roughness: 0.93})
  structure.box(0xb2b1ac, [44, 0.75, center], [0.38, 1.5, span])
  structure.box(0x59696f, [62.5, 10.8, center], [0.54, 1.1, span])
  steel.box(0x646766, [62.5, 11.94, center], [0.08, 0.07, span])
  for (let i = 0; i <= 8; ++i) {
    const z = center - span / 2 + i * 10
    steel.beam(0x919699, [44, 2.43, z], [62.7, 11.79, z], .065)
    for (let j = 0; j <= rows; j += 4) {
      steel.box(shade, [44 + run * j, 1.96 + rise * j, z], [.082, .97, .082])
    }
  }
  for (let i = 0; i < rows; ++i) {
    structure.box(shade, [44 + run * i, 1.57 + rise * i, center], [0.13, 0.11, span])
  }
  structure.box(0xd1ccc0, [52, 14.7, center], [24.1, 0.22, span + 2.2], -0.075)
  structure.box(0xd7d5cc, [40, 15.6, center], [0.21, 0.31, span + 2.2])
  structure.box(0x565f64, [40, 15.37, center], [0.18, 0.12, span + 2.2])
  for (let i = 0; i <= 10; ++i) {
    const z = center - span / 2 + i * 8
    structure.box(concrete, [62, 6.72, z], [0.68, 13.44, 0.58])
    steel.beam(0x98a3a8, [62, 12.1, z], [41, 15.35, z], 0.24)
    steel.beam(0x94938d, [62, 13.85, z], [41, 15.45, z], 0.23)
    for (let j = 0; j < 7; j++) {
      steel.beam(shade, [62 - 3 * j, 12.1 + j * 0.465, z], [60.5 - 3 * j, 13.98 + j * 0.228, z], 0.105)
      steel.beam(shade, [60.5 - 3 * j, 13.98 + j * 0.228, z], [59 - 3 * j, 12.565 + j * 0.465, z], 0.105)
    }
  }
  for (let i = 0; i < 13; ++i) {
    steel.box(0x878986, [41 + 1.85 * i, 15.37 - 0.14 * i, center], [0.1, 0.16, span + 2])
  }
  for (const z of [-60, -34, -17, 19, 46, 63]) {
    steel.box(0x9fa7ad, [42, 8.9, z], [0.18, 17.8, 0.18])
    steel.box(0x666f74, [42, 17.76, z], [0.22, 0.18, 1.72])
    for (const offset of [-0.6, 0, 0.6]) {
      steel.box(0x737b80, [41.92, 17.98, z + offset], [0.4, 0.41, 0.52], 0.32)
      steel.box(0xc2c1b7, [41.72, 17.91, z + offset], [0.04, 0.35, 0.42], 0.32)
    }
  }
  structure.finish(parent, 'Tribuna | concrete and sun canopy', 0.87)
  steel.finish(parent, 'Tribuna | trusses and floodlights', 0.49, 0.35)
}

/** Grid in angular coordinates centered near the garage. The arcs cover
 * oblique views through both sides of the opening during a close orbit. */
function horizonGrid(rows: number, columns: number,
                     sample: (angle: number, v: number) => {point: XYZ, color: THREE.Color}) {
  const p: number[] = [], c: number[] = [], uv: number[] = [], indices: number[] = []
  for (let row = 0; row <= rows; ++row) {
    for (let col = 0; col <= columns; ++col) {
      const u = col / columns, v = row / rows
      const {point, color} = sample((u - 0.5) * 3.125, v)
      p.push(...point)
      c.push(color.r, color.g, color.b)
      uv.push(u, v)
      if (row < rows && col < columns) {
        const a = row * (columns + 1) + col, b = a + columns + 1
        indices.push(a, a + 1, b, b, a + 1, b + 1)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(c, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function skyline(parent: THREE.Group, random: Random) {
  const haze = drawnTexture(256, 256, ctx => {
    const gradient = ctx.createLinearGradient(0, 256, 0, 0)
    gradient.addColorStop(0, '#fff3de')
    gradient.addColorStop(0.14, '#9fc6e5')
    gradient.addColorStop(0.36, '#5e9ad5')
    gradient.addColorStop(1, '#587fb5')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 256, 256)
    const glow = ctx.createRadialGradient(174, 197, 0, 174, 197, 75)
    glow.addColorStop(0, 'rgba(255,241,196,0.65)')
    glow.addColorStop(1, 'rgba(255,240,208,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 256, 256)
  })
  haze.wrapT = haze.wrapS = THREE.ClampToEdgeWrapping
  const sky = horizonGrid(14, 52, (a,v) => {
    const altitude = v * 1.515 - 0.045
    const r = 144 * Math.cos(altitude)
    return {point:[3.8 + r * Math.cos(a), 144 * Math.sin(altitude), r * Math.sin(a)], color:new THREE.Color(1, 1, 1)}
  })
  add(parent, 'Sky | Algarve afternoon', sky, {
    color: 0x000000, emissive: 0xffffff, emissiveMap: haze, emissiveIntensity: 1.42, roughness: 1,
  })

  for (let layer = 0; layer < 3; ++layer) {
    const grass = new THREE.Color([0xc2ac76, 0xadad88, 0x8a9dab][layer])
    const brush = new THREE.Color([0x626950, 0x717e6d, 0x87989a][layer])
    const ridge = horizonGrid(9, 150, (a, v) => {
      const phase = layer * 5.36
      const r = 58 + layer * 23 + 22 * v
      const height = (5.4 + layer * 4.7 + 2.8 * Math.sin(6 * a + phase)
        + 1.3 * Math.sin(13 * a - phase) + 0.78 * Math.cos(30 * a) + random() * 0.45)
      const h = -0.6 + height * Math.sin(v * 1.73)
      const olive = Math.max(0, Math.sin(17 * a + 4 * v + phase) * Math.cos(2 * a + 9 * v)) * 0.62
      return {
        point: [4 + r * Math.cos(a), h, r * Math.sin(a)],
        color: grass.clone().lerp(brush, olive + random() * 0.32),
      }
    })
    add(parent, 'Foothills | ' + (layer + 1), ridge, {
      roughness: 1, vertexColors: true, emissive: 0x8c9ea3, emissiveIntensity: 0.15 + 0.2 * layer,
    })
  }
  // Low, uneven clumps of vegetation at the foot of the bleachers.
  const brush: THREE.BufferGeometry[] = []
  for (let i = 0; i < 315; ++i) {
    const z = random() * 190 - 95
    const x = 42.8 + random() * 3
    const inFront = Math.abs(z - STAND_CENTER) < STAND_SPAN / 2
    const h = (Math.cos(z * 0.5) * 0.48 + random() * 0.9 + 1.4) * (inFront ? 0.45 : 1.35)
    const g = new THREE.IcosahedronGeometry(1, inFront ? 0 : 1)
    g.rotateY(random() * Math.PI).rotateX(random() * Math.PI)
    // Tilt the individual crowns and break up the perpendicular silhouettes.
    const p = g.attributes.position
    for (let k = 0; k < p.count; k++) {
      const ripple = Math.cos(p.getX(k) * 14) * Math.sin(p.getZ(k) * 18)
      p.setY(k, p.getY(k) + 0.12 * ripple)
    }
    g.scale(1.2, h, 0.65 + random()).translate(x, 0.26, z)
    const colors = new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)
    const color = new THREE.Color(0x4f6045).lerp(new THREE.Color(0x888853), random() * 0.8)
    for (let j = 0; j < colors.count; ++j) {
      const level = (g.attributes.position.getY(j) / h + 1) * 0.48
      colors.setXYZ(j, color.r * level, color.g * level, color.b * level)
    }
    g.setAttribute('color', colors)
    brush.push(g)
  }
  add(parent, 'Olive scrub and hedges', mergeGeometries(brush), {
    vertexColors: true, roughness: 1, emissive: 0x262a23,
  })
}
