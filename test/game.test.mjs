import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Group} from 'three'
import {createAdventure,homecoming} from '../src/adventure.js'
import {createCity} from '../src/city.js'
import {planner} from '../src/route.js'
import {decode,encode} from '../src/save.js'
import {onLand} from '../src/world.js'
import {pack,unpack} from '../src/transfer.js'

function runGame(){
 const p=new Group(),log=[]
 p.position.set(0,0,22)
 let t=0
 const a=createAdventure(new Scene(),{story:v=>log.push(v),respawn:()=>p.position.set(0,0,22)})
 const s=a.state
 function tick(input={}){t+=.05;a.update(.05,t,p,input)}
 function visit(target=s.target){
   p.position.set(target.x,0,target.z+1.8)
   tick({interact:true})
 }
 function challenge(){
   visit()
   assert.ok(s.enemy)
   for(let i=0;i<1100&&s.enemy;i++){
     const d=Math.hypot(s.enemy.x-p.position.x,s.enemy.z-p.position.z)
     if(d>2.4){
       p.position.x+=.31*(s.enemy.x-p.position.x)/d
       p.position.z+=.31*(s.enemy.z-p.position.z)/d
     }
     tick({attack:true,skill:!s.skillCooldown})
   }
   assert.equal(s.enemy,null)
 }
 return {a,p,s,log,tick,visit,challenge}
}
test('full story, repeat dungeon, upgrade and reload',()=>{
 const {s,p,a,log,visit,challenge}=runGame()
 visit()
 for(let i=1;i<=3;i++){assert.equal(s.chapter,i);challenge()}
 assert.equal(s.chapter,4)
 visit();assert.equal(s.chapter,5)
 challenge()
 assert.equal(s.runs,2)
 assert.ok(log.some(m=>m.title==='失声者 · 暮钟'))
 assert.ok(a.upgrade('power'))
 assert.equal(a.upgrade('invalid'),false)
 const d={v:1,x:p.position.x,z:p.position.z,face:0,yaw:0,a:a.serialize()}
 const code=encode(d)
 assert.deepEqual(decode(code),d)
 assert.equal(decode(encode({...d,x:999})),null)
 assert.equal(decode('SKY1.bad'),null)
 assert.deepEqual(createAdventure(new Scene(),{},decode(code).a).serialize(),d.a)
})
test('delivering the letter advances the chapter once and subsequent visits do not repeat its reward',()=>{
 const player=new Group(),story=[]
 player.position.set(3,0,10)
 const game=createAdventure(new Scene(),{story:cut=>story.push(cut)},{chapter:4,level:4,runs:1,area:-1})
 game.update(.016,1,player,{interact:true})
 assert.equal(story[0],homecoming)
 assert.equal(homecoming.lines.length,homecoming.durations.length)
 assert.ok(homecoming.durations.every(t=>t>0))
 const saved=game.serialize()
 assert.equal(saved.chapter,5)
 assert.equal(saved.xp,100)
 game.update(.016,2,player,{interact:true})
 assert.ok(!story[1].ending)
 assert.deepEqual(game.serialize(),saved)
})
test('old format, border position, lamp progress and malformed links',()=>{
 const {a}=runGame()
 const d={v:1,x:147.3499999999,z:0,yaw:-1.8,face:.6,a:a.serialize()}
 assert.deepEqual(decode(encode(d)),d)
 const link=pack(d)
 assert.ok(onLand(unpack(link).x,0))
 assert.equal(unpack(link).lit,0)
 assert.equal(unpack(pack({...d,lit:3})).lit,3)
 assert.equal(unpack(link.slice(0,24)+'!'+link.slice(25)),null)
 assert.equal(unpack('A'.repeat(50)),null)
})
test('race and all memory fragments',()=>{
 const {s,visit,tick,p}=runGame()
 visit({x:-13,z:12})
 for(let i=0;i<6;i++){p.position.set(s.target.x,0,s.target.z);tick()}
 assert.ok(s.raceBest)
 for(const m of s.markers.filter(m=>m.type==='relic'))visit(m)
 assert.equal(s.fragments,6)
})
test('routes stay on islands and cross the three bridges',()=>{
 const city=createCity(new Scene())
 const plan=planner(city.obstacles)
 let p={x:0,z:22}
 for(const q of [{x:3,z:8},{x:-109,z:0},{x:109,z:0},{x:0,z:100},{x:3,z:8}]){
   const route=plan(p,q)
   assert.ok(route.length>=2)
   for(const point of route){
     const steps=Math.ceil(Math.hypot(point.x-p.x,point.z-p.z)*3)
     for(let k=0;k<steps;k++){
       const x=p.x+(point.x-p.x)*k/steps,z=p.z+(point.z-p.z)*k/steps
       assert.ok(onLand(x,z))
       assert.ok(city.obstacles.every(o=>Math.hypot(x-o.x,z-o.z)>=o.r))
     }
     p=point
   }
   assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<3)
 }
})
