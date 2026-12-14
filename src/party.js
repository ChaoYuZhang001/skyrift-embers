import * as THREE from 'three'
import { createElement, Globe, Monitor, Plus, LogIn, LogOut, Copy, Hand, Heart, MapPin, Users, Sparkles, Check, X } from 'lucide'
import { createHero } from './hero.js'
import { createDuet } from './duet.js'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const randomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => alphabet[b % 32]).join('')
const motions = ['speed', 'attack', 'dodge', 'hurt', 'jump', 'skill', 'flight']
const groundLength = 11, flightLength = 14
const emotes = [['招手', Hand, '你好！'], ['比心', Heart, '谢谢你！'], ['集合', MapPin, '到我这里来！']]
const prefix = 'skyrift-v1-'
const style = `
.sr-party { display:grid; gap:14px; color:#fff5db; font-size:14px; line-height:1.6; min-width:0; letter-spacing:0 }
.sr-party .sr-row { display:flex; align-items:center; gap:8px; min-width:0; flex-wrap:wrap }
.sr-party .sr-row button, .sr-party button { display:inline-flex; align-items:center; justify-content:center; gap:7px; flex:1 0 auto; min-height:42px; padding:7px 12px; margin:0; width:auto; color:inherit; background:#0a1b2540; border:1px solid #edd39955; border-radius:4px; cursor:pointer; position:static; font-size:14px; letter-spacing:0 }
.sr-party button svg { flex:none; width:17px; height:17px; pointer-events:none }
.sr-party button[aria-pressed=true] { background:#ecd7971e; color:#ffe2a1; border-color:#f6d18fd9 }
.sr-party button.sr-main { background:#f4d392; color:#152736; font-weight:600 }
.sr-party button.sr-leave { color:#ffbcac; border-color:#eb947742 }
.sr-party button:hover, .sr-party button:focus-visible, .sr-party input:focus-visible { border-color:#ffdf92; box-shadow:inset 0 0 14px #ffe29930 }
.sr-party .sr-row .sr-copy { flex:none; width:44px }
.sr-party input { min-width:96px; flex:2 1 96px; height:42px; box-sizing:border-box; padding:0 10px; border-radius:3px; border:1px solid #bcd4dc75; background:#09171e88; color:#ffedbf; font:600 16px monospace; text-transform:uppercase; user-select:text; touch-action:auto }
.sr-party input::placeholder { color:#beced6; font:normal 14px sans-serif }
.sr-party .sr-code { font:600 24px monospace; user-select:all; color:#ffdf94 }
.sr-party .sr-status { display:flex; align-items:center; gap:8px; color:#9ef0d8; font-size:15px }
.sr-party .sr-fine { font-size:13px; color:#d1e1e9 }
.sr-party .sr-error { color:#ffb59b; font-size:14px }
`

function element(tag, cls, label) {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (label) el.textContent = label
  return el
}

function button(icon, label, action, cls = '') {
  const el = element('button', cls)
  el.type = 'button'
  el.title = label
  el.setAttribute('aria-label', label)
  el.append(createElement(icon, { width: 17, height: 17, 'aria-hidden': true }))
  if (cls !== 'sr-copy') el.append(label)
  el.addEventListener('click', action)
  return el
}

function companion() {
  const hero = createHero()
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d',{willReadFrequently:true})
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  const flag = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex, transparent: true, depthWrite: false, toneMapped: false
  }))
  flag.scale.set(2.65, .6625, 1)
  flag.position.y = 2.31
  hero.root.add(flag)
  function title(label = '同行者') {
    ctx.clearRect(0, 0, 512, 128)
    ctx.font = 'bold 43px "Microsoft YaHei", sans-serif'
    const w = Math.ceil(ctx.measureText(label).width / 2) + 31
    ctx.fillStyle = '#0b2537de'
    ctx.beginPath()
    ctx.moveTo(256 - w, 54)
    ctx.lineTo(269 - w, 14)
    ctx.lineTo(243 + w, 14)
    ctx.lineTo(256 + w, 54)
    ctx.lineTo(243 + w, 94)
    ctx.lineTo(269 - w, 94)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#abfff2'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, 256, 55)
    ctx.beginPath()
    ctx.moveTo(242, 101)
    ctx.lineTo(270, 101)
    ctx.lineTo(256, 119)
    ctx.fill()
    tex.needsUpdate = true
  }
  title()
  return { hero, flag, title, dispose() {
    tex.dispose()
    flag.material.dispose()
    flag.removeFromParent()
    if (hero.dispose) return hero.dispose()
    const assets = new Set()
    hero.root.traverse(obj => {
      if (obj.geometry) assets.add(obj.geometry)
      for (const mat of [obj.material].flat()) {
        if (!mat) continue
        assets.add(mat)
        if (mat.map) assets.add(mat.map)
      }
    })
    assets.forEach(asset => asset.dispose())
  } }
}

// Both transports carry only a pose, presence and three predefined gestures.
// Shared quest state, inventories and saves never cross this boundary.
export function createParty(scene, container, toast) {
  let current = null, remote = null, online = true, error = '', latest = null
  let distanceNode = null, disposed = false

  function finish(session, message = '') {
    if (!session || session !== current) return
    current = null
    latest = null
    clearTimeout(session.deadline)
    clearTimeout(session.labelTimer)
    clearInterval(session.pulse)
    session.duet?.dispose()
    if (!session.conn || session.conn.open) {
      try { session.send?.(['bye']) } catch {}
    }
    session.channel?.close()
    session.peer?.destroy()
    if (remote) {
      remote.hero.root.removeFromParent()
      remote.dispose()
      remote = null
    }
    error = message
    if (disposed) return
    draw()
    if (message) toast(message)
  }

  function transmit(s, packet) {
    if (s !== current || !s.send) return
    // A v0.2 client ignores extended poses, so keep its original ground format.
    try { s.send(packet[0] === 'pose' && !s.extended ? packet.slice(0, groundLength) : packet) }
    catch { finish(s, '连接已中断') }
  }

  function receive(s, msg) {
    if (s !== current || !Array.isArray(msg)) return
    if (msg[0] === 'bye') return finish(s, '同行者已离开')
    if (!s.ready) return
    s.seen = performance.now()
    if (msg[0] === 'duet') return s.duet.receive(msg)
    if (msg[0] === 'flight' && msg[1] === 1 && !s.extended) {
      s.extended = true
      if (latest) transmit(s, latest)
      return
    }
    if (msg[0] === 'emote') {
      const i = msg[1]
      if (!Number.isInteger(i) || i < 0 || i >= emotes.length || s.seen - s.lastEmote < 650) return
      s.lastEmote = s.seen
      const label = emotes[i][2]
      toast('同行者 · ' + label)
      remote.title(label)
      clearTimeout(s.labelTimer)
      s.labelTimer = setTimeout(() => { if (s === current) remote.title() }, 3500)
    }
    if (msg[0] !== 'pose' || (msg.length !== groundLength && msg.length !== flightLength)) return
    if (!msg.slice(1).every(Number.isFinite)) return
    const [, x, y, z, yaw] = msg
    if (Math.abs(x) > 192 || Math.abs(z) > 192 || y < 0 || y > 98) return
    s.target.set(x, y, z)
    s.yaw = yaw
    motions.forEach((key, i) => { s.anim[key] = THREE.MathUtils.clamp(msg[i + 5] ?? 0, 0, 1) })
    s.anim.bank = THREE.MathUtils.clamp(msg[12] ?? 0, -1, 1)
    s.anim.crowned = msg[13] === 1
    const root = remote.hero.root
    if (!s.placed || root.position.distanceToSquared(s.target) > 100) {
      root.position.copy(s.target)
      root.rotation.y = yaw
    }
    s.placed = true
  }

  function connected(s) {
    if (s !== current || s.ready) return
    clearTimeout(s.deadline)
    remote = companion()
    remote.hero.root.visible = false
    scene.add(remote.hero.root)
    s.ready = true
    s.duet = createDuet(scene, s.host, msg => transmit(s, msg), toast, draw)
    s.seen = performance.now()
    s.pulse = setInterval(() => {
      if (performance.now() - s.seen > 45000) return finish(s, '同行者连接超时')
      transmit(s, latest || ['ping'])
    }, 3000)
    draw()
    toast('已结伴 · 双人同行')
    transmit(s, ['flight', 1])
    transmit(s, ['duet', 'hello', 1])
    if (latest) transmit(s, latest)
  }

  function localRoom(s) {
    const channel = s.channel = new BroadcastChannel(prefix + s.code)
    const post = (to, msg) => channel.postMessage({ from: s.id, to, msg })
    channel.onmessage = ({ data }) => {
      if (s !== current || !data || !Array.isArray(data.msg)) return
      const { from, to, msg } = data
      if (s.host && msg[0] === 'join') {
        if (s.partner && from !== s.partner) return post(from, ['full'])
        s.partner = from
        s.send = packet => post(from, packet)
        post(from, ['accept'])
        connected(s)
        return
      }
      if (to !== s.id) return
      if (!s.host && !s.ready) {
        if (msg[0] === 'full') return finish(s, '房间已满')
        if (msg[0] !== 'accept') return
        s.partner = from
        s.send = packet => post(from, packet)
        connected(s)
      } else if (from === s.partner) receive(s, msg)
    }
    if (s.host) waiting(s)
    else post(null, ['join'])
  }

  function waiting(s) {
    clearTimeout(s.deadline)
    s.waiting = true
    draw()
  }

  async function webRoom(s) {
    if (!window.RTCPeerConnection) throw Error('WebRTC unavailable')
    const { Peer } = await import('peerjs')
    if (current !== s) return
    const peer = s.peer = new Peer(prefix + (s.host ? s.code : 'guest-' + s.id), {
      secure: true,
      config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] },
      referrerPolicy: 'no-referrer',
      debug: 0
    })
    function bind(conn) {
      if (!conn) return finish(s, '连接未建立，请重试')
      if (s !== current || s.conn || conn.label !== prefix) return conn.close()
      s.conn = conn
      s.deadline = setTimeout(() => finish(s, '直连超时，请检查双方网络'), 18000)
      conn.on('open', () => {
        if (s !== current) return
        s.send = packet => {
          if (!conn.open) return finish(s, '同行者已离开')
          if (packet[0] !== 'pose' || conn.dataChannel.bufferedAmount < 2048) conn.send(packet)
        }
        connected(s)
        // No new peers needed once the room is full.
        peer.disconnect()
      })
      conn.on('data', msg => receive(s, msg))
      conn.on('close', () => finish(s, '同行者已离开'))
      conn.on('error', () => finish(s, '直连中断，请重新结伴'))
    }
    peer.on('open', () => {
      if (s !== current) return
      if (s.host) return waiting(s)
      clearTimeout(s.deadline)
      bind(peer.connect(prefix + s.code, { label: prefix, serialization: 'json', reliable: true }))
    })
    peer.on('connection', conn => s.host ? bind(conn) : conn.close())
    peer.on('call', call => call.close())
    peer.on('error', err => {
      if (s.ready && peer.disconnected && err.type !== 'webrtc') return
      const msg = err.type === 'peer-unavailable' ? '房间不存在或已满' :
        err.type === 'unavailable-id' ? '房间码已占用，请重新创建' : '联机服务无法连接，可改用本机模式'
      finish(s, msg)
    })
    peer.on('disconnected', () => { if (!s.ready) finish(s, '联机服务已断开') })
  }

  async function start(code) {
    if (current || disposed) return
    const s = current = {
      host: !code, code: code || randomCode(), id: randomCode(),
      target: new THREE.Vector3(), anim: {}, elapsed: 0, lastEmote: -Infinity, sent: -Infinity
    }
    error = ''
    draw()
    s.deadline = setTimeout(() => finish(s, online ? '联机超时，请检查网络' : '同一浏览器内未找到该房间'), online ? 18000 : 4500)
    try {
      if (online) await webRoom(s)
      else localRoom(s)
    } catch { finish(s, online ? '无法联网，可尝试本机模式' : '当前浏览器不支持本机连接') }
  }

  function draw() {
    if (disposed) return
    const s = current
    distanceNode = null
    const panel = element('div', 'sr-party')
    const row = (...children) => {
      const wrap = element('div', 'sr-row')
      wrap.append(...children)
      panel.append(wrap)
      return wrap
    }
    container.replaceChildren(element('style', '', style), panel)
    if (!s) {
      const mode = (isWeb, icon, name) => {
        const b = button(icon, name, () => { online = isWeb; error = ''; draw() })
        b.setAttribute('aria-pressed', String(online === isWeb))
        return b
      }
      row(mode(true, Globe, '跨设备'), mode(false, Monitor, '本机标签页'))
      const details = online
        ? '创建或加入会联系 PeerJS 和 Google STUN。同行者可能看到你的公网 IP，请只与信任的人分享房间码。'
        : '仅限同一浏览器内、同一网址的标签页。'
      panel.append(element('div', 'sr-fine', details))
      panel.append(button(Plus, '创建双人房间', () => start(), 'sr-main'))
      const input = element('input')
      input.type = 'text'
      input.placeholder = '8 位房间码'
      input.maxLength = 12
      input.autocomplete = 'off'
      input.spellcheck = false
      input.setAttribute('aria-label', '房间码')
      const warning = element('div', 'sr-error', error)
      warning.setAttribute('role', 'status')
      warning.hidden = !error
      function join() {
        const code = input.value.replace(/[\s-]/g, '').toUpperCase()
        if (code.length === 8 && [...code].every(c => alphabet.includes(c))) return start(code)
        warning.hidden = false
        warning.textContent = '请输入有效的 8 位房间码'
        input.focus()
      }
      input.addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); join() }
        if (event.key !== 'Escape') event.stopPropagation()
      })
      row(input, button(LogIn, '加入', join))
      panel.append(warning)
    } else {
      const status = element('div', 'sr-status')
      status.setAttribute('role', 'status')
      status.append(createElement(Users, { width: 18, height: 18 }), online ? '跨设备' : '本机',
        s.ready ? '2 / 2　同行中' : s.waiting ? '1 / 2　等待同行者' : '正在连接…')
      panel.append(status)
      if (s.ready) {
        distanceNode = element('div', 'sr-fine', '正在定位同行者…')
        panel.append(distanceNode)
        row(...emotes.map(([name, icon, message], i) => button(icon, name, () => {
          const now = performance.now()
          if (now - s.sent < 750) return
          s.sent = now
          transmit(s, ['emote', i])
          if (current === s) toast('你 · ' + message)
        })))
        const d = s.duet
        if (d.supported) {
          panel.append(element('div', 'sr-fine', '晨曦城 · 双星共鸣　' + (d.won ? '同行星环已点亮' : '90 秒内同步点亮三对光阵，各守 2 秒。')))
          if (d.phase === 'idle') {
            if (s.host) row(button(Sparkles, d.won ? '再次挑战' : '发起双星共鸣', d.invite, 'sr-main'))
            else panel.append(element('div', 'sr-fine', '等待房主发起邀请'))
          } else if (d.phase === 'invite' && !s.host) {
            row(button(Check, '接受试炼', d.accept, 'sr-main'), button(X, '婉拒', d.cancel))
          } else {
            row(button(X, d.phase === 'invite' ? '撤回邀请' : '结束试炼', d.cancel))
          }
        }
      } else if (s.waiting) {
        const code = element('span', 'sr-code', s.code)
        row(element('span', 'sr-fine', '房间码'), code, button(Copy, '复制房间码', async () => {
          try {
            await navigator.clipboard.writeText(s.code)
            toast('已复制房间码')
          } catch {
            const range = document.createRange()
            range.selectNodeContents(code)
            const selection = window.getSelection()
            selection.removeAllRanges()
            selection.addRange(range)
            toast('房间码已选中，请手动复制')
          }
        }, 'sr-copy'))
      }
      panel.append(button(LogOut, s.ready || s.waiting ? '离开房间' : '取消连接', () => finish(s), 'sr-leave'))
    }
    panel.append(element('div', 'sr-fine', '共享位置、动作和表情。双方各自战斗，独立推进任务。'))
  }

  function update(dt, t, heroRoot, anim = {}, options = {}) {
    const s = current
    if (!s || !heroRoot) return
    const pos = heroRoot.position
    s.elapsed += dt
    if (!latest || s.elapsed >= .065) {
      s.elapsed = 0
      latest = ['pose', pos.x, pos.y, pos.z, heroRoot.rotation.y,
        ...motions.map(k => Number(anim[k]) || 0), Number(anim.bank) || 0, anim.crowned ? 1 : 0]
      if (s.ready) transmit(s, latest)
    }
    if (s.ready && current === s) {
      const paused = options.indoors || options.paused || options.busy || document.hidden
      s.duet.update(dt, t, pos, s.placed ? s.target : null, paused)
    }
    if (!s.placed || !remote) return
    const root = remote.hero.root
    const alpha = 1 - Math.exp(-16 * dt)
    root.position.lerp(s.target, alpha)
    const diff = s.yaw - root.rotation.y
    root.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * alpha
    const d = pos.distanceTo(root.position)
    root.visible = d > .46
    if (root.visible) {
      remote.flag.position.y = 2.31 + (s.anim.crowned ? .28 : 0) + .45 * s.anim.flight
      remote.hero.update(t, dt, s.anim)
    }
    if (distanceNode && s.elapsed === 0) {
      const dx = root.position.x - pos.x, dy = root.position.y - pos.y, dz = root.position.z - pos.z
      const bearing = (Math.round(Math.atan2(dx, -dz) * 4 / Math.PI) + 8) % 8
      const dir = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'][bearing]
      const high = dy > 0 ? '上' : '下'
      const vertical = Math.hypot(dx, dz) < 1
      const bearingText = vertical ? '正' + high : dir
      const altitude = !vertical && Math.abs(dy) >= 3 ? ' · ' + (dy > 0 ? '高' : '低') + Math.round(Math.abs(dy)) + ' 米' : ''
      const label = d < 1 ? '同行者就在身边' : '同行者在' + bearingText + '方 · ' + Math.round(d) + ' 米' + altitude
      if (distanceNode.textContent !== label) distanceNode.textContent = label
    }
  }

  const leave = () => finish(current)
  window.addEventListener('pagehide', leave)
  return {
    update, open: draw,
    get position() { return current?.placed ? remote.hero.root.position : null },
    get connected() { return !!current?.ready },
    dispose() {
      disposed = true
      leave()
      window.removeEventListener('pagehide', leave)
      container.replaceChildren()
    }
  }
}
