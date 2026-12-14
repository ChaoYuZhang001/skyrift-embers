import * as T from 'three'
import {delivery} from './delivery.js'

const {sin, cos, atan2, min, max, PI, exp, hypot, sqrt} = Math
const sides = [-1,1], TAU = PI*2
const v = (x,y,z)=>new T.Vector3(x,y,z)
const gold = 0xf8bc61, bronze = 0x9b522c, gilt = 0xffecab
const pearl = 0xfff2d8, linen = 0xe9d7b2, ink = 0x14213c, leather = 0x6d3527
const jade = 0x46efcb, flesh = 0xf3b390, damask = 0x1b8393
const cloth = new T.MeshStandardMaterial({vertexColors:true,roughness:.73,side:T.DoubleSide})
const hairColors=new Set([0x512535,0x231d39,0x9c4631,0x533756,0x764152,0x8f6177])
const metals=new Set([gold,bronze,gilt])
// Store the surface family in each batched vertex to keep a single draw per joint.
cloth.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec4 finish; varying vec4 fSurface; varying vec3 fLocal;\n'+shader.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\n fSurface=finish; fLocal=position;')
  shader.fragmentShader='varying vec4 fSurface; varying vec3 fLocal;\n'+shader.fragmentShader
    .replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      metalnessFactor += .39*fSurface.x;
      roughnessFactor -= .42*fSurface.x+.21*fSurface.y+.36*fSurface.z;
    `)
    .replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      float facing=clamp(dot(eye,normal),0.,1.);
      float rim=pow(1.-facing,3.);
      float sky=dot(reflect(-eye,normal),vec3(.18,.88,.41));
      float gleam=pow(max(0.,1.-abs(sky-.31)),18.);
      vec3 reflection=mix(vec3(.13,.053,.065),vec3(.95,.82,.67),smoothstep(-.35,.46,sky));
      outgoingLight += fSurface.x*(diffuseColor.rgb*(.55*reflection+.92*gleam)+rim*.17);
      float silk=pow(max(0.,1.-abs(normal.y-.32)),7.);
      outgoingLight += fSurface.y*(vec3(.095,.053,.086)*silk+vec3(.19,.105,.13)*rim);
      outgoingLight += fSurface.z*vec3(.08,.54,.36);
      outgoingLight += fSurface.w*diffuseColor.rgb*(.22+rim*.13);
      float fabric=1.-dot(fSurface,vec4(1.));
      float stitch=sin(fLocal.x*.38+fLocal.z*.2)*sin(fLocal.y*.43);
      outgoingLight += fabric*(diffuseColor.rgb*(rim*.31+.043*stitch)+vec3(.017,.024,.028)*rim);
      #include <opaque_fragment>
    `)
}
const hues = new Map()
const point = new T.Vector3()
function node(parent, x=0,y=0,z=0) {
  const g = new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
}

// Work in millimetres. Each moving part is a single surface batch.
class Tailor {
  points = []
  colors = []
  index = []
  finish = []
  vertex(x,y,z,c,light) {
    if(!hues.has(c))hues.set(c,new T.Color(c))
    const rgb=hues.get(c)
    this.points.push(x,y,z)
    this.colors.push(rgb.r*light,rgb.g*light,rgb.b*light)
    this.finish.push(+metals.has(c),+hairColors.has(c),+(c===jade),+(c===flesh))
  }
  join(n) {
    const base=this.points.length/3-2*n
    for(let k=0;k<n;k++){
      const a=base+k,b=base+(k+1)%n
      this.index.push(a,b,b+n,a,b+n,a+n)
    }
  }
  cut(c,sections,n=16,flute=0) {
    sections.forEach(([y,rx,rz,x=0,z=0,light=1,slant=0,dip=0],k)=>{
      for(let j=0;j<n;j++){
        const a=TAU*j/n
        const pleat=flute*(.66*cos(10*a)+.34*cos(5*a+k*.25))
        this.vertex(x+rx*sin(a)*(1+pleat),y+slant*sin(a)+dip*cos(a),z+rz*cos(a)*(1+pleat),c,light*(1+pleat*1.6))
      }
      if(k)this.join(n)
    })
  }
  oval(c,x,y,z,w,h,d,n=9) {
    const r=[]
    for(let j=0;j<=6;j++){
      const a=PI*j/6, k=max(.002,sin(a))
      r.push([y-cos(a)*h,w*k,d*k,x,z,.95-.2*cos(a)])
    }
    this.cut(c,r,n)
  }
  trim(c,path,n=6) {
    const pts=path.map(q=>v(...q))
    const axes=[v(1,0,0),v(0,0,1),v(0,1,0)]
    const normal=new T.Vector3()
    for(let i=0;i<pts.length;i++){
      const axis=pts[min(i+1,pts.length-1)].clone().sub(pts[max(0,i-1)]).normalize()
      if(i===0)normal.copy(axes.find(a=>Math.abs(axis.dot(a))<.9))
      const side=axis.clone().cross(normal).normalize()
      normal.crossVectors(side,axis)
      const [,,,r,d=r,light=1]=path[i]
      for(let j=0;j<n;j++){
        const a=j*TAU/n
        point.copy(pts[i]).addScaledVector(normal,r*cos(a)).addScaledVector(side,d*sin(a))
        this.vertex(point.x,point.y,point.z,c,light*(.94+.16*sin(a)))
      }
      if(i)this.join(n)
    }
  }
  cord(c,path,w=2.3) { this.trim(c,path.map(q=>[...q,w]),5) }
  curve(c,path,n=6) {
    const curve=new T.CatmullRomCurve3(path.map(p=>v(...p)))
    const steps=3*(path.length-1)
    const samples=curve.getPoints(steps).map((p,i)=>{
      const k=min(path.length-2,Math.floor(i/3)), u=i/3-k
      const width=path[k][3]*(1-u)+path[k+1][3]*u
      return [p.x,p.y,p.z,width,width*.71,.93+.14*sin(i*.81)]
    })
    this.trim(c,samples,n)
  }
  drop(x,y,z,r,c=jade) {
    this.cut(gold,[[y-1.51*r,0,0,x,z],[y,r,.56*r,x,z,1.31],[y+1.51*r,0,0,x,z]],6)
    this.cut(c,[[y-1.14*r,0,0,x,z],[y,.73*r,.92*r,x,z,1.7],[y+1.14*r,0,0,x,z]],5)
  }
  mesh(parent,shadows=true) {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.points,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.setAttribute('finish',new T.Uint8BufferAttribute(this.finish,4))
    g.setIndex(this.index)
    g.computeVertexNormals()
    const obj=new T.Mesh(g,cloth)
    obj.castShadow=obj.receiveShadow=shadows
    parent.add(obj)
    return obj
  }
}

function expression(head,courier,rosa=false) {
  const pos=[],uv=[],tri=[],jaw=[],smile=[],purse=[],lids=[]
  const profile=[[-106,6,9,61],[-101,25,27,42],[-91,41,46,26],[-72,61,65,13],[-46,73,80,4],[-20,80,89,1],[0,82,92,-1],[24,84,94,-3],[48,82,96,-7],[81,74,89,-8],[108,51,69,-14],[125,17,35,-14],[129,0,0,-14]]
  for(let j=0;j<=54;j++){
    const y=-106+235*j/54
    const k=profile.findIndex((r,i)=>i>0&&r[0]>=y)
    const A=profile[k-1],B=profile[k],u=(y-A[0])/(B[0]-A[0])
    const lerp=i=>A[i]+(B[i]-A[i])*u
    for(let i=0;i<=56;i++){
      const a=(i/56-.5)*PI*1.27, x=sin(a)*lerp(1)
      const nose=exp(-(x*x/117))*exp(-((y+18)**2)/902)*13+exp(-x*x/107-((y+35)**2)/57)*9
      const lip=5*exp(-x*x/307-((y+63)**2)/107)
      const cheek=5*exp(-((Math.abs(x)-41)**2)/420-((y+26)**2)/380)
      const eye=4*exp(-((Math.abs(x)-34)**2)/333-(y*y)/146)
      const z=lerp(3)+lerp(2)*Math.sign(cos(a))*Math.abs(cos(a))**.77+max(0,cos(a))*(nose+lip+cheek-eye)
      const front=max(0,cos(a))
      const lips=exp(-x*x/494-((y+60)**2)/126)*front
      const corner=exp(-((Math.abs(x)-20)**2)/107-((y+60)**2)/133)*front
      const lidsArea=exp(-((Math.abs(x)-33)**2)/255-((y-4)**2)/98)*front
      smile.push(Math.sign(x)*1.7*corner,3.7*corner,1.48*cheek*front*.23)
      purse.push(-x*.26*lips,-.7*corner,5*lips)
      lids.push(0,-2.6*lidsArea,3.9*lidsArea)
      pos.push(x*(courier?1.05:rosa?1.088:1),y,z+(rosa?cheek*.5:0))
      const weight=max(0,min(1,(-y-58)/18))*max(0,cos(a))
      jaw.push(0,-5.7*weight,-2.5*weight)
      uv.push((x+105)/210,(y+110)/245)
      if(j&&i){
        const t=j*57+i
        tri.push(t-58,t-57,t,t-58,t,t-1)
      }
    }
  }
  const surface=new T.BufferGeometry()
  surface.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  surface.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  surface.morphTargetsRelative=true
  surface.morphAttributes.position=[jaw,smile,purse,lids].map(a=>new T.Float32BufferAttribute(a,3))
  surface.setIndex(tri)
  surface.computeVertexNormals()
  const skin=new T.MeshStandardMaterial({color:flesh,roughness:.86})
  const mesh=new T.Mesh(surface,skin)
  head.add(mesh)
  if(typeof document==='undefined')return ()=>{}
  const canvas=document.createElement('canvas')
  canvas.width=420
  canvas.height=490
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  skin.map=map
  skin.color.setHex(0xfffafa)
  skin.emissive.setHex(0xffffff)
  skin.emissiveIntensity=.255
  skin.emissiveMap=map
  ctx.setTransform(2,0,0,2,210,270)
  const path=(d,color,w)=>{
    const p=new Path2D(d)
    if(w){ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke(p)}
    else{ctx.fillStyle=color;ctx.fill(p)}
  }
  const oval=(x,y,rx,ry,color)=>{
    ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fill()
  }
  const tint=(x,y,rx,ry,color)=>{
    ctx.save();ctx.translate(x,y);ctx.scale(rx,ry)
    const g=ctx.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,color);g.addColorStop(1,'#dd6c5900')
    oval(0,0,1,1,g);ctx.restore()
  }
  let last=''
  return (blink=0,voice=0,mood=0,gaze=0,round=0,raise=0)=>{
    mesh.morphTargetInfluences[0]=voice
    mesh.morphTargetInfluences[1]=mood
    mesh.morphTargetInfluences[2]=round
    mesh.morphTargetInfluences[3]=blink
    const key=[blink,voice,mood,gaze,round,raise].map(x=>Math.round(x*10)).join(',')
    if(last===key)return
    last=key
    ctx.fillStyle=courier?'#e8aa83':rosa?'#f8b993':'#ffccaf'
    ctx.fillRect(-110,-140,220,254)
    tint(0,90,77,38,'#ab554346')
    tint(0,5,27,62,'#fff3d691')
    tint(0,83,26,13,'#ffe8d3ae')
    tint(0,38,15,9,'#e47c68ac')
    tint(0,-45,91,50,'#b04a434c')
    path('M-6 39 Q-3 37 0 40 Q3 37 6 39','#ae5949',1.32)
    path('M-2 24 L0 34','#ffe5bd',2)
    for(const side of sides){
      ctx.save();ctx.scale(side,1)
      tint(49,22,31,20,'#f0736e83')
      tint(42,13,24,6,'#ffedca94')
      tint(78,-17,19,79,'#8f494a8b')
      tint(9,30,7,12,'#b951464d')
      oval(7,38,2.4,1.12,'#a25a4c')
      tint(36,-3,28,17,'#b35c4c9c')
      if(courier||rosa){
        for(let j=0;j<(rosa?22:8);j++){
          const r=.48+.49*cos(j*8.4)**2
          oval(11+(j*9.71)%46,18+6*cos(j*31.7+side),r,r,'#a74f399a')
        }
      }
      ctx.save();ctx.translate(0,-mood*3.4-raise*(side===1?5.1:3.7)+(side===1?1:-.5))
      path(courier?'M13 -22 Q36 -32 59 -23 Q39 -25 16 -17 Z':'M13 -23 Q37 -34 60 -22 Q41 -27 17 -18 Z','#492033')
      ctx.restore()
      ctx.save();ctx.translate(0,4);ctx.scale(1,max(.04,1-blink));ctx.translate(0,-4)
      const contour='M13 2 Q28 -19 55 -6 Q39 17 13 2 Z'
      path(contour,'#fff5e6')
      ctx.save();ctx.clip(new Path2D(contour))
      const x=33+side*gaze*5.2
      oval(x,-1,10,12,'#21152a')
      const iris=ctx.createLinearGradient(x,-9,x,8)
      iris.addColorStop(0,'#141634')
      iris.addColorStop(.52,courier?'#ae5925':rosa?'#235b80':'#176468')
      iris.addColorStop(1,courier?'#efb755':rosa?'#8edcfc':'#65e6c7')
      oval(x,0,8.3,10,iris)
      oval(x,5,6,4,courier?'#ffbc4c':rosa?'#83cff4':'#67dfc9')
      for(let i=0;i<7;i++)oval(x-5+i*1.74,6-.17*(i-3)**2,.54,1.1,'#fff6c985')
      oval(x,-2,5,8,'#131728')
      oval(x-3*side,-4,2.75,2.6,'#fffdeb')
      oval(x+4*side,3,1.24,1.18,'#f4ffff')
      ctx.restore()
      path('M11 3 Q26 -22 55 -9 L61 -13 Q56 -5 49 -2 Q32 -16 11 3Z','#2b1525')
      path('M13 2 Q30 14 47 1','#7d383d',1.07)
      path('M15 -5 Q35 -21 53 -11','#a26455',1.2)
      if(!courier)path('M49 -6 L56 -15 L54 -7 L63 -9 L54 -3 Z','#38162b')
      ctx.restore()
      if(blink>.5)path('M14 3 Q37 10 55 0','#351727',2.65)
      ctx.restore()
    }
    ctx.save()
    ctx.scale(1-.22*round,1)
    const tip=60-mood*2.5
    path('M-21 '+tip+' Q-7 55 0 58 Q7 55 21 '+tip+' Q0 '+(72+voice*6)+' -21 '+tip,courier?'#b46150':'#c44956')
    path('M-21 '+tip+' Q0 62 21 '+tip+' Q0 '+(64+voice*18)+' -21 '+tip,'#602634')
    if(voice>.51)path('M-13 61 Q0 62 13 61 Q0 66 -13 61','#fcdfc4')
    path('M-7 '+(64+voice*5)+' Q0 '+(66+voice*5)+' 6 '+(64+voice*5),'#ffba98',1.66)
    ctx.restore()
    map.needsUpdate=true
  }
}

export function createRosa(group){
  const actor=node(group,-6.6,.027,14),head=node(actor,0,1.494,.008)
  actor.name='Rosa'
  actor.rotation.y=PI*.5
  head.scale.setScalar(.00109)
  const a=new Tailor(),red=0xc63839,shadow=0x6a2432,lock=0x512535,copper=0x9c4631
  a.oval(lock,0,24,-44,103,119,88,24)
  a.oval(lock,0,93,-9,103,64,101,24)
  for(const s of sides){
    a.oval(flesh,s*81,-17,-4,15,24,15)
    a.drop(s*90,-45,5,9,0xeda440)
    for(let j=0;j<9;j++){
      const k=j/8
      const hair=[
        [-26,122,53-28*k,12],[s*(22+18*k),94,85-k*27,17],
        [s*(63+21*k),62,81-55*k,17],[s*(80+15*k),20,52-47*k,13],
        [s*(73+21*k),-30,48-k*56,8],[s*(86+13*k),-67-k*18,48-k*60,.6]
      ]
      a.curve(j%3?lock:copper,hair,9)
      if(j<4)a.curve(0x764152,hair.map(([x,y,z,w])=>[x+j,y,z+w*.71,w*.083]))
    }
    for(let j=0;j<8;j++){
      const x=s*(9+j*12)
      a.curve(j%3?lock:copper,[[x,98,-41,14],[x,47,-93+j*4,21],[x,-30,-85+j*5,17],[x*.7-27,-81,-65,15],[x*.61-42,-110,-57,.25]])
    }
    for(let j=0;j<3;j++){
      const q=5*j
      a.curve(j===1?copper:lock,[[s*(12+q),112,79,7],[s*(41+q),81,93,7],[s*(64+q),61,74,5],[s*(71+q),16,66-q,3],[s*(69+q),-33,65-q,.24]])
    }
  }
  a.cut(red,[[65,104,114,0,6,.67,9],[84,122,131,-6,3,.9,10],[104,131,137,-10,-2,1.2,14],[142,116,114,-14,-5,1.12,6],[171,77,73,-13,-9],[187,20,22,-12,-5],[188,0,0,-12,-5]],36,.024)
  a.cut(shadow,[[58,107,111,0,5,.8,8],[80,122,128,-4,4,1,10]],32)
  a.cut(gold,[[65,114,121,0,4,1,9],[70,117,124,0,4,1.15,9]],36)
  for(let j=0;j<28;j++){
    const u=TAU*j/28
    a.oval(gilt,sin(u)*117,76+sin(u)*9,126*cos(u)+4,1.74,1.82,1.74)
  }
  for(const [x,y,z,r] of [[81,83,109,26],[111,94,83,19],[92,115,91,16]]){
    for(let k=0;k<8;k++){
      const u=k*PI/4
      a.curve(k%2?pearl:0xffd2b7,[[x,y,z,3],[x+cos(u)*r*.68,y+sin(u)*r*.68,z+5,r*.32],[x+cos(u)*r,y+sin(u)*r,z+11,1]])
    }
    a.oval(gold,x,y,z+8,r*.37,r*.37,r*.33,12)
  }
  a.mesh(head)
  const braids=new Tailor(),braid=node(actor,-.094,1.46,.019)
  braid.scale.setScalar(.001)
  for(let j=0;j<3;j++){
    const pts=[]
    for(let i=0;i<=30;i++){
      const u=i/30,angle=u*PI*5+TAU*j/3
      const x=-24*sin(u*PI*.82)+20*cos(angle)*(1-u*.65)
      pts.push([x,-u*260,174*sin(u*1.43)+14*sin(angle),23-12*u])
    }
    braids.trim(j?lock:copper,pts,9)
    braids.trim(0x764152,pts.map(([x,y,z,r])=>[x,y,z+r*.94,r*.075]),5)
  }
  braids.oval(red,-15,-251,170,28,19,24)
  braids.drop(-15,-277,181,17,0xf54d22)
  braids.mesh(braid)
  const draw=expression(head,false,true)
  draw()
  let last=-1
  return (t,cut,reach,gaze)=>{
    actor.visible=reach!==undefined
    if(!actor.visible)return
    const talking=!!cut?.merchant
    const age=talking?t-cut.focus:0
    const line=talking?delivery(cut,t):null
    const memory=talking&&(cut.index===1||cut.lines[0].startsWith('听见了'))
    const bow=memory?.8*exp(-(((age-1.18)/.67)**2)):0
    const mood=memory?-.37+.7*(1-exp(-age*.65)):.41
    const blink=max(0,1-Math.abs((t+.22*sin(t*.81))%3.61-1.3)*10)
    const look=talking?line.gaze:gaze
    const bob=.006*sin(2.67*t)
    head.position.set(.008*sin(t*1.62),1.494+bob,.008+.064*reach)
    head.rotation.set(.035*cos(t*1.67)-.037+bow*.27+(line?.beat??0)*.064,
       talking?.17*look+(memory?-.045:.092):look,.038*cos(t*.9)+bow*.095,'YXZ')
    braid.position.set(-.095+.008*sin(t*1.62),1.46+bob,.019+.064*reach)
    braid.rotation.z=.049*sin(t*2.23)+.07*bow
    if(t-last>(talking?.028:.12)){
      draw(blink,line?.voice,mood,look,line?.round,line?.emphasis)
      last=t
    }
  }
}

function guise(head,courier) {
  const a=new Tailor(), base=courier?0x512535:0x231d39, light=courier?0x9c4631:0x533756
  a.oval(base,0,24,-47,98,117,88,18)
  a.oval(base,0,99,-2,88,55,92,18)
  for(const s of sides) {
    a.oval(flesh,s*80,-16,0,15,24,13)
    a.oval(0xdb806a,s*89,-17,4,6,14,8)
    a.oval(gilt,s*91,-33,11,7,7,7)
    a.cord(gold,[[s*91,-33,11],[s*93,-46,11],[s*93,-68,13]],1.9)
    a.drop(s*93,-62,14,courier?6:11,courier?0xe64e26:jade)
    if(!courier) {
      for(let j=0;j<3;j++)a.oval(gilt,s*93,-72-6*j,14,2.7,4,2.7)
      a.drop(s*93,-98,14,5)
    }
    for(let j=0;j<6;j++){
      const k=j/5
      const start=s===1?-14:0
      const lock=[
        [start,134-9*k,36-k*46,12,13],
        [s*(26+k*21),112-18*k,73-30*k,23,15],
        [s*(54+21*k),75-15*k,72-35*k,18,13],
        [s*(73+20*k),36-11*k,53-50*k,12,11],
        [s*(72+20*k),-12,43-52*k,9,7],
        [s*(82+14*k),courier?-24:-73-13*k,52-64*k,.3,.7]
      ]
      a.curve(j%3?base:light,lock,8)
      if(j===0||j===3)a.cord(light,lock.map(([x,y,z],i)=>[x,y,z+[11,15,13,10,7,.2][i]]),1.6)
    }
    for(let j=0;j<4;j++){
      const d=7*j
      a.curve(j%2?light:base,[[s*(19+d),109,71,8],[s*(54+d*.67),76,84-d*.35,8],[s*(73+d*.63),54,62-d*.44,5],[s*(72+d*.62),-3,53-d*.52,5],[s*(65+d*.87),courier?-33:-84,59-d*.84,2],[s*(74+d*.83),courier?-46:-119,61-d*.88,.12]])
    }
    if(!courier){
      a.curve(0x8f6177,[[s*28,113,79,.5],[s*54,92,86,1.4],[s*72,63,74,1],[s*76,35,60,.3]])
      a.curve(base,[[s*86,42,-35,15],[s*109,-22,-30,16],[s*98,-115,-15,13],[s*119,-161,16,8],[s*113,-199,49,1]],9)
      for(let j=0;j<3;j++){
        const k=j*6
        a.curve(j===1?light:base,[[s*(75+k),34,-46,11],[s*(101+k),-47,-39,11],[s*(105+k),-120,-8,8],[s*(127+k),-160,25,7],[s*(123+k),-213,67,.5]],6)
      }
    }
    for(let j=0;j<11;j++){
      const k=j/10
      a.trim(j%3?base:light,[
        [s*(102-23*k),36,-33-21*k,17,18],
        [s*(91-k*32),-21,-58-k*33,20,17],
        [s*(92-k*41),courier?-45:-99,-70-k*55,18,15],
        [s*(91-56*k),courier?-76-24*k:-170-85*k,-88-65*k,12,9],
        [s*(68-40*k),courier?-69-46*k:-290-92*k,-89-75*k,.25,.1]
      ])
    }
  }
  if(courier) {
    a.cut(0x923721,[[55,117,136,0,15,1,14],[68,121,148,0,14,1,14],[73,103,104,0,0,1,14],[119,110,111,2,-7,1.15,20],[157,82,97,18,-12,1.24,20],[168,0,0,18,-12]],26,.035)
    a.cut(ink,[[64,109,119,0,0,1,14],[88,114,116,0,0,1,14]],24)
    a.cut(gold,[[82,116,119,0,0,1,14],[87,115,119,0,0,1,14]],24)
    a.drop(-48,70,109,17,0xff6e2b)
    for(let k=0;k<9;k++){
      a.curve(k%2?pearl:linen,[[-66,74,127,4],[-92-2*k,116+4*k,123,8],[-131+3*k,128+8*k,102,6],[-163+4*k,136+11*k,91,1]])
    }
    a.curve(gold,[[-52,72,134,3.5],[-95,127,127,2.3],[-137,182,103,.7]])
    a.drop(-54,79,140,14,0xd23428)
  } else {
    a.oval(base,8,121,-72,72,74,69,16)
    for(let j=0;j<7;j++){
      const a0=j*PI/7
      a.trim(j%3?light:base,Array.from({length:10},(_,k)=>{
        const a1=k*PI/9
        return [8+69*cos(a0)*sin(a1),121+74*cos(a1),-72+69*sin(a0)*sin(a1),13,7]
      }))
    }
    for(const j of [-1,1]){
      const arc=[]
      for(let k=0;k<13;k++){
        const b=k*PI/21
        arc.push([j*110*sin(b),45+39*sin(b),104*cos(b)])
      }
      a.cord(gold,arc,3.9)
      a.cord(gilt,arc.map(([x,y,z])=>[x,y-6,z]),1.5)
      for(let k=0;k<6;k++){
        const [x,y,z]=arc[k*2+1]
        a.oval(gilt,x,y-7,z,3.2,4,3.5)
      }
      a.trim(gold,[[74*j,64,84,2],[112*j,99,17,10],[127*j,135,4,1]],5)
      a.trim(gilt,[[89*j,62,61,3],[126*j,87,26,8],[149*j,106,23,1]],5)
      a.drop(j*93,60,54,12)
    }
    a.drop(0,40,108,17)
    a.drop(0,64,105,9)
    a.oval(gilt,0,13,103,3.3,5,3)
  }
  a.mesh(head)
}

function robes(lower,upper,courier) {
  const skirt=new Tailor(), jacket=new Tailor()
  const main=courier?0xc44026:0x09667b, dark=courier?0x84271b:0x0e3b58
  for(const s of sides){
    const x=86*s
    skirt.cut(ink,[[26,61,127,x,45],[68,60,91,x,16],[130,49,54,x],[369,71,69,x],[419,61,58,x],[668,83,97,x],[813,70,85,x],[905,46,69,x*.74]])
    skirt.cut(leather,[[15,63,129,x,42],[33,65,131,x,42],[63,65,113,x,36],[107,54,72,x],[263,65,70,x],[380,72,71,x]])
    skirt.cut(gold,[[347,74,74,x],[361,74,74,x]])
    skirt.cut(gold,[[94,62,81,x,6],[106,61,79,x,6]])
  }
  const hem=courier?687:89
  skirt.cut(dark,[[hem,courier?228:332,courier?187:291],[hem+65,courier?201:307,courier?162:263],[820,171,138],[977,111,98]],40,.042)
  const rw=courier?217:318, rd=courier?178:277
  skirt.cut(main,[[hem+29,rw,rd,0,0,1,0,-26],[763,212,179],[882,177,156],[996,124,112]],40,.061)
  for(const s of sides){
    const seam=[[s*rw*.72,hem+40,rd*.77],[s*127,758,146],[s*70,933,132],[s*57,995,114]]
    skirt.cord(gold,seam,5)
    skirt.cord(gilt,seam.map(([x,y,z])=>[x+s*12,y,z-7]),1.8)
    skirt.trim(pearl,[[s*24,hem+30,rd+17,4,5],[s*52,hem+112,rd+8,43,8],[s*42,789,195,39,8],[s*29,939,139,28,7],[s*12,983,135,9,4]],8)
  }
  skirt.mesh(lower)
  jacket.cut(main,[[-68,158,129],[0,127,110],[98,132,116],[166,161,132,0,12],[245,178,134,0,15],[322,178,108],[352,155,97],[393,59,58]],24,.023)
  jacket.cut(flesh,[[312,90,75,0,0,.67],[396,51,51],[477,51,50],[515,65,64]])
  jacket.cut(ink,[[-32,139,124],[45,134,123]])
  for(let y of [-32,33])jacket.cut(gold,[[y,142,126],[y+8,142,126]])
  jacket.drop(0,8,135,28)
  for(const s of sides){
    jacket.cord(gold,[[s*66,37,117],[s*81,112,103],[s*89,201,135],[s*119,263,100],[s*174,338,49]],4)
    jacket.cord(gilt,[[s*58,37,117],[s*73,112,106],[s*81,201,139],[s*111,263,106],[s*168,338,53]],1.8)
    jacket.cord(gilt,[[s*166,308,99],[s*98,238,141],[s*64,218,159],[0,202,164]],2.4)
    for(let k=0;k<4;k++){
      jacket.oval(bronze,s*30,73+35*k,126+k*8,7,7,5)
      jacket.oval(gilt,s*30,75+35*k,130+k*8,5,5,4)
    }
  }
  jacket.cut(linen,[[270,202,145,0,6,1,0,-33],[326,238,143],[364,169,97],[380,89,72],[412,79,72]],28,.037)
  jacket.cut(pearl,[[327,241,147,0,0,1,0,-30],[366,187,122],[384,94,84],[395,82,79]],30,.031)
  jacket.cut(gold,[[305,231,150,0,4,1,0,-35],[316,238,149,0,4,1,0,-35]],30,.018)
  jacket.cut(dark,[[379,91,85],[407,86,79],[419,71,67]],20,.031)
  jacket.cut(gold,[[408,88,86],[414,83,83]],20)
  for(const s of sides){
    jacket.curve(gold,[[0,287,172,4],[s*73,303,151,4],[s*128,329,127,4],[s*181,349,88,3],[s*204,349,58,1]])
    jacket.curve(bronze,[[0,278,168,2],[s*73,294,151,2],[s*128,320,127,2],[s*181,340,88,2]])
    jacket.curve(gilt,[[0,319,160,2],[s*56,338,146,2],[s*109,352,129,2],[s*158,358,92,1]])
    for(let j=0;j<8;j++){
      const dx=29+j*14
      jacket.oval(gilt,s*dx,301+j*4,167-j*5.4,3.6,4.7,3.6,6)
    }
    for(let j=0;j<5;j++){
      const h=80+j*24, z=117+j*8
      jacket.curve(gold,[[s*35,h,z+13,2],[s*47,h+12,z+9,2],[s*71,h+11,z,1.5]])
    }
  }
  jacket.drop(0,277,166,36,courier?0xde3425:jade)
  jacket.drop(0,216,170,11)
  if(courier){
    jacket.trim(leather,[[-155,353,114,19,9],[-61,266,166,21,11],[64,120,143,20,9],[160,-4,99,18,6]])
    jacket.cut(leather,[[-146,87,88,179,0],[-93,102,88,179,0],[43,103,91,179,0]])
    jacket.drop(193,-19,93,21)
  }
  jacket.mesh(upper)
}

function sleeve(torso,s,courier) {
  const upper=node(torso,s*188,310,0), fore=node(upper,0,-274,0)
  const hand=node(fore,0,-243,0), fingers=node(hand,0,-72,0)
  const shoulder=new Tailor(), cuff=new Tailor(), palm=new Tailor(), tips=new Tailor()
  const main=courier?0xb33518:damask
  shoulder.cut(main,[[-247,45,50],[-185,56,60],[-107,68,72],[-38,74,80],[21,62,63],[47,25,28]],20,.046)
  shoulder.cut(ink,[[-88,74,79],[-48,77,82],[27,68,71],[51,0,0]],20)
  for(const [y,r] of [[-89,78],[-47,80],[0,77]])shoulder.cut(gold,[[y,r,r+6],[y+7,r,r+6]],22)
  shoulder.drop(s*32,-53,84,17)
  for(let i=0;i<7;i++){
    const a=i*PI/8
    shoulder.drop(s*79*sin(a),-63,84*cos(a),5.7,gilt)
  }
  shoulder.cut(linen,[[-276,57,60],[-243,59,62],[-218,54,57]],18,.057)
  shoulder.oval(linen,0,-272,0,55,48,58,14)
  shoulder.mesh(upper)
  cuff.cut(pearl,[[-237,39,41],[-139,54,55],[-78,64,61],[6,57,54],[31,20,20]],20,.06)
  cuff.cut(main,[[-246,42,42],[-196,49,49],[-165,55,55]],16)
  for(const [y,r] of [[-245,44],[-222,48],[-172,56]])cuff.cut(gold,[[y,r,r],[y+7,r,r]],16)
  cuff.drop(0,-199,52,11)
  cuff.mesh(fore)
  palm.cut(flesh,[[-83,34,15],[-61,39,19],[-34,35,23],[11,28,19],[35,24,19]],12)
  palm.trim(flesh,[[-s*21,-18,1,11],[-s*38,-49,11,13],[-s*49,-57,6,10],[-s*55,-76,3,6]],8)
  for(let j=0;j<4;j++){
    const x=s*(j-1.5)*16.6, len=[67,73,67,51][j], bend=5*j
    tips.curve(flesh,[[x,7,0,10],[x*1.04,-len*.41,3,10],[x*1.06,-len*.71,10+bend*.56,9],[x*1.05,-len*.96,18+bend,7],[x*1.05,-len,20+bend,.5]],8)
    if(j===2&&!courier)tips.oval(gold,x,-19,2,10,5,8,9)
  }
  palm.mesh(hand,false)
  tips.mesh(fingers,false)
  return {s,upper,fore,hand,fingers}
}

// Solve each elbow toward the desired wrist position while preserving limb length.
const down=v(0,-1,0), wrist=new T.Vector3(), elbow=new T.Vector3(), axis=new T.Vector3()
const foreRotation=new T.Quaternion()
function gesture(arm,x,y,z,curl,roll) {
  const {upper,fore,hand,fingers,s}=arm
  wrist.set(x,y,z).sub(upper.position)
  const span=max(50,min(514,wrist.length()))
  axis.copy(wrist).normalize()
  wrist.copy(axis).multiplyScalar(span)
  const length=(274**2-243**2+span**2)/(2*span)
  elbow.set(s*.73,-1,-.37)
  elbow.addScaledVector(axis,-elbow.dot(axis)).normalize().multiplyScalar(sqrt(max(0,274**2-length**2)))
  elbow.addScaledVector(axis,length)
  upper.quaternion.setFromUnitVectors(down,axis.copy(elbow).normalize())
  fore.quaternion.copy(upper.quaternion).invert().multiply(foreRotation.setFromUnitVectors(down,wrist.sub(elbow).normalize()))
  hand.rotation.set(-.205,roll*s,-s*.24)
  fingers.rotation.x=-curl
}

export function createTraveler(courier) {
  const root=new T.Group(), body=node(root), torso=node(body,0,970), head=node(torso,0,548,18)
  head.scale.setScalar(courier?1.04:1.068)
  root.name=courier?'Courier':'Mira'
  body.scale.setScalar(courier?.001019:.001)
  robes(body,torso,courier)
  guise(head,courier)
  const paint=expression(head,courier)
  paint()
  const arms=sides.map(s=>sleeve(torso,s,courier))
  let strength=0, lastPaint=-1, lastMotion=-1
  function animate(cut,t,dt,player) {
    const a=root.position,p=player.position
    const talking=Boolean(cut && cut.x===a.x && cut.z===a.z)
    const age=talking?max(0,t-cut.focus):0
    const reading=talking && cut.title==='天穹余烬'
    const line=talking?delivery(cut,t):null
    strength+=((talking?1:0)-strength)*(1-exp(-min(dt,.1)*10))
    const gap=hypot(p.x-a.x,p.z-a.z)
    if(!talking && gap>22 && lastMotion>=0 && t-lastMotion<.12)return
    const facing=atan2(p.x-a.x,p.z-a.z)
    const angle=facing-root.rotation.y
    if(talking || lastMotion<0)root.rotation.y=facing
    else if(gap<9)root.rotation.y+=atan2(sin(angle),cos(angle))*(1-exp(-dt*5.1))
    lastMotion=t
    const beat=t+(courier?2.6:0), breath=sin(beat*2.37)
    const gaze=talking?line.gaze:.52*sin(t*1.3)+.08*cos(beat*4.1)+.11*Math.tanh(9*sin(beat*2.1))
    const blink=max(0,1-Math.abs((beat+.21*sin(beat*.67)+1)%3.87-2)*11)
    const voice=reading?0:line?.voice??0
    const handBeat=strength*(exp(-((age-.96)**2)/.43)+.68*exp(-((age-3.37)**2)/.64))
    const nod=strength*exp(-((age-1.44)**2)/.164)
    if(gap<16 && t-lastPaint>(talking?.035:.115)){
      paint(blink,voice,reading?.51:courier?.45+.37*handBeat:-.25+.39*handBeat,gaze,reading?0:line?.round,line?.emphasis)
      lastPaint=t
    }
    torso.position.y=970+breath*3.2
    torso.rotation.set(.022+breath*.009+strength*.017,.035*sin(.82*beat)+(courier?-.13:.088)*handBeat,.027*sin(beat*.65))
    head.rotation.set(reading?.42+.05*sin(age*1.3):.12*nod-.042+.031*cos(beat*1.77),gaze*.22+strength*(courier?-.105:.103),-.031+.044*cos(beat*.92)-.038*nod)
    for(const arm of arms) {
      const s=arm.s, accent=s===(courier?-1:1)
      if(reading){
        gesture(arm,212*s,11+breath*4,267,.36,.6)
      }else if(accent){
        gesture(arm,s*(107+95*handBeat),-14+handBeat*199+breath*4,182+117*handBeat,.68-.38*handBeat,.43+handBeat*.8)
      }else {
        gesture(arm,s*(91+7*sin(beat)),-79+breath*6+strength*39,194+17*strength,.88,.29)
      }
    }
  }
  return {root,animate}
}
