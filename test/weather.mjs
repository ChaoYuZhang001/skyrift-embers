import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import {PNG} from 'pngjs'
import assert from 'node:assert/strict'
await mkdir('test-results',{recursive:true})
const source=process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
function diff(a,b){
 let total=0,changed=0
 for(let j=Math.floor(a.height*.69);j<a.height*.9;j++)for(let i=Math.floor(a.width*.32);i<a.width*.68;i++){
   const k=4*(j*a.width+i)
   if(Math.abs(a.data[k]-b.data[k])+Math.abs(a.data[k+1]-b.data[k+1])+Math.abs(a.data[k+2]-b.data[k+2])>23)changed++
   total++
 }
 return changed/total
}
try{
 for(const [name,width,height] of [['rain',1440,900],['rain-phone',390,844],['rain-wide',844,390]]){
   const touch=name!=='rain'
   const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch})
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))errors.push(m.text().slice(-900))})
   const shot=async id=>{
     await page.waitForTimeout(370)
     return PNG.sync.read(await page.screenshot(id?{path:'test-results/'+id+'.png'}:{}))
   }
   const settings=async values=>{
     await page.keyboard.press('Escape')
     for(const [k,v] of Object.entries(values))await page.selectOption('#'+k,v)
     await page.locator('#close').click()
   }
   await page.goto(source+'#rain')
   await page.locator('#ui').waitFor({timeout:12000})
   assert.equal(await page.evaluate(()=>location.hash),'')
   const a=await shot(name),b=await shot()
   assert.deepEqual(errors,[])
   const motion=diff(a,b)
   console.log(name,'moving pixels',motion)
   assert.ok(motion>.003)
   if(!touch){
     const options=await page.evaluate(()=>JSON.parse(localStorage.getItem('skyrift.options')))
     assert.equal(options.period,'auto')
     assert.equal(options.weather,'auto')
     await page.keyboard.press('Escape')
     assert.equal(await page.inputValue('#period'),'dusk')
     assert.equal(await page.inputValue('#weather'),'rain')
     await page.selectOption('#weather','clear')
     await page.locator('#close').click()
     const dry=await shot('street-dry')
     await settings({weather:'after',quality:'high'})
     const wet=await shot('street-wet')
     console.log('wet versus dry',diff(wet,dry))
     assert.ok(diff(wet,dry)>.36)
     await settings({period:'night',weather:'rain'})
     await shot('rain-night')
     await settings({period:'dawn'})
     await shot('rain-day')
     await settings({quality:'speed'})
     await shot('rain-fast')
     await page.reload()
     await page.locator('#ui').waitFor()
     await page.keyboard.press('Escape')
     assert.equal(await page.inputValue('#weather'),'rain')
     assert.equal(await page.inputValue('#period'),'dawn')
     await page.locator('#close').click()
     await page.evaluate(()=>location.hash='rain')
     await page.waitForFunction(()=>!location.hash)
     await settings({quality:'auto'})
     await page.keyboard.down('w')
     await page.waitForFunction(()=>parseInt(document.querySelector('#distance').textContent)<13)
     await page.keyboard.up('w')
     await shot('rain-walk')
     await page.evaluate(()=>location.hash='memory')
     await page.waitForFunction(()=>!location.hash)
     await page.locator('#story').waitFor()
     await shot('rain-replay')
     await page.keyboard.press('Escape')
     await page.locator('#story').waitFor({state:'hidden'})
     await shot('rain-return')
   }
   assert.deepEqual(errors,[])
   await page.close()
 }
}finally{await browser.close()}
