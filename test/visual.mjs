import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out='test-results'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
try{
 for(let [name,width,height,mobile] of [['city',1440,900,false],['portrait',390,844,true],['landscape',844,390,true]]){
  let page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile})
  const errors=[],network=[]
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.type(),m.text().slice(0,700))})
  page.on('pageerror',e=>{console.log(e);errors.push(e.message)})
  page.on('request',r=>{if(/^http/.test(r.url()))network.push(r.url())})
  await page.goto(process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href)
  await page.waitForFunction(()=>performance.getEntriesByName('world-interactive').length,{},{timeout:18000})
  console.log(name,await page.evaluate(()=>performance.getEntriesByType('mark').map(m=>[m.name,Math.round(m.startTime)])))
  const shot=async n=>page.screenshot({path:out+'/'+n+'.png'})
  await page.waitForFunction(()=>performance.getEntriesByName('market-ready').length>0)
  await shot(name)
  const probe=()=>page.evaluate(()=>new Promise(resolve=>{
    requestAnimationFrame(()=>{
      const gl=document.querySelector('#world').getContext('webgl2')
      const buf=new Uint8Array(4*64*64),result=[]
      for(const row of [.22,.56,.76]){
        gl.readPixels(Math.floor(gl.drawingBufferWidth*.5-32),Math.floor(gl.drawingBufferHeight*row-32),64,64,gl.RGBA,gl.UNSIGNED_BYTE,buf)
        for(let i=0;i<buf.length;i+=16)result.push(buf[i],buf[i+1],buf[i+2])
      }
      resolve(result)
    })
  }))
  let a=await probe()
  if(mobile){
   const cdp=await page.context().newCDPSession(page)
   const b=await page.locator('#stick').boundingBox()
   const pt={x:b.x+b.width/2,y:b.y+b.height/2}
   for(const type of ['touchStart','touchMove','touchEnd']){
    await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:pt.x,y:pt.y-(type==='touchMove'?34:0)}]})
    if(type==='touchMove')await page.waitForTimeout(560)
   }
  }else{
   await page.keyboard.down('w')
   await page.waitForFunction(()=>parseInt(document.querySelector('#distance').textContent)<=10,null,{timeout:13000})
   await page.keyboard.up('w')
  }
  let b=await probe(),diff=a.reduce((n,v,i)=>n+(Math.abs(v-b[i])>4),0)
  console.log('pixels',Math.min(...a),Math.max(...a),'changed',diff,'distance',await page.locator('#distance').innerText())
  assert.ok(Math.max(...a)-Math.min(...a)>45&&diff>110)
  if(!mobile){
   await page.keyboard.press('t')
   await page.locator('#action').waitFor({state:'visible',timeout:14000})
   await page.keyboard.press('f')
   await page.locator('#story').waitFor({state:'visible',timeout:7000})
   await shot('story')
   await page.keyboard.press('Escape')
   await page.keyboard.press('m')
   await shot('atlas')
   await page.keyboard.press('Escape')
   await page.reload()
   await page.locator('#ui').waitFor()
   assert.equal(await page.locator('#quest').textContent(),'风的名字')
   console.log('quest persisted')
  }else{
   await page.locator('[data-panel=settings]').tap()
   await shot(name+'-settings')
   await page.locator('#close').tap()
   await page.locator('[data-action=skill]').tap()
   await page.waitForFunction(()=>document.querySelector('[data-action=skill] span').textContent.length>0)
  }
  assert.deepEqual(errors,[])
  if(!process.env.TEST_URL)assert.deepEqual(network,[])
  console.log('network',network.length)
  await page.close()
 }
}finally{await browser.close()}
