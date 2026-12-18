import * as THREE from 'three'

// The profiles are transverse sections in mm, from crown to bead. The shape
// and groove pitches are estimates from V4S-002, 018 and 136–141. Keep the
// US 200/60 section height even though the supplier photo shows a 200/55.
type Section = [number, number][] // [half-width, distance from axle]
const front: Section = [
  [0,300], [10,299.15], [20,296.7], [30,292.3], [40,285.5], [50,275.8],
  [57,265.4], [59.2,260.7], [60,257], [59.8,251], [58.7,245],
  [56,238], [51.5,228.5], [49.4,225], [47.8,222.3], [44.45,215.9],
]
const rear: Section = [
  [0,336], [20,334.4], [40,329.9], [56,323.6], [70,315], [82,304],
  [92,291], [98,279], [100,272], [99,265], [97,258],
  [94,247], [90,237], [84,229], [82,225], [76.2,215.9],
]
const tau = Math.PI * 2

// A row is a meridian. The two groove shapes repeat around the tire,
// staggered between its left and right halves. Each has a recessed floor,
// beveled lips and tapered ends, so even grazing views show actual cavities.
const channel = [
  [-0.81,0.065], [-0.54,0.86], [-0.35,1],
  [0.35,1], [0.54,0.86], [0.81,0.065],
]
function groove(t: number, large: boolean) {
  const short = t >= 1 && t <= 13
  if (!short && (t < 15 || t > 30)) return null
  const progress = short ? (t - 1) / 12 : (t - 15) / 15
  const edge = Math.min(1, progress * 13, (1 - progress) * 13)
  const offset = short ? 0.114 + 0.207 * progress
    : t <= 17 ? 0.315 - 0.07 * (t - 15)
    : 0.175 + 0.55 * (t - 17) / 13
  const taper = short ? 0.12 + 0.88 * Math.sqrt(progress) : 0.13 + 0.87 * (1 - progress)
  return {
    offset,
    halfWidth: (large ? 3.4 : 2.65) * taper,
    depth: (large ? 4.7 : 4) * edge * Math.min(1, 2 * taper),
  }
}

function carcass(profile: Section, large: boolean) {
  const pitchCount = large ? 8 : 12
  const ringCount = pitchCount * 32
  // Mirror to make both the crown and its tangent continuous.
  const spline = new THREE.CatmullRomCurve3([
    ...profile.slice(1).reverse().map(([z, r]) => new THREE.Vector3(-z, r, 0)),
    ...profile.map(([z, r]) => new THREE.Vector3(z, r, 0)),
  ])
  spline.arcLengthDivisions = 768
  const arc = spline.getLength() * 0.5
  const widest = profile.findIndex(([z]) => z === (large ? 100 : 60))
  const shoulderT = 0.5 + widest / (2 * (profile.length - 1))
  const shoulder = spline.getLengths(768)[Math.round(768 * shoulderT)] - arc
  const points: number[] = [], normals: number[] = [], uv: number[] = []
  const colors: number[] = [], index: number[] = [], arcPositions: number[] = []
  const innerWalls: number[] = []
  const meridian = new Map<number, {z: number, r: number, nz: number, nr: number}>()
  const section = (q: number) => {
    let s = meridian.get(q)
    if (!s) {
      const v = 0.5 + q * 0.5 / arc
      const p = spline.getPointAt(v), t = spline.getTangentAt(v)
      s = { z: p.x, r: p.y, nz: -t.y, nr: t.x }
      meridian.set(q, s)
    }
    return s
  }
  const beads: number[][] = []
  for (const side of [-1, 1]) {
    const bead: number[] = []
    beads.push(bead)
    function face(a: number, b: number, c: number) {
      if (side > 0) index.push(a, b, c)
      else index.push(a, c, b)
    }
    // Join rows even where the spacing changes at the zigzag elbows.
    function strip(a: number[], b: number[], flat = false) {
      let i = 0, j = 0
      while (i + 1 < a.length || j + 1 < b.length) {
        // Endcaps have extra points at the groove lips. Stitch those rows
        // by arc length, not by index, to avoid pinching the curved tread.
        const stepA = j + 1 === b.length || (i + 1 < a.length && (flat
          ? arcPositions[a[i]] + arcPositions[a[i+1]] <= arcPositions[b[j]] + arcPositions[b[j+1]]
          : (i + 1) * (b.length - 1) <= (j + 1) * (a.length - 1)))
        if (stepA) {
          face(a[i], a[i+1], b[j])
          i++
        } else {
          face(a[i], b[j+1], b[j])
          j++
        }
      }
    }
    let previous: number[][] = []
    let lastWall: number[] = []
    for (let i = 0; i <= ringCount; i++) {
      const u = i / ringCount
      const angle = tau * u
      const sin = Math.sin(angle), cos = Math.cos(angle)
      function vertex(q: number, depth = 0) {
        const s = section(q)
        const r = s.r - s.nr * depth
        const id = points.length / 3
        arcPositions.push(q)
        points.push(r * sin, r * cos, side * (s.z - s.nz * depth))
        normals.push(s.nr * sin, s.nr * cos, side * s.nz)
        // Bias the UV range toward the visible sidewall above the rim lip.
        const sidewall = (q - shoulder) / (arc - shoulder)
        const v = q <= shoulder ? 8 + (q / shoulder) * 148 : 156 + sidewall * (132 - 40 * sidewall)
        uv.push((side > 0 ? u : 1 - u) + (large ? 0.27 : 0.39), 1 - (v + (large ? 256 : 0)) / 512)
        const light = 1 - 0.79 * Math.min(1, depth / 3)
        colors.push(light, light, light)
        if (depth > 0) innerWalls.push(id)
        return id
      }
      function span(lo: number, hi: number, segments: number) {
        return Array.from({length:segments + 1}, (_, n) => vertex(lo + (hi - lo) * n / segments))
      }
      const g = groove((i + (side === 1 ? 8 : 0)) % 32, large)
      const row: number[][] = []
      if (g) {
        const center = g.offset * shoulder
        const near = center - g.halfWidth, far = center + g.halfWidth
        const inner = span(0, near, Math.ceil(near / 7))
        const outer = span(far, shoulder, Math.ceil((shoulder - far) / 7))
        const cut = [inner.at(-1)!, ...channel.map(([width, depth]) =>
          vertex(center + g.halfWidth * width, depth * g.depth)), outer[0]]
        row.push(inner, cut, outer)
      } else {
        row.push(span(0, shoulder, Math.ceil(shoulder / 7)))
      }
      // Same sidewall sampling everywhere. This keeps the rim lip circular.
      const wall = [row.at(-1)!.at(-1)!]
      for (let j = 1; j <= 11; j++) wall.push(vertex(shoulder + (arc - shoulder) * j / 11))
      bead.push(wall.at(-1)!)
      if (lastWall.length) strip(lastWall, wall)
      lastWall = wall
      if (previous.length === row.length) {
        for (let k = 0; k < row.length; k++) strip(previous[k], row[k])
      } else if (previous.length) {
        // The angle at either end of a cut is a plain, uninterrupted tread.
        const whole = (r: number[][]) => [...new Set(r.flat())]
        strip(whole(previous), whole(row), true)
      }
      previous = row
    }
  }
  for (let i = 0; i < ringCount; i++) {
    const [l, r] = beads
    index.push(r[i], l[i], r[i+1], l[i], l[i+1], r[i+1])
  }
  const mesh = new THREE.BufferGeometry()
  mesh.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  mesh.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  mesh.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  mesh.setIndex(index)
  // Analytic normals suppress spokes of faceted reflections between channels.
  // In the cut itself normals follow each individual beveled wall.
  mesh.computeVertexNormals()
  const walls = mesh.getAttribute('normal')
  for (const id of innerWalls) {
    normals[3*id] = walls.getX(id)
    normals[3*id + 1] = walls.getY(id)
    normals[3*id + 2] = walls.getZ(id)
  }
  mesh.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  return mesh
}

// Emboss a developed sidewall in grayscale. The UVs wrap the lettering
// around the rim and reverse it on the opposite face. No photo textures.
function emboss(ctx: CanvasRenderingContext2D, large: boolean) {
  const ink = (v: number) => `rgb(${v},${v},${v})`
  function line(v: number, width: number, ...xy: number[]) {
    ctx.strokeStyle = ink(v)
    ctx.lineWidth = width
    ctx.beginPath()
    for (let i = 0; i < xy.length; i+=2) ctx.lineTo(xy[i],xy[i+1])
    ctx.stroke()
  }
  function label(t: string, x: number, y: number, w: number, h: number, value: number) {
    ctx.save()
    ctx.translate(x,y)
    ctx.font = `900 italic ${h}px Arial, sans-serif`
    ctx.scale(w / ctx.measureText(t).width,1)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = ink(value)
    ctx.fillText(t,0,0)
    ctx.restore()
  }
  ctx.save()
  if (large) ctx.translate(0,256)
  for (const y of [156, 159, 198, 231, 234, 238]) line(166, 1.4, 0,y,4096,y)
  for (let i = 0; i < 12; i++) {
    const x = i * 4096/12 + 100
    line(102, 1.3, x,78, x,156)
    line(159, 1, x+1,78, x+1,156)
    for (const y of [90,133]) {
      ctx.fillStyle = ink(148)
      ctx.beginPath()
      ctx.arc(x+9,y,2.3,0,tau)
      ctx.fill()
    }
  }
  for (const [start, count] of [[965,349], [3220,201]]) {
    for (let i = 0; i < count; i++) {
      const x = start + i*3.4
      line(116,1.45,x,200,x+3,230)
    }
    for (let i = 0; i < 6; i++) {
      const x = start + 18 + i * 28
      line(182,12,x,230,x+23,200)
    }
  }
  label('DIABLO',1341,216,256,31,197)
  ctx.fillStyle = ink(186)
  ctx.beginPath()
  ctx.roundRect(1500, 202, 505, 26, 13)
  ctx.fill()
  label('SUPERCORSA',1753,216,462,24,102)
  label('SP',2072,216,92,30,205)
  label('SUPERCORSA',1420,175,430,31,199)
  label('SUPERCORSA',3620,175,430,31,199)
  label(large ? '200/60 ZR17 M/C' : '120/70 ZR17 M/C',2630,214,505,33,193)
  label(large ? 'REAR' : 'FRONT',2978,214,102,22,195)
  label('TWI',674,215,62,16,191)
  line(190,2,735,223,747,206,759,223,735,223)
  label('TUBELESS    RADIAL',319,215,237,14,183)
  label('PIRELLI',3596,219,257,27,219)
  line(219,5,3471,206,3725,206,3716,211,3505,211)
  ctx.restore()
}

function moldedRubber() {
  const width = 4096, height = 512
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'rgb(128,128,128)'
  ctx.fillRect(0,0,width,height)
  emboss(ctx,false)
  emboss(ctx,true)
  const relief = ctx.getImageData(0,0,width,height).data
  const diffuse = ctx.createImageData(width,height)
  const normal = ctx.createImageData(width,height)
  let seed = 0x66ff31
  function grain() {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
    return seed / 0x100000000 - 0.5
  }
  for (let y = 0; y < height; y++) {
    const v = y % 256
    const tread = v < 156
    const streak = Math.sin(v * 1.3) * 0.94 + Math.sin(v * 0.28) * 0.5
    const base = (tread ? 39 - 6 * Math.min(v / 156,1) : 31) + streak
    for (let x = 0; x < width; x++) {
      const i = (width*y+x)*4
      const h = relief[i] - 128
      const shade = base + grain()*4.2 - h*0.105
      diffuse.data[i] = shade
      diffuse.data[i+1] = shade
      diffuse.data[i+2] = shade + 1.7
      diffuse.data[i+3] = 255
      const dx = relief[x === 0 ? i+4*width-4 : i-4] - relief[x === width-1 ? i-4*width+4 : i+4]
      const dy = v > 0 && v < 255 ? relief[i+4*width] - relief[i-4*width] : 0
      normal.data[i] = 128 + dx * 1.12 + grain() * 4
      normal.data[i+1] = 128 + dy * 1.12 + grain() * 4 + streak
      normal.data[i+2] = 255
      normal.data[i+3] = 255
    }
  }
  function texture(name: string, data: ImageData) {
    const c = document.createElement('canvas')
    c.width = width
    c.height = height
    c.getContext('2d')!.putImageData(data,0,0)
    const tex = new THREE.CanvasTexture(c)
    tex.name = name
    tex.anisotropy = 8
    tex.wrapS = THREE.RepeatWrapping
    return tex
  }
  const map = texture('Supercorsa rubber grain', diffuse)
  map.colorSpace = THREE.SRGBColorSpace
  const normalMap = texture('Molded lettering and fine striations', normal)
  return new THREE.MeshStandardMaterial({
    name:'Supercorsa SP V4 • molded road rubber',
    map, normalMap, vertexColors:true, roughness:0.54,
  })
}

export function tires(): THREE.Group {
  const group = new THREE.Group()
  group.name = 'Pirelli Diablo Supercorsa SP V4'
  const rubber = moldedRubber()
  const frontTire = new THREE.Mesh(carcass(front,false),rubber)
  frontTire.name = 'frontTire'
  frontTire.geometry.name = '120/70 ZR17'
  frontTire.position.set(1477,300,0)
  const rearTire = new THREE.Mesh(carcass(rear,true),rubber)
  rearTire.name = 'rearTire'
  rearTire.geometry.name = '200/60 ZR17'
  rearTire.position.set(0,336,0)
  group.add(frontTire,rearTire)
  return group
}
