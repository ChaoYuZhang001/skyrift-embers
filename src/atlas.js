import {lands} from './world.js'
import {islands,destinations} from './skyways.js'
const scale=2.23
export function selectDestination(canvas,event){
 const b=canvas.getBoundingClientRect(),x=((event.clientX-b.left)/b.width-.5)*canvas.width/scale,z=((event.clientY-b.top)/b.height-.5)*canvas.height/scale
 return destinations.find((o,i)=>Math.hypot(x-o.x,z-(i===0?0:o.z))<(i===0?62:36))
}
const names=['晨曦城','风息台','镜汐庭','沉钟殿']
export function drawMap(canvas,player,yaw,state,friend,full=false){
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),n=canvas.width,s=n/2
 ctx.clearRect(0,0,n,n)
 const k=full?scale:player.y>3?1.19:3.14,xx=full?0:player.x,zz=full?0:player.z
 const X=x=>s+(x-xx)*k,Z=z=>s+(z-zz)*k
 function circle(x,y,r,c,b,l=2){
   ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2)
   if(c){ctx.fillStyle=c;ctx.fill()}
   if(b){ctx.lineWidth=l;ctx.strokeStyle=b;ctx.stroke()}
 }
 function rect(x,z,w,h,c){
   ctx.fillStyle=c;ctx.fillRect(X(x)-w*k/2,Z(z)-h*k/2,w*k,h*k)
 }
 ctx.save()
 if(!full){
   circle(s,s,s-9,'#182b40','#fff4c6',4)
   circle(s,s,s-17,null,'#ebd89e',3)
   circle(s,s,s-21,'#548fa0');ctx.clip()
 }else{
   const sea=ctx.createRadialGradient(s,s,0,s,s,n*.71)
   sea.addColorStop(0,'#235364');sea.addColorStop(1,'#0c2534')
   rect(0,0,420,420,sea)
   for(let r=45;r<260;r+=45)circle(s,s,r*k,null,'#aad7ce27',2)
   ctx.strokeStyle='#d7c08042';ctx.lineWidth=1.8
   for(let i=0;i<24;i++){
     const a=i*Math.PI/12,h=i%3?17:34
     ctx.beginPath()
     ctx.moveTo(s+(s-h)*Math.cos(a),s+(s-h)*Math.sin(a))
     ctx.lineTo(s+(s-3)*Math.cos(a),s+(s-3)*Math.sin(a));ctx.stroke()
   }
   ctx.strokeStyle='#ecdcab61';ctx.lineWidth=1
   ctx.strokeRect(6,6,n-12,n-12)
   ctx.setLineDash([6,11]);ctx.lineWidth=3
   for(const o of islands){
     ctx.beginPath();ctx.moveTo(s,s)
     ctx.quadraticCurveTo(X(o.x*.8),Z(o.z*.6),X(o.x),Z(o.z));ctx.stroke()
   }
   ctx.setLineDash([])
 }
 for(const [i,[x,z,r]] of lands.entries()){
   circle(X(x),Z(z),k*(r+2),'#78b6ba')
   circle(X(x),Z(z),k*r,['#80a977','#9aba75','#5ab7b1','#9285a2'][i],'#ead69f',5)
   circle(X(x),Z(z),k*(i?16:11),'#cec69a','#baa775',4)
   const count=i?12:26
   for(let j=0;j<count;j++){
     const a=j*6.283/count,x0=x+Math.cos(a)*r*.73,z0=z+Math.sin(a)*r*.73
     if(Math.min(Math.abs(x0),Math.abs(z0))>6)circle(X(x0),Z(z0),k*(i?2:4),i?'#678875':'#ded7b4',i?'#8fa474':'#a99f7a')
   }
 }
 rect(0,0,224,8,'#e4d7ae');rect(0,32,8,159,'#e4d7ae')
 for(let i=-2;i<=2;i++){
   rect(i*10,-38,9,8,'#a89e87')
   circle(X(i*10),Z(-38),k*3,'#61879a','#e2d1a2')
 }
 for(const {x,z,id,r} of islands){
   const done=state.stars&1<<id,edge=done?'#fff1a3':'#b4edff'
   circle(X(x),Z(z),k*r+8,null,edge,2)
   circle(X(x),Z(z),k*r,['#548c99','#819cc3','#ad6b68'][id],edge,4)
   circle(X(x),Z(z),k*r*.54,null,edge,2)
   circle(X(x),Z(z),9,done?'#ffc053':'#9af4ff','#173844',3)
 }
 for(let m of state.markers){
   const x=X(m.x),z=Z(m.z)
   if(m.type==='shrine'&&full) continue
   const c=({enemy:'#ff5e4b',npc:'#ffe298',relic:'#57e6ff',lamp:'#68ffcc',shrine:'#fff6cc'})[m.type]||'#ffe490'
   circle(x,z,m.type==='relic'?6:9,c,'#283b49',3)
 }
 if(full){
   ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold 33px Microsoft YaHei, sans-serif'
   ctx.shadowColor='#102336';ctx.shadowBlur=6;ctx.shadowOffsetY=3
   lands.forEach(([x,z],i)=>{ctx.fillText(names[i],X(x),Z(z-13))})
   for(const o of islands){
     ctx.font='bold 33px Microsoft YaHei, sans-serif'
     ctx.fillText(o.name,X(o.x),Z(o.z-o.r-6))
     ctx.font='bold 26px Microsoft YaHei, sans-serif'
     ctx.fillStyle=state.stars&1<<o.id?'#fff3a4':'#fff'
     ctx.fillText(state.stars&1<<o.id?'已点亮':o.y+' m',X(o.x),Z(o.z+o.r+16))
     ctx.fillStyle='#fff'
   }
   ctx.shadowBlur=ctx.shadowOffsetY=0
 }
 if(friend)circle(X(friend.x),Z(friend.z),10,'#c59aff','#fff')
 if(state.target){
  let x=X(state.target.x)-s,z=Z(state.target.z)-s,r=full?1:Math.min(1,138/(Math.hypot(x,z)||1))
  ctx.save();ctx.translate(s+x*r,s+z*r);ctx.rotate(.785)
  ctx.fillStyle='#ffb623';ctx.strokeStyle='#fff8c4';ctx.lineWidth=4
  ctx.fillRect(-10,-10,20,20);ctx.strokeRect(-10,-10,20,20);ctx.restore()
 }
 ctx.translate(X(player.x),Z(player.z));ctx.rotate(-yaw)
 ctx.beginPath();ctx.moveTo(0,-23);ctx.lineTo(15,15);ctx.lineTo(0,9);ctx.lineTo(-15,15);ctx.closePath()
 ctx.strokeStyle='#154d68';ctx.lineWidth=8;ctx.stroke();ctx.fillStyle='#18cfea';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.stroke()
 ctx.restore()
}
export {names}
