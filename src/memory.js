import * as T from 'three'
import {createHand} from './hand.js'

const {PI,sin,cos,min,max,exp,pow}=Math
const tau=2*PI
const smooth=u=>{u=min(1,max(0,u));return u*u*(3-2*u)}
const paint=(color,props={})=>new T.MeshStandardMaterial({color,...props})
function add(parent,geometry,material,x=0,y=0,z=0){
  const mesh=new T.Mesh(geometry,material)
  mesh.position.set(x,y,z)
  mesh.castShadow=mesh.receiveShadow=true
  parent.add(mesh)
  return mesh
}
const unit=new T.BoxGeometry()
function block(parent,m,x,y,z,w,h,d){
  const b=add(parent,unit,m,x,y,z)
  b.scale.set(w,h,d)
  return b
}

// The outer whorl grows toward an open, nacre-lined lip. Keep an outline
// of the actual surface to find its lowest point at every angle of roll.
function nautilus(parent){
  const body=new T.Group()
  parent.add(body)
  body.scale.z=1.16
  const vertices=[],colors=[],indices=[],hull=[]
  const amber=new T.Color(0xbc4924),cream=new T.Color(0xffecbf)
  const lip=new T.Color(0xffb878),shade=new T.Color(0x592345),blue=new T.Color(0x70f6de)
  const n=576,m=56
  for(let i=0;i<=n+40;i++){
    const inner=i>n, u=min(1,i/n), v=max(0,(i-n)/40)
    const a=(u-1)*tau*3.05-.48-v*.81
    const r=.094*exp((a+.48)*.266)
    let best=0
    for(let j=0;j<=m;j++){
      const b=j/m*tau, groove=a*22+1.62*sin(b+.4)+.76*cos(3*a)
      const edge=.0035*pow(max(0,cos(groove*3)),6)+.012*sin(groove)
      const thick=(.753+edge+.065*pow(u,90))*(1-.12*smooth(v*10)-.88*pow(v,4))
      const radial=r*(1+thick*cos(b))
      const x=radial*cos(a)-.038,y=radial*sin(a)+.016,z=r*thick*1.18*sin(b)
      vertices.push(x,y,z)
      const band=smooth((cos(groove)-.07)*2)*(.61+.32*sin(a*9+b))
      const color=inner?lip.clone().lerp(shade,smooth(v*1.5)):
        cream.clone().lerp(amber,band).lerp(blue,.3*pow(max(0,sin(b)),4)*(1-band))
      if(!inner)color.lerp(lip,pow(u,110))
      colors.push(color.r,color.g,color.b)
      if(radial>best&&!inner){best=radial;hull[i]=[x,y]}
      if(i&&j){
        const k=vertices.length/3-1
        indices.push(k-m-2,k-m-1,k,k,k-1,k-m-2)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  add(body,g,paint(0xffffff,{vertexColors:true,side:T.DoubleSide,roughness:.28,metalness:.08}))
  return {body,height(angle){
    const c=-cos(angle),s=-sin(angle)
    let h=0
    for(let i=n-200;i<=n;i++)h=max(h,hull[i][0]*s+hull[i][1]*c)
    return h
  }}
}

function coast(scene){
  const time={value:0}
  const sky=new T.Mesh(new T.SphereGeometry(80,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{time},
    vertexShader:`
      varying vec3 view;
      void main(){
        view=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 view;
      uniform float time;
      float hash(vec2 p){
        vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      float noise(vec2 p){
        vec2 f=fract(p),i=floor(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 v=normalize(view);
        vec2 uv=v.xy/max(.5,-v.z)+vec2(.32,.129);
        float h=uv.y,dx=uv.x;
        vec3 peach=vec3(1.9,.83,.42),sun=vec3(1.65,1.04,.38);
        vec3 sky=mix(peach,vec3(.11,.41,.65),smoothstep(.0,.42,h));
        vec2 p=uv*vec2(7.,26.)-time*.048;
        float cloud=.53*noise(p)+.31*noise(p*2.14)+.16*noise(p*4.22);
        sky=mix(sky,vec3(1.73,1.05,.68),smoothstep(.48,.72,cloud)*.75);
        float d=distance(uv,vec2(0,.079));
        sky+=sun*(.036/(d+.008)+3.*(1.-smoothstep(.029,.032,d)));
        for(int i=0;i<3;i++){
          float k=float(i);
          vec2 at=vec2(dx*6.+k*19.,11.);
          float hill=(noise(at)+.29*noise(at*3.)+.09*noise(at*12.))*smoothstep(.02,.56,abs(dx));
          float ridge=hill*(.21-k*.028)-.016*k;
          sky=mix(sky,mix(vec3(.72,.54,.58),vec3(.04,.225,.34),.39*k),1.-smoothstep(ridge-.002,ridge+.002,h));
        }
        if(h<0.){
          float w=1./(.08-h);
          vec2 a=vec2(dx*w*9.,w*16.);
          float wave=.62*noise(a+vec2(0.,time*1.3))+.38*noise(a*2.8-time);
          vec3 sea=mix(vec3(.44,.68,.74),vec3(.018,.22,.29),smoothstep(0.,.28,-h));
          float glint=exp(-dx*dx*17.)*smoothstep(.54,.72,wave);
          sea+=sea*(wave-.48)+sun*(glint*2.5+.46*exp(-abs(dx)*7.));
          sky=mix(sky,sea,smoothstep(-.001,.002,-h));
        }
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  sky.renderOrder=-1
  scene.add(sky)
  return time
}

function wood(){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=512
  const c=canvas.getContext('2d',{willReadFrequently:true})
  c.fillStyle='#904527'
  c.fillRect(0,0,1024,512)
  for(let i=0;i<2600;i++){
    const y=(i*17.32)%538-13
    c.strokeStyle=i%2?'#efb2683c':'#2b0e1d46'
    c.lineWidth=.4+.6*(1+sin(i))
    c.beginPath()
    const x=(i*31.71)%1540-515
    for(let j=x;j<x+370+140*cos(i);j+=9){
      const knots=12*sin(y*.1)*exp(-(((j-350)/76)**2))
      c.lineTo(j,y+knots+4*sin(.013*j+y*.04)+1.3*cos(.05*j+y*.2))
    }
    c.stroke()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return paint(0xffffff,{map,roughness:.39,bumpMap:map,bumpScale:.008})
}

function room(scene){
  const oak=wood(),gold=paint(0xffbe53,{metalness:.54,roughness:.24})
  const blue=paint(0x145569,{roughness:.27}),wine=paint(0xb1252b)
  const bone=paint(0xffe9c6),green=paint(0x346842)
  block(scene,oak,-.38,-.08,-.08,1.88,.16,.86)
  block(scene,blue,-.38,-.111,-.072,1.886,.044,.862)
  for(const y of [-.062,-.083,-.139])block(scene,gold,-.38,y,-.072,1.89,.006,.866)
  for(let i=0;i<17;i++){
    const x=.495-.106*i
    block(scene,gold,x,-.111,.36,.019,.019,.005).rotation.z=PI/4
  }
  for(const x of [-.69,.51]){
    block(scene,oak,x,.5,-.469,.102,1,.109)
    block(scene,blue,x,.5,-.41,.064,1,.014)
    for(const dx of [-.032,.032])block(scene,gold,x+dx,.5,-.401,.006,1,.008)
    for(const y of [.035,.102,.562])block(scene,gold,x,y,-.46,.134,.016,.16)
  }
  for(const [r,thick,mat] of [[.6,.066,oak],[.555,.008,gold],[.497,.006,gold]]){
    add(scene,new T.TorusGeometry(r,thick,10,80,PI),mat,-.09,.45,-.47)
  }
  const mail=new T.Group()
  scene.add(mail)
  mail.rotation.y=-.22
  mail.position.set(-.068,.004,.041)
  block(mail,bone,0,0,0,.48,.008,.306)
  for(const sign of [-1,1]){
    block(mail,gold,0,.0045,sign*.141,.461,.001,.003)
    block(mail,gold,sign*.229,.0045,0,.003,.001,.28)
    block(mail,paint(0xa96b45),sign*.114,.0045,-.067,.003,.001,.268).rotation.y=-sign*1.025
  }
  const seal=new T.Group();mail.add(seal);seal.position.set(-.143,.011,.084)
  add(seal,new T.CylinderGeometry(.038,.045,.012,22),wine)
  add(seal,new T.TorusGeometry(.029,.002,6,32),gold,0,.007,0).rotation.x=PI/2
  block(seal,gold,0,.008,0,.016,.002,.03).rotation.y=.62
  const vase=new T.LatheGeometry([[0,0],[.072,0],[.089,.04],[.096,.12],[.09,.15],[.048,.187],[.042,.225],[.05,.236],[.041,.24]].map(p=>new T.Vector2(...p)),40)
  const x=-.422,z=-.167
  add(scene,vase,blue,x,0,z)
  for(const [y,r] of [[.018,.079],[.131,.095],[.156,.085],[.235,.049]]){
    add(scene,new T.TorusGeometry(r,.004,8,40),gold,x,y,z).rotation.x=PI/2
  }
  const petal=new T.SphereGeometry(1,12,8)
  for(let i=0;i<8;i++){
    const a=i*2.4,h=.313+.096*cos(i*1.2)+.046,d=.095+.048*sin(i)
    const branch=new T.CatmullRomCurve3([new T.Vector3(x,.16,z),new T.Vector3(x+.02*sin(a),.24,z+.02*cos(a)),new T.Vector3(x+d*sin(a),h,z+d*cos(a))])
    add(scene,new T.TubeGeometry(branch,10,.003,6,false),green)
    const flower=new T.Group()
    scene.add(flower)
    flower.position.copy(branch.getPoint(1))
    flower.rotation.set(-.86+.73*cos(i),sin(a),1.83*i)
    add(flower,petal,gold).scale.set(.017,.017,.012)
    for(let j=0;j<6;j++){
      const r=j*PI/3
      const p=add(flower,petal,i%3?bone:wine,.024*cos(r),.024*sin(r),.003)
      p.scale.set(.023,.013,.006)
      p.rotation.set(.16,.32,r,'ZXY')
    }
    const leaf=add(scene,petal,green,...branch.getPoint(.77).toArray())
    leaf.scale.set(.063,.017,.007)
    leaf.rotation.set(.24,a,.28*sin(a))
  }
  const fabric=paint(0xffdaa7,{side:T.DoubleSide,transparent:true,opacity:.78,emissive:0x562b16})
  const curtains=[-1,1].map(side=>{
    const g=new T.PlaneGeometry(1,1,40,20)
    add(scene,g,fabric)
    return {g,side}
  })
  return time=>{
    for(const {g,side} of curtains){
      const v=g.attributes.position
      for(let i=0;i<v.count;i++){
        const u=(i%41)/40,h=1-Math.floor(i/41)/20
        const fold=24*u+1.18*sin(time*1.47+h*6)
        const breeze=(1-h)**2*(.095+.083*sin(time*2.13-4*h+u))
        v.setXYZ(i,-.09+side*(.505+u*.58-breeze+.063*sin(h*5)),
          .038+1.25*h+.022*cos(fold+u),-.36+.041*sin(fold)+breeze*.63)
      }
      v.needsUpdate=true
      g.computeVertexNormals()
    }
  }
}

export function createMemory(){
  const scene=new T.Scene(),time=coast(scene),curtains=room(scene)
  const light=new T.DirectionalLight(0xffd08a,4.68)
  light.position.set(-1.7,1.47,-1.78)
  light.castShadow=true
  Object.assign(light.shadow.camera,{left:-1.14,right:1.14,top:1.16,bottom:-1.14,near:.2,far:6})
  light.shadow.mapSize.set(1024,1024)
  light.shadow.normalBias=.0018
  light.shadow.bias=-.00016
  const fill=new T.DirectionalLight(0xffeee1,1.04)
  fill.position.set(.8,1.8,1.4)
  scene.add(light,light.target,fill,new T.HemisphereLight(0xfff5ee,0xc98174,1.37))
  const shell=nautilus(scene),hand=new T.Group()
  scene.add(hand)
  const pose=createHand(hand)
  const motes=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffe2a2}),86)
  scene.add(motes)
  const matrix=new T.Matrix4()
  motes.frustumCulled=false
  function frame(index,t,d,camera,pos,look){
    time.value=t
    curtains(t)
    for(let i=0;i<86;i++){
      const s=.0016*(.62+.38*sin(i*73+t*3.8))
      matrix.makeScale(s,s,s)
      matrix.setPosition((i*.618+t*.06)%1.7-.86,.34+.29*cos(i*2.59+t*.46),.23*sin(i*31.7)-.25)
      motes.setMatrixAt(i,matrix)
    }
    motes.instanceMatrix.needsUpdate=true
    const lift=index?0:1-smooth((d-.16)/1.47)
    const exit=index?1:smooth((d-1.88)/1.33)
    hand.visible=exit<1
    const rolling=index?max(0,d-.24):0
    const roll=min(1.44,rolling),drop=rolling-roll
    const path=.27*roll*roll+.78*drop
    const start=2.54
    const angle=start+.06*lift-path/.119+.037*sin(roll*15)
    const x=path+.087*lift,z=-.008+.034*lift+.018*roll
    const y=shell.height(drop?start-.27*1.44*1.44/.119:angle)+.01*(1-smooth((x-.13)/.058))+.318*lift-2.53*drop*drop
    shell.body.position.set(x,y,z)
    shell.body.rotation.z=angle
    hand.position.set(x-.052+exit*1.14,y-.027+.51*exit+.058*sin(exit*PI),z-.042*exit)
    if(hand.visible)pose(1-smooth((d-1.58)/.63))
    const narrow=smooth((1.22-camera.aspect)/.81)
    const dolly=1-exp(-d*.54)
    if(!index){
      const distance=1.46-.59*dolly+narrow*.19
      pos.set(.32-.23*dolly,.474-.193*dolly,distance)
      look.set(-.074*(1-narrow)+x*.7,.141+.24*lift,0)
      return 34-2*dolly+14*narrow
    }
    pos.set(x-.25+.38*dolly,.274-.16*dolly-.9*drop,.85+.22*narrow+.19*dolly)
    look.set(x+.034*(1-narrow),.119-1.17*drop*drop,z)
    return 31+18*narrow+4*dolly
  }
  return {scene,frame,shell:shell.body}
}
