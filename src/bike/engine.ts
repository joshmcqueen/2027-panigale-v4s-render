import * as THREE from 'three'
import { M, box, cyl, tube } from './kit'

type V = [number, number, number]
type Point = [number, number]
type RadiusSection = [radius: number, height: number]
type Material = THREE.Material
const TAU = Math.PI * 2
const rad = Math.PI / 180

function assembly(parent: THREE.Group, name: string, at: V = [0, 0, 0]) {
  const result = new THREE.Group()
  result.name = name
  result.position.set(...at)
  parent.add(result)
  return result
}

function finish(name: string, color: number, roughness: number, metalness: number) {
  const material = new THREE.MeshStandardMaterial({ color, roughness, metalness })
  material.name = name
  return material
}

// Sub-millimetre sand-cast grain. Mip levels average out the small
// variations when the entire motorcycle is in frame.
function castingFinish(base: THREE.MeshStandardMaterial) {
  const result = base.clone()
  const data = new Uint8Array(512*512*4)
  let state = 1978
  for (let i=0; i<data.length; i+=4) {
    state = (Math.imul(1664525, state)+1013904223) >>> 0
    data[i] = 112 + (state >>> 27)
    data[i+1] = 112 + ((state >> 12) & 31)
    data[i+2] = data[i+3] = 255
  }
  const grain = new THREE.DataTexture(data,512,512)
  grain.name='Cast magnesium • grain'
  grain.magFilter=THREE.LinearFilter
  grain.minFilter=THREE.LinearMipmapLinearFilter
  grain.generateMipmaps=true
  grain.needsUpdate=true
  result.normalMap=grain
  result.normalScale.setScalar(.33)
  result.name='Cast magnesium • cover'
  return result
}

function mesh(g: THREE.Group, material: Material, geo: THREE.BufferGeometry, name: string) {
  const m = new THREE.Mesh(geo, material)
  m.name = name
  g.add(m)
  return m
}

function detail(g: THREE.Group, mat: Material, path: THREE.Shape, z: number, height: number, bevel: number) {
  const geo = new THREE.ExtrudeGeometry(path, {
    depth: height, bevelEnabled: bevel > 0, bevelSegments: 2,
    bevelThickness: bevel, bevelSize: bevel, curveSegments: 6,
  })
  geo.translate(0, 0, z)
  return mesh(g, mat, geo, 'Cast detail')
}

function outline(points: Point[]) {
  return new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
}

function surface(pos: number[], uv: number[], indices: number[]) {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// Each ring can change depth and extent independently around the case. Use
// common boundary indices at 0/360 so the cast fillets have no shading seam.
function casting(
  g: THREE.Group, mat: Material, name: string, profile: RadiusSection[], segments: number,
  relief?: (r: number, angle: number, z: number) => RadiusSection
) {
  const pts: number[] = [], uv: number[] = [], indices: number[] = []
  for (let row = 0; row < profile.length; ++row) {
    const [radius, height] = profile[row]
    for (let j = 0; j < segments; ++j) {
      const phi = j * TAU / segments
      const [r, z] = relief ? relief(radius, phi, height) : [radius, height]
      const x = r * Math.cos(phi), y = r * Math.sin(phi)
      pts.push(x, y, z)
      uv.push(.5 + x / 240, .5 + y / 240)
      if (!row) continue
      const a = row * segments + j, b = row * segments + (j + 1) % segments
      indices.push(a - segments, a, b)
      if (profile[row - 1][0] > 0) indices.push(a - segments, b, b - segments)
    }
  }
  mesh(g, mat, surface(pts, uv, indices), name)
}

function screw(g: THREE.Group, at: V, radius: number, finish: Material) {
  const [x, y, z] = at
  const part = assembly(g, 'Socket head', [x, y, z])
  cyl(part, M.black, [0, 0, -.7], [0, 0, .15], radius + .65, 18)
  cyl(part, finish, [0, 0, .1], [0, 0, 1.5], radius, 18)
  cyl(part, finish, [0, 0, 1.5], [0, 0, 2.5], radius, 18, radius * .84)
  cyl(part, M.black, [0, 0, 2.4], [0, 0, 2.6], radius * .46, 6)
}

// Small raised lettering, including real counters, on the centre of the casting.
function foundryMark(g: THREE.Group) {
  const mark = assembly(g, 'DUCATI • cast relief', [-31.6, -5.5, 209.98])
  const letters: THREE.Shape[] = []
  const d = new THREE.Shape().moveTo(0,0).lineTo(0,11).lineTo(5,11)
    .bezierCurveTo(8.6,11,9.9,9.1,9.9,5.5).bezierCurveTo(9.9,1.9,8.5,0,5,0).lineTo(0,0)
  d.holes.push(new THREE.Path().moveTo(3.6,2.4).lineTo(4.7,2.4)
    .bezierCurveTo(6.6,2.4,6.6,8.6,4.7,8.6).lineTo(3.6,8.6).closePath())
  letters.push(d)
  letters.push(new THREE.Shape().moveTo(11,11).lineTo(14.7,11).lineTo(14.7,4)
    .bezierCurveTo(14.7,1.8,17.5,1.8,17.5,4).lineTo(17.5,11).lineTo(21.2,11)
    .lineTo(21.2,3.9).bezierCurveTo(21.2,-1.7,11,-1.7,11,3.9).closePath())
  letters.push(new THREE.Shape().moveTo(32.5,6.65).lineTo(29,6.65)
    .bezierCurveTo(28.4,10.2,25.95,9.2,25.95,5.5)
    .bezierCurveTo(25.95,1.82,28.45,.95,29,4.65)
    .lineTo(32.55,4.65).bezierCurveTo(32.4,-2.05,22.35,-1.85,22.35,5.5)
    .bezierCurveTo(22.35,12.95,32.35,13.1,32.5,6.65))
  const a = outline([[33,0],[36.4,11],[41.3,11],[44.6,0],[40.7,0],[40.4,1.85],[37.1,1.85],[36.7,0]])
  a.holes.push(new THREE.Path().moveTo(37.6,4.2).lineTo(39.9,4.2).lineTo(38.8,8.95).closePath())
  letters.push(a)
  letters.push(outline([[43.9,11],[53.5,11],[53.5,8.4],[50.5,8.4],[50.5,0],[46.8,0],[46.8,8.4],[43.9,8.4]]))
  letters.push(outline([[54.6,11],[58.5,11],[58.5,0],[54.6,0]]))
  function relief(mat:Material, depth:number, bevel:number) {
    const geo = new THREE.ExtrudeGeometry(letters, {
      depth, bevelThickness: .2, bevelSize: bevel, bevelSegments: 2, curveSegments: 7,
    })
    geo.applyMatrix4(new THREE.Matrix4().set(1.04,.19,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1))
    mesh(mark, mat, geo, 'Cast logotype')
  }
  relief(finish('Logotype • base',0x514338,.6,.62),.09,.46)
  relief(finish('Logotype • polished face',0xb9a48f,.35,.64),.87,.19)
}

// V4S-009, 017, 037. The six curved stampings are depressions in the
// metal itself. The mounting shoulders recede to clear the perimeter screws.
function clutchHousing(g: THREE.Group, alloy: Material, iron: Material, cover: Material) {
  const c = assembly(g, 'Right • clutch housing', [724,396,0])
  c.scale.set(.928,.928,1)
  cyl(c, iron, [0,0,77], [0,0,151], 116, 72)
  cyl(c, M.black, [0,0,150], [0,0,158], 114, 80)
  cyl(c, alloy, [0,0,157], [0,0,166], 111.5, 80, 110)
  const stampAngles = [25,70,110,155,194,346].map(deg => deg * rad)
  const smooth = THREE.MathUtils.smoothstep
  casting(c, cover, 'Scalloped magnesium clutch cover', [
    [0,210],[47,210],[49,209.75],[50,209.3],[51.2,208.3],[52.2,206.5],
    [53.8,205.3],[55.25,205.2],[56.5,205.65],[58,206.6],[59.8,207.0],
    [63,207],[68,207],[69,207],[69.55,206.8],[70.5,206.8],[72,206.8],[73.5,206.8],
    [74.45,206.8],[75,206.9],[76,207],[80,207],[84,207],[87,206.95],
    [90,206.8],[94,206.5],[98,206.3],[102,206.1],[105,205.8],
    [107,204.7],[109.2,202.4],[110,199.7],[110.5,193],[111,175],[111,165],
  ], 224, (r, phi, z) => {
    if (r > 68 && r < 76) {
      const distance = Math.min(...stampAngles.map(a => Math.acos(Math.min(1,Math.cos(phi-a)))))
      const d = Math.hypot(Math.max(0,distance-.176) * 72, r-72)
      return [r, z - 2.8 * (1-smooth(d,.6,3.15))]
    }
    const top = smooth(Math.sin(phi),.855,.96)
    const bottom = smooth(-Math.sin(phi),.525,.82)
    const side = smooth(Math.abs(Math.cos(phi)),.875,.96)
    const h = smooth(r,100 - bottom * 33 - top*9,115 - bottom*28 - top*7)
    const w = (bottom * 21 + top * 9 + side * 13) * h * smooth(z,167,200)
    return [r - w * .09, z - w]
  })
  foundryMark(c)
  for (const degrees of [2,62,117,174,240,300]) {
    const phi = degrees * rad
    const x = 114 * Math.cos(phi), y = 114 * Math.sin(phi)
    cyl(c,alloy,[x,y,139],[x,y,174],11,24,8.2)
    screw(c,[x,y,174],6.25,M.steel)
  }
  // Separate annular black return and the short, ribbed top guard.
  const arc = (name:string, start:number, end:number, section: RadiusSection[], mat:Material) => {
    const coords: number[] = [], uv: number[] = [], index: number[] = []
    const n = 54, stride = section.length
    for (let i=0; i<=n; i++) {
      const theta = (start + (end-start)*i/n)*rad
      section.forEach(([r,z],j) => {
        coords.push(Math.cos(theta)*r,Math.sin(theta)*r,z)
        uv.push(i/n,j/(stride-1))
        if (j && i) {
          const b = i*stride+j
          index.push(b-stride-1,b-stride,b,b-stride-1,b,b-1)
        }
      })
    }
    mesh(c,mat,surface(coords,uv,index),name)
  }
  arc('Lower fairing lip', 201, 360, [[114,147],[115,186],[116,189],[120,191],[128,189],[132,185],[136,158],[136,147]], M.blackPaint)
  arc('Clutch upper guard', 124,179, [[103,193],[104,201],[106,203],[112,201],[118,178],[119,166],[118,148]],M.plastic)
  arc('Molded guard ridge', 125,175, [[112.8,190],[116,190],[118.6,180],[118.9,177]],M.gunmetal)
  for (const [xi,yi] of [[-111,42],[-92,74]]) {
    cyl(c,M.plastic,[xi,yi,129],[xi,yi,166],10,16,8.4)
    screw(c,[xi,yi,166],5.4,M.gunmetal)
  }
  // Oil fill and electrical loom above and behind the housing.
  cyl(c,alloy,[-64,79,153],[-67,116,153],16,28)
  cyl(c,alloy,[-67,116,153],[-67,124,153],20,36)
  cyl(c,M.black,[-67,124,153],[-67,128,153],16.8,32)
  box(c,M.plastic,[-67,132,153],[8,13,23],2.5)
}

// V4S-001, 053. The timing inspection cover on the left is a separate
// diamond-shaped plate with two countersunk screws on the generator case.
function generatorHousing(g: THREE.Group, alloy: Material, iron: Material, cover: Material) {
  const c = assembly(g,'Left • generator housing',[825,420,0])
  c.rotation.y = Math.PI
  cyl(c,iron,[0,0,76],[0,0,148],84,64)
  cyl(c,M.black,[0,0,145],[0,0,157],82,64)
  casting(c,cover,'Stator cover',[
    [0,176],[58,176],[62,175.8],[65,175],[67,173.1],[68.2,170.1],
    [68.5,167],[71.8,166.8],[73,168.1],[75,168.2],[77,166.7],[78,163],[78,141],
  ], 100)
  for (const angle of [0,67,113,180,248,292]) {
    const a=angle*rad, dx=Math.cos(a), dy=Math.sin(a)
    const rib = box(c,alloy,[dx*46,dy*46,175.25],[41,3.8,4.3],1.6)
    rib.rotation.z = a
  }
  for (const angle of [19,139,232,306]) {
    const a=angle*rad, x=Math.cos(a)*75, y=Math.sin(a)*75
    cyl(c,iron,[x,y,123],[x,y,157],8,16)
    screw(c,[x,y,157],5.2,M.steel)
  }
  const window = new THREE.Shape().moveTo(-35,7)
    .lineTo(-14.5,23.5).quadraticCurveTo(0,34,14.5,23.5).lineTo(35,7)
    .quadraticCurveTo(42,0,35,-7).lineTo(14.5,-23.5).quadraticCurveTo(0,-34,-14.5,-23.5)
    .lineTo(-35,-7).quadraticCurveTo(-42,0,-35,7)
  window.holes.push(new THREE.Path().absarc(0,0,17,0,TAU,false))
  detail(c,M.black,window,176,1.5,1.25)
  detail(c,alloy,window,179,3.6,1.8)
  cyl(c,alloy,[0,0,175],[0,0,182.45],17,44)
  for (const x of [-29.5,29.5]) screw(c,[x,0,183.2],6.2,M.steel)
}

// Curved heat exchanger and tapered lower cooler, from V4S-052. The
// corrugated vertical folds and horizontal tubes are actual profiles.
function radiators(g: THREE.Group) {
  const pipes=finish('Cooler • extruded alloy',0x5b5c5e,.55,.82)
  const fins=finish('Cooler • folded fins',0x303236,.66,.82)
  pipes.vertexColors = fins.vertexColors = true
  for (const [low, high, gap] of [[149,292,8.6],[291,674,6.1]]) {
    const c=assembly(g,low>200?'Upper coolant radiator':'Lower oil cooler')
    const point=(y:number, u:number, depth:number):V=>{
      const x = y > 350 ? 1090 + (y-350)*.294 : y>300 ? 1090 : 1050+(y-150)*.266
      const half = y<288 ? 107+(y-149)*.475 : 173
      return [x - 22*(1-u*u) + depth,y,u*half]
    }
    const grid=(samples:number, rows:Point[], mat:Material, accordion:boolean) => {
      const coords:number[] = [], uv:number[] = [], ix:number[] = [], color:number[] = []
      const width = samples+1
      for(let j=0;j<rows.length;j++) {
        const [y,d]=rows[j]
        for(let i=0;i<=samples;i++) {
          const u = i*2/samples-1
          const fold = accordion && i%2 ? 4 : 0
          const p=point(y,u,d-fold)
          coords.push(...p); uv.push(i/samples,(y-low)/(high-low))
          // The duct blocks the light stage at the edges and under the
          // nose. Weight the inner folds more heavily than the front crests.
          const smooth = THREE.MathUtils.smoothstep
          const shade = (1-.76*smooth(Math.abs(u),.67,1))
            * (1-.85*smooth(y,430,670)) * (.32+.68*smooth(d-fold,-6,0))
          color.push(shade,shade,shade)
          if (i && j) {
            const k=j*width+i
            ix.push(k-width-1,k-1,k, k-width-1,k,k-width)
          }
        }
      }
      const geometry = surface(coords,uv,ix)
      if (mat===pipes || mat===fins) geometry.setAttribute('color',new THREE.Float32BufferAttribute(color,3))
      mesh(c,mat,geometry,accordion?'Corrugated fins':'Cross tubes')
    }
    grid(292,low>200?[[low,-2],[350,-2],[430,-2],[high,-2]]:[[low,-2],[high,-2]],fins,true)
    const rows:Point[]=[]
    const count=Math.round((high-low)/gap)
    for(let i=0;i<=count;i++) {
      const y=low+(high-low)*i/count
      rows.push([y-1,-5],[y-.8,-.25],[y-.28,.43],[y+.4,.43],[y+1,-.3],[y+1,-5])
    }
    // The gap between rows falls behind the fin layer.
    grid(12,rows,pipes,false)
    for (const sign of [-1,1]) {
      // Return around side edges and into coolant hose sockets.
      for (const d of [-8,-23]) {
        cyl(c,M.gunmetal,point(low,sign,d),point(high,sign,d),9,10)
      }
    }
    for (const y of [low,high]) {
      tube(c,M.gunmetal,[-1,-.6,0,.6,1].map(u=>point(y,u,-14)),13,10)
    }
    grid(12,[[low,-25],[high,-25]],M.black,false)
  }
  for (const side of [-1,1]) {
    tube(g,M.rubber,[[1148,649,side*158],[1090,634,side*138],[979,593,side*121],[938,554,side*96]],17)
    cyl(g,M.aluminum,[1129,644,side*151],[1120,642,side*148],18,24)
    tube(g,M.rubber,[[1018,188,side*114],[984,209,side*109],[965,303,side*122],[938,346,side*116]],10)
    cyl(g,M.aluminum,[1009,192,side*112],[1003,195,side*111],11,16)
  }
}

// Only the visible interfaces are constrained by photographs. The block,
// hidden V banks and runs behind the body are simplified solid envelopes.
function powerUnit(g:THREE.Group,alloy:Material,iron:Material) {
  const c=assembly(g,'Desmosedici Stradale • engine and gearbox')
  box(c,iron,[744,411,8],[335,215,210],35)
  cyl(c,iron,[811,402,-103],[811,402,126],122,60)
  cyl(c,M.gunmetal,[679.84,438,-103],[679.84,438,-90],23,24)
  box(c,M.gunmetal,[807,288,0],[209,61,173],18)
  for (let n=-2;n<=2;n++) box(c,iron,[809,259,26*n],[187,12,7])
  cyl(c,M.gunmetal,[893,252,17],[893,247,17],11,6)
  for(const sign of [-1,1]) {
    const x = sign>0 ? 880 : 635
    const y = sign>0 ? 500 : 565
    const bank=assembly(c,sign>0?'Forward cylinder bank':'Rear cylinder bank',[x,y,0])
    bank.rotation.z=sign>0?-.94:.62
    box(bank,M.gunmetal,[0,-19,0],[112,149,205],13)
    box(bank,iron,[0,41,0],[143,91,222],12)
    box(bank,M.black,[0,90,0],[145,16,224],6)
    box(bank,M.gunmetal,[0,104,0],[138,23,215],10)
    for(const z of [-54,54]) {
      const px = sign>0?965:540, py=sign>0?466:563
      cyl(c,iron,[px-sign*65,py,z],[px,py,z],38,20,30)
      cyl(c,M.gunmetal,[px-sign*7,py,z],[px+sign*3,py,z],31,32)
      for (const dy of [-29,29]) cyl(c,M.steel,[px-sign*10,py+dy,z],[px+sign*5,py+dy,z],5.6,6)
    }
  }
  box(c,M.black,[761,669,0],[367,96,219],24)
  box(c,iron,[759,630,0],[357,13,226],6)
  // The gold casting seen behind the right brake hoses.
  const pump=outline([[625,488],[652,534],[757,627],[818,614],[855,565],[859,449],[773,414],[668,452]])
  detail(c,alloy,pump,83,47,5)
  for (let n=0;n<3;n++) {
    const x=734+n*37
    cyl(c,alloy,[x+8,489,135],[x,579,135],3.4,12)
  }
  for (const x of [709,768,811]) screw(c,[x,538,135],6,M.aluminum)
  tube(c,M.rubber,[[772,412,-102],[774,497,-122],[809,567,-130],[915,597,-121],[1003,628,-71]],11,10)
  tube(c,M.rubber,[[670,539,-79],[677,574,-99],[744,604,-127],[847,667,-116]],7)
}

function loom(g:THREE.Group) {
  const c=assembly(g,'Oil and electrical lines • V4S-038')
  for (const offset of [-4.5,4.5]) {
    tube(c,M.blackPaint,[[477,492,93],[560,487+offset,124],[627,504+offset,146],
      [680,531+offset,155],[744,578+offset,153],[810,602+offset,135],[914,640+offset,99]],4.1,10)
    tube(c,M.black,[[542,496,111],[603,506+offset,121],[673,530+offset,145],
      [742,528+offset,147],[802,506+offset,143],[857,460+offset,132]],4.2,10)
  }
  for (const [x,y,z] of [[598,498,136],[704,548,152],[758,584,149],[789,596,142]]) {
    const sleeve=box(c,M.rubber,[x,y,z],[6,23,12],2)
    sleeve.rotation.z=.44
  }
  const bracket=outline([[675,553],[721,581],[739,562],[773,550],[784,532],[776,528],[759,536],
    [741,536],[717,509],[707,509],[703,536],[681,539]])
  bracket.holes.push(outline([[712,521],[724,534],[711,535]]))
  detail(c,M.black,bracket,157,4,1)
  for(const [x,y] of [[710,515],[776,535],[715,563]]) {
    cyl(c,M.black,[x,y,131],[x,y,164],6.3,16)
    screw(c,[x,y,164],4.2,M.gunmetal)
  }
  const guide=box(c,M.plastic,[704,558,159],[60,16,14],4)
  guide.rotation.z=.57
}

export function engine():THREE.Group {
  const g=new THREE.Group()
  g.name='V4 • power unit and cooling'
  const alloy=finish('Clutch • champagne magnesium',0xa78f7b,.46,.59)
  const cover=castingFinish(alloy)
  const iron=finish('Cast crankcase',0x4a4743,.54,.56)
  powerUnit(g,alloy,iron)
  clutchHousing(g,alloy,iron,cover)
  generatorHousing(g,alloy,iron,cover)
  loom(g)
  radiators(assembly(g,'Cooling pack'))
  return g
}
