import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import jsQR from 'jsqr'
import {PNG} from 'pngjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {unpack} from '../src/transfer.js'
const url=process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
await mkdir('test-results',{recursive:true})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 page.on('pageerror',error=>errors.push(error.message))
 await page.goto(url)
 await page.locator('#ui').waitFor()
 await page.keyboard.press('t')
 await page.locator('#action').waitFor()
 await page.keyboard.press('f')
 await page.locator('#story').waitFor()
 await page.keyboard.press('Escape')
 await page.locator('#ui').waitFor()
 await page.keyboard.press('Escape')
 await page.locator('#transfer').click()
 await page.screenshot({path:'test-results/qr.png'})
 const img=PNG.sync.read(await page.locator('#qr').screenshot())
 const qr=jsQR(new Uint8ClampedArray(img.data),img.width,img.height)
 assert.ok(qr?.data)
 const received=new URL(qr.data)
 assert.equal(received.origin+received.pathname,'https://chaoyuzhang001.github.io/skyrift-embers/')
 assert.equal(received.search,'')
 const incoming=unpack(received.hash.slice(9))
 assert.equal(incoming.a.chapter,1)
 await page.close()
 const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 mobile.on('pageerror',error=>errors.push(error.message))
 const link=url+received.hash
 await mobile.goto(link)
 await mobile.locator('#incoming').waitFor({timeout:8000})
 await mobile.screenshot({path:'test-results/receive.png'})
 assert.equal(new URL(mobile.url()).hash,'')
 await mobile.locator('#declineSave').tap()
 assert.equal(await mobile.locator('#quest').innerText(),'未响的钟')
 await mobile.goto(link)
 await mobile.locator('#incoming').waitFor({timeout:8000})
 await mobile.locator('#acceptSave').tap()
 await mobile.waitForFunction(()=>document.querySelector('#quest').textContent==='风的名字')
 await mobile.reload()
 await mobile.locator('#ui').waitFor()
 assert.equal(await mobile.locator('#quest').textContent(),'风的名字')
 await mobile.locator('[data-panel=settings]').tap()
 await mobile.locator('#transfer').tap()
 await mobile.screenshot({path:'test-results/qr-mobile.png'})
 assert.ok(await mobile.locator('#qr').isVisible())
 assert.deepEqual(errors,[])
 console.log('QR readback from rendered pixels, independent touch context, reject, confirm and reload OK')
}finally{await browser.close()}
