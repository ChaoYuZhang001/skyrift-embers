import * as T from 'three'
import {createPalace} from './palace.js'
import {createKeepsake} from './keepsake.js'
import {createWarden} from './warden.js'
const {sin,cos,PI,hypot,atan2,max,min,abs}=Math
const gold=0xffc162,ice=0x64eeff,red=0xff4130
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const seals=[
 {x:-8,z:17,label:'晨光',hint:'以光刃击中晨光印'},
 {x:8,z:8,label:'长风',hint:'在长风印中跃起'},
 {x:0,z:0,label:'星潮',hint:'在星潮印中释放星潮'}
]
const altar={x:0,z:-11},exit={x:0,z:28}
export const entrance={x:0,z:-45,type:'gate'}
const title='逐日者 · 阿斯缇'

function trim(scene,geometry,color,opacity=1){
 const o=new T.Mesh(geometry,new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}))
 scene.add(o)
 return o
}
function sigil(scene,o,i){
 const root=new T.Group()
 scene.add(root);root.position.set(o.x,.11,o.z)
 const rings=[]
 for(const [a,b] of [[2.58,2.64],[2.38,2.41],[.82,.88]]){
   const ring=trim(root,new T.RingGeometry(a,b,72),gold)
   ring.rotation.x=-PI/2
   rings.push(ring)
 }
 for(let j=0;j<12;j++){
   const a=j*PI/6
   const shard=trim(root,new T.OctahedronGeometry(1),gold)
   shard.position.set(1.74*sin(a),.023,1.74*cos(a))
   shard.scale.set(.093,.03,j%2?.32:.61)
   shard.rotation.y=a
   rings.push(shard)
 }
 const heart=trim(root,new T.OctahedronGeometry(.4),gold)
 heart.scale.y=1.73
 const dial=trim(root,new T.TorusGeometry(.81,.024,6,i===0?4:i===1?3:6),gold)
 return (t,stage)=>{
   const awake=stage===i,on=stage>i,c=on?ice:gold
   for(const m of rings){m.material.color.setHex(c);m.material.opacity=on?.62:awake?.92:.18}
   heart.visible=dial.visible=awake
   heart.position.y=dial.position.y=1.7+.18*sin(t*2)
   heart.rotation.y=t*1.7
   dial.rotation.z=t*.57
   root.rotation.y=t*.12
 }
}
function hazards(scene){
 const group=new T.Group()
 scene.add(group)
 const disk=trim(group,new T.CircleGeometry(1,72),red,.24)
 const rim=trim(group,new T.RingGeometry(.97,1,72),red)
 const progress=trim(group,new T.RingGeometry(.942,.97,72),0xffecac)
 const band=trim(group,new T.RingGeometry(.86,1,72),0xff9442,.91)
 for(const item of [rim,disk,progress,band])item.rotation.x=-PI/2
 group.visible=false
 return (o,u)=>{
   group.visible=!!o
   if(!o)return
   group.position.set(o.x,.17,o.z)
   const jump=o.kind===1
   const r=o.radius
   disk.visible=rim.visible=progress.visible=!jump
   band.visible=jump
   band.scale.setScalar(.5+u*r)
   disk.scale.setScalar(r)
   disk.material.opacity=.2+.27*u
   rim.scale.setScalar(r)
   progress.scale.setScalar(r*max(.04,u))
 }
}

export function createTrial(game,hooks,checkpoint){
 const {state:s,gain}=game
 const scene=new T.Scene(),hall=createPalace(scene)
 const keepsake=createKeepsake(scene)
 const boss=createWarden(scene),fx=game.createEffects(scene)
 const {play,toast,save,story,leave}=hooks
 const pads=seals.map((o,i)=>sigil(scene,o,i)),warn=hazards(scene)
 const b=boss.root.position
 let stage=checkpoint&7,won=!!(checkpoint&16),enemy=null,cast=null,wait=0,pattern=0,rage=false
 let recoil=0,immune=0,combo=0,chain=0,fade=0,flashed=false
 const gate=trim(scene,new T.RingGeometry(2.16,2.22,72),ice)
 gate.position.set(exit.x,.11,exit.z)
 gate.rotation.x=-PI/2
 function resetFight(){
   b.set(0,0,-16)
   boss.root.rotation.y=0
   enemy=cast=s.enemy=null
   rage=flashed=false
   warn(null)
   recoil=immune=chain=combo=s.hurt=s.skill=s.attack=s.skillCooldown=0
 }
 resetFight()
 function init(){
   resetFight()
   fade=stage===4?1:0
   s.hp=s.maxHp
 }
 function start(){
   resetFight()
   wait=1.7;pattern=0
   const hp=435+48*(s.level-1)+(won?115:0)
   enemy={x:b.x,z:b.z,boss:true,name:title,type:'enemy',hp,maxHp:hp}
   s.hp=s.maxHp
   play('omen')
   story({title,lines:['「钟一响，天就要亮了。你知道，黑夜里还有多少人没能回家吗？」','「若要唤醒明日，就接住这最后一道光。」'],x:b.x,z:b.z,temple:'rise'})
 }
 function cleared(){
   const first=!won
   stage=4;won=true
   const {x,z}=b
   resetFight()
   b.set(x,0,z)
   fade=0;s.hp=s.maxHp
   gain(first?145:65)
   play('liberate')
   story({title:'烬光圣堂',lines:['晨光穿过阿斯缇的羽翼。传来的最后一声叹息，听起来像个少年。','「妹妹的鞋还在这儿。我答应过她，天亮前就带她回家。」'],x:b.x,z:b.z,temple:'fall'})
   toast(first?'获得日冕祝福 · 光刃与星潮伤害提升 10%':'圣堂重明 · 获得 65 经验')
   save()
 }
 function strike(player,magic){
   const p=player.position
   const r=magic?10:combo===0?5.3:4.8
   if(magic){
     fx.pulse(p,r,ice,.72);fx.burst(p,1,2.8,ice)
   }else fx.cut(p,player.rotation.y,combo,r)
   if(!enemy||dist(b,p)>r)return
   player.rotation.y=atan2(p.x-b.x,p.z-b.z)
   const interrupt=magic&&cast&&cast.kind===2
   const power=(1+.18*s.upgrades.power)*(1+.052*(s.level-1))*(won?1.1:1)
   enemy.hp=max(0,enemy.hp-Math.round((magic?79:[43,23,28][combo])*power*(interrupt?1.5:1)))
   recoil=.23
   fx.burst(b,1.9,1.83,magic?ice:gold)
   play('hit')
   if(enemy.hp===0){cleared();return}
   if(interrupt){
     cast=null;wait=2.7;warn(null)
     toast('星潮破阵 · 逐日者陷入虚弱')
   }
   if(!rage&&enemy.hp<enemy.maxHp*.52){
     rage=true;pattern=0;wait=.88;cast=null;warn(null)
     fx.pulse(b,10,red,.83)
     toast('日蚀 · 逐日者的吟唱加快了')
     play('omen')
   }
 }
 function hurt(p,damage){
   if(immune>0){
     if(s.skillCooldown>0)s.skillCooldown=max(0,s.skillCooldown-(s.resonant?3:1.5))
     play('align');toast(s.resonant?'回风 · 冷却缩短 3 秒':'完美闪避 · 星潮回复加快')
     return
   }
   s.hurt=.001;s.hp=max(0,s.hp-damage)
   fx.burst(p,.8,1.1,red);play('hurt')
   if(!s.hp){
     init()
     p.set(0,0,-8.6)
     toast('封印仍在发光 · 可再次挑战')
     save()
   }
 }
 function advanceEnemy(p,dt){
   b.y=0
   boss.root.rotation.y=atan2(p.x-b.x,p.z-b.z)
   if(!cast){
     wait-=dt
     if(dist(b,p)>3.4&&recoil<=0){
       b.x+=sin(boss.root.rotation.y)*dt*(rage?4:2.7)
       b.z+=cos(boss.root.rotation.y)*dt*(rage?4:2.7)
       b.x=min(9,max(-9,b.x));b.z=min(-5,max(-25,b.z))
     }
     if(wait<=0){
       const kind=[0,1,2,0,2,1][pattern++%6]
       const at=kind===1?b:p
       cast={kind,x:at.x,z:at.z,radius:[3.8,15,5.48][kind],time:0,duration:[1.34,1.98,1.75][kind]*(rage?.75:1)}
       flashed=false;play('omen')
     }
   }
   if(cast){
     const o=cast,u=min(1,(o.time+=dt)/o.duration),d=dist(o,p)
     warn(o,u)
     if(o.kind===1&&!flashed&&d<=.5+o.radius*u&&d>=o.radius*u-2.2){
       flashed=true
       if(p.y<.54)hurt(p,rage?24:16)
     }
     if(u>=1&&enemy){
       play('sunburst')
       fx.pulse(o,o.radius,red,.49)
       fx.burst(o,1,2.7,gold)
       if(o.kind!==1&&d<o.radius)hurt(p,(o.kind===2?28:18)+(rage?5:0))
       cast=null;wait=rage?.69:1.18;warn(null)
     }
   }
   if(enemy){enemy.x=b.x;enemy.z=b.z}
 }
 function guide(p){
   s.questTitle='烬光圣堂'
   s.enemy=enemy
   s.target=enemy||seals[stage]||(stage===3?altar:exit)
   s.interact=''
   if(stage<3){
     s.questTitle+='　'+stage+' / 3'
     s.objective=seals[stage].hint
   }else if(enemy){
     s.questTitle=rage?'日蚀':'逐日者'
     s.objective=cast?['避开赤色光阵','跃过扩散的光环','用星潮打断吟唱'][cast.kind]:'击破守卫的日冕'
   }else{
     s.objective=stage===3?'唤醒逐日者':'携日冕祝福离开圣堂'
     if(stage===3&&dist(p,altar)<3.5)s.interact='唤醒逐日者'
     if(stage===4&&dist(p,altar)<5.5)s.interact='再战逐日者'
   }
   if(!enemy&&dist(p,exit)<3.4)s.interact='离开圣堂'
 }
 function update(dt,t,player,actions){
   const p=player.position
   immune=max(0,immune-dt);chain=max(0,chain-dt)
   recoil=max(0,recoil-dt)
   if(!enemy)s.hp=min(s.maxHp,s.hp+dt*10)
   if(actions.interact&&!enemy){
     if(dist(p,exit)<3.4){leave();return}
     if(stage>=3&&dist(p,altar)<(stage===4?5.5:3.5)){
       stage=3;fade=0;start();guide(p);save();return
     }
   }
   s.skillCooldown=max(0,s.skillCooldown-dt)
   if(actions.dodge){immune=.48;play('dodge');fx.pulse(p,1.53,ice)}
   for(const [k,d] of [['attack',.425],['skill',.78],['hurt',.29]])if(s[k]&&(s[k]+=dt/d)>=1)s[k]=0
   const magic=actions.skill&&!s.skillCooldown,hit=actions.attack&&!s.skill&&!s.attack
   if(magic){
     s.attack=0;s.skill=.001;s.skillCooldown=s.skillDuration
     play('skill');strike(player,true)
   }else if(hit){
     s.attack=.001;combo=chain?(combo+1)%3:1;chain=.86
     s.combo=(combo+2)%3
     play('attack');strike(player,false)
   }
   if(stage<3&&dist(p,seals[stage])<2.8&&[hit,p.y>.9,magic][stage]){
     const o=seals[stage++]
     play('seal');fx.burst(o,1.6,3.3,gold);fx.pulse(o,4,ice)
     s.skillCooldown=0
     toast(['晨光印 · 长明于此','长风印 · 无声而至','星潮印 · 拂晓已近'][stage-1])
     save()
   }
   if(enemy)advanceEnemy(p,dt)
   guide(p)
 }
 function animate(dt,t,cut,cam,p){
   hall.update(t,stage,cut?null:p,b,fade)
   keepsake(t,stage===4,cut?.temple==='fall'?(cut.index?t-cut.focus:0):1)
   pads.forEach(fn=>fn(t,stage))
   gate.rotation.z=t*.24
   gate.visible=!enemy&&!cut&&cam.position.z<exit.z
   gate.material.opacity=.63+.21*sin(t*2.6)
   if(stage===4)fade=cut?.index?1:min(1,fade+dt*.33)
   boss.root.visible=fade<1
   const pose={cast:cast?cast.time/cast.duration:cut?.temple==='rise'?.42+.32*sin(t):0,rage,hurt:recoil/.23,dissolve:fade}
   if(boss.root.visible)boss.update(t,pose)
   fx.update(dt)
 }
 function camera(cut,t,cam,pos,look){
   const age=max(0,t-cut.focus),u=1-Math.exp(-age*.52),portrait=cam.aspect<1
   if(cut.temple==='fall'){
     if(cut.index){
       const r=(1.36-u*.35)*(portrait?1.54:1)
       pos.set(r*(.38-.6*u),3.04+r*.33,-30.14+r)
       look.set(.015,3.13,-30.14)
       cam.fov=portrait?55:32
     }else{
       const angle=-.68+.61*u,r=(9.6-3.2*u)*(portrait?1.48:1)
       pos.set(b.x+r*sin(angle),1.5+u*3.15,b.z+r*cos(angle))
       look.set(b.x,2.21+u*.86,b.z)
       cam.fov=portrait?61:46
     }
     cam.updateProjectionMatrix()
     return
   }
   const angle=(cut.index?-.45:.66)+u*(cut.index?.35:-.43)
   const r=(cut.index?5.1-u*.85:9.9-u*2.2)*(portrait?1.46:1)
   const y=cut.index?3.05:1.07+u*1.62
   pos.set(b.x+sin(angle)*r,y,b.z+cos(angle)*r)
   look.set(b.x,cut.index?3.3:2.78,b.z)
   cam.fov=(cut.index?43:47)+(portrait?12:0)
   cam.updateProjectionMatrix()
 }
 return {scene,init,update,animate,guide,camera,obstacles:hall.obstacles,
   get stage(){return stage},get flags(){return stage|(won?16:0)}}
}

export function drawHallMap(canvas,p,yaw,state,stage,full=false){
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),n=canvas.width,r=n/2,k=n/(full?76:48)
 const X=x=>r+(x-(full?0:p.x))*k,Z=z=>r+(z-(full?0:p.z))*k
 ctx.clearRect(0,0,n,n)
 ctx.save()
 if(!full){
   ctx.beginPath();ctx.arc(r,r,r-9,0,2*PI)
   ctx.strokeStyle='#ffe09a';ctx.lineWidth=5;ctx.stroke();ctx.clip()
 }
 ctx.fillStyle='#132839';ctx.fillRect(0,0,n,n)
 ctx.fillStyle='#514552';ctx.strokeStyle='#d2ae68';ctx.lineWidth=3
 ctx.fillRect(X(-16),Z(-30),32*k,60*k);ctx.strokeRect(X(-16),Z(-30),32*k,60*k)
 ctx.fillStyle='#883b45';ctx.fillRect(X(-3),Z(-30),6*k,60*k)
 function dot(o,size,color){
   ctx.beginPath();ctx.arc(X(o.x),Z(o.z),size,0,PI*2)
   ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#fff0b2';ctx.stroke()
 }
 for(let i=0;i<3;i++)dot(seals[i],1.72*k,i<stage?'#68eff9':'#69411d')
 dot(exit,k,'#90f4d3')
 if(stage<4)dot(state.enemy||{x:0,z:-16},k*2.12,'#b63642')
 if(state.target){
   const x=X(state.target.x)-r,z=Z(state.target.z)-r
   const ratio=full?1:min(1,(r-38)/(hypot(x,z)||1))
   ctx.save();ctx.translate(r+x*ratio,r+z*ratio);ctx.rotate(PI/4)
   ctx.fillStyle='#ffbc41';ctx.fillRect(-10,-10,20,20);ctx.strokeRect(-10,-10,20,20)
   ctx.restore()
 }
 if(full){
   ctx.font='bold 32px Microsoft YaHei, sans-serif';ctx.fillStyle='#ffe9af'
   for(const [label,z] of [['逐日者',-16],['星潮印',0],['长风印',8],['晨光印',17],['城门',28]])ctx.fillText(label,X(19),Z(z)+11)
 }
 ctx.translate(X(p.x),Z(p.z));ctx.rotate(-yaw)
 ctx.beginPath();ctx.moveTo(0,-22);ctx.lineTo(14,17);ctx.lineTo(0,10);ctx.lineTo(-14,17);ctx.closePath()
 ctx.fillStyle='#1ed6fb';ctx.strokeStyle='white';ctx.fill();ctx.stroke()
 ctx.restore()
}
