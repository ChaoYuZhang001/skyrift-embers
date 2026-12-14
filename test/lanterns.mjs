import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import {PNG} from 'pngjs'
import jsQR from 'jsqr'
import {unpack} from '../src/transfer.js'
import assert from 'node:assert/strict'
await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
const page=await browser.newPage({viewport:{width:1280,height:720}})
try{
 page.on('pageerror',error=>errors.push(error.message))
 page.setDefaultTimeout(9500)
 await page.goto(process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href)
 await page.locator('#ui').waitFor()
 const key=k=>page.keyboard.press(k)
 await key('j')
 assert.ok(await page.locator('#nightTrack').isHidden())
 await key('Escape')
 await key('Escape')
 await page.selectOption('#period','night')
 await page.locator('#close').click()
 await page.waitForTimeout(150)
 await key('j')
 await page.locator('#nightTrack').click()
 for(let j=0;j<3;j++){
   if(j)await key('t')
   await page.locator('#action').filter({hasText:['启程灯','渡海灯','归航灯'][j]}).waitFor()
   await key('f')
   await page.locator('#action').waitFor({state:'hidden'})
   console.log('Lamp',j+1)
 }
 await page.waitForTimeout(450)
 await page.screenshot({path:'test-results/lantern.png'})
 await page.reload()
 await page.locator('#ui').waitFor()
 await key('j')
 assert.match(await page.locator('#nightStatus').textContent(),/已获得引路星/)
 await key('Escape')
 await key('Escape')
 await page.locator('#transfer').click()
 const img=PNG.sync.read(await page.locator('#qr').screenshot())
 const result=jsQR(new Uint8ClampedArray(img.data),img.width,img.height)
 assert.equal(unpack(new URL(result.data).hash.slice(9)).lit,3)
 assert.deepEqual(errors,[])
 console.log('Night quest completed, saved and in transfer link')
}catch(error){
 await page.screenshot({path:'test-results/lampfail.png'})
 throw error
}finally{await browser.close()}
