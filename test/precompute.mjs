import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {PNG} from 'pngjs'
const base=process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
await mkdir('test-results',{recursive:true})
async function earlyInput(mode){
 const page=await browser.newPage({viewport:{width:1024,height:640}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 try{
   await page.addInitScript(mode=>{
     const mark=performance.mark.bind(performance)
     performance.mark=(name,...args)=>{
       if(name==='game-start'){
         const press=type=>window.dispatchEvent(new KeyboardEvent(type,{code:'KeyW'}))
         press('keydown')
         if(mode==='released')press('keyup')
         if(mode==='blur')window.dispatchEvent(new Event('blur'))
       }
       return mark(name,...args)
     }
   },mode)
   await page.goto(base)
   await page.waitForFunction(()=>performance.getEntriesByName('world-interactive').length>0)
   const distance=page.locator('#distance')
   if(mode==='held'){
     await page.waitForFunction(()=>parseInt(document.querySelector('#distance').innerText)<=11,null,{timeout:4000})
     await page.keyboard.up('w')
   }else{
     await page.waitForTimeout(850)
     assert.equal(parseInt(await distance.innerText()),14)
   }
   console.log('input',mode,await distance.innerText())
   assert.deepEqual(errors,[])
 }finally{await page.close()}
}
async function inspect(mode,url){
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[],external=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',req=>{if(/^https?:/.test(req.url())&&req.url()!==url)external.push(req.url())})
 await page.addInitScript(mode=>{
   const frame=requestAnimationFrame.bind(window)
   let epoch
   window.requestAnimationFrame=cb=>frame(now=>{
     epoch??=now
     return cb(window.release?now:epoch)
   })
   // Eliminate random variations and hold the same animation frame on each path.
   let seed=1414
   Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
   if(mode==='late'){
     const take=Object.getOwnPropertyDescriptor(window,'takeFirstScene')
     if(!take)Object.defineProperty(window,'takeFirstScene',{configurable:true,set(original){
       Object.defineProperty(window,'takeFirstScene',{configurable:true,value:async()=>{
         await new Promise(r=>setTimeout(r,275))
         return original()
       }})
     }})
     const Native=window.Worker
     window.Worker=class extends Native{
       constructor(...args){
         super(...args)
         this.addEventListener('message',e=>{
           if(e.data==='started')return
           e.stopImmediatePropagation()
           setTimeout(()=>this.onmessage?.(e),140)
         })
       }
     }
   }
   if(mode==='deny')window.Worker=class{constructor(){throw new DOMException('Unavailable')}}
   if(mode==='stalled')window.Worker=class{postMessage(){}terminate(){window.terminated=true}}
   if(mode==='unavailable'){
     const original=HTMLCanvasElement.prototype.getContext
     HTMLCanvasElement.prototype.getContext=function(kind,...rest){
       return kind==='webgl2'?null:original.call(this,kind,...rest)
     }
   }
 },mode)
 try{
   await page.goto(url)
   if(mode==='unavailable'){
     await page.waitForFunction(()=>document.querySelector('#intro span').innerText.includes('WebGL 2'))
     assert.ok(!await page.locator('#ui').isVisible())
     assert.ok(errors.every(e=>e.includes('WebGL 2 unavailable')))
     return
   }
   await page.waitForFunction(()=>performance.getEntriesByName('world-interactive').length>0)
   const marks=await page.evaluate(()=>Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,Math.round(e.startTime)])))
   const shot=PNG.sync.read(await page.screenshot({path:'test-results/boot-'+mode+'.png'}))
   if(mode==='worker'||mode==='late')assert.ok('ground-worker' in marks&&'visitor-worker' in marks,JSON.stringify(marks))
   if(mode==='deny'||mode==='stalled')assert.ok('ground-local' in marks)
   if(mode==='stalled')assert.ok(await page.evaluate(()=>window.terminated))
   await page.evaluate(()=>window.release=true)
   await page.keyboard.down('w')
   await page.waitForFunction(()=>parseInt(document.querySelector('#distance').innerText)<=11,null,{timeout:7000})
   await page.keyboard.up('w')
   assert.deepEqual(errors,[])
   assert.deepEqual(external,[])
   console.log(mode,JSON.stringify(marks))
   return shot.data
 }finally{await page.close()}
}
try{
 const first=await inspect('worker',base)
 const cases=[['late',base],['deny',base],['stalled',base]]
 if(process.argv[2])cases.push(['previous',pathToFileURL(resolve(process.argv[2])).href])
 for(const [mode,url] of cases){
   const frame=await inspect(mode,url)
   let n=0,total=0
   for(let i=0;i<frame.length;i+=4){
     const delta=Math.max(...[0,1,2].map(j=>Math.abs(frame[i+j]-first[i+j])))
     if(delta>6)n++
     total+=delta
   }
   console.log(mode,'fraction over six levels',n*4/frame.length,'mean absolute peak RGB difference',total*4/frame.length)
   assert.ok(n*4/frame.length<.01)
 }
 await inspect('unavailable',base)
 for(const mode of ['held','released','blur'])await earlyInput(mode)
 console.log('Precomputed, fallback, movement and WebGL availability paths passed')
}finally{await browser.close()}
