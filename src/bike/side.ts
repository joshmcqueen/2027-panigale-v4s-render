import * as THREE from 'three'
import { M, bolt, cyl } from './kit'

type Point = [number, number, number]
type UV = (v: THREE.Vector3) => [number, number]
const V = THREE.Vector3

/** Orthographic placement across a curved surface. Ink is under the clear
 * layer, so the moving highlight is continuous at the edge of each letter. */
function project(sign: number, x: number, y: number, width: number, angle: number): UV {
  const c = Math.cos(angle), s = Math.sin(angle)
  return p => {
    const dx = p.x - x, dy = p.y - y
    const u = .5 + sign * (c * dx + s * dy) / width
    const v = .5 + (c * dy - s * dx) * 4 / width
    // Let the texture's clamp-to-edge sampler do the clipping. Clamping
    // vertices would stretch the lettering across the boundary triangles.
    return [u, v]
  }
}

// Vector outlines from the size and spacing of V4S-011, -037 and -054.
// Unit square capitals first, transformed as a block to slant the lettering.
function artwork(lower: boolean, sign: number): THREE.CanvasTexture {
  const sheet = document.createElement('canvas')
  sheet.width = 1024
  sheet.height = 256
  const c = sheet.getContext('2d')!
  c.fillStyle = lower ? '#' + M.blackPaint.color.getHexString() : '#fff'
  c.fillRect(0, 0, sheet.width, sheet.height)
  function draw(x: number, d: string) {
    c.save()
    c.translate(x, 0)
    c.fill(new Path2D(d), 'evenodd')
    c.restore()
  }
  if (lower) {
    c.translate(112, 66)
    c.transform(1.59, 0, -.93, 1.2, 0, 0)
    c.fillStyle = '#ed151d'
    draw(0, 'M0 0H54L118 67L185 0H240L139 100H97Z')
    draw(172, 'M0 55L92 0H167V55H190V78H167V100H121V78H0ZM63 55H121V21Z')
    c.fillStyle = '#8d8e91'
    draw(373, 'M0 76H119Q127 76 127 68V62H22Q0 62 0 45V22Q0 0 24 0H175V24H53Q46 24 46 32V38H153Q175 38 175 56V77Q175 100 152 100H0Z')
  } else {
    c.fillStyle = '#0e0e10'
    c.save()
    c.translate(86, 21)
    c.transform(1.54, 0, -.271, 1.35, 0, 0)
    draw(0, 'M0 0H51C89 0 106 16 106 50C106 84 86 100 52 100H0ZM43 27V73H48C60 73 64 64 64 50C64 36 60 27 48 27Z')
    draw(114, 'M0 0H41V64Q41 75 51 75Q61 75 61 64V0H102V62Q102 103 51 103Q0 103 0 62Z')
    draw(224, 'M105 40H62C61 28 59 24 52 24C44 24 42 33 42 50S44 76 52 76C60 76 61 70 62 60H105Q102 103 52 103Q0 103 0 50Q0 -3 52 -3Q103 -3 105 40Z')
    draw(328, 'M0 100L34 0H89L121 100H77L74 84H46L43 100ZM51 61H69L60 22Z')
    draw(438, 'M0 0H96V30H69V100H27V30H0Z')
    draw(542, 'M0 0H41V100H0Z')
    c.restore()
    // The smaller signature is aligned to the leading end on the left side.
    c.translate(sign > 0 ? 224 : 58, 179)
    c.transform(1.39, 0, -.26, 1.23, 0, 0)
    draw(0, 'M0 0H60Q66 0 66 5V19Q66 26 60 26H14V36H0ZM14 9V17H51Q53 17 53 15V11Q53 9 51 9Z')
    draw(65, 'M0 36L29 0H52L81 36H64L59 29H22L17 36ZM29 21H52L41 7Z')
    draw(151, 'M0 0H19L55 25V0H69V36H50L14 11V36H0Z')
    draw(228, 'M0 0H14V36H0Z')
    draw(250, 'M6 0H67V9H15V27H53V22H36V14H67V36H6Q0 36 0 30V6Q0 0 6 0Z')
    draw(320, 'M0 36L29 0H52L81 36H64L59 29H22L17 36ZM29 21H52L41 7Z')
    draw(405, 'M0 0H14V26H61V36H0Z')
    draw(473, 'M0 0H63V9H14V14H62V22H14V27H63V36H0Z')
  }
  const texture = new THREE.CanvasTexture(sheet)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  texture.name = lower ? 'Chin • V4 S' : 'Flank • DUCATI PANIGALE'
  return texture
}

function painted(lower: boolean, sign: number) {
  const mat = (lower ? M.blackPaint : M.red).clone()
  if (lower) mat.color.set(0xffffff)
  mat.map = artwork(lower, sign)
  mat.name = mat.map.name + (sign > 0 ? ' R' : ' L')
  mat.side = THREE.DoubleSide
  return mat
}

/** Interpolate an editable net of transverse sections. Roll the perimeter
 * inward so the lip has thickness when looking down a duct or up from below. */
function skin(
  parent: THREE.Group, sign: number, name: string, mat: THREE.Material,
  controls: Point[][], uv?: UV, divisions = 5, edge = 1.45,
) {
  const sections = controls.map(row => new THREE.CatmullRomCurve3(
    row.map(([x,y,z]) => new V(x,y,sign*z)),
  ))
  const nx = (controls[0].length - 1) * divisions
  const ny = (controls.length - 1) * divisions
  const points: THREE.Vector3[] = []
  const indices: number[] = []
  const tex: number[] = []
  const stride = ny + 1
  function add(p: THREE.Vector3) {
    points.push(p)
    if (uv) tex.push(...uv(p))
    else tex.push(p.x/500, p.y/500)
  }
  function quad(i: number, j: number, k: number, l: number) {
    if (sign > 0) indices.push(i, j, k, i, k, l)
    else indices.push(i, k, j, i, l, k)
  }
  for (let u = 0; u <= nx; u++) {
    const path = new THREE.CatmullRomCurve3(sections.map(s => s.getPoint(u / nx)))
    for (let v = 0; v <= ny; v++) {
      add(path.getPoint(v / ny))
      const i = u * stride + v
      if (u !== nx && v !== ny) quad(i, i+stride, i+stride+1, i+1)
    }
  }
  if (edge > 0) {
    // Traverse CCW as viewed from the right. The nose continues directly
    // from the shoulder's forward column so that edge gets no extrusion.
    const joinNose = controls === shoulder
    let border: number[] = []
    for (let u = 0; u < nx; u++) border.push(u * stride)
    for (let v = 0; v < ny; v++) border.push(nx * stride + v)
    for (let u = nx; u > 0; u--) border.push(u * stride + ny)
    for (let v = ny; v > 0; v--) border.push(v)
    const n = border.length
    const frames = border.map((i, k) => {
      const u = Math.floor(i/stride), v = i%stride
      const ju = points[i+(u===nx ? 0 : stride)].clone().sub(points[i-(u===0 ? 0 : stride)]).normalize()
      const jv = points[i+(v===ny ? 0 : 1)].clone().sub(points[i-(v===0 ? 0 : 1)]).normalize()
      const normal = ju.cross(jv).normalize()
      const tangent = points[border[(k+1)%n]].clone().sub(points[border[(k+n-1)%n]]).normalize()
      const outer = tangent.cross(normal).normalize()
      return { point:points[i], outer, inner:normal.multiplyScalar(-sign) }
    })
    for (const [r,s] of [[.64,.24], [.8,.8], [.72,1.45], [.02,2.1]]) {
      const start = points.length
      const ring = frames.map(({point,outer,inner}, k) => {
        add(point.clone().addScaledVector(outer,r*edge).addScaledVector(inner,s*edge))
        const next = (k+1)%n
        if (!joinNose || k < nx || k >= nx + ny) {
          quad(border[next],border[k],start+k,start+next)
        }
        return start+k
      })
      border = ring
    }
  }
  const geo = new THREE.BufferGeometry().setFromPoints(points)
  geo.setIndex(indices)
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2))
  geo.computeVertexNormals()
  const mesh = new THREE.Mesh(geo,mat)
  mesh.name = name
  parent.add(mesh)
  return mesh
}

// The inner extent of the long top vent is indented from the cheek. The
// forward column is also the first section of the separate nose moulding.
export const shoulder: Point[][] = [
  [[835,504,201],[872,500,181],[933,503,175],[1011,546,166],[1097,598,169],[1166,639,187],[1210,661,209]],
  [[841,521,205],[881,546,195],[940,563,188],[1014,610,189],[1099,653,195],[1160,680,202],[1210,690,209]],
  [[851,570,193],[886,588,216],[943,643,232],[1004,700,241],[1071,728,239],[1146,733,234],[1210,735,223]],
  [[856,617,183],[897,655,202],[958,710,216],[1016,751,229],[1080,767,233],[1140,769,232],[1210,770,213]],
  [[848,674,168],[886,705,183],[952,746,193],[1028,781,205],[1086,795,206],[1153,791,195],[1210,790,188]],
  [[846,694,155],[886,719,156],[936,750,157],[1011,788,160],[1065,800,158],[1098,800,149],[1210,790,175]],
]

// Straight edge of the diagonal DUCATI panel, then a pronounced convex
// rollover into the radiator mouth. The last point curls in under the wing.
const leading: Point[][] = [
  [[1068,132,121],[1083,132,119],[1097,132,112],[1111,132,102],[1117,132,91]],
  [[1063,184,146],[1080,185,146],[1099,186,139],[1115,188,131],[1126,189,117]],
  [[1056,262,176],[1082,266,179],[1107,269,174],[1129,273,165],[1141,275,151]],
  [[1050,353,204],[1085,359,208],[1118,365,207],[1141,370,199],[1159,373,181]],
  [[1044,440,223],[1091,448,228],[1130,456,226],[1162,465,214],[1191,481,190]],
  [[1040,458,226],[1092,484,231],[1144,507,229],[1192,525,217],[1243,542,194]],
  [[1020,490,233],[1096,526,232],[1173,560,227],[1240,580,217],[1311,584,204]],
  [[999,521,236],[1086,571,232],[1169,619,220],[1243,656,211],[1383,621,216]],
]

// Rear boundary of the DUCATI panel borders an open-ended cooling gill.
const gill: Point[][] = [
  [[1035,132,126],[1049,132,124],[1057,132,123],[1064,132,122]],
  [[1002,175,153],[1022,177,149],[1044,179,147],[1059,182,145]],
  [[948,242,188],[981,250,180],[1019,258,169],[1040,261,160]],
  [[883,325,209],[940,333,201],[992,343,192],[1028,352,183]],
  [[829,397,215],[885,404,220],[965,413,221],[1040,440,221]],
  [[797,437,214],[876,447,220],[948,452,230],[1036,457,225]],
  [[782,457,213],[866,475,215],[956,474,224],[1016,489,231]],
  [[772,469,212],[832,505,208],[933,485,218],[995,518,235]],
]
const leftGill: Point[][] = [
  [[1035,132,126],[1049,132,124],[1057,132,123],[1064,132,122]],
  [[1002,175,153],[1022,177,149],[1044,179,147],[1059,182,145]],
  [[948,242,188],[981,250,180],[1019,258,169],[1040,261,160]],
  [[864,344,182],[938,339,201],[992,343,192],[1028,352,183]],
  [[898,383,190],[938,393,214],[982,404,216],[1040,440,221]],
  [[906,435,190],[941,448,215],[964,451,230],[1036,457,225]],
  [[910,459,190],[920,462,206],[959,469,224],[1016,489,231]],
  [[907,469,197],[918,478,204],[936,486,215],[995,518,235]],
]

// Common painted lower panels follow the arc of their respective engine
// covers. The small asymmetric reveals are visible in 001, 003 and 037.
const chin: Point[][] = [
  [[565,307,158],[612,299,167],[656,257,169],[729,233,168],[797,209,165],[853,166,141],[884,137,118],[976,132,121],[1042,132,122]],
  [[568,332,170],[613,307,178],[658,266,181],[722,247,182],[785,239,178],[845,222,171],[898,199,163],[960,173,146],[1014,169,144]],
  [[577,354,177],[620,314,182],[662,278,188],[721,260,191],[779,264,188],[839,259,186],[877,252,184],[921,238,178],[967,228,173]],
  [[593,375,184],[625,324,186],[670,290,191],[722,275,194],[772,281,194],[817,300,196],[852,315,198],[886,300,196],[924,281,189]],
  [[610,390,188],[631,336,190],[673,299,192],[724,286,197],[774,298,198],[812,331,199],[833,376,203],[845,389,204],[887,330,198]],
]

function bodyHalf(parent: THREE.Group, s: number) {
  const g = new THREE.Group()
  g.name = s > 0 ? 'Right fairing' : 'Left fairing'
  parent.add(g)
  skin(g,s,'Upper duct shoulder',M.red,shoulder,undefined,7)
  skin(g,s,'Cooling outlet',M.black,[
    [[830,492,182],[939,470,179],[1073,505,177],[1166,540,182],[1245,619,169]],
    [[838,511,182],[944,513,159],[1061,568,155],[1163,618,190],[1243,653,186]],
    [[853,536,177],[968,577,157],[1087,641,156],[1185,682,180],[1235,685,181]],
  ],undefined,4,0)
  skin(g,s,'Heat extractor lip',M.red,[
    [[835,504,200],[863,496,207],[889,492,212],[930,489,216]],
    [[835,508,201],[869,509,197],[900,515,193],[949,501,188]],
    [[836,511,193],[873,509,177],[911,513,167],[949,518,171]],
  ],undefined,4,1)
  skin(g,s,'Duct at nose joint',M.red,[
    [[1210,639,214],[1243,653,211],[1350,631,213],[1383,621,216]],
    [[1210,650,203],[1254,653,204],[1350,635,204],[1383,623,213]],
    [[1210,661,209],[1252,656,207],[1350,639,209],[1383,623,216]],
  ],undefined,4,0)
  skin(g,s,'Vent lower lip',M.red,[
    [[942,480,175],[997,509,179],[1081,550,164],[1172,591,169],[1233,629,171]],
    [[942,484,197],[997,511,208],[1081,558,201],[1172,610,190],[1241,646,192]],
    [[934,485,218],[998,518,235],[1086,569,232],[1169,617,220],[1243,654,211]],
  ],undefined,4,.8)
  skin(g,s,'Painted ram-air cheek',painted(false,s),leading,project(s,1168,576,225,.514),7)
  if (s < 0) {
    // Shallower cover on the alternator side with an extended red tip
    // which wraps across the top of the cap.
    skin(g,s,'Alternator upper return',M.red,[
      [[744,441,184],[788,444,189],[858,451,191],[905,440,191],[934,439,201]],
      [[764,462,188],[816,475,193],[858,475,196],[907,465,205],[962,470,213]],
      [[829,504,203],[850,498,207],[882,493,212],[934,486,218],[995,518,235]],
    ])
  }
  const cheek = skin(g,s,'Oil cooler cheek',M.red,s > 0 ? gill : leftGill,undefined,6)
  skin(g,s,'Vertical gill throat',M.black,[
    [[1042,134,114],[1062,134,113],[1080,134,108]],
    [[1027,183,133],[1057,184,134],[1080,184,129]],
    [[1006,261,153],[1049,261,156],[1078,260,148]],
    [[1002,353,168],[1039,352,174],[1075,353,175]],
    [[1000,427,190],[1038,445,206],[1068,462,211]],
    [[984,492,203],[1004,499,223],[1028,508,221]],
  ],undefined,4,0)
  skin(g,s,'Leading return into gill',M.red,[
    leading.map(row => row[0]),
    [[1064,134,113],[1058,184,129],[1051,262,139],[1043,353,161],[1043,440,208],[1038,457,211],[1018,490,215],[997,519,219]],
  ],undefined,5,0)

  // Fixed lettering on the glossy black fairing, independent of exhaust.
  const lower = s > 0 ? chin : [
    [[478,293,151],[582,290,165],[700,244,168],[791,215,162],[854,161,139],[904,135,118],[972,133,122],[1042,132,122]],
    [[506,317,151],[630,308,172],[721,270,183],[794,244,179],[854,227,170],[910,193,163],[964,175,144],[1019,161,139]],
    [[557,348,149],[686,333,175],[749,304,187],[809,279,184],[854,263,180],[898,240,176],[941,222,169],[982,210,163]],
    [[649,421,143],[722,379,167],[767,336,182],[813,313,184],[854,305,181],[889,286,184],[917,267,182],[943,258,183]],
    [[747,465,151],[736,413,160],[757,364,168],[799,337,174],[828,331,175],[861,341,176],[887,358,178],[907,360,178]],
  ] satisfies Point[][]
  skin(g,s,'V4 S belly fairing',painted(true,s),lower,project(s,862,231,162,-.224),5)

  // Rolled inner reveal. The bottom of the right opening already has a
  // guard on the clutch housing, so only its aft corner needs a return.
  const [centerX,centerY,radius,z0,start,end] = s > 0
    ? [724,396,105,181,173,215] : [825,420,79,171,161,379]
  const reveal: Point[][] = []
  for (const [dr,dz] of [[.5,-41],[0,-6],[1,0],[3,1],[8,0],[14,-5],[19,-21]]) {
    reveal.push(Array.from({length: 15}, (_,i) => {
      const angle = THREE.MathUtils.degToRad(start + i * (end-start)/14)
      return [centerX+(radius+dr)*Math.cos(angle),centerY+(radius+dr)*Math.sin(angle),z0+dz]
    }))
  }
  skin(g,s,'Engine cover reveal',M.blackPaint,reveal,undefined,3,0)

  // Flange beneath the sump. Both mufflers nest inside this recess. The
  // floor folds down towards the oil cooler, reaching the bike centreline.
  const flange = (width: number, depth: number): Point[] =>
    lower[0].map(([x,y,z]) => [
      x - depth * 35 * (1 - THREE.MathUtils.smoothstep(x, 748, 980)),
      Math.max(131, y - depth * (x < 755 ? 35 : 57)),
      z * width,
    ])
  skin(g,s,'Sump fairing return',M.blackPaint,[
    flange(0,1.15),flange(.54,1),flange(.83,.7),flange(.97,.16),lower[0],
  ],undefined,5,0)

  // Only the two round black fasteners of this panel are exposed.
  for (const [x,y,z,r] of [[997,489,231,6.9],[1046,172,144,6]]) {
    const origin = new V(x,y,z*s + s*25)
    const direction = new V(0,0,-s)
    const face = new THREE.Raycaster(origin,direction).intersectObject(cheek,false)[0]
    if (!face?.face) continue
    const normal = face.face.normal.clone()
    if (normal.z*s < 0) normal.negate()
    const pos = (t: number) => face.point.clone().addScaledVector(normal,t).toArray() as Point
    cyl(g,M.blackPaint,pos(-1.1),pos(.5),r,32,.87*r).name = 'Recess washer'
    bolt(g,pos(.42),normal.toArray() as Point,r*.66,M.gunmetal).name = 'Button head'
  }
}

export function side(): THREE.Group {
  const g = new THREE.Group()
  g.name = 'Fairings • cooling ducts and radiator surround'
  bodyHalf(g,1)
  bodyHalf(g,-1)
  for (const s of [-1,1]) {
    skin(g,s,'Radiator tunnel',M.red,[
      [[1044,145,85],[1067,136,90],[1117,132,91]],
      [[1051,197,135],[1096,192,127],[1126,189,117]],
      [[1072,283,169],[1111,277,160],[1141,275,151]],
      [[1084,371,174],[1124,372,173],[1159,373,181]],
      [[1115,483,174],[1154,481,175],[1191,481,190]],
      [[1140,552,171],[1197,556,181],[1243,542,194]],
      [[1157,613,172],[1240,610,179],[1311,584,204]],
      [[1179,668,168],[1279,642,189],[1383,621,216]],
    ],undefined,4,.8)
  }
  // The deep chin returns sweep around the bottom of the oil cooler.
  const shadedRed = M.red.clone()
  shadedRed.name = 'Recessed radiator vanes'
  shadedRed.color.setHex(0x880909)
  shadedRed.clearcoat = .52
  for (const [height,front,reach,width,thickness] of [[146,1117,1016,101,14],[288,1127,1084,172,13],[338,1132,1085,176,11]]) {
    const sections: Point[][] = []
    for (const [d,h] of [[.96,-.48],[.42,-.5],[.08,-.39],[0,0],[.07,.36],[.4,.5],[1,.5]]) {
      sections.push([-1,-.75,-.4,0,.4,.75,1].map(k=>
        [front-(front-reach)*d-14*(1-k*k),height+h*thickness-1.7*(1-k*k),k*width],
      ))
    }
    skin(g,1,'Cooler cross vane',height > 200 ? shadedRed : M.red,sections,undefined,3,0)
  }
  return g
}
