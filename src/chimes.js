import * as T from 'three'
const {max,min,PI,cos,sin,exp}=Math
const songs=[[0,2,1],[2,1,0,1,2]]
const labels=['春','夏','秋']
export const vendor={x:-6.6,z:14,type:'npc'}
export const arch={x:43,z:-4.85,type:'shrine'}
export const posts=[-1,1].map(s=>({x:arch.x+s*1.92,z:arch.z,r:.62}))

// Group the stationary fretwork and each articulated chime into instanced batches.
function makeModel(scene){
 const root=new T.Group()
 root.position.set(arch.x,0,arch.z)
 scene.add(root)
 const box=new T.BoxGeometry(),cone=new T.CylinderGeometry(.68,1,1,8),gem=new T.OctahedronGeometry()
 const ring=new T.TorusGeometry(1,.039,6,32)
 const gilt=0xfad078,brass=0xbf743a,wood=0x653534,lapis=0x184363
 const metal=new T.MeshPhongMaterial({side:T.DoubleSide,shininess:42,specular:0x73552a})
 function pieces(parent,build){
   const parts=new Map(),temp=new T.Object3D()
   build((g,c,x,y,z,w,h,d,rz=0,rx=0)=>{
     temp.position.set(x,y,z)
     temp.rotation.set(rx,0,rz)
     temp.scale.set(w,h,d)
     temp.updateMatrix()
     if(!parts.has(g))parts.set(g,[])
     parts.get(g).push([temp.matrix.clone(),new T.Color(c)])
   })
   for(const [shape,rows] of parts){
     const batch=new T.InstancedMesh(shape,metal,rows.length)
     rows.forEach(([m,c],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,c)})
     batch.castShadow=true;batch.receiveShadow=true
     parent.add(batch)
   }
 }
 pieces(root,put=>{
   for(const side of [-1,1]){
     const x=side*1.92
     put(box,wood,x,1.93,0,.22,3.86,.22)
     put(box,brass,x,1.87,.12,.05,3.09,.022)
     put(box,gilt,x*.86,3.12,0,.086,.96,.085,side*-.75)
     for(const [y,w,h,c] of [[.14,.48,.28,lapis],[.32,.45,.081,gilt],[.5,.348,.27,brass],[.69,.39,.11,gilt],[2.72,.31,.071,gilt],[3.32,.39,.16,brass],[3.77,.36,.12,gilt]]){
       put(box,c,x,y,0,w,h,w)
     }
     put(gem,gilt,x,4.14,0,.183,.31,.18)
     put(cone,lapis,x,4.38,0,.076,.45,.076)
   }
   for(const [y,w,h,d,c] of [[3.39,4.32,.12,.35,gilt],[3.54,4.41,.24,.48,wood],[3.68,4.76,.074,.6,gilt],[3.81,4.56,.22,.53,lapis],[3.97,4.24,.11,.34,brass]]){
     put(box,c,0,y,0,w,h,d)
   }
   for(let i=-11;i<=11;i++)put(gem,i%2?gilt:brass,i*.18,3.535,.25,.078,.128,.052)
   for(let i=0;i<23;i++){
     const a=PI*i/22,x=2.03*cos(a),y=3.94+sin(a)*.83
     put(box,gilt,x,y,0,.35,.068,.094,Math.atan2(.83*cos(a),-2.03*sin(a)))
     put(gem,brass,x,(y+3.92)/2,0,.044,(y-3.91)/2,.055)
   }
   put(ring,gilt,0,4.34,.13,.33,.33,.28)
   put(gem,0x45efe5,0,4.34,.16,.12,.31,.1)
 })
 const form=new T.LatheGeometry([[0,.29],[.15,.25],[.27,.14],[.31,-.14],[.4,-.26],[.41,-.31],[.37,-.33],[.35,-.285],[.25,-.18],[.21,.1],[0,.19]].map(v=>new T.Vector2(...v)),44)
 const group=[0x34dbc3,0xf6a835,0xf35973].map((color,i)=>{
   const g=new T.Group()
   root.add(g);g.position.set((i-1)*1.12,3.4,0)
   const body=new T.Mesh(form,new T.MeshPhongMaterial({color,side:T.DoubleSide,specular:0xfff2c1,shininess:70}))
   body.position.y=-1.23
   g.add(body)
   pieces(g,put=>{
     put(cone,brass,0,-.5,0,.016,1,.016)
     put(gem,gilt,0,-.65,0,.091,.19,.091)
     put(cone,gilt,0,-.962,0,.108,.157,.108)
     put(cone,brass,0,-1.65,0,.022,.76,.022)
     put(gem,gilt,0,-1.64,0,.097,.168,.097)
     put(gem,color,0,-1.97,0,.102,.24,.048)
     for(const [y,w] of [[-.99,.17],[-1.112,.288],[-1.32,.31],[-1.49,.41],[-1.54,.41]])put(ring,gilt,0,y,0,w,w,.55,0,PI/2)
     for(let j=0;j<12;j++){
       const a=2*PI*j/12
       put(gem,gilt,.31*sin(a),-1.249,.31*cos(a),.039,.103,.039)
     }
   })
   const aura=new T.Mesh(ring,new T.MeshBasicMaterial({color,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
   aura.position.set(g.position.x,2.12,.03);root.add(aura)
   return {g,body,aura,start:-5}
 })
 return {group,root}
}

export function createChimes(scene,play,complete){
 const {group,root}=makeModel(scene)
 const area=document.getElementById('melody')
 const keys=[...area.querySelectorAll('[data-note]')]
 const status=document.getElementById('melodyStatus'),score=document.getElementById('melodyScore')
 let round=0,count=0,time=0,at=0,mode='',idx=0
 function caption(message){
   status.textContent=message
   area.dataset.phase=mode
 }
 function showScore(){
   score.textContent=songs[round].map((n,i)=>i<count?labels[n]:'◇').join('　')
 }
 function ring(i){
   group[i].start=time
   play('note'+i)
 }
 function demonstrate(missed=false){
   mode='listen';count=idx=0;at=time+.62
   showScore()
   caption(missed?'再听一次':round?'晚风入城':'苹果花开')
 }
 function press(i){
   if(mode!=='repeat')return
   ring(i)
   if(i!==songs[round][count])return demonstrate(true)
   count++;showScore()
   if(count===songs[round].length){
     mode='cadence';at=time+.89
     caption(round?'风铃重奏':'第一节')
   }
 }
 function open(){round=0;area.hidden=false;demonstrate()}
 function close(){
   mode='';area.hidden=true
   keys.forEach(el=>el.classList.remove('lit'))
 }
 function update(t,p){
   time=t
   root.visible=Math.hypot(p.x-arch.x,p.z-arch.z)<81
   if(mode==='listen'&&t>=at){
     if(idx<songs[round].length){
       const note=songs[round][idx++]
       ring(note);caption(labels[note])
       at=t+.69
     }else{mode='repeat';caption('复奏')}
   }else if(mode==='cadence'&&t>=at){
     if(!round){round=1;demonstrate()}
     else{close();complete()}
   }
   if(!root.visible)return
   group.forEach(({g,body,aura,start},i)=>{
     const d=t-start,u=exp(-3.81*d)
     g.rotation.z=.043*sin(t*1.7+i*2)+.38*u*sin(d*16)
     g.rotation.x=.05*sin(t*1.36+2*i)
     body.material.emissive.copy(body.material.color).multiplyScalar(2.3*u+.09)
     aura.visible=d<.67;aura.scale.setScalar(.36+min(.64,d))
     aura.material.opacity=u
     if(mode)keys[i].classList.toggle('lit',d<.41)
   })
 }
 function camera(t,cam,pos,look){
   const distance=max(4.03,4.62/cam.aspect)
   pos.set(arch.x+.15*sin(t*.67),2.17,arch.z+distance)
   look.set(arch.x,1.75,arch.z)
   cam.fov=51
   cam.updateProjectionMatrix()
 }
 keys.forEach((el,i)=>el.onclick=()=>press(i))
 document.getElementById('reprise').onclick=()=>{if(mode==='repeat')demonstrate()}
 return {open,close,update,camera,press,replay:()=>{if(mode==='repeat')demonstrate()}}
}
