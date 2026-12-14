// Run from the project root with node test/party.mjs. WebRTC stays on this machine.
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const harness = await build({
  stdin: {
    contents: `
      import { Scene, Group, PerspectiveCamera, WebGLRenderer, Color } from 'three'
      import { createParty } from './src/party.js'
      window.scene = new Scene()
      window.player = new Group()
      window.messages = []
      window.party = createParty(scene, document.querySelector('main'), text => messages.push(text))
      window.pose = (x, y, z, anim = {}) => {
        if (x !== undefined) {
          player.position.set(x, y, z)
          window.anim = anim
        }
        party.update(.08, performance.now() / 1000, player, window.anim, window.activity)
      }
      window.renderBeacons = () => {
        const width = innerWidth, height = 420
        const view = new WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
        view.setSize(width, height)
        const camera = new PerspectiveCamera(55, width / height, .1, 60)
        camera.position.set(0,5,width < 400 ? 26 : 24)
        camera.lookAt(0,1.65,16)
        const canvas = view.domElement
        canvas.style.cssText = 'position:fixed;top:0;left:0;z-index:-1'
        document.body.append(canvas)
        scene.background = new Color(0x193348)
        view.render(scene,camera)
        const gl = view.getContext(), pixels = new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        let gold = 0, cyan = 0
        for(let i=0;i<pixels.length;i+=4){
          if(pixels[i]>175 && pixels[i+2]<140) gold++
          if(pixels[i+2]>180 && pixels[i]<135) cyan++
        }
        window.closeView = () => { view.dispose(); canvas.remove() }
        return [gold,cyan]
      }
      party.open()
    `,
    resolveDir: process.cwd()
  },
  bundle: true, write: false, minify: true,
  plugins: [{ name: 'inspect-remote-animation', setup(b) {
    // Observe the object reaching the real character without adding hooks to the game.
    b.onLoad({ filter: /[\\/]src[\\/]hero\.js$/ }, async ({ path }) => {
      const source = (await readFile(path, 'utf8')).replace('export function createHero(', 'function newTraveler(')
      return { contents: source + `
        export function createHero() {
          const hero = newTraveler()
          const update = hero.update
          hero.update = (t, dt, anim) => {
            window.received = {...anim}
            update(t, dt, anim)
          }
          return hero
        }` }
    })
  }}]
})

const browser = await chromium.launch({channel: 'chrome', args: ['--disable-background-networking','--enable-unsafe-swiftshader']})
const peers = new Map(), failures = []
const origin = 'http://localhost:9175/'
async function client(width) {
  const context = await browser.newContext({ viewport: { width, height: 700 } })
  context.setDefaultTimeout(10000)
  await context.route('**/*', route => {
    if (route.request().url() === origin) return route.fulfill({
      contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><main></main>'
    })
    failures.push(route.request().url())
    return route.abort()
  })
  // Route PeerJS signalling in memory. Only the browser data channel carries poses.
  await context.routeWebSocket('**/*', socket => {
    const id = new URL(socket.url()).searchParams.get('id')
    peers.set(id, socket)
    socket.onMessage(data => {
      const packet = JSON.parse(data)
      peers.get(packet.dst)?.send(JSON.stringify({ ...packet, src: id }))
    })
    socket.onClose(() => peers.delete(id))
    socket.send('{"type":"OPEN"}')
  })
  await context.addInitScript(() => {
    window.pcs = []
    window.RTCPeerConnection = class extends RTCPeerConnection {
      constructor(options) {
        super({ ...options, iceServers: [] })
        pcs.push(this)
      }
    }
  })
  const page = await context.newPage()
  page.on('pageerror', e => failures.push(e.message))
  await page.goto(origin)
  await page.addScriptTag({ content: harness.outputFiles[0].text })
  return page
}

try {
  const [a,b] = await Promise.all([client(1280), client(360)])
  assert.notEqual(a.context(), b.context())
  assert.equal(peers.size, 0)
  await a.getByText('创建双人房间').click()
  const code = await a.locator('.sr-code').textContent()
  assert.match(code, /^[A-Z2-9]{8}$/)
  await b.getByLabel('房间码').fill(code.toLowerCase())
  await b.getByLabel('房间码').press('Enter')
  for (const page of [a,b]) {
    await page.waitForFunction(() => party.connected && pcs.some(pc => pc.connectionState === 'connected'))
    assert.equal(await page.evaluate(() => scene.children.length), 1)
  }
  await a.evaluate(() => pose(192,98,-192,{flight:.85, bank:-.7, crowned:true, speed:.6, skill:.95}))
  await b.evaluate(() => pose(-192,0,192,{flight:.25, bank:.4, crowned:false, speed:1, dodge:.51}))
  await a.waitForFunction(() => { pose(); return window.received?.bank === .4 })
  await b.waitForFunction(() => { pose(); return window.received?.bank === -.7 })
  const snapshot = page => page.evaluate(() => [party.position.toArray(),received.flight,
    received.bank,received.crowned,received.speed,received.skill,received.dodge])
  assert.deepEqual(await snapshot(a), [[-192,0,192],.25,.4,false,1,0,.51])
  assert.deepEqual(await snapshot(b), [[192,98,-192],.85,-.7,true,.6,.95,0])
  assert.match(await b.locator('main').innerText(), /高98 米/)
  assert.match(await a.locator('main').innerText(), /低98 米/)
  assert.equal(await b.evaluate(() => document.body.scrollWidth <= window.innerWidth), true)
  await b.getByText('集合', {exact: true}).click()
  await a.waitForFunction(() => messages.includes('同行者 · 到我这里来！'))
  // Send a legal position followed by an invalid altitude. The gesture is an
  // ordered delivery barrier so that the rejection check needs no fixed delay.
  await a.evaluate(() => { pose(-192,94,192,{flight:1,bank:-1}); pose(0,99,0) })
  await a.getByText('招手', {exact: true}).click()
  await b.waitForFunction(() => messages.includes('同行者 · 你好！'))
  await b.evaluate(() => pose())
  assert.deepEqual(await snapshot(b), [[-192,94,192],1,-1,false,0,0,0])
  assert.match(await b.locator('main').innerText(), /正上方/)
  await a.evaluate(() => pose(30,0,10,{attack:.6}))
  await b.waitForFunction(() => { pose(); return window.received.attack === .6 })
  assert.deepEqual(await snapshot(b), [[30,0,10],0,0,false,0,0,0])
  const click = (page, name) => page.getByRole('button', {name, exact:true}).click()
  await click(a, '发起双星共鸣')
  await click(b, '婉拒')
  await a.getByText('发起双星共鸣').waitFor()
  for(const page of [a,b]) assert.equal(await page.locator('.sr-duet').count(),0)
  await click(a, '发起双星共鸣')
  await click(b, '接受试炼')
  for(const page of [a,b]) {
    await page.locator('.sr-duet').waitFor()
    await page.evaluate(() => { pose(0,0,22); document.querySelector('main').hidden=true })
    const pixels=await page.evaluate(() => renderBeacons())
    assert.ok(pixels.every(n=>n>100),'Both beacon colours should appear in WebGL')
    const frame=await page.screenshot({clip:{x:0,y:0,width:page.viewportSize().width,height:420}})
    if (process.env.PARTY_PREVIEW) console.log('Frame:'+frame.toString('base64'))
    await page.evaluate(() => { closeView(); document.querySelector('main').hidden=false })
  }
  await a.evaluate(() => { pose(-2.15,0,16); window.timer=setInterval(()=>pose(),32) })
  await b.evaluate(() => { pose(0,0,22); window.timer=setInterval(()=>pose(),32) })
  await a.getByText(/已就位/).waitFor()
  await b.evaluate(() => { window.activity={paused:true}; pose(2.15,0,16) })
  await a.getByText(/等待同行者/).waitFor()
  await a.evaluate(() => { for(let i=0;i<32;i++) pose() })
  assert.match(await a.locator('.sr-duet').innerText(), /1 \/ 3/)
  await b.evaluate(()=>{window.activity={paused:false}})
  for(const [step,x,z] of [[2,2.15,-6],[3,-2.15,-19]]){
    for(const page of [a,b]) await page.locator('.sr-duet').getByText(new RegExp(step+' / 3')).waitFor()
    await a.evaluate(([x,z])=>pose(x,0,z),[x,z])
    await b.evaluate(([x,z])=>pose(-x,0,z),[x,z])
  }
  for(const page of [a,b]){
    await page.waitForFunction(()=>scene.getObjectByName('Twin star blessing')?.children.length===2)
    assert.equal(await page.locator('.sr-duet').count(),0)
    assert.equal(await page.evaluate(()=>messages.some(m=>m.includes('双星共鸣完成'))),true)
  }
  await click(a, '再次挑战')
  await click(b, '接受试炼')
  await a.locator('.sr-duet').waitFor()
  await a.locator('.sr-duet').getByText(/米/).waitFor()
  await a.evaluate(() => {
    // Accelerate the simulation clock while preserving heartbeats on the real channel.
    for(let i=0;i<905;i++) party.update(.1,i*.1,player,window.anim)
  })
  for (const page of [a,b]) {
    await page.waitForFunction(()=>messages.includes('共鸣时限已到'))
    assert.equal(await page.locator('.sr-duet').count(),0)
  }
  await click(a, '再次挑战')
  await click(b, '接受试炼')
  await a.locator('.sr-duet').waitFor()
  await b.getByText('离开房间').click()
  for (const page of [a,b]) {
    await page.waitForFunction(() => !party.connected && !party.position &&
      scene.children.length === 0 && pcs.every(pc => pc.connectionState === 'closed'))
    assert.equal(await page.locator('.sr-duet').count(),0)
    await page.evaluate(() => { clearInterval(window.timer); party.dispose() })
  }
  assert.deepEqual(failures, [])
  console.log('PASS: isolated Chrome contexts, local signalling, real WebRTC, flight, emotes, duet consent, beacons, pause, three stages, both rewards, disconnect.')
} finally { await browser.close() }
