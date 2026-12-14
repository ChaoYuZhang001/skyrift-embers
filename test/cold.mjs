import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const files=process.argv.slice(2)
const sources=files.length?files.map(p=>pathToFileURL(resolve(p)).href):[process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href]
for(let run=0;run<Number(process.env.RUNS||2);run++)for(const url of sources){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--enable-webgl','--ignore-gpu-blocklist']})
 try{
   const page=await browser.newPage({viewport:{width:1440,height:900}})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(-450))})
   await page.addInitScript(()=>{
     const mark=performance.mark.bind(performance)
     const report=window.cold={frames:[],gpu:0,advance:0}
     performance.mark=function(name,...rest){
       const result=mark(name,...rest)
       if(name==='world-rendered'){
         const gl=document.querySelector('#world').getContext('webgl2')
         // Poll a completion fence without forcing the GPU to block the main thread.
         const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
         gl.flush()
         function sample(){
           const t=performance.now()
           report.frames.push(t)
           if(!report.gpu){
             const status=gl.clientWaitSync(sync,0,0)
             if(status===gl.ALREADY_SIGNALED||status===gl.CONDITION_SATISFIED){
               report.gpu=t
               gl.deleteSync(sync)
             }
           }
           if(!report.advance&&parseInt(document.getElementById('distance').textContent)<14)report.advance=t
           if(report.frames.length<66||!report.gpu||!report.advance)requestAnimationFrame(sample)
         }
         requestAnimationFrame(sample)
       }
       return result
     }
   })
   await page.goto(url)
   await page.waitForFunction(()=>performance.getEntriesByName('world-interactive').length>0)
   await page.keyboard.down('w')
   await page.waitForFunction(()=>cold.frames.length>=66&&cold.advance&&cold.gpu,null,{timeout:15000})
   await page.keyboard.up('w')
   const stats=await page.evaluate(()=>{
     const {frames,gpu,advance}=cold
     const ms=n=>Math.round(n)
     const submitted=performance.getEntriesByName('world-rendered')[0].startTime
     const gaps=frames.slice(1).map((t,i)=>t-frames[i])
     const nav=performance.getEntriesByType('navigation')[0]
     return {bytes:nav.encodedBodySize,response:ms(nav.responseEnd),submitted:ms(submitted),
       gpuObserved:ms(gpu),longestFrame:ms(Math.max(...gaps)),move:ms(advance),
       hz:ms(48000/(frames.at(-1)-frames.at(-49)))}
   })
   console.log(url.split('/').pop()||'Pages',stats)
   assert.ok(stats.gpuObserved>=stats.submitted&&stats.move>0)
   assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
