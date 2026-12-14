import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import {PNG} from 'pngjs'
import assert from 'node:assert/strict'
const url=process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
await mkdir('test-results',{recursive:true})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'||m.text().includes('WebGLProgram:'))errors.push(m.text().slice(0,180))})
 await page.goto(url)
 await page.locator('#ui').waitFor()
 for(const [mode,width,height] of [['auto',1280,720],['speed',844,390],['high',390,844],['auto',1440,900]]){
   await page.setViewportSize({width,height})
   await page.keyboard.press('Escape')
   await page.selectOption('#quality',mode)
   await page.check('#autoStory')
   await page.locator('#close').click()
   await page.waitForTimeout(450)
   const img=PNG.sync.read(await page.screenshot({path:'test-results/mode-'+mode+'-'+width+'.png'}))
   let dark=0,light=0
   for(let i=0;i<img.data.length;i+=40){
     if(img.data[i]>170)light++
     if(img.data[i]<60)dark++
   }
   assert.ok(dark>400&&light>400)
   console.log(mode,width,height,dark,light)
 }
 await page.keyboard.press('t')
 await page.locator('#action').waitFor()
 await page.keyboard.press('f')
 await page.locator('#story').waitFor()
 const line=page.locator('#dialogue span')
 const first=await line.innerText()
 await page.waitForTimeout(1200)
 await page.screenshot({path:'test-results/cinematic.png'})
 await page.waitForFunction(a=>document.querySelector('#dialogue span').textContent!==a,first,{timeout:15000})
 await page.locator('#story').waitFor({state:'hidden',timeout:16000})
 assert.equal(await page.locator('#quest').innerText(),'风的名字')
 assert.deepEqual(errors,[])
 console.log('All render paths, aspect changes, timed dialogue and automatic return to world passed')
}finally{await browser.close()}
