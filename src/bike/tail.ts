import * as THREE from 'three'
import { M, ball, bolt, box, cyl, tube } from './kit'
import type { Paint } from './paint'
import type { Finish } from './finishes'

type P = [number, number, number]
type YZ = [number, number]
const sides = [-1, 1] as const

// Profiles run clockwise from top centre looking toward the headstock.
// Distances in the profiles and UV repeat scale are millimetres.
function ring(x: number, half: YZ[]): P[] {
  return [...half.map(([y,z]):P=>[x,y,z]),
    ...half.slice(1,-1).reverse().map(([y,z]):P=>[x,y,-z])]
}

function loft(g: THREE.Group, name: string, mat: THREE.Material, rows: P[][], n=3, m=4) {
  const a = n * rows[0].length, b = m * (rows.length - 1)
  const surface = rows.map(row => new THREE.CatmullRomCurve3(
    row.map(v => new THREE.Vector3(...v)), true).getPoints(a))
  const points: THREE.Vector3[] = []
  const uv: number[] = [], indices: number[] = []
  for (let i = 0; i < a; i++) {
    const strip = new THREE.CatmullRomCurve3(surface.map(s => s[i])).getPoints(b)
    for (let j = 0; j <= b; j++) {
      const p = strip[j]
      const first = points.length
      points.push(p)
      // Unwrap by arc length with the discontinuity beneath the seat.
      const previous = first-b-1
      const dist = !i ? 0 : Math.abs(uv[2*previous])+p.distanceTo(points[previous])/150
      uv.push(i>a/2 ? -uv[2*((a-i)*(b+1)+j)] : dist,p.x/150)
      if (j < b) {
        const next = (i+1)%a * (b+1) + j
        indices.push(first,next,first+1, first+1,next,next+1)
      }
    }
  }
  // Caps live on their own vertices so their normals don't roll onto the skin.
  for (const j of [0,b]) {
    const loop = surface[j ? surface.length-1 : 0].slice(0,a)
      .map(p=>new THREE.Vector3(Math.fround(p.x),Math.fround(p.y),Math.fround(p.z)))
    // Lamp sections run laterally. Triangulate in the broadest view so
    // their ends close as well as the longitudinal parts of the body.
    const projected = [
      loop.map(p=>new THREE.Vector2(p.z,p.y)),
      loop.map(p=>new THREE.Vector2(p.x,p.y)),
      loop.map(p=>new THREE.Vector2(p.z,p.x)),
    ].sort((a,b)=>Math.abs(THREE.ShapeUtils.area(b))-Math.abs(THREE.ShapeUtils.area(a)))[0]
    // Only emit referenced points. Earcut elides collinear samples on
    // the flat underside of the tray, which would leave zero normals.
    const used:number[]=[]
    const corner=(i:number) => {
      if(used[i]===undefined){
        used[i]=points.length
        points.push(loop[i])
        uv.push(projected[i].x/150,projected[i].y/150)
      }
      return used[i]
    }
    const reverse = THREE.ShapeUtils.isClockWise(projected) === !!j
    const triangles = THREE.ShapeUtils.triangulateShape(projected, [])
    for (const [i,u,v] of triangles) {
      if (reverse) indices.push(corner(i),corner(v),corner(u))
      else indices.push(corner(i),corner(u),corner(v))
    }
  }
  const geom = new THREE.BufferGeometry().setFromPoints(points)
  geom.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  const mesh = new THREE.Mesh(geom, mat)
  mesh.name = name
  g.add(mesh)
  return mesh
}

function group(g:THREE.Group, name:string) {
  const part = new THREE.Group()
  part.name = name
  g.add(part)
  return part
}

function suede() {
  // Deterministic microfibre normal tile, about two tufts per mm.
  const size=256
  const pixels=new Uint8Array(size*size*4)
  let seed=12983
  const jitter=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>24)-128
  for(let i=0;i<pixels.length;i+=4) {
    const x=Math.round((jitter()+jitter())*.115), y=Math.round((jitter()+jitter())*.115)
    pixels[i]=128+x
    pixels[i+1]=128+y
    pixels[i+2]=128+Math.round(Math.sqrt(127*127-x*x-y*y))
    pixels[i+3]=255
  }
  const grain=new THREE.DataTexture(pixels,size,size)
  grain.name='Saddle • short pile'
  grain.wrapS=grain.wrapT=THREE.RepeatWrapping
  grain.magFilter=THREE.LinearFilter
  grain.minFilter=THREE.LinearMipmapLinearFilter
  grain.generateMipmaps=true
  grain.needsUpdate=true
  const cloth=M.seat.clone()
  cloth.normalMap=grain
  return cloth
}

function saddle(g: THREE.Group) {
  // V4S-057. The seat rolls tightly over the outer edges. The deepest
  // part of the cushion sinks into the narrow bend just ahead of its wings.
  const pad = (x:number,top:number,w:number,bottom:number) => {
    const d = (top-bottom)
    return ring(x, [[top,0],[top-.035*d,.45*w],[top-.15*d,.76*w],
      [top-.29*d,.89*w],[top-.48*d,.96*w],[top-.82*d,w],[bottom+3,.983*w],
      [bottom,.94*w],[bottom-.6,.8*w],[bottom-1,0]])
  }
  loft(g,'Single seat • contoured upholstery',suede(),[
    pad(224,871,39,842),pad(236,883,78,833),pad(252,892,111,829),
    pad(268,891,129,824),pad(290,880,140,815),pad(315,866,143,805),
    pad(353,857,138,790),pad(414,852,120,765),pad(471,850,100,744),
    pad(493,850,95,742),pad(551,852,88,762),pad(574,849,81,773),
    pad(585,824,73,780),pad(592,803,48,787)
  ],4,5)

  // Pressed centre insert with raised edging and shallow V4 mark.
  const tab = (x:number,t:number,w:number) => ring(x,[
    [t,0],[t-.43,w*.78],[t+.3,w*.91],[t+.56,w*.964],[t-.04,w],[t-6,w],[t-6,0]])
  loft(g,'Seat centre • debossed panel',M.rubber,[
    tab(242,881,20),tab(254,893,30),tab(268,892.2,32),
    tab(290,881.1,30),tab(315,867.1,26),tab(350,859,22),
    tab(367,856,19),tab(373,855,15),tab(375,854.8,10)
  ],3,4)
  const mark = new THREE.MeshStandardMaterial({name:'Seat • pressed mark',color:0x141416,roughness:.62})
  // Each raised stroke follows the incline of the seat.
  const stroke = (x:number,z:number,X:number,Z:number) => {
    const height = (v:number) => 867.48-(v-315)*.3
    cyl(g,mark,[x,height(x),-z],[X,height(X),-Z],1.1,8)
  }
  stroke(313,-14,325,-10)
  stroke(325,-10,313,-1)
  stroke(313,11,325,8)
  stroke(313,9,321,0)
  stroke(321,0,321,12)
}

// The rim profile of the tray flares to a crisp edge just outside the
// upholstery then folds inward. Lower shoulder matches the black subframe.
const tailColor = (f:Finish) => f.id==='performance' ? '#111319' : f.color

function underSeat(g:THREE.Group,paint:Paint) {
  const section = (x:number,top:number,w:number,y:number,z:number,drop:number,
    peak=top,inner=w*.63) =>
    ring(x,[
      [peak-3,0],[peak-1,inner*.72],[peak,inner*.96],[peak-1,inner+1],
      [top+(peak-top)*.44,inner*.62+(w-3)*.38],[top+.5,w*.946],
      [top-.3,w*.987],[top-3,w],[top-6,w-3],
      [y+drop,z+11],[y+4,z+2],[y,z],[y-1,z*.52],[y-1,0]
    ])
  // The same skin folds up from the seat edge to meet the tank.
  const waist=paint.panel('Seat surround',1024,256,(c,f)=>{
    c.fillStyle=tailColor(f)
    c.fillRect(0,0,1024,256)
    if(f.id!=='corse') return
    // Continue the white tank panel under the saddle. Measure the stripe
    // from the raised outer edge of the seat surround, above the vents.
    c.setTransform(4,0,0,-2,-480*4,830*2)
    c.fillStyle='#ededf0'
    c.fill(new Path2D('M483 749 L713 729 V838 H483Z'))
    c.fillStyle=f.color
    c.fill(new Path2D('M609 814 L623 791 L702 765 L706 784 Z'))
  })
  const surround=loft(g,'Tail skin • seat surround',waist,[
    section(53,929,48,912,35,6),section(75,919,85,896,42,10),
    section(106,902,114,866,47,13),section(143,887,126,827,62,16),
    section(181,866,136,801,76,27),section(212,852,144,792,84,25),
    section(247,837,150,777,96,26),section(290,820,153,757,106,25),
    section(320,808,152,744,111,23),section(377,786,144,720,121,15),
    section(432,763,140,698,128,13),section(488,746,138,687,127,11),
    section(511,751,138,687,124,12),section(545,761,140,697,122,10,767,83),
    section(569,766,143,705,122,9,782,87),section(586,768,145,714,125,10,805,91),
    section(603,769,147,721,127,11,815,95),section(650,767,151,724,133,13,804,114),
    section(690,756,136,733,113,7,789,120),section(710,751,128,737,83,5,782,114)
  ],3,4)
  const {position,uv}=surround.geometry.attributes
  for(let i=0;i<position.count;i++) {
    uv.setXY(i,(position.getX(i)-480)/256,(position.getY(i)-702)/128)
  }
  // Small black relieved slots beneath the shoulders of the fairing.
  for (const s of sides) {
    const line:P[] = [[488,730,136*s],[499,728,137*s],[515,727,139*s],
      [533,729,141*s],[558,730,145*s]]
    const rows = line.map(([x,y,z],i) => {
      const d = [1,5,8.8,6,1][i]
      return ring(x,[[y+d,0],[y,2],[y-d,0]]).map(([u,v,w]):P=>[u,v,w+z-s*4.5])
    })
    loft(g,'Inset • tail waist',M.black,rows)
    vent(g,s)
  }
}

function vent(g:THREE.Group,sign:number) {
  // Two pressed-in honeycomb screens on the sloping undertray (V4S-059).
  const part=group(g,'Undertray • mesh')
  part.position.set(229,823.2,120*sign)
  const normal=new THREE.Vector3(-.56,-1,.65*sign).normalize()
  const axis=new THREE.Vector3(1,-.56,0).normalize()
  part.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    axis,normal,new THREE.Vector3().crossVectors(axis,normal)))
  box(part,M.black,[0,-.3,0],[16,4,36],1.9)
  const r=2.46
  for(let i=-1;i<=1;i++)for(let j=-3;j<=3;j++){
    const x=r*1.5*i, z=Math.sqrt(3)*r*(j+.5*Math.abs(i))
    if(z>13)continue
    cyl(part,M.gunmetal,[x,1.5,z],[x,1.91,z],r,6).rotateY(Math.PI/6)
    cyl(part,M.black,[x,1.9,z],[x,2,z],r*.84,6).rotateY(Math.PI/6)
  }
}

function tray(g:THREE.Group,material:THREE.Material) {
  // V4S-060 and 010 show the same ribbed red tray with both exhausts.
  const rib = (x:number,t:number,y:number,w:number) => ring(x,[
    [t,0],[t-2,w*.75],[t-7,w],[y+12,w*.91],[y+5,w*.86],
    [y+1,w*.76],[y,w*.67],[y,0]
  ])
  loft(g,'Ribbed underseat tray',material,[
    rib(231,779,766,51),rib(247,784,750,72),rib(279,779,720,82),
    rib(314,755,690,85),rib(357,732,652,86),rib(380,710,641,85),
    rib(413,699,637,75),rib(438,698,640,66),rib(451,690,655,42)
  ])
  for(let i=0;i<7;i++) {
    const x = 263+15*i
    const y = 734.7-.872*(x-263)
    const bar=box(g,material,[x,y,0],[7,5,99+4*Math.sin(i/6*Math.PI)],2.2)
    bar.rotation.z=-.725
  }

  const spine = (x:number,y:number,w:number,t:number) => ring(x,[
    [t,0],[t-3,w*.76],[t-7,w],[y+4,w],[y,w-5],[y-1,0]])
  loft(g,'Tail tunnel • centreline',M.black,[
    spine(-46,1016,9,1023),spine(-39,1003,14,1023),
    spine(-9,974,17,1024),spine(31,932,32,1023),
    spine(55,905,45,1017),spine(96,871,49,1010),
    spine(156,810,53,983),spine(203,781,61,902),
    spine(243,755,68,847),spine(271,747,72,810)
  ],3,4)
  const cover=group(g,'Tail tunnel • carrier mounting face')
  cover.position.set(123,844,0)
  cover.rotation.z=-Math.PI/4
  box(cover,M.plastic,[0,0,0],[147,7,76],3.2)
  box(cover,M.black,[0,-3,0],[138,3.7,68],1.7)
  for(const s of sides) {
    for (const u of [-44,48]) {
      cyl(cover,M.plastic,[u,-4,s*23],[u,-6,s*23],7,20)
      bolt(cover,[u,-5,s*23],[0,-1,0],4,M.gunmetal)
    }
  }
  for (const u of [-44,-21,2,25]) box(cover,M.plastic,[u,-5,0],[15,3,19],1.45)
}

// Swept perimeter folds of V4S-057 and V4S-059. The void between each
// fold and the seat tray is open to daylight under its lamp.
const shell:P[][] = [
  [[-50,1025,0],[-43,1024,18],[-21,1015,53],[23,987,102],[54,970,121],[61,965,124],[66,959,124],[110,898,126],[122,882,128],[126,880,127],[131,877,119]],
  [[-42,1027,0],[-36,1026,18],[-10,1016,56],[39,985,109],[69,968,129],[76,962,131],[82,956,131],[121,895,132],[133,878,135],[137,876,132],[140,873,118]],
  [[-16,1029,0],[-11,1028,17],[21,1017,61],[80,984,124],[103,962,145],[110,956,146],[116,948,146],[153,878,145],[164,866,145],[166,864,142],[168,861,124]],
  [[19,1029,21],[26,1028,39],[50,1018,70],[115,978,138],[139,954,157],[145,946,159],[150,937,159],[192,861,157],[199,851,156],[201,849,153],[202,846,133]],
  [[70,1024,43],[80,1022,56],[101,1009,89],[153,970,148],[174,942,167],[180,933,169],[185,926,169],[225,846,168],[233,836,167],[234,834,164],[236,830,141]],
  [[120,1016,50],[127,1012,60],[142,998,90],[183,956,146],[205,923,166],[211,913,169],[216,906,169],[247,840,171],[252,830,170],[253,828,167],[255,825,146]],
  [[145,1004,49],[149,1001,56],[160,987,77],[197,942,130],[219,906,152],[226,896,156],[231,889,157],[256,839,165],[259,833,163],[260,830,158],[261,828,146]],
  [[151,992,46],[155,988,51],[173,964,72],[211,916,118],[229,889,138],[236,880,141],[240,873,144],[257,841,153],[259,838,152],[260,836,146],[261,836,142]],
]

function cowl(g:THREE.Group,paint:Paint,material:THREE.Material) {
  // The DC04 twin white streaks follow the curved return of the tail
  // lamp. DP04 has a red tip and a small outlined V4 on either side.
  const graphics=paint.panel('Solo cowl',1024,1024,(c,f)=>{
    c.fillStyle=tailColor(f)
    c.fillRect(0,0,1024,1024)
    for(const sign of sides){
      c.setTransform(4,0,0,3*sign,224,512)
      if(f.id==='corse'){
        c.fillStyle='#ededf0'
        c.fill(new Path2D('M-38 14 L80 44 Q126 56 135 68 L162 106 Q70 85 -38 14 Z'))
        c.fill(new Path2D('M-21 12 L80 34 Q97 37 107 46 Z'))
      } else if(f.id==='performance'){
        c.fillStyle='#e5090e'
        c.fill(new Path2D('M-56 0 H6 L62 88 L-56 110 Z'))
        c.transform(sign,.34*sign,-.23,1,124-27*sign,78-9*sign)
        c.strokeStyle='#ededf0'
        c.lineWidth=1.2
        c.stroke(new Path2D('M0 0 H7 L16 8 L25 0 H32 L19 12 H13 Z M23 7 L37 0 H47 V7 H51 V10 H47 V12 H41 V10 H23 Z M32 7 H41 V3 Z'))
      }
    }
  })
  // Return the lip under the panel to give even the trailing edge depth.
  for (const sign of sides) {
    const wing = shell.map(row=>{
      const skin = row.map(([x,y,z]):P => [x,y,z*sign])
      const wall = row.map(([x,y,z],i):P => {
        const side = i>5 && i<10
        return [x+1.8,y-(side?1:3.4),(z-(side?4:0))*sign]
      }).reverse()
      const profile = skin.concat(wall)
      return sign>0 ? profile : profile.reverse()
    })
    const panel=loft(g,'Solo cowl • swept air channel',graphics,wing,3,5)
    const {position,uv}=panel.geometry.attributes
    for(let i=0;i<position.count;i++) {
      // Oblique projection wraps over the top edge instead of stretching
      // the mark along the flat crown. Clamp beyond the painted area.
      const q=1029-position.getY(i)+.28*Math.abs(position.getZ(i))
      uv.setXY(i,(position.getX(i)+56)/256,.5-sign*q*3/1024)
    }

    // Two stiffeners inside each air channel. They blend into the lower
    // panel and meet the inner wall well above the folded outer lip.
    for(const [x,y,inner,outer] of [[176,869,108,149],[219,851,122,163]]) {
      cyl(g,material,[x,y-5,inner*sign],[x+1,y+4,outer*sign],5,14,6)
    }
  }

  // Central dark spine and separate contoured stop for the rider.
  const crown=(x:number,y:number,w:number,d:number)=>ring(x,[
    [y,0],[y-.8,w*.63],[y-1.8,w*.93],[y-5,w],[d+4,w*.88],[d,w*.75],[d,0]
  ])
  loft(g,'Cowl insert',M.plastic,[
    crown(-12,1026,17,998), crown(19,1028,36,988),crown(58,1024,54,974),
    crown(110,1016,58,945),crown(148,1007,56,921),crown(181,993,54,891),
    crown(193,967,52,881),crown(215,933,49,870),crown(232,916,43,861),
    crown(255,894,37,840),crown(266,879,30,836)
  ])
  const back = (x:number,y:number,w:number,h:number) => ring(x,[
    [y,0],[y-1,w*.63],[y-6,w*.78],[y-23,w],[y-34,w*.98],
    [h+3,w*.75],[h,w*.63],[h,0]
  ])
  loft(g,'Rider back pad • hexagon',M.rubber,[
    back(153,1003,51,940),back(171,1002,52,937),back(196,996,51,932),
    back(210,991,49,931),back(216,986,47,931),back(219,983,43,933),
  ],3,3)
  // Satin seat lock seated in a dark rubber escutcheon, inclined forward.
  const lock = group(g,'Seat lock')
  lock.position.set(234,914,0)
  lock.rotation.z=-.714
  cyl(lock,M.black,[0,-12,0],[0,4,0],17,32)
  cyl(lock,M.gunmetal,[0,4,0],[0,5,0],13.8,32)
  cyl(lock,M.steel,[0,5,0],[0,6.1,0],10.7,32)
  box(lock,M.black, [0,6.3,0],[12,.7,2.6],.34)
}

// D is distance down the raked lamp face, H relief towards the viewer.
// Each light bends around the edge of the cowl, with a clear window below.
function tailLights(g: THREE.Group) {
  const glass = new THREE.MeshPhysicalMaterial({
    name:'Tail • red lens',color:0x57020a, clearcoat:.92, clearcoatRoughness:.13, roughness:.23,
    metalness:.15, emissive:0x2e0000, emissiveIntensity:.4,
  })
  const ruby = new THREE.MeshPhysicalMaterial({
    name:'Tail • running light',color:0xb40709,clearcoat:1,roughness:.2,metalness:.17,emissive:0x8a0002,emissiveIntensity:.58
  })
  const prism = new THREE.MeshStandardMaterial({
    name:'Tail • microprism',color:0xea2015,metalness:.67,roughness:.16
  })
  for(const sign of sides) {
    const lamp = group(g,'Rear lamp • '+(sign>0?'right':'left'))
    const pt=(z:number,d:number,h:number=0):P=>[
      -38 + z*(.38+.00395*z)+.74*d-.81*h,1013-z*(.34+.001*z)-.83*d-.56*h,z*sign
    ]
    const housing = (name:string,mat:THREE.Material,h:number,shift:number) => {
      const ribs = [[11,6,73],[15,2,76],[23,1,73],[32,1,51],[42,1,50],
        [77,1,50],[93,1,52],[104,2,67],[111,4,73],[115,10,74],[119,18,67]]
      // Swept from centreline toward the outside with the long black return.
      const sections = ribs.map(([z,top,bottom],i) => {
        const a = top+shift, b = bottom-shift
        const u = z+shift*(1-2*i/(ribs.length-1))
        const returnDepth = shift<0 ? Math.min(18,z*.68, (120-z)*1.9) : 0
        const row = [
          pt(u,a,h-2),pt(u,a+2,h),pt(u,a+6,h+.5),
          pt(u,b-5,h+.2),pt(u,b-1,h),pt(u,b,h-2),
          pt(u,b-2,h-10),pt(u,b-8,h-11),
          pt(u,a+6-returnDepth,h-13),pt(u,a+1-returnDepth,h-10)
        ]
        return sign < 0 ? row.reverse() : row
      })
      // Positive d by positive z points toward the rear.
      loft(lamp,name,mat,sections,2,3)
    }
    housing('Lamp base',M.blackPaint,1,-2)
    housing('Tinted cover',glass,2,2)
    const lensGuide:P[] = [[22,69,3],[20,47,3.7],[20,19,3.7],[23,13,3.7],
      [31,12,3.7],[65,12,3.7],[96,13,3.7],[105,20,3.7],[109,37,3.7],[109,68,3]]
    const path = lensGuide.map(([z,d,h])=>pt(z,d,h))
    tube(lamp,ruby,path,4.7,10)
    for(const p of [path[0],path[path.length-1]]) ball(lamp,ruby,p,[4.69,4.69,4.69],10)
    // Main strip with segmented reflectors below the guide.
    const recess = (d:number,h:number):P[]=>[32,43,62,82,95].map(z=>pt(z,d,h))
    tube(lamp,M.black,recess(35,2.2),7.3,10)
    tube(lamp,glass,recess(35,4.9),5.7,10)
    for(let j=0;j<16;j++) {
      const z=35+3.9*j
      cyl(lamp,prism,pt(z,32,10.1),pt(z-1.3,38,10.1),.91,5)
    }
    for(const d of [12,17]) {
      cyl(lamp,M.blackPaint,pt(84,d,7.1),pt(86,d,7.1),1.87,7)
    }
  }
}

function indicators(g: THREE.Group) {
  const lens = new THREE.MeshPhysicalMaterial({
    name:'Indicator • smoke',color:0x656568,metalness:.43,roughness:.19,clearcoat:.93
  })
  const diode = new THREE.MeshStandardMaterial({
    name:'Indicator • amber',color:0xbb6224,metalness:.36,roughness:.27
  })
  for (const sign of sides) {
    const light=group(g,'Turn signal • '+(sign>0?'right':'left'))
    const stalk=(z:number):P => [-124,893,z*sign]
    cyl(light,M.black,stalk(34),stalk(57),12,16,9)
    cyl(light,M.rubber,stalk(54),stalk(85),10,16,7.4)
    for(let i=0;i<3;i++) cyl(light,M.rubber,stalk(57+4*i),stalk(59+4*i),10.8,16)
    const sections = [
      [78,11,8],[88,16,11],[109,15,11],[138,10,8],[155,6,4],[159,3,2]
    ]
    const body = (z:number,r:number,h:number) => {
      const x = -124-(z-90)*.14
      const y = 893+(z-90)*.065
      const row:P[] = [[x,y+h,z],[x-r*.86,y+h*.75,z],[x-r,y,z],[x-r*.86,y-h*.78,z],
        [x,y-h,z],[x+r*.68,y-h*.64,z],[x+r,y,z],[x+r*.78,y+h*.68,z]]
      return row.map(([u,v,w]):P=>[u,v,w*sign])
    }
    const sweep = (rows:P[][]) => sign<0 ? rows.reverse() : rows
    loft(light,'Indicator shell',M.black,sweep(sections.map(([z,r,h])=>body(z,r,h))),2,3)
    loft(light,'Smoked lens',lens,sweep(sections.map(([z,r,h],i) => {
      const dz = i===0 ? 3 : i===sections.length-1 ? -2 : 0
      return body(z+dz,r*.43,h*.89).map(([a,b,c]):P=>[a-r*.72,b,c])
    })),2,3)
    for(const z of [96,101,106,111,116,121,126,131]) {
      const p:P = [-142.1-(z-96)*.04,893+(z-90)*.065,z*sign]
      cyl(light,diode,p,[p[0]-1,p[1],p[2]],1.8,8)
    }
  }
}

// The rear plate carrier, lamps and wiring all detach together on a race
// conversion. The body retains its common mounting pad beneath the lights.
export function plate(): THREE.Group {
  const carrier = new THREE.Group()
  carrier.name='US road equipment • rear'
  const strut=group(carrier,'Undertray extension')
  const arm = (x:number,top:number,base:number,w:number) => ring(x,[
    [top,0],[top-.5,w*.71],[top-3,w],[base+7,w*.88],[base+2,w*.74],
    [base,w*.6],[base,0]
  ])
  loft(strut,'Carrier • upper fork',M.plastic,[
    arm(-183,923,916,22),arm(-171,930,896,39),arm(-158,933,868,43),
    arm(-143,933,851,44),arm(-126,931,848,42),arm(-112,928,857,40),
    arm(-95,922,875,34),arm(-68,916,883,26),arm(-36,914,886,23),
    arm(23,915,883,23),arm(48,918,879,26),arm(65,925,874,30),
    arm(81,914,865,33),arm(124,866,841,37),arm(147,833,827,30)
  ],3,3)
  for (const s of sides) {
    tube(strut,M.black,[[-117,882,s*33],[-85,889,s*26],[-42,893,s*20],
      [45,890,s*22],[79,877,s*28],[122,851,s*32]],3.5,7)
    bolt(strut,[-147,909,s*43],[0,0,s],5,M.black)
  }
  indicators(carrier)

  // V4S-003 shows an empty bracket. The elongated mounting slots are
  // physically open, with a separate retroreflector below the plate.
  const frame=group(carrier,'Registration bracket')
  frame.position.set(-205,790,0)
  frame.rotation.z=-.486
  box(frame,M.plastic,[0,3,0],[12,157,47],5)
  for (const s of sides) {
    const stay = box(frame,M.black,[0,0,s*32],[8,145,9],3.8)
    stay.rotation.x=s*.21
    for (const row of [-41,49]) {
      box(frame,M.plastic,[-3,row-6,s*43],[9,7,58],3.2)
      box(frame,M.plastic,[-3,row+6,s*43],[9,7,58],3.2)
      box(frame,M.plastic,[-3,row,s*72],[9,18,8],3.2)
      box(frame,M.plastic,[-3,row,s*44],[9,17,6],2.8)
      cyl(frame,M.gunmetal,[-9,row,s*61],[-6,row,s*61],7.6,18)
      bolt(frame,[-9.4,row,s*61],[-1,0,0],5,M.steel)
    }
  }
  box(frame,M.black,[0,-83,0],[14,28,40],5.6)
  box(frame,M.black,[-8,-92,0],[10,24,82],4.3)
  const reflector = new THREE.MeshPhysicalMaterial({
    name:'Reflector • ruby',color:0x8e0006,roughness:.3,metalness:.38,clearcoat:.9
  })
  box(frame,reflector,[-13,-92,0],[7,18,74],3)
  for(let i=-15;i<=15;i++) {
    cyl(frame,reflector,[-16.3,-98,i*2.2],[-16.3,-86,i*2.2+1],.55,5)
  }
  box(frame,M.plastic,[0,86,0],[20,27,73],5)
  box(frame,M.black,[-15,91,0],[29,21,64],6)
  box(frame,M.white,[-18,81,0],[14,2.5,45],1.2)
  for (const s of sides) bolt(frame,[-29,90,s*23],[-1,0,0],3,M.gunmetal)
  return carrier
}

export function tail(paint:Paint): THREE.Group {
  const assembly=new THREE.Group()
  assembly.name='Solo tail'
  const material=paint.solid('Undertray and cowl returns',tailColor)
  underSeat(group(assembly,'Tail fairings'),paint)
  tray(group(assembly,'Undertray'),material)
  saddle(group(assembly,'Rider saddle'))
  cowl(group(assembly,'Cowl and stop'),paint,material)
  tailLights(group(assembly,'Twin tail lamps'))
  return assembly
}
