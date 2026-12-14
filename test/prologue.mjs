import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const base=process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
await mkdir('test-results',{recursive:true})
const errors=[]
async function inspect(width,height,name,quality,air=0,vault=0){
 const touch=width<1000
 const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch})
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,350));console.error(errors.at(-1))}})
 await page.addInitScript(({quality,air,vault})=>{
   const request=window.requestAnimationFrame.bind(window)
   let time=0,target=0,epoch
   window.requestAnimationFrame=cb=>request(now=>{
     epoch??=now
     time=Math.min(target,time+50)
     return cb(epoch+time)
   })
   window.advance=ms=>new Promise(resolve=>{
     target+=ms
     const check=()=>time<target?request(check):request(()=>resolve())
     request(check)
   })
   localStorage.setItem('skyrift.options',JSON.stringify({quality}))
   localStorage.setItem('skyrift.1',JSON.stringify({v:1,x:0,z:22,air,vault,yaw:0,face:0,a:{level:3,hp:120,xp:10,chapter:2,shards:0,area:-1,wave:0,runs:0,raceBest:0,upgrades:{power:0,vitality:0,haste:0}}}))
 },{quality,air,vault})
 await page.goto(base+'#prologue')
 const story=page.locator('#story')
 const caption=page.locator('#dialogue span')
 await story.waitFor({timeout:12000})
 const state=()=>page.evaluate(()=>localStorage.getItem('skyrift.1'))
 const before=await state()
 assert.ok((await caption.innerText()).includes('昨夜'))
 const advance=ms=>page.evaluate(ms=>window.advance(ms),ms)
 const shot=async (suffix,wait)=>{
   await advance(wait)
   const pixels=PNG.sync.read(await page.screenshot({path:'test-results/'+name+suffix+'.png'}))
   const rgb=[]
   for(let y=height*.31|0;y<height*.66;y+=4)for(let x=width*.29|0;x<width*.71;x+=4){
     const offset=(y*width+x)*4
     rgb.push(pixels.data[offset],pixels.data[offset+1],pixels.data[offset+2])
   }
   assert.ok(Math.max(...rgb)-Math.min(...rgb)>48)
   const bounds=await caption.boundingBox()
   assert.ok(bounds&&bounds.x>=0&&bounds.y+bounds.height<=height+.1&&bounds.x+bounds.width<=width+.1)
   return rgb
 }
 const greet=await shot('-portrait',1130)
 const look=await shot('-close',2730)
 assert.ok(greet.filter((n,i)=>Math.abs(n-look[i])>12).length>look.length*.14)
 if(touch)await page.locator('#dialogue').tap()
 else await page.keyboard.press('Enter')
 assert.ok((await caption.innerText()).includes('西'))
 const launch=await shot('-launch',160)
 const cross=await shot('-bridge',940)
 assert.ok(launch.filter((n,i)=>Math.abs(n-cross[i])>12).length>cross.length*.22)
 await shot('-gate',1170)
 await shot('-turn',1260)
 await shot('-climb',820)
 await shot('-shrine',1250)
 assert.equal(await state(),before)
 if(!touch){
   await advance(3100)
   await story.waitFor({state:'hidden',timeout:4500})
 }else await page.locator('#skip').tap()
 await page.locator('#ui').waitFor({timeout:4500})
 await advance(300)
 const after=JSON.parse(await state()),prior=JSON.parse(before)
 assert.equal(prior.a.chapter,after.a.chapter)
 assert.equal(!!(after.vault&8),!!vault)
 assert.equal(!!after.air,!!air)
 await page.evaluate(()=>location.hash='prologue')
 await story.waitFor({timeout:4500})
 await advance(500)
 await page.keyboard.press('Escape')
 await page.locator('#ui').waitFor({timeout:4500})
 await advance(350)
 const area=await page.locator('#area').innerText()
 if(vault)assert.equal(area,'烬光圣堂')
 if(air)assert.ok(await page.locator('#altimeter').isVisible())
 await page.screenshot({path:'test-results/'+name+'-resume.png'})
 assert.deepEqual(errors,[])
 console.log(name,'motion, dialogue framing, skip, replay and restore passed')
 await page.close()
}
try{
 await inspect(1440,900,'prologue','auto')
 await inspect(390,844,'prologue-phone','high',23)
 await inspect(844,390,'prologue-wide','speed',0,8)
}finally{await browser.close()}
