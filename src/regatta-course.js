const {sin,cos,PI,hypot,min,max,atan2,exp,round}=Math
const clamp=(x,a,b)=>max(a,min(b,x))
const radius=141,span=PI*2*radius
const identity='dawn-1'
export const recordKey='skyrift.regatta.'+identity
const frequency=120,samples=10

// Track coordinates use metres along the prevailing wind, metres to its right and altitude.
// A shorter inside line saves distance, but gates alternate between the two banks.
export function point(distance,side,height){
 const angle=distance/radius,arm=radius-side
 return {x:-arm*cos(angle),y:height,z:-arm*sin(angle),yaw:-angle,pitch:0}
}
export const gates=[
 [0,92,11],[7,96,10],[-4,102,10],[-11,96,9],
 [0,87,10],[11,82,9],[6,91,9],[-6,97,9],
 [-10,107,9],[2,110,9],[11,102,8],[3,91,9],
 [-9,83,9],[-4,94,8],[7,100,8],[0,92,10]
].map(([side,y,r],i,rows)=>{
 const at=span*(i+1)/rows.length
 return {...point(at,side,y),at,r,side}
})

export function pass(gate,side,y){
 const e=hypot(side-gate.side,y-gate.y)/gate.r
 return e<=.43?'heart':e<=1?'edge':'miss'
}
const mix=(a,b,f)=>a+(b-a)*f
function pose(distance,side,y,lateral,rise,velocity,boost){
 const pos=point(distance,side,y)
 pos.yaw-=atan2(lateral,velocity)
 pos.pitch=atan2(rise,velocity)
 pos.bank=clamp(.21+.83*lateral/13,-1,1)
 pos.boost=boost
 return pos
}

export function createLap(){
 let ticks=0,remainder=0,side=0,y=92,forward=26,rise=0,lateral=0,distance=0,burst=0,charge=1
 let penalty=0,combo=0,bestChain=0,done=false
 const results=[],splits=[],path=[]
 function sample(){
   path.push(round(distance*10),round(side*10),round(y*10),round(lateral*10),round(rise*10),round(forward*10),round(burst*100))
 }
 sample()
 function tick(x,up){
   const dt=1/frequency
   ticks++
   burst=max(0,burst-dt*1.16)
   charge=min(1,charge+dt*.159)
   lateral+=(x*13.6-lateral)*(1-exp(-dt*7.8))
   rise+=(up*12.7-rise)*(1-exp(-dt*7.4))
   const oldSide=side,oldY=y
   side=clamp(side+lateral*dt,-17,17)
   y=clamp(y+rise*dt,74,117)
   if(Math.abs(side)===17)lateral=0
   if(y===74||y===117)rise=0
   const target=28.5-.32*rise-.012*lateral*lateral+burst*20
   forward+=(target-forward)*(1-exp(-dt*(burst>.01?7.5:1.6)))
   const advance=forward*dt*radius/(radius-side)
   const gate=gates[results.length]
   if(distance+advance>=gate.at){
     const f=clamp((gate.at-distance)/advance,0,1)
     const result=pass(gate,mix(oldSide,side,f),mix(oldY,y,f))
     if(result==='miss'){
       combo=0;penalty+=2.5
     }else{
       bestChain=max(bestChain,++combo)
       charge=min(1,charge+(result==='heart'?.65:.22))
       forward+=result==='heart'?4.8:1.2
     }
     results.push(result)
     splits.push(round((ticks/frequency+penalty)*1000))
     done=results.length===gates.length
   }
   distance=min(span,distance+advance)
   if(ticks%(frequency/samples)===0||done)sample()
 }
 return {
   get results(){return results},get splits(){return splits},
   get distance(){return distance},get side(){return side},get height(){return y},
   get seconds(){return ticks/frequency},get speed(){return forward},get charge(){return charge},
   get pose(){return pose(distance,side,y,lateral,rise,forward,burst)},
   get finished(){return done},get penalty(){return penalty},
   get score(){return round((ticks/frequency+penalty)*1000)},get chain(){return bestChain},
   get record(){return done?{id:identity,score:this.score,splits,path,results}:null},
   update(dt,x=0,up=0,boost=false){
     if(done||!Number.isFinite(dt)||dt<0)return
     if(boost&&charge>=.999){
       burst=1;charge=0
     }
     remainder+=dt*frequency
     while(remainder>=1-1e-8&&!done){
       tick(clamp(x,-1,1),clamp(up,-1,1))
       remainder--
     }
   }
 }
}

export function validRecord(o){
 const n=gates.length
 if(!o||o.id!==identity||!Number.isInteger(o.score)||o.score<10000||o.score>120000)return false
 if(!Array.isArray(o.results)||o.results.length!==n||!o.results.every(v=>['heart','edge','miss'].includes(v)))return false
 if(!Array.isArray(o.splits)||o.splits.length!==n||o.splits[n-1]!==o.score||
    !o.splits.every((v,i)=>Number.isInteger(v)&&v>(o.splits[i-1]||0)))return false
 const duration=o.score-o.results.filter(v=>v==='miss').length*2500
 if(!Array.isArray(o.path)||o.path.length%7||o.path.length<700||o.path.length>5600||
    Math.abs(o.path.length/7-1-duration*samples/1000)>1.01)return false
 const lo=[0,-170,740,-137,-128,100,0],hi=[round(span*10),170,1170,137,128,650,100]
 return o.path.at(-7)===hi[0]&&o.path.every((v,i)=>Number.isInteger(v)&&v>=lo[i%7]&&v<=hi[i%7]&&(i%7||!i||v>=o.path[i-7]))
}
export function ghostPose(record,t){
 if(!record||t<0)return null
 const path=record.path,s=t*samples,i=Math.floor(s),j=i*7
 if(j+7>=path.length)return null
 const at=k=>mix(path[j+k],path[j+7+k],s-i)*.1
 return pose(at(0),at(1),at(2),at(3),at(4),at(5),at(6)*.1)
}
