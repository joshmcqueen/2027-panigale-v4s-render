import { mountUI } from './ui/controls'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Bike, type Configuration } from './bike/model'
import { contactShadow, setupRoom } from './render/lighting'
import {cameraMoves} from './views'
import {floorReflection} from './render/reflection'
import { Film } from './render/film'

const params=new URLSearchParams(location.search)
const review=params.has('review')
const app=document.querySelector<HTMLElement>('#app')!
const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:review})
app.appendChild(renderer.domElement)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.shadowMap.autoUpdate=false
const scene=new T.Scene()
const lens=new T.PerspectiveCamera(33,1,.025,200)
const ortho=new T.OrthographicCamera(-1,1,1,-1,.02,50)
let camera:T.PerspectiveCamera|T.OrthographicCamera=lens
const orbit=new OrbitControls(lens,renderer.domElement)
orbit.maxPolarAngle=Math.PI*.499
orbit.minDistance=.48
orbit.maxDistance=3.85
orbit.enableDamping=true
orbit.dampingFactor=.12
orbit.enablePan=true
orbit.panSpeed=.56
orbit.rotateSpeed=.6
orbit.zoomSpeed=.88
const moves=cameraMoves(lens,orbit)
const sceneSetup=setupRoom(renderer,scene)
const {garage,cutaway}=sceneSetup
const reflect=floorReflection(renderer,scene,garage,sceneSetup.ground)
const bike=new Bike()
scene.add(bike.root)
const shadow=contactShadow(renderer,bike.root)
garage.add(shadow.plane)
const film=new Film(renderer)
const gl=renderer.getContext()
const info=gl.getExtension('WEBGL_debug_renderer_info')
const device=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
let changed=true,calibrating=false
const invalidate=()=>{film.samples=0}
orbit.addEventListener('change',invalidate)
function set(state:Partial<Configuration>){
  bike.configure(state)
  changed=true
  invalidate()
}
// Height at which the centered bike would be rendered on a wide viewport.
let framingHeight=innerHeight
function resize(){
  const w=innerWidth,h=innerHeight,s=Math.min(devicePixelRatio,Math.sqrt(5500000/(w*h)))
  lens.aspect=w/h
  const span=Math.max(.966,(lens.aspect<1.15?1.29:1.45)/lens.aspect)
  framingHeight=h*.966/span
  lens.fov=T.MathUtils.radToDeg(2*Math.atan(span/2.92))
  lens.updateProjectionMatrix()
  const hh=1.57/2
  ortho.left=-hh*lens.aspect;ortho.right=-ortho.left;ortho.top=hh;ortho.bottom=-hh;ortho.updateProjectionMatrix()
  film.resize(Math.round(w*s),Math.round(h*s))
}
// Keep the opening silhouette between the header and the expanded panel.
// Shift the projection, leaving the orbit target and the user's zoom alone.
function frameBike(top:number,bottom:number){
  // At the opening angle the windscreen reaches 38% above center, the tire 30% below.
  lens.zoom=T.MathUtils.clamp((bottom-top-20)/(.68*framingHeight),.25,1)
  const shift=Math.max(0,innerHeight/2+.3*framingHeight*lens.zoom-bottom+10)
  const {width,height}=renderer.domElement
  lens.setViewOffset(width,height,0,shift*height/innerHeight,width,height)
  invalidate()
}
const fullBackground=scene.background
const neutral=new T.Color(0x353c44)
const clay=new T.MeshStandardMaterial({color:0x929497,roughness:.58,side:T.DoubleSide})
function view(name:string,animate=false){
  calibrating=['left','front','right'].includes(name)
  orbit.enabled=!calibrating
  camera=calibrating?ortho:lens
  garage.visible=!calibrating
  scene.background=calibrating?neutral:fullBackground
  scene.overrideMaterial=calibrating?clay:null
  if(calibrating){
    ortho.position.set(name==='front'?4:0,.595,name==='front'?0:name==='left'?-4:4)
    ortho.lookAt(0,.595,0)
  }else{
    moves.move(name,animate)
  }
  changed=true;invalidate()
}
let frames=0
function step(){
  if(orbit.enabled)moves.update()
  if(changed){
    if(!calibrating)shadow.render()
    renderer.shadowMap.needsUpdate=true
    changed=false
  }
  if(film.samples<(review&&params.get('quality')!=='full'?8:32)){
    camera.getWorldDirection(cutaway.normal)
    cutaway.constant=1.46-.55*cutaway.normal.y
    if(!film.samples&&!calibrating)reflect(lens)
    film.draw(scene,camera,lens.position.distanceTo(orbit.target),calibrating)
    frames++
  }
  requestAnimationFrame(step)
}
resize()
window.addEventListener('resize',resize)
view('hero')
const stats=()=>({...bike.config,calls:film.calls,triangles:film.triangles,frames,
  geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,
  renderer:device,samples:film.samples,meshGroups:bike.names(),position:camera.position.toArray(),contacts:bike.contacts})
if(review){
  let exportRig:Bike
  // Each request captures the selection immediately. Finish reading the shared
  // rig's decal canvases before applying the next paint job.
  let pending=Promise.resolve()
  function save(){
    const config={...bike.config}
    const result=pending.then(()=>download(config))
    pending=result.catch(()=>{})
    return result
  }
  async function download(config:Configuration){
    exportRig??=new Bike(false)
    exportRig.configure(config)
    const {exportBike}=await import('./export')
    const data=await exportBike(exportRig.root)
    const a=document.createElement('a')
    a.href=URL.createObjectURL(data)
    a.download='Panigale-'+config.model.toUpperCase()+'-'+config.finish+'.glb'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  }
  Object.assign(window,{garage:{ready:true,set,stats,view,scene,bike,save}})
}else{
  mountUI(bike.config,set,view,frameBike)
  const start=document.getElementById('start')!
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    start.classList.add('ready')
    setTimeout(()=>start.remove(),350)
  }))
}
step()
