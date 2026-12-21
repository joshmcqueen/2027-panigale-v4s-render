import * as THREE from 'three'
import { M, bolt, box, cyl, patch, tube } from './kit'

type P = [number, number, number]
type XY = [number, number]
type Side = -1 | 1
const TAU = 2 * Math.PI
const { cos, sin } = Math

function assembly(parent: THREE.Group, name: string) {
  const g = new THREE.Group()
  g.name = name
  parent.add(g)
  return g
}

// The two outlines follow the ridges of the casting in V4S-003, 012, 018 and 064.
// The pairs are stations across the web, arranged clockwise around its opening.
// Section thicknesses between the photographed faces are estimates.
const stations = [
  [-41,330,  83,349], [-37,354,  86,365], [12,368,   96,374],
  [61,390,  119,388], [110,418, 152,404], [178,449, 186,419],
  [244,480, 209,423], [276,491, 226,420], [316,493, 239,415],
  [394,479, 251,410], [511,464, 262,404], [596,445, 270,398],
  [615,431, 273,392], [615,404, 275,384], [581,393, 278,372],
  [464,364, 280,354], [419,343, 278,343], [360,291, 266,331],
  [337,278, 249,319], [278,277, 237,314], [198,278, 202,312],
  [118,278, 167,311], [40,289,  139,314], [-13,303,106,328],
  [-40,310,  86,338],
]

function arm(g: THREE.Group, s: Side, cast: THREE.Material) {
  const spline = (i:number) => new THREE.CatmullRomCurve3(
    stations.map(p => new THREE.Vector3(p[i],p[i+1],0)), true, 'centripetal')
  const outside = spline(0), inside = spline(2)
  const count = stations.length * 5
  const positions:number[] = [], uv:number[] = [], tris:number[] = []
  // Each section travels around the metal, from the outer wall across the
  // subtly crowned visible surface, through the window and back along the wheel side.
  const rings = 20
  for (let i=0; i<count; i++) {
    const p = outside.getPoint(i/count), q = inside.getPoint(i/count)
    const L = p.distanceTo(q)
    const fillet = Math.min(4.5, 0.17*L)
    const section:XY[] = [
      [0,.28],[0,.75],[0,.84],[.1*fillet,.92],[.44*fillet,.984],[fillet,1],
      [L*.3,1.026],[L*.57,1.038],[L*.79,1.02],[L-fillet,1],
      [L-.44*fillet,.984],[L-.1*fillet,.92],[L,.84],[L,.4],[L,.11],
      [L-.25*fillet,.025],[L-fillet,0],[fillet,0],[.25*fillet,.025],[0,.11],
    ]
    section.forEach(([d,f],j) => {
      const t = d/L
      const x = p.x*(1-t)+q.x*t
      const y = p.y*(1-t)+q.y*t
      // The chain crosses the open span behind the left blade.
      const swell = THREE.MathUtils.smoothstep(x,20,230)
      const taper = THREE.MathUtils.smoothstep(x,305,583)
      const innerZ = (s<0 ? 134 : 114) - (s<0 ? 1 : 18)*taper
      const outerZ = THREE.MathUtils.lerp((s<0?156:149)+swell*19,145,taper)
      const z = THREE.MathUtils.lerp(innerZ,outerZ,f)
      positions.push(x,y,s*z)
      uv.push((x+.2*z)/94,(y-.28*z)/94)
      const a = i*rings+j, b = ((i+1)%count)*rings+j
      const c = i*rings+(j+1)%rings, d2 = ((i+1)%count)*rings+(j+1)%rings
      if (s>0) tris.push(a,c,b, b,c,d2)
      else tris.push(a,b,c, b,d2,c)
    })
  }
  const geo = new THREE.BufferGeometry()
  geo.setIndex(tris)
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  const casting = new THREE.Mesh(geo,cast)
  casting.name = 'Hollow double-sided aluminium casting'
  g.add(casting)
}

// Profile milling with rounded corners. The second contour, if present, is a through-cut.
function plate(g:THREE.Group, mat:THREE.Material, name:string, points:XY[],
  z:number, depth:number, bev:number, rounding:number, cut?:XY[]) {
  const trace=(path:THREE.Path, pts:XY[],r:number) => {
    const towards=(p:XY, q:XY):XY=>{
      const t = Math.min(.46,r/Math.hypot(p[0]-q[0],p[1]-q[1]))
      return [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]
    }
    pts.forEach((p,i)=>{
      const start=towards(p,pts[(i+pts.length-1)%pts.length])
      const end=towards(p,pts[(i+1)%pts.length])
      if(i) path.lineTo(...start)
      else path.moveTo(...start)
      path.quadraticCurveTo(...p,...end)
    })
    path.closePath()
  }
  const shape = new THREE.Shape()
  trace(shape,points,rounding)
  if (cut) {
    const hole=new THREE.Path()
    trace(hole,cut,rounding)
    shape.holes.push(hole)
  }
  const geo = new THREE.ExtrudeGeometry(shape,{depth:depth-2*bev,bevelSize:bev,bevelThickness:bev,bevelSegments:3,curveSegments:4})
  const mesh = new THREE.Mesh(geo,mat)
  mesh.name=name
  mesh.position.z=z-depth/2+bev
  g.add(mesh)
  return mesh
}

// Axle spacers, hollow spindle and the left and right adjusters. In the
// photographs only the left slider has a milled window forward of its screw.
function axle(g:THREE.Group,s:Side,cast:THREE.Material) {
  const surface=s>0?149:156
  const lug=assembly(g,'Rear axle and chain adjustment')
  lug.position.set(0,336,s*surface)
  lug.rotation.z=.143
  const silver=M.aluminum
  const bore=(a:number,b:number,r:number,mat:THREE.Material,segments=40)=>{
    cyl(lug,mat,[0,0,s*a],[0,0,s*b],r,segments)
  }
  const track:XY[]=[[-43,-22],[-42,22],[46,22],[46,-22]]
  plate(lug,silver,'Machined guide',track,s*1,6,1,8,[[-34,-12],[-34,12],[33,12],[33,-12]])
  plate(lug,M.black,'Adjustment slot',[[-34,-11],[-34,11],[33,11],[33,-11]],s*1.4,1,.22,7)
  const link:XY[]=[[-77,14],[-13,21],[17,21],[18,-21],[-15,-21],[-77,-15]]
  const leftCut:XY[]=[[-65,10],[-23,12],[-23,-12],[-65,-10]]
  plate(lug,silver,'Tensioner slide',link,s*8,12,.8,5,s===-1?leftCut:undefined)
  if (s>0) {
    plate(lug,M.steel,'Relief on tensioner',[[-70,9],[-24,14],[-24,-13],[-70,-10]],s*14,1.5,.5,4)
  }
  // A long threaded adjuster runs toward the reference marks on the slide.
  cyl(lug,M.steel,[-91,0,s*5],[-21,0,s*5],4.5,24)
  for (let x=-89;x<-22;x+=1.75) {
    if (x>-78 && (s>0 || x<-65)) continue
    cyl(lug,M.gunmetal,[x,0,s*5],[x+.55,0,s*5],4.75,12)
  }
  cyl(lug,M.aluminum,[-85,0,s*5],[-78,0,s*5],7.4,6)
  cyl(lug,M.steel,[-79,0,s*5],[-77,0,s*5],8.6,28)
  box(lug,M.brass,[-82,6.6,s*6],[5,.5,2])
  for(let k=0;k<15;k++) {
    const x=-71+3*k
    box(lug,M.gunmetal,[x,14.8+(x+77)*.1,s*10],[.5,.9,k%5===0?7:4])
  }
  // Recessed dark opening with polished lip and hexagonal locking nut.
  bore(12,16,20,M.steel)
  bore(16,17.3,17.8,silver)
  if(s>0) {
    bore(17,29,17.1,M.chrome,6)
    for (let j=0;j<5;j++) bore(29+j*1.2,29.8+j*1.2,12.55,M.steel)
  }
  const tip=s>0?35:19
  bore(16,tip,12.25,M.aluminum)
  bore(tip,tip+.2,10.15,M.gunmetal)
  bore(tip+.2,tip+.28,9.5,M.black)
  const lip = new THREE.Mesh(new THREE.TorusGeometry(10.1,.45,6,32),M.chrome)
  lip.position.z=tip*s
  lug.add(lip)

  // Lift bobbins align with the paddock stand forks. The center bar is
  // 17 mm in diameter with a 14 mm wide seat. V4S-062 and V4S-064.
  const column=(a:number,b:number,r:number,m:THREE.Material,r2=r)=>{
    cyl(g,m,[71,309,s*a],[71,309,s*b],r,32,r2)
  }
  column(142,159,13.5,cast,11)
  column(159,166,9.5,M.steel)
  column(166,171,14,M.aluminum,11)
  column(171,185,8.5,M.gunmetal)
  column(185,189,11,M.aluminum,14)
  column(189,191,13,M.steel)
  bolt(g,[71,309,s*191],[0,0,s],6,M.steel)
  // Cast-in strengthening flutes from the axle caps into the hollow arms.
  const z=(x:number)=>s*(surface+19*THREE.MathUtils.smoothstep(x,20,230))
  patch(g,cast,[[[8,365,z(8)-s*1.5],[34,370,z(34)-s],[87,386,z(87)-s]],
    [[8,364,z(8)+s],[34,368,z(34)+s*4.5],[87,386,z(87)]],
    [[8,359,z(8)-s],[34,365,z(34)-s],[87,385,z(87)-s]]],3)
  patch(g,cast,[[[-13,308,z(0)-s],[23,310,z(23)-s],[57,312,z(57)-s]],
    [[-13,307,z(0)],[23,306,z(23)+s*4],[57,311,z(57)]],
    [[-13,306,z(0)-s],[23,301,z(23)-s],[57,310,z(57)-s]]],3)
}

function chainCover(g:THREE.Group) {
  const cover=assembly(g,'Chain shields')
  // Cutaway in the upper guard exposes the links passing onto the sprocket.
  plate(cover,M.plastic,'Chain guard web',[
    [-78,460],[15,472],[195,491],[291,495],[390,505],[422,490],
    [375,454],[278,467],[227,468],[199,467],[146,447],[120,431],
    [109,455],[15,461],[-71,452]
  ],-140,6,1.25,7,[[192,477],[145,456],[141,458],[147,466],[109,471]])
  patch(cover,M.plastic,[
    [[-77,458,-142],[-77,463,-120],[-73,458,-101]],
    [[11,470,-143],[11,473,-120],[11,470,-102]],
    [[193,489,-144],[193,493,-120],[193,487,-101]],
    [[386,499,-146],[388,503,-120],[390,500,-100]],
    [[571,506,-149],[571,509,-120],[571,507,-100]]
  ],4)
  // The raised polymer cover over the left blade is faceted in two planes.
  const skin=plate(cover,M.plastic,'Heel and drive guard',[
    [277,429],[282,368],[302,343],[370,382],[437,395],[546,439],
    [582,436],[596,492],[563,504],[342,502],[321,486],[287,454]
  ],-179,10,2.4,13)
  const v=skin.geometry.getAttribute('position')
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=v.getY(i)
    const slope=THREE.MathUtils.smoothstep(x,300,587)
    v.setZ(i,v.getZ(i)+25*slope+.04*(430-y))
  }
  skin.geometry.computeVertexNormals()
  patch(cover,M.plastic,[
    [[298,426,-181],[353,421,-184],[436,418,-176],[553,475,-161],[577,488,-159]],
    [[298,426,-184],[353,433,-192],[436,446,-182],[553,495,-167],[577,488,-158]],
    [[298,426,-182],[353,488,-183],[436,493,-176],[553,499,-164],[577,488,-157]]
  ],3)
  for(let k=0;k<3;k++) {
    const x=304+12*k
    tube(cover,M.black,[[x,447,-185],[x+20,479,-186]],2.25,8)
    tube(cover,M.plastic,[[x-1,446,-186],[x+19,478,-187]],1.15,8)
  }
  bolt(cover,[497,453,-172.8],[0,0,-1],5.7,M.black)
  // Small lower shark fin directly below the open casting.
  plate(cover,M.plastic,'Lower chain deflector',[[62,274],[162,277],[162,270],[112,261],[55,242]],-139,7,1,2.5)
  for(const x of [107,144]){
    cyl(cover,M.gunmetal,[x,273,-140],[x,285,-140],6.9,18)
    bolt(cover,[x,272,-140],[0,-1,0],4,M.black)
  }
}

// The crown skins run around the upper front quadrant of the 200/60 rear tire.
// Pinch the tip and ease away from the shoulders to expose the tire's tread.
function hugger(g:THREE.Group) {
  const shell=assembly(g,'Sculpted rear tyre hugger')
  const sections:P[][]=[]
  const edges:[P[],P[]]=[[],[]]
  for(const [degrees,w] of [[16,103],[22,107],[31,107],[40,112],[48,99],[54,78],[63,56],[70,27],[73,9],[73.35,2]]) {
    const a=degrees*Math.PI/180
    const row:P[]=[]
    for(const f of [-1,-.95,-.8,-.58,-.37,0,.37,.58,.8,.95,1]) {
      const z=f*w
      const r=355-47*(z/107)**2-14*(z/107)**8
      row.push([r*cos(a),336+r*sin(a),z])
    }
    sections.push(row)
    edges[0].push(row[0])
    edges[1].push(row[row.length-1])
  }
  patch(shell,M.plastic,sections,3).name='Hugger crown'
  for(const s of [-1,1] as const) {
    tube(shell,M.plastic,edges[s===1 ? 1 : 0],1.9,8)
    patch(shell,M.plastic,[
      [[331,482,87*s],[303,521,90*s],[258,559,88*s],[202,592,95*s],[168,624,73*s]],
      [[307,486,123*s],[277,513,108*s],[247,545,105*s],[220,566,105*s],[183,601,92*s]],
      [[273,491,142*s],[251,510,118*s],[237,531,111*s],[221,556,108*s],[189,593,97*s]],
      [[187,452,136*s],[215,482,125*s],[218,504,117*s],[204,551,105*s],[184,604,91*s]],
    ],4)
    bolt(shell,[253,481,140*s],[0,.95,.32*s],5,M.black)
  }
}

function reservoirDecal(g:THREE.Group) {
  if (typeof document === 'undefined') return
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=256
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle='#11519a'
  ctx.fillRect(0,0,512,135)
  ctx.fillStyle='#ffc352'
  ctx.textAlign='center'
  ctx.font='900 108px Arial, sans-serif'
  ctx.fillText('ÖHLINS',256,109,483)
  ctx.fillStyle='#11519a'
  ctx.font='900 118px Arial, sans-serif'
  ctx.fillText('SV',419,239,160)
  ctx.lineWidth=6
  ctx.strokeStyle='#11519a'
  ctx.strokeRect(4,148,322,102)
  ctx.font='900 40px Arial, sans-serif'
  ctx.fillText('ELECTRONICALLY',164,194,300)
  ctx.fillText('CONTROLLED',164,236,296)
  const tex=new THREE.CanvasTexture(canvas)
  tex.colorSpace=THREE.SRGBColorSpace
  tex.anisotropy=8
  const label=new THREE.MeshStandardMaterial({name:'Reservoir lettering',color:0xffffff,map:tex,
    metalness:.48,roughness:.38,alphaTest:.5,side:THREE.DoubleSide})
  const rows:P[][]=[]
  for(let i=0;i<=8;i++){
    const a=(i/8-.5)*1.29
    rows.push([[25,24.16*sin(a),-24.16*cos(a)],[-30,24.16*sin(a),-24.16*cos(a)]])
  }
  // 'patch' uses u along the row and v=1 at the first row.
  patch(g,label,rows.reverse(),2).name='Öhlins electronic suspension'
}

export function suspension(base=false):THREE.Group {
  const shock=new THREE.Group()
  shock.name=base?'Sachs adjustable monoshock':'Öhlins electronic monoshock'
  const orange=new THREE.MeshStandardMaterial({name:'Spring enamel',color:0xffbe00,metalness:.24,roughness:.28})
  const spring=assembly(shock,'Spring and preload collars')
  spring.position.set(390,349,-32)
  spring.rotation.z=-.325
  const band=(from:number,to:number,r:number,m:THREE.Material,n=30)=>{
    cyl(spring,m,[0,from,0],[0,to,0],r,n)
  }
  band(0,264,14,M.chrome)
  band(46,76,25,M.black)
  band(103,245,26,base?M.aluminum:M.gunmetal)
  band(51,60,42,M.steel)
  band(62,66,37,M.black)
  const top=base?200:180
  band(top,top+9,43,M.steel,12)
  band(top+9,top+18,42,M.aluminum,12)
  band(top+18,231,30,M.aluminum)
  for(let y=top+20;y<227;y+=2.1) band(y,y+1,30.6,M.steel,24)
  band(230,248,34,base?M.aluminum:M.black)
  band(237,254,32,M.aluminum)
  const points=[]
  for(let j=0;j<=96;j++){
    const a=j/96*TAU*5.8
    points.push(new THREE.Vector3(cos(a)*34,68+(top-75)*j/96,sin(a)*34))
  }
  const springWire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),160,6.8,10),orange)
  springWire.name='Spring coil'
  spring.add(springWire)
  // Cantilever and dogbones are mostly concealed. Motion ratio is estimated.
  for(const s of [-1,1] as const) {
    const z=-32+26*s
    plate(shock,M.gunmetal,'Lower rocker',[[368,307],[382,364],[438,340],[466,311]],z,12,1.4,10)
    plate(shock,M.gunmetal,'Upper clevis',[[443,579],[466,625],[538,639],[504,603],[480,575]],z,13,1.5,12)
    cyl(shock,M.steel,[378,325,z],[466,410,z],7.5,18)
    for(const [x,y] of [[469,594],[390,349],[378,324],[446,320]]) {
      cyl(shock,M.gunmetal,[x,y,z-7],[x,y,z+7],14,22)
      bolt(shock,[x,y,z+7*s],[0,0,s],8,M.steel)
    }
  }
  const res=assembly(shock,base?'Sachs gas reservoir':'Öhlins SV gas reservoir')
  res.position.set(425,603,-93)
  res.rotation.z=-.325
  const segment=(a:number,b:number,r:number,m:THREE.Material,r2=r) => {
    cyl(res,m,[a,0,0],[b,0,0],r,48,r2)
  }
  if(base){
    // Ducati MY27 base left profile: slimmer gold canister, a single
    // mechanical compression adjuster and an unmarked silver body.
    segment(-63,30,19,M.gold)
    segment(-64,-63,18,M.brass,19)
    segment(-64.5,-63.9,16.5,M.gunmetal)
    segment(-65,-64.4,13,M.black)
    bolt(res,[-65,0,0],[-1,0,0],5,M.steel)
    segment(30,35,19,M.steel,18)
    segment(35,59,18,M.aluminum)
    cyl(res,M.aluminum,[54,0,58],[54,0,-15],17,32)
    cyl(res,M.steel,[54,0,-15],[54,0,-17],15.8,32)
    cyl(res,M.black,[54,0,-17],[54,0,-18],13.8,32)
    cyl(res,M.brass,[54,0,-18],[54,0,-21],12.5,6)
    cyl(res,M.steel,[54,0,-21],[54,0,-22],5,24)
    box(res,M.gunmetal,[54,0,-22],[8,1.2,.5])
    return shock
  }
  // V4S-067: gold bladder reservoir, two remote valves and rubber leads.
  segment(-42,36,24,M.gold)
  segment(-44,-41.95,23,M.brass,24.2)
  segment(-44.25,-44.05,20.4,M.gold)
  segment(-44.7,-44.18,16,M.brass)
  bolt(res,[-44.8,0,0],[-1,0,0],5,M.chrome)
  segment(29,33,24.4,M.brass)
  segment(33,53,23.8,M.gold)
  segment(49,78,25,M.gunmetal)
  cyl(res,M.gunmetal,[70,0,0],[70,0,57],22,32)
  for(const s of [-1,1] as const) {
    const y=14.2*s
    const valve=(a:number,b:number,r:number,m:THREE.Material)=>cyl(res,m,[65,y,a],[65,y,b],r,26)
    valve(-10,-27,14,M.aluminum)
    valve(-27,-28,14,M.chrome)
    valve(-28,-28.6,12.8,M.gunmetal)
    valve(-28.6,-37,5,M.rubber)
    valve(-36.2,-37.6,5.5,s>0?orange:M.aluminum)
    tube(res,M.rubber,[[65,y,-37],[63,y,-41],[55,y+3,-43],[33,y+16,-42],[23,39,-31],[35,48,-20],[49,55,6]],2.2,8)
  }
  box(res,M.black,[36,41,-31],[19,7,13],1.8)
  reservoirDecal(res)
  return shock
}

export function swingarm():THREE.Group {
  const g=new THREE.Group()
  g.name='Hollow swingarm'
  const cast=new THREE.MeshStandardMaterial({name:'Satin graphite casting',color:0x343539,roughness:.47,metalness:.57,side:THREE.DoubleSide})
  const shaft=cyl(g,M.steel,[0,336,-151],[0,336,144],14,36)
  shaft.name='Rear spindle'
  cyl(g,M.gunmetal,[0,336,-143],[0,336,-122],22,36)
  cyl(g,M.gunmetal,[0,336,93],[0,336,120],20,36)
  for (const s of [-1,1] as const) {
    const side=assembly(g,s===1?'Brake side':'Chain side')
    arm(side,s,cast)
    axle(side,s,cast)
    cyl(side,cast,[595,420,93*s],[595,420,145*s],26,48)
    cyl(side,M.black,[595,420,145*s],[595,420,147*s],16,40)
  }
  // The spring passes through the bridge. The shorter left flange runs
  // between the two spans of chain on the sprocket side.
  const bridge=assembly(g,'Shock clearance and pivot bridge')
  box(bridge,cast,[354,393,16],[24,130,244],10).rotation.z=-.10
  box(bridge,cast,[355,393,-116],[24,108,56],9).rotation.z=-.10
  box(bridge,cast,[427,439,75],[148,72,124],14).rotation.z=.05
  box(bridge,cast,[423,409,-114],[142,64,60],10).rotation.z=.05
  box(bridge,cast,[492,418,0],[31,61,255],12)
  for(const z of [124,132]) {
    tube(g,M.rubber,[[112,294,z],[186,286,z],[296,285,z],[350,296,z],[384,332,z+5],[435,355,z+13],[504,376,z+21],[562,365,z+26]],z===124?2:3.35,8)
  }
  hugger(g)
  chainCover(g)
  return g
}
