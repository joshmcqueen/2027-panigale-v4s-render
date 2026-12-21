import * as T from 'three'

/**
 * The floor clearcoat sees a deliberately soft, low-resolution reflection.
 * Re-render the current bike from below the floor on a move or configuration
 * change, then reuse the mip chain for every remaining accumulation sample.
 */
export function floorReflection(renderer:T.WebGLRenderer,scene:T.Scene,garage:T.Group,ground:T.Mesh){
  const reflected=new T.PerspectiveCamera()
  const target=new T.WebGLRenderTarget(512,320,{
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,type:T.HalfFloatType,
  })
  const resolution=new T.Vector2()
  const look=new T.Vector3()
  const previous=new T.Color()
  const material=ground.material as T.MeshStandardMaterial
  material.onBeforeCompile=shader=>{
    shader.uniforms.reflectionMap={value:target.texture}
    shader.uniforms.reflectionSize={value:resolution}
    shader.fragmentShader=`
      uniform sampler2D reflectionMap;
      uniform vec2 reflectionSize;
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=gl_FragCoord.xy/reflectionSize;
      p.y=1.-p.y;
      float slope=abs(dot(normal,normalize(vViewPosition)));
      float gloss=1.-roughnessFactor;
      // Small normal perturbations break up the image in worn epoxy.
      vec4 glaze=textureLod(reflectionMap,p+normal.xy*.003,2.65+roughnessFactor*3.);
      float f=(.038+.25*pow(1.-slope,3.))*gloss;
      outgoingLight+=f*(glaze.rgb-outgoingLight*glaze.a);
      #include <opaque_fragment>
    `)
  }
  return (lens:T.PerspectiveCamera)=>{
    renderer.getDrawingBufferSize(resolution)
    const aspect=resolution.width/resolution.height
    target.setSize(Math.round(Math.min(512,384*aspect)),Math.round(Math.min(384,512/aspect)))
    reflected.copy(lens)
    // The shader flips the reflection vertically, including the dock offset.
    if(reflected.view?.enabled){
      reflected.view.offsetY*=-1
      reflected.updateProjectionMatrix()
    }
    reflected.position.y=-lens.position.y
    lens.getWorldDirection(look)
    look.y=-look.y
    reflected.lookAt(look.add(reflected.position))
    const background=scene.background
    const alpha=renderer.getClearAlpha()
    renderer.getClearColor(previous)
    garage.visible=false
    scene.background=null
    renderer.setClearColor(0,0)
    renderer.setRenderTarget(target)
    renderer.render(scene,reflected)
    renderer.setRenderTarget(null)
    scene.background=background
    renderer.setClearColor(previous,alpha)
    garage.visible=true
  }
}
