import * as T from 'three'

const lamps=[[-4.73,21,'西侧的启程灯'],[4.73,32,'东侧的渡海灯'],[-4.73,45,'西侧的归航灯']]
  .map(([x,z,name])=>({x,z,name,type:'lamp'}))
const clues=['启程灯亮了。河岸另一边，有人举起了手。','渡海灯亮了。船头向南，等归家的人。','三灯重明 · 引路星与你同行']

export function createLanterns(scene,saved,notify,sound){
 let lit=Number.isInteger(saved)&&saved>=0&&saved<=3?saved:0
 let tracked=false,active=false,near=false
 const group=new T.Group(),lights=[]
 const lampMat=new T.MeshBasicMaterial({color:0x76ffec})
 const ringMat=new T.MeshBasicMaterial({color:0xffce6a})
 const gem=new T.OctahedronGeometry(.145),ring=new T.TorusGeometry(.28,.011,5,28)
 const make=(shape,material)=>new T.Mesh(shape,material)
 scene.add(group)
 for(let j=0;j<4;j++){
   const beacon=new T.Group()
   beacon.add(make(gem,lampMat),make(ring,ringMat),make(ring,ringMat))
   beacon.children[2].rotation.x=Math.PI*.5
   if(j<3)beacon.position.set(lamps[j].x,4.7,lamps[j].z)
   group.add(beacon);lights.push(beacon)
 }
 const flare=make(new T.RingGeometry(.96,1,64),new T.MeshBasicMaterial({color:0x80f8e2,transparent:true,side:T.DoubleSide,depthWrite:false}))
 flare.rotation.x=-Math.PI/2
 group.add(flare)
 let pulse=-5
 function update(t,night,player,state,cinematic=false){
   active=night>.5&&!state.enemy&&!state.raceTime
   near=false
   if(!active)tracked=false
   const target=lamps[lit]
   if(active&&target&&tracked&&!cinematic){
     state.markers.push(target)
     state.target=target
     state.questTitle='归航灯　'+lit+' / 3'
     state.objective='点亮'+target.name
     near=Math.hypot(player.x-target.x,player.z-target.z)<3.3
     if(near)state.interact='点亮'+target.name
   }
   const pet=lights[3]
   pet.visible=lit===3&&!cinematic
   if(pet.visible){
     pet.position.set(player.x+Math.sin(t*1.17)*.89,player.y+1.83+.2*Math.sin(3.3*t),player.z+.81*Math.cos(t*1.17))
     pet.scale.setScalar(.55+.07*Math.cos(t*3))
   }
   for(let i=0;i<4;i++){
     const o=lights[i]
     if(i<3){
       o.visible=night>.5&&(i<lit||tracked&&i===lit)
       o.position.y=4.56+.15*Math.sin(t*2+i)
       o.scale.setScalar(i===lit?1.25:.8)
     }
     if(o.visible){
       o.rotation.y=t*1.37+i
       o.children[1].rotation.x=t*.93
       o.children[2].rotation.y=t*1.61
     }
   }
   const u=(t-pulse)/1.5
   flare.visible=u>=0&&u<1
   if(flare.visible){flare.scale.setScalar(1+u*5);flare.material.opacity=1-u}
 }
 function interact(t){
   if(!tracked||!active||!near||lit>=3)return false
   flare.position.set(lamps[lit].x,.15,lamps[lit].z)
   pulse=t;near=false
   notify(clues[lit++])
   sound(lit===3?'level':'quest')
   tracked=lit<3
   return true
 }
 return {update,interact,
   get lit(){return lit},get tracking(){return tracked},get available(){return active&&lit<3},
   toggle(){tracked=active&&lit<3&&!tracked;near=false}
 }
}
