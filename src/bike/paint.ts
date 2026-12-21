import * as T from 'three'
import { M } from './kit'
import { finishById, type Finish, type FinishId, type ModelId } from './finishes'

type Change = (finish:Finish, base:boolean)=>void
type Artwork = (ctx:CanvasRenderingContext2D, finish:Finish, base:boolean)=>void

/** Each bike owns its clear coats and reusable decal canvases. Red details
 * on the garage stand and the separate export rig must never change color. */
export class Paint {
  private readonly changes:Change[]=[]
  private current?:Finish
  private base=false
  readonly body=this.solid('Bodywork', f=>f.color)

  onChange(change:Change){ this.changes.push(change) }

  private coat(name:string){
    const mat=M.red.clone()
    this.onChange(f=>{
      mat.name=f.name+' • '+name
      mat.roughness=f.matte ? .54 : f.pearl ? .28 : .22
      mat.metalness=f.pearl ? .38 : f.id==='performance' ? .26 : .08
      mat.clearcoat=f.matte ? .2 : .95
      mat.clearcoatRoughness=f.matte ? .48 : .077
    })
    return mat
  }

  solid(name:string, color:(finish:Finish, base:boolean)=>string){
    const mat=this.coat(name)
    this.onChange((f,base)=>{mat.color.set(color(f,base))})
    return mat
  }

  // Ink, color and trim share a single continuous clear coat. No overlays
  // or renderer-specific shaders are needed when exporting the motorcycle.
  panel(name:string,width:number,height:number,draw:Artwork){
    const mat=this.coat(name)
    const canvas=document.createElement('canvas')
    canvas.width=width
    canvas.height=height
    const ctx=canvas.getContext('2d')!
    const map=new T.CanvasTexture(canvas)
    map.name=name
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=8
    mat.map=map
    mat.color.set(0xffffff)
    this.onChange((f,base)=>{
      ctx.save()
      draw(ctx,f,base)
      ctx.restore()
      map.needsUpdate=true
    })
    return mat
  }

  apply(model:ModelId,id:FinishId){
    const finish=finishById(id)
    const base=model==='v4'
    if(finish===this.current && base===this.base)return
    for(const update of this.changes)update(finish,base)
    this.current=finish
    this.base=base
  }
}
