import {test} from 'node:test'
import assert from 'node:assert/strict'
import {valid} from '../src/save.js'
import {pack,unpack} from '../src/transfer.js'
import {Scene} from 'three'
import {createCity} from '../src/city.js'
import {createMarket} from '../src/market.js'
import {createCitizens} from '../src/citizens.js'
import {arch,vendor,posts} from '../src/chimes.js'
import {planner} from '../src/route.js'

test('transfer keeps six fragments independent of side quest, blessing and story',()=>{
 const a={level:6,xp:44,hp:145,chapter:4,runs:1,raceBest:35112,area:-1,wave:0,upgrades:{power:2,haste:1,vitality:2}}
 const d={v:1,x:0,z:-8,air:0,stars:7,lit:3,vault:28,yaw:0,face:0,a:{...a,shards:63}}
 for(let shards=0;shards<64;shards++)for(let chimes=0;chimes<4;chimes++){
   const restored=unpack(pack({...d,a:{...a,shards},chimes}))
   assert.equal(restored.a.shards,shards)
   assert.equal(restored.chimes??0,chimes)
   assert.equal(restored.vault,28)
 }
 for(const chimes of [-1,1.1,4,'3',null])assert.equal(valid({...d,chimes}),false)
})

test('market stalls, bridge chimes, palace and main characters remain accessible',()=>{
 const scene=new Scene()
 const market=createMarket(scene),citizens=createCitizens(scene)
 assert.equal(citizens.vendor.x,vendor.x)
 assert.equal(citizens.vendor.z,vendor.z)
 const walls=[...market.obstacles,...createCity(scene).obstacles,...posts,{x:3,z:8,r:.75},{x:-13,z:12,r:.75}]
 const plan=planner(walls)
 let p={x:0,z:22}
 for(const dest of [vendor,arch,vendor,{x:3,z:8},{x:0,z:-45},{x:-13,z:12},{x:0,z:22}]){
   const path=plan(p,dest)
   assert.ok(path.length)
   for(const next of path){
     const n=Math.ceil(Math.hypot(next.x-p.x,next.z-p.z)*4)
     for(let i=0;i<n;i++){
       const x=p.x+(next.x-p.x)*i/n,z=p.z+(next.z-p.z)*i/n
       assert.ok(walls.every(o=>Math.hypot(o.x-x,o.z-z)>=o.r))
     }
     p=next
   }
   assert.ok(Math.hypot(p.x-dest.x,p.z-dest.z)<3.92)
 }
})
