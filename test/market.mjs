import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {pack,unpack} from '../src/transfer.js'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const url=process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
await mkdir('test-results',{recursive:true})
let p
async function open(hash,touch=false){
 p=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1440,height:900},hasTouch:touch,isMobile:touch})
 p.setDefaultTimeout(18000)
 p.on('pageerror',err=>{errors.push(err.message);console.log(err.message)})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,260))})
 await p.goto(url+hash)
}
const key=k=>p.keyboard.press(k)
const shot=name=>p.screenshot({path:'test-results/'+name+'.png'})
const wait=(selector,txt)=>p.waitForFunction(([selector,txt])=>{
 const el=document.querySelector(selector)
 return el.getClientRects().length&&el.innerText.includes(txt)
},[selector,txt])
const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('skyrift.1')))
const ready=()=>p.locator('#melody[data-phase="repeat"]').waitFor()
const tap=selector=>p.locator(selector).tap()
async function repeat(){
 for(const count of [3,5]){
   let read=[]
   await p.waitForFunction(()=>document.querySelector('#melody').dataset.phase==='listen')
   for(let j=0;j<count;j++){
     await p.waitForFunction(()=>document.querySelector('#tunes button.lit'))
     const id=await p.locator('#tunes button.lit').getAttribute('data-note')
     read.push(Number(id))
     await p.waitForFunction(()=>!document.querySelector('#tunes button.lit'))
   }
   await ready()
   await shot('tune-touch-'+count)
   for(const n of read)await tap('[data-note="'+n+'"]')
   console.log('Played each visible note',read.length)
 }
}
try{
 await open('#market')
 await wait('#action','洛莎')
 await shot('market')
 await key('f')
 await wait('#dialogue','苹果花')
 await p.waitForTimeout(580)
 await shot('rosa')
 await key('Enter')
 await wait('#dialogue','东桥')
 await shot('rosa-close')
 await key('Escape')
 await wait('#objective','东桥')
 assert.equal((await saved()).chimes,1)
 await key('t')
 await wait('#action','风铃')
 await shot('wind-arch')
 await key('f')
 await ready()
 await shot('melody')
 await key('2')
 await wait('#melodyStatus','再听一次')
 await ready()
 await key('r')
 await wait('#melodyStatus','苹果花开')
 await key('Escape')
 await wait('#action','风铃')
 const before=await saved()
 assert.equal(unpack(pack(before)).chimes,1)
 await p.close()
 await open('#journey='+pack(before),true)
 await tap('#acceptSave')
 await wait('#action','风铃')
 await tap('#action')
 await repeat()
 await wait('#objective','洛莎')
 assert.equal((await saved()).chimes,2)
 await tap('#trace')
 await wait('#action','洛莎')
 await tap('#action')
 await wait('#dialogue','阿岚')
 await shot('rosa-touch')
 await tap('#skip')
 await wait('#quest','未响的钟')
 const over=await saved()
 assert.equal(over.chimes,3)
 assert.equal(unpack(pack(over)).chimes,3)
 assert.equal(over.a.level,2)
 assert.equal(over.a.xp,26)
 await p.reload()
 await tap('[data-panel=journal]')
 await wait('#appleStatus','回风')
 assert.equal((await saved()).chimes,3)
 assert.ok(await p.locator('#appleTrack').isHidden())
 assert.deepEqual(errors,[])
 console.log('Market route, dialogue, wrong note, replay, handoff, touch, melody, reward and reload passed')
}catch(e){
 console.error(errors,await p.locator('body').innerText(),await saved())
 await shot('market-error')
 throw e
}finally{await browser.close()}
