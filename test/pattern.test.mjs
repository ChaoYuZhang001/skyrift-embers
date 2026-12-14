import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Group} from 'three'
import {inside,command} from '../src/pattern.js'
import {createAdventure} from '../src/adventure.js'

test('moving out of the locked cast, crossing its flank and clearing the wave vertically',()=>{
 const c={x:3,z:101}
 const hit=(move,x,z,y=0,a=0)=>inside(move,c,a,{x:x+3,z:z+101,y})
 assert.ok(hit('sweep',3,1))
 assert.ok(!hit('sweep',.3,-3))
 assert.ok(hit('sweep',-1,-4,0,Math.PI))
 assert.ok(!hit('sweep',0,7.4))
 assert.ok(hit('lance',1.64,15.95))
 assert.ok(!hit('lance',1.66,15.95))
 assert.ok(!hit('lance',1.63,16.05))
 assert.ok(hit('lance',12,-1,0,Math.PI/2))
 assert.ok(!hit('lance',-12,1,0,Math.PI/2))
 assert.ok(hit('nova',0,-10.2,.8))
 assert.ok(!hit('nova',0,-10.2,.84))
 assert.ok(!hit('nova',0,-10.6))
 assert.equal(command(0,12,false).move,'lance')
 assert.ok(command(2,2,true).duration<command(2,2,false).duration)
})
function battle(hz=60){
 const actor=new Group(),events=[]
 actor.position.set(0,0,106)
 const game=createAdventure(new Scene(),{duel:true,sound:x=>events.push(x)},{level:5,chapter:3,area:2,wave:2})
 let now=0
 const step=(input={})=>game.update(1/hz,now+=1/hz,actor,input)
 const s=game.state
 const until=(fn,max=6)=>{
   for(let i=0;i<hz*max;i++){if(fn())return;step()}
   assert.ok(fn(),'timed out at '+now)
 }
 return {actor,s,step,until,events}
}
for(const rate of [20,30,60,120])test('precise dodge, follow-up, stagger and expiry at '+rate+' Hz',()=>{
 const {s,step,until,events,actor}=battle(rate)
 const hp=s.hp
 until(()=>s.cast?.timeLeft>0&&s.cast.timeLeft<.21)
 const from=actor.position.clone()
 actor.position.x=6
 step({dodge:true,from})
 until(()=>s.parries===1)
 assert.equal(s.hp,hp)
 assert.ok(s.riposte>1)
 step({attack:true})
 assert.ok(s.counter)
 until(()=>s.damage>0)
 assert.ok(s.damage>120)
 step({skill:true})
 until(()=>s.breaks===1)
 assert.ok(s.cast.breakTime>2)
 until(()=>s.cast.breakTime===0)
 assert.equal(s.riposte,0)
 assert.ok(!s.counter)
 assert.deepEqual(events.filter(e=>['perfect','reversal','shatter'].includes(e)),['perfect','reversal','shatter'])
})
test('early evasion grants no free counter, and entry from outside the mark does not qualify',()=>{
 const {s,step,until,actor}=battle()
 until(()=>s.cast?.timeLeft>0&&s.cast.timeLeft<.38)
 step({dodge:true})
 until(()=>!s.cast.timeLeft)
 assert.equal(s.parries,0)
 until(()=>s.cast?.timeLeft>0&&s.cast.timeLeft<.16)
 step({dodge:true,from:{x:actor.position.x+5,z:106,y:0}})
 until(()=>!s.cast.timeLeft)
 assert.equal(s.parries,0)
})
test('trial win, loss and leaving the ring do not advance story or grant journey rewards',()=>{
 for(const outcome of ['defeat','victory','withdraw']){
   const {s,actor,step}=battle(30)
   if(outcome==='withdraw')actor.position.z=63
   for(let i=0;i<1800&&!s.verdict;i++)step(outcome==='victory'?{attack:true,skill:!s.skillCooldown}:{})
   assert.equal(s.verdict,outcome)
   assert.equal(s.chapter,3);assert.equal(s.xp,0)
   assert.equal(s.enemy,null)
   assert.equal(s.runs,0)
   assert.equal(s.cast,null)
 }
})
