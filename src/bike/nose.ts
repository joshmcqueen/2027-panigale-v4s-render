// Half-sections measured from V4S-003 / 002. Y up, +X forward, +Z rider's
// right. Skin, lenses and decals sample the *same* curves at their joins.
import * as THREE from 'three'
import { M, bolt, cyl, tube } from './kit'
import { shoulder } from './side'
import { badge, panigale } from './graphics'
import type { Paint } from './paint'

type P = [number, number, number]
type Rail = (u: number) => P
type Surface = (u: number, v: number) => P

const add = ([x,y,z]: P, dx: number, dy: number, dz: number): P => [x+dx, y+dy, z+dz]
const mix = (a:P,b:P,t:number):P => [
  a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t, a[2] + (b[2]-a[2])*t,
]
const mirror = ([x,y,z]:P, side:number):P=>[x,y,z*side]
const samples = (n:number,f:Rail):P[]=>Array.from({length:n+1},(_,i)=>f(i/n))

// Uniform cubic B-spline, extrapolate ghost controls at a free edge so it
// interpolates both boundary curves. Mirroring through Z=0 makes a smooth crown.
function cubic(p:P[], t:number, symmetric=false):P {
  const n=p.length-1
  const i=Math.min(Math.floor(t),n-1)
  const u=t-i, v=1-u
  const b=p[i], c=p[i+1]
  const a=i===0?(symmetric?mirror(c,-1):mix(b,c,-1)):p[i-1]
  const d=i+2>n?mix(c,b,-1):p[i+2]
  const w=v**3/6, x=(4-6*u*u+3*u**3)/6, y=(4-6*v*v+3*v**3)/6, z=u**3/6
  return [a[0]*w+b[0]*x+c[0]*y+d[0]*z,a[1]*w+b[1]*x+c[1]*y+d[1]*z,a[2]*w+b[2]*x+c[2]*y+d[2]*z]
}
const rail = (p:P[],mirrorAtStart=true):Rail => u=>cubic(p,u,mirrorAtStart)
const loft = (rails:Rail[]):Surface=>(u,v)=>cubic(rails.map(f=>f(u)),v*(rails.length-1))

// Vertex order is selected per patch, including mirrored parts. This keeps
// the exported glTF normals facing out even if a viewer culls back faces.
function skin(g:THREE.Group, name:string, mat:THREE.Material, nu:number,nv:number,
  fn:Surface,reverse=false) {
  const xyz:number[]=[], uv:number[]=[], index:number[]=[], grid:number[]=[]
  for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){
    const k=j*(nu+1)+i, p=fn(i/nu,j/nv)
    const b=grid[k-nu-1]
    // The eye moulding, air duct and side seams taper to a single point.
    // Share the pole instead of exporting zero-area faces there.
    if(j && p.every((x,l)=>Math.abs(x-xyz[3*b+l])<1e-5))grid.push(b)
    else {
      grid.push(xyz.length/3)
      xyz.push(...p)
      uv.push(i/nu,j/nv)
    }
    if(j && i) {
      const a=grid[k-nu-2], c=grid[k-1], d=grid[k]
      if(a!==c)index.push(a,reverse?b:c,reverse?c:b)
      if(b!==d)index.push(b,reverse?d:c,reverse?c:d)
    }
  }
  const geom=new THREE.BufferGeometry()
  geom.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3))
  geom.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geom.setIndex(index)
  geom.computeVertexNormals()
  const obj=new THREE.Mesh(geom,mat)
  obj.name=name
  g.add(obj)
  return obj
}

const symmetric=(s:Surface,n:number):Surface=>(u,v)=>mirror(s(Math.abs(2*u-1)*n,v), u<.5?-1:1)
const span=(s:Surface,side:number,a:number,b:number):Surface=>(u,v)=>mirror(s(a+(b-a)*u,v),side)

// Top of the headlight aperture. Indices 3 through 11 sit over the lens.
const brow=rail([
  [1590,727,0],[1590,727,11],[1589,729,20],[1584,730,24],
  [1579,741,28],[1569,748,41],[1554,757,63],[1532,772,98],
  [1504,789,138],[1485,799,161],[1472,800,176],[1463,795,184],
  [1452,792,194],[1424,797,205],[1392,809,210]
])
const waist=rail([
  [1514,869,0],[1512,869,14],[1508,870,27],[1501,872,39],
  [1488,876,54],[1471,880,68],[1451,885,80],[1426,894,92],
  [1404,902,101],[1394,902,110],[1381,902,124],[1368,900,140],
  [1358,896,160],[1352,890,178],[1348,882,191]
])
const cowl=loft([
  brow,
  rail([
    [1591,730,0],[1591,730,12],[1590,732,21],[1585,737,27],
    [1580,747,31],[1569,756,45],[1554,765,67],[1533,780,99],
    [1504,797,138],[1486,807,163],[1472,808,177],[1462,803,184],
    [1450,801,194],[1421,805,206],[1393,816,211],
  ]),
  rail([
    [1575,773,0],[1574,772,14],[1571,774,24],[1567,779,36],
    [1559,786,49],[1548,793,63],[1533,804,79],[1516,818,103],
    [1493,834,136],[1471,845,159],[1455,845,173],[1443,841,180],
    [1430,839,190],[1409,840,202],[1388,842,209],
  ]),
  rail([
    [1545,825,0],[1544,825,14],[1541,826,27],[1536,827,40],
    [1527,831,54],[1513,837,69],[1495,846,83],[1475,858,99],
    [1451,872,119],[1426,877,139],[1411,873,151],[1403,868,160],
    [1396,864,175],[1383,864,192],[1370,860,203],
  ]),
  waist
])

// The glass has a fully rounded crown and a narrow bead, with the stock
// silhouette rather than the taller launch bike touring/race windscreen.
function canopySection(x:number,y:number,xEdge:number,yEdge:number,zEdge:number):Rail {
  return rail(samples(8,u=>{
    const a=u*1.29
    const f=(1-Math.cos(a))/(1-Math.cos(1.29))
    return [x+(xEdge-x)*f, y+(yEdge-y)*f, zEdge*Math.sin(a)/Math.sin(1.29)]
  }))
}
const glassSkin=loft([
  waist,canopySection(1495,903,1370,926,108),canopySection(1456,970,1320,966,115),
  canopySection(1402,1048,1267,1015,118),canopySection(1344,1127,1218,1054,118),
  canopySection(1310,1163,1204,1067,117),
])
const trimSection=(p:P[]):Rail=>u=>cubic(p,u-8)
const flange=loft([
  waist,
  trimSection([[1370,926,108],[1361,926,117],[1352,923,129],[1345,917,145],[1340,911,162],[1336,903,176],[1331,893,186]]),
  trimSection([[1320,966,115],[1316,963,122],[1311,957,134],[1308,951,149],[1306,943,159],[1303,933,168],[1301,925,174]]),
  trimSection([[1267,1015,118],[1264,1012,124],[1262,1007,133],[1260,1000,143],[1259,990,152],[1257,980,160],[1255,968,164]]),
  trimSection([[1218,1054,118],[1218,1053,124],[1219,1048,132],[1220,1043,141],[1223,1037,149],[1226,1027,155],[1229,1013,157]]),
  trimSection([[1204,1067,117],[1203,1066,123],[1201,1063,133],[1199,1058,142],[1198,1051,149],[1199,1045,152],[1204,1035,153]]),
])

// Skin below the eye. Its upper lip wraps around the lenses. The lower
// perimeter defines both the air inlet and the sockets for the wing profiles.
const eyeSill=rail([
  brow(3),[1581,725,26],[1556,706,49],[1541,706,66],[1522,713,97],
  [1499,724,130],[1486,730,146],[1466,770,177],brow(11)
],false)
const eyeLower:Rail=u=>u>=3&&u<=11?eyeSill(u-3):brow(u)
const sill:Rail=u=>u<=14?eyeLower(u):cubic([brow(14),[1353,805,220],[1269,795,214],[1210,790,188]],u-14)
const chine=rail([
  [1592,694,0],[1591,694,13],[1589,693,23],[1585,691,31],
  [1578,687,39],[1566,678,50],[1547,662,68],[1524,651,87],
  [1518,649,110],[1509,645,123],[1492,642,143],[1465,639,166],
  [1436,634,184],[1405,627,202],[1383,623,216],[1350,639,209],[1275,651,207],[1210,661,209],
])
const cheek=loft([
  sill,
  rail([
    [1580,720,0],[1581,720,15],[1582,721,23],[1581,723,26],
    [1574,716,32],[1554,701,47],[1538,701,65],[1517,709,96],
    [1495,720,130],[1481,725,146],[1462,760,177],[1459,789,184],
    [1451,786,194],[1423,792,205],[1393,803,212],[1354,800,225],[1270,788,224],[1210,776,215],
  ]),
  rail([
    [1595,713,0],[1594,713,14],[1591,712,25],[1588,711,31],
    [1581,707,39],[1560,693,54],[1536,687,76],[1511,684,102],
    [1483,687,134],[1461,690,162],[1447,718,183],[1446,757,192],
    [1441,774,200],[1421,775,209],[1392,778,217],[1340,772,228],[1267,758,232],[1210,735,227],
  ]),
  rail([
    [1598,706,0],[1597,706,14],[1594,705,24],[1591,704,33],
    [1583,699,40],[1567,685,55],[1546,672,74],[1522,662,98],
    [1504,661,127],[1481,668,161],[1458,676,180],[1436,701,197],
    [1417,718,209],[1403,730,216],[1380,738,221],[1322,740,228],[1263,735,229],[1210,708,216],
  ]),
  rail([
    [1596,697,0],[1595,697,14],[1593,696,24],[1590,695,32],
    [1580,691,40],[1569,680,51],[1549,666,69],[1528,655,90],
    [1517,653,116],[1508,648,132],[1491,650,155],[1466,657,175],
    [1437,667,193],[1407,674,209],[1378,681,221],[1321,683,228],[1264,683,221],[1210,685,207],
  ]),
  chine
])

// The last section of the cheek and the folded return above it are a
// continuation of the side fairing. Use the same cross-section and vertex
// cadence, then smoothly introduce its tangent over the last 90 mm.
const sideRows=shoulder.map(row=>new THREE.CatmullRomCurve3(row.map(p=>new THREE.Vector3(...p))))
const sideSection=(t:number)=>new THREE.CatmullRomCurve3(sideRows.map(r=>r.getPoint(t)))
const shoulderEdge=sideSection(1),shoulderPrevious=sideSection(1-1/42)
function shoulderJoin(face:Surface,sideParam:(v:number)=>number):Surface {
  return (u,v)=>{
    const p=face(u,v)
    if(u<=15.6)return p
    const a=shoulderEdge.getPoint(sideParam(v))
    const b=shoulderPrevious.getPoint(sideParam(v))
    const projected=a.lerp(b,(p[0]-a.x)/(b.x-a.x)).toArray() as P
    const t=(u-15.6)/1.4
    return mix(p,projected,t*t*(3-2*t))
  }
}
const joinedCheek=shoulderJoin(cheek,v=>.8*(1-v))
const upperLip=shoulderJoin((u,v)=>add(sill(u),0,0,-13*v),v=>.8+.2*v)

// Copy the area-weighted normal of the adjacent three triangles, otherwise
// the different triangulation on this panel breaks the specular highlight.
function shoulderNormals(){
  const end=shoulderEdge.getPoints(35),prev=shoulderPrevious.getPoints(35)
  return end.map((p,i)=>{
    const n=new THREE.Vector3()
    const accumulate=(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3)=>
      n.add(new THREE.Vector3().subVectors(b,a).cross(c.clone().sub(a)))
    if(i>0) {
      accumulate(prev[i-1],end[i-1],p)
      accumulate(prev[i-1],p,prev[i])
    }
    if(i<35)accumulate(prev[i],p,end[i+1])
    return n.normalize()
  })
}
const joinNormals=shoulderNormals()

// Match both tessellations at the crease. The upper duct has twelve spans
// while the forward cheek has fifteen. Sampling their polylines at the LCM
// prevents thin slits when looking up through the fork legs.
const ductTop=new THREE.CatmullRomCurve3([
  new THREE.Vector3(1210,661,209), new THREE.Vector3(1252,656,207),
  new THREE.Vector3(1350,639,209), new THREE.Vector3(1383,623,216),
])
const ductEdge=samples(12,t=>ductTop.getPoint(1-t).toArray() as P)
const cheekEdge=samples(15,t=>joinedCheek(14+3*t,1))
function linearEdge(p:P[],u:number):P {
  const t=(p.length-1)*u,i=Math.min(p.length-2,Math.floor(t))
  return mix(p[i],p[i+1],t-i)
}
const lowerReturn:Surface=(u,v)=>{
  const p=linearEdge(cheekEdge,u),q=linearEdge(ductEdge,u)
  const r=Math.min(2,Math.hypot(q[1]-p[1],q[2]-p[2])*.2)
  return add(mix(p,q,v),0,-r*Math.sin(v*Math.PI),r*Math.sin(v*Math.PI))
}

// Each light has its own moulded cover, reveal, reflector and two LED guides.
// Vertical prisms in the reflector break up the pit-door reflection.
function headlamps(g:THREE.Group) {
  const cover=M.glass.clone()
  cover.name='Smoked polycarbonate'
  cover.opacity=.16
  cover.color.setHex(0x22313c)
  cover.metalness=.34
  cover.roughness=.12
  const reflector=new THREE.MeshStandardMaterial({name:'Black chrome reflectors',
    color:0x393b40,roughness:.15,metalness:.91,side:THREE.DoubleSide})
  const bezel=new THREE.MeshStandardMaterial({name:'Headlight mask',
    color:0x0a0b0e,roughness:.31,metalness:.65,side:THREE.DoubleSide})
  const led=new THREE.MeshStandardMaterial({name:'Daytime running lights',color:0xd6edff,
    emissive:0xe3f5ff,emissiveIntensity:3.8,roughness:.27,side:THREE.DoubleSide})
  const glass:Surface=(u,v)=>{
    const bow=Math.sin(Math.PI*v)*Math.sin((u-3)*Math.PI/8)
    return add(mix(brow(u),eyeLower(u),v),2.6*bow,0,2.2*bow)
  }
  const inset=(u:number,v:number,depth:number):P=>add(glass(u,v),-depth,-.22*depth,-.73*depth)
  for(const side of [-1,1]){
    const lamp=new THREE.Group()
    lamp.name=side>0?'Right headlamp':'Left headlamp'
    g.add(lamp)
    const lens=(name:string,mat:THREE.Material,a:number,b:number,f:Surface,nu=32,nv=6)=>{
      skin(lamp,name,mat,nu,nv,span(f,side,a,b),side===1)
    }
    lens('Optical cover',cover,3,11,glass,48,9)
    lens('Light box',bezel,3,11,(u,v)=>inset(u,v,9),48)
    for(const v of [0,1]){
      lens('Recess',M.black,3,11,(u,t)=>inset(u,v,t*9),48,1)
      tube(lamp,M.rubber,samples(16,t=>mirror(glass(3+8*t,v),side)),1.06,7)
    }
    lens('Polished lower rim',M.gunmetal,3.8,10.75,(u,v)=>inset(u,.92+.035*v,2))
    lens('Dipped beam surround',bezel,4.08,10.62,(u,v)=>inset(u,.36+v*.53,6.1))
    for(let j=0;j<4;j++) {
      const start=4.25+1.5*j
      lens('Sculpted reflector',reflector,start,start+1.43,(u,v)=>{
        const p=(u-start)/1.43
        const cut=.49+.04*Math.cos(p*Math.PI)
        return inset(u,cut+(.85-cut)*v,2.25+2.5*Math.sin(Math.PI*p)*Math.sin(Math.PI*v)
          +.52*Math.sin(p*12*Math.PI))
      },36,5)
      lens('Beam cutoff',bezel,start,start+1.43,(u,v)=>
        inset(u,.36+.105*v+.045*Math.cos(Math.PI*(u-start)/1.43),2.5))
    }
    for(const [a,b] of [[3.35,8.25],[8.47,10.72]]) {
      // A thin dark interruption separates the inboard and outboard optics.
      lens('Segmented light guide',led,a,b,(u,v)=>{
        const height=Math.min(.33,7/Math.max(5,brow(u)[1]-eyeLower(u)[1]))
        return inset(u,.052+height*v,.82)
      })
      lens('Faceted DRL rim',reflector,a,b,(u,v)=>
        inset(u,.10+Math.min(.33,7/Math.max(5,brow(u)[1]-eyeLower(u)[1]))+.04*v,1.7))
    }
    tube(g,M.rubber,samples(9,u=>mirror(brow(11+3*u),side)),.71,7)
  }
}

// Undertray and the recessed central ram-air duct share the underside of
// the painted lip, allowing a clear view into the opening from axle height.
function intake(g:THREE.Group){
  const duct=new THREE.Group()
  duct.name='Ram air inlet and undertray'
  g.add(duct)
  const dark=new THREE.MeshStandardMaterial({name:'Airbox shadow',color:0x08090a,roughness:.99,side:THREE.DoubleSide})
  const floor:Rail=u=>mix([1546,648,0],chine(7),u/7)
  const throat:Rail=u=>{
    const p=chine(u)
    return [1384,684+(p[1]-chine(7)[1])*1.21,p[2]*.73]
  }
  const aft:Rail=u=>mix([1384,684,0],throat(7),u/7)
  const ductWall:Surface=(u,v)=>cubic([chine(u),add(chine(u),-12,-2,0),throat(u)],v*2)
  skin(duct,'Inlet roof',dark,56,10,symmetric(ductWall,7),true)
  skin(duct,'Inlet floor',dark,36,5,symmetric((u,v)=>mix(floor(u),aft(u),v),7))
  skin(duct,'Airbox',dark,36,3,symmetric((u,v)=>mix(aft(u),throat(u),v),7))
  const base:Rail=u=>u<=7?floor(u):chine(u)
  const end:Rail=u=>[1371,655-31*Math.pow(u/14,4),base(u)[2]*.954]
  skin(duct,'Inner splash guard',M.plastic,112,8,
    symmetric((u,v)=>cubic([base(u),add(base(u),-4,-4,-u*.2),end(u)],2*v),14),true)
  skin(duct,'Lamp carrier',M.black,48,6,symmetric((u,v)=>{
    const p=end(u)
    return mix(p,[1360,848-u*2,p[2]*.77],v)
  },14),true)
  cyl(duct,M.black,[1464,644,0],[1464,657,0],27,36,30)
  cyl(duct,M.rubber,[1464,643,0],[1464,645,0],22,32)
  cyl(duct,M.gunmetal,[1464,642,0],[1464,644,0],9,24)
  // Small slot immediately beneath the tip of the nose.
  skin(g,'Centre relief',dark,24,6,symmetric((u,v)=>add(cheek(u*(1-.12*v),.025+.224*v),.75,0,0),1.72),true)
}

const binnacle=loft([
  waist,
  rail([[1469,889,0],[1469,889,13],[1469,891,26],[1466,897,39],[1451,899,53],
    [1435,901,66],[1417,904,80],[1393,908,95],[1370,911,104]]),
  rail([[1400,942,0],[1400,941,14],[1399,952,23],[1394,954,37],[1381,944,54],
    [1375,934,74],[1364,932,87],[1355,931,101],[1342,932,112]]),
  rail([[1353,959,0],[1353,957,13],[1350,959,28],[1349,957,40],[1345,951,55],
    [1342,947,75],[1335,940,90],[1325,929,102],[1313,920,115]])
])

// One projection across the upper fairing, both sides of the windscreen
// and the folded edges. The coordinates are millimetres across the nose
// and up the rake of the screen. See the two front configurator views
// (performance-livery-4 and ducati-corse-livery-4) and base-v4-screen.
function browPaint(paint:Paint){
  return paint.panel('Nose and screen surround',1344,1836,(c,f,base)=>{
    const performance=f.id==='performance'
    const white='#ededf0', red='#d30309'
    c.fillStyle=performance?white:f.color
    c.fillRect(0,0,c.canvas.width,c.canvas.height)
    c.setTransform(3,0,0,-3,672,3780)
    for(const s of [-1,1]){
      c.save()
      c.scale(s,1)
      if(performance){
        c.fillStyle='#464750'
        c.fill(new Path2D('M66 809L126 912L150 1050L110 1126L77 1078Z'))
        c.fillStyle=red
        c.fill(new Path2D('M-1 737H32L116 914L138 1040L110 1100H-1Z'))
      }else if(f.id==='corse'){
        c.fillStyle=white
        c.fill(new Path2D('M-1 739L76 785L123 985L108 1062H-1Z'))
        c.fill(new Path2D('M106 764L147 1010L137 1068L144 1150L193 1150L181 1070L119 776Z'))
      }else if(!base){
        c.fillStyle='#131417'
        c.fill(new Path2D('M100 1128L133 1122L156 1106L190 1064V1260H100Z'))
      }
      c.restore()
      if(!performance && f.id!=='corse'){
        badge(c,1,137*s,1169,base?59:88,11.5,s*1.46,base?'#101116':'#ec0718',base?undefined:'#5b5d62')
      }
    }
  })
}

function projectBrow(mesh:THREE.Mesh){
  const p=mesh.geometry.getAttribute('position'), uv=mesh.geometry.getAttribute('uv')
  for(let i=0;i<p.count;i++){
    uv.setXY(i,.5-p.getZ(i)/448,(p.getY(i)-.58*(p.getX(i)-1500)-648)/612)
  }
}

// The small livery signatures each read forwards on their own cheek.
// Clamp the shared front of the intake to the unmarked centre of the map.
function cheekPaint(paint:Paint){
  return paint.panel('Intake cheeks',1536,576,(c,f)=>{
    c.fillStyle=f.color
    c.fillRect(0,0,c.canvas.width,c.canvas.height)
    if(f.id!=='performance' && f.id!=='corse')return
    c.setTransform(3,0,0,-3,768,2430)
    for(const s of [-1,1]){
      c.save()
      c.translate(-114*s,712)
      c.rotate(-.26*s)
      c.fillStyle='#101116'
      badge(c,1,46,0,35,6.3,0,'#101116',f.id==='corse'?'#ededf0':'#d30309')
      c.transform(.16,0,-.038,-.175,-62,3.15)
      panigale(c)
      c.restore()
    }
  })
}

function screen(g:THREE.Group,paint:Paint,upper:THREE.Material){
  const glass=M.glass.clone()
  glass.name='Clear windscreen'
  glass.opacity=.165
  glass.depthWrite=false
  glass.color.setHex(0x51636c)
  glass.metalness=.45
  glass.envMapIntensity=2.1
  glass.clearcoat=.9
  glass.roughness=.08
  const edge=glass.clone()
  edge.name='Polished windscreen edge'
  edge.opacity=.54
  edge.depthWrite=true
  edge.color.setHex(0x80969f)
  skin(g,'Stock windscreen',glass,64,30,symmetric(glassSkin,8))
  skin(g,'Instrument cowl',M.plastic,64,18,symmetric(binnacle,8))
  skin(g,'Instrument cowl return',M.black,48,4,symmetric((u,v)=>
    mix(binnacle(u,1),[1360,842,14.3*u],v),8),true)
  tube(g,edge,samples(24,u=>symmetric(glassSkin,8)(u,1)),1.65,8)
  tube(g,M.rubber,samples(24,u=>symmetric(glassSkin,8)(u,0)),1.45,7)
  for(const side of [-1,1]){
    const handed=(p:P)=>mirror(p,side)
    projectBrow(skin(g,'Screen surround',upper,24,28,span(flange,side,8,14),side<0))
    const edging=(edge:Rail,n:number,delta:P)=>{
      projectBrow(skin(g,'Finished edge',upper,n,4,(u,v)=>handed(mix(edge(u),add(edge(u),...delta),v)),side<0))
    }
    edging(t=>flange(8+6*t,1),24,[-2,-3,-1])
    edging(t=>flange(14,t),31,[-2,-3,-3])
    edging(t=>cowl(14,t),26,[-3,-1,-5])
    const rolled=skin(g,'Rolled top edge',paint.body,15,7,span(upperLip,side,14,17),side<0)
    for(let j=0;j<=7;j++){
      const n=joinNormals[j+28]
      rolled.geometry.getAttribute('normal').setXYZ(j*16+15,n.x,n.y,n.z*side)
    }
    skin(g,'Duct return',paint.body,60,4,span(lowerReturn,side,0,1),side>0)
    tube(g,M.rubber,samples(12,v=>handed(flange(8,v))),1.3,8)
    // Close the inner fairing around the electronics, with clearance for
    // the fork caps and bars in the upper yoke.
    skin(g,'Inner fairing liner',M.black,28,12,(u,v)=>{
      const top=u<.5?cowl(14,2*u):flange(14,2*u-1)
      const inside=add(top,4,-7,-22)
      return handed(mix(add(top,-1,-1,-2),inside,v))
    },side<0)
    for(const [p,axis] of [
      [cowl(3,.954),[.83,.55,.2]],[cowl(7.7,.951),[.6,.61,.6]],
      [flange(8.48,.49),[.59,.55,.61]],[flange(8.53,.884),[.78,.4,.5]]
    ] as [P,P][]){
      const pos=handed(p)
      const dir=handed(axis)
      cyl(g,M.rubber,pos,mix(pos,add(pos,...dir),.8),4,20)
      bolt(g,add(pos,...dir),dir,3.1,M.aluminum)
    }
  }
}

// Vector markings conform to the underlying loft and remain editable. Keep the
// lettering separate from the body paint so it can follow later colourways.
function markings(g:THREE.Group,paint:Paint){
  if(typeof document==='undefined') return
  const transfer=(name:string,w:number,h:number,draw:(ctx:CanvasRenderingContext2D)=>void,f:Surface,reverse=false)=>{
    const canvas=document.createElement('canvas')
    canvas.width=w
    canvas.height=h
    const ctx=canvas.getContext('2d')
    if(!ctx) return
    draw(ctx)
    const map=new THREE.CanvasTexture(canvas)
    map.name=name
    map.colorSpace=THREE.SRGBColorSpace
    map.anisotropy=8
    const m=new THREE.MeshStandardMaterial({name,map,alphaTest:.4,side:THREE.DoubleSide,
      polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,roughness:.31})
    return skin(g,name,m,36,12,f,reverse)
  }
  const wordmark=(ctx:CanvasRenderingContext2D,w:number,h:number,color:string)=>{
    ctx.font='italic 1000 128px Arial, sans-serif'
    ctx.fillStyle=ctx.strokeStyle=color
    ctx.lineJoin='round'
    ctx.lineWidth=3.2
    ctx.save()
    ctx.scale(w/(ctx.measureText('DUCATI').width+15),h/99)
    ctx.fillText('DUCATI',2,96)
    ctx.strokeText('DUCATI',2,96)
    ctx.restore()
  }
  const eyebrow=transfer('Ducati eyebrow mark',512,128,ctx=>wordmark(ctx,512,128,'#ffffff'),
    (u,v)=>add(mirror(cowl(7.7+1.7*u,.089+.097*v),-1),.19,.19,-.2),true)
  if(eyebrow)paint.onChange(f=>{
    eyebrow.visible=f.id!=='performance' && f.id!=='corse'
    ;(eyebrow.material as THREE.MeshStandardMaterial).color.set(f.ink)
  })
  transfer('Borgo Panigale shield',256,256,ctx=>{
    ctx.lineJoin='round'
    ctx.beginPath()
    ctx.moveTo(128,244)
    ctx.bezierCurveTo(96,243,18,139,13,61)
    ctx.bezierCurveTo(9,-2,247,-2,243,61)
    ctx.bezierCurveTo(238,139,160,243,128,244)
    ctx.closePath()
    ctx.strokeStyle='#ccd2d8'
    ctx.lineWidth=12
    ctx.stroke()
    ctx.fillStyle='#bd0012'
    ctx.fill()
    ctx.clip()
    ctx.fillStyle='#ffffff'
    ctx.beginPath()
    ctx.moveTo(228,95)
    ctx.bezierCurveTo(109,102,50,133,76,205)
    ctx.lineTo(29,142)
    ctx.bezierCurveTo(35,113,113,90,228,95)
    ctx.fill()
    ctx.translate(32,38)
    wordmark(ctx,192,43,'#ffffff')
  },(u,v)=>add(symmetric(binnacle,1.12)(1-u,.14+.214*v),.32,.64,0),true)
}

export function nose(paint:Paint):THREE.Group {
  const g=new THREE.Group()
  g.name='Front fairing'
  const upper=browPaint(paint)
  projectBrow(skin(g,'Upper fairing',upper,140,32,symmetric(cowl,14)))
  const lower=skin(g,'Lower fairing and intake lip',cheekPaint(paint),170,28,symmetric(joinedCheek,17),true)
  const p=lower.geometry.getAttribute('position'), uv=lower.geometry.getAttribute('uv')
  for(let i=0;i<p.count;i++){
    uv.setXY(i,.5+Math.sign(p.getZ(i))*Math.min(0,p.getX(i)-1440)/512,(p.getY(i)-618)/192)
  }
  const normals=lower.geometry.getAttribute('normal')
  for(let j=0;j<=28;j++){
    const n=joinNormals[28-j]
    normals.setXYZ(j*171,n.x,n.y,-n.z)
    normals.setXYZ(j*171+170,n.x,n.y,n.z)
  }
  headlamps(g)
  intake(g)
  screen(g,paint,upper)
  markings(g,paint)
  return g
}
