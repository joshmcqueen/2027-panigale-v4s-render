import * as T from 'three'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import { tools } from '../garage/tools'
import { architecture } from '../garage/architecture'
import { exterior } from '../garage/exterior'
import { floor } from '../garage/floor'

// A small HDR light stage mirrors the positions of the pit opening, dark tool
// wall and fluorescent strips. This gives the clearcoat a continuous reflection
// as it moves across different UV islands, without a downloaded HDR image.
function roomMap(renderer:T.WebGLRenderer){
  const room=new T.Scene()
  const panel=(color:number,power:number,w:number,h:number,x:number,y:number,z:number,tilt=0)=>{
    const material=new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power),side:T.DoubleSide})
    const panel=new T.Mesh(new T.PlaneGeometry(w,h),material)
    panel.position.set(x,y,z)
    panel.lookAt(0,0,0)
    panel.rotateZ(tilt)
    room.add(panel)
  }
  room.background=new T.Color(0x1f2126)
  panel(0x8b8884,.26,25,25,0,-3,0)
  panel(0xeaeff9,1.9,5.5,2.55,3.6,.85,0)
  panel(0xfff3db,5.5,.28,3.6,3.1,1.2,1.9)
  panel(0xc2cae3,.7,3.3,1.65,-2.0,1.2,-3)
  panel(0xfffefa,.35,3.6,1.3,.1,1.2,3.2)
  panel(0xcddded,7,3.8,.14,-.4,1.7,3.0)
  panel(0xf1eeee,7,4,.12,0,1.9,-3.7)
  panel(0xf5f2ea,2.0,1.25,2.7,-4,.6,.2)
  for(const x of [1.4,-.7,-2.8]){
    panel(0xfffcf8,15,.092,4.3,x,2.9,.03,Math.PI/2)
    panel(0xfffcf8,6.5,.067,4.3,x+.2,2.9,.03,Math.PI/2)
  }
  const generator=new T.PMREMGenerator(renderer)
  const target=generator.fromScene(room,0,0.025,100,{size:512})
  generator.dispose()
  room.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose()}})
  return target
}

export function setupRoom(renderer:T.WebGLRenderer, scene:T.Scene){
  RectAreaLightUniformsLib.init()
  const garage=new T.Group()
  garage.name='Autódromo Internacional do Algarve • PADDOCK 2027'
  const ground=floor()
  // As the camera passes outside the bay, peel away the near wall and
  // furniture only. Keep the complete floor plane for wide portrait views.
  const cutaway=new T.Plane()
  renderer.localClippingEnabled=true
  garage.add(tools(),architecture(),exterior())
  garage.traverse(o=>{
    if(o instanceof T.Mesh)for(const m of [o.material].flat()){
      if(m.isMeshStandardMaterial||m.isMeshBasicMaterial)m.clippingPlanes=[cutaway]
    }
  })
  garage.add(ground)
  scene.add(garage)
  scene.environment=roomMap(renderer).texture
  scene.environmentIntensity=.77
  scene.background=new T.Color(0xcdd6da)
  const sun=new T.DirectionalLight(0xffedd8,2.0)
  sun.position.set(3.95,3.55,-.36)
  sun.castShadow=true
  const d=2.05
  Object.assign(sun.shadow.camera,{left:-d,right:d,top:d,bottom:-d,near:.2,far:11})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.0015
  sun.shadow.bias=-.00022
  sun.shadow.radius=5
  scene.add(sun,sun.target)
  const light=(c:number,power:number,w:number,h:number,x:number,y:number,z:number)=>{
    const area = new T.RectAreaLight(c,power,w,h)
    area.position.set(x,y,z)
    area.lookAt(0,.52,0)
    scene.add(area)
    return area
  }
  light(0xfff6e9,2.6,4.1,2.4,3.53,1.55,.05)
  light(0xd8e3ff,10.8,3.1,.31,-.8,1.93,-1.95)
  light(0xfffdfa,9.5,3.1,.27,-1.05,2.6,1.32)
  light(0xfffbf6,3.6,2.48,1.5,1.21,1.42,2.95)
  return {garage,ground,sun,cutaway}
}

// Orthographic projection of the underside. A height-dependent penumbra
// keeps tire contact tight even when the rear wheel lifts off the floor.
export function contactShadow(renderer:T.WebGLRenderer, root:T.Group) {
  const w=3.2,h=2.2
  const source=new T.WebGLRenderTarget(1024,704)
  const stage=new T.Scene()
  const view=new T.OrthographicCamera(-w/2,w/2,h/2,-h/2,.001,2)
  view.position.set(0,-.04,0)
  view.up.set(0,0,-1)
  view.lookAt(0,0,0)
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`varying float height;
      void main(){ vec4 p=modelMatrix*vec4(position,1.); height=p.y;
        gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader:`varying float height;
      void main(){gl_FragColor=vec4(exp(-max(height,0.)*vec3(55.,8.,2.2)),1.);}`,
  })
  const plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.ShaderMaterial({
    uniforms:{ shadowMap2D:{value:source.texture} },
    vertexShader:`varying vec2 at;void main(){at=vec2(1.-uv.x,uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 at;uniform sampler2D shadowMap2D;
      void main(){
        float f=0.;
        for(int i=0;i<36;i++){
          float fi=float(i)+.5;
          float a=fi*2.399963;
          vec2 d=vec2(cos(a),sin(a))*sqrt(fi/36.)/vec2(3.2,2.2);
          f+=texture2D(shadowMap2D,at+d*.011).r*1.06;
          f+=texture2D(shadowMap2D,at+d*.075).g*.75;
          f+=texture2D(shadowMap2D,at+d*.25).b*.8;
        }
        gl_FragColor=vec4(.001,.001,.001,min(f/36.+.19*exp(-dot((at-.5)*vec2(4.,4.9),(at-.5)*vec2(4.,4.9))),.966));
      }`,
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
  }))
  plane.position.y=.0009
  plane.rotation.x=-Math.PI/2
  plane.renderOrder=-2
  const render=()=>{
    const parent=root.parent!
    stage.add(root)
    stage.overrideMaterial=mat
    stage.background=new T.Color(0)
    renderer.setRenderTarget(source)
    renderer.render(stage,view)
    renderer.setRenderTarget(null)
    parent.add(root)
  }
  return {plane,render}
}
