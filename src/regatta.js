import * as T from 'three'
import {createElement,Play,Pause,RotateCcw,Wind,Flag,Home,Timer} from 'lucide'
import {get,set} from './save.js'
import {gates,createLap,point,ghostPose,validRecord,recordKey} from './regatta-course.js'
import {createGates} from './regatta-gates.js'
import {createRaceSky} from './regatta-sky.js'
import {createTrails} from './regatta-trails.js'
import {highlands} from './highlands.js'
import {islands} from './skyways.js'

const $=id=>document.getElementById(id)
const {min,max,hypot,round,sin,cos}=Math
const clock=ms=>(ms/1000).toFixed(2)
const setText=(id,value)=>{const el=$(id);if(el.textContent!==value)el.textContent=value}
export function regatta({scene,camera,hero,terrain,renderFrame,options,sound,coarse,resize}){
 camera.near=.86
 const arena=createGates(scene,gates,coarse)
 const sky=createRaceSky(scene,gates,coarse)
 const trails=createTrails(scene,coarse)
 const islandsView=highlands(scene,islands,true)
 const racer=hero.root
 const p=racer.position,look=new T.Vector3()
 const keySet=new Set(),stick=$('stick'),controls=$('regatta')
 let best=get(recordKey)
 if(!validRecord(best))best=null
 let lap=createLap(),time=0,last=0,lastHit=-5,mode='ready',settle=0
 let drag=null,x=0,y=0,boost=false,bitset=0,light=0,low=0,loaded=false
 const icons={raceGo:Play,racePause:Pause,raceRetry:RotateCcw,raceExit:Home,raceBoost:Wind,raceScore:Timer,raceName:Flag}
 for(const [id,icon] of Object.entries(icons))$(id).prepend(createElement(icon))
 controls.prepend(stick)
 controls.hidden=false
 $('raceButtons').append($('audio'))
 for(let i=0;i<gates.length;i++)$('lapGates').append(document.createElement('i'))

 function switchMode(state){
   mode=state
   controls.dataset.phase=state
   const end=state==='end',flying=state==='flying'
   $('racePause').hidden=!flying
   $('raceGo').hidden=flying
   $('raceGo').lastChild.textContent=end?'再飞一圈':state==='ready'?'起飞':'继续'
   $('raceRetry').hidden=state!=='pause'&&!flying
   $('raceBoost').hidden=!flying&&state!=='ready'
   $('raceFinish').hidden=!end
   $('raceBest').hidden=!best
   if(best)setText('raceBest','最佳　'+clock(best.score))
   if(!flying){
     keySet.clear();boost=false
     center()
   }
 }
 function center(){
   drag=null;x=y=0
   stick.firstElementChild.style.transform=''
 }
 function restart(){
   lap=createLap()
   lastHit=-5;settle=0;light=0
   for(const pip of $('lapGates').children)pip.className=''
   setText('raceDelta','')
   setText('raceCall','')
   switchMode('ready')
 }
 function start(){
   if(mode==='flying')return
   if(mode==='end')restart()
   sound.unlock()
   last=performance.now()
   sound.play('takeoff')
   switchMode('flying')
 }
 function pause(){
   if(mode==='flying'){switchMode('pause');sound.update(0,7,false,0,0)}
 }
 function leave(){
   history.replaceState(null,'',location.pathname+location.search)
   location.reload()
 }
 function dash(){
   if(mode==='end'||mode==='pause')return
   start()
   boost=true
 }
 function finish(){
   const record=!best||lap.score<best.score
   const through=lap.results.filter(r=>r!=='miss').length
   const hearts=lap.results.filter(r=>r==='heart').length
   const medal=through===16&&lap.score<=31000?'金翼':through>=13&&lap.score<=39000?'银翼':through>=9?'铜翼':'完赛'
   let title=medal
   if(record){
     best=lap.record
     title+=set(best,recordKey)?'　·　个人最佳':'　·　本次未保存'
   }
   setText('raceTitle',title)
   setText('raceResult',clock(lap.score))
   setText('raceStats','穿环 '+through+' / 16　环心 '+hearts+'　连穿 '+lap.chain)
   setText('raceFine','飞行 '+clock(lap.seconds*1000)+' 秒　罚时 '+lap.penalty.toFixed(1)+' 秒')
   switchMode('end')
   sound.play('liberate')
 }
 function crossed(i){
   const result=lap.results[i]
   $('lapGates').children[i].className=result
   setText('raceCall',result==='heart'?'正中环心':result==='edge'?'穿环':'漏环　+2.50')
   $('raceCall').className=result
   if(best){
     const delta=lap.splits[i]-best.splits[i]
     setText('raceDelta',(delta>0?'+':'')+clock(delta))
     $('raceDelta').className=delta>0?'miss':'heart'
   }
   light=result==='heart'?1:result==='edge'?.55:0
   lastHit=time
   sound.play(result==='heart'?'perfect':result==='edge'?'note'+i%3:'roll')
 }
 function steer(e){
   if(drag!==e.pointerId)return
   const rect=stick.getBoundingClientRect()
   const dx=e.clientX-rect.x-rect.width/2,dy=e.clientY-rect.y-rect.height/2
   const scale=max(hypot(dx,dy),rect.width*.34)
   x=dx/scale;y=dy/scale
   stick.firstChild.style.transform='translate('+x*rect.width*.33+'px,'+y*rect.width*.33+'px)'
 }
 stick.onpointerdown=e=>{
   if(mode==='pause'||mode==='end'||drag!==null)return
   start()
   stick.setPointerCapture(e.pointerId);drag=e.pointerId;steer(e)
 }
 stick.onpointermove=steer
 stick.onlostpointercapture=center
 $('raceGo').onclick=start
 $('racePause').onclick=pause
 $('raceExit').onclick=leave
 $('raceRetry').onclick=()=>{restart();start()}
 $('raceBoost').onclick=dash
 addEventListener('hashchange',()=>{if(location.hash!=='#regatta')location.reload()})
 addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey)return
   const k=e.code
   if(k==='Space'||k==='Enter'||k.startsWith('Arrow'))e.preventDefault()
   if(e.repeat)return
   if(k==='Escape')return mode==='flying'?pause():leave()
   if(k==='KeyR'){restart();start();return}
   if(k==='Enter'||k==='Space'){if(mode==='flying')dash();else start();return}
   if(k.startsWith('Shift'))return dash()
   if(k.startsWith('Arrow')||['KeyA','KeyD','KeyW','KeyS'].includes(k)){
     if(mode==='ready')start()
     if(mode==='flying')keySet.add(k)
   }
 })
 addEventListener('keyup',e=>keySet.delete(e.code))
 addEventListener('blur',pause)
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden)pause()
   sound.suspend(document.hidden)
 })
 const down=(one,two)=>Number(keySet.has(one)||keySet.has(two))
 function input(){
   let axisX=0,axisY=0,pad
   try{if(document.hasFocus())pad=Array.from(navigator.getGamepads?.()||[]).find(o=>o?.connected&&o.mapping==='standard')}catch{}
   let bits=0
   if(pad){
     for(let i=0;i<10;i++)if(pad.buttons[i]?.pressed)bits|=1<<i
     const axis=n=>Math.sign(n)*max(0,(Math.abs(n)-.16)/.84)
     axisX=axis(pad.axes[0]||0);axisY=axis(pad.axes[1]||0)
   }
   const edge=bits&~bitset
   bitset=bits
   if(edge&2){if(mode==='flying')pause();else leave()}
   else if(edge&512){if(mode==='flying')pause();else start()}
   else if(edge&1){if(mode==='flying')dash();else start()}
   else if(edge&4){restart();start()}
   return [x+axisX+down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),-y-axisY-down('KeyS','ArrowDown')+down('KeyW','ArrowUp')]
 }
 function hud(){
   const i=lap.results.length
   setText('raceTime',clock(lap.score))
   setText('raceCount',String(i).padStart(2,'0')+' / 16')
   setText('raceSpeed',round(lap.speed*3.6)+' km/h')
   $('raceEnergy').style.transform='scaleX('+lap.charge+')'
   $('raceBoost').classList.toggle('full',lap.charge>=.999)
   $('raceCall').style.opacity=String(max(0,min(1,(lastHit+1.25-time)*3)))
   const next=gates[i]
   if(next){
     const dx=next.side-lap.side,dy=next.y-lap.height
     const d=max(0,round(next.at-lap.distance))
     setText('raceNext',d+' m')
     const centered=hypot(dx,dy)<next.r*.43
     $('raceNeedle').style.transform='rotate('+Math.atan2(dx,dy)+'rad)'
     $('raceCompass').classList.toggle('lined',centered)
   }
   $('raceCompass').hidden=!next
 }
 function frame(now){
   const delta=max(0,(now-last)/1000)
   last=now
   if(lap.seconds>0&&delta>1&&mode==='flying')pause()
   const [dx,up]=input()
   const dt=mode==='pause'?0:min(.1,delta)
   time+=dt
   light*=Math.exp(-dt*3.4)
   const i=lap.results.length
   if(mode==='flying'){
     if(boost&&lap.charge>=.999)sound.play('soar')
     lap.update(delta,dx,up,boost)
     boost=false
     for(let j=i;j<lap.results.length;j++)crossed(j)
     if(lap.finished)finish()
   }
   if(mode==='end')settle+=dt
   let pose=lap.pose
   const end=Math.min(1,settle/2.75)
   if(mode==='end'){
     const glide=point(lap.distance+38*(1-Math.exp(-settle*.69)),lap.side,lap.height+4*end)
     pose={...glide,bank:.21*(1-end),boost:0}
   }
   p.set(pose.x,pose.y,pose.z)
   racer.rotation.set(pose.pitch,pose.yaw,0,'YXZ')
   const wingTime=mode==='ready'?time:lap.seconds+settle
   hero.update(wingTime,dt,{flight:1,crowned:true,speed:.85,bank:pose.bank})
   const ghost=mode==='flying'?ghostPose(best,lap.seconds):null
   trails.update(wingTime,dt,pose,ghost)
   arena.update(time,lap.results.length,lap.results,p)
   sky.update(time,p)
   islandsView(time,7,p)
   const narrow=camera.aspect<.84
   const drift=sin(time*.53)*.035
   const axis=-lap.distance/141
   const angle=axis-.175+(pose.yaw-axis)*.16+end*end*(3-2*end)*2.91+drift*(mode==='ready')
   const reach=(narrow?10.8:7.65)+pose.boost*.88-1.91*end
   const pitch=pose.pitch*.34
   camera.position.set(p.x+sin(angle)*reach,p.y+3.15-pitch*reach-.94*end+.14*sin(time),p.z+cos(angle)*reach)
   const targetHeight=p.y+1.94+pitch*6+.17*sin(time*.8)
   look.set(p.x-sin(angle)*6,targetHeight,p.z-cos(angle)*6)
   camera.lookAt(look)
   camera.rotateZ(.122*pose.bank*(1-end))
   camera.fov=(narrow?69:59)+pose.boost*9+light*2-7*end
   camera.updateProjectionMatrix()
   terrain.update(time,p,camera,'dawn',null,0,'clear')
   scene.fog.density=.0039
   sound.update(dt,7,false,mode==='flying'?1:.15,mode==='flying'?min(1,lap.speed/44):0)
   hud()
   if(!loaded)performance.mark('first-submit')
   renderFrame(options.quality,0,0,scene)
   if(!loaded){
     loaded=true
     $('intro').hidden=true
     performance.mark('world-rendered')
     requestAnimationFrame(()=>performance.mark('world-interactive'))
   }
   if(options.quality==='auto'&&!document.hidden&&delta>.036&&delta<.45){
     if(++low>32){resize();low=0}
   }else low=max(0,low-1)
   requestAnimationFrame(frame)
 }
 switchMode('ready')
 last=performance.now()
 frame(last)
}
