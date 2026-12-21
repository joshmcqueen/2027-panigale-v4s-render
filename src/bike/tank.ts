import * as THREE from 'three'
import { M, box, cyl, patch } from './kit'
import type { Paint } from './paint'

type XYZ = [number, number, number]
type Point = (u: number, v: number) => THREE.Vector3
const { Vector3, MathUtils } = THREE

// A half net in mm. Rows run from the seat to the steering head, columns
// from the top centreline across the tank shoulder and into the knee recess.
// The longitudinal rails turn down at the saddle and forward at the recess.
// Shape cues: 003, 007, 034, 055 and 073. Hidden returns are approximate.
const net: XYZ[][] = [
  [[565,777,0],[567,778,39],[574,780,65],[586,778,86],[602,777,102],[620,771,109],[634,765,113],[651,757,115],[669,750,119],[682,742,123],[688,738,118],[689,736,103]],
  [[566,816,0],[569,815,41],[580,815,68],[595,812,88],[611,806,103],[630,798,115],[646,791,120],[661,781,124],[678,769,126],[692,760,126],[695,756,118],[696,755,100]],
  [[580,862,0],[584,863,44],[594,859,70],[607,856,95],[624,855,111],[638,854,122],[650,849,125],[669,829,128],[688,804,130],[701,788,134],[706,775,130],[707,768,109]],
  [[595,907,0],[598,908,48],[608,905,79],[622,902,105],[640,902,126],[657,903,137],[670,897,139],[690,859,132],[702,817,131],[706,793,134],[711,780,132],[712,775,114]],
  [[616,932,0],[617,933,49],[628,928,87],[641,926,116],[660,925,141],[680,925,156],[696,918,160],[711,871,138],[721,820,131],[725,794,134],[727,781,133],[730,776,115]],
  [[648,947,0],[651,947,51],[665,942,92],[681,937,132],[701,935,157],[723,935,174],[735,929,173],[743,878,143],[746,826,132],[748,797,134],[751,781,133],[754,776,119]],
  [[696,959,0],[698,959,51],[712,954,96],[731,947,137],[750,937,168],[768,929,185],[779,918,179],[782,876,148],[779,827,135],[777,798,135],[778,781,135],[778,776,120]],
  [[748,967,0],[752,967,51],[764,961,98],[777,950,140],[793,938,171],[812,918,188],[824,905,182],[830,864,155],[817,820,141],[811,796,137],[809,782,137],[808,774,121]],
  [[786,971,0],[788,971,51],[803,963,99],[824,947,143],[838,932,173],[855,910,187],[870,890,185],[883,848,172],[851,800,155],[841,762,148],[844,742,143],[843,739,118]],
  [[820,973,0],[823,973,52],[838,964,99],[869,946,142],[897,927,169],[910,906,181],[920,884,180],[916,846,172],[898,809,160],[874,763,152],[868,750,142],[866,748,118]],
  [[853,972,0],[853,970,55],[882,964,100],[942,941,136],[965,923,159],[971,907,169],[967,888,170],[954,858,165],[931,822,158],[914,787,149],[907,776,139],[905,773,115]],
  [[877,969,0],[875,969,58],[926,953,102],[1004,926,137],[1025,911,152],[1028,895,158],[1017,880,157],[1005,858,152],[984,836,148],[975,819,142],[973,813,136],[973,809,109]],
  [[903,964,0],[902,965,66],[963,945,106],[1029,924,135],[1051,900,142],[1053,891,145],[1044,874,146],[1032,858,145],[1018,841,141],[1010,831,138],[1005,822,129],[1004,818,103]],
  [[961,956,0],[961,958,70],[1009,930,101],[1053,911,125],[1070,892,131],[1076,882,133],[1073,867,134],[1065,854,132],[1058,844,126],[1050,838,120],[1042,832,110],[1040,825,97]],
  [[1023,943,0],[1027,946,65],[1057,918,88],[1079,904,105],[1095,883,109],[1096,869,109],[1092,857,106],[1086,848,103],[1075,841,101],[1065,836,97],[1059,830,94],[1058,824,83]],
  [[1074,923,0],[1077,926,58],[1084,906,76],[1097,886,85],[1104,870,87],[1105,856,85],[1099,845,81],[1090,839,77],[1082,833,71],[1077,828,66],[1071,819,65],[1067,814,62]],
  [[1098,898,0],[1100,895,48],[1107,880,62],[1111,861,66],[1111,845,64],[1108,836,59],[1101,833,57],[1096,829,51],[1090,823,48],[1083,816,45],[1079,811,42],[1075,807,40]],
  [[1094,863,0],[1094,858,34],[1095,846,43],[1093,832,43],[1091,828,43],[1088,824,40],[1084,819,37],[1079,815,34],[1074,811,31],[1070,806,28],[1066,803,26],[1060,800,24]],
  [[1066,821,0],[1066,819,20],[1069,813,27],[1071,809,27],[1072,806,26],[1071,802,24],[1068,800,22],[1065,799,20],[1061,797,18],[1057,795,16],[1054,793,14],[1050,792,12]]
]

// Uniform cubic B-spline basis for continuous reflections across sections.
function weights(t: number) {
  const a = 1-t
  return [a*a*a/6, (4-6*t*t+3*t*t*t)/6, (4-6*a*a+3*a*a*a)/6, t*t*t/6]
}

const fuelX = 822

const shell: Point = (u, v) => {
  const i = Math.floor(u), j = Math.floor(v)
  const wu = weights(u-i), wv = weights(v-j)
  const p = new Vector3()
  for (let a = 0; a < 4; a++) {
    const row = net[MathUtils.clamp(i+a-1, 0, net.length-1)]
    for (let b = 0; b < 4; b++) {
      const k = j+b-1
      const [x,y,z] = row[Math.min(11, Math.abs(k))]
      const w = wu[a] * wv[b]
      p.x += x*w
      p.y += y*w
      p.z += (k < 0 ? -z : z)*w
    }
  }

  // A tight fold catches a second reflection at the edge of the flat
  // shoulder. Fade it out where the front cover blends into the tank.
  const crease = Math.exp(-(((Math.abs(v)-5.19)/.56)**2))
    * MathUtils.smoothstep(u,2,5) * (1-MathUtils.smoothstep(u,9,11))
  p.z += Math.sign(v)*crease*2
  p.y += crease*1.1

  // Raised circular pressing around the cap. Two very shallow ridges on
  // the airbox cover continue past the steering key as seen in 073 and 110.
  if (p.y > 925) {
    const r = Math.hypot(p.x - fuelX, p.z)
    const blend = 1 - MathUtils.smoothstep(r, 48, 90)
    p.y = MathUtils.lerp(p.y, 975 - 2*MathUtils.smoothstep(r, 40, 83), blend)
    p.y += Math.exp(-(((r-57)/7)**2)) * 3
    const ridgeZ = 38 + (p.x - 899)*0.24
    const peak = Math.exp(-(((Math.abs(p.z)-ridgeZ)/11)**2))
    p.y += 6 * peak * MathUtils.smoothstep(p.x, 900, 969) * MathUtils.smoothstep(p.y, 925, 945)
  }
  return p
}

function outward(u: number, v: number) {
  const dv = shell(u, v+.001).sub(shell(u, v-.001))
  const du = shell(u+.001, v).sub(shell(u-.001, v))
  return dv.cross(du).normalize()
}

// The black elastomer joint is wider at the leading edge of the flank.
function jointWidth(v: number) {
  return .043 + .041 * Math.exp(-(((Math.abs(v)-5)/1.37)**2))
}

function shellPanel(g: THREE.Group, name: string, mat: THREE.Material, nu: number, sample: Point) {
  const nv = 132, xyz: number[] = [], uv: number[] = [], indices: number[] = []
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      const u = i / nu, v = 22*j/nv-11
      const p = sample(u,v)
      xyz.push(...p.toArray())
      // Roll the projection down the near-vertical seat end. The crown
      // and both shoulders stay in the same continuous texture.
      const x = p.x + .5*(p.y-930)*(1-MathUtils.smoothstep(p.x,695,785))
      uv.push((x-460)/600, .5-v/22)
      if (i === nu || j === nv) continue
      const k = i*(nv+1)+j
      indices.push(k,k+1,k+nv+1, k+1,k+nv+2,k+nv+1)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz,3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const skin = new THREE.Mesh(geo, mat)
  skin.name = name
  g.add(skin)
}

function fairing(g: THREE.Group, paint: Paint) {
  const fuelCell = signedPaint(paint)
  const airbox = paint.solid('Airbox cover', f => f.id==='performance' ? '#111319' : f.color)
  // The edge of each panel rolls into the black gasket.
  for (const side of [-1,1]) {
    const steps = side < 0 ? 78 : 51
    shellPanel(g, side < 0 ? 'Fuel cell • scalloped shell' : 'Forward airbox cover', side<0 ? fuelCell : airbox, steps, (s,v) => {
      const t = (side < 0 ? 1-s : s) * steps
      const bevel = [1.4,.51,.13,0][Math.min(3,Math.round(t))]
      const d = Math.round(t) < 3 ? [0,.012,.034][Math.round(t)] : .076 + (t-3)/(steps-3)*((side < 0 ? 11 : 7) - .076 - jointWidth(v))
      const u = 11 + side * (d + jointWidth(v))
      const p = shell(u,v)
      if (bevel > 0) p.addScaledVector(outward(u,v), -bevel)
      return p
    })
  }
  shellPanel(g, 'Airbox gasket', M.rubber, 4, (s,v) => {
    const u = 11 + jointWidth(v)*(s*2-1)
    return shell(u,v).addScaledVector(outward(u,v), -1.4-1.2*Math.sin(s*Math.PI))
  })
  for (const sign of [-1,1]) {
    const p=shell(12,sign*7.58), axis=outward(12,sign*7.58)
    const at=(h:number):XYZ=>p.clone().addScaledVector(axis,h).toArray() as XYZ
    cyl(g,M.rubber,at(-2),at(.35),6.6,32,6.2).name='Airbox fastening washer'
    cyl(g,M.black,at(.35),at(1.4),5.2,32,4.6)
    cyl(g,M.rubber,at(1.4),at(1.46),2.25,6)
  }

  // Fold lower-edge quads inward, disappearing inside the frame.
  for (const sign of [-1,1]) {
    const positions: number[] = [], indices: number[] = []
    for(let i=0; i<=90; i++) {
      const p = shell(i/5,sign*11)
      positions.push(...p.toArray(),p.x,p.y-6,0)
      if (i<90) {
        const k=i*2
        const faces=[k,k+1,k+2,k+1,k+3,k+2]
        indices.push(...(sign===1 ? faces : faces.reverse()))
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions,3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    const skirt = new THREE.Mesh(geo, M.black)
    skirt.name = 'Lower tank return'
    g.add(skirt)
  }
}

// Reconstructed from the close side view in V4S-055. Coordinates in a
// 16-unit cap height. Reuse for the small recessed label on the filler.
function signature(c: CanvasRenderingContext2D) {
  c.save()
  c.transform(1,0,-.19,1,3,0)
  const glyphs = [
    'M0 0H8Q17 0 17 8Q17 16 8 16H0ZM6.7 4V12H7.7Q10.3 12 10.3 8Q10.3 4 7.7 4Z',
    'M18 0H24.6V10.1Q24.6 12 26.2 12Q27.8 12 27.8 10.1V0H34.4V10Q34.4 16.3 26.2 16.3Q18 16.3 18 10Z',
    'M52.5 6.5H45.8Q45.7 3.6 44.1 3.6Q42.4 3.6 42.4 8Q42.4 12.4 44.1 12.4Q45.7 12.4 45.8 9.4H52.5Q52.3 16.3 44.1 16.3Q35.5 16.3 35.5 8Q35.5 -.3 44.1 -.3Q52.3 -.3 52.5 6.5Z',
    'M52.1 16L57.4 0H66.4L71.6 16H64.7L64 13.5H59.5L58.9 16ZM60.2 9.8H63.3L61.8 3.2Z',
    'M69 0H84.8V4.8H80.2V16H73.6V4.8H69Z',
    'M86 0H92.6V16H86Z',
  ]
  for (const path of glyphs) c.fill(new Path2D(path),'evenodd')
  c.restore()
}

function signedPaint(paint: Paint) {
  return paint.panel('Tank and buried signature',1536,1536,(c,f)=>{
    const performance = f.id==='performance'
    c.fillStyle = performance ? '#111319' : f.color
    c.fillRect(0,0,c.canvas.width,c.canvas.height)
    // Match the DP04 and DC04 side panels to the shoulder crease at
    // rail 5 and the knee recess at rail 8. Mirror only the color fields.
    for (const side of [-1,1]) {
      c.save()
      c.translate(0,c.canvas.height/2)
      c.scale(c.canvas.width/600,side*c.canvas.height/22)
      c.translate(-460,0)
      if (performance) {
        c.fillStyle='#ededf0'
        c.fill(new Path2D('M460 0 H633 C633 1.8 666 2.65 701 4.15 Q718 5 737 5 H888 Q899 5 906 5.55 L930 7 Q950 8.4 960 12 H460Z'))
        c.fillStyle='#ea090e'
        c.fill(new Path2D('M460 0 H596 C596 2.2 603 2.7 615 5 Q620 6 644 8.5 H460Z'))
        c.fillStyle='#64656c'
        c.fill(new Path2D('M460 0 H542 C542 1.8 570 3.2 607 6 C628 7.35 640 7.8 674 8 L800 8.66 C830 8.62 861 7.72 900 9 L922 12 H460Z'))
      } else if (f.id==='corse') {
        c.fillStyle='#ededf0'
        c.fill(new Path2D('M460 0 H671 L685 5.3 Q677 7 683 8.22 L774 9.04 L815 9.45 V12 H460Z'))
      }
      // Keep both inscriptions legible when viewed from their own side.
      c.fillStyle = performance ? '#ededf0' : f.ink
      c.transform(side,.0081*side,0,1.06/32,844,3.86)
      c.translate(-47.75,-8)
      signature(c)
      c.restore()
    }
  })
}

// Silver flush filler and tapering key flap. No exposed ring bolts on 073.
function filler(g: THREE.Group) {
  const lid = new THREE.Group()
  lid.name = 'Flush fuel cap'
  lid.position.set(fuelX,978,0)
  g.add(lid)
  const silver = new THREE.MeshStandardMaterial({
    name:'Satin filler',color:0xc3c6ca,metalness:.84,roughness:.36,side:THREE.DoubleSide
  })
  // Radial section of the turned outer flange.
  const profile = [[38,-2],[52,-2],[52,.8],[51.9,1.2],[51.5,1.6],[51,1.75],
    [40,1.75],[39.6,1.6],[38.7,1.15],[38.1,.5],[38,-2]]
  const rim = new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),96)
  const ring = new THREE.Mesh(rim,silver)
  ring.name = 'Turned outer flange'
  lid.add(ring)
  cyl(lid,M.black,[0,-6,0],[0,0,0],54,96,52.6).name='Rubber gasket'
  cyl(lid,silver,[0,0,0],[0,1.25,0],37.8,96).name='Fuel door'
  cyl(lid,silver,[0,1.25,0],[0,1.9,0],37.8,96,37.1)
  box(lid,M.black,[-36.5,1,0],[20.7,1.76,37.3],.45)
  box(lid,silver,[-36.5,1.55,0],[19.9,.89,36.4],.4).name='Hinge'
  box(lid,M.gunmetal,[-3.7,2.5,0],[6.7,1.4,36],.7)
  box(lid,silver,[-3.7,2.8,0],[6.4,2,35.6],.85)
  const cover = new THREE.Shape()
  cover.moveTo(-.8,-14.5)
  cover.bezierCurveTo(12,-14.5,25,-4,28,-1.1)
  cover.quadraticCurveTo(29,0,28,1.1)
  cover.bezierCurveTo(25,4,12,14.5,-.8,14.5)
  cover.closePath()
  const flap = new THREE.ExtrudeGeometry(cover,{depth:1.8,bevelEnabled:true,bevelSize:.48,bevelThickness:.5,bevelSegments:3,curveSegments:10})
  const pos = flap.attributes.position
  for (let i=0;i<pos.count;i++) {
    const x = pos.getX(i), z = pos.getY(i)
    const t = MathUtils.smoothstep(x,9,28)
    pos.setZ(i,pos.getZ(i)+t*(4.3-Math.abs(z)*.29))
  }
  flap.computeVertexNormals()
  const flapMesh = new THREE.Mesh(flap,silver)
  flapMesh.rotation.x = -Math.PI*.5
  flapMesh.position.y = 2
  flapMesh.name = 'Lock cover'
  lid.add(flapMesh)
  const label = document.createElement('canvas')
  label.width=512
  label.height=128
  const c=label.getContext('2d')!
  c.fillStyle='#73777a'
  c.translate(17,24)
  c.scale(5,5)
  signature(c)
  const stamp = new THREE.CanvasTexture(label)
  stamp.colorSpace = THREE.SRGBColorSpace
  stamp.name = 'Embossed DUCATI'
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(21,5.25),new THREE.MeshStandardMaterial({
    name:'Cap engraving',map:stamp,alphaTest:.5,metalness:.5,roughness:.39
  }))
  plate.rotation.set(-Math.PI/2,0,-Math.PI/2)
  plate.position.set(5,4.55,0)
  plate.name='Key cover stamp'
  lid.add(plate)
}

// The inset on the rider's knee contact has a fine, staggered hex texture
// in 055. Keep the underlying injection-moulded edge smooth.
function gripMaterial() {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 128
  const ctx = tile.getContext('2d')!
  ctx.fillStyle = '#131416'
  ctx.fillRect(0,0,128,128)
  for (let row=0;row<=4;row++) {
    for (let col=-1;col<=4;col++) {
      ctx.beginPath()
      for (let i=0;i<6;i++) {
        const t = i*Math.PI/3
        const x = col*32 + (row%2)*16 + 16.9*Math.sin(t)
        const y = row*32 + 19.7*Math.cos(t)
        ctx.lineTo(x,y)
      }
      ctx.closePath()
      ctx.fillStyle = '#292a2c'
      ctx.fill()
      ctx.lineWidth = 1.6
      ctx.strokeStyle = '#38393c'
      ctx.stroke()
    }
  }
  const map = new THREE.CanvasTexture(tile)
  map.name = 'Embossed knee grip'
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 8
  // Paired tangent-space texture for the bevels of the tiny hexes.
  const normals = document.createElement('canvas')
  normals.width = normals.height = tile.width
  const n = normals.getContext('2d')!
  const pixels = n.createImageData(tile.width,tile.height)
  function height(x:number,y:number) {
    let edge=Infinity
    for (let row=Math.floor(y/32);row<=Math.ceil(y/32);row++) {
      const dx=Math.abs((x+144-16*(row%2))%32-16)
      const dy=Math.abs(y-32*row)*.8660254
      edge=Math.min(edge,Math.max(dx,dx*.5+dy*.8660254))
    }
    return 1-MathUtils.smoothstep(edge,12,15.9)
  }
  for(let y=0;y<128;y++) for(let x=0;x<128;x++){
    const normal = new Vector3(height(x-1,y)-height(x+1,y),height(x,y+1)-height(x,y-1),1.65).normalize()
    pixels.data.set([128+normal.x*127,128+normal.y*127,128+normal.z*127,255],4*(128*y+x))
  }
  n.putImageData(pixels,0,0)
  const normalMap = new THREE.CanvasTexture(normals)
  normalMap.name='Knee grip relief'
  normalMap.wrapS=normalMap.wrapT=THREE.RepeatWrapping
  normalMap.anisotropy=8
  return new THREE.MeshStandardMaterial({
    name:'Knee pad', map, normalMap, roughness:.57, metalness:.08, side:THREE.DoubleSide
  })
}

function knees(g: THREE.Group) {
  const boundary = new THREE.Shape()
  boundary.moveTo(648,725)
  boundary.quadraticCurveTo(666,739,706,776)
  boundary.quadraticCurveTo(710,780,723,779)
  boundary.quadraticCurveTo(783,777,821,782)
  boundary.quadraticCurveTo(833,782,833,772)
  boundary.lineTo(835,737)
  boundary.quadraticCurveTo(835,731,826,726)
  boundary.lineTo(759,684)
  boundary.quadraticCurveTo(752,680,745,684)
  boundary.quadraticCurveTo(691,712,648,718)
  boundary.quadraticCurveTo(642,720,648,725)

  const grip = gripMaterial()
  const faceZ = (x:number,y:number) => 146+.072*(x-720)-.096*(y-726)
  const core = new THREE.ExtrudeGeometry(boundary,{
    depth:19, bevelEnabled:true, bevelThickness:2.5, bevelSize:2.8, bevelSegments:5, curveSegments:6
  })
  // Lay the texture out in millimetres on the exterior face.
  const {position,uv}=core.attributes
  for (let i=0;i<position.count;i++) {
    const x=position.getX(i), y=position.getY(i)
    position.setZ(i,position.getZ(i)-21.5+faceZ(x,y))
    uv.setXY(i,(x-640)/14,(y-680)/12.124)
  }
  core.computeVertexNormals()
  for (const sign of [-1,1]) {
    const panel = new THREE.Group()
    panel.scale.z=sign
    panel.name = sign>0 ? 'Right knee pad' : 'Left knee pad'
    g.add(panel)
    // ExtrudeGeometry emits the end caps first, then the rounded wall.
    const insert = new THREE.Mesh(core,[grip,M.plastic])
    insert.name='Honeycomb grip'
    panel.add(insert)
    const boltZ=faceZ(815,756)
    const at=(h:number):XYZ=>[815-.072*h,756+.096*h,boltZ+h]
    cyl(panel,M.rubber,at(-1),at(.4),9,40,8.6).name='Screw seat'
    cyl(panel,M.black,at(.4),at(1.15),6.2,36,5.85)
    cyl(panel,M.gunmetal,at(1.15),at(1.45),5.85,36,5.5)
    cyl(panel,M.rubber,at(1.45),at(1.5),2.9,6)
  }
}

function trim(g: THREE.Group) {
  // Stations from the rear of the knee grips to the fairing top edge.
  // X, upper Y, upper half-width, lower Y, lower half-width.
  const stations = [
    [640,780,104,715,120],[710,795,114,681,128],[783,794,117,670,132],
    [820,778,125,680,141],[845,753,136,690,155],[870,755,138,706,155],
    [936,800,133,746,157],[990,827,119,771,159],[1065,840,90,796,158],
    [1098,844,60,796,149],[1120,824,52,784,115]
  ]
  for (const side of [-1,1]) {
    const rows = stations.map(([x,y,z,b,w]):XYZ[]=>[
      [x,y,0],[x,y,side*z],[x,y-5,side*(z+5)],
      [x,b+(y-b)*.49,side*(w-5)],[x,b+7,side*w],[x,b,side*(w-1)],
      [x,b-7,side*(w-26)],[x,b-7,0]
    ])
    patch(g,M.black,side<0 ? rows.reverse() : rows).name='Moulded tank trim'
  }
}

export function tank(paint: Paint): THREE.Group {
  const g=new THREE.Group()
  g.name='Fuel tank'
  fairing(g,paint)
  filler(g)
  trim(g)
  knees(g)
  return g
}
