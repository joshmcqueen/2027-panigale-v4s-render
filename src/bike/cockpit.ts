// Clip-ons and controls in mm. Fork caps (014), hydraulic lines (016),
// rider view (007), switchgear (074–077), road instrument layout (080).
import * as T from 'three'
import { M, box, cyl, bolt, ball, tube, type P } from './kit'

const pi = Math.PI
const v = (x:number,y:number,z:number) => new T.Vector3(x,y,z)
function part(parent:T.Group,name:string,p:P=[0,0,0]) {
  const g=new T.Group()
  g.name=name
  g.position.set(...p)
  parent.add(g)
  return g
}
function surface(name:string,color:number,metalness:number,roughness:number) {
  return new T.MeshStandardMaterial({name,color,metalness,roughness})
}
const blue=surface('Öhlins blue',0x0099c6,.72,.22)
const cast=surface('Cast aluminum pump',0x9a928d,.71,.45)
const amber=surface('Smoked brake fluid',0x503423,.25,.16)
const rocker=surface('Starter red',0xc61f32,.15,.46)
const lever=surface('Black enamel',0x181819,.43,.25)

function canvas(w:number,h:number) {
  const c=document.createElement('canvas')
  c.width=w; c.height=h
  return c.getContext('2d')!
}

// A height field for the raised diamond tread and smooth molded lettering.
// Wraps once around each handlebar, quieter at a distance via mipmaps.
function rubberGrip() {
  const n=512, c=canvas(n,n)
  const field=c.createImageData(n,n)
  for (let y=0;y<n;y++) for (let x=0;x<n;x++) {
    const a=Math.abs(((x*21+y*24+n*48)%n)/n-.5)
    const b=Math.abs(((x*21-y*24+n*48)%n)/n-.5)
    const d=Math.min(.4,.5-Math.max(a,b))
    const k=4*(y*n+x)
    field.data[k]=field.data[k+1]=field.data[k+2]=40+d*430
    field.data[k+3]=255
  }
  c.putImageData(field,0,0)
  c.translate(n*.58,n*.5); c.rotate(-pi/2)
  c.lineCap='round'
  c.font='italic 900 43px Arial'
  c.textAlign='center'; c.lineJoin='round'
  c.fillStyle='#6b6b6b'; c.fillRect(-104,-40,208,58)
  c.fillStyle='#eee'; c.fillText('DUCATI',0,4)
  c.beginPath(); c.moveTo(-229,-33); c.lineTo(-197,-52)
  c.lineTo(165,-52); c.lineTo(201,-22); c.lineTo(245,-22)
  c.strokeStyle='#dedede'; c.lineWidth=12; c.stroke()
  const src=c.getImageData(0,0,n,n).data
  const h=(x:number,y:number) => src[4*((y&511)*n+(x&511))]
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const dx=(h(x-1,y)-h(x+1,y))*.006
    const dy=(h(x,y+1)-h(x,y-1))*.006
    const mul=127/Math.hypot(dx,dy,1)
    const k=(y*n+x)*4
    field.data[k]=128+dx*mul; field.data[k+1]=128+dy*mul; field.data[k+2]=128+mul
  }
  c.putImageData(field,0,0)
  const normalMap=new T.CanvasTexture(c.canvas)
  normalMap.anisotropy=8
  normalMap.name='Molded grip normal'
  return new T.MeshStandardMaterial({name:'Embossed rubber',color:0x222224,normalMap,roughness:.65})
}

// Parked Sport instrument screen, with the ignition on and gearbox in neutral.
function tftMaterial() {
  const c=canvas(1536,720)
  const white='#ecf6ff', grey='#9da8b8', red='#f22c39'
  function rect(x:number,y:number,w:number,h:number,r:number,color:string|CanvasGradient) {
    c.beginPath(); c.roundRect(x,y,w,h,r); c.fillStyle=color; c.fill()
  }
  function text(value:string,x:number,y:number,size:number,color=white,italic=false) {
    c.font=(italic?'italic ':'')+'bold '+size+'px Arial, sans-serif'
    c.textAlign='center';c.textBaseline='middle';c.fillStyle=color
    c.fillText(value,x,y)
  }
  function arc(x:number,y:number,r:number,a:number,b:number,lw:number,color:string) {
    c.beginPath(); c.arc(x,y,r,a,b); c.lineWidth=lw; c.strokeStyle=color; c.stroke()
  }
  rect(0,0,1536,720,0,'#05080a')
  rect(152,36,548,25,11,'#47525a');rect(836,36,548,25,11,'#47525a')
  rect(730,36,76,25,11,'#47525a')
  rect(120,118,1296,490,26,'#111d30')
  const bg=c.createLinearGradient(0,170,0,532)
  bg.addColorStop(0,'#41516b'); bg.addColorStop(.58,'#253148');bg.addColorStop(1,'#45566e')
  rect(137,176,1258,370,3,bg)
  rect(139,176,4,370,0,red)
  text('⌃   Home',234,209,30)
  text('19:09',1283,148,32)
  text('Air  21°C',223,582,29)
  text('0',1290,246,115)
  text('mph',1308,322,25)
  text('ON',1229,395,26)
  text('DUCATI',1285,657,47,'#565e65',true)
  for(const [x,title,color] of [[303,'Power','#ce3446'],[493,'Torque','#17a6db']] as const){
    arc(x,352,73,-pi,pi,13,color)
    arc(x,352,62,-pi,pi,4,grey)
    rect(x-6,411,12,23,1,'#081022')
    text('0',x,356,57);text('% '+title,x,468,27)
  }
  const x=867,y=384
  const dial=c.createRadialGradient(x,y,138,x,y,270)
  dial.addColorStop(0,'#28374c');dial.addColorStop(.7,'#101727'); dial.addColorStop(1,'#070e19')
  c.beginPath(); c.arc(x,y,264,pi*.784,pi*2.216); c.fillStyle=dial;c.fill()
  arc(x,y,168,0,2*pi,4,'#677485')
  for(let i=0;i<=160;i++){
    const angle=pi*(.811+i*.00841), main=i%10===0
    const cos=Math.cos(angle),sin=Math.sin(angle)
    c.beginPath()
    c.moveTo(x+252*cos,y+252*sin)
    c.lineTo(x+(main?231:245)*cos,y+(main?231:245)*sin)
    c.strokeStyle=i>139?red:white; c.lineWidth=main?5:2; c.stroke()
    if(i>0&&main)text(String(i/10),x+205*cos,y+205*sin,42,white,true)
  }
  c.fillStyle=red;c.beginPath(); c.moveTo(663,532);c.lineTo(727,476);c.lineTo(736,489);c.fill()
  text('N',x,y,133,'#5ce677')
  text('Gear',x+112,y,22)
  rect(x-95,y+96,190,48,18,red)
  text('SPORT',x,y+121,40,white,true)
  text('rpm × 1000',1048,564,21,white,true)
  for(let i=0;i<6;i++)rect(1204+i*25,567,22,20,1,i<2?'#5bbaf6':'#566276')
  const map=new T.CanvasTexture(c.canvas)
  map.name='Road TFT';map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return new T.MeshStandardMaterial({name:'Backlit dashboard',map,emissiveMap:map,emissive:0xffffff,
    emissiveIntensity:.58,roughness:.24,metalness:.23})
}

function instruments(root:T.Group) {
  const g=part(root,'Sport TFT housing',[1307,934,0])
  g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(v(0,0,1),v(.6,.8,0),v(-.8,.6,0)))
  box(g,M.plastic,[0,0,-13],[178,84,24],8)
  box(g,M.black,[0,0,-3],[191,92,12],6)
  box(g,M.gunmetal,[0,0,2],[187,89,4],2)
  const panel=new T.Mesh(new T.PlaneGeometry(183,85.8),tftMaterial())
  panel.position.z=4.1;panel.name='Sport road display';g.add(panel)
  for(const s of [-1,1]){
    tube(root,M.plastic,[[1320,924,64*s],[1378,912,66*s],[1380,858,81*s]],10)
    cyl(root,M.black,[1326,917,54*s],[1357,924,49*s],10)
    bolt(g,[91*s,0,-16],[s,0,0],4)
  }
  tube(root,M.rubber,[[1327,902,0],[1366,864,0],[1288,754,0],[1149,763,0]],6)
}

// Upper triple clamp in a local plane normal to the steering axis.
// The four recessed pockets have an actual lip, so the edge catches light.
function yoke(root:T.Group) {
  const g=part(root,'Upper triple clamp',[1216.7,885,0])
  g.rotation.z=Math.atan(.445)
  const outer=new T.Shape()
  outer.moveTo(-105,30);outer.lineTo(105,30)
  outer.bezierCurveTo(146,30,146,-30,105,-30)
  outer.bezierCurveTo(74,-30,58,-22,37,-43)
  outer.bezierCurveTo(7,-78,-7,-78,-37,-43)
  outer.bezierCurveTo(-58,-22,-74,-30,-105,-30)
  outer.bezierCurveTo(-146,-30,-146,30,-105,30)
  function slab(y:number,depth:number,bevel:number) {
    const geo=new T.ExtrudeGeometry(outer,{depth,bevelEnabled:true,bevelSegments:2,bevelSize:bevel,bevelThickness:bevel,curveSegments:12})
    geo.applyMatrix4(new T.Matrix4().makeBasis(v(0,0,1),v(1,0,0),v(0,1,0)))
    const mesh=new T.Mesh(geo,M.black);mesh.position.y=y
    g.add(mesh)
  }
  slab(-10,16,1)
  for(const s of [-1,1]) {
    const hole=new T.Path()
    hole.moveTo(12*s,22);hole.lineTo(56*s,22)
    hole.quadraticCurveTo(63*s,22,63*s,16)
    hole.lineTo(63*s,-11);hole.quadraticCurveTo(63*s,-15,56*s,-17)
    hole.lineTo(31*s,-25);hole.quadraticCurveTo(27*s,-26,23*s,-20)
    hole.lineTo(8*s,13);hole.quadraticCurveTo(5*s,22,12*s,22)
    outer.holes.push(hole)
    const h=new T.Path()
    h.moveTo(71*s,20);h.lineTo(79*s,20);h.lineTo(71*s,-2);h.closePath()
    outer.holes.push(h)
  }
  slab(7.7,2,.9)
  for (const s of [-1,1]) {
    const fork=part(g,s>0?'Right fork top':'Left fork top',[0,0,s*105])
    const section=(mat:T.Material,a:number,b:number,r:number,top=r,n=40)=>
      cyl(fork,mat,[0,a,0],[0,b,0],r,n,top)
    section(M.gold,-44,17,25.5)
    section(M.aluminum,-42,-15,32)
    section(M.gunmetal,-33,-29,32.2)
    section(M.aluminum,-15,-11,30,27)
    section(M.black,-10,10,31.3)
    section(M.gunmetal,10,11,28,27)
    section(M.steel,17,20,25.5,24.1)
    section(blue,20,21,18)
    section(blue,21,26,18,18,6)
    section(blue,26,27,18,16,6)
    section(M.black,27,28,14)
    section(M.rubber,28,32,12,9)
    section(M.rubber,32,42,8.4,7)
    for(let k=0;k<8;k++){
      const x=21*Math.cos(k*pi/4), z=21*Math.sin(k*pi/4)
      cyl(fork,M.gunmetal,[x,19.9,z],[x,20.12,z],1.6,10,1.3)
    }
    // Bow the electronic adjuster looms down into the space ahead
    // of the top clamp, clear of the TFT in the rider's sight line.
    tube(fork,M.rubber,[[0,40,0],[1,45,-s*5],[4,46,-s*12],[7,44,-s*19]],5.4)
    tube(fork,M.black,[[7,44,-s*19],[14,36,-s*28],[26,24,-s*31],[39,16,-s*39],[40,-27,-s*48],[0,-76,-s*39]],3.6)
    box(fork,M.aluminum,[-17,-28,s*23],[19,24,17],4)
    bolt(fork,[-18,-16,s*23],[0,1,0],6)
  }
  const at=(y:number):P=>[-33,y,0]
  cyl(g,M.gunmetal,at(-104),at(-8),31,36)
  cyl(g,M.aluminum,at(-31),at(-14),39,36)
  cyl(g,M.gunmetal,at(9),at(12),23,36)
  cyl(g,M.steel,at(12),at(16),21.8,36,19)
  cyl(g,M.black,at(16),at(16.3),9.5)
  box(g,M.black,[-33,16.3,0],[1,1,41])
  for(let k=0;k<8;k++) {
    const x=-33+14*Math.cos(k*pi/4),z=14*Math.sin(k*pi/4)
    cyl(g,M.black,[x,15.8,z],[x,16.2,z],2.55,12)
  }
  // Recessed ignition, steering damper and anchoring bolts
  cyl(g,M.plastic,[-91,-39,0],[-91,11,0],26,32,19)
  box(g,M.black,[-74,-22,0],[51,24,53],7)
  cyl(g,M.black,[-91,11,0],[-91,14,0],16)
  cyl(g,M.steel,[-91,14,0],[-91,15,0],9)
  box(g,M.black,[-91,15.2,0],[2,1,15])
  const key=part(g,'Ignition key',[-91,15.1,0])
  key.rotation.y=-.15
  box(key,M.steel,[0,3,0],[2,9,9],.5)
  const handle=new T.Shape()
  handle.moveTo(-5,5);handle.lineTo(-14,16)
  handle.quadraticCurveTo(-17,22,-12,26)
  handle.lineTo(-3,33);handle.quadraticCurveTo(0,35,3,33);handle.lineTo(12,26)
  handle.quadraticCurveTo(17,22,14,16);handle.lineTo(5,5);handle.closePath()
  const slot=new T.Path()
  slot.moveTo(-4,25);slot.lineTo(0,30);slot.lineTo(4,25);slot.closePath()
  handle.holes.push(slot)
  const body=new T.Mesh(new T.ExtrudeGeometry(handle,{
    depth:7,bevelSize:1,bevelThickness:.8,bevelSegments:2,curveSegments:5
  }),M.black)
  body.rotation.y=-pi/2;body.position.x=3.5;key.add(body)
  box(key,M.aluminum,[-4.25,16,0],[1.3,13,17],.6)
  cyl(root,M.chrome,[1264,869,-138],[1264,869,137],5)
  cyl(root,M.black,[1264,869,-90],[1264,869,93],12)
  box(root,M.gunmetal,[1255,870,6],[36,18,22],3)
  bolt(root,[1263,879,6],[0,1,0],6.5)
  for(const s of [-1,1]){
    cyl(root,M.black,[1264,869,130*s],[1264,869,139*s],9)
    cyl(root,M.steel,[1264,865,134*s],[1243,824,123*s],5)
  }
}

// Remote fluid cups on pressed brackets. The outlet and bleed fittings
// follow the master cylinder while the fluid level stays horizontal.
function reservoir(root:T.Group,s:number,mount:P,feed:P) {
  const r=s>0?22:17
  const g=part(root,s>0?'Brake reservoir':'Clutch reservoir',[1217,938,151*s])
  const axis=(y:number):P=>[0,y,0]
  const world=(p:P):P=>v(...p).add(g.position).toArray()
  const ring=(mat:T.Material,y1:number,y2:number,r1:number,r2=r1)=>
    cyl(g,mat,axis(y1),axis(y2),r1,40,r2)
  ring(M.black,-23,-16,r*.45,r*.8)
  ring(amber,-16,-12,r-5,r)
  ring(amber,-12,6,r)
  ring(M.gunmetal,6,11,r,r-.4)
  ring(M.blackPaint,11,14,r+1.6)
  ring(M.black,14,20,r+2,r+1.5)
  ring(M.black,20,21,r+1.5,r)
  ring(M.plastic,21,21.5,r-3)
  for (let i=0;i<32;i++){
    const theta=pi*i/16,x=(r+1.55)*Math.cos(theta),z=(r+1.55)*Math.sin(theta)
    cyl(g,M.black,[x,14,z],[x,20,z],.82,6)
  }
  for (let j=-1;j<=1;j+=2)bolt(g,[0,21.45,j*(r-7)],[0,1,0],2.65,M.steel)
  for(const y of [-10,4])ring(M.gunmetal,y,y+.65,r+.28)
  box(g,M.steel,[-12,-20,0],[23,3,11],1)
  const tab=world([-21,-20,0])
  tube(root,M.gunmetal,[tab,[tab[0]-4,893,162*s],mount],3)
  cyl(root,M.steel,mount,[mount[0],mount[1]+4,mount[2]],5,16)
  const nozzle=world([9,-21,0])
  cyl(g,M.black,[0,-20,0],[11,-21,0],5)
  tube(root,M.rubber,[nozzle,[1244,908,154*s],[feed[0],891,feed[2]],feed],4.5)
  cyl(root,M.steel,[1232,912,s*152],[1236,910,s*153],5.7,16)
}

function clipOn(root:T.Group,s:number,gripMaterial:T.Material) {
  const g=part(root,s>0?'Throttle and front brake':'Switchgear and clutch',[1252,866,s*105])
  const Z=v(-.44*s,-.17*s,.886).normalize(), X=v(0,1,0).cross(Z).normalize()
  g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X,Z.clone().cross(X),Z))
  const p=(x:number,y:number,z:number):P=>[x,y,z*s]
  const absolute=(x:number,y:number,z:number):P=>v(...p(x,y,z)).applyQuaternion(g.quaternion).add(g.position).toArray()
  const section=(mat:T.Material,a:number,b:number,r:number,r2=r)=>
    cyl(g,mat,p(0,0,a),p(0,0,b),r,36,r2)
  section(M.aluminum,-9,258,11)
  section(M.aluminum,-9,24,18,12)
  section(M.rubber,124,129,18,22)
  section(M.rubber,129,132,22)
  section(M.rubber,132,135,22,15)
  const grip=new T.Mesh(new T.CylinderGeometry(15.1,15.1,106,48,1,true),gripMaterial)
  grip.name='Diamond grip'
  grip.position.set(...p(0,0,188))
  grip.rotation.x=pi/2
  g.add(grip)
  section(M.rubber,240.7,243,15,17)
  section(M.rubber,243,247,17,16.5)
  section(M.blackPaint,247,249,14.2)
  section(M.aluminum,249,251,14.2,15.8)
  section(M.aluminum,251,260,15.8,15.2)
  section(M.gunmetal,260,261,14.8)
  section(M.aluminum,261,268,15.1,14.6)
  section(M.steel,268,271,14.6,11)
  section(M.gunmetal,271,271.3,8)
  bolt(g,p(0,0,271.3),[0,0,s],5.9)
  // Two-part molded housings and the rider-facing switches.
  section(M.plastic,73,78,22,27)
  section(M.plastic,78,102,27)
  section(M.black,102,104,26.5)
  section(M.black,104,120,29,28)
  section(M.gunmetal,120,124,27,19)
  const switches=part(g,'Thumb controls',p(0,0,s>0?91:99))
  switches.rotation.z=.79
  const mark=(path:P[])=>{
    for(let i=1;i<path.length;i++)cyl(switches,M.white,path[i-1],path[i],.38,6)
  }
  if(s>0) {
    box(switches,M.black,[0,20,0],[42,22,22],5)
    box(switches,rocker,[6,31,0],[23,10,16],3)
    cyl(switches,M.plastic,[-13,30,0],[-13,34,0],6,20)
    for(const x of [-13,1,11]) {
      const y=x<0?34:36
      tube(switches,M.white,Array.from({length:10},(_,i):P=>[
        x-3.6*Math.cos(.6+i*.57),y,3.6*Math.sin(.6+i*.57)
      ]),.36,5)
    }
    for (const d of [-1,1]) mark([[8,36,-4*d],[14,36,4*d]])
    mark([[-11,34,.6],[-12.7,34,-.7],[-13.2,34,.6],[-15,34,-.7]])
    box(switches,M.plastic,[-25,15,0],[9,12,13],2)
  } else {
    box(switches,M.black,[0,19,0],[42,21,39],6)
    for(const z of [-9,9]) {
      box(switches,M.plastic,[0,29,z],[33,9,15],3.5)
      for(const d of [-1,1]) {
        mark([[8*d,33.5,z-2.3],[12*d,33.5,z],[8*d,33.5,z+2.3],[8*d,33.5,z-2.3]])
      }
      tube(switches,M.white,[[0,33.5,z-2],[2,33.5,z],[0,33.5,z+2],[-2,33.5,z]],.36,5,true)
    }
    box(switches,rocker,[21,20,9],[10,10,14],3)
    box(switches,M.aluminum,[21,20,-9],[9,9,14],3)
    box(switches,M.plastic,[-21,21,-4],[13,10,17],3)
    box(switches,M.black,[-26,22,-4],[9,10,6],2)
  }
  // Split handlebar clamp, radial master cylinder and adjustable lever.
  section(cast,33,65,17)
  box(g,cast,p(-10,0,50),[19,43,22],5)
  for (const y of [-14,14]) bolt(g,p(-19.5,y,50),[-1,0,0],5)
  cyl(g,cast,p(0,0,51),p(49,-6,51),14,24,13)
  box(g,cast,p(43,-4,55),[35,29,26],7)
  cyl(g,M.black,p(31,9,52),p(31,17,52),6,16)
  cyl(g,M.steel,p(25,-11,39),p(25,-22,39),7,16)
  bolt(g,p(25,-22,39),[0,-1,0],6.3)
  cyl(g,lever,p(55,-15,61),p(55,7,61),11.5)
  bolt(g,p(55,7,61),[0,1,0],7.4)
  box(g,lever,p(57,-9,79),[20,14,43],5).rotation.y=.22*s
  cyl(g,M.blackPaint,p(44,-11,84),p(44,0,84),9.6,20)
  bolt(g,p(44,0,84),[0,1,0],4)
  tube(g,lever,[p(57,-8,72),p(65,-10,96),p(76,-16,119),p(74,-20,164),p(64,-28,220),p(59,-29,247),p(61,-29,255)],6.6,14)
  ball(g,lever,p(61,-29,255),[10,9.6,10],18)
  reservoir(root,s,absolute(-10,18,50),absolute(31,16,52))
  tube(root,M.rubber,[absolute(25,-17,39),absolute(20,-34,39),[1266,810,116*s],[1246,796,s*75],[1244,751,s*55]],4)
  tube(root,M.rubber,[absolute(-7,-19,104),absolute(-4,-39,104),[1194,800,s*165],[1179,803,s*123],[1192,779,s*57],[1120,763,s*42]],5)
}

export function cockpit():T.Group {
  const g=new T.Group()
  g.name='Cockpit'
  instruments(g)
  yoke(g)
  const grip=rubberGrip()
  for(const s of [-1,1])clipOn(g,s,grip)
  return g
}
