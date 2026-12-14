import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {recordKey,validRecord} from '../src/regatta-course.js'

const source=process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href
await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
 for(const [name,width,height] of [['regatta',1440,900],['regatta-phone',390,844],['regatta-wide',844,390]]){
   const touch=name!=='regatta'
   const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch})
   page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
   page.on('console',e=>{if(e.type()==='error'||e.text().includes('GL_INVALID')){console.log(e.text().slice(-700));errors.push(e.text().slice(-700))}})
   const shot=async suffix=>page.screenshot({path:'test-results/'+name+suffix+'.png'})
   const frame=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>{
     const c=document.querySelector('#world'),gl=c.getContext('webgl2')
     const data=new Uint8Array(180*180*4)
     gl.readPixels((c.width-180)>>1,(c.height-180)>>1,180,180,gl.RGBA,gl.UNSIGNED_BYTE,data)
     ok(Array.from(data.filter((_,i)=>i%4===1)))
   })))
   const phase=value=>page.locator('#regatta[data-phase="'+value+'"]').waitFor({timeout:8000})
   await page.goto(source+'#regatta')
   await phase('ready')
   await page.waitForTimeout(500)
   const a=await frame()
   await shot('')
   const b=await frame()
   const changed=a.filter((v,i)=>Math.abs(b[i]-v)>2).length
   console.log(name,'pixels',Math.min(...a),Math.max(...a),changed)
   assert.ok(Math.max(...a)-Math.min(...a)>24)
   assert.ok(changed>80)
   assert.deepEqual(errors,[])
   if(touch){
     const stick=await page.locator('#stick').boundingBox()
     await page.touchscreen.tap(stick.x+stick.width*.8,stick.y+stick.height*.5)
     await phase('flying')
     await page.locator('#raceBoost').tap()
     await page.waitForTimeout(420)
     await shot('-dash')
     await page.locator('#racePause').tap()
     await phase('pause')
     await page.locator('#raceGo').tap()
     await phase('flying')
   }else{
     await page.keyboard.press('Enter')
     await phase('flying')
     await page.keyboard.press('Shift')
     await page.waitForTimeout(325)
     await shot('-dash')
     await page.waitForFunction(()=>document.querySelector('#lapGates i').className==='heart',null,{timeout:7000})
     await shot('-heart')
     await page.keyboard.down('d')
     await page.keyboard.down('w')
     await page.waitForTimeout(540)
     await page.keyboard.up('d')
     await page.keyboard.up('w')
     await shot('-turn')
     await page.keyboard.press('Escape')
     await phase('pause')
     const paused=await page.innerText('#raceTime')
     await page.waitForTimeout(260)
     assert.equal(await page.innerText('#raceTime'),paused)
     await page.keyboard.press('Enter')
     await phase('flying')
     if(!process.env.QUICK){
       await page.locator('#regatta[data-phase="end"]').waitFor({timeout:50000})
       await page.waitForTimeout(2700)
       await shot('-finish')
       const record=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),recordKey)
       assert.ok(validRecord(record))
       console.log('first lap',record.score,record.results)
       await page.reload()
       await phase('ready')
       await page.locator('#raceBest').waitFor()
       await page.keyboard.press('Enter')
       await page.keyboard.down('a')
       await page.waitForTimeout(630)
       await page.keyboard.up('a')
       await page.waitForTimeout(1330)
       await shot('-ghost')
       assert.ok((await page.innerText('#raceDelta')).length)
     }
   }
   assert.equal(await page.evaluate(()=>localStorage.getItem('skyrift.1')),null)
   await page.locator('#raceExit').click()
   await page.locator('#ui').waitFor({timeout:15000})
   assert.equal(await page.evaluate(()=>location.hash),'')
   if(!touch){
     await page.keyboard.press('j')
     await page.locator('#enterRace').click()
     await phase('ready')
     const previous=await page.evaluate(()=>localStorage.getItem('skyrift.1'))
     assert.ok(previous)
     await page.keyboard.press('r')
     await phase('flying')
     await page.keyboard.press('Escape')
     await phase('pause')
     await page.keyboard.press('Escape')
     await page.locator('#ui').waitFor({timeout:15000})
     assert.equal(await page.evaluate(()=>localStorage.getItem('skyrift.1')),previous)
   }
   assert.deepEqual(errors,[])
   await page.close()
 }
}finally{await browser.close()}
