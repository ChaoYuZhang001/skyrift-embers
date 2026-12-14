import * as T from 'three'

const stages = [16, -6, -19]
const holdSeconds = 2, limit = 90, radius = 1.48
const ink = 0x15334b, gold = 0xffc445, cyan = 0x43eeee
const stageX = (host, i) => (host === (i !== 1) ? -2.15 : 2.15)
const onPad = (p, host, i) => p && p.y < .2 &&
  Math.hypot(p.x - stageX(host, i), p.z - stages[i]) <= radius

function model(parent, geo, color, opacity = 1) {
  const mat = new T.MeshBasicMaterial({
    color, side: T.DoubleSide, transparent: opacity < 1, opacity, depthWrite: opacity === 1, toneMapped: false
  })
  const object = new T.Mesh(geo, mat)
  parent.add(object)
  return object
}

function ring(parent, r, width, y, color, opacity) {
  const mesh = model(parent, new T.RingGeometry(r-width, r, 64), color, opacity)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = y
  return mesh
}

function beacon(parent, color) {
  const base = new T.Group()
  parent.add(base)
  ring(base, radius + .07, .24, .115, ink, .78)
  ring(base, radius, .075, .128, color)
  ring(base, radius - .16, .02, .132, 0xfff5c4)
  const pool = ring(base, radius - .2, radius - .2, .11, color, .25)
  const charge = ring(base, radius - .24, .11, .14, 0xfffcde)
  const tower = model(base, new T.CylinderGeometry(.13, .35, 2.9, 12, 1, true), color, .16)
  tower.position.y = 1.55
  const jewel = model(base, new T.OctahedronGeometry(.31), color)
  jewel.scale.y = 1.7
  const orbit = model(jewel, new T.TorusGeometry(.41, .018, 5, 40), 0xfff5cb)
  orbit.scale.y = .6
  orbit.rotation.x = .28
  return (x, z, lit, progress, time) => {
    base.position.set(x,0,z)
    tower.visible = !lit
    jewel.rotation.y = time * 1.7
    jewel.position.y = (lit ? 3.4 : 2.8) + .14 * Math.sin(time*3)
    pool.material.opacity = (lit ? .62 : .20) + .075 * Math.sin(time*5)
    charge.geometry.setDrawRange(0, Math.floor(64 * progress) * 6)
    charge.visible = progress > 0
  }
}

function starRing(group) {
  const root = new T.Group()
  group.add(root)
  ring(root,.74,.018,0,gold,.9)
  ring(root,.62,.012,-.035,cyan,.8)
  for(let i=0;i<6;i++){
    const a = i*Math.PI/3
    const gem = model(root, new T.OctahedronGeometry(.052), i%2 ? cyan : gold)
    gem.position.set(.725*Math.cos(a),0,.725*Math.sin(a))
    gem.scale.y = 1.9
  }
  return (pos, time) => {
    root.visible = !!pos
    if(!pos) return
    root.position.copy(pos)
    root.position.y += .28 + .06 * Math.sin(time*3)
    root.rotation.set(.11*Math.cos(time),time*1.3,.11*Math.sin(time))
  }
}

function remove(group) {
  if (!group) return
  group.removeFromParent()
  group.traverse(o => { o.geometry?.dispose(); o.material?.dispose() })
}

function challenge(scene) {
  const group = new T.Group()
  group.name = 'Twin beacons'
  scene.add(group)
  const amber = beacon(group, gold), aqua = beacon(group, cyan)
  const beam = model(group, new T.CylinderGeometry(.032,.032,4.3,8), 0xfff8cc)
  beam.rotation.z = Math.PI/2
  const hud = document.createElement('div')
  hud.className = 'sr-duet'
  hud.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);text-align:center;pointer-events:none;color:#fff5d9;font-size:14px;line-height:1.55;white-space:nowrap;background:linear-gradient(90deg,transparent,#0b243cdc 12%,#0b243cdc 88%,transparent);padding:5px 28px'
  const status = document.createElement('div'), range = document.createElement('div')
  const meter = document.createElement('div')
  meter.style.cssText = 'height:3px;background:#fff4bf;transform-origin:left;transition:transform .1s'
  hud.append(status,range,meter)
  const ui = document.getElementById('ui') || document.body
  ui.append(hud)
  return {
    update(host, t, pos, i, seconds, hold, mask, paused, hidden) {
      amber(stageX(true,i), stages[i], mask&1, hold/holdSeconds, t)
      aqua(stageX(false,i), stages[i], mask&2, hold/holdSeconds, t)
      beam.visible = mask === 3
      beam.position.set(0,3.4+.14*Math.sin(t*3),stages[i])
      hud.hidden = !!hidden
      if (hidden) return
      const dx = stageX(host,i)-pos.x, dz = stages[i]-pos.z
      const bearing = ['北','东北','东','东南','南','西南','西','西北'][(Math.round(Math.atan2(dx,-dz)*4/Math.PI)+8)%8]
      const target = host ? '金阵' : '青阵'
      const here = mask & (host ? 1 : 2)
      const guide = pos.y >= .2 && Math.hypot(dx,dz)<radius ? '降落入阵' : bearing+'方 '+Math.ceil(Math.hypot(dx,dz))+' 米'
      const hint = paused ? '等待同行者' : mask === 3 ? '共鸣中 '+Math.floor(hold*50)+'%' : here ? '已就位 · 等待另一阵' : guide
      const line = '双星共鸣　'+(i+1)+' / 3　'+Math.ceil(seconds)+' 秒'
      const location = target+' · '+hint
      if(status.textContent !== line) status.textContent = line
      if(range.textContent !== location) range.textContent = location
      range.style.color = host ? '#ffdd8a' : '#94fff1'
      meter.style.transform = 'scaleX('+hold/holdSeconds+')'
      const narrow = innerWidth <= 580
      hud.style.top = innerWidth <= 850 ? 'calc(54px + env(safe-area-inset-top, 0px))' : '4%'
      hud.style.left = narrow ? 'calc(50% + 50px)' : '50%'
      hud.style.fontSize = narrow ? '12px' : '14px'
      hud.style.lineHeight = narrow ? '1.32' : '1.55'
    },
    dispose() { remove(group); hud.remove() }
  }
}

// Only the host advances the shared clock. The guest sends activity heartbeats,
// so a paused tab or stalled channel cannot keep a beacon charging on its own.
export function createDuet(scene, host, send, toast, draw) {
  let supported = false, phase = 'idle', id = 0, prize = null, stars
  let view = null, stage, hold, seconds, mask, frozen, peerPaused, lastPeer, pulse, localPaused
  const tell = (op, ...args) => send(['duet', op, id, ...args])
  function begin() {
    phase = 'playing'
    stage = mask = hold = lastPeer = 0
    seconds = limit
    pulse = 1
    frozen = peerPaused = true
    localPaused = undefined
    view = challenge(scene)
    draw()
    toast(host ? '双星共鸣 · 前往金阵' : '双星共鸣 · 前往青阵')
  }
  function finish(reason) {
    view?.dispose()
    view = null
    phase = 'idle'
    if (reason === 'win' && !prize) {
      prize = new T.Group()
      prize.name = 'Twin star blessing'
      stars = [starRing(prize),starRing(prize)]
      scene.add(prize)
    }
    draw()
    toast(reason === 'win' ? '双星共鸣完成 · 双方获得本次同行星环' :
      reason === 'timeout' ? '共鸣时限已到' : '已取消双星共鸣')
  }
  function invite() {
    if(!host || phase !== 'idle' || !supported) return
    ++id
    phase = 'invite'
    draw()
    tell('invite')
  }
  function accept() {
    if(host || phase !== 'invite') return
    phase = 'ready'
    draw()
    tell('accept')
  }
  function cancel() {
    if(phase === 'idle') return
    finish('cancel')
    tell('cancel')
  }
  function receive([,op,serial,...args]) {
    if(op === 'hello' && serial === 1 && !supported) {
      supported = true
      draw()
      return
    }
    if(!supported || !Number.isSafeInteger(serial)) return
    if(!host && op === 'invite' && phase === 'idle' && serial > id) {
      id = serial
      phase = 'invite'
      draw()
      toast('收到双星共鸣邀请 · 前往同行')
      return
    }
    if(id !== serial || phase === 'idle') return
    if(op === 'cancel') return finish('cancel')
    if(host && op === 'accept' && phase === 'invite') {
      begin()
      tell('start')
      return
    }
    if(!host && op === 'start' && phase === 'ready') return begin()
    if(phase !== 'playing') return
    if(host && op === 'activity' && typeof args[0] === 'boolean') {
      peerPaused = args[0]
      lastPeer = performance.now()
    }
    if(host) return
    if(op === 'timeout' || op === 'win') return finish(op)
    if(op !== 'state') return
    const [i,remaining,charge,lit,pause] = args
    if (!Number.isInteger(i) || i < stage || i >= stages.length ||
        !Number.isFinite(remaining) || remaining < 0 || remaining > limit ||
        !Number.isFinite(charge) || charge < 0 || charge > holdSeconds ||
        !Number.isInteger(lit) || lit < 0 || lit > 3 || typeof pause !== 'boolean') return
    if(i !== stage) toast('共鸣成功 · 下一阵在北方')
    stage = i
    seconds = remaining
    hold = charge
    mask = lit
    frozen = pause
    lastPeer = performance.now()
  }
  function update(dt,t,me,them,paused) {
    if(prize) {
      stars[0](me,t)
      stars[1](them,t)
    }
    if(phase !== 'playing') return
    const blocked = !!paused || !them
    pulse += dt
    const stale = performance.now() - lastPeer > 1500
    if(host) {
      const idle = blocked || peerPaused || stale
      if(frozen !== idle) pulse = 1
      frozen = idle
      if(!frozen) {
        const step = T.MathUtils.clamp(dt,0,.1)
        seconds -= step
        mask = (onPad(me,true,stage) ? 1 : 0) | (onPad(them,false,stage) ? 2 : 0)
        hold = mask === 3 ? hold + step : 0
        if(seconds <= 0) {
          finish('timeout')
          tell('timeout')
          return
        }
        if(hold >= holdSeconds) {
          if(++stage === stages.length) {
            finish('win')
            tell('win')
            return
          }
          toast('共鸣成功 · 下一阵在北方')
          mask = hold = 0
          pulse = 1
        }
      }
      if(pulse >= .12) {
        pulse = 0
        tell('state',stage,seconds,hold,mask,frozen)
      }
    } else if(pulse >= .12 || localPaused !== blocked) {
      pulse = 0
      localPaused = blocked
      tell('activity',blocked)
    }
    view?.update(host,t,me,stage,seconds,hold,mask,frozen || stale,paused)
  }
  return { receive, update, invite, accept, cancel,
    get phase() {return phase},
    get supported() {return supported},
    get won() {return !!prize},
    dispose() {view?.dispose(); remove(prize)}
  }
}
