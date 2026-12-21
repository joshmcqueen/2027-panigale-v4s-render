import { addAnchors } from './anchors'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

import { tires } from './tires'
import { brakes } from './brakes'
import { drivetrain } from './drivetrain'
import { swingarm, suspension } from './swingarm'
import { forks } from './forks'
import { engine } from './engine'
import { frame } from './frame'
import { side } from './side'
import { nose } from './nose'
import { tank } from './tank'
import { tail, plate } from './tail'
import { wings } from './wings'
import { mirrors } from './mirrors'
import { cockpit } from './cockpit'
import { rims } from './rims'
import { stock as lowSilencer, titanium } from './exhausts'
import { kickstand, paddock } from './stands'
import { Paint } from './paint'
import { finishById, type FinishId, type ModelId } from './finishes'

export type Configuration={
  model:ModelId
  finish:FinishId
  stance:'free'|'side'|'rear'
  carbon:boolean
  race:boolean
  plate:boolean
}
export const stock: Configuration={model:'v4s', finish:'red', stance:'free',carbon:false,race:false,plate:false}
// The stored choice controls both road assemblies. The undertail kit takes
// priority without overwriting the preference for the stock silencer.
export const hasPlateHolder=({plate,race}:Configuration)=>plate&&!race
const builders = {
  tires, brakes, drivetrain, swingarm, engine, frame, side, nose, tank, tail, wings, mirrors, cockpit,
  forks:()=>forks(), showa:()=>forks(true), ohlins:()=>suspension(), sachs:()=>suspension(true),
  forged:()=>rims(false), alloy:()=>rims(false,true), carbon:()=>rims(true),
  titanium, stock:lowSilencer, plate, kickstand, paddock,
}
type Part=keyof typeof builders
export const parts=Object.keys(builders) as Part[]
const wheelbase=1477

// The source rig stays editable. Flatten only static meshes sharing a surface
// within an assembly. Never batch across a replaceable part boundary.
function batch(root:T.Group) {
  root.updateMatrixWorld(true)
  const inv=root.matrixWorld.clone().invert()
  const bins = new Map<T.Material,T.Mesh[]>()
  root.traverseVisible(node=>{
    if(!(node instanceof T.Mesh)||node instanceof T.InstancedMesh||Array.isArray(node.material)||node.material.transparent||node.renderOrder||node.matrixWorld.determinant()<0) return
    if(Object.keys(node.geometry.attributes).some(k=>!['position','normal','uv'].includes(k))) return
    const bin=bins.get(node.material)??[]
    bin.push(node)
    bins.set(node.material,bin)
  })
  for(const [mat,meshes] of bins){
    if(meshes.length<4) continue
    const geos=meshes.map(node=>{
      const geo:T.BufferGeometry = node.geometry.clone()
      if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
      if(!geo.attributes.normal) geo.computeVertexNormals()
      if(!geo.attributes.uv)geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(geo.attributes.position.count*2),2))
      geo.clearGroups()
      return geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,node.matrixWorld))
    })
    const geo=mergeGeometries(geos)
    if(geo){
      const mesh=new T.Mesh(geo,mat)
      mesh.name=root.name+' • '+(mat.name||'surface')
      for(const child of meshes) child.removeFromParent()
      root.add(mesh)
    }
    for(const g of geos)g.dispose()
  }
}
function minY(obj:T.Object3D) {
  let y=Infinity
  obj.traverseVisible(o=>{
    if(!(o instanceof T.Mesh))return
    const a=o.geometry.getAttribute('position')
    const e=o.matrixWorld.elements
    for(let i=0;i<a.count;i++)y=Math.min(y,e[1]*a.getX(i)+e[5]*a.getY(i)+e[9]*a.getZ(i)+e[13])
  })
  return y*1000
}
export class Bike {
  root=new T.Group()
  pose=new T.Group()
  groups={} as Record<Part,T.Group>
  config={...stock}
  private readonly paint=new Paint()
  private lastSFinish:FinishId='red'
  contacts:{front:number,rear:number,foot:number|null}={front:0,rear:0,foot:null}
  constructor(optimize=true){
    this.root.scale.setScalar(.001)
    this.root.position.x=-wheelbase*.0005
    this.pose.name='Chassis'
    this.root.add(this.pose)
    for(const key of parts) {
      const o=builders[key](this.paint)
      o.name=key
      if(optimize&&key!=='tires')batch(o)
      o.traverse(child=>{
        if(child instanceof T.Mesh){
          child.castShadow=!child.material.transparent
          child.receiveShadow=true
          if(!child.geometry.boundingSphere)child.geometry.computeBoundingSphere()
        }
      })
      this.groups[key]=o
      ;(key==='paddock'?this.root:this.pose).add(o)
    }
    addAnchors(this.pose)
    this.configure(stock)
  }
  configure(delta:Partial<Configuration>){
    const model=delta.model??this.config.model
    if(model==='v4s' && delta.finish)this.lastSFinish=finishById(delta.finish).id
    Object.assign(this.config,delta)
    const base=model==='v4'
    this.config.finish=base?'red':this.lastSFinish
    this.paint.apply(model,this.config.finish)
    this.root.name=(base?'Panigale V4':'Panigale V4 S')+' • MY27 • '+finishById(this.config.finish).name
    const {stance,carbon,race}=this.config
    const road=hasPlateHolder(this.config)
    const visible={
      forged:!carbon&&!base, alloy:!carbon&&base, carbon,
      forks:!base, showa:base, ohlins:!base, sachs:base,
      stock:!race, titanium:race, plate:road, mirrors:road,
      kickstand:stance==='side', paddock:stance==='rear',
    }
    for(const [name,show] of Object.entries(visible)) {
      const group=this.groups[name as Part]
      if(group)group.visible=show
    }
    this.pose.position.set(0,0,0)
    this.pose.rotation.set(0,0,0)
    // Rotate around the front contact patch, leaving the stand on the floor.
    if(stance==='rear'){
      this.pose.rotation.z=-.025
      this.pose.position.set(wheelbase*(1-Math.cos(.025)),wheelbase*Math.sin(.025),0)
    }else if(stance==='side'){
      // Estimated 11.9° lean. Compensate for the rounded tire profiles.
      this.pose.rotation.set(-.208,0,-.00098,'XYZ')
      this.pose.position.y=2.72
    }
    this.root.updateMatrixWorld(true)
    const tires=this.groups.tires
    const contact=(name:string)=>{const tire=tires?.getObjectByName(name); return tire?minY(tire):NaN}
    this.contacts={front:contact('frontTire'),rear:contact('rearTire'),foot:stance==='side'&&this.groups.kickstand?minY(this.groups.kickstand):null}
  }
  names(){return parts.filter(name=>this.groups[name]?.visible)}
}
