// One millimetre per model unit. Positive Z is the throttle side.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export type P = [number, number, number]
const vec = (p:P) => new T.Vector3(...p)
const up = new T.Vector3(0,1,0)
function surface(name:string, color:number, roughness:number, metalness:number, coat=0) {
  return new T.MeshPhysicalMaterial({ name, color, roughness, metalness,
    side:T.DoubleSide, clearcoat:coat, clearcoatRoughness:0.13 })
}
export const M = {
  red:surface('Rosso Ducati',0xd30309,0.22,0.08,0.95),
  blackPaint:surface('Gloss black',0x131417,0.24,0.22,0.8),
  black:surface('Black anodized',0x191a1d,0.41,0.52),
  rubber:surface('Rubber',0x181819,0.76,0.01),
  plastic:surface('Anthracite',0x28292b,0.62,0.07),
  gunmetal:surface('Gunmetal',0x49494a,0.37,0.77),
  aluminum:surface('Satin aluminium',0xbab9b5,0.34,0.9),
  steel:surface('Steel',0xa9a9aa,0.255,0.93),
  chrome:surface('Hard chrome',0xe7e7e6,0.13,1),
  gold:surface('Anodized gold',0xf3a640,0.24,0.82,0.18),
  brass:surface('Brass',0xb08047,0.33,0.87),
  bronze:surface('Magnesium',0x947957,0.45,0.7),
  titanium:surface('Titanium',0x9e9995,0.37,0.9),
  carbon:surface('Carbon',0x28292b,0.36,0.45,0.6),
  glass:new T.MeshPhysicalMaterial({ name:'Optical',color:0xb9c2c8,roughness:0.065,
    opacity:0.30,transparent:true,depthWrite:false,side:T.DoubleSide,clearcoat:1,ior:1.48 }),
  seat:surface('Alcantara',0x222224,0.91,0.01),
  white:surface('White paint',0xeeeae5,0.33,0.1),
}
M.red.clearcoatRoughness=.077
M.seat.sheen=0.23
M.seat.sheenColor.set(0x8c8989)
M.seat.sheenRoughness=.9
const shared = new Map<string,T.BufferGeometry>()
function reuse(key:string,make:()=>T.BufferGeometry){
  let geo=shared.get(key)
  if(!geo){geo=make();shared.set(key,geo)}
  return geo
}
function add(g:T.Object3D, m:T.Material, geo:T.BufferGeometry){
  const o=new T.Mesh(geo,m)
  g.add(o)
  return o
}
export function box(g:T.Object3D, mat:T.Material, center:P, size:P, bevel=0){
  const r=Math.min(bevel,...size.map(x=>Math.abs(x)*.49))
  const mesh=add(g,mat,reuse('b'+size.join(',')+'_'+r,()=> r>0?
    new RoundedBoxGeometry(...size,2,r) : new T.BoxGeometry(...size)))
  mesh.position.set(...center)
  return mesh
}
export function cyl(g:T.Object3D, mat:T.Material, a:P,b:P,radius:number,segments=32,endRadius=radius) {
  const delta=vec(b).sub(vec(a))
  const len=Math.max(delta.length(),1e-5)
  const mesh=add(g,mat,reuse('c'+[radius,segments,endRadius].join(','),()=>
    new T.CylinderGeometry(endRadius,radius,1,segments)))
  mesh.position.copy(vec(a)).lerp(vec(b),.5)
  mesh.quaternion.setFromUnitVectors(up,delta.normalize())
  mesh.scale.y=len
  return mesh
}
export function ball(g:T.Object3D,mat:T.Material,center:P,radii:P,segments=24){
  const mesh=add(g,mat,reuse('s'+segments,()=>new T.SphereGeometry(1,segments,Math.max(5,Math.ceil(segments*.58)))))
  mesh.position.set(...center)
  mesh.scale.set(...radii)
  return mesh
}
export function tube(g:T.Object3D,mat:T.Material,points:P[],radius:number,segments=10,closed=false){
  const line=new T.CatmullRomCurve3(points.map(vec),closed)
  return add(g,mat,new T.TubeGeometry(line,Math.max(4, (points.length-1)*5),radius,segments,closed))
}
export function bolt(g:T.Object3D,center:P,axis:P,radius:number,mat:T.Material=M.steel){
  const axisV=vec(axis).normalize()
  const at=(dist:number):P=>vec(center).addScaledVector(axisV,dist*radius).toArray() as P
  cyl(g,mat,at(-.09),at(.28),radius,16,radius*.93)
  cyl(g,mat,at(.28),at(.34),radius*.93,16,radius*.85)
  return cyl(g,M.black,at(.335),at(.355),radius*.47,6)
}
/** Uniform grid of Catmull-Rom cross-sections, with shared boundary normals. */
export function patch(g:T.Object3D,mat:T.Material,rows:P[][],steps=4){
  const du=Math.max(1,Math.round(steps*(rows[0].length-1)))
  const dv=Math.max(1,Math.round(steps*(rows.length-1)))
  const sections=rows.map(row=>new T.CatmullRomCurve3(row.map(vec)).getPoints(du))
  const geo=new T.BufferGeometry()
  const pos:number[]=[],uv:number[]=[],idx:number[]=[]
  for(let i=0;i<=du;i++){
    const pts=new T.CatmullRomCurve3(sections.map(s=>s[i])).getPoints(dv)
    for(let j=0;j<=dv;j++){
      pos.push(...pts[j].toArray())
      uv.push(i/du,1-j/dv)
      if(i<du&&j<dv){
        const a=i*(dv+1)+j, b=a+dv+1
        idx.push(a,b,a+1,b,b+1,a+1)
      }
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  mat.side=T.DoubleSide
  return add(g,mat,geo)
}
