import * as THREE from 'three'
import { M, bolt, box, cyl, patch, tube } from './kit'

type P = [number, number, number]
type Profile = Array<[number, number]>
const rake = THREE.MathUtils.degToRad(24)
const span = 105
const sin = Math.sin(rake)
const cos = Math.cos(rake)
const top = (885 - 300) / cos // Upper triple clamp in cockpit.ts

// All coordinates in this module are relative to the front axle, in mm.
const machined = new THREE.MeshStandardMaterial({ name: 'Turned alloy', color: 0xc6c8ca, roughness: .245, metalness: .89 })
const ohlinsFoot = new THREE.MeshStandardMaterial({ name: 'Öhlins • satin cast foot', color: 0xa7a6a3, roughness: .46, metalness: .64 })
const showaFoot = new THREE.MeshStandardMaterial({ name: 'Showa • black cast foot', color: 0x303034, roughness: .47, metalness: .53 })
const showaOuter = new THREE.MeshStandardMaterial({ name: 'Showa • graphite anodised', color: 0x47474c, roughness: .255, metalness: .78 })
const adjuster = new THREE.MeshStandardMaterial({ name: 'Showa • red anodised adjuster', color: 0xab2019, roughness: .26, metalness: .68 })
const blue = new THREE.MeshStandardMaterial({ name: 'Öhlins blue', color: 0x0099c6, roughness: .22, metalness: .72 })
const slider = new THREE.MeshStandardMaterial({ name: 'Fork • polished inner', color: 0xf3e0b8, roughness: .14, metalness: .94 })
const guard = new THREE.MeshStandardMaterial({ name: 'Mudguard • graphite satin', color: 0x35363a, roughness: .425, metalness: .23, side: THREE.DoubleSide })

function group(parent: THREE.Group, name: string) {
  const g = new THREE.Group()
  g.name = name
  parent.add(g)
  return g
}

function turned(g: THREE.Group, m: THREE.Material, profile: Profile, segments=48, angle=0, sweep=Math.PI*2) {
  const geo = new THREE.LatheGeometry(profile.map(([r,y]) => new THREE.Vector2(r,y)), segments, angle, sweep)
  const shell = new THREE.Mesh(geo, m)
  g.add(shell)
  return shell
}

// V4S-052 + V4S-047. Sections run from beak to trailing edge, sweeping
// across the crown, then down the side fairing ahead of each stanchion.
function mudguard(g: THREE.Group, casting: THREE.Material) {
  const right: P[][] = [
    [[196,251,0],[161,276,0],[111,300,0],[46,316,0],[-30,318,0],[-95,304,0],[-161,275,0],[-207,245,0]],
    [[185,250,32],[151,273,32],[110,292,32],[47,307,32],[-29,309,32],[-93,297,32],[-152,271,32],[-195,242,32]],
    [[157,249,53],[137,263,53],[100,280,53],[44,291,53],[-27,295,53],[-90,283,53],[-142,262,53],[-183,232,53]],
    [[133,249,63],[120,255,63],[93,267,63],[39,279,63],[-27,282,63],[-87,270,63],[-125,253,63],[-169,224,63]],
    [[115,247,68],[102,252,68],[78,260,68],[34,269,68],[-22,272,68],[-72,267,68],[-100,255,68],[-129,238,68]],
    [[86,238,73],[75,243,74],[55,251,74],[19,258,74],[-18,260,74],[-52,257,74],[-76,253,73],[-92,244,72]],
    [[61,226,81],[53,232,85],[37,240,88],[11,246,89],[-15,248,89],[-42,247,89],[-64,246,87],[-75,242,84]],
    [[53,215,84],[49,222,98],[36,229,108],[13,233,111],[-15,234,112],[-42,234,112],[-61,233,112],[-68,230,109]],
    [[52,196,82],[50,203,103],[38,211,116],[18,215,120],[-8,217,122],[-35,217,123],[-55,217,121],[-62,215,117]],
    [[61,147,82],[58,149,103],[49,151,116],[31,154,121],[10,156,123],[-13,158,123],[-30,160,122],[-42,160,120]],
    [[76,80,82],[72,82,105],[60,86,118],[47,88,123],[31,90,125],[16,92,125],[0,94,123],[-12,94,119]],
    [[80,46,83],[76,46,106],[65,47,120],[55,47,125],[43,48,126],[30,49,126],[18,51,123],[9,51,119]],
    [[75,26,83],[72,25,106],[64,25,120],[56,24,125],[47,24,127],[37,24,126],[28,25,122],[21,26,118]],
    [[63,10,85],[62,10,103],[58,10,117],[52,10,123],[45,10,125],[37,10,124],[33,10,121],[29,10,117]],
    [[46,-9,88],[46,-9,100],[45,-9,111],[43,-9,118],[41,-9,119],[39,-8,119],[37,-7,117],[36,-6,113]]
  ]
  const left = right.slice(1).reverse().map(row => row.map(([x,y,z]) => [x,y,-z] as P))
  const rows = [...left,...right]
  const steps = 4
  const U = (rows[0].length-1)*steps, V = (rows.length-1)*steps
  const at = (i:number,j:number) => i*(V+1)+j
  const cover=patch(g,guard,rows,steps)
  const geo=cover.geometry
  cover.name='One-piece graphite mudguard'

  // Molded return at each free edge. The tire side is visible looking up
  // under the beak and through the opening between the front discs.
  const perimeter:number[] = []
  for(let i=0;i<U;i++) perimeter.push(at(i,0))
  for(let j=0;j<V;j++) perimeter.push(at(U,j))
  for(let i=U;i>0;i--) perimeter.push(at(i,V))
  for(let j=V;j>0;j--) perimeter.push(at(0,j))
  const rim = perimeter.map(k=>{
    const p=new THREE.Vector3().fromBufferAttribute(geo.attributes.position,k)
    const n=new THREE.Vector3().fromBufferAttribute(geo.attributes.normal,k)
    return p.addScaledVector(n,-.95)
  })
  const curve = new THREE.CatmullRomCurve3(rim,true)
  const rolledEdge = new THREE.Mesh(new THREE.TubeGeometry(curve,rim.length,1.14,8,true),guard)
  rolledEdge.name='Rolled fender edge'
  g.add(rolledEdge)
  for(const sign of [-1,1]){
    // Each stay is carried by the fork foot, clear of the polished slider.
    const stay=box(g,M.black,[17.5,129,102*sign],[17,95,11],3)
    stay.rotation.z=Math.atan2(29,76)
    cyl(g,casting,[-12,60,103*sign],[33,92,103*sign],10,20,7.8)
    for(const [x,y,z] of [[3,167,123.5],[32,91,125.1]]) {
      const atDepth=(v:number):P=>[x,y,v*sign]
      cyl(g,M.black,atDepth(95),atDepth(z-1),8,20)
      cyl(g,M.black,atDepth(z-3),atDepth(z+.3),8.6,32)
      cyl(g,M.gunmetal,atDepth(z+.3),atDepth(z+1),6.9,32)
      cyl(g,M.black,atDepth(z+1),atDepth(z+1.55),5.7,32,5.3)
      cyl(g,M.rubber,atDepth(z+1.55),atDepth(z+1.75),2.7,6)
    }
  }
}

// Artwork generated at runtime to keep the part self-contained on GLB export.
function forkEmblem() {
  if(typeof document==='undefined') return null
  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=256
  const c=canvas.getContext('2d')!
  c.lineWidth=6
  c.fillStyle=c.strokeStyle='#eeeeeb'
  c.beginPath()
  c.roundRect(7,8,498,146,13)
  c.stroke()
  c.textAlign='center'
  c.font='900 119px Helvetica, Arial, sans-serif'
  c.fillText('ÖHLINS',256,130,470)
  c.lineWidth=4
  c.strokeRect(8,169,355,75)
  c.font='700 32px Helvetica, Arial, sans-serif'
  c.fillText('ELECTRONICALLY',184,201,334)
  c.fillText('CONTROLLED',184,234,334)
  c.font='italic 900 92px Helvetica, Arial, sans-serif'
  c.fillText('SV',438,240,130)
  const map=new THREE.CanvasTexture(canvas)
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  return new THREE.MeshStandardMaterial({name:'Öhlins • engraving',map,alphaTest:.45,metalness:.45,roughness:.43})
}

function forkCap(leg: THREE.Group, s: number, base: boolean) {
  const cap=group(leg,base?'Showa manual adjusters':'Öhlins electronic adjuster')
  cap.position.y=top
  const section=(mat:THREE.Material,a:number,b:number,r:number,end=r,n=40)=>
    cyl(cap,mat,[0,a,0],[0,b,0],r,n,end)
  section(M.steel,17,20,25.5,24.1)
  if(base){
    // The two slotted screws follow the earlier BPF layout. MY27 cap
    // dimensions are estimates as only the side of the cap is visible.
    section(M.black,20,22,23,22)
    section(M.gunmetal,22,26,21,20,6)
    section(M.black,26,26.6,16)
    for(const z of [-8,8]){
      cyl(cap,M.steel,[0,26.5,z],[0,27,z],6,24)
      cyl(cap,M.brass,[0,27,z],[0,28.5,z],4.6,24)
      box(cap,M.black,[0,28.55,z],[1.2,.2,8])
    }
    return
  }
  section(blue,20,21,18)
  section(blue,21,26,18,18,6)
  section(blue,26,27,18,16,6)
  section(M.black,27,28,14)
  section(M.rubber,28,32,12,9)
  section(M.rubber,32,42,8.4,7)
  for(let k=0;k<8;k++){
    const x=21*Math.cos(k*Math.PI/4), z=21*Math.sin(k*Math.PI/4)
    cyl(cap,M.gunmetal,[x,19.9,z],[x,20.12,z],1.6,10,1.3)
  }
  // Bow the electronic adjuster looms clear of the TFT.
  tube(cap,M.rubber,[[0,40,0],[1,45,-s*5],[4,46,-s*12],[7,44,-s*19]],5.4)
  tube(cap,M.black,[[7,44,-s*19],[14,36,-s*28],[26,24,-s*31],[39,16,-s*39],[40,-27,-s*48],[0,-76,-s*39]],3.6)
}

function tubes(g: THREE.Group, side: number, base: boolean, casting: THREE.Material, decal: THREE.Material|null) {
  const leg=group(g,base?'Showa BPF inverted fork':'Öhlins inverted fork')
  leg.rotation.z=rake
  leg.position.z=span*side
  // Lower socket casting tapered into the axle forging.
  // V4S-152. The Showa has a longer dark socket, chrome inner and a
  // higher dust seal than the gold NPX unit. Both use 43 mm stanchions.
  turned(leg,casting,base ? [
    [16.5,12],[22,17],[24,24],[25,27],[25,48],[25.8,51],[26,52],
    [26,99],[25,100],[21.6,100]
  ] : [
    [16.5,12],[23.2,17],[24,23],[24.5,26],[27,28],[27.5,29],[27.5,34],
    [27,35],[26,36],[25.8,39],[25.8,65],[26.1,67],[27.6,69],[27.7,70],
    [27.7,74],[26.7,75],[23.5,75],[21.6,74]
  ],48)
  if(decal) turned(leg,decal,[[25.94,43],[25.94,62]],18,(side===1?0:Math.PI)-.74,1.48).name='Fork engraving'
  if(base){
    // Recessed adjuster behind the slider, visible on the V4 left profile.
    const at=(d:number):P=>[-33-.74*d,33-.33*d,(120+.58*d)*side]
    cyl(g,casting,at(-23),at(6),14,32,13)
    cyl(g,adjuster,at(6),at(8),11.5,32,10.5)
    bolt(g,at(8),[-.74,-.33,.58*side],6.5,M.steel)
  }
  const shift=base?25:0
  turned(leg,base?M.chrome:slider,[[21.5,73+shift],[21.5,197+shift]],56).name='43 mm polished slider'
  turned(leg,M.rubber,[[21.4,183],[22.8,183],[23.2,184],[23.2,186.8],[26.7,187.4],[27.5,188.1],[27.4,191],[25.7,192]]).position.y=shift
  turned(leg,machined,[[22.5,182.7],[23,183],[23.1,183.5],[23.1,184.6],[23,185]]).position.y=shift
  turned(leg,base?showaOuter:M.gold,base ? [
    [24.9,215.8],[27.3,216.1],[27.5,216.5],[27.5,243],[27.2,244],[25.6,246],
    [25.6,248],[26,249],[26,380],[26.4,381],[26.4,421],[25.5,425],[25.5,top+17]
  ] : [
    [24.9,190.8],[27.3,191.1],[27.5,191.5],[27.5,207],[27.3,208],
    [26.3,211],[26,212],[26,225],[26.2,225.5],[26.2,259.5],[26,260],[26,380],
    [26.4,381],[26.4,421],[26.2,422],[25.5,425],[25.5,top+17]
  ],64).name=base?'Graphite anodised outer tube':'Gold anodised outer tube'
  forkCap(leg,side,base)
  // Lower yoke collar. The upper clamp and bars are in cockpit.ts.
  turned(leg,M.gunmetal,[[25.6,400],[32,400],[33.5,401.5],[33.5,433.5],[32,435],[25.3,435]])
  box(leg,M.gunmetal,[-29,417,0],[24,34,30],4)
  for(const y of [410,425]) bolt(leg,[-32,y,side*15],[0,0,side],5.6,machined)
}

function axle(g: THREE.Group, side:number, casting:THREE.Material) {
  const socket=(m:THREE.Material,profile:Profile,segments=48)=>{
    const mesh=turned(g,m,profile,segments)
    mesh.rotation.x=side*Math.PI/2
    return mesh
  }
  socket(M.steel,[[11.5,0],[13,0],[13,127],[11.5,127],[11.5,0]])
  socket(machined,[[13,74],[18,74],[19,75],[19,86],[13,86],[13,74]])
  socket(casting,[[13,83],[23,83],[25.3,85],[25.3,121],[24,124],[22,125],[16,125],[16,121],[13,121],[13,83]])
  socket(machined,[[13,123],[21,123],[21,126],[20.5,126.7],[14.3,126.7],[14.3,123],[13,123]])
  if(side===-1){
    socket(machined,[[13.9,125.9],[17.5,125.9],[18.7,126.75],[18.7,133.5],[17.5,134.25],[13.9,134.25],[13.9,125.9]],6)
    socket(M.steel,[[12.8,126],[14.7,126],[14.7,134.4],[14,135],[12.5,135],[11.5,134],[11.5,126],[12.8,126]])
  } else {
    socket(M.steel,[[12.8,123],[15.9,123],[15.9,128],[15.4,129],[12.25,129],[11.5,128],[11.5,123],[12.8,123]])
    for(const d of [-1,1]) box(g,M.gunmetal,[0,14.5*d,129*side],[4.2,3.1,.5],.2)
    box(g,M.rubber,[-13.6,-13.6,126.8],[10,.5,.45]).rotation.z=Math.PI/4
  }
  for(const z of [94,113]){
    cyl(g,casting,[-9,-28,z*side],[-24,-13,z*side],8.1,22,9)
    cyl(g,machined,[-9,-28,z*side],[-6,-31,z*side],6,32)
    bolt(g,[-6,-31,z*side],[1,-1,0],5.3,machined)
  }
}

// Beveled forged webs. The interfaces at (-97,83) and (-125,-13)
// coincide with the two radial mount bores in brakes.ts.
function radialMount(g:THREE.Group, side:number, casting:THREE.Material){
  function web(points:[number,number][],z:number,depth:number,bevel:number){
    const outline=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)))
    const geo=new THREE.ExtrudeGeometry(outline,{depth,bevelSegments:3,bevelSize:bevel,bevelThickness:bevel,curveSegments:5})
    geo.translate(0,0,(side*z)-depth/2)
    const mesh=new THREE.Mesh(geo,casting)
    mesh.name='Cast radial web'
    g.add(mesh)
  }
  web([[-14,13],[-35,57],[-54,60],[-65,64],[-88,86],[-97,76],[-67,27],[-49,8],[-29,3]],100,18,2.8)
  web([[-15,18],[-32,9],[-77,-1],[-116,-5],[-120,-9],[-120,-17],[-104,-20],[-53,-17],[-24,-12],[-16,-23]],101,17,2.4)
  cyl(g,casting,[-24,14,111*side],[-75,30,96*side],14.8,26,12.4)
  const a: P=[-.96,.28,0]
  for(const [x,y,rx,ry] of [[-97,83,-38,46],[-125,-13,-18,1]]){
    const pos=(d:number):P=>[x+a[0]*d,y+a[1]*d,101*side]
    const ridge:P[]= y>0 ? [[rx,ry,125*side],[-58,56,118*side],[-75,72,114*side],[-91,81,109*side]] :
      [[rx,ry,121*side],[-36,-3,117*side],[-88,-11,115*side],[-119,-13,110*side]]
    tube(g,casting,ridge,4.5,12)
    cyl(g,casting,pos(-20),pos(-4),9.6,28,10.5)
    for(const d of [-4,-2.3,-.6]) cyl(g,machined,pos(d),pos(d+1.4),11.8,32)
  }
}

function reflectorLens() {
  if(typeof document==='undefined') return new THREE.MeshStandardMaterial({color:0xe96e04,roughness:.2})
  // Prismatic amber retroreflector: six radial sectors and a molded array
  // of tiny three-sided prisms. V4S-153 supplies reflector detail only.
  const c=document.createElement('canvas')
  c.height=c.width=384
  const ctx=c.getContext('2d')!
  ctx.fillStyle='#d15e08'
  ctx.fillRect(0,0,384,384)
  const colors=['#ca4702','#ffbd28','#f98207','#9c3003','#fd7e04','#ffe267']
  for(let j=0;j<39;j++) for(let i=-1;i<34;i++){
    const x=(i+j%2*.5)*12,y=j*10.39
    for(let n=0;n<6;n++){
      const ang=n*Math.PI/3
      const intensity=(n+Math.floor(3*Math.atan2(y-192,x-192)/Math.PI)+6)%6
      ctx.fillStyle=colors[intensity]
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(x+6.9*Math.cos(ang),y+6.9*Math.sin(ang))
      ctx.lineTo(x+6.9*Math.cos(ang+Math.PI/3),y+6.9*Math.sin(ang+Math.PI/3))
      ctx.closePath()
      ctx.fill()
    }
  }
  ctx.translate(192,192)
  ctx.lineWidth=4
  ctx.strokeStyle='#ffb936'
  for(let i=0;i<6;i++){
    ctx.rotate(Math.PI/3)
    ctx.beginPath()
    ctx.moveTo(0,0)
    ctx.lineTo(0,191)
    ctx.stroke()
  }
  const map=new THREE.CanvasTexture(c)
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  return new THREE.MeshPhysicalMaterial({name:'Amber prismatic reflector',map,roughness:.3,clearcoat:.95,clearcoatRoughness:.18,emissive:0xe35405,emissiveMap:map,emissiveIntensity:.17})
}

function reflector(g:THREE.Group,side:number,lens:THREE.Material,amber:THREE.Material){
  const x=-113,y=113
  const p=(z:number):P=>[x,y,z*side]
  cyl(g,M.black,[-97,83,114*side],p(125),5,20)
  cyl(g,M.gunmetal,p(117),p(128),8,20)
  cyl(g,M.black,p(126),p(132),24.35,48,27.1)
  cyl(g,amber,p(132),p(135),26.8,48,26.15)
  const face=new THREE.Mesh(new THREE.CircleGeometry(25.55,64),lens)
  face.rotation.y=side<0?Math.PI:0
  face.position.set(...p(135.1))
  face.name='US fork reflector'
  g.add(face)
}

function lines(g:THREE.Group,s:number){
  // Hose fitting starts at the ferrule modeled with the brake casting.
  tube(g,M.rubber,[[-127,117,s*86],[-130,140,s*86],[-137,188,s*87],[-147,246,s*88],[-169,290,s*84],[-205,339,s*72],[-213,371,s*62],[-233,451,s*55]],3.65,10)
  cyl(g,M.steel,[-128,124,s*86],[-130.5,143,s*86],4.7,20)
  for(const y of [125,132,140]) cyl(g,M.gunmetal,[-128-(y-124)*.13,y,s*86],[-128.15-(y-124)*.13,y+1.3,s*86],4.85,18)
  cyl(g,M.gunmetal,[-141,208,s*87],[-142,214,s*87],5.5,16)
  box(g,M.black,[-132,211,s*86],[19,6,9],1.5)
  if(s===-1){
    // Offset bracket behind the left axle pinch bolts for the wheel sensor.
    cyl(g,M.black,[5,-20,-98],[11,-61,-98],6,16,5)
    cyl(g,M.black,[11,-61,-100],[11,-61,-91],7,22)
    tube(g,M.rubber,[[25,-62,-94],[11,-67,-94],[-11,-64,-92],[-45,-39,-88],[-74,6,-87],[-93,53,-86],[-113,94,-86],[-129,120,-85],[-136,142,-86],[-143,188,-87],[-153,246,-88],[-175,290,-84],[-211,339,-72],[-219,371,-62],[-239,451,-55]],2.45,8)
  }
}

export function forks(base=false):THREE.Group {
  const assembly=new THREE.Group()
  assembly.name='Front suspension and mudguard'
  assembly.position.set(1477,300,0)
  const decal=base?null:forkEmblem()
  const casting=base?showaFoot:ohlinsFoot
  const lens=reflectorLens()
  const amber=new THREE.MeshStandardMaterial({name:'Amber lens rim',color:0xfa8008,roughness:.235})
  mudguard(group(assembly,'Front fender'),casting)
  for(const s of [-1,1]){
    const leg=group(assembly,s>0?'Right leg':'Left leg')
    tubes(leg,s,base,casting,decal)
    axle(leg,s,casting)
    radialMount(leg,s,casting)
    reflector(leg,s,lens,amber)
    lines(leg,s)
  }
  const clamp=group(assembly,'Lower steering yoke')
  clamp.rotation.z=rake
  clamp.position.set(-417*sin,417*cos,0)
  box(clamp,M.gunmetal,[-20,0,0],[54,31,191],7)
  cyl(clamp,M.gunmetal,[-35,-18,0],[-35,18,0],37,48)
  cyl(clamp,M.steel,[-35,-19,0],[-35,183,0],18.5,40)
  cyl(clamp,M.black,[-35,-22,0],[-35,-19,0],22,40)
  bolt(clamp,[-35,-22,0],[0,-1,0],13,M.steel)
  return assembly
}
