import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { M, bolt, box, cyl, tube, type P } from './kit'

type XY = [number, number]
type Face = 1 | -1
type Material = THREE.Material
type Relief = (x: number, y: number) => number
const metal = (name:string, color:number, metalness:number, roughness:number) =>
  new THREE.MeshStandardMaterial({name,color,metalness,roughness,side:THREE.DoubleSide})
const silver = metal('Rearsets • satin alloy',0xd0d2d5,.77,.32)
const cast = metal('Frame • graphite casting',0x222329,.53,.46)
const lid = metal('Rear head • graphite molding',0x343439,.25,.43)
const black = metal('Recesses • black oxide',0x0d0d10,.32,.52)

function group(parent: THREE.Group, name:string) {
  const g = new THREE.Group()
  g.name = name
  parent.add(g)
  return g
}

// Short quadratic fillets in plan view, followed by an independent die edge radius.
function outline(points: XY[], radius:number) {
  const path = new THREE.Shape()
  const ring = points.map(([x,y]) => new THREE.Vector2(x,y))
  ring.forEach((p,i) => {
    const a = ring[(i+ring.length-1)%ring.length], b = ring[(i+1)%ring.length]
    const offset = Math.min(radius,.45*p.distanceTo(a),.45*p.distanceTo(b))
    const before = p.clone().lerp(a,offset/p.distanceTo(a))
    const after = p.clone().lerp(b,offset/p.distanceTo(b))
    if (i) path.lineTo(before.x,before.y)
    else path.moveTo(before.x,before.y)
    path.quadraticCurveTo(p.x,p.y,after.x,after.y)
  })
  path.closePath()
  return path
}

function aperture(x:number,y:number,r:number) {
  const hole = new THREE.Path()
  hole.absarc(x,y,r,0,Math.PI*2,false)
  return hole
}

// Depth is always positive outboard. Each side has its own winding and normals
// without a negative transform, so parts survive export and geometry batching.
function plate(g:THREE.Group, side:Face, name:string, material:Material, rim:XY[],
    z0:number,z1:number, edge:number, rounding:number, holes:THREE.Path[] = [], relief?:Relief) {
  const shape = outline(rim,rounding)
  shape.holes = holes
  const geo = new THREE.ExtrudeGeometry(shape,{
    depth:z1-z0-2*edge,bevelEnabled:true,bevelThickness:edge,bevelSegments:3,
    bevelSize:edge,curveSegments:4,steps:1
  })
  geo.translate(0,0,(side===1 ? z0 : -z1)+edge)
  const pt = geo.getAttribute('position')
  if (relief) for (let i=0;i<pt.count;i++) {
    pt.setZ(i,pt.getZ(i)+side*relief(pt.getX(i),pt.getY(i)))
  }
  geo.deleteAttribute('normal')
  geo.deleteAttribute('uv')
  const skin = mergeVertices(geo,.0002)
  skin.computeVertexNormals()
  const mesh = new THREE.Mesh(skin,material)
  mesh.name = name
  g.add(mesh)
  return mesh
}

function socket(g:THREE.Group,s:Face,x:number,y:number,z:number,r:number,mat:Material=M.steel) {
  cyl(g,black,[x,y,s*(z-1.5)],[x,y,s*(z+.1)],r*1.34,20)
  cyl(g,mat,[x,y,s*z],[x,y,s*(z+.8)],r*1.16,20,r*1.08)
  bolt(g,[x,y,s*(z+.7)],[0,0,s],r,mat)
}

// Turned collars have a real opening and a small machined lip on the face.
function collar(g:THREE.Group,s:Face,x:number,y:number,from:number,to:number,
    inner:number,outer:number,material:Material) {
  const lip = Math.min((outer-inner)*.26,(to-from)*.3,1.6)
  const profile:XY[] = [[inner,from],[outer-lip,from],[outer,from+lip],[outer,to-lip],
    [outer-.28*lip,to-.28*lip],[outer-lip,to],[inner+lip,to],[inner,to-lip],[inner,from]]
  const geom = new THREE.LatheGeometry(profile.map(([r,z])=>new THREE.Vector2(r,z)),36)
  const mesh = new THREE.Mesh(geom,material)
  mesh.position.set(x,y,0)
  mesh.rotation.x = s*Math.PI/2
  mesh.name = 'Turned collar'
  g.add(mesh)
}

function desmoLettering() {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width=512
  canvas.height=104
  const c=canvas.getContext('2d')!
  c.fillStyle='#e5e5e5'
  c.textAlign='right'
  c.font='900 italic 56px Arial, sans-serif'
  c.scale(1.8,1)
  c.fillText('DESMOSEDICI',281,49,276)
  c.font='900 italic 44px Arial, sans-serif'
  c.fillText('S T R A D A L E',281,94,183)
  const tex=new THREE.CanvasTexture(canvas)
  tex.colorSpace=THREE.SRGBColorSpace
  tex.anisotropy=4
  return new THREE.MeshStandardMaterial({name:'Desmosedici Stradale engraving',
    map:tex,alphaTest:.36,metalness:.34,roughness:.54,color:0x111113})
}

// V4S-056 upper mount, V4S-009 and V4S-017 right head and rail junction.
function chassis(parent:THREE.Group,s:Face,mark:Material|null) {
  const g=group(parent,s===1?'Frame R • casting and rear bank':'Frame L • casting and rear bank')
  const taper = (x:number) => Math.min(7,(x-480)*.052) - Math.max(0,390-x)*.14
  plate(g,s,'Seat rail and rear casting',cast,[
    [203,799],[320,750],[430,704],[508,693],[591,723],[683,718],[746,689],
    [776,650],[735,600],[703,546],[624,526],[574,558],[531,614],[456,651],
    [353,694],[275,741]],71,119,4,16,[],taper)
  for (const [x,y] of [[320,733],[395,695]]) {
    const d=taper(x)+112
    const axis:P=[-.30,-.81,s*.51]
    cyl(g,cast,[x+3,y+9,s*d],[x-7,y-18,s*(d+15)],10.4,16,8.7)
    bolt(g,[x-7,y-18,s*(d+15)],axis,6,M.black)
  }
  plate(g,s,'Front frame beam',cast,[
    [740,645],[748,682],[840,741],[973,795],[1066,821],[1163,839],[1194,826],[1233,742],
    [1144,722],[941,679],[834,661],[773,633]],55,142,4,12,[],
    x=>Math.max(-52,Math.min(0,-.19*(x-859))))
  plate(g,s,'Casing tie',silver,[
    [667,544],[724,644],[762,664],[785,637],[777,594],[761,580],[742,593],[702,538],
    [677,533]],104,144,4,12)
  socket(g,s,711,588,144,6.8)
  socket(g,s,746,612,144,6.4)
  plate(g,s,'Inner side panel',M.plastic,[
    [757,610],[818,644],[877,658],[867,610],[836,549],[809,557],[803,596],[772,594]],
    117,151,2,6)
  socket(g,s,815,628,151,4.3,M.black)

  const rake = (x:number)=>(x-650)*.085
  plate(g,s,'Raised shoulder rib',cast,[
    [526,686],[592,718],[649,719],[695,704],[763,668],[757,632],
    [653,670],[604,684],[583,673],[524,678]],102,150,2.5,9,[],rake)
  plate(g,s,'Shoulder rib fillet',M.plastic,[
    [539,686],[604,716],[646,716],[655,701],[660,690],[594,704],[572,685]],
    149,153.5,1.3,6,[],rake)
  plate(g,s,'Molded shoulder cover',lid,[
    [639,713],[657,717],[690,706],[744,679],[735,648],[665,677]],
    148,153,1.5,6,[],rake)
  plate(g,s,'Shoulder cover relief',lid,[
    [670,684],[710,685],[729,677],[724,664]],152,155.4,1.4,5,[],rake)
  plate(g,s,'Upper tank rail',M.plastic,[
    [749,680],[837,736],[846,693],[759,633],[737,646]],100,150,2,4)
  collar(g,s,755,652,139,168.5,13.6,22.2,cast)
  cyl(g,black,[755,652,s*128],[755,652,s*165],14.6,30)
  cyl(g,silver,[755,652,s*163],[755,652,s*166],12.8,32)
  cyl(g,silver,[755,652,s*165.8],[755,652,s*171],9.5,6,9)
  cyl(g,M.steel,[755,652,s*171],[755,652,s*171.5],5.7,24)

  plate(g,s,'Rear bank • lower shell',lid,[
    [581,612],[652,636],[722,637],[685,564],[666,548],[629,541],[611,548]],
    103,149.5,3,9)
  plate(g,s,'Rear bank • cover return',M.black,[
    [575,628],[610,664],[651,662],[725,636],[719,618],[656,589],[634,587],[602,558]],
    116,151,2,6)
  plate(g,s,'Rear bank • upper shell',lid,[
    [579,625],[614,663],[648,661],[722,638],[717,619],[656,591],[635,591],[604,561]],
    128,157,3.6,7)
  plate(g,s,'Rear bank • side facet',lid,[
    [585,616],[646,596],[635,594],[606,565]],
    155,159,1.5,4)
  if (mark) {
    const badge = new THREE.Mesh(new THREE.PlaneGeometry(57,10),mark)
    badge.name='Rear bank inscription'
    badge.position.set(644,635,s*157.15)
    badge.rotation.order='ZYX'
    badge.rotation.z=-.112
    badge.rotation.y=s===1 ? 0 : Math.PI
    g.add(badge)
  }
  if (s===-1) {
    socket(g,s,611,610,157,4.4,M.black)
    socket(g,s,646,564,149.5,4,M.black)
    plate(g,s,'Outer shock mount',M.steel,[
      [503,610],[522,619],[539,608],[545,579],[537,559],[534,498],
      [521,498],[521,548],[514,570],[503,580]],77,111,3.3,11)
    cyl(g,M.gunmetal,[521,591,-98],[521,591,-115],12,28)
    socket(g,s,521,591,115,6.6)
  }
}

// The inner casting is visible behind the swingarm and through the heel plates.
function pivotWeb(g:THREE.Group) {
  for (const s of [-1,1] as const) {
    plate(g,s,'Inner pivot gusset',cast,[
      [468,470],[509,510],[530,571],[575,551],[645,577],[809,590],[826,514],
      [709,440],[623,416],[591,372],[526,357],[486,397],[521,450]],
      20,86,3,14)
    plate(g,s,'Lower pivot lug',M.gunmetal,[
      [524,343],[536,353],[575,368],[594,403],[632,388],[648,278],
      [611,249],[557,301],[513,323]],63,102,3,9)
    cyl(g,M.gunmetal,[533,331,s*86],[533,331,s*109],13,20)
    socket(g,s,533,331,109,7,M.aluminum)
  }
}

// A cross-cut texture modeled in relief for the close-up of the peg end.
function knurl(g:THREE.Group,s:Face,x:number,y:number,z0:number,z1:number) {
  const positions:number[]=[]
  const around=28, rows=22
  const point = (i:number,j:number,r:number) => {
    const a=2*Math.PI*i/around
    return [x+r*Math.cos(a),y+r*Math.sin(a),s*(z0+(z1-z0)*j/rows)]
  }
  for (let j=0;j<rows;j++) for (let i=0;i<around;i++) {
    const v = [point(i+j/2,j,9.6),point(i+1+j/2,j,9.6),
      point(i+1+(j+1)/2,j+1,9.6),point(i+(j+1)/2,j+1,9.6)]
    const peak=point(i+.75+j/2,j+.5,10.36)
    for(let k=0;k<4;k++) positions.push(...v[k],...v[(k+s+4)%4],...peak)
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geo.computeVertexNormals()
  const mesh=new THREE.Mesh(geo,silver)
  mesh.name='Machined footpeg knurl'
  g.add(mesh)
}

function footpeg(g:THREE.Group,s:Face) {
  const peg = group(g,'Folding footpeg')
  for (const dx of [-13,13]) {
    box(peg,silver,[430+dx,379,s*192],[7,26,29],2.1)
  }
  cyl(peg,M.steel,[410,380,s*200],[450,380,s*200],4.1,14)
  bolt(peg,[446.5,380,s*200],[1,0,0],6.1)
  box(peg,silver,[430,380,s*205],[18,22,25],3)
  cyl(peg,silver,[430,380,s*211],[430,380,s*222],11,30,9.5)
  knurl(peg,s,430,380,221,271)
  cyl(peg,silver,[430,380,s*270.7],[430,380,s*275],10.2,30,9.6)
  cyl(peg,M.black,[430,380,s*275],[430,380,s*275.6],6.8,24)
  cyl(peg,M.steel,[430,380,s*275.5],[430,380,s*276],5.9,24)
  const hook:P[]=[[430,379,268*s],[430,374,275*s],[430,366,282*s]]
  tube(peg,silver,hook,4.4,10)
}

function brakePedal(g:THREE.Group) {
  const pedal=group(g,'Brake pedal and stop')
  plate(pedal,1,'Brake lever',silver,[
    [463,337],[467,347],[485,351],[513,341],[546,338],[555,327],[549,322],
    [530,327],[498,329],[486,328],[470,330]],185,194,1.5,5)
  socket(pedal,1,472,337,194,5)
  cyl(pedal,silver,[518,360,159],[518,360,186],6.8,18)
  cyl(pedal,M.steel,[518,336,182],[518,359,182],3.7,12)
  cyl(pedal,M.steel,[518,348,182],[518,352,182],6,6)
  box(pedal,silver,[548,325,209],[19,7,47],2.5)
  for (let j=0;j<6;j++) {
    cyl(pedal,M.aluminum,[540,328,196+j*6.2],[556,328,196+j*6.2],2.3,4)
  }
  // Two-point clevis on the inboard edge of the heat guard.
  plate(pedal,1,'Clevis web',silver,[
    [444,393],[449,426],[449,467],[457,476],[466,473],[468,455],
    [496,420],[485,412],[470,428],[465,406]],169,184,1.5,4)
  for (const y of [426,467]) {
    cyl(pedal,silver,[458,y,166],[458,y,189],9.5,22)
    socket(pedal,1,458,y,189,4.5)
  }
  cyl(pedal,M.steel,[458,426,185],[458,466,185],3,14)
  cyl(pedal,silver,[458,443,185],[458,449,185],5.2,6)
}

function shiftPedal(g:THREE.Group) {
  const lever=group(g,'Shift lever and actuation rod')
  plate(lever,-1,'Gear change lever',silver,[
    [458,318],[459,329],[477,332],[477,349],[493,349],[496,328],[553,286],
    [549,274],[536,281],[483,317],[463,312]],186,196,2.2,6)
  cyl(lever,silver,[465,321,-181],[465,321,-197],7.7,18)
  socket(lever,-1,465,321,197,4.3)
  cyl(lever,M.steel,[547,282,-185],[547,282,-238],7,20)
  cyl(lever,M.rubber,[547,282,-195],[547,282,-235],9.4,24)
  for(let j=0;j<8;j++){
    cyl(lever,M.rubber,[547,282,-197-j*4.6],[547,282,-199-j*4.6],10.5,20)
  }
  cyl(lever,silver,[547,282,-235],[547,282,-239],9,20,8)
  // Hidden end of the link is inferred. Route it below the pivot bore.
  const a = new THREE.Vector3(465,321,-172), b = new THREE.Vector3(673,348,-155)
  const p = (t:number):P=>a.clone().lerp(b,t).toArray()
  cyl(lever,M.steel,p(0),p(1),3.9,12)
  cyl(lever,M.aluminum,p(.097),p(.144),6.1,6)
  cyl(lever,M.aluminum,p(.89),p(.93),5.7,6)
  cyl(lever,M.black,p(.29),p(.51),7.4,16)
  cyl(lever,M.gunmetal,p(.28),p(.31),8,16)
  cyl(lever,M.gunmetal,p(.50),p(.53),8,16)
  cyl(lever,M.steel,[465,321,-166],[465,321,-190],6.1,16)
  cyl(lever,M.steel,[673,348,-123],[673,348,-160],7.5,16)
  socket(lever,-1,673,348,160,5.1)
}

// V4S-009, V4S-012, V4S-038 and V4S-065. Both sides use the stock
// triangulated castings. Neither the wheel nor exhaust swap alters these.
function rearset(parent:THREE.Group,s:Face) {
  const g=group(parent,s===1?'R • rear brake side':'L • gear change side')
  const out:Relief=(x,y)=>.13*(595-x)+.036*(410-y)
  plate(g,s,'Split pivot carrier',silver,[
    [543,428],[557,445],[579,440],[592,444],[611,441],[633,409],
    [629,363],[611,347],[585,346],[580,368],[570,382],[574,420]],
    133,160,2,8,[aperture(595,420,16.4)],out)
  collar(g,s,595,420,146,166,12.7,22.9,silver)
  collar(g,s,595,420,143,166.4,11.3,14.7,M.steel)
  cyl(g,black,[595,420,s*142],[595,420,s*146.6],11.5,28)
  tube(g,black,[[591,407,s*166.7],[589,398,s*166.4],[588,390,s*161]],.8,6)
  socket(g,s,606,383,160,5.5,M.black)
  plate(g,s,'Webbed rearset',silver,[
    [409,385],[423,395],[447,408],[526,432],[556,444],[570,439],
    [575,428],[568,423],[540,425],[519,416],[475,395],
    [479,387],[520,374],[572,374],[598,377],[605,367],[600,357],
    [584,357],[544,353],[508,351],[490,339],[475,338],[447,356],[422,364]],
    148,164,2,6,s===1 ? [
      outline([[467,374],[505,361],[488,355],[461,366]],4)
    ] : [],out)
  // The gently raised outer rib casts a narrow highlight as the camera orbits.
  plate(g,s,'Raised casting rib',silver,[
    [443,391],[452,402],[543,431],[548,429],[526,422],[467,397],
    [463,386],[530,367],[578,366],[542,361],[511,362],[452,378]],
    161,166,1.4,4,[],out)
  for (const [x,y] of [[561,436],[595,366]]) {
    const z=166+out(x,y)
    cyl(g,silver,[x,y,s*142],[x,y,s*z],11.8,22,10.6)
    socket(g,s,x,y,z,6.3)
  }
  const heel:XY[]=s===1 ?
    [[357,478],[390,475],[431,453],[437,447],[427,426],[435,414],[432,407],
     [420,407],[380,426]] :
    [[347,484],[392,475],[445,442],[448,431],[427,432],[405,402],[393,405],[390,427],[372,442]]
  const hole:XY[]=s===1 ?
    [[370,469],[387,466],[406,450],[381,450]] :
    [[362,471],[383,466],[404,450],[372,450]]
  const brakeSide=s===1
  const support:XY[]=brakeSide ?
    [[431,394],[435,414],[437,438],[435,454],[425,454],[421,425],[415,406],[418,391]] :
    [[396,399],[413,383],[443,400],[447,414],[447,441],[436,441],[437,410],[410,405],[405,417],[394,417]]
  plate(g,s,'Heel guard tabs',silver,support,171,179,1.3,4)
  const guard:Relief=(x,y)=>(x-415)*.086+(440-y)*.082
  plate(g,s,'Satin heel guard',silver,heel,193,198,1.3,5,[outline(hole,5)],guard)
  for (const [x,y] of (brakeSide ? [[430,448],[428,414]] : [[440,435],[400,411]])) {
    const d=198+guard(x,y)
    cyl(g,silver,[x,y,s*174],[x,y,s*(d-1)],6.4,16)
    socket(g,s,x,y,d,4.7)
  }
  cyl(g,silver,[485,346,s*167],[485,346,s*198],12.8,24)
  cyl(g,M.aluminum,[485,346,s*198],[485,346,s*203],12,6,11.4)
  footpeg(g,s)
  if(brakeSide) brakePedal(g)
  else shiftPedal(g)
}

export function frame():THREE.Group {
  const g=new THREE.Group()
  g.name='Front Frame • rear subframe • foot controls'
  const mark = desmoLettering()
  for(const side of [-1,1] as const){
    chassis(g,side,mark)
    rearset(g,side)
  }
  const head=group(g,'Steering head and bearing cups')
  const axis=(y:number):P=>[1477-.445*(y-300)-37.5,y,0]
  cyl(head,cast,axis(694),axis(829),45,40,39)
  cyl(head,cast,axis(688),axis(710),47,40,46)
  cyl(head,M.gunmetal,axis(684),axis(688),37,40)
  cyl(head,cast,axis(815),axis(836),43,40)
  cyl(head,M.gunmetal,axis(836),axis(843),36,40)
  cyl(g,cast,[628,638,-112],[628,638,112],43,24)
  pivotWeb(group(g,'Pivot bridge'))
  return g
}
