import {test} from 'node:test'
import assert from 'node:assert/strict'
import {delivery,phrase} from '../src/delivery.js'
import {createNarration} from '../src/narration.js'

const dialogue=(...lines)=>({title:'弥拉',lines,index:0,focus:10})
const sample=(cut,index,fraction=.5)=>{
 const beat=phrase(cut.lines[cut.index]).beats[index]
 return delivery(cut,cut.focus+beat.start+fraction*beat.length)
}

test('punctuation preserves character offsets and holds the mouth closed for each rest',()=>{
 const text='「风，钟…响！」'
 const cut=dialogue(text)
 const {beats,duration}=phrase(text)
 assert.deepEqual(beats.map(b=>b.pause),[true,false,true,false,true,false,true,true])
 assert.ok(beats[0].length<beats[2].length&&beats[2].length<beats[4].length&&beats[4].length<beats[6].length)
 for(const [i,beat] of beats.entries()){
   if(i)assert.ok(Math.abs(beat.start-beats[i-1].start-beats[i-1].length)<1e-9)
   const pose=sample(cut,i)
   assert.equal(pose.pause,beat.pause)
   if(beat.pause)assert.deepEqual([pose.voice,pose.round,pose.emphasis],[0,0,0])
   else assert.ok(pose.voice>0)
 }
 const last=beats.at(-1)
 assert.ok(Math.abs(last.start+last.length-duration)<1e-9)
})

test('timed dialogue articulates rounded and initially closed sounds while gaze and gesture move',()=>{
 const cut=dialogue('风明，响。')
 assert.equal(delivery(cut,cut.focus).voice,0)
 const rounded=sample(cut,0),closed=sample(cut,1),rest=sample(cut,2)
 assert.ok(rounded.round>0&&rounded.emphasis>0)
 assert.equal(closed.round,0)
 assert.ok(sample(cut,1,.1).voice<sample(cut,0,.1).voice)
 assert.ok(closed.voice>sample(cut,1,.1).voice)
 assert.ok(rest.gaze>rounded.gaze)
 assert.notEqual(rest.beat,rounded.beat)
 const end=delivery(cut,cut.focus+phrase(cut.lines[0]).duration+.2)
 assert.equal(end.voice,0)
 assert.equal(end.pause,true)
})

// Dispatch speech events by hand so the tests require no audio device or real-time waits.
function narrator(t){
 const calls=[]
 const voices=[
   {name:'Xiaoxiao',lang:'zh-CN',localService:false},
   {name:'English',lang:'en-US',localService:true},
   {name:'Huihui',lang:'zh-CN',localService:true}
 ]
 class Utterance {constructor(text){this.text=text}}
 const speech={getVoices:()=>voices,speak:u=>calls.push(u),cancel:t.mock.fn()}
 const window={speechSynthesis:speech,SpeechSynthesisUtterance:Utterance}
 for(const [key,value] of Object.entries({window,SpeechSynthesisUtterance:Utterance})){
   const old=Object.getOwnPropertyDescriptor(globalThis,key)
   Object.defineProperty(globalThis,key,{value,configurable:true})
   t.after(()=>{
     if(old)Object.defineProperty(globalThis,key,old)
     else delete globalThis[key]
   })
 }
 return {narration:createNarration(),speech,voices,calls}
}

test('disabled speech or missing local Chinese voices keeps silent animation and never queues audio',t=>{
 const {narration,voices,calls}=narrator(t)
 const cut=dialogue('钟声')
 assert.equal(narration.available,true)
 narration.say(cut,false)
 assert.ok(sample(cut,0).voice>0)
 voices.pop()
 assert.equal(narration.available,false)
 narration.say(cut,true)
 assert.ok(sample(cut,0).voice>0)
 assert.equal(calls.length,0)
 assert.equal(narration.active,false)
})

test('local speech waits for start, then realigns on word offsets across punctuation until end',t=>{
 const {narration,voices,calls}=narrator(t)
 const cut=dialogue('明，风。')
 let now=cut.focus+2
 narration.say(cut,true,()=>now)
 const [u]=calls
 assert.equal(u.voice,voices[2])
 assert.equal(sample(cut,0).voice,0)
 u.onstart()
 assert.deepEqual(cut.boundary,{index:0,time:now})
 assert.ok(delivery(cut,now+.1).voice>0)
 now+=1
 u.onboundary({name:'sentence',charIndex:1})
 u.onboundary({name:'word',charIndex:1.5})
 assert.equal(cut.boundary.index,0)
 u.onboundary({name:'word',charIndex:2})
 assert.deepEqual(cut.boundary,{index:2,time:now})
 assert.ok(delivery(cut,now+.1).round>0)
 assert.ok(delivery(cut,now+3).voice>0)
 u.onend({type:'end'})
 assert.equal(narration.active,false)
 assert.equal(delivery(cut,now+3).voice,0)
})

test('replacement and stop ignore late speech callbacks even when reusing the same dialogue',t=>{
 const {narration,speech,calls}=narrator(t)
 const cut=dialogue('第一句','风回来了')
 narration.say(cut,true)
 const [old]=calls
 old.onstart()
 cut.index=1
 cut.focus+=3
 narration.say(cut,true)
 const current=calls[1]
 assert.equal(current.text,cut.lines[1])
 assert.equal(speech.cancel.mock.callCount(),1)
 old.onstart()
 old.onboundary({name:'word',charIndex:2})
 old.onend({type:'end'})
 assert.equal(cut.boundary,null)
 assert.equal(cut.waiting,true)
 assert.equal(narration.active,true)
 current.onstart()
 assert.ok(delivery(cut,cut.focus+.1).round>0)
 narration.stop()
 narration.stop()
 current.onboundary({name:'word',charIndex:3})
 current.onerror({type:'error'})
 assert.equal(speech.cancel.mock.callCount(),2)
 assert.equal(narration.active,false)
 assert.equal(cut.boundary.index,0)
 assert.equal(delivery(cut,cut.focus+.1).voice,0)
})

test('a failed speech request falls back to timed articulation without blocking progress',t=>{
 const {narration,speech,calls}=narrator(t)
 const cut=dialogue('明天')
 narration.say(cut,true)
 calls[0].onerror({type:'error'})
 assert.equal(narration.active,false)
 assert.ok(sample(cut,0).voice>0)
 speech.speak=()=>{throw new Error('speech service unavailable')}
 narration.say(cut,true)
 assert.equal(narration.active,false)
 assert.ok(sample(cut,0).voice>0)
})
