import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import {pack,unpack} from '../src/transfer.js'
import assert from 'node:assert/strict'

const url=process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
await mkdir('test-results',{recursive:true})
const errors=[]
let page
async function open(mobile=false,hash=''){
 page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile})
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
 page.setDefaultTimeout(15000)
 await page.goto(url+hash)
 await page.locator(hash?'#acceptSave':'#ui').waitFor()
}
const shot=name=>page.screenshot({path:'test-results/'+name+'.png'})
const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('skyrift.1')))
const key=k=>page.keyboard.press(k)
async function wait(id,term){
 await page.waitForFunction(([id,term])=>document.getElementById(id).textContent.includes(term),[id,term])
}
async function approach(){
 await key('t')
 await page.waitForFunction(()=>parseInt(document.querySelector('#distance').textContent)<=2)
 await page.waitForTimeout(180)
}
async function pixels(){
 return page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
   const gl=document.querySelector('#world').getContext('webgl2')
   const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
   const data=new Uint8Array(4*width*height)
   gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data)
   let result=[]
   for(let i=0;i<data.length;i+=116)result.push(data[i])
   resolve(result)
 })))
}
async function rendered(){
 const a=await pixels()
 await page.waitForTimeout(290)
 const b=await pixels()
 const changed=a.filter((v,i)=>Math.abs(v-b[i])>5).length
 console.log('Palace pixel sample',Math.min(...a),Math.max(...a),changed)
 assert.ok(Math.max(...a)-Math.min(...a)>65&&changed>40)
}
try{
 await open()
 await key('j')
 await page.locator('#hallTrack').click()
 await wait('action','进入烬光圣堂')
 await shot('gate')
 await key('f')
 await wait('area','烬光圣堂')
 await rendered()
 await shot('palace')
 await key('m')
 await shot('hallmap')
 await key('Escape')
 await approach()
 await key('k')
 await wait('objective','长风')
 await page.reload()
 await page.locator('#ui').waitFor()
 await wait('objective','长风')
 console.log('Palace restored',await state())
 await approach()
 await key('Space')
 await wait('objective','星潮')
 await page.waitForTimeout(700)
 await approach()
 await key('q')
 await wait('objective','逐日者')
 await approach()
 await wait('action','唤醒逐日者')
 await key('j')
 await page.locator('#journal').waitFor()
 await key('Escape')
 const before=await state()
 assert.ok(Math.hypot(before.x,before.z+11)<3.5)
 assert.equal(before.vault,11)
 await key('f')
 await page.locator('#story').waitFor()
 await page.waitForTimeout(920)
 await shot('warden')
 await key('Enter')
 await page.waitForTimeout(620)
 await shot('warden-close')
 await key('Enter')
 await page.locator('#enemy').waitFor()
 await key('t')
 await key('q')
 await page.keyboard.down('k')
 await page.waitForTimeout(1300)
 await shot('eclipse')
 const end=Date.now()+32000
 let walking=false
 while(Date.now()<end){
   const st=await page.evaluate(()=>({
     end:!document.querySelector('#story').hidden,
     enemy:!document.querySelector('#enemy').hidden,
     distance:parseInt(document.querySelector('#distance').textContent),
     skill:document.querySelector('#keys span').textContent,
     ring:document.querySelector('#objective').textContent.includes('光环')
   }))
   if(st.end||!st.enemy)break
   if(!st.skill)await key('q')
   if(st.ring)await key('Space')
   if(st.distance>3&&!walking){await page.keyboard.down('w');walking=true}
   if(st.distance<=3&&walking){await page.keyboard.up('w');walking=false}
   await page.waitForTimeout(130)
 }
 await page.keyboard.up('w')
 await page.keyboard.up('k')
 await page.locator('#story').waitFor()
 await page.waitForTimeout(1250)
 await shot('dissolve')
 await key('Enter')
 await wait('dialogue','妹妹')
 await page.waitForTimeout(1350)
 await shot('keepsake')
 await key('Escape')
 await wait('objective','离开圣堂')
 const won=await state()
 assert.equal(won.vault,28)
 assert.equal(unpack(pack(won)).vault,28)
 await approach()
 await key('f')
 await wait('area','晨曦城')
 await wait('quest','未响的钟')
 await key('j')
 assert.match(await page.locator('#hallStatus').innerText(),/日冕祝福/)
 await key('Escape')
 assert.equal((await state()).vault,20)
 await page.close()
 await open(true,'#journey='+pack(before))
 await page.locator('#acceptSave').tap()
 await page.locator('#ui').waitFor()
 await wait('action','唤醒逐日者')
 await wait('area','烬光圣堂')
 await rendered()
 await shot('palace-touch')
 await page.locator('#action').tap()
 await page.locator('#story').waitFor()
 await page.waitForTimeout(650)
 await shot('warden-touch')
 await page.locator('#skip').tap()
 await page.locator('#enemy').waitFor()
 await page.locator('[data-action="skill"]').tap()
 await page.locator('[data-panel=settings]').tap()
 await page.locator('#back').tap()
 await wait('quest','未响的钟')
 assert.deepEqual(errors,[])
 console.log('Palace entrance, seals, restore, guardian, blessing, return, mobile handoff and escape OK')
}catch(error){
 console.error(errors,await page.locator('body').innerText(),await state())
 await shot('hall-error')
 throw error
}finally{await browser.close()}
