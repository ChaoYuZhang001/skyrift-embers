import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const url=process.env.TEST_URL||pathToFileURL(resolve(process.argv[2]||'docs/index.html')).href
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
 await page.addInitScript(()=>{
   const gl=WebGL2RenderingContext.prototype
   const now=()=>performance.now()
   const report=window.glReport={events:[],totals:{},frames:[],draws:[],programs:[]}
   let draw=0,measure=true
   const raf=window.requestAnimationFrame.bind(window)
   const log=()=>{
     const t=now()
     report.frames.push(Math.round(t))
     report.draws.push(draw)
     if(report.frames.length===14)measure=false
     else raf(log)
   }
   const shaders=new WeakMap(),programs=new WeakMap()
   for(const key of Object.getOwnPropertyNames(gl)){
     const fn=Object.getOwnPropertyDescriptor(gl,key).value
     if(typeof fn!=='function'||key==='constructor')continue
     gl[key]=function(...args){
       if(!measure)return fn.apply(this,args)
       const t=now()
       const result=fn.apply(this,args)
       const ms=now()-t
       const record=report.totals[key]??={calls:0,ms:0}
       record.calls++;record.ms+=ms
       if(key==='shaderSource')shaders.set(args[0],args[1].match(/#define SHADER_TYPE (\S+)/)?.[1]||'custom')
       if(key==='createProgram'){
         programs.set(result,report.programs.length)
         report.programs.push({at:Math.round(t)})
       }
       if(key==='attachShader')report.programs[programs.get(args[0])].type=shaders.get(args[1])
       if(key==='linkProgram')report.programs[programs.get(args[0])].link=Math.round(t)
       if(key==='useProgram'&&args[0])report.programs[programs.get(args[0])].used??=Math.round(t)
       if(key.startsWith('drawElements')||key.startsWith('drawArrays'))draw++
       if(ms>=3)report.events.push([key,Math.round(t),Math.round(ms),programs.get(args[0])??'-',draw])
       return result
     }
   }
   const mark=performance.mark.bind(performance)
   performance.mark=(name,...options)=>{
     const result=mark(name,...options)
     if(name==='first-submit')raf(log)
     return result
   }
   if(location.search.includes('speed'))localStorage.setItem('skyrift.options',JSON.stringify({quality:'speed'}))
 })
 await page.goto(url)
 await page.waitForFunction(()=>glReport.frames.length>=14)
 const result=await page.evaluate(()=>{
   const {events,totals,frames,draws,programs}=glReport
   const marks=Object.fromEntries(performance.getEntriesByType('mark').map(m=>[m.name,Math.round(m.startTime)]))
   const slowest=Object.entries(totals).sort((a,b)=>b[1].ms-a[1].ms).slice(0,14).map(([k,{calls,ms}])=>[k,calls,Math.round(ms)])
   return {marks,slowest,events,frames,draws,programs}
 })
 console.log(JSON.stringify(process.env.DETAIL?result:{...result,programs:result.programs.length}))
 assert.deepEqual(errors,[])
}finally{await browser.close()}
