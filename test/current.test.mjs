import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Group} from 'three'
import {createCurrent} from '../src/current.js'
import {pack,unpack} from '../src/transfer.js'
import {createFlight,clearance} from '../src/skyways.js'
import {valid} from '../src/save.js'

test('sprint timing, resets and traversable heights at different frame rates',()=>{
 const scene=new Scene(),hero=new Group()
 const ride=createCurrent(scene,()=>{})
 for(const dt of [.1,.069]){
   for(const policy of ['miss','early','hit']){
     hero.position.set(0,0,22)
     ride.enter(hero.position)
     let score
     for(let i=0;i<520&&score===undefined;i++){
       score=ride.update(dt,hero,policy==='early'||(policy==='hit'&&ride.canDash))
       const {x,y,z}=hero.position
       if(i*dt>2.6)assert.ok(y>=clearance(x,z)-.01,[x,y,z,clearance(x,z)].join(' '))
     }
     assert.equal(score,policy==='hit'?7:0)
     ride.exit()
     assert.equal(ride.active,false)
   }
 }
})

test('wind record is separate from levels and gives one persistent dash perk',()=>{
 const a={level:16,xp:44,hp:145,chapter:4,runs:1,raceBest:35112,area:-1,wave:0,shards:63,upgrades:{power:2,haste:1,vitality:2}}
 const d={v:1,x:0,z:-8,air:60,stars:7,lit:3,vault:20,yaw:0,face:0,chimes:3,a}
 for(let wind=0;wind<=7;wind++){
   const restored=unpack(pack({...d,wind}))
   assert.equal(restored.wind??0,wind)
   assert.equal(restored.a.level,16)
   assert.equal(restored.chimes,3)
   const hero=new Group()
   const fly=createFlight(hero.position,hero,[],()=>{},()=>{},()=>{},restored)
   fly.move(.016,{dash:true,x:0,y:0,yaw:0,rise:0,dive:0})
   assert.equal(fly.cooldown,wind>=3?1.15:1.65)
 }
 for(const wind of [-1,8,'3',1.5,null])assert.equal(valid({...d,wind}),false)
})
