import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {recordKey,validRecord} from '../src/regatta-course.js'
import {mkdir} from 'node:fs/promises'

await mkdir('test-results',{recursive:true})
const url=process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(-600))})
 await p.addInitScript(()=>{
   let boost=false
   // Follow only the public steering cue and the charge indicator.
   Object.defineProperty(navigator,'getGamepads',{value:()=>{
     const $=id=>document.getElementById(id)
     const moving=$('regatta').dataset.phase==='flying'
     const direction=parseFloat($('raceNeedle').style.transform.slice(7))||0
     const gain=$('raceCompass').classList.contains('lined')?0:1
     const press=window.launch||(moving&&!boost&&$('raceBoost').classList.contains('full'))
     boost=!!press
     window.launch=false
     return [{connected:true,mapping:'standard',index:0,buttons:[{pressed:boost}],axes:[gain*Math.sin(direction),-gain*Math.cos(direction)]}]
   }})
 })
 await p.goto(url+'#regatta')
 await p.locator('#regatta[data-phase=ready]').waitFor()
 await p.waitForTimeout(600)
 await p.evaluate(()=>window.launch=true)
 await p.locator('#regatta[data-phase=flying]').waitFor({timeout:4000})
 for(const gate of [3,7,11,14]){
   await p.waitForFunction(i=>document.querySelectorAll('#lapGates i[class]').length>=i,gate,{timeout:13000})
   await p.waitForTimeout(530)
   await p.screenshot({path:'test-results/regatta-gate-'+gate+'.png'})
 }
 await p.locator('#regatta[data-phase=end]').waitFor({timeout:12000})
 await p.waitForTimeout(2950)
 await p.screenshot({path:'test-results/regatta-medal.png'})
 const result=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),recordKey)
 console.log('Gamepad',result?.score,result?.results)
 assert.ok(validRecord(result))
 assert.equal(result.results.filter(v=>v==='miss').length,0)
 assert.equal(await p.evaluate(()=>localStorage.getItem('skyrift.1')),null)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
