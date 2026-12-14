import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const source=process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href
for(let sample=0;sample<Number(process.env.RUNS||2);sample++){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
 try{
   const page=await browser.newPage({viewport:{width:1440,height:900}})
   page.on('pageerror',e=>console.error(e.message))
   await page.goto(source)
   await page.waitForFunction(()=>performance.getEntriesByName('world-interactive').length>0)
   await page.keyboard.down('w')
   await page.waitForFunction(()=>parseInt(document.querySelector('#distance').textContent)<14)
   await page.keyboard.up('w')
   console.log(await page.evaluate(async()=>{
     const moved=Math.round(performance.now())
     const gl=document.querySelector('#world').getContext('webgl2')
     const ext=gl.getExtension('WEBGL_debug_renderer_info')
     const times=[]
     let prev=await new Promise(requestAnimationFrame)
     for(let i=0;i<48;i++){
       const t=await new Promise(requestAnimationFrame)
       times.push(t-prev);prev=t
     }
     const nav=performance.getEntriesByType('navigation')[0]
     return {response:Math.round(nav.responseEnd),bytes:nav.encodedBodySize,
       ...Object.fromEntries(performance.getEntriesByType('mark').map(m=>[m.name,Math.round(m.startTime)])),
       moved,fps:Math.round(48000/times.reduce((a,b)=>a+b)),p95:Math.round(times.sort((a,b)=>a-b)[45]),
       renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown'}
   }))
 }finally{await browser.close()}
}
