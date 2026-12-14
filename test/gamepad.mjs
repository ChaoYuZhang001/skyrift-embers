import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1366,height:768}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
await mkdir('test-results',{recursive:true})
const url=process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href
await page.addInitScript(()=>{
 const controller=window.virtual={connected:true,index:0,mapping:'standard',axes:[0,0,0,0],
   buttons:Array.from({length:16},()=>({pressed:false}))}
 Object.defineProperty(navigator,'getGamepads',{value:()=>controller.connected?[controller]:[]})
})
const press=i=>page.evaluate(async i=>{
 const frame=()=>new Promise(requestAnimationFrame)
 const b=window.virtual.buttons[i]
 b.pressed=true;await frame();await frame()
 b.pressed=false;await frame();await frame()
},i)
const see=id=>page.locator('#'+id).waitFor({timeout:13000})
const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('skyrift.1')))
try{
 await page.goto(url)
 await see('ui')
 await page.evaluate(()=>{window.virtual.axes=[.03,-.04,.09,-.1]})
 await page.waitForTimeout(230)
 assert.equal(await page.locator('body').getAttribute('class')||'','')
 await page.evaluate(()=>{window.virtual.axes=[0,-.8,.55,0]})
 await page.waitForFunction(()=>parseInt(document.getElementById('distance').textContent)<13)
 await page.evaluate(()=>{window.virtual.connected=false})
 await page.waitForTimeout(400)
 await page.keyboard.press('j')
 await page.keyboard.press('Escape')
 const a=await save()
 assert.ok(a.z<22&&a.yaw<-.01)
 await page.waitForTimeout(420)
 await page.keyboard.press('j')
 await page.keyboard.press('Escape')
 assert.ok(Math.abs((await save()).z-a.z)<.05)
 await page.evaluate(()=>{window.virtual.axes.fill(0);window.virtual.connected=true})
 await press(6)
 await see('action')
 await page.screenshot({path:'test-results/controller.png'})
 await press(3)
 await see('story')
 await press(0)
 await see('story')
 await press(1)
 await see('ui')
 await press(9)
 await see('settings')
 await press(15)
 assert.equal(await page.locator('#quality').inputValue(),'high')
 await press(13)
 await press(14)
 assert.equal(await page.locator('#period').inputValue(),'night')
 await press(1)
 await press(4)
 await see('altimeter')
 await press(8)
 await see('atlas')
 await press(15)
 await page.waitForFunction(()=>document.querySelector('#atlasInfo').textContent.includes('风息台'))
 await press(0)
 await see('ui')
 await page.waitForFunction(()=>document.querySelector('#objective').textContent.includes('风息台'))
 assert.deepEqual(errors,[])
 console.log('Virtual standard pad input, deadzone, disconnect, tracking, story, settings, flight and map selection passed.')
} catch(e){
 console.log(errors,await page.locator('body').innerText())
 throw e
} finally{await browser.close()}
