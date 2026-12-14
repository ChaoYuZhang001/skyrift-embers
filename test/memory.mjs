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
 await page.goto(base+'#memory')
 const story=page.locator('#story')
 const caption=page.locator('#dialogue span')
 await story.waitFor({timeout:12000})
 const state=()=>page.evaluate(()=>localStorage.getItem('skyrift.1'))
 const before=await state()
 assert.ok((await caption.innerText()).includes('窗台'))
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
 const grip=await shot('-hand',1430)
 const rest=await shot('',1860)
 assert.ok(grip.filter((n,i)=>Math.abs(n-rest[i])>12).length>rest.length*.14)
 if(touch)await page.locator('#dialogue').tap()
 else await page.keyboard.press('Enter')
 assert.ok((await caption.innerText()).includes('南方'))
 await shot('-roll',1100)
 await shot('-fall',822)
 await shot('-temple',1060)
 assert.equal(await state(),before)
 await shot('-echo',679)
 if(!touch){
   await advance(2000)
   await story.waitFor({state:'hidden',timeout:4500})
 }
 else await page.locator('#skip').tap()
 await page.locator('#ui').waitFor({timeout:4500})
 const after=JSON.parse(await state()),prior=JSON.parse(before)
 assert.equal(prior.a.chapter,after.a.chapter)
 assert.equal(!!(after.vault&8),!!vault)
 assert.equal(!!after.air,!!air)
 await page.keyboard.press('j')
 const trigger=page.locator('#memoryTrack')
 await trigger.scrollIntoViewIfNeeded()
 await page.screenshot({path:'test-results/'+name+'-journal.png'})
 if(touch)await trigger.tap({timeout:4000})
 else await trigger.click({timeout:4000})
 await story.waitFor({timeout:4500})
 await advance(400)
 await page.keyboard.press('Escape')
 await page.locator('#ui').waitFor({timeout:4500})
 await advance(350)
 const area=await page.locator('#area').innerText()
 if(vault)assert.equal(area,'烬光圣堂')
 if(air)assert.ok(await page.locator('#altimeter').isVisible())
 await page.screenshot({path:'test-results/'+name+'-resume.png'})
 assert.deepEqual(errors,[])
 console.log(name,'animation, framing, second line, replay, skip and restore checked')
 await page.close()
}
try{
 await inspect(1440,900,'memory','auto')
 await inspect(390,844,'memory-phone','high',23)
 await inspect(844,390,'memory-wide','speed',0,8)
}finally{await browser.close()}
