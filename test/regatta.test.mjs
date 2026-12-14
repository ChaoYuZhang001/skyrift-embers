import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gates,pass,createLap,validRecord,ghostPose} from '../src/regatta-course.js'
function run(fps,control){
 const lap=createLap()
 for(let i=0;i<fps*60&&!lap.finished;i++){
   const target=gates[lap.results.length]
   const x=target.side-lap.side,y=target.y-lap.height
   lap.update(1/fps,control?x*.28:0,control?y*.28:0,control&&lap.charge===1)
 }
 assert.ok(lap.finished)
 return lap
}
test('swept gates, every miss costs 2.5 seconds, idle result stable across frame rates',()=>{
 const first=run(15,false)
 assert.ok(first.penalty>=10)
 assert.equal(first.penalty,first.results.filter(r=>r==='miss').length*2.5)
 assert.ok(validRecord(first.record))
 for(const fps of [24,30,60,120,144])assert.deepEqual(run(fps,false).record,first.record)
})
test('all gates can be cleared with analogue steering, a full lap can win gold',()=>{
 for(const fps of [24,60,120]){
   const lap=run(fps,true)
   console.log(lap.score,lap.results.join(' '))
   assert.equal(lap.chain,16)
   assert.equal(lap.penalty,0)
   assert.ok(lap.score<31000)
   assert.ok(validRecord(lap.record))
   for(let t=0;t<lap.seconds-.1;t+=.041)assert.ok(Object.values(ghostPose(lap.record,t)).every(Number.isFinite))
   assert.equal(ghostPose(lap.record,60),null)
 }
})
test('gate scoring, restart, boost recharge and invalid replay data',()=>{
 const g=gates[0]
 assert.equal(pass(g,g.side,g.y),'heart')
 assert.equal(pass(g,g.side+g.r,g.y),'edge')
 assert.equal(pass(g,g.side+g.r+.01,g.y),'miss')
 const lap=createLap()
 assert.equal(lap.record,null)
 lap.update(.3,0,0,true)
 assert.ok(lap.speed>30&&lap.charge<.1)
 const record=run(30,false).record
 for(const bad of [null,{}, {...record,splits:[]},{...record,score:-1},{...record,path:[NaN]},{...record,id:'x'}])assert.ok(!validRecord(bad))
 record.path[1]=Infinity
 assert.ok(!validRecord(record))
})
