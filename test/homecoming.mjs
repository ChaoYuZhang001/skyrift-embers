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
     time=Math.min(target,time+80)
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
 await page.goto(base+'#homecoming')
 const story=page.locator('#story')
 const caption=page.locator('#dialogue span')
 await story.waitFor({timeout:12000})
 const state=()=>page.evaluate(()=>localStorage.getItem('skyrift.1'))
 const before=await state()
 assert.ok((await caption.innerText()).includes('弥拉展开'))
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
 const advanceLine=async()=>touch?page.locator('#dialogue').tap():page.keyboard.press('Enter')
 const change=(a,b)=>assert.ok(a.filter((n,i)=>Math.abs(n-b[i])>12).length>b.length*.1)
 const audio=page.locator('#storySound')
 const toggle=async value=>{
   if(touch)await audio.tap()
   else await audio.click({delay:180})
   await page.waitForFunction(on=>document.querySelector('#storySound').getAttribute('aria-pressed')===on,String(value),{timeout:3000})
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('skyrift.options')).sound),value)
 }
 await toggle(true)
 await toggle(false)
 await toggle(true)
 const folded=await shot('-fold',740)
 const script=await shot('-script',1440)
 change(folded,script)
 const down=await shot('-down',1580)
 const up=await shot('-look',1950)
 change(down,up)
 await advanceLine()
 assert.match(await caption.innerText(),/钟绳/)
 const rim=await shot('-bronze',280)
 const strike=await shot('-strike',730)
 change(rim,strike)
 const city=await shot('-skyline',2490)
 change(strike,city)
 await advanceLine()
 assert.match(await caption.innerText(),/明天/)
 const first=await shot('-return',560)
 const last=await shot('-smile',3530)
 change(first,last)
 assert.equal(before,await state())
 if(touch)await page.locator('#skip').tap()
 else await advance(2240)
 await page.locator('#ui').waitFor({timeout:5400})
 await advance(270)
 assert.equal(!!(JSON.parse(await state()).vault&8),!!vault)
 assert.equal(JSON.parse(await state()).a.chapter,2)
 if(air)assert.ok(await page.locator('#altimeter').isVisible())
 if(vault)assert.equal(await page.locator('#area').innerText(),'烬光圣堂')
 await page.keyboard.press('j')
 await page.locator('#endingTrack').click()
 await story.waitFor({timeout:4500})
 await advance(100)
 await advanceLine()
 await advance(840)
 await page.keyboard.press('Escape')
 await page.locator('#ui').waitFor({timeout:3800})
 await advance(300)
 await page.screenshot({path:'test-results/'+name+'-resume.png'})
 assert.equal(JSON.parse(await state()).a.chapter,2)
 assert.deepEqual(errors,[])
 console.log(name,'script, acting, bell, final reply, journal, skip and save isolation OK')
 await page.close()
}
try{
 await inspect(1440,900,'ending','auto')
 await inspect(390,844,'ending-phone','high',23)
 await inspect(844,390,'ending-wide','speed',0,8)
}finally{await browser.close()}
