import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

const vertexShader=`
varying vec2 coord;
void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
`
// Depth-aware lens blur and contact shading are accumulated with the image.
// Work in linear space until display conversion, keeping metal highlights intact.
const fragmentShader=`
varying vec2 coord;
uniform sampler2D image,depth;
uniform vec2 resolution,range;
uniform float focus,seed,calibration,weight;
float distanceAt(vec2 uv){
  float z=texture2D(depth,uv).x;
  return range.x*range.y/(range.y-z*(range.y-range.x));
}
float hash(vec2 at){return fract(52.982*fract(dot(at,vec2(.06711,.005837))));}
void main(){
  float z=distanceAt(coord);
  vec3 light=texture2D(image,coord).rgb;
  float d=max(z-focus-.65,0.);
  float blur=min(1.,d/max(.2,z-.3)*1.8);
  float radius=resolution.y*.011*blur;
  float a=6.28318*fract(hash(gl_FragCoord.xy)+seed*.618);
  vec2 offset=vec2(cos(a),sin(a));
  mat2 spin=mat2(-.73737,.67549,-.67549,-.73737);
  if(calibration<.5){
    if(radius>.7){
      float wt=1.;
      for(int i=0;i<24;i++){
        offset=spin*offset;
        vec2 p=coord+(offset/resolution)*(radius*sqrt((float(i)+.5)/24.));
        float w=smoothstep(.35,.7,distanceAt(p)-focus);
        light+=texture2D(image,p).rgb*w;
        wt+=w;
      }
      light/=wt;
    }
    // Reduce spill beyond the work area.
    light*=mix(vec3(1.),vec3(.59,.63,.675),smoothstep(1.,2.75,z-focus));
    if(blur<.24){
      // Small photographic glow around LED guides and hot metal edges.
      vec3 bloom=vec3(0.);
      for(int i=0;i<10;i++){
        offset=spin*offset;
        float r=(float(i)+.75)/10.;
        vec3 source=texture2D(image,coord+offset*(resolution.y/resolution)*.019*r*r).rgb;
        bloom+=clamp(source-1.45,vec3(0.),vec3(5.));
      }
      light+=bloom*.0075;
    }
    if(blur<.55){
      float occ=0.;
      for(int i=0;i<12;i++){
        offset=spin*offset;
        float r=(float(i)+1.)/12.;
        vec2 dp=offset/resolution*min(95.,resolution.y*.083/max(.2,z))*r*r;
        float A=z-distanceAt(coord+dp);
        float B=z-distanceAt(coord-dp);
        // Opposed samples reject planar slopes.
        float s=max(.001,.006*r);
        occ+=smoothstep(0.,s*2.,A+B-s)*(1.-smoothstep(.024,.18,max(abs(A),abs(B))));
      }
      light*=1.-.82*occ/12.*(1.-blur);
    }
  }
  gl_FragColor=vec4(min(light,vec3(12)),weight);
}
`
const displayShader=`
varying vec2 coord;
uniform sampler2D image;
uniform float calibration,exposure;
vec3 tone(vec3 v) {
  v*=exposure;
  // Neutral shoulder preserves saturated paint and rolls off hot speculars.
  float low=min(v.r,min(v.g,v.b));
  v-=low<.08?low-6.25*low*low:.04;
  const float knee=.73;
  float peak=max(v.r,max(v.g,v.b));
  if(peak<knee)return v;
  float t=1.-knee;
  float k=1.-t*t/(peak+1.-2.*knee);
  return mix(v*(k/peak),vec3(k),1.-1./(1.+.055*(peak-k)));
}
void main(){
  vec2 p=coord-.5;
  float edge=max(.48,1.-dot(p,p)*1.32);
  vec3 color=texture2D(image,coord).rgb;
  color=tone(color*mix(edge,1.,calibration));
  color=pow(max(color,vec3(.00008)),vec3(1./2.2));
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
  gl_FragColor=vec4(color+grain*.007,1.);
}
`
function jitter(i:number,base:number) {
  let x=0,k=1
  while(i>0){k/=base;x+=k*(i%base);i=Math.floor(i/base)}
  return x-.5
}
export class Film{
  private target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
  private avg=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  private lens=new T.ShaderMaterial({
    uniforms:{
      image:{value:this.target.texture},depth:{value:this.target.depthTexture},
      resolution:{value:new T.Vector2()},range:{value:new T.Vector2()},
      weight:{value:1},focus:{value:2},seed:{value:0},calibration:{value:0}
    },
    vertexShader,fragmentShader,
    transparent:true,depthTest:false,depthWrite:false,
  })
  private output=new T.ShaderMaterial({vertexShader,fragmentShader:displayShader,depthTest:false,depthWrite:false,
    uniforms:{image:{value:this.avg.texture},calibration:{value:0},exposure:{value:1.0}}})
  private quad=new FullScreenQuad()
  samples=0
  triangles=0
  calls=0
  constructor(private renderer:T.WebGLRenderer) {}
  resize(w:number,h:number){
    this.renderer.setSize(w,h,false)
    this.target.setSize(w,h)
    this.avg.setSize(w,h)
    this.lens.uniforms.resolution.value.set(w,h)
    this.samples=0
  }
  draw(scene:T.Scene,cam:T.PerspectiveCamera|T.OrthographicCamera,focus:number,calibrate=false){
    const r=this.renderer, i=this.samples
    const {width:w,height:h}=this.target
    const offsetY=cam.view?.enabled?cam.view.offsetY:0
    if(i>0){
      cam.setViewOffset(w,h,jitter(i,2),offsetY+jitter(i,3),w,h)
    }
    r.setRenderTarget(this.target)
    r.render(scene,cam)
    this.triangles=r.info.render.triangles
    this.calls=r.info.render.calls
    if(i>0){
      if(offsetY)cam.setViewOffset(w,h,0,offsetY,w,h)
      else cam.clearViewOffset()
    }
    const u=this.lens.uniforms
    u.focus.value=focus
    u.range.value.set(cam.near,cam.far)
    u.calibration.value=this.output.uniforms.calibration.value=Number(calibrate)
    u.seed.value=i
    u.weight.value=1/(i+1)
    this.quad.material=this.lens
    r.autoClear=false
    r.setRenderTarget(this.avg)
    this.quad.render(r)
    this.quad.material=this.output
    r.setRenderTarget(null)
    this.quad.render(r)
    r.autoClear=true
    this.samples++
  }
}
