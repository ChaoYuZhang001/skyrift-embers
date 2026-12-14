import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {pack,unpack} from '../src/transfer.js'

const url=process.env.TEST_URL||pathToFileURL(resolve('docs/index.html')).href
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1280,height:720}})
const errors=[]
const key=k=>page.keyboard.press(k)
const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('skyrift.1')))
const visible=id=>page.locator('#'+id).waitFor()
const waitAction=t=>page.waitForFunction(t=>document.querySelector('#action span').textContent===t,t)
page.on('pageerror',e=>errors.push(e.message))
try{
 await page.goto(url+'#palace')
 await visible('ui')
 await waitAction('进入烬光圣堂')
 await key('f')
 await page.waitForFunction(()=>document.querySelector('#area').textContent==='烬光圣堂')
 const data=await saved()
 assert.equal(data.vault,8)
 // Resume a completed run at the altar. Rematch losses must preserve its blessing.
 const snapshot={...data,vault:28,z:-10,x:0,yaw:0,face:0}
 await page.goto(url+'#journey='+pack(snapshot))
 await page.locator('#acceptSave').click()
 await waitAction('再战逐日者')
 await key('f')
 await visible('story')
 await key('Escape')
 await visible('enemy')
 await page.waitForFunction(()=>document.querySelector('#objective').innerText.includes('打断'))
 await key('q')
 await page.waitForFunction(()=>document.querySelector('#toast').innerText.includes('破阵'))
 await page.locator('#enemy').waitFor({state:'hidden',timeout:42000})
 await waitAction('唤醒逐日者')
 const lost=await saved()
 assert.equal(unpack(pack(lost)).vault,27)
 assert.equal(lost.a.hp,100)
 assert.equal(lost.a.xp,data.a.xp)
 await key('f')
 await visible('story')
 await key('Escape')
 await visible('enemy')
 await page.reload()
 await visible('ui')
 await waitAction('唤醒逐日者')
 assert.equal((await saved()).vault,27)
 await key('j')
 await page.locator('#hallTrack').click()
 await page.waitForFunction(()=>document.querySelector('#area').innerText==='晨曦城')
 assert.equal((await saved()).vault,19)
 await key('j')
 assert.match(await page.locator('#hallStatus').innerText(),/日冕祝福/)
 assert.deepEqual(errors,[])
 console.log('Deep link, rematch, interrupt, loss, retry, restore and blessing after leaving passed')
}finally{await browser.close()}
