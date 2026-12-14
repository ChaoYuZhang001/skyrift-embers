import * as T from 'three'
import {createLeviathan} from './leviathan.js'

const {sin,cos,PI,min,max}=Math
const course=[
 [0,55,22],[0,58,-15],[22,63,-57],[78,69,-74],[122,54,-24],
 [87,44,42],[26,63,81],[-39,48,55],[-63,56,1],[-29,64,-43],
 [22,63,-57],[78,69,-74]
]
const gates=[1,2,3,4,5,6,7]
const path=new T.CatmullRomCurve3(course.map(p=>new T.Vector3(...p)))
path.arcLengthDivisions=900
const length=path.getLength()
const arcs=path.getLengths()
const mark=i=>arcs[Math.round(i*path.arcLengthDivisions/(course.length-1))]
const at=(d,target)=>path.getPointAt(min(1,max(0,d/length)),target)
const tangent=(d,target)=>path.getTangentAt(min(1,max(0,d/length)),target)
const ascent=2.6
export function createCurrent(scene,play){
 const group=new T.Group()
 scene.add(group)
 group.visible=false
 const ray=createLeviathan(group)
 const ring=new T.Group()
 group.add(ring)
 const line=new T.MeshBasicMaterial({color:0xffbe40})
 const white=new T.MeshBasicMaterial({color:new T.Color(1.8,1.6,.8)})
 const halo=new T.MeshBasicMaterial({color:0x40fffa,transparent:true,opacity:.16,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})
 const outer=new T.Mesh(new T.TorusGeometry(6.6,.115,8,96),line)
 const inner=new T.Mesh(new T.TorusGeometry(6.29,.049,6,96),white)
 const aura=new T.Mesh(new T.RingGeometry(5.74,7.03,96),halo)
 ring.add(outer,inner,aura)
 const deco=new T.Group()
 ring.add(deco)
 const gem=new T.OctahedronGeometry(.4)
 for(let i=0;i<24;i++){
   const a=PI*i/12
   const diamond=new T.Mesh(gem,i%3?line:white)
   diamond.position.set(6.95*sin(a),6.95*cos(a),0)
   diamond.rotation.z=-a
   diamond.scale.set(i%3?.34:.7,i%3?.87:1.98,.55)
   deco.add(diamond)
 }
 const sparkle=new T.BufferGeometry()
 const points=new T.BufferAttribute(new Float32Array(510*3),3).setUsage(T.DynamicDrawUsage)
 sparkle.setAttribute('position',points)
 const motes=new T.Points(sparkle,new T.PointsMaterial({size:.135,color:new T.Color(.31,1.7,1.96)}))
 motes.frustumCulled=false;group.add(motes)
 const start=new T.Vector3(),forward=new T.Vector3(),pt=new T.Vector3(),side=new T.Vector3()
 let windup=ascent,clock=0,meter=0,index=0,hits=0,fired=false,landed=false,thrust=0,bank=0,finish=0
 const remaining=()=>index<gates.length?mark(gates[index])-meter:0
 const open=()=>clock>=windup&&!finish&&!fired&&remaining()<=25
 function place(){
   if(index===gates.length){ring.visible=false;return}
   ring.visible=true
   const d=mark(gates[index])
   at(d,ring.position)
   ring.lookAt(at(d+1,pt))
   ring.position.y+=1
 }
 function enter(p){
   start.copy(p)
   windup=ascent+(Math.hypot(p.x,p.z-22)>8?3.6:0)
   group.visible=true
   meter=index=hits=clock=thrust=finish=bank=0
   fired=landed=false
   place()
 }
 function update(dt,player,dash){
   const p=player.position
   const available=open()
   if(dash&&clock>=windup&&!finish&&!fired){
     fired=true
     landed=available
     if(available){
       hits++
       thrust=.78
       play('soar');play('note'+((hits-1)%3))
     }else play('click')
   }
   clock+=dt
   thrust=max(0,thrust-dt)
   if(clock<windup){
     const a=clock/windup
     if(windup===ascent)p.lerpVectors(start,at(0,pt),a*a*(3-2*a))
     else{
       const climb=T.MathUtils.smootherstep(a,0,.29),cross=T.MathUtils.smootherstep(a,.24,.85)
       const descend=T.MathUtils.smootherstep(a,.81,1)
       p.lerpVectors(start,at(0,pt),cross)
       p.y=start.y+(94-start.y)*climb-39*descend
     }
   }else{
     meter+=dt*(19+thrust*24)
     at(meter,p)
     if(!finish&&remaining()<=0){
       index++;fired=false;place()
       if(index===gates.length){
         finish=clock
         play(hits>=3?'liberate':'seal')
       }
     }
     if(!available&&open())play('align')
   }
   tangent(meter,forward)
   const h=Math.atan2(-forward.x,-forward.z)
   player.rotation.y=h
   tangent(meter+12,pt)
   bank+=((pt.x*forward.z-pt.z*forward.x)*2.1-bank)*(1-Math.exp(-dt*6))
   const lead=finish?max(8,33-(clock-finish)*12):33+4*sin(clock*1.15)
   at(meter+lead,ray.position)
   tangent(meter+lead,pt)
   ray.rotation.order='YXZ'
   ray.rotation.set(Math.asin(pt.y)*.78,Math.atan2(-pt.x,-pt.z),.35*sin(clock*.91)+bank*.25)
   ray.position.y+=7+2.2*sin(clock*.92)
   ray.userData.animate(clock)
   line.color.setHex(fired?landed?0xff8a24:0x778699:open()?0x28ffec:0xffbc46)
   line.color.multiplyScalar(open()?2.9:1.25)
   halo.opacity=open()?.62:.16
   deco.rotation.z=clock*.59
   for(let i=0;i<170;i++){
     const d=(clock*14+.58*i)%78
     at(meter+d,pt)
     at(meter+d+.1,side).sub(pt).normalize()
     for(let j=0;j<3;j++){
       const a=i*4.3+j*2.09+clock
       const r=6.5+sin(i*33+clock*.76)*1.28
       points.setXYZ(i*3+j,pt.x-side.z*r*cos(a),pt.y+1+r*sin(a),pt.z+side.x*r*cos(a))
     }
   }
   points.needsUpdate=true
   if(finish&&clock-finish>=3.2)return hits
 }
 function camera(pos,look,p,portrait){
   const end=finish?min(1,(clock-finish)/2.6):0
   const lift=1-min(1,clock/windup)
   const d=(portrait?13:9)+thrust*1.6+lift*5+end*8
   pos.copy(p).addScaledVector(forward,-d)
   pos.y+=3+lift*3+end*5
   pos.x-=forward.z*(end*12-4*lift)
   pos.z+=forward.x*(end*12-4*lift)
   at(meter+14,look)
   if(clock<windup){
     const approach=T.MathUtils.smoothstep(clock/windup,.69,1)
     look.lerp(pt.copy(p).addScaledVector(forward,14),1-approach)
   }
   look.y+=3.25
   look.lerp(ray.position,.42*end+.24*lift*T.MathUtils.smoothstep(clock/windup,.68,.88))
 }
 function guide(s){
   s.questTitle='追逐星鳐　'+hits+' / 7'
   s.objective=clock<windup?'随风起航 · 点亮三环':finish?hits>=3?'长风相伴':'风声远去':fired?landed?'共鸣':'冲刺太早':open()?'冲刺！':'等待风环转青'
   s.target=null;s.interact=''
 }
 return {enter,update,camera,guide,exit(){group.visible=false},
  get active(){return group.visible},get canDash(){return open()},get bank(){return bank},
  get boost(){return thrust},get speed(){return clock<windup?0:19+24*thrust},
  get distance(){return Math.max(0,Math.round(remaining()))}}
}
