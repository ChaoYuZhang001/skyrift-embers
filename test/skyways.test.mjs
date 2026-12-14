import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {createFlight,clearance,islands,ports,platform,gap,landingSpot} from '../src/skyways.js'
import {pack,unpack} from '../src/transfer.js'
import {valid} from '../src/save.js'
const snapshot={v:1,x:0,z:22,yaw:0,face:0,lit:3,a:{
 level:1,xp:0,hp:100,chapter:0,runs:0,shards:0,raceBest:0,wave:0,area:-1,
 upgrades:{power:0,vitality:0,haste:0}
}}
function flight(at=snapshot){
 const player=new Group(),p=player.position
 p.set(at.x,0,at.z)
 const f=createFlight(p,player,[],()=>{},()=>{},()=>{},at)
 return {p,f,tick:(input={})=>f.move(.05,{yaw:0,x:0,y:0,rise:0,dive:0,...input})}
}
test('automatic routes clear every plateau, land and return with a reward',()=>{
 const {f,p,tick}=flight()
 for(const target of [...islands,...ports.slice(1),ports[0]]){
   f.steer(target)
   for(let i=0;i<500&&f.flying;i++){
     const before=p.clone()
     tick()
     if(!f.descending&&f.flying&&gap(before,p)>.001)assert.ok(p.y>=clearance(p.x,p.z)-.05)
   }
   assert.ok(!f.flying&&gap(p,target)<3)
   assert.equal(p.y,target.y)
   if(target.y)f.align(target.id)
 }
 assert.equal(f.stars,7)
})
test('free flight, altitude limits, steering override, void and safe landing',()=>{
 const {f,p,tick}=flight()
 f.steer(islands[0])
 for(let i=0;i<300;i++)tick({x:1,manual:true,rise:1,dash:true})
 assert.equal(f.goal,null)
 assert.equal(p.x,192)
 assert.equal(p.y,98)
 f.land()
 assert.ok(!f.descending)
 p.set(0,92,22)
 f.land()
 for(let i=0;i<120&&f.flying;i++)tick({x:1,manual:true})
 assert.ok(!f.flying)
 assert.equal(p.y,0)
 assert.ok(gap(landingSpot(p,[{x:0,z:22,r:3}]),p)>3.6)
 assert.equal(platform(80,-115),null)
})
test('all stars and lights survive compact handoff, including on plateau edges and midair',()=>{
 for(let stars=0;stars<=7;stars++){
   for(const {x,z,r} of islands){
     const d={...snapshot,x:x+r-.8500001,z,stars}
     const saved=unpack(pack(d))
     assert.equal(saved.stars,stars)
     assert.equal(saved.lit,3)
     assert.equal(platform(saved.x,saved.z),platform(d.x,d.z))
   }
   const d={...snapshot,x:-192,z:-172,air:73.2,stars}
   const t=unpack(pack(d))
   assert.equal(t.stars,stars)
   assert.equal(t.air,74)
   assert.equal(t.a.area,-1)
 }
 for(const invalid of [{stars:8},{stars:-1},{air:-1},{air:100},{x:194,air:90},{z:-97},{air:58,a:{...snapshot.a,area:0}}]){
   assert.equal(valid({...snapshot,...invalid}),false)
 }
})
