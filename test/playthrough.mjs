import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1024,height:640}})
const errors=[]
page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
const key=k=>page.keyboard.press(k)
const shot=name=>page.screenshot({path:'test-results/'+name+'.png'})
const status=()=>page.evaluate(()=>['quest','objective','distance','action','enemy','health'].map(k=>document.getElementById(k).textContent))
async function travel(text){
 await key('t')
 await page.waitForFunction(t=>!document.querySelector('#action').hidden&&document.querySelector('#action span').textContent.includes(t),text,{timeout:95000})
 console.log('arrived',await status())
 await key('f')
}
let act=0
async function advance(){
 await page.locator('#story').waitFor({state:'visible',timeout:8000})
 act++
 for(let line=1;line<=3&&await page.locator('#story').isVisible();line++){
   await page.waitForTimeout(950)
   await shot('scene-'+act+'-'+line)
   await key('Enter')
 }
 await page.locator('#story').waitFor({state:'hidden'})
}
async function fight(n){
 await page.locator('#enemy').waitFor({state:'visible',timeout:8000})
 await key('t')
 await key('q')
 await page.keyboard.down('k')
 await page.waitForTimeout(430)
 await shot('fight'+n)
 const end=Date.now()+46000
 let walking=false
 while(Date.now()<end){
   const [cut,distance,cooldown,enemy]=await page.evaluate(()=>['story','distance','keys','enemy'].map((id,i)=>i===1?parseInt(document.getElementById(id).textContent):i===2?document.querySelector('#keys span').textContent:!document.getElementById(id).hidden))
   if(cut||!enemy)break
   if(!cooldown)await key('q')
   if(distance>3&&!walking){
     await page.keyboard.down('w');walking=true
   }else if(distance<=3&&walking){
     await page.keyboard.up('w');walking=false
   }
   await page.waitForTimeout(180)
 }
 await page.keyboard.up('w')
 await page.keyboard.up('k')
 console.log(n,await status())
 await advance()
}
try{
 await page.goto(process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href)
 await page.locator('#ui').waitFor()
 await travel('弥拉')
 await advance()
 await travel('唤醒风息台')
 await fight(1)
 await travel('唤醒镜汐庭')
 await fight(2)
 await key('c')
 await page.locator('#traits button').first().click()
 await key('Escape')
 await travel('进入沉钟殿')
 await fight(3)
 await fight(4)
 await travel('交还家书')
 await advance()
 await page.reload()
 await page.locator('#ui').waitFor()
 assert.equal(await page.locator('#quest').textContent(),'余音')
 assert.deepEqual(errors,[])
 console.log('Main quest complete and saved')
}catch(err){
 console.error(await status())
 await shot('failed')
 throw err
}finally{await browser.close()}
