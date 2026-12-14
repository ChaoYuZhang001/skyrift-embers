import * as T from 'three'

const {sin,cos,PI,min,max,exp,sqrt}=Math
const lifetime=.65, strands=6, steps=48, rings=3, rim=96, pieces=32
const clamp=x=>min(1,max(0,x))
const ease=x=>x*x*(3-2*x)

// Centrelines are in the strike's local frame. Extrude across the projected
// tangent so even the strands travelling straight past the camera keep their ink.
function brush(parent){
  const shape=new T.BufferGeometry(), indices=[]
  let count=0
  function strip(n){
    for(let i=0;i<n;i++){
      const v=count+i*2
      indices.push(v,v+1,v+2,v+2,v+1,v+3)
    }
    count+=2*(n+1)
  }
  for(let i=0;i<strands;i++)strip(steps)
  for(let i=0;i<rings;i++)strip(rim)
  for(let i=0;i<pieces;i++)strip(2)
  shape.setIndex(indices)
  function stream(name){
    const a=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
    shape.setAttribute(name,a)
    return a
  }
  const points=stream('position'), tangent=stream('direction'), ink=stream('stroke')
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,toneMapped:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    vertexShader:`
      attribute vec3 direction,stroke;
      varying vec3 pigment;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 d=mat3(modelViewMatrix)*direction;
        vec3 across=cross(d,p.xyz);
        p.xyz+=across*inversesqrt(max(dot(across,across),1.e-9))*stroke.x;
        pigment=vec3(sign(stroke.x),stroke.yz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 pigment;
      void main(){
        float v=abs(pigment.x);
        float aa=clamp(.5*fwidth(pigment.x),.025,.36);
        float silk=1.-smoothstep(.24-aa,.33+aa,v);
        float thread=1.-smoothstep(.04,.085+aa,abs(pigment.x-.12));
        float corona=pow(max(0.,1.-v),3.);
        vec3 ivory=vec3(2.2,1.94,1.38);
        vec3 hue=pigment.z>1.5?ivory:(pigment.z>.5?vec3(2.,.67,.055):vec3(.018,1.58,1.2));
        vec3 light=mix(hue,ivory,thread*.78);
        gl_FragColor=vec4(light,1.);
        #include <colorspace_fragment>
        // Colored centre plus an additive falloff, also on the direct sRGB path.
        gl_FragColor.rgb*=pigment.y*(.69*silk+.49*corona);
        gl_FragColor.a=min(.9,pigment.y*silk*.77);
      }`
  })
  const mesh=new T.Mesh(shape,material)
  mesh.name='Echo / silk and afterglow'
  mesh.frustumCulled=false
  parent.add(mesh)
  let cursor=0,start=0
  function point(x,y,z,width,power,color){
    points.setXYZ(cursor,x,y,z)
    points.setXYZ(cursor+1,x,y,z)
    ink.setXYZ(cursor,-width,power,color)
    ink.setXYZ(cursor+1,width,power,color)
    cursor+=2
  }
  function end(){
    const a=points.array
    for(let i=start;i<cursor;i+=2){
      const j=3*max(start,i-2),k=3*min(cursor-2,i+2)
      const x=a[k]-a[j],y=a[k+1]-a[j+1],z=a[k+2]-a[j+2]
      tangent.setXYZ(i,x,y,z)
      tangent.setXYZ(i+1,x,y,z)
    }
    start=cursor
  }
  function upload(){
    points.needsUpdate=tangent.needsUpdate=ink.needsUpdate=true
    start=cursor=0
  }
  return {point,end,upload}
}

// An off-centre, split girdle gives the crystal an irregular fractured silhouette.
function crystals(parent){
  const vertices=[],colors=[]
  const facets=[[.91,.1,.24],[-.32,-.2,.68],[-.79,.18,-.09],[.18,.05,-.74]]
  const top=[.28,1,-.13],bottom=[-.18,-.72,.13]
  const tones=[[1.92,.97,.24],[.77,.235,.024],[2.5,1.95,.98],[1.31,.54,.053]]
  function face(a,b,c,tone){
    vertices.push(...a,...b,...c)
    colors.push(...tone,...tone,...tone)
  }
  for(let i=0;i<4;i++){
    const a=facets[i],b=facets[(i+1)%4]
    face(top,b,a,tones[i])
    face(bottom,a,b,tones[(i+1)%4])
  }
  const shape=new T.BufferGeometry()
  shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  shape.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const chips=new T.InstancedMesh(shape,new T.MeshBasicMaterial({
    vertexColors:true,toneMapped:false,transparent:true,depthWrite:false
  }),pieces)
  chips.instanceMatrix.setUsage(T.DynamicDrawUsage)
  chips.frustumCulled=false
  chips.name='Echo / fractured amber'
  chips.renderOrder=1
  parent.add(chips)
  return chips
}

function prepare(scene){
  const root=new T.Group()
  root.name='Echo strike'
  const {point,end,upload}=brush(root),chips=crystals(root)
  const pose=new T.Object3D(),flash=new T.Color()
  const spray=Array.from({length:pieces},(_,i)=>{
    const a=i*2.399963+.31
    return {a,x:cos(a),y:sin(a),speed:1.28+.53*sin(4.3*i+.63),z:.26+.67*sin(i*8.65),
      size:i%4===0?.19:.043+.063*(.5+.5*sin(i*6.79)),spin:sin(i*4.4+.7)*12}
  })
  scene.add(root)
  let reach,drop,broken
  function align(from,to,shatter){
    const dx=from.x-to.x,dz=from.z-to.z,d=Math.hypot(dx,dz)
    // The carved mask projects roughly 1.5 m from Dusk's body.
    const offset=min(d*.55,1.57)
    root.rotation.y=Math.atan2(dx,dz)
    root.position.set(to.x+sin(root.rotation.y)*offset,to.y+2.55,to.z+cos(root.rotation.y)*offset)
    reach=d-offset
    drop=from.y+1.32-root.position.y
    broken=!!shatter
    root.visible=true
  }
  function paint(t){
    const scale=broken?1.21:1
    const fan=(.65+min(.42,reach*.071))*scale
    // Paired brushstrokes, ivory selvedges and two loose trailing threads.
    for(let j=0;j<strands;j++){
      const pair=j>>1,phase=(j%2)*PI
      const head=clamp((t+.104-.023*pair)/.149)
      const tail=ease(clamp((t-.047-.023*pair)/.393))
      const fade=1-ease(clamp((t-.185-.023*pair)/.254))
      for(let i=0;i<=steps;i++){
        const q=i/steps,u=tail+(head-tail)*q
        const taper=sqrt(max(0,sin(PI*q))),arc=sin(PI*u)
        const angle=phase+5.5*u-.61-7.2*t+.39*sin(6*u+phase)+pair*.155
        const r=fan*arc*(1+pair*.115)
        const x=r*cos(angle),y=drop*(1-u)+arc*.21+r*.72*sin(angle)
        const pulse=exp(-95*(u-.08-3.87*t)**2)
        const pressure=.72+.33*sin(10*u+phase-11*t)+.44*pulse
        const width=(pair===0?.208:pair===1?.039:.028)*pressure*taper
        const strength=(pair===0?1:pair===1?.86:.62)*fade*taper*(.86+.41*pulse)
        point(x,y,reach*(1-u),width,strength,pair===1?2:j%2)
      }
      end()
    }
    // Two echo fronts follow the first shock. The tilted gold rim fractures
    // into rotating scallops, keeping the centre open throughout.
    for(let j=0;j<rings;j++){
      const age=clamp((t-j*.048)/(.42+j*.057))
      const wave=1-(1-age)**3
      const radius=scale*(.16+wave*(1.46-j*.145))
      const strength=(j===0?1:ease(clamp(age*9)))*(1-ease(age))
      for(let i=0;i<=rim;i++){
        const a=2*PI*i/rim+j*.84+t*(j===1?-1.8:2.36)
        const segment=.5+.5*cos(8*a+13*t)
        const r=radius*(1+(j===1?.049:.014)*segment)
        const crest=j===0?.66+.34*segment:j===1?segment*segment:.63*segment
        const width=(j===0?.116:.069)*(.74+crest*.36)*(1-.48*age)
        point(r*cos(a),r*sin(a),.07+.22*age+r*sin(a+j)*(j===1?.46:-.14),
          width,strength*crest,j===0&&broken?1:j)
      }
      end()
    }
    const fade=1-ease(clamp((t-.31)/.34))
    const push=1-exp(-4.15*t)
    const fly=scale*(.079+1.1*push)
    const glow=exp(-9*t)
    for(let i=0;i<pieces;i++){
      const s=spray[i],radius=fly*s.speed
      const x=s.x*radius,y=s.y*radius+t*.83-4.18*t*t,z=.081+s.z*fly
      const size=s.size*(broken?1.27:.93)*sqrt(fade)
      pose.position.set(x,y,z)
      pose.rotation.set(t*s.spin,.26*s.a+t*5.7,s.a-PI*.5+t*s.spin*.49)
      pose.scale.set(size*.46,size,size*.39)
      pose.updateMatrix()
      chips.setMatrixAt(i,pose.matrix)
      const glint=max(0,cos(s.a+t*19))**12
      chips.setColorAt(i,flash.setRGB(1+glint*.73,.9+glint*.76,.71+glint*2.1))
      const length=min(.87,(.37+.21*cos(i))*exp(-4.6*t)/(push+.14))
      const width=(.026+s.size*.4)*scale
      const power=fade*(.39+glow*.77+glint*.49)
      const tint=i%5===0?0:i%3===0?2:1
      point(x*(1-length),y-(s.y*radius-t*t*4)*length,z-s.z*fly*length,0,0,tint)
      point(x*(1-length*.23),y-(s.y*radius-t*t*4)*length*.23,z-s.z*fly*length*.23,width,power,tint)
      point(x,y,z,.47*width,power,tint)
      end()
    }
    chips.material.opacity=fade
    chips.instanceMatrix.needsUpdate=chips.instanceColor.needsUpdate=true
    upload()
  }
  return {root,align,paint}
}

export function createEchoStrike(scene){
  let effect,time=lifetime
  function trigger(from,to,broken=false){
    effect??=prepare(scene)
    effect.align(from,to,broken)
    time=0
    effect.paint(time)
  }
  function clear(){
    time=lifetime
    if(effect)effect.root.visible=false
  }
  function update(dt){
    if(time>=lifetime)return
    time+=dt
    if(time>=lifetime)clear()
    else effect.paint(time)
  }
  return {trigger,update,clear}
}
