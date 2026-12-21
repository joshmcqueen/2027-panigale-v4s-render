import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { M, bolt, tube, type P } from './kit'
import type { Paint } from './paint'

// Local bike axes in mm. The two foils share a canted endplate but leave an
// open slot from the mounting saddle to the tip (V4S-013, 015, 047, 050).
type Side = -1 | 1
const mix = THREE.MathUtils.lerp
const tipPlane = (x: number, y: number) => 313 - 0.054 * (x - 1477) + 0.04 * (y - 640)
// Sampled along the under-headlight return (cheek surface in nose.ts).
// Both roots follow this curve inside the elliptical mounting flange.
const seam: P[] = [
  [1513, 676, 105.2], [1502.2, 676.6, 118.5], [1491.2, 677.6, 133.2],
  [1480, 679.1, 149], [1468.8, 681.8, 165.6], [1456.7, 685.2, 180.9],
  [1442.4, 689.7, 191.8], [1427.4, 695.7, 200.9], [1412.6, 703.3, 208.8],
  [1398.3, 713, 215.1],
]
const path = new THREE.CatmullRomCurve3(seam.map(p => new THREE.Vector3(...p)))

// Loft smooth, closed sections. Section direction crossed with span direction
// gives the exterior normal. Reverse the triangles for the left-hand casting.
function shell(
  name: string, material: THREE.Material, side: Side, steps: number, around: number,
  point: (s: number, angle: number) => P,
) {
  const positions: number[] = [], indices: number[] = [], uv: number[] = []
  const tri = (a: number, b: number, c: number) => {
    if (side === 1) indices.push(a, b, c)
    else indices.push(a, c, b)
  }
  for (let row = 0; row <= steps; row++) {
    for (let k = 0; k < around; k++) {
      const [x, y, z] = point(row / steps, k / around * 2 * Math.PI)
      positions.push(x, y, side * z)
      uv.push(k / around, row / steps)
      if (row < steps) {
        const a = row * around + k
        const b = row * around + (k + 1) % around
        tri(a, b, b + around)
        tri(a, b + around, a + around)
      }
    }
  }
  const tip = steps * around
  for (let i = 1; i < around - 1; i++) {
    tri(0, i + 1, i)
    tri(tip, tip + i, tip + i + 1)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = name
  return mesh
}

// A cosine distribution gives a rounded leading edge and a much smaller
// trailing radius. Cant increases towards the outer end. The two elements
// have different planforms, incidence, thickness taper and camber.
function foil(side: Side, aft: boolean, material: THREE.Material) {
  return shell(aft ? 'Upper flap' : 'Main element', material, side, 24, 48, (s, angle) => {
    const t = (1 - Math.cos(angle)) / 2
    const bow = 4 * t * (1 - t)
    const sag = s * (0.16 + 0.84 * s)
    const root = path.getPointAt(aft ? mix(0.45, 0.99, t) : mix(0.01, 0.63, t))
    const x = mix(root.x, aft ? 1499 - 67 * t : 1551 - 93 * t, s)
    const thickness = aft ? mix(8.1, 6.7, s) : mix(13.1, 9.8, s)
    const line = aft ? mix(root.y - 5.3 - 3.2 * bow, 648 + 23 * t - 2.4 * bow, sag)
                     : mix(root.y - 12.5 - 6.8 * t, 626 + 12 * t - 2.1 * bow, sag)
    const y = line + thickness * Math.sin(angle) * (1 - 0.71 * t)
    return [x, y, mix(root.z, tipPlane(x, y), s)]
  })
}

// V4S-003 side silhouette, aligned to V4S-049's close view of the diagonal.
function contour(corners: [number, number, number][]) {
  const shape = new THREE.Shape()
  const points = corners.map(([x, y]) => new THREE.Vector2(x, y))
  corners.forEach(([x, y, radius], i) => {
    const p = points[i]
    const toward = (j: number) => {
      const q = points[(j + points.length) % points.length]
      return p.clone().lerp(q, radius / p.distanceTo(q))
    }
    const a = toward(i - 1), b = toward(i + 1)
    if (!i) shape.moveTo(a.x, a.y)
    else shape.lineTo(a.x, a.y)
    shape.quadraticCurveTo(x, y, b.x, b.y)
  })
  shape.closePath()
  return shape
}

// Both wing tips use the same projected graphic. The base V4 has no
// diagonal at all. Paint under the clear coat keeps the edge continuous.
function endplatePaint(paint: Paint) {
  return paint.panel('Wing endplate',512,256,(ctx,finish,base)=>{
    ctx.fillStyle = finish.id==='performance' ? '#ededf0' : finish.color
    ctx.fillRect(0,0,512,256)
    if (base || finish.id==='performance') return
    ctx.setTransform(512/152,0,0,-256/83,-1405*512/152,691*256/83)
    if (finish.id==='corse') {
      ctx.fillStyle='#ededf0'
      ctx.fill(new Path2D('M1400 671L1465 641L1486 643L1556 608H1400Z M1424 681L1477 656L1558 618V623L1478 665L1473 670L1424 693Z'))
    } else {
      ctx.fillStyle=finish.id==='black'?'#303135':'#131417'
      ctx.fill(new Path2D('M1517 613L1447 687.5L1408 653.8L1427.5 618.8Z'))
    }
  })
}

function plate(side: Side, material: THREE.Material) {
  const outline = contour([
    [1554, 610, 7.5], [1555, 636, 4.5], [1448, 689, 5], [1407, 654, 5], [1427, 618, 4],
  ])
  const raw = new THREE.ExtrudeGeometry(outline, {
    depth: 2.5, bevelEnabled: true, bevelSegments: 6,
    bevelThickness: 1.8, bevelSize: 1.8, curveSegments: 8,
  }).translate(0, 0, -1.25)
  // Use a single smooth normal across the facets of the small edge radius.
  raw.deleteAttribute('normal')
  raw.deleteAttribute('uv')
  const geo = mergeVertices(raw)
  geo.clearGroups()
  raw.dispose()
  const p = geo.getAttribute('position')
  const uv = new THREE.BufferAttribute(new Float32Array(p.count * 2), 2)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i)
    p.setZ(i, side * (tipPlane(x, y) + p.getZ(i)))
    uv.setXY(i, (x - 1405) / 152, (y - 608) / 83)
  }
  if (side < 0) {
    const idx = geo.getIndex()!
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i)
      idx.setX(i, idx.getX(i + 2))
      idx.setX(i + 2, a)
    }
  }
  geo.setAttribute('uv', uv)
  geo.computeVertexNormals()
  const mesh = new THREE.Mesh(geo, material)
  mesh.name = 'Radiused wing endplate'
  return mesh
}

function saddle(g: THREE.Group, side: Side, material: THREE.Material) {
  // Inboard flange and fastener positions are estimates. The actual
  // mounting face is hidden in the reference views.
  const section = (s: number, a: number): P => {
    const p = path.getPointAt(s)
    const r = Math.sin(a)
    const edge = THREE.MathUtils.smoothstep(Math.min(s, 1 - s), 0, 0.07)
    const width = (1.1 + 7.4 * edge + 6 * Math.sin(Math.PI * s)) * Math.cos(a)
    const depth = 13.4 - 1.7 * s - 5.8 * THREE.MathUtils.smoothstep(s, 0.63, 1)
    return [p.x + width * 0.51, p.y - depth + depth * r, p.z + width * 0.86]
  }
  g.add(shell('Wing root fairing', material, side, 48, 32, section))
  const join: P[] = [
    [1516.7, 649.2, 111.8], [1517.1, 653.1, 112.2], [1515.3, 662.6, 108.9],
    [1513.6, 672.1, 106.1], [1513.1, 675.5, 105.3], ...seam,
  ]
  const border = tube(g, M.rubber, join.map(([x, y, z]): P => [x, y, side * z]), 0.72, 8)
  border.name = 'Cowl to wing shut line'
  for (const t of [0.29, 0.8]) {
    const [x,y,z] = section(t, Math.PI)
    bolt(g, [x, y, z * side], [-0.51, 0, -0.86 * side], 3.1, M.gunmetal)
  }
}

export function wings(paint: Paint): THREE.Group {
  const pair = new THREE.Group()
  pair.name = 'Dual-profile winglets'
  const tip = endplatePaint(paint)
  const blade = paint.solid('Wing blades',f=>f.id==='performance' ? '#ededf0' : f.color)
  for (const side of [-1, 1] as const) {
    const g = new THREE.Group()
    g.name = side > 0 ? 'Right winglet' : 'Left winglet'
    g.add(foil(side, false, blade), foil(side, true, blade), plate(side, tip))
    saddle(g, side, blade)
    pair.add(g)
  }
  return pair
}
