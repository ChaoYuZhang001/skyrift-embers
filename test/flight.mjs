import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {islands} from '../src/skyways.js'
import {pack,unpack} from '../src/transfer.js'
const url=process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
await mkdir('test-results',{recursive:true})
const errors=[]
let page
async function shot(name){await page.screenshot({path:'test-results/'+name+'.png'})}
async function state(){return page.evaluate(()=>JSON.parse(localStorage.getItem('skyrift.1')))}
async function start(mobile=false,hash=''){
 page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},hasTouch:mobile,isMobile:mobile})
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 await page.goto(url+hash)
 await page.locator('#ui').waitFor()
}
const inFlight=()=>page.locator('#altimeter').waitFor()
const landed=()=>page.locator('#altimeter').waitFor({state:'hidden',timeout:30000})
try{
 await start()
 await page.keyboard.press('m')
 await shot('atlas-sky')
 const b=await page.locator('#large').boundingBox()
 await page.mouse.click(b.x+b.width/2,b.y+b.height*.18)
 for(const [i,moves] of [[2,4,1],[3,0,2],[1,3,2]].entries()){
   if(i)await page.keyboard.press('t')
   await inFlight()
   await page.waitForTimeout(3200)
   await shot('flying-'+i)
   await landed()
   await page.locator('#action').waitFor({timeout:3500})
   assert.equal(await page.locator('#area').innerText(),islands[i].name)
   await shot('landed-'+i)
   await page.keyboard.press('f')
   await page.locator('#orrery').waitFor({timeout:2000})
   await shot('rings-'+i)
   for(const [ring,count] of moves.entries())for(let j=0;j<count;j++){
     await page.locator('#orrery .choices button').nth(ring).click()
   }
   await page.locator('#story').waitFor({timeout:3500})
   await page.waitForTimeout(800)
   await shot('celestial-'+i)
   await page.keyboard.press('Escape')
   await page.locator('#ui').waitFor()
   const d=await state()
   assert.equal(d.stars,(2<<i)-1)
   assert.equal(d.air,0)
   assert.equal(unpack(pack(d)).stars,d.stars)
   console.log(islands[i].name,'solved',d.stars,d.x,d.z)
   if(!i){
     await page.reload()
     await page.locator('#ui').waitFor()
     assert.equal(await page.locator('#area').innerText(),islands[i].name)
   }
 }
 await page.keyboard.press('t')
 await inFlight()
 await page.waitForTimeout(4500)
 await shot('goldwing')
 const mid=await state()
 assert.ok(mid.air>0)
 await landed()
 assert.equal(await page.locator('#area').innerText(),'晨曦城')
 assert.equal(await page.locator('#quest').innerText(),'未响的钟')
 assert.equal((await state()).stars,7)
 await page.close()
 await start(true)
 await page.locator('[data-action=flight]').tap()
 await inFlight()
 await page.waitForTimeout(1700)
 await shot('portrait-flight')
 await page.locator('[data-action=attack]').tap()
 await landed()
 await page.goto(url+'#journey='+pack(mid))
 await page.locator('#acceptSave').tap()
 await inFlight()
 assert.equal((await state()).stars,7)
 await shot('portrait-gold')
 await page.locator('#trace').tap()
 await landed()
 assert.equal(await page.locator('#quest').textContent(),'未响的钟')
 assert.deepEqual(errors,[])
 console.log('Flight, map, three puzzles, persistent reward, return and mobile aerial transfer OK')
}catch(error){
 console.log(await page.locator('body').innerText(),await state())
 await shot('flight-error')
 throw error
}finally{await browser.close()}
