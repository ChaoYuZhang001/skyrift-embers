import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import {PNG} from 'pngjs'
import {pack,unpack} from '../src/transfer.js'
import assert from 'node:assert/strict'
const url=process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
await mkdir('test-results',{recursive:true})
const errors=[]
let page
async function shot(name){
 const data=await page.screenshot({path:'test-results/'+name+'.png'})
 const pic=PNG.sync.read(data),colors=new Set()
 for(let i=0;i<pic.data.length;i+=152)colors.add(pic.data.readUInt32LE(i))
 assert.ok(colors.size>600)
 return pic
}
async function start(mobile=false,hash='#wind'){
 page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile})
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,380))})
 await page.goto(url+hash)
 await page.locator(hash.startsWith('#journey=')?'#acceptSave':'#ui').waitFor()
}
const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('skyrift.1')))
const enter=()=>page.locator('#ui.current').waitFor({timeout:8000})
const wait=()=>page.locator('#rush').waitFor({timeout:9000})
try{
 await start()
 await enter()
 await wait()
 const a=await shot('wind-ring')
 await page.keyboard.press('Shift')
 await page.locator('#rush').waitFor({state:'hidden'})
 await page.waitForTimeout(1100)
 const b=await shot('wind-flight')
 let changes=0
 for(let y=190;y<690;y+=3)for(let x=220;x<1150;x+=3){
   const i=(y*a.width+x)*4
   changes+=Math.abs(a.data[i]-b.data[i])>16
 }
 assert.ok(changes>1600)
 for(let i=1;i<7;i++){
   await wait()
   if(i===3)await shot('wind-bank')
   if(i===5)await shot('wind-return')
   await page.keyboard.press('Shift')
   await page.locator('#rush').waitFor({state:'hidden'})
 }
 await page.waitForTimeout(2300)
 await shot('wind-finale')
 await page.locator('#ui.current').waitFor({state:'hidden',timeout:8500})
 const record=await saved()
 console.log('record',record.wind,record.a.level,record.a.xp,'changed pixels',changes)
 assert.equal(record.wind,7)
 assert.equal(unpack(pack(record)).wind,7)
 await page.keyboard.press('j')
 assert.ok((await page.locator('#windStatus').innerText()).includes('长风祝福'))
 await page.locator('#windTrack').click()
 await enter()
 await page.keyboard.press('v')
 await page.locator('#ui.current').waitFor({state:'hidden'})
 await page.locator('#altimeter').waitFor()
 await page.close()
 await start(true,'#journey='+pack(record))
 await page.locator('#acceptSave').tap()
 await page.locator('#altimeter').waitFor()
 await page.locator('[data-panel=journal]').tap()
 assert.ok((await page.locator('#windStatus').innerText()).includes('长风祝福'))
 await page.locator('#windTrack').tap()
 await enter()
 await wait()
 const altitude=await page.locator('#altimeter').boundingBox()
 const dash=await page.locator('[data-action=dodge]').boundingBox()
 assert.ok(altitude.y+altitude.height+6<dash.y)
 await shot('wind-touch')
 await page.locator('#rush').tap()
 await page.waitForFunction(()=>document.getElementById('quest').innerText.includes('1 / 7'))
 await page.locator('[data-action=attack]').tap()
 await page.locator('#ui.current').waitFor({state:'hidden'})
 assert.equal((await saved()).wind,7)
 assert.deepEqual(errors,[])
 console.log('Rhythm flight, replay, handoff, touch, exit and world motion passed')
}catch(err){
 console.log(await page.locator('body').innerText(),errors)
 await page.screenshot({path:'test-results/wind-error.png'})
 throw err
}finally{await browser.close()}
