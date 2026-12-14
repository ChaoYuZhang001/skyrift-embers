import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'
const url=process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href
await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
let page
const snap=async name=>{
 const shot=PNG.sync.read(await page.screenshot({path:'test-results/'+name+'.png'}))
 const pixels=[]
 for(let y=Math.floor(shot.height*.26);y<shot.height*.7;y+=5)
   for(let x=Math.floor(shot.width*.32);x<shot.width*.68;x+=5){
     const i=(y*shot.width+x)*4
     pixels.push(shot.data[i],shot.data[i+1],shot.data[i+2])
   }
 assert.ok(Math.max(...pixels)-Math.min(...pixels)>60,name)
 return pixels
}
const advance=ms=>page.evaluate(ms=>window.advance(ms),ms)
const cue=()=>page.locator('#callout').textContent()
const nextCue=async(pattern,timeout=6000)=>{
 for(let t=0;t<timeout;t+=80){
   const text=await cue()
   if(pattern.test(text))return text
   await advance(80)
 }
 throw Error('No '+pattern+' in '+await page.locator('body').innerText())
}
async function fight(width,height,name,ranged=false){
 const touch=width<1000
 page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch})
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,600));errors.push(m.text())}})
 await page.addInitScript(()=>{
   const raf=window.requestAnimationFrame.bind(window)
   let time=0,target=0,epoch
   window.requestAnimationFrame=cb=>raf(now=>{
     epoch??=now
     time=Math.min(target,time+40)
     return cb(epoch+time)
   })
   window.advance=ms=>new Promise(resolve=>{
     target+=ms
     const check=()=>time<target?raf(check):raf(()=>resolve())
     raf(check)
   })
   const pad=window.pad={connected:true,mapping:'standard',index:0,axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false}))}
   Object.defineProperty(navigator,'getGamepads',{value:()=>window.usePad?[pad]:[]})
   const d={v:1,x:0,z:22,yaw:0,face:0,a:{level:3,hp:120,xp:10,chapter:2,shards:0,area:-1,wave:0,runs:0,raceBest:0,upgrades:{power:0,vitality:0,haste:0}}}
   if(!localStorage.getItem('skyrift.1'))localStorage.setItem('skyrift.1',JSON.stringify(d))
 })
 await page.goto(url+'#dusk')
 await page.locator('#enemy').waitFor({timeout:10000})
 const story=()=>page.evaluate(()=>localStorage.getItem('skyrift.1'))
 const saved=await story()
 const health=()=>page.locator('#health').innerText()
 const hp=await health()
 const action=async(id,key)=>{
   if(touch)await page.locator('[data-action='+id+']').tap({timeout:2800})
   else await page.keyboard.press(key)
 }
 const first=await snap(name)
 const overlaps=await page.evaluate(()=>{
   const a=document.querySelector('#top').getBoundingClientRect()
   const b=document.querySelector('#enemy').getBoundingClientRect()
   const c=document.querySelector('nav').getBoundingClientRect()
   return (a.right>b.left&&a.bottom>b.top)||(b.right>c.left&&c.bottom>b.top)
 })
 assert.equal(overlaps,false)
 const lock=page.locator('#duelLock')
 if(touch)await lock.tap()
 else await lock.click()
 await advance(90)
 assert.equal((await lock.getAttribute('class'))||'','')
 await lock.click()
 await advance(90)
 assert.equal(await lock.getAttribute('class'),'tracking')
 await nextCue(/扇斩/)
 await advance(460)
 const telegraph=await snap(name+'-sweep')
 assert.ok(first.filter((x,i)=>Math.abs(x-telegraph[i])>12).length>first.length*.08)
 if(ranged){
   await action('skill','q')
   if(!touch)await page.keyboard.down('k')
 }
 await nextCue(/扇斩.*0\.[12]$/)
 await action('dodge','Shift')
 await nextCue(/回响反击/)
 assert.equal(await health(),hp)
 const start=await snap(name+'-perfect')
 const bar=page.locator('#response')
 const bounds=await bar.boundingBox()
 assert.ok(bounds&&bounds.x>=0&&bounds.x+bounds.width<=width&&bounds.y+bounds.height<height*.29)
 const time=()=>page.locator('#remaining').textContent()
 const originalTime=await time()
 await advance(695)
 assert.ok(Number(await time())<Number(originalTime)&&Number(await time())>0)
 assert.ok(await bar.isVisible())
 if(ranged){
   const frozen=await time()
   await page.keyboard.press('Escape')
   await advance(1800)
   assert.equal(await time(),frozen)
   await page.keyboard.press('Escape')
   assert.equal(await page.locator('[data-action=skill] span').textContent(),'')
   if(!touch){
     await page.keyboard.up('k')
     await page.evaluate(()=>{window.usePad=true;window.pad.buttons[5].pressed=true})
     await advance(80)
     await page.evaluate(()=>{window.pad.buttons[5].pressed=false})
   }else await action('skill','q')
   await advance(touch?510:430)
   assert.match(await cue(),/破防/)
   assert.ok(!await bar.isVisible())
   assert.ok(Number(await page.locator('[data-action=skill] span').textContent())>4)
   const result=await snap(name+'-strike')
   assert.ok(result.filter((x,i)=>Math.abs(x-start[i])>15).length>start.length*.16)
   assert.equal(saved,await story())
   console.log(name,'choice, paused timer, cooldown, break and save OK')
   await page.close()
   return
 }
 await action('attack','k')
 await advance(200)
 await snap(name+'-return')
 await advance(500)
 assert.equal(await cue(),'')
 await action('skill','q')
 await advance(360)
 await snap(name+'-break')
 console.log(name,'guard',await cue(),await page.locator('#guard').getAttribute('style'))
 assert.match(await cue(),/破防/)
 if(!touch){
   await nextCue(/断潮/)
   await advance(650)
   await snap(name+'-lance')
   await advance(670)
   assert.notEqual(hp,await health())
   const hpAfter=await health()
   await nextCue(/震地.*0\.4/)
   await action('jump','Space')
   await advance(320)
   await snap(name+'-nova')
   await advance(270)
   assert.equal(await health(),hpAfter)
   await page.keyboard.down('k')
   let seenRage=false
   for(let i=0;i<54;i++){
     if(!seenRage&&await page.locator('#enemy.rage').isVisible()){
       seenRage=true
       await advance(1290)
       await snap(name+'-eclipse')
     }
     if(await page.locator('#story').isVisible()){
       await advance(640)
       await snap(name+'-finale')
       await advance(1490)
       await snap(name+'-ascend')
       await advance(2700)
       break
     }
     if(await page.locator('#duelResult').isVisible())break
     if(i%8===0)await action('skill','q')
     await advance(460)
   }
   await page.keyboard.up('k')
   await snap(name+'-end')
   console.log(await page.locator('#duelResult').innerText())
   assert.ok(seenRage)
   assert.equal(await page.locator('#verdict').innerText(),'暮钟重鸣')
   assert.match(await page.locator('#score').innerText(),/精准闪避 1/)
   const epoch=await page.evaluate(()=>performance.timeOrigin)
   await page.locator('#againDuel').click()
   await advance(150)
   assert.equal(await page.evaluate(()=>performance.timeOrigin),epoch)
   await page.locator('#enemy').waitFor()
   assert.equal(await health(),hp)
   assert.ok((await page.locator('#clock').innerText()).startsWith('0.'))
   await advance(1900)
   assert.match(await cue(),/扇斩/)
 }
 assert.equal(saved,await story())
 const exit=page.locator('#exitDuel')
 if(touch)await exit.tap({timeout:3000})
 else await exit.click()
 await page.locator('#ui:not(.duel)').waitFor({timeout:7500})
 assert.equal(saved,await story())
 assert.equal(await page.locator('#quest').textContent(),'镜中的海')
 console.log(name,'trial exit and previous story verified')
 await page.close()
}
try{
 await fight(1440,900,'dusk-trial')
 await fight(390,844,'dusk-phone')
 await fight(844,390,'dusk-wide')
 await fight(1440,900,'echo-trial',true)
 await fight(390,844,'echo-phone',true)
 await fight(844,390,'echo-wide',true)
 assert.deepEqual(errors,[])
}catch(e){
 console.error(await page.locator('body').innerText())
 await page.screenshot({path:'test-results/dusk-error.png'})
 throw e
}finally{await browser.close()}
