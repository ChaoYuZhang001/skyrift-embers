import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import {PNG} from 'pngjs'
import assert from 'node:assert/strict'
await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 page.on('pageerror',error=>errors.push(error.message))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,300))})
 await page.goto(process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href)
 await page.locator('#ui').waitFor()
 const samples=[]
 for(const period of ['dawn','dusk','night']){
   await page.keyboard.press('Escape')
   await page.selectOption('#period',period)
   await page.locator('#close').click()
   await page.waitForTimeout(300)
   const img=PNG.sync.read(await page.screenshot({path:'test-results/'+period+'.png'}))
   let lum=0
   for(let i=0;i<img.data.length;i+=4)lum+=img.data[i]*.21+img.data[i+1]*.72+img.data[i+2]*.07
   samples.push(Math.round(lum/img.width/img.height))
 }
 console.log('Day, dusk and night luma',samples)
 assert.ok(samples[0]>samples[1]&&samples[1]>samples[2]&&samples[2]>20)
 await page.reload()
 await page.locator('#ui').waitFor()
 await page.keyboard.press('Escape')
 assert.equal(await page.inputValue('#period'),'night')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
