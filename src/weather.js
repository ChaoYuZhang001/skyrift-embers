import * as T from 'three'

const smooth=T.MathUtils.smoothstep
export function forecast(mode,seconds){
 if(mode==='clear')return {rain:0,wet:0}
 if(mode==='rain')return {rain:1,wet:1}
 if(mode==='after')return {rain:0,wet:.89}
 const t=seconds%330
 return {rain:smooth(t,98,121)*(1-smooth(t,163,186)),wet:smooth(t,103,129)*(1-smooth(t,188,273))}
}

// Tiles follow the original stone UVs. Water levels and wave centers stay in world space.
const surface=`
 varying vec3 street;
 uniform sampler2D reflection,grain;
 uniform float stormTime,wetness,shower,hasMirror;
 uniform mat4 mirrorVP;
 uniform vec3 veilColor,footprints[4];
 float grit(vec2 p){return texture2D(grain,p/128.).r;}
 float impact(vec2 x,float phase){
   float radius=phase*.17;
   float dist=abs(length(x)-radius);
   return (1.-smoothstep(.002,.015,dist))*(1.-phase)*smoothstep(.0,.12,phase);
 }
 float drops(vec2 p){
   vec2 q=p*1.65;
   vec2 id=floor(q);
   float seed=grit(id+.5);
   float t=stormTime*(1.43+seed*.7)+seed*97.;
   vec2 key=id+vec2(floor(t)*11.,0.)+.5;
   vec2 c=.28+.44*vec2(grit(key),grit(key+41.));
   return impact((fract(q)-c)/1.65,fract(t));
 }
 vec3 pavement(vec3 light,vec2 tile){
   vec2 p=street.xz;
   vec3 view=cameraPosition-street;
   float dist=length(view);
   float closeUp=1.-smoothstep(6.,19.,dist);
   vec2 grid=tile*vec2(4.,8.);
   grid.x+=.5*mod(floor(grid.y),2.);
   vec2 joint=(.5-abs(fract(grid)-.5))*vec2(1.,.5);
   float lip=1.-smoothstep(.003,.027,min(joint.x,joint.y));
   float vein=grit(p*17.)-.5;
   float pores=grit(p*68.)-.5;
   light*=1.+closeUp*(.091*vein+.11*pores-.18*lip);
   if(wetness<.001||dist>57.)return light;
   float level=.43*grit(p*1.24)+.31*grit(p*.6+18.)+.18*grit(p*3.9)+.08*vein+.025*pores;
   float depth=smoothstep(.395,.55,level-(1.-wetness)*.19-lip*.084);
   float pool=wetness*(.14+.86*depth);
   float rings=0.;
   if(closeUp>0.){
     if(shower>.01)rings=shower*(.8*drops(p)+.44*drops(p*.78+13.));
     for(int i=0;i<4;i++){
       vec3 foot=footprints[i];
       float phase=(stormTime-foot.z)*1.12;
       if(phase>=0.&&phase<1.)rings+=impact((p-foot.xy)*.31,phase)*1.65;
     }
   }
   rings*=closeUp*pool;
   float edge=pow(1.-abs(view.y)/dist,3.);
   vec3 glow=veilColor;
   if(hasMirror>.5){
     vec4 proj=mirrorVP*vec4(p.x,.016,p.y,1.);
     vec2 st=.5+.5*proj.xy/max(.001,proj.w);
     vec2 ripple=vec2(vein,grit(p*10.+.25*stormTime)-.5);
     st+=ripple*(.004+.019*(1.-depth)+.035*rings);
     vec2 smear=vec2(.0007,.003+.018*(1.-depth)+.009*rings);
     glow=.48*texture2D(reflection,st).rgb+.26*(texture2D(reflection,st+smear).rgb+texture2D(reflection,st-smear).rgb);
   }
   vec3 base=light*mix(vec3(1.),vec3(.44,.49,.59),wetness);
   vec3 wet=mix(base,glow,pool*(.53+.37*edge));
   wet+=rings*vec3(.25,.32,.38);
   return mix(wet,light,smoothstep(34.,57.,dist));
 }
`

// Anchor each streak to a repeating volume around the viewer to avoid camera-locked rain.
function streaks(scene,uniforms,lite){
 const count=lite?2300:5000
 const g=new T.BufferGeometry()
 let seed=659
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const data=new Float32Array(count*6)
 for(let i=0;i<data.length;i+=6)for(let j=0;j<3;j++)data[i+j]=data[i+j+3]=rand()
 g.setAttribute('position',new T.BufferAttribute(data,3))
 const rain=new T.LineSegments(g,new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,
   vertexShader:`
    uniform float shower,stormTime;
    varying float alpha;
    void main(){
      float tip=float(gl_VertexID%2);
      float v=12.+6.*position.x;
      vec3 box=vec3(34.,17.,34.);
      vec3 velocity=vec3(1.65,-v,.63);
      vec3 world=position*box+velocity*stormTime;
      world=mod(world-cameraPosition+.5*box,box)-.5*box+cameraPosition;
      world+=velocity*(.012+.013*position.y)*tip;
      float d=distance(cameraPosition,world);
      alpha=(.05+.28*tip)*shower*smoothstep(1.5,4.,d)*(1.-smoothstep(11.,17.,d));
      float x=abs(world.x);
      bool sheltered=x>4.8&&x<8.&&min(abs(world.z-14.),abs(world.z-6.5))<2.07;
      if(world.y<.09||(sheltered&&world.y<3.35))alpha=0.;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
   fragmentShader:`
    varying float alpha;
    void main(){
      gl_FragColor=vec4(.67,.83,1.,alpha);
      #include <colorspace_fragment>
    }`
 }))
 rain.frustumCulled=false
 rain.renderOrder=8
 scene.add(rain)
 return rain
}

export function createWeather(scene,sky,lite){
 const streets=[]
 const steps=Array.from({length:4},()=>new T.Vector3(0,0,-10))
 const uniforms={stormTime:{value:0},wetness:{value:0},shower:sky.material.uniforms.shower,
   hasMirror:{value:0},reflection:{value:null},mirrorVP:{value:new T.Matrix4()},
   footprints:{value:steps},veilColor:{value:scene.fog.color},grain:sky.material.uniforms.noiseT}
 let rain,step=0,target,previous=-1
 const mirror=new T.PerspectiveCamera(),size=new T.Vector2(),aim=new T.Vector3()
 const clip=new T.Plane(),normal=new T.Vector3(0,1,0),corner=new T.Vector4()
 const view=new T.Matrix4(),frustum=new T.Frustum(),skyOrigin=new T.Vector3()
 function pave(tile){
   const m=tile.material
   tile.geometry.computeBoundingBox()
   streets.push({tile,box:new T.Box3(),visible:true})
   m.onBeforeCompile=shader=>{
     Object.assign(shader.uniforms,uniforms)
     shader.vertexShader='varying vec3 street;\n'+shader.vertexShader.replace('#include <begin_vertex>',
       '#include <begin_vertex>\nstreet=(modelMatrix*vec4(position,1.)).xyz;')
     shader.fragmentShader=surface+shader.fragmentShader.replace('#include <opaque_fragment>',
       'outgoingLight=pavement(outgoingLight,vMapUv);\n#include <opaque_fragment>')
   }
 }
 function update(t,mode){
   const {wet,rain:power}=forecast(mode,t)
   uniforms.stormTime.value=t
   uniforms.wetness.value=wet
   uniforms.shower.value=power
   if(power>.002&&!rain)rain=streaks(scene,uniforms,lite)
   if(rain)rain.visible=power>.002
   return power
 }
 function reflect(renderer,camera,quality,skip){
   uniforms.hasMirror.value=0
   const eye=camera.position,t=uniforms.stormTime.value
   if(skip||quality==='speed'||uniforms.wetness.value<.01||eye.y>16||eye.y<.12)return
   camera.updateMatrixWorld()
   frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   if(!streets.some(({tile,box})=>{
     if(box.isEmpty())box.setFromObject(tile)
     return box.distanceToPoint(eye)<40&&frustum.intersectsBox(box)
   }))return
   renderer.getDrawingBufferSize(size)
   const scale=Math.min(.55,(lite?476:830)/Math.max(size.x,size.y))
   const w=Math.max(1,Math.round(size.x*scale)),h=Math.max(1,Math.round(size.y*scale))
   if(!target){
     target=new T.WebGLRenderTarget(w,h)
     uniforms.reflection.value=target.texture
   }else if(w!==target.width||h!==target.height){
     target.setSize(w,h)
     previous=-1
   }
   uniforms.hasMirror.value=1
   if(t===previous)return
   // Reflect the eye and both basis vectors, then use the ground as the oblique near plane.
   mirror.position.copy(eye)
   mirror.position.y=.032-eye.y
   camera.getWorldDirection(aim).reflect(normal).add(mirror.position)
   mirror.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(normal)
   mirror.lookAt(aim)
   mirror.updateMatrixWorld()
   mirror.near=camera.near
   mirror.far=camera.far
   const matrix=mirror.projectionMatrix.copy(camera.projectionMatrix)
   uniforms.mirrorVP.value.multiplyMatrices(matrix,mirror.matrixWorldInverse)
   clip.set(normal,-.043).applyMatrix4(mirror.matrixWorldInverse)
   const e=matrix.elements,n=clip.normal
   corner.set(Math.sign(n.x)/e[0],Math.sign(n.y)/e[5],-1,(1+e[10])/e[14])
   const factor=2/(n.x*corner.x+n.y*corner.y-n.z+clip.constant*corner.w)
   e[2]=n.x*factor
   e[6]=n.y*factor
   e[10]=n.z*factor+1
   e[14]=clip.constant*factor
   mirror.projectionMatrixInverse.copy(matrix).invert()
   const savedTarget=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate
   const showRain=rain?.visible
   try{
     streets.forEach(s=>{s.visible=s.tile.visible;s.tile.visible=false})
     if(rain)rain.visible=false
     skyOrigin.copy(sky.position)
     sky.position.copy(mirror.position)
     renderer.shadowMap.autoUpdate=false
     renderer.setRenderTarget(target)
     renderer.render(scene,mirror)
     previous=t
   }finally{
     renderer.setRenderTarget(savedTarget)
     renderer.shadowMap.autoUpdate=auto
     sky.position.copy(skyOrigin)
     if(rain)rain.visible=showRain
     streets.forEach(s=>{s.tile.visible=s.visible})
   }
 }
 function footprint(p,t,facing){
   if(uniforms.wetness.value<=0||p.y>.15)return
   const side=step%2?.14:-.14
   steps[step].set(p.x+side*Math.cos(facing),p.z-side*Math.sin(facing),t)
   step=(step+1)%steps.length
 }
 return {update,pave,reflect,footprint,get rain(){return uniforms.shower.value}}
}
