// Original millimetre model. The two assemblies share engine ports, not a muffler.
// Hidden headers, sensor placement and mounts are estimates (V4S-112, -041, -042).
import * as T from 'three'
import { M, bolt, box, cyl } from './kit'

type P = [number, number, number]
type XY = [number, number]
const tau = Math.PI * 2
const V = (p: P) => new T.Vector3(...p)
const xyz = (v: T.Vector3) => v.toArray() as P
const metal = (name: string, color: number, roughness: number, metalness = .9) =>
  new T.MeshStandardMaterial({ name, color, roughness, metalness, side: T.DoubleSide })
const pressed = metal('Exhaust · satin pressed alloy', 0xbdb7ad, .39, .77)
const edge = metal('Exhaust · polished edge', 0xd6d1c7, .23)
const can = metal('Exhaust · blasted titanium', 0xad9f95, .32, .85)
const grilled = metal('Exhaust · rolled grill', 0x72665d, .38)
const weld = metal('Exhaust · TIG bead', 0xa3896d, .31)
const soot = metal('Exhaust · carbon deposits', 0x0e0d0e, .83, .11)
const lining = metal('Exhaust · dark port sleeve', 0x322e2a, .47, .66)
const pan = metal('Exhaust · race lower tub', 0x25272a, .52, .13)
const header = metal('Exhaust · annealed tubing', 0xffffff, .29, .88)
header.vertexColors = true
const node = (name: string) => Object.assign(new T.Group(), { name })

function part(parent: T.Group, label: string, mat: T.Material, geo: T.BufferGeometry) {
  const obj = new T.Mesh(geo, mat)
  obj.name = label
  parent.add(obj)
  return obj
}

// General swept surface. Share normals across a closed circumference.
function surface(g: T.Group, label: string, m: T.Material, n: number, k: number,
  point: (i: number, j: number) => P, flip = false, loop = true) {
  const pos: number[] = [], uv: number[] = [], indices: number[] = []
  const stride = loop ? n : n + 1
  for (let j = 0; j <= k; ++j) {
    for (let i = 0; i < stride; ++i) {
      pos.push(...point(i, j))
      uv.push(i / n, j / k)
      if (i === n || j === k) continue
      const a = j * stride + i, b = j * stride + (i + 1) % stride
      const c = a + stride, d = b + stride
      if (flip) indices.push(a,c,b,c,d,b)
      else indices.push(a,b,c,c,b,d)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return part(g, label, m, geo)
}

// Each row follows a shoulder or fold on the sheet metal.
function loft(g: T.Group, label: string, mat: T.Material, rows: P[][], sign: number, capStart = false) {
  const n = rows[0].length * 4
  const rings = rows.map(row => new T.CatmullRomCurve3(row.map(V), true))
  const rails = Array.from({length:n}, (_, i) =>
    new T.CatmullRomCurve3(rings.map(r => r.getPoint(i/n))))
  const k = (rows.length-1)*3
  surface(g, label, mat, n, k, (i,j) => {
    const v = rails[i].getPoint(j/k)
    return [v.x, v.y, v.z * sign]
  }, sign > 0)
  // Close planar end sections independently for a crisp return. The rear
  // edge of the production assembly instead continues into the outlet.
  for (const ring of capStart ? [rings[0],rings.at(-1)!] : [rings.at(-1)!]) {
    if (ring.points.some(p=>p.x!==ring.points[0].x)) continue
    const pts=Array.from({length:n},(_,i)=>ring.getPoint(i/n))
    const profile=pts.map(p=>new T.Vector2(p.y,p.z*sign))
    const faces=T.ShapeUtils.triangulateShape(profile,[])
    const geo=new T.BufferGeometry().setFromPoints(pts.map(p=>V([p.x,p.y,p.z*sign])))
    geo.setIndex(faces.flatMap(f=>ring===rings[0]?f.reverse():f))
    geo.computeVertexNormals()
    part(g,'Folded return',mat,geo)
  }
}

function lathe(g: T.Group, label: string, mat: T.Material, profile: XY[], n = 56) {
  return surface(g, label, mat, n, profile.length - 1, (i,j) => {
    const [x,r] = profile[j]
    return [x, r * Math.cos(i*tau/n), r * Math.sin(i*tau/n)]
  })
}

function band(g: T.Group, origin: T.Vector3, axis: T.Vector3, r: number, thickness: number, mat: T.Material) {
  const ring = part(g, 'Circumferential seam', mat, new T.TorusGeometry(r, thickness, 6, 32))
  ring.position.copy(origin)
  ring.quaternion.setFromUnitVectors(new T.Vector3(0,0,1), axis)
}

function line(g: T.Group, mat: T.Material, points: P[], radius: number, name: string, n = 8) {
  const path = new T.CatmullRomCurve3(points.map(V))
  return part(g, name, mat, new T.TubeGeometry(path, points.length*3, radius, n))
}

// Procedural heat-affected zones at cuts in the tube. The color attribute follows
// arc length, independent of the direction of the camera or the garage lighting.
function pipe(g: T.Group, name: string, pts: P[], r: number, seams: number[], tint = 0) {
  const curve = new T.CatmullRomCurve3(pts.map(V))
  const length = curve.getLength()
  const count = Math.max(18, Math.ceil(length / 5))
  const geo = new T.TubeGeometry(curve, count, r, 20)
  const colors: number[] = []
  const gold = new T.Color(0xc39a67), blue = new T.Color(0x466788)
  const purple = new T.Color(0x68546a), silver = new T.Color(0xb7ada0)
  for (let i=0; i<=count; i++) {
    const t = i/count
    const dist = length * Math.min(...seams.map(x=>Math.abs(x-t)))
    const shade = silver.clone().lerp(gold, .27+.20*Math.sin(7*t))
      .lerp(blue, tint * (.65-.35*Math.cos(t*tau)))
      .lerp(gold, .65*Math.exp(-dist/16))
      .lerp(purple,.75*Math.exp(-(((dist-5)/4)**2)))
      .lerp(blue,.8*Math.exp(-(((dist-2)/2)**2)))
    for (let j=0; j<=20; ++j) {
      const patina = 1 + .05*Math.cos(4*j + t*18)
      colors.push(shade.r*patina,shade.g*patina,shade.b*patina)
    }
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  part(g,name,header,geo)
  for(const t of seams) {
    band(g,curve.getPointAt(t),curve.getTangentAt(t),r,.99,weld)
  }
}

function frontBank(g: T.Group, racing: boolean) {
  for (const s of [-1,1]) {
    const z = 54*s
    pipe(g, 'Front bank primary', [
      [960,466,z],[989,444,z],[995,405,z],[991,303,z],[976,247,z],
      [940,218,z],[867,208,z],[769,204,z],
      racing ? [689,203,z*.68] : [716,207,z]
    ], 21, [.07,.25,.48,.74], racing ? .42 : .05)
    const a = V([992,373,z]), b = V([967,380,z+28*s])
    cyl(g, M.steel, xyz(a), xyz(b), 8, 6)
    line(g, M.rubber, [xyz(b),[946,386,z+47*s],[942,456,z+56*s]], 2, 'Front oxygen sensor')
  }
}

// V4S-036 and -124 show a genuinely recessed, down-turned outlet, at each
// rear corner of a pressed silencer. Starting the loft on the outlet perimeter
// keeps the hole open from every angle.
function stockShell(g: T.Group, s: number) {
  const outline: XY[] = [
    [-25,38],[-39,20],[-39,-12],[-35,-27],[-27,-37],[0,-37],[20,-37],
    [32,-34],[37,-27],[39,19],[38,30],[32,35],[22,37],[10,38],[-8,38]
  ]
  const origin = V([368,167,119])
  const w = V([.43,0,.9]).normalize()
  const h = V([-.64,.7,.30]).normalize()
  const normal = w.clone().cross(h).normalize()
  const rim = (scale:number, depth:number) => outline.map(([u,v]) =>
    xyz(origin.clone().addScaledVector(w,u*scale).addScaledVector(h,v*scale).addScaledVector(normal,depth)))
  const start: P[] = [
    [334,231,95],[335,201,59],[344,162,49],[350,148,53],[366,135,67],
    [393,132,100],[418,135,124],[418,142,139],[407,151,148],[380,187,164],
    [367,199,163],[353,210,159],[343,215,153],[334,217,139],[330,224,118],
  ]
  // Cross sections run from the inner face underneath to the high outer crease.
  const section = (x:number,top:number,width:number,relief:number,base=131):P[] => {
    const H = top-base
    return [
      [x,top-9,-.7],[x,base+H*.4,-.7],[x,base+3,-.4],[x,base,24],
      [x,base,width*.43],[x,base,width*.58],[x,base+4,width*.66],
      [x,base+H*.17,width*.79],[x,base+H*.3,width*.88],
      [x,base+H*.61,width-6+relief],[x,base+H*.72,width],
      [x,base+H*.78,width-1],[x,top-8,width-16],[x,top-2,width-31],[x,top,width*.48]
    ]
  }
  const a = section(415,273,165,5)
  a[0]=[352,255,0]; a[1]=[336,202,0]; a[2]=[345,136,2]; a[3]=[349,132,25]
  a[4]=[371,131,63]; a[5]=[405,131,97]; a[6]=[433,134,124]
  a[7]=[439,145,137]; a[8]=[432,161,150]; a[9]=[397,210,163]
  a[10]=[360,225,162]; a[11]=[341,232,157]; a[12]=[335,245,148]
  a[13]=[342,253,135]; a[14]=[347,255,100]
  const b = section(471,303,172,0)
  b[0]=[420,270,-.7];b[1]=[391,195,-.7];b[2]=[400,135,1];b[3]=[406,131,35]
  b[9]=[462,216,167];b[10]=[452,254,171];b[11]=[452,264,170]
  b[12]=[447,285,156]; b[13]=[455,292,123]
  const c = section(534,318,177,-2)
  c[10]=[504,273,177]; c[11]=[500,279,176]; c[12]=[486,300,160]
  const d = section(615,296,175,-2)
  d[10]=[610,253,175];d[11]=[611,261,174];d[12]=[620,285,157]
  const e = section(702,249,167,0)
  e[10]=[704,233,165];e[11]=[704,237,163]
  const f = section(781,221,150,2,137)
  f[10]=[764,204,150];f[11]=[762,210,149]
  const end = section(824,195,122,1,150)
  // Keep the top and floor halves adjacent, with no overlapping horizontal skins.
  const rows = [rim(1,0),rim(1.04,1),rim(1.1,-1),start,a,b,c,d,e,f,end,
    section(839,188,94,0,163)]
  loft(g,'Pressed silencer shell',pressed,rows,s)
  loft(g,'Port throat',lining,[rim(.72,-32),rim(.85,-26),rim(.98,-6),rim(1,0)],s)
  const endFace = node('Recessed tail pipe')
  g.add(endFace)
  endFace.position.set(origin.x,origin.y,origin.z*s)
  const axis = normal.clone(); axis.z *= s
  endFace.quaternion.setFromUnitVectors(V([1,0,0]),axis)
  cyl(endFace,soot,[-41,0,0],[-38,0,0],44,40)
  lathe(endFace,'Blackened pipe wall',lining,[[-40,23],[-9,23],[-7,22.8],[-7,21.7],[-9,21.4],[-40,21.4]])
  cyl(endFace,soot,[-38,0,0],[-35,0,0],21.5,36)
  // Soot-dark core occludes the interior of the collector behind the opening.
  cyl(g,lining,[820,180,58*s],[888,199,58*s],28,24,23)
}

function fillet(path:T.Path,points:XY[],radius:number) {
  const p = points.map(([x,y])=>new T.Vector2(x,y))
  const n = p.length
  for (let i=0; i<n; i++) {
    const a=p[(i+n-1)%n], b=p[i], c=p[(i+1)%n]
    const u=b.clone().lerp(a,Math.min(.49,radius/b.distanceTo(a)))
    const v=b.clone().lerp(c,Math.min(.49,radius/b.distanceTo(c)))
    if (i===0) path.moveTo(u.x,u.y)
    else path.lineTo(u.x,u.y)
    path.quadraticCurveTo(b.x,b.y,v.x,v.y)
  }
  path.closePath()
}

// Project the bent sheet and its cut-through ventilation slots together.
function guard(g:T.Group,name:string,mat:T.Material,outline:XY[],slots:XY[][],
  depth:(x:number,y:number)=>number, mounts:XY[]) {
  const sheet = new T.Shape()
  fillet(sheet,outline,18)
  for (const slot of slots) {
    const hole = new T.Path()
    fillet(hole,slot,3)
    sheet.holes.push(hole)
  }
  const geom = new T.ExtrudeGeometry(sheet,{depth:3,bevelThickness:1.5,
    bevelSegments:3,bevelSize:1.1,steps:1,curveSegments:4})
  const pos = geom.getAttribute('position')
  const uv = geom.getAttribute('uv')
  for (let i=0;i<pos.count;++i) {
    const x=pos.getX(i),y=pos.getY(i)
    pos.setZ(i,pos.getZ(i)+depth(x,y))
    uv.setXY(i,(x+y)/18,(y-x)/18)
  }
  geom.computeVertexNormals()
  part(g,name,mat,geom)
  for (const [x,y] of mounts) {
    const z=depth(x,y)
    cyl(g,M.black,[x,y,z-20],[x,y,z+6],10)
    cyl(g,M.gunmetal,[x,y,z+6],[x,y,z+7],8)
    bolt(g,[x,y,z+7],[0,0,1],6,M.black)
  }
}

// Moulded returns on the shield. A width of zero at the ends makes the ridge
// run back into the flat of the sheet, beside the slots and the fasteners.
function swage(g:T.Group,mat:T.Material,z:(x:number,y:number)=>number,
    path:XY[],width:number,relief:number) {
  const curve=new T.CatmullRomCurve3(path.map(([x,y])=>V([x,y,0])))
  const samples=4*(path.length-1)
  const o=surface(g,'Pressed return',mat,samples,8,(i,j)=>{
    const t=i/samples,v=j/8-.5
    const taper=.04+.96*Math.sin(t*Math.PI)**.62
    const center=curve.getPoint(t),dir=curve.getTangent(t)
    const x=center.x-dir.y*width*taper*v,y=center.y+dir.x*width*taper*v
    return [x,y,z(x,y)+3.7+(relief+.8)*taper*Math.cos(v*Math.PI)**1.4]
  },false,false)
  const p=o.geometry.getAttribute('position'),uv=o.geometry.getAttribute('uv')
  for (let i=0;i<p.count;i++) uv.setXY(i,(p.getX(i)+p.getY(i))/18,(p.getY(i)-p.getX(i))/18)
}

function probe(g:T.Group,racing:boolean) {
  const z = racing?128:116
  const y = racing?558:527
  cyl(g,M.steel,[454,y,z],[454,y+18,z],10,6)
  cyl(g,M.titanium,[454,y+18,z],[454,y+32,z],7,16)
  line(g,M.rubber,[[454,y+31,z],[458,y+57,z-4],[489,y+68,z-10],[540,633,z-32]],2,'Lambda lead')
}

export function stock():T.Group {
  const g=node('Production exhaust • under-engine silencer')
  const silencer=node('Pressings and recessed outlets')
  g.add(silencer)
  for(const s of [-1,1]) stockShell(silencer,s)
  line(silencer,pressed,[[352,255,0],[336,202,0],[344,137,0],[360,132,0],[415,131,0],[565,131,0],[690,131,0],
    [778,136,0],[821,149,0]],2.4,'Lower welded return')
  frontBank(g,false)
  pipe(g,'Rear bank primary, right',[
    [541,563,54],[504,561,86],[453,538,115],[399,526,115],
    [376,466,88],[379,356,84],[407,286,104],[436,234,87]
  ],21,[.14,.29,.49,.74,.92])
  pipe(g,'Rear bank primary, left',[
    [541,563,-54],[508,561,-69],[492,503,-75],[482,423,-77],[468,368,-76],
    [457,308,-71],[436,238,-64]
  ],21,[.1,.3,.61,.89])
  probe(g,false)
  const face=(x:number,y:number)=>177-.026*(y-350)-.02*(x-375)
  guard(g,'Rear header heat shield',M.plastic,[
    [364,290],[333,453],[335,500],[361,552],[401,606],[444,625],
    [489,618],[533,592],[539,564],[617,530],[537,436],
    [492,424],[463,464],[437,463],[415,390],[425,285],[390,279]
  ],[
    [[419,532],[471,547],[494,539],[431,520]],
    [[434,511],[485,525],[520,519],[446,498]]
  ],face,[[563,520]])
  cyl(g,M.black,[453,535,126],[453,535,159],13)
  bolt(g,[453,535,159],[0,0,1],6,M.gunmetal)
  swage(g,M.plastic,face,[[379,572],[408,580],[447,592],[482,592],[515,582],[525,559]],48,12)
  swage(g,M.plastic,face,[[344,478],[357,454],[378,392],[393,333],[401,291]],44,6)
  swage(g,M.plastic,face,[[393,548],[410,553],[456,561],[496,553],[555,536],[593,527]],14,4)
  swage(g,M.plastic,face,[[448,466],[494,494],[528,503],[547,507]],12,5)
  return g
}

function raceTub(g:T.Group) {
  const rows:P[][]=[]
  // Rounded lower crease, shoulder, then a narrow rolled lip at the top.
  const section=(x:number,top:number,bottom:number,w:number,leftTop=top)=>{
    const half=(z:number,h:number):P[]=>[
      [x,h-Math.min(9,(h-bottom)*.26),z*.74],[x,h,z*.91],[x,h-1,z*.99],
      [x,h-Math.min(6,(h-bottom)*.29),z],[x,bottom+(h-bottom)*.36,z*.92],
      [x,bottom+Math.min(7,(h-bottom)*.2),z*.86],[x,bottom+1,z*.76],[x,bottom,z*.54]
    ]
    rows.push([...half(-w,leftTop), ...half(w,top).reverse()])
  }
  section(378,165,150,58)
  section(381,178,144,114)
  section(398,197,142,136)
  section(468,229,138,150)
  section(490,259,137,158,237)
  section(510,287,136,166,251)
  section(573,290,134,174,208)
  section(652,257,134,169,192)
  section(737,234,133,156,224)
  section(802,206,136,141)
  section(862,170,138,114)
  section(910,155,144,92)
  loft(g,'Closed racing bellypan',pan,rows,1,true)
  // Recessed fastener channel in the right skirt.
  line(g,soot,[[541,197,158],[550,221,164],[560,245,168]],4.4,'Access recess')
  bolt(g,[540,193,159],[0,-.16,.99],4,M.black)
}

// Carbon cloth under resin. UVs are in mm so the weave remains consistent
// between the large shield and the separate heel plate.
function twill() {
  const m=M.carbon.clone()
  m.name='Exhaust · carbon twill'
  if (typeof document==='undefined') return m
  const tile=document.createElement('canvas')
  tile.width=tile.height=128
  const ctx=tile.getContext('2d')!
  for (let i=0;i<4;i++) for (let j=0;j<4;j++) {
    const horizontal=(i+j)%4<2
    const x=i*32,y=j*32
    const tone=ctx.createLinearGradient(x,y,x+(horizontal?0:32),y+(horizontal?32:0))
    tone.addColorStop(0,'#141516')
    tone.addColorStop(.3,horizontal?'#434447':'#333537')
    tone.addColorStop(.75,horizontal?'#353839':'#242627')
    tone.addColorStop(1,'#1c1c1e')
    ctx.fillStyle=tone
    ctx.fillRect(x,y,32,32)
    ctx.fillStyle='rgba(0,0,0,0.18)'
    for(let k=0;k<32;k+=4) {
      if(horizontal) ctx.fillRect(x,y+k,32,1)
      else ctx.fillRect(x+k,y,1,32)
    }
  }
  const map=new T.CanvasTexture(tile)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=8
  m.map=map
  m.color.set(0xffffff)
  m.clearcoat=.6
  m.clearcoatRoughness=.28
  return m
}

function raceShields(g:T.Group) {
  const cloth=twill()
  const face=(x:number,y:number)=>109+.10*(x-70)+.069*(808-y)
  guard(g,'Vented carbon shield',cloth,[
    [73,808],[140,783],[272,741],[365,703],[421,666],[507,568],
    [501,544],[448,540],[324,548],[291,552],[170,648],[124,687]
  ],[
    [[199,691],[275,704],[289,693],[214,680]],
    [[241,655],[319,669],[333,657],[255,643]],
    [[282,619],[357,632],[369,620],[297,607]]
  ],face,[[138,747],[431,584]])
  swage(g,cloth,face,[[96,769],[134,707],[182,659],[251,604],[311,565],[369,549]],35,8)
  swage(g,cloth,face,[[166,755],[252,727],[332,698],[410,638],[488,558]],34,7)
  guard(g,'Collector shield',cloth,[
    [294,541],[360,544],[391,508],[408,439],[385,422],[330,451]
  ],[],(x,y)=>163+.04*(y-500)+.04*(x-350),[[354,503]])
}

// A perforated, rolled grille sits just inside the end cap. The webs are
// actual metal so looking through the grille at a grazing angle gives depth.
function screen() {
  const plate=new T.Shape()
  plate.absarc(0,0,29,0,tau,false)
  for (let i=-5;i<=5;i++) for (let j=-5;j<=5;j++) {
    const x=(i+j*.5)*6.94, y=j*6.01
    if (Math.hypot(x,y)>25.8) continue
    const cell = new T.Path()
    for (let k=0;k<6;k++) {
      const a=tau*(.5-k)/6
      const u=x+3.46*Math.cos(a), v=y+3.46*Math.sin(a)
      if(k===0) cell.moveTo(u,v)
      else cell.lineTo(u,v)
    }
    cell.closePath()
    plate.holes.push(cell)
  }
  return new T.ExtrudeGeometry(plate,{depth:2,bevelEnabled:false,curveSegments:36})
}

function etching() {
  if (typeof document==='undefined') return null
  const c = document.createElement('canvas')
  c.width=512; c.height=640
  const ctx=c.getContext('2d')!
  ctx.fillStyle='#fff'
  ctx.beginPath()
  ctx.moveTo(20,260); ctx.lineTo(125,148); ctx.lineTo(198,176)
  ctx.lineTo(158,74); ctx.quadraticCurveTo(154,25,204,22)
  ctx.lineTo(420,22); ctx.lineTo(225,82); ctx.lineTo(285,189)
  ctx.lineTo(359,114); ctx.lineTo(490,114); ctx.lineTo(307,309)
  ctx.lineTo(253,309); ctx.lineTo(214,226); ctx.lineTo(149,260)
  ctx.closePath(); ctx.fill()
  const lettering=(word:string,y:number,size:number,width:number)=>{
    ctx.save()
    ctx.textAlign='center'
    ctx.font='900 '+size+'px sans-serif'
    ctx.translate(256,y)
    ctx.scale(width/ctx.measureText(word).width,1)
    ctx.fillText(word,0,0)
    ctx.restore()
  }
  lettering('AKRAPOVIČ',422,108,463)
  lettering('DESIGNED FOR',483,34,218)
  ctx.fillRect(68,459,68,24)
  ctx.fillRect(376,459,68,24)
  lettering('DUCATI',574,77,203)
  lettering('PERFORMANCE',614,36,207)
  const map=new T.CanvasTexture(c)
  map.anisotropy=8
  map.colorSpace=T.SRGBColorSpace
  return new T.MeshStandardMaterial({name:'Exhaust · etched signature',map,
    alphaTest:.35,side:T.DoubleSide,color:0x191a1f,metalness:.35,roughness:.49})
}

function endCap(g:T.Group,screenGeom:T.BufferGeometry) {
  const n=12*12
  // Twelve sunken facets pressed into the spun cap. Leave a land at the
  // bottom for the inspection plug. Rows are [axial, radius, press depth].
  const cap:P[]=[
    [4,30,0],[1,30,0],[0,30.6,0],[0,31.2,0],[1,32.5,0],
    [3,34,0],[4,34.7,0],[5,35.4,.8],[6,36.2,1],
    [15,43.3,1],[16,44,.75],[17,44.5,0],
    [19,45.6,0],[23,47.1,0],[26,48,0],[27,48,0]
  ]
  surface(g,'Pressed end cap',pressed,n,cap.length-1,(i,j)=>{
    const angle=i*tau/n
    const [x,r,press]=cap[j]
    const distance=Math.abs(Math.round(i/12)*12-i)
    const offset=Math.abs(i-n/2)<6?0:press*T.MathUtils.clamp((5-distance)/1.3,0,1)
    const rad=r-.87*offset
    return [x+.72*offset,rad*Math.cos(angle),rad*Math.sin(angle)]
  })
  lathe(g,'Inner exhaust core',lining,[[40,28],[5,28],[2,28],[1,29],[1.2,29.6],[4,30]])
  lathe(g,'Polished grille lip',edge,[[5,26.8],[3,26.8],[2.5,27.2],[3,28.2],[5,28.2]])
  cyl(g,soot,[39,0,0],[41,0,0],29,40)
  const mesh=part(g,'Honeycomb grille',grilled,screenGeom)
  mesh.rotation.y=-Math.PI/2
  mesh.position.x=7
  cyl(g,M.rubber,[13,-38,0],[9,-40,0],7.6,24,6.9)
  bolt(g,[9,-40,0],[-.87,-.5,0],5,M.black)
}

const angle=-.556
function silencer(parent:T.Group,sign:number,screenGeom:T.BufferGeometry,mark:T.Material|null) {
  const g=node(sign>0?'Titanium silencer • right':'Titanium silencer • left')
  parent.add(g)
  g.position.set(-121,913,63*sign)
  g.rotation.z=angle
  endCap(g,screenGeom)
  lathe(g,'Titanium sleeve',can,[
    [27,47.7],[28,48.3],[29,48.5],[168,48.5],[171,48.3],[174,47.4],
    [176,46],[178,42],[179,37],[182,34.5],[184,34.5]
  ])
  lathe(g,'Slip joint',edge,[
    [183,34.2],[183,35.1],[184,35.7],[187,35.7],[188,34.6],
    [192,34.6],[193,34.1],[194,31],[196,30.3],[207,30.3],[208,29.6]
  ])
  for(const [x,r,thickness,mat] of [
    [26.5,48,.54,M.black],[27.5,48.2,.47,edge],[168,48.4,.36,M.gunmetal],
    [193,33.8,.77,weld],[205,30.2,.6,weld]
  ] as const) band(g,V([x,0,0]),V([1,0,0]),r,thickness,mat)
  for(let i=0;i<4;i++) {
    const a=tau*(i+.5)/4
    const y=Math.cos(a),z=Math.sin(a)
    cyl(g,edge,[35,y*48,z*48],[35,y*49.8,z*49.8],4.1,18,3.3)
    cyl(g,M.gunmetal,[35,y*49.8,z*49.8],[35,y*50,z*50],1.5,12)
  }
  if (mark) surface(g,'Laser marking',mark,1,30,(i,j)=>{
    const a=(j/30-.5)*1.45
    return [72+sign*(i-.5)*53,48.68*Math.sin(a),48.68*Math.cos(a)*sign]
  },false,false)
  // Formed bracket from the sleeve to the original carrier mount.
  box(g,M.black,[166,69,-11*sign],[30,58,7],2)
  box(g,M.black,[170,93,-17*sign],[28,8,28],2)
  bolt(g,[166,66,-7*sign],[0,0,sign],9,M.gunmetal)
}

function tensionSpring(g:T.Group,a:P,b:P) {
  const root=V(a), axis=V(b).sub(root)
  const length=axis.length()
  axis.normalize()
  const u=axis.clone().cross(V([0,0,1])).normalize(),v=u.clone().cross(axis)
  const make=(d:number,x:number,y:number)=>xyz(root.clone().addScaledVector(axis,d)
    .addScaledVector(u,x).addScaledVector(v,y))
  const spine=[a,make(3,2,0),make(9,2.65,0)]
  for(let i=1;i<=10*8;i++){
    const step=i*tau/8
    spine.push(make(9+(length-18)*i/80,2.65*Math.cos(step),2.65*Math.sin(step)))
  }
  spine.push(make(length-3,2,0),b)
  const path=new T.CatmullRomCurve3(spine.map(V))
  part(g,'Tension spring',M.steel,new T.TubeGeometry(path,110,.83,6))
  for(const p of [root,V(b)]) {
    cyl(g,weld,xyz(p),xyz(p.clone().addScaledVector(v,-10)),2.4,8)
  }
}

export function titanium():T.Group {
  const g=node('Akrapovič • racing exhaust')
  raceTub(g)
  frontBank(g,true)
  pipe(g,'Front collector, right',[[711,205,40],[658,203,42],
    [615,209,59],[591,215,77]],22,[.26,.68],.31)
  pipe(g,'Front collector, left',[[711,205,-40],[661,203,-29],
    [622,209,12],[610,209,61]],22,[.26,.68],.31)
  pipe(g,'Rear collector, right',[[541,563,54],[503,563,55],[468,549,77],
    [420,542,83],[377,553,95],[338,572,102]],22,[.1,.36,.67,.86],.69)
  pipe(g,'Rear collector, left',[[541,563,-54],[503,563,-55],
    [453,545,-47],[412,543,8],[390,547,48],[384,550,91]],22,[.1,.36,.67,.89],.69)
  const collectors=node('Titanium collectors and slip joints')
  g.add(collectors)
  pipe(collectors,'Lower link pipe',[
    [635,207,43],[599,210,78],[551,227,103],[484,258,121],[413,288,123],
    [374,318,90],[361,359,84],[364,435,84],[355,515,106],[349,566,108]
  ],25.3,[.12,.26,.37,.46,.55,.68,.85,.96],.24)
  pipe(collectors,'Upright link pipe',[
    [356,533,107],[338,592,110],[282,654,106],[225,699,102],
    [156,738,93],[112,760,73],[86,784,63],[49,807,63]
  ],29.6,[.15,.4,.5,.63,.79,.87],.29)
  pipe(collectors,'Crossover',[
    [122,752,68],[114,754,38],[97,768,-22],[82,783,-52],[50,807,-63]
  ],29.6,[.27,.59,.87],.16)
  probe(g,true)
  tensionSpring(collectors,[174,724,126],[210,702,131])
  tensionSpring(collectors,[495,253,150],[533,237,140])
  raceShields(g)
  const screenGeom=screen(), etch=etching()
  for(const sign of [-1,1]) silencer(g,sign,screenGeom,etch)
  return g
}
