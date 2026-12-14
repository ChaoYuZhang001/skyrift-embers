import {lands,onLand} from './world.js'

export const islands=[
 {x:0,z:-132,y:28,r:28,name:'星落庭'},
 {x:-130,z:-105,y:44,r:22,name:'霜羽峰'},
 {x:132,z:-102,y:58,r:25,name:'燃霞台'}
].map((o,id)=>({...o,id,type:'astrolabe'}))
export const ports=[
 {x:0,z:22,name:'晨曦城'},{x:-100,z:0,name:'风息台'},
 {x:100,z:0,name:'镜汐庭'},{x:0,z:100,name:'沉钟殿'}
].map(o=>({...o,y:0,type:'port'}))
export const destinations=[...ports,...islands]
export const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function summit(x,z){
 return islands.find(o=>Math.hypot(x-o.x,z-o.z)<o.r-.85)
}
export function platform(x,z){
 return summit(x,z)?.y??(onLand(x,z)?0:null)
}
export function anchor(x,z){
 const isle=summit(x,z)
 if(isle)return isle
 const [cx,cz]=lands.find(([a,b,r])=>Math.hypot(x-a,z-b)<r-.65)||[0,0]
 return {x:cx,z:cz}
}
export function validPosition(d){
 const y=d.air??0
 if(!Number.isFinite(y)||y<0||y>98)return false
 return y>0?Math.abs(d.x)<=192&&Math.abs(d.z)<=192&&d.a.area===-1:platform(d.x,d.z)!==null
}

// Approach each plateau from above. Keep the automatic lift continuous at cliff edges.
export function clearance(x,z){
 let h=Math.max(13,52-Math.max(0,Math.hypot(x,z+38)-14)*.85,
   38-Math.max(0,Math.hypot(x,z+30)-37)*.72,30-Math.max(0,Math.hypot(x,z)-57)*.8)
 for(const o of islands)h=Math.max(h,o.y+(o.id===1?31:26)-Math.max(0,Math.hypot(x-o.x,z-o.z)-o.r-6)*.96)
 for(const [a,b] of lands.slice(1))h=Math.max(h,21-Math.max(0,Math.hypot(x-a,z-b)-34)*.6)
 return h
}

export function landingSpot(p,walls,range=12){
 const check=(x,z)=>{
   const y=platform(x,z)
   if(y===null)return
   if(y===0&&walls.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+.65))return
   return {x,y,z}
 }
 let best=check(p.x,p.z)
 if(best)return best
 for(let r=1;r<=range;r++){
   for(let i=0;i<24;i++){
     best=check(p.x+Math.sin(i*Math.PI/12)*r,p.z+Math.cos(i*Math.PI/12)*r)
     if(best)return best
   }
 }
 return null
}

export function createFlight(p,player,walls,play,toast,save,data){
 let air=!!data?.air,spread=air?1:0,bank=0,boost=0,boostDelay=0,velocity=0
 let floor=platform(p.x,p.z)??0,goal=null,descent=null,altitude=air?data.air:floor
 let stars=data?.stars??0,border=false,blessed=data?.wind>=3
 p.y=air?Math.max(altitude,clearance(p.x,p.z)):floor
 function reset(){
   air=border=false;goal=descent=null
   floor=spread=velocity=bank=boost=boostDelay=altitude=0
 }
 function takeoff(){
   if(air){descent=null;return}
   air=true;altitude=Math.min(88,Math.max(38,floor+20))
   velocity=bank=0
   play('takeoff')
 }
 function land(){
   if(descent){descent=null;return}
   goal=null
   const spot=landingSpot(p,walls)
   if(!spot){toast('下方是云海，附近没有落脚点');return}
   descent=spot
   velocity=boost=0
 }
 function steer(target){
   if(goal===target){goal=null;return}
   takeoff()
   goal=target
 }
 function next(){
   if(goal)return goal
   const pending=islands.filter(o=>!(stars&1<<o.id))
   return pending.sort((a,b)=>gap(p,a)-gap(p,b))[0]||ports[0]
 }
 function move(dt,input){
   const {yaw,x,y,rise,dive,dash,manual}=input
   const amount=Math.min(1,Math.hypot(x,y))
   if(manual||rise||dive)goal=null
   if(rise)descent=null
   boostDelay=Math.max(0,boostDelay-dt);boost=Math.max(0,boost-dt)
   if(dash&&!boostDelay&&!descent){
     boost=.82;boostDelay=(stars===7?1.65:2.8)-(blessed?.5:0);play('soar')
   }
   if(goal&&gap(p,goal)<2.25)land()
   if(descent){
     const d=gap(p,descent)
     const k=Math.min(1,dt*11/(d||1))
     p.x+=(descent.x-p.x)*k;p.z+=(descent.z-p.z)*k
     bank*=Math.exp(-dt*7)
     if(d<.45)p.y=Math.max(descent.y,p.y-dt*Math.min(35,5+(p.y-descent.y)*3))
     if(p.y<=descent.y+.005&&d<.05){
       floor=descent.y;p.set(descent.x,floor,descent.z)
       air=false;descent=null;velocity=0
       play('land');save()
     }
     return
   }
   const speed=(stars===7?27:22)*(boost?1.82:1)
   const target=goal?Math.atan2(p.x-goal.x,p.z-goal.z):yaw+Math.atan2(-x,-y)
   const heading=player.rotation.y
   const turn=Math.atan2(Math.sin(target-heading),Math.cos(target-heading))
   const moving=!!goal||amount>.08
   if(moving)player.rotation.y+=turn*(1-Math.exp(-dt*7.8))
   bank+=((moving?Math.max(-1,Math.min(1,-turn*1.65)):0)-bank)*(1-Math.exp(-dt*5))
   const v=goal?Math.min(speed,gap(p,goal)*4):speed*(moving?amount:boost?1:0)
   velocity+=(v-velocity)*(1-Math.exp(-dt*(moving?6:12)))
   const step=Math.min(goal?gap(p,goal):Infinity,dt*velocity)
   const a=goal?target:player.rotation.y
   const nx=p.x-Math.sin(a)*step,nz=p.z-Math.cos(a)*step
   const edge=Math.max(Math.abs(nx),Math.abs(nz))>192
   if(edge&&!border)toast('前方气流紊乱 · 已到达王域边界')
   border=edge
   altitude=Math.max(13,Math.min(98,altitude+(rise-dive)*dt*23))
   const safe=clearance(nx,nz),desired=Math.max(safe,altitude)
   p.y+=Math.max(-dt*17,Math.min(dt*37,desired-p.y))
   if(p.y>=safe-.02){
     p.x=Math.max(-192,Math.min(192,nx));p.z=Math.max(-192,Math.min(192,nz))
   }
 }
 return {
   reset,takeoff,land,steer,move,next,
   bless(){blessed=true},
   release(y){
     goal=descent=null
     air=true
     velocity=bank=boost=boostDelay=0
     altitude=Math.max(13,Math.min(98,y))
   },
   align(id){stars|=1<<id;save()},
   animate(dt){
     spread=Math.max(0,Math.min(1,spread+(air&&(!descent||p.y>descent.y+2)?1:-1)*dt*2.45))
     return {flight:spread,bank,crowned:stars===7}
   },
   get flying(){return air},get glide(){return spread},get height(){return floor},
   get goal(){return goal},get descending(){return !!descent},
   get boost(){return boost},get speed(){return velocity},get cooldown(){return boostDelay},
   get stars(){return stars},get count(){return islands.filter(o=>stars&1<<o.id).length}
 }
}
