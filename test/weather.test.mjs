import {test} from 'node:test'
import assert from 'node:assert/strict'
import {forecast} from '../src/weather.js'

test('weather presets are independent of day phase',()=>{
 for(const time of [0,90,160,275,605]){
   assert.deepEqual(forecast('rain',time),{rain:1,wet:1})
   assert.deepEqual(forecast('clear',time),{rain:0,wet:0})
   assert.deepEqual(forecast('after',time),{rain:0,wet:.89})
 }
})

test('natural showers ease in, pool after onset and dry after the last drops',()=>{
 const at=t=>forecast('auto',t)
 assert.deepEqual(at(0),{rain:0,wet:0})
 assert.ok(at(101).rain>0&&at(101).wet===0)
 assert.deepEqual(at(134),{rain:1,wet:1})
 assert.ok(at(200).rain===0&&at(200).wet>.8)
 assert.deepEqual(at(275),at(0))
 for(let t=1;t<=330;t++){
   for(const key of ['rain','wet']){
     assert.ok(at(t)[key]>=0&&at(t)[key]<=1)
     assert.ok(Math.abs(at(t)[key]-at(t-1)[key])<.07)
   }
   assert.deepEqual(at(t),at(t+330))
 }
})
