import * as THREE from 'three'
import { M, box, cyl, tube } from './kit'

type Point = [number, number, number]
type XY = [number, number]
const TAU = Math.PI * 2
const polar = (r: number, angle: number) => new THREE.Vector2(r * Math.cos(angle), r * Math.sin(angle))
function rotate(points: XY[], angle: number): XY[] {
  const c = Math.cos(angle), s = Math.sin(angle)
  return points.map(([x,y]) => [x*c-y*s, x*s+y*c])
}

function part(parent: THREE.Group, name: string, x = 0, y = 0, z = 0): THREE.Group {
  const group = new THREE.Group()
  group.name = name
  group.position.set(x, y, z)
  parent.add(group)
  return group
}

function finish(name: string, color: number, metalness: number, roughness: number) {
  return new THREE.MeshStandardMaterial({ name, color, metalness, roughness })
}

const cast = finish('Hypure · satin casting', 0xb9b6ad, 0.64, 0.41)
const milled = finish('Machined caliper lands', 0xd4d2c8, 0.81, 0.29)
const enamel = finish('Brembo · vermilion enamel', 0xc30812, 0.18, 0.28)
const dark = finish('Phosphated fasteners', 0x29282a, 0.58, 0.36)
const oxide = finish('Black anodized disc carrier', 0x373536, 0.72, 0.39)
const pad = finish('Sintered copper pads', 0x6e5642, 0.69, 0.54)
const caliperGray = finish('Rear brake casting', 0x807971, 0.64, 0.46)

// Procedural concentric friction marks. Shape-space UVs stay centered on each
// axle and continue uninterrupted between the swept surface and every drill.
function brushedRotor() {
  const mat = finish('Ground stainless brake tracks', 0xcac9c6, 0.8, 0.39)
  if (typeof document === 'undefined') return mat
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const c = canvas.getContext('2d')!
  c.translate(512, 512)
  c.fillStyle = '#d7d7d7'
  c.fillRect(-512, -512, 1024, 1024)
  let seed = 330245
  function random() {
    seed = Math.imul(seed, 16807) >>> 0
    return seed / 0x100000000
  }
  for (let i = 0; i < 600; i++) {
    const radius = 320 + random() * 192
    const shade = 154 + Math.floor(random() * 100)
    c.strokeStyle = 'rgba(' + [shade, shade, shade, 0.34 + 0.45 * random()].join(',') + ')'
    c.lineWidth = 0.33 + random()
    c.beginPath()
    const start = random() * TAU
    c.arc(0, 0, radius, start, start + random() * TAU)
    c.stroke()
  }
  for (const radius of [508.5, 507, 506, 404]) {
    c.strokeStyle = 'rgba(62,47,33,.31)'
    c.lineWidth = 1.6
    c.beginPath()
    c.arc(0, 0, radius, 0, TAU)
    c.stroke()
  }
  mat.map = new THREE.CanvasTexture(canvas)
  mat.map.name = 'Circular machining marks'
  mat.map.colorSpace = THREE.SRGBColorSpace
  mat.map.anisotropy = 4
  return mat
}

function circle(radius: number, n: number, x = 0, y = 0) {
  return Array.from({ length: n }, (_, i) => polar(radius, i * TAU / n).add(new THREE.Vector2(x, y)))
}

// Round each corner with a tangent quadratic. The same outline builder is used
// for pockets in the carrier and the outer profile of the machined caliper.
function rounded(points: XY[], radius: number, steps = 3, angle = 0) {
  const vs = points.map(([x, y]) => new THREE.Vector2(x, y))
  const out: THREE.Vector2[] = []
  for (let i = 0; i < vs.length; i++) {
    const curr = vs[i]
    const a = vs[(i + vs.length - 1) % vs.length]
    const b = vs[(i + 1) % vs.length]
    const p = curr.clone().lerp(a, Math.min(0.485, radius / curr.distanceTo(a)))
    const q = curr.clone().lerp(b, Math.min(0.485, radius / curr.distanceTo(b)))
    const curve = new THREE.QuadraticBezierCurve(p, curr, q)
    for (const v of curve.getPoints(steps)) out.push(v.rotateAround(new THREE.Vector2(), angle))
  }
  return out
}

function plate(parent: THREE.Group, mat: THREE.Material, name: string,
               outer: THREE.Vector2[], z: number, thickness: number,
               holes: THREE.Vector2[][] = [], bevel = 0, uvRadius = 0) {
  const profile = new THREE.Shape(outer)
  for (const outline of holes) profile.holes.push(new THREE.Path(outline))
  const geometry = new THREE.ExtrudeGeometry(profile, {
    depth: thickness - 2 * bevel,
    bevelEnabled: bevel > 0, bevelSegments: 2, bevelThickness: bevel, bevelSize: bevel
  })
  if (uvRadius) {
    const p = geometry.getAttribute('position')
    const uv = geometry.getAttribute('uv')
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, 0.5 + p.getX(i) / (uvRadius * 2), 0.5 + p.getY(i) / (uvRadius * 2))
  }
  const mesh = new THREE.Mesh(geometry, mat)
  mesh.name = name
  mesh.position.z = z - thickness / 2 + bevel
  parent.add(mesh)
  return mesh
}

function pin(g: THREE.Group, x: number, y: number, z: number, r: number, height: number,
             mat: THREE.Material, sides = 16) {
  return cyl(g, mat, [x, y, z], [x, y, z + height], r, sides)
}

function capScrew(g: THREE.Group, x: number, y: number, z: number, r: number) {
  pin(g, x, y, z, 1.25 * r, r * 0.25, milled)
  pin(g, x, y, z + 0.25 * r, r, r * 0.6, M.steel)
  pin(g, x, y, z + 0.85 * r, r * 0.57, 0.12, M.black, 6)
}

function rotorBolts(g: THREE.Group) {
  for (let i = 0; i < 5; i++) {
    const v = polar(45, Math.PI / 2 + TAU * i / 5)
    capScrew(g, v.x, v.y, 2.5, 6.8)
  }
}

// A slotted wheel speed encoder sits on the left front disc and right rear.
// The steel bridges are actual cutouts, so they remain open at shallow angles.
function encoder(g: THREE.Group, radius: number) {
  const holes = [circle(35, 64)]
  const teeth = 48
  for (let i = 0; i < teeth; i++) {
    const a = TAU * i / teeth
    holes.push([polar(radius - 8, a), polar(radius - 2, a),
                polar(radius - 2, a + 0.076), polar(radius - 8, a + 0.076)])
  }
  for (let i = 0; i < 5; i++) {
    const v = polar(45, Math.PI / 2 + TAU * i / 5)
    holes.push(circle(8.8, 14, v.x, v.y))
    holes.push(rounded([[39,-10], [radius-15,-17], [radius-15,17], [39,10]],
                       5, 3, Math.PI / 2 + TAU * (i + 0.5) / 5))
  }
  plate(g, dark, 'ABS tone wheel', circle(radius, 128), 4.3, 1.4, holes)
  plate(g, oxide, 'Encoder shoulder', circle(38,64), 3, 1.2, [circle(35,64)])
}

// Standard six-button floating rotors per V4S-001,003,069. Leave the accessory
// T-Drive pattern off both wheel options. Fine bolt/drill placement is estimated.
function frontDisc(g: THREE.Group, mat: THREE.Material, abs: boolean) {
  const holes: THREE.Vector2[][] = []
  const inner: XY[] = []
  const pitch = TAU / 6
  const offset = Math.PI / 18
  const sweptRadii = [155.5, 141, 148.5, 155.5, 141, 148.5, 141, 155.5, 148.5, 141, 155.5, 148.5]
  for (let i = 0; i < 6; i++) {
    const a = i * pitch + offset
    for (let j = 0; j < sweptRadii.length; j++) {
      const v = polar(sweptRadii[j], a + (j + 0.1) * pitch / 12)
      holes.push(circle(4.1, 14, v.x, v.y))
    }
    // Tab carrying the floating button extends inboard from the braking track.
    const tab: XY[] = [[125,-20], [123,-14], [118,-12], [106,-12], [100,-9],
                      [96,-6], [95,0], [96,6], [100,9], [106,12], [118,12], [123,14], [125,20]]
    inner.push(...rotate(tab, a))
    for (let j = 0; j <= 8; j++) inner.push(polar(127, a + 0.18 + j * (pitch - 0.36) / 8).toArray())
    holes.push(rounded([[118,-3.8],[129,-3.8],[129,3.8],[118,3.8]], 3.8, 3, a))
    const v = polar(106, a)
    holes.push(circle(6, 18, v.x, v.y))
    const button = part(g, 'Floating bobbin', v.x, v.y)
    plate(button, milled, 'Stainless button', circle(9.8, 24), 0, 7.7, [circle(5,24)])
    plate(button, M.steel, 'Collar', circle(8.2, 24), 3.9, 1.3, [circle(5.2,24)])
  }
  holes.push(rounded(inner,3,2))
  plate(g, mat, '330 mm drilled track', circle(165, 192), 0, 5, holes, 0, 165)
  // Scalloped hexagon with alternating triangular pockets. From the side it
  // reads as six V-shaped struts and a thin rail linking the bobbins.
  const windows = [circle(33, 72)]
  const spider: XY[] = []
  for (let i = 0; i < 6; i++) {
    const a = i * pitch + offset
    spider.push(...rotate([[100,-22],[106,-14],[114,-11],[120,0],
                           [114,11],[106,14],[100,22]], a))
    windows.push(rounded([[54,-20],[94,0],[54,20]], 8, 5, a))
    windows.push(rounded([[54,0],[89,-34],[89,34]], 8, 5, a + pitch/2))
    const v = polar(106, a)
    windows.push(circle(9.9, 24, v.x, v.y))
  }
  plate(g, oxide, 'Floating rotor spider', rounded(spider,5,3), -2.9, 4.4, windows)
  plate(g, oxide, 'Disc mount', circle(54, 80), 0, 5, [circle(33, 72)])
  rotorBolts(g)
  if (abs) encoder(g, 69)
}

// The rear disc (V4S-064) is a single steel plate with broad rounded windows.
function rearDisc(g: THREE.Group, mat: THREE.Material) {
  const holes = [circle(32,64)]
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 2 + TAU * i / 5
    holes.push(rounded([[51,-13],[72,-39],[86,-29],[91,0],[86,29],[72,39],[51,13]],
                       15, 5, a + Math.PI / 5))
    holes.push(rounded([[86,-3.6],[98,-3.6],[98,3.6],[86,3.6]], 3.6, 4, a))
    const v = polar(86, a + .067)
    holes.push(circle(1.8, 9, v.x, v.y))
  }
  for (let i = 0; i < 30; i++) {
    const v = polar(i % 2 === 0 ? 102 : 114, TAU * i / 30)
    holes.push(circle(4.3, 16, v.x, v.y))
  }
  plate(g, mat, '245 mm rear disc', circle(122.5, 144), 0, 5, holes, 0, 122.5)
  rotorBolts(g)
  encoder(g, 63)
}

// Raised enamel lettering. Its strokes are geometry so both sides read
// correctly when orbiting and the decal also survives a GLB export.
function brembo(g: THREE.Group, side: number) {
  const mark = part(g, 'Brembo enamel', 17 * side - 25, 25, 15.2)
  function stroke(points: XY[]) {
    const path = points.map(([x,y]): Point => [x,y,0])
    tube(mark, enamel, path, 0.91, 6)
    for (const [x,y] of [points[0], points[points.length-1]])
      pin(mark, x, y, -0.6, 0.91, 1.1, enamel, 9)
  }
  for (const x of [3,38,47]) {
    const bowl = new THREE.Mesh(new THREE.TorusGeometry(2.88, 0.94, 7, 24), enamel)
    bowl.position.x = x
    mark.add(bowl)
    if (x !== 47) stroke([[x-2.88,0],[x-2.88,6]])
  }
  stroke([[9,-2.9],[9,1],[9.6,2.5],[11.8,2.9]])
  stroke([[19.6,-2.1],[17.6,-2.9],[15,-1.7],[14.8,1.2],[16.5,2.7],[19.2,2.5],[20.3,0.4],[17.6,0.4]])
  stroke([[23.2,-2.9],[23.2,1.1],[24,2.6],[26,2.8],[27.7,1.5],[27.7,-2.9]])
  stroke([[27.7,1.5],[29,2.7],[31,2.6],[32.2,1.1],[32.2,-2.9]])
}

// Local X runs up the fork on the right, down on the left. Local Y points
// radially outward from the front axle. Local Z points away from the wheel.
function frontCaliper(root: THREE.Group, side: number) {
  const g = part(root, 'Hypure ' + (side > 0 ? 'R' : 'L'), 1366, 335, side * 101)
  g.rotation.set(0, side < 0 ? Math.PI : 0, Math.atan2(0.96,0.28), 'ZYX')
  const lining = rounded([[-42,10],[-22,14],[0,16],[22,14],[42,10],[42,37],[19,43],
                          [0,44],[-19,43],[-42,37]], 4)
  const backing = rounded([[-45,7],[0,14],[45,7],[45,40],[18,46],[-18,46],[-45,40]], 5)
  for (const direction of [-1,1]) {
    plate(g, pad, 'Sintered pad', lining, -24 + direction*5, 4.4)
    plate(g, dark, 'Backing plate', backing, -24 + direction*8.6, 2.9)
  }
  const silhouette = rounded([[-60,6],[-44,4],[-39,11],[-24,5],[-12,7],[0,14],[14,6],
                              [24,5],[40,11],[45,4],[60,6],[62,31],[56,43],[39,45],[28,51],
                              [10,52],[0,55],[-10,52],[-28,51],[-39,45],[-56,43],[-62,31]], 6)
  plate(g, cast, 'Inboard piston housing', silhouette, -44.4, 20.8, [], 2.5)
  plate(g, cast, 'Outboard piston housing', silhouette, -5, 18, [], 2.5)
  for (const d of [-1,1]) {
    // The two end bridges wrap around the perimeter of the brake disc.
    const x = d*50
    const outline: XY[] = [[-61,43],[-35,51],[-28,53],[-34,57],[-58,48],[-62,46]]
    plate(g, cast, 'Bridge', rounded(outline.map(([u,v]): XY => [u*d,v]), 4), -24, 52, [], 1.65)
    pin(g, d*23, 27, 2, 20.9, 6.4, cast, 40)
    cyl(g, cast, [d*23,27,8.4],[d*23,27,12],20.9,40,17.6)
    cyl(g, cast, [x,0,0],[x,36,0],9.8,28,11.5)
    cyl(g, milled, [x,36,0],[x,38,0],10,28)
    cyl(g, M.steel, [x,38,0],[x,45,0],7.8,24)
    cyl(g, M.black, [x,44.99,0],[x,45.15,0],4.25,6)
  }
  plate(g, cast, 'Center bridge', rounded([[-9,51], [9,51],[6,57],[-6,57]],2.5),-24,56,[],1.2)
  // Asymmetric tapered spine blends into both piston bosses.
  const spine: XY[] = [[-60,25],[-38,18],[-27,12],[-11,13],[0,17],[26,7],[43,14],
                       [60,21],[57,32],[29,41],[10,37],[-42,36],[-60,37]]
  plate(g, cast, 'Hypure monobloc spine',
        rounded(spine.map(([x,y]): XY => [x*side,y]), 7, 4), 9, 12, [], 2.6)
  brembo(g, side)

  const valve = part(g,'Bleed nipple and banjo',side*58,32,-15)
  valve.rotation.z = -side*Math.PI/2
  cyl(valve, milled, [0,0,0],[0,6,0],9.6,22)
  cyl(valve, M.steel, [0,6,0],[0,15,0],8.6,24)
  cyl(valve, pad, [0,15,0],[0,16.2,0],8.9,24)
  cyl(valve, dark, [0,16.2,0],[0,21.2,0],8.5,6)
  cyl(valve, M.rubber, [0,21.2,0],[0,31,0],6.4,16,4.6)
  cyl(valve, dark, [0,22,0],[0,24,0],7,18)
  cyl(g, M.steel,[side*67,33,-15],[side*74.24,38.32,-15],4.8,16,4.2)
}

function frontSensor(root: THREE.Group) {
  const g = part(root, 'Front wheel speed pickup', 1502,238,-94)
  g.rotation.z = 0.38
  box(g, M.black, [-6,4,6], [29,12,8], 2.5)
  pin(g, 2,4,10, 6, -11, dark)
  pin(g, -13,6,10, 7.5, -7.8, M.black)
  pin(g, -13,6,-5.8, 4.9, -4, M.steel)
  pin(g, -13,6,-9.8, 2.6, -0.3, M.black,6)
}

function rearCaliper(root: THREE.Group) {
  const g = part(root, 'Rear brake and axle bracket',0,336,88)
  // Fixed carrier sits inboard of the swingarm. Its window exposes the disc
  // and separates the two caliper mounting lugs as seen in V4S-064.
  const carrier = rounded([[-21,14],[30,18],[60,-23],[66,-56],[56,-86],[43,-81],
                           [37,-69],[16,-65],[-8,-76],[-23,-96],[-41,-92],
                           [-38,-75],[-24,-54],[-20,-42]], 8)
  plate(g, cast, 'Rear axle bracket', carrier, 18.5, 14, [circle(15,32)],1.8)
  const outer: XY[] = [[-39,-87],[-24,-80],[-14,-87],[0,-80],[18,-78],[36,-79],
                       [46,-69],[60,-70],[62,-86],[52,-101],[55,-124],[45,-132],
                       [-18,-142],[-42,-133],[-45,-116],[-37,-104]]
  const friction = rounded([[-35,-89],[15,-93],[48,-82],[49,-107],[3,-118],[-35,-114]],5)
  for (const d of [-1,1]) {
    plate(g,pad,'Rear lining',friction,d*4.9,4)
    plate(g,dark,'Rear pad backplate',friction,d*8.4,3)
  }
  plate(g, caliperGray, 'Rear inner half', rounded(outer,7), -20, 20, [],2.2)
  plate(g, caliperGray, 'Rear outer half', rounded(outer,7), 16, 12.5, [],2.2)
  plate(g, caliperGray, 'Rear bridge', rounded([[-42,-123],[-16,-127],[24,-126],
         [53,-116],[54,-126],[42,-134],[-18,-142],[-42,-134]],5), -3, 44, [],2)
  for (const [x,y] of [[-30,-89],[51,-79]]) {
    pin(g,x,y,13,11.2,11.6,caliperGray,22)
    capScrew(g,x,y,24.6,6.9)
  }
  plate(g, caliperGray, 'Rear brake stiffening rib',
        rounded([[-35,-113],[-33,-103],[-8,-89],[36,-84],[46,-90],[10,-96],
                 [-24,-110],[-24,-131],[-31,-130]],4),22.8,5.4,[],1.5)
  pin(g,8,-102,20,21,5,caliperGray,32)
  cyl(g, caliperGray,[8,-102,25],[8,-102,29],21,32,17.5)
  pin(g,8,-102,29,11,1,dark,28)
  pin(g,8,-102,30,10.5,0.7,cast,28)
  const emblem = new THREE.Mesh(new THREE.TorusGeometry(4.9,1.2,6,24),caliperGray)
  emblem.position.set(8,-102,30.5)
  g.add(emblem)
  tube(g,caliperGray,[[3.1,-102,30.5],[3.7,-99.6,30.5],[6.5,-96.8,30.5],[11,-95,30.5]],1.2,7)
  for (const [x,y] of [[-29,-116],[4,-128],[37,-108]]) capScrew(g,x,y,22.25,4.5)
  // Valve, copper washers, banjo and brake line to the swingarm clamp.
  pin(g,-24,-130,22,7,3,cast)
  pin(g,-24,-130,25,6.4,8,M.black,6)
  pin(g,-24,-130,33,5.5,6,M.rubber)
  pin(g,39,-124,22,9.5,1.5,pad)
  pin(g,39,-124,23.5,9,10,M.steel,22)
  pin(g,39,-124,33.5,8,5,dark,6)
  pin(g,39,-124,38.5,6.2,1,M.steel)
  cyl(g,M.steel,[45,-121,29],[61,-111,31],5,16)
  cyl(g,M.steel,[61,-111,31],[71,-99,34],5.7,16)
  tube(g,M.rubber,[[70,-100,34],[82,-84,39],[92,-64,43],[112,-42,44]],3.9,12)
  const sensor = part(g, 'Rear wheel speed pickup',1,-57,25)
  box(sensor, M.black, [6,0,3], [27,14,8],2.5)
  pin(sensor, 0,0,-18,7,29,M.black)
  capScrew(sensor,15,0,7,4.5)
  tube(g,M.black,[[1,-57,36],[11,-79,46],[47,-104,47],[80,-78,39],[112,-42,36]],2.25,10)
  cyl(g,M.rubber,[1,-57,36],[5,-66,41],4.1,14,3.2)
  for (let i = 0; i < 8; i++) {
    const point = (t:number): Point => [5 + .7*t,-66 - 1.6*t,41 + .64*t]
    cyl(g,M.black,point(i),point(i+.6),3.3,12)
  }
}

export function brakes(): THREE.Group {
  const g = new THREE.Group()
  g.name = 'Brake assemblies'
  const stainless = brushedRotor()
  for (const side of [-1,1]) {
    const disc = part(g,'Front rotor ' + (side > 0 ? 'R' : 'L'),1477,300,77*side)
    if (side < 0) disc.rotation.y = Math.PI
    frontDisc(disc,stainless,side < 0)
    frontCaliper(g,side)
  }
  frontSensor(g)
  rearDisc(part(g,'Rear rotor',0,336,88),stainless)
  rearCaliper(g)
  return g
}
