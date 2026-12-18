import * as T from 'three'
import type {OrbitControls} from 'three/addons/controls/OrbitControls.js'

type Shot = [number[], number[]]
const shots: Record<string,Shot> = {
  hero:[[1.64,.94,2.44],[.105,.475,0]],
  leftRear:[[-1.92,1.01,-2.63],[-.177,.425,0]],
  profile:[[.01,.81,3],[-.075,.48,0]],
  leftSide:[[.01,.83,-3],[-.075,.48,0]],
  nose:[[1.87,.93,.51],[.59,.792,.04]],
  rim:[[-1.04,.56,1.48],[-.685,.368,.1]],
  exhaust:[[-1.68,1.04,.65],[-.76,.818,.04]],
  cockpit:[[-.14,1.42,.006],[.477,.912,0]],
}

export function cameraMoves(lens:T.PerspectiveCamera, controls:OrbitControls){
  const offset=new T.Vector3()
  const start=new T.Spherical(), end=new T.Spherical()
  const from=new T.Vector3(), to=new T.Vector3()
  const minimum=new T.Vector3(-1,.21,-.37), maximum=new T.Vector3(1,1.16,.37)
  let t0=0
  controls.addEventListener('start',()=>{t0=0})
  function draw(t:number){
    controls.target.lerpVectors(from,to,t)
    offset.setFromSphericalCoords(
      T.MathUtils.lerp(start.radius,end.radius,t),
      T.MathUtils.lerp(start.phi,end.phi,t),
      T.MathUtils.lerp(start.theta,end.theta,t),
    )
    lens.position.copy(controls.target).add(offset)
  }
  return {
    move(name:string,animate:boolean){
      controls.enableDamping=false
      controls.update()
      controls.enableDamping=true
      const [eye,target]=shots[name]??shots.hero
      to.fromArray(target)
      from.copy(controls.target)
      start.setFromVector3(offset.copy(lens.position).sub(from))
      end.setFromVector3(offset.fromArray(eye).sub(to))
      end.theta=start.theta+T.MathUtils.euclideanModulo(end.theta-start.theta+Math.PI,Math.PI*2)-Math.PI
      t0=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?performance.now():0
      if(!t0)draw(1)
      controls.update()
    },
    update(){
      if(t0){
        const t=Math.min(1,(performance.now()-t0)/780)
        draw(t*t*(3-2*t))
        if(t===1)t0=0
      }
      controls.update()
      // Constrain panning to the motorcycle without changing the eye angle.
      offset.copy(controls.target)
      controls.target.clamp(minimum,maximum)
      lens.position.sub(offset.sub(controls.target))
    }
  }
}
