import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import {PNG} from 'pngjs'
import assert from 'node:assert/strict'
const url=process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
await mkdir('test-results',{recursive:true})
const errors=[]
let page
async function photo(name){
 const shot=PNG.sync.read(await page.screenshot({path:'test-results/'+name+'.png'}))
 const info=await page.evaluate(()=>{
   const line=document.querySelector('#dialogue span')
   const b=line.getBoundingClientRect()
   return {x:b.x,bottom:b.bottom,right:b.right,width:innerWidth,height:innerHeight,text:line.textContent}
 })
 assert.ok(info.text&&info.x>=0&&info.right<=info.width+.5&&info.bottom<=info.height)
 return shot
}
async function sample(){
 return page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
   const gl=document.querySelector('#world').getContext('webgl2')
   const pixels=new Uint8Array(160*140*4),out=[]
   const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
   gl.readPixels(Math.round(.48*w)-80,Math.round(.57*h)-70,160,140,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   for(let i=0;i<pixels.length;i+=16)out.push(pixels[i],pixels[i+1],pixels[i+2])
   resolve(out)
 })))
}
async function talk(id,ratio,x,z,chapter,hash=''){
 const [width,height]=ratio
 const touch=width<1000
 page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch})
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,450))})
 await page.addInitScript(([x,z,chapter])=>{
   localStorage.setItem('skyrift.1',JSON.stringify({v:1,x,z,yaw:0,face:0,a:{level:3,hp:120,xp:10,chapter,shards:0,runs:chapter>3?1:0,area:-1,wave:0,raceBest:0,upgrades:{power:0,vitality:0,haste:0}}}))
 },[x,z,chapter])
 await page.goto(url+hash)
 await page.locator('#action').waitFor({timeout:13000})
 if(touch)await page.locator('#action').tap()
 else await page.keyboard.press('f')
 await page.locator('#story').waitFor()
 await page.waitForTimeout(760)
 const expected=chapter===4?'弥拉展开':x===3?'昨夜':x===-13?'六封风信':'尝一个吧'
 const caption=page.locator('#dialogue span')
 assert.ok((await caption.innerText()).includes(expected),await caption.innerText())
 await photo(id)
 const a=await sample()
 await page.waitForTimeout(id==='mira'?3180:600)
 await photo(id+'-close')
 const b=await sample()
 const diff=a.reduce((n,v,i)=>n+(Math.abs(v-b[i])>5),0)
 console.log(id,{min:Math.min(...a),max:Math.max(...a),diff})
 assert.ok(Math.max(...a)-Math.min(...a)>38&&diff>80)
 if(touch)await page.locator('#dialogue').tap()
 else await page.keyboard.press('Enter')
 await page.waitForTimeout(1060)
 assert.ok(await page.locator('#story').isVisible())
 assert.ok(!(await caption.innerText()).includes(expected))
 await photo(id+'-second')
 await page.locator('#skip').click()
 await page.locator('#ui').waitFor()
 assert.deepEqual(errors,[])
 await page.close()
}
try{
 const desktop=[1440,900]
 await talk('mira',desktop,3,10,0)
 await talk('rosa-portrait',desktop,-4.2,14,0)
 await talk('letter',desktop,3,10,4)
 await talk('courier',desktop,-13,14,0)
 await talk('mira-mobile',[390,844],3,10,0)
 await talk('letter-mobile',[390,844],3,10,4)
 await talk('rosa-wide',[844,390],-4.2,14,0)
 console.log('Portrait and caption checks OK')
}catch(err){
 console.error(errors,await page.locator('body').innerText())
 await page.screenshot({path:'test-results/portrait-error.png'})
 throw err
}finally{await browser.close()}
