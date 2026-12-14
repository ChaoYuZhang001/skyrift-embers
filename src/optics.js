import * as T from 'three'

const vertexShader=`
 varying vec2 st;
 void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
`

// Work in scene-linear light. Spread bright details at quarter size so individual
// lanterns and the exposed sky can illuminate the neighbouring silhouette.
const filter=`
 varying vec2 st;
 uniform sampler2D picture;
 uniform vec2 delta;
 uniform float isolate;
 vec3 get(vec2 p){
   vec3 c=texture2D(picture,p).rgb;
   float bright=max(c.r,max(c.g,c.b));
   return min(c,vec3(3.))*mix(1.,smoothstep(.52,1.34,bright),isolate);
 }
 void main(){
   vec3 c=.227027*get(st);
   c+=.316216*(get(st+delta*1.384615)+get(st-delta*1.384615));
   c+=.070270*(get(st+delta*3.230769)+get(st-delta*3.230769));
   gl_FragColor=vec4(c,1.);
 }
`
const finalShader=`
 varying vec2 st;
 uniform sampler2D picture,depthImage,veil;
 uniform vec2 clipPlane,texel;
 uniform float aperture,focus,night,scale;
 float depth(vec2 uv){
   float z=textureLod(depthImage,uv,0.).r;
   return clipPlane.x*clipPlane.y/(clipPlane.y-(clipPlane.y-clipPlane.x)*z);
 }
 // World-space depth falloff prevents distant scenery from adding false contact shadows.
 float contact(float center){
   vec2 d=texel*clamp(scale*.31/center,2.,22.);
   vec2 stepDir=vec2(.934,.357);
   float occ=0.;
   for(int i=0;i<5;i++){
     vec2 axis=stepDir*d*(.31+.16*float(i));
     float a=center-depth(st+axis);
     float b=center-depth(st-axis);
     float weight=(1.-smoothstep(.24,1.6,max(abs(a),abs(b))));
     occ+=weight*smoothstep(.009,.22,max(a,b)+min(0.,min(a,b)));
     stepDir=mat2(.309,.951,-.951,.309)*stepDir;
   }
   return 1.-.065*occ;
 }
 vec3 lens(vec3 c,float z){
   float radius=aperture*clamp(abs(1.-focus/z)-.13,0.,1.);
   if(radius<.65)return c;
   vec2 p=vec2(.8,.6);
   vec3 sum=c;
   float weights=1.;
   for(int i=0;i<18;i++){
     p=mat2(-.73737,.67549,-.67549,-.73737)*p;
     vec2 q=st+texel*p*radius*sqrt((1.+float(i))/18.);
     float k=smoothstep(.06,.23,abs(1.-focus/depth(q)));
     sum+=textureLod(picture,q,0.).rgb*k;
     weights+=k;
   }
   return sum/weights;
 }
 void main(){
   float z=depth(st);
   vec3 rgb=texture2D(picture,st).rgb;
   if(aperture>.01)rgb=lens(rgb,z);
   if(z<32.)rgb*=contact(z);
   vec3 spill=texture2D(veil,st).rgb;
   rgb+=spill*(.073+night*.255);
   float l=dot(rgb,vec3(.2126,.7152,.0722));
   vec3 cool=vec3(.76,.91,1.17);
   vec3 key=mix(vec3(1.13,1.02,.905),vec3(1.03,1.02,1.12),night);
   rgb*=mix(cool,key,smoothstep(.01,.47,l));
   // Film shoulder and toe with a small lift retained in the darkest blues.
   rgb=max(rgb*mix(.76,.92,night)-.003,vec3(0.));
   vec3 tone=(rgb*(1.76*rgb+.16))/(rgb*(1.54*rgb+.62)+.17);
   tone=mix(vec3(dot(tone,vec3(.2126,.7152,.0722))),tone,.96);
   gl_FragColor=vec4(tone+vec3(.001,.003,.008),1.);
   #include <colorspace_fragment>
 }
`

export function createOptics(renderer,scene,camera,coarse){
 const viewport=new T.Vector2()
 let screen,blurA,blurB,composite,pass,quad
 const supported=renderer.extensions.has('EXT_color_buffer_float')
 function init(){
   screen=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1),samples:coarse?0:2})
   blurA=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
   blurB=blurA.clone()
   const shader=(fragmentShader,params)=>new T.ShaderMaterial({
     vertexShader,fragmentShader,depthTest:false,depthWrite:false,blending:T.NoBlending,
     uniforms:Object.fromEntries(Object.entries(params).map(([k,value])=>[k,{value}]))
   })
   pass=shader(filter,{picture:null,delta:new T.Vector2(),isolate:1})
   composite=shader(finalShader,{picture:screen.texture,depthImage:screen.depthTexture,veil:blurB.texture,
     clipPlane:new T.Vector2(camera.near,camera.far),texel:new T.Vector2(),scale:1,focus:0,aperture:0,night:0})
   quad=new T.Mesh(new T.PlaneGeometry(2,2),pass)
   quad.frustumCulled=false
 }
 const lensCamera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 function paint(layer,destination){
   quad.material=layer
   renderer.setRenderTarget(destination)
   renderer.render(quad,lensCamera)
 }
 function render(quality,night,focus,world=scene){
   if(!supported||quality==='speed'){
     if(screen){
       screen.dispose();blurA.dispose();blurB.dispose()
       pass.dispose();composite.dispose();quad.geometry.dispose()
       screen=null
     }
     renderer.render(world,camera)
     return
   }
   if(!screen)init()
   renderer.getDrawingBufferSize(viewport)
   const w=viewport.x,h=viewport.y
   if(w!==screen.width||h!==screen.height){
     screen.setSize(w,h)
     for(const rt of [blurA,blurB])rt.setSize(Math.ceil(w/4),Math.ceil(h/4))
   }
   renderer.setRenderTarget(screen)
   renderer.render(world,camera)
   const blur=pass.uniforms
   blur.picture.value=screen.texture;blur.isolate.value=1
   blur.delta.value.set(1.4/blurA.width,0)
   paint(pass,blurA)
   blur.picture.value=blurA.texture;blur.isolate.value=0
   blur.delta.value.set(0,1.4/blurA.height)
   paint(pass,blurB)
   const u=composite.uniforms
   u.texel.value.set(1/w,1/h)
   u.scale.value=h/(2*Math.tan(camera.fov*Math.PI/360))
   u.night.value=night
   u.focus.value=focus
   u.aperture.value=focus?Math.min(14,h*.011)*Math.min(1,5/focus):0
   paint(composite,null)
 }
 render.prepare=quality=>{
   if(!supported||quality==='speed')return
   init()
   renderer.setRenderTarget(blurA)
   renderer.compile(quad,lensCamera)
   renderer.setRenderTarget(null)
   quad.material=composite
   renderer.compile(quad,lensCamera)
   renderer.setRenderTarget(screen)
 }
 return render
}
