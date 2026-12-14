import * as T from 'three'
import {createEchoStrike} from './echo-strike.js'
import {dressDusk} from './dusk.js'
import {clockwork,createPattern,inside,measure} from './pattern.js'
import {createTraveler} from './travelers.js'

export const counterWindow=1.56
const TAU = Math.PI * 2
const clamp = (v, low, high) => Math.max(low, Math.min(high, v))
const integer = (v, high, low = 0) => Number.isFinite(v) ? clamp(Math.floor(v), low, high) : low
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const mira = { x: 3, z: 8, name: '弥拉', type: 'npc' }
const luth = { x: -13, z: 12, name: '邮差阿洛', type: 'npc' }
export const prologue={title:'守钟人 · 弥拉',x:mira.x,z:mira.z,prologue:true,
  lines:['昨夜，城下的海又涨了三尺。父亲守着的钟，却一百年没响过了。','看，它又往西飞了。你跟着星鳐过桥，替我听听，钟还记不记得他的声音？']}
export const homecoming={title:'天穹余烬',x:mira.x,z:mira.z,ending:true,
  lines:['弥拉展开那封迟到百年的信。','没有人拉动钟绳，整座城却响了起来。','「等到明天，一起去看海吧。」'],
  durations:[6.8,5.75,5.1]}
export const shoreStory={title:'镜汐庭',x:109,z:0,shore:true,lines:['水面映出弥拉儿时的家。窗台上，父亲正把一封信压在海螺下。', '海螺滚向南方，落进了沉钟殿。']}
const shrines = [
  { x: -109, z: 0, name: '风息台', type: 'shrine' },
  { x: 109, z: 0, name: '镜汐庭', type: 'shrine' },
  { x: 0, z: 100, name: '沉钟殿', type: 'shrine' }
]
const shards = [
  [16, 16, '一张船票', '单程。从上城到海边。背面有两个指印，一大一小。'],
  [-17, -12, '折起的信', '等小弥拉学会了敲钟，爸爸就能回家了。'],
  [-121, 15, '航海日志', '风停的第七天。海沉到了云下，城升到了云上。'],
  [120, -16, '镜面倒影', '一个披着金色外衣的人，独自走向了南方。'],
  [19, 118, '守钟人的誓词', '愿以一人之声，换一城不坠。'],
  [-18, 124, '最后的笔记', '孩子，若你听到钟声，请替我看看海。']
].map(([x, z, title, line], id) => ({ id, x, z, title, line, type: 'relic', name: '记忆碎片' }))
const notes = [[-9, 20], [0, 30], [12, 25], [15, 7], [0, -5], [-13, 12]]
  .map(([x, z], i) => ({ x, z, name: '风信 ' + (i + 1), type: 'relic' }))
const titles = ['未响的钟', '风的名字', '镜中的海', '深处的回声', '给弥拉的信', '余音']
const statNames = { power: '共鸣', vitality: '生息', haste: '流转' }

// Bake ornaments and coloured fabric into a single mesh for each articulated part.
function sculptures() {
  const unit = {
    ball: new T.SphereGeometry(1, 12, 8), gem: new T.OctahedronGeometry(1),
    cone: new T.ConeGeometry(1, 1, 10), hex: new T.CylinderGeometry(1, 1, 1, 8),
    bell: new T.CylinderGeometry(.57, 1, 1, 14), box: new T.BoxGeometry(1, 1, 1),
    ring: new T.TorusGeometry(1, .045, 5, 32), wire: new T.TorusGeometry(1, .013, 4, 48)
  }
  const m = new T.Matrix4(), nm = new T.Matrix3(), q = new T.Quaternion()
  const v = new T.Vector3(), e = new T.Euler(), c = new T.Color(), s = new T.Vector3()
  const matte = new T.MeshStandardMaterial({ vertexColors: true, roughness: .69, metalness: .14 })
  function bake(draw) {
    const positions = [], normals = [], colors = [], indices = []
    function part(type, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
      const g = unit[type], offset = positions.length / 3
      m.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s.set(w, h, d))
      nm.getNormalMatrix(m)
      c.set(color)
      const a = g.attributes
      for (let i = 0; i < a.position.count; ++i) {
        v.fromBufferAttribute(a.position, i).applyMatrix4(m)
        positions.push(v.x, v.y, v.z)
        v.fromBufferAttribute(a.normal, i).applyNormalMatrix(nm)
        normals.push(v.x, v.y, v.z)
        const shade = .84 + .16 * clamp(a.position.getY(i) + .45, 0, 1)
        colors.push(c.r * shade, c.g * shade, c.b * shade)
      }
      if (g.index) for (const n of g.index.array) indices.push(offset + n)
      else for (let i = 0; i < a.position.count; i++) indices.push(offset + i)
    }
    draw(part)
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.setIndex(indices)
    const obj = new T.Mesh(geo, matte)
    obj.castShadow = obj.receiveShadow = true
    return obj
  }
  const gold = 0xffbd55, ivory = 0xffedcb, ink = 0x172347
  const guardian = bake(p => {
    for (const j of [-1, 1]) {
      p('gem', 0x2b1d54, j*.212, -.08, -.024, .32, .52, .295, .2, 0, -j*.28)
      p('gem', gold, j*.28, .11, .105, .116, .443, .097, -.21, 0, -j*.6)
      p('gem', 0x7a3596, j*.224, -.17, .24, .146, .31, .096, .12, 0, -j*.52)
      p('gem', ivory, j*.111, .169, .32, .158, .196, .095, 0, 0, -j*.58)
      p('gem', gold, j*.368, .385, 0, .087, .435, .091, .28, 0, -j*.32)
      p('gem', 0x170f34, j*.108, .05, .444, .13, .067, .066, 0, j*.39, j*.29)
      p('gem', 0xffcc36, j*.111, .047, .482, .108, .029, .031, 0, j*.39, j*.29)
      p('gem', ivory, j*.097, .047, .506, .02, .054, .019, 0, j*.39, j*.29)
      p('gem', gold, j*.139, -.093, .41, .053, .167, .052, -.31, j*.2, -j*.51)
    }
    p('gem', 0x1b1b42, 0, 0, .242, .31, .463, .231)
    p('gem', gold, 0, .303, .404, .117, .278, .093)
    p('gem', 0xff3672, 0, .295, .465, .059, .109, .057)
    p('gem', gold, 0, -.256, .39, .071, .215, .081)
    p('gem', 0x7125af, 0, -.539, 0, .188, .297, .177)
  })
  const crown = bake(p => {
    p('ring', gold, 0, .16, -.185, .746, .746, .54)
    p('wire', ivory, 0, .16, -.185, .844, .844, .75)
    for (let i = 0; i < 16; i++) {
      const a = i * TAU / 16
      p('gem', i % 2 ? 0x8b4098 : gold, Math.sin(a)*.86, .16 + Math.cos(a)*.86, -.184, .064, i%2 ? .129 : .246, .069, 0, 0, -a)
    }
  })
  const wing = bake(p => {
    for (let j = 0; j < 4; j++) {
      p('gem', j%2 ? 0x633090 : 0x352560, .395, .3-j*.19, -.17, .135, .61-j*.064, .153, -.36, 0, -1+j*.32)
      p('gem', j%2 ? 0xfa4883 : gold, .424, .314-j*.19, -.056, .028, .55-j*.064, .048, -.36, 0, -1+j*.32)
    }
  })
  const shrine = bake(p => {
    for (let i = 0; i < 3; ++i) {
      p('hex', [ink, gold, ivory][i], 0, .081+i*.154, 0, 1.28-i*.188, .154, 1.28-i*.188)
    }
    p('bell', ink, 0, .79, 0, .654, .654, .654)
    p('bell', gold, 0, 1.131, 0, .634, .132, .634, Math.PI)
    p('ring', gold, 0, 2, 0, .926, .926, 1.26)
    p('wire', ivory, 0, 2, 0, 1.014, 1.014, 1.66)
    for (const j of [-1, 1]) {
      p('gem', ink, j*.887, 1.33, 0, .231, 1.24, .245, 0, 0, -j*.158)
      p('gem', gold, j*.893, 1.335, .181, .072, .991, .087, 0, 0, -j*.158)
      p('gem', gold, j*1.03, 2.472, 0, .09, .42, .081, 0, 0, -j*.16)
    }
    for (let i = -3; i <= 3; ++i) {
      const a = i*.31
      p('gem', gold, Math.sin(a)*1.026, 2+Math.cos(a)*1.026, 0, .069, i===0 ? .303 : .136, .061, 0, 0, -a)
    }
  })
  const shard = bake(p => {
    p('gem', 0x55f7f2, 0, 0, 0, .193, .368, .193)
    p('ring', gold, 0, 0, 0, .322, .322, .71, .72)
    p('ring', ivory, 0, 0, 0, .409, .409, .56, -.78)
    for (const j of [-1, 1]) p('gem', gold, 0, j*.426, 0, .083, .168, .078)
  })
  return { guardian, crown, wing, shrine, shard, unit }
}

const amber = 0xffd672, frost = 0x74f8ff, warning = 0xff3557
function effects(scene, geo) {
  const annulus = new T.RingGeometry(.945, 1, 64)
  const disc = new T.CircleGeometry(1, 64)
  const arc = new T.RingGeometry(.89, 1, 40, 1, .07, Math.PI*1.27)
  function flat(g, color, opacity=1) {
    const mesh = new T.Mesh(g, new T.MeshBasicMaterial({
      color, transparent: true, opacity, depthWrite: false, toneMapped: false, side: T.DoubleSide
    }))
    mesh.rotation.x = -Math.PI/2
    return mesh
  }
  function shadow(group, scale) {
    const o = flat(disc, 0x16132d, .24)
    o.scale.setScalar(scale)
    o.position.y = .067
    group.add(o)
    return o
  }
  function rune(color, size, shape=annulus) {
    const o = flat(shape, color)
    o.scale.setScalar(size)
    o.position.y = .055
    return o
  }
  function telegraph() {
    const root = new T.Group(), fill = rune(0xe91845, 1, disc), inner = rune(0xffb858, 1)
    root.add(fill, rune(warning, 1), inner)
    fill.material.opacity = .32
    inner.position.y = .077
    fill.position.y = .045
    scene.add(root)
    root.visible = false
    return { root, inner }
  }
  // Reuse bursts and expanding rings. No new materials or buffers in the combat loop.
  const pools = new Map()
  function pool(shape, count, shards=0) {
    const items = []
    for (let i = 0; i < count; i++) {
      const obj = shards ? new T.InstancedMesh(shape,
        new T.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false }), shards) :
        flat(shape, frost)
      if (shards) obj.frustumCulled = false
      obj.visible = false
      scene.add(obj)
      items.push({ obj, shards, age: 0, life: 0 })
    }
    pools.set(shape, items)
  }
  pool(annulus, 10)
  pool(arc, 4)
  pool(geo.gem, 10, 20)
  function add(shape, {x,z}, y, size, color, life, yaw=0, slope=0) {
    const slots = pools.get(shape)
    const slot = slots.find(o => !o.obj.visible) || slots.reduce((a,b) => a.age > b.age ? a : b)
    const obj = slot.obj
    obj.visible = true
    obj.position.set(x, y, z)
    obj.material.color.setHex(color)
    obj.material.opacity = 1
    obj.rotation.set(shape === geo.gem ? 0 : -Math.PI/2 + slope, yaw, 0, 'YXZ')
    slot.life = life
    slot.size = size
    slot.age = 0
  }
  const particle = new T.Object3D()
  function update(dt) {
    for (const pool of pools.values()) for (const entry of pool) {
      const { obj, size, life, shards } = entry
      if (!obj.visible) continue
      const u = (entry.age += dt) / life
      if (u >= 1) { obj.visible = false; continue }
      const r = size*(1-(1-u)**2)
      obj.material.opacity = 1-u*u
      if (!shards) {
        obj.scale.setScalar(r)
        obj.rotation.z += dt*1.28
      } else {
        for (let i = 0; i < shards; ++i) {
          const a = i*2.39996
          const rr = r*(.5+.12*(i%5))
          const width = size*.031*(1-u)
          particle.position.set(Math.sin(a)*rr, r*(.07+.16*(i%6)) - size*.59*u*u, Math.cos(a)*rr)
          particle.scale.set(width, width*3.8, width)
          particle.rotation.set(a, u, i+u)
          particle.updateMatrix()
          obj.setMatrixAt(i, particle.matrix)
        }
        obj.instanceMatrix.needsUpdate = true
      }
    }
  }
  return {
    update, shadow, telegraph, rune,
    clear(){
      for(const slots of pools.values())for(const {obj} of slots)obj.visible=false
    },
    burst: (p, y, r, color) => add(geo.gem, p, y, r, color, .57),
    pulse: (p, r, color, life=.51) => add(annulus, p, .09, r, color, life),
    cut: (p, yaw, step, r) => add(arc, p, 1, r, step===2 ? frost : amber, .25, yaw-.48, step===2 ? 0 : step===1 ? .24 : -.24)
  }
}

export function createAdventure(scene, callbacks = {}, save) {
  const { sound=()=>{}, toast=()=>{}, story=()=>{}, save:write=()=>{}, respawn=()=>{} } = callbacks
  const saved = save || {}
  const duel=!!callbacks.duel
  const field=createPattern(scene)
  const strike=createEchoStrike(scene)
  const arena={sound,field,duel,harm:damagePlayer}
  const art = sculptures()
  const fx = effects(scene, art.unit)
  const state = {
    level: integer(saved.level, 16, 1), xp: 0, points: 0,
    upgrades: { power: 0, vitality: 0, haste: 0 }, maxHp: 0, hp: 0,
    chapter: integer(saved.chapter, 5), runs: integer(saved.runs, 999999), fragments: 0,
    interact: '', objective: '', target: null, questTitle: '', enemy: null,
    riposte:0,counter:false,echo:false,lunges:0,echoes:0,parries:0,breaks:0,verdict:'',damage:0,cast:null,
    attack: 0, skill: 0, hurt: 0, skillCooldown: 0, markers: [],
    raceTime: 0, raceBest: integer(saved.raceBest, 60000), wave: 0, event: ''
  }
  let budget = state.level-1
  for (const id of Object.keys(statNames)) {
    state.upgrades[id] = integer(saved.upgrades?.[id], Math.min(5, budget))
    budget -= state.upgrades[id]
  }
  state.points = budget
  function stats() {
    state.maxHp = 100+(state.level-1)*10+state.upgrades.vitality*25
    state.skillDuration = 6-.5*state.upgrades.haste
    state.nextXp = 60+25*(state.level-1)
  }
  stats()
  state.xp = integer(saved.xp, state.nextXp-1)
  state.hp = Number.isFinite(saved.hp) ? clamp(Math.ceil(saved.hp), 1, state.maxHp) : state.maxHp
  let mask = integer(saved.shards, 63), raceIdx = -1, area = -1
  let quiet = 0, invulnerable = 0, comboTime = 0, combo = -1, queue = 0
  let attackDuration = .42, magicPending = false, attackPending = false, dodgeTime = 0
  let dirty = false
  const npcs = [mira, luth].map((point, i) => {
    const npc = createTraveler(Boolean(i)), {root} = npc
    root.position.set(point.x, 0, point.z)
    fx.shadow(root, .49)
    if (i) {
      const mark = fx.rune(amber, .105, art.unit.gem)
      mark.position.y = 2.14
      mark.scale.y *= 1.74
      mark.rotation.x = 0
      root.add(mark)
    }
    scene.add(root)
    return npc
  })
  const altars = shrines.map((p, i) => {
    const root = new T.Group(), stone = art.shrine.clone(), gem = art.shard.clone()
    root.position.set(p.x, 0, p.z)
    stone.rotation.y = [Math.PI/2, -Math.PI/2, Math.PI][i]
    root.add(stone, gem, fx.rune(amber, 1.57))
    fx.shadow(root, 1.52)
    scene.add(root)
    return root
  })
  const relics = shards.map((p, i) => {
    const gem = art.shard.clone()
    gem.position.set(p.x, 1.15, p.z)
    gem.visible = !(mask & 1<<i)
    if (!gem.visible) state.fragments++
    scene.add(gem)
    return gem
  })
  const note = new T.Group()
  note.visible = false
  const goldRing = fx.rune(amber, 1.22, art.unit.ring)
  goldRing.position.y = 1.28
  goldRing.rotation.x = 0
  note.add(goldRing, art.shard.clone(), fx.rune(amber, 1.9))
  scene.add(note)
  const foes = Array.from({length:4}, () => {
    const root = new T.Group(), body = new T.Group(), head = art.guardian.clone()
    const wings = [art.wing.clone(), art.wing.clone()]
    const halo = art.crown.clone()
    head.material = head.material.clone()
    for (let j = 0; j < 2; j++) {
      const sign = j ? 1 : -1
      wings[j].scale.x = sign
      wings[j].position.x = sign*.23
    }
    body.add(head, ...wings, halo)
    root.add(body)
    const shadow = fx.shadow(root, .68)
    root.visible = false
    scene.add(root)
    return {
      root, body, head, wings, halo, shadow, telegraph: fx.telegraph(), pos:root.position,
      hp:0, maxHp:0, name:'', boss:false, home:new T.Vector3(), stagger:0, timer:0, cast:0
    }
  })
  const active = f => f.hp > 0
  const reset = () => {
    field.clear()
    clearOpening()
    state.cast=null
    for (const f of foes) {
      f.hp = 0
      f.root.visible = f.telegraph.root.visible = false
    }
    area = -1
    state.wave = 0
    state.enemy = null
  }
  function begin(index, wave = 1) {
    reset()
    area = index
    state.wave = wave
    const center = shrines[index], count = index === 2 ? [0,3,1][wave] : index+2
    for (let i = 0; i < count; i++) {
      const boss = index===2 && wave===2
      const f = foes[boss?foes.length-1:i], a = i * TAU / count + Math.PI/5
      f.boss=boss
      const size = boss ? 2.26 : index===1 ? 1.16 : 1
      f.maxHp = f.hp = boss ? (duel?1320:540 + Math.min(20,state.runs)*100) :
        [84, 117, 141][index] + (index===2 ? Math.min(state.runs,20)*20 : 0)
      f.name = boss ? '失声者 · 暮钟' : ['风蚀灵', '镜潮灵', '沉钟守卫'][index]
      f.root.visible = true
      f.home.set(center.x+Math.sin(a)*(boss ? 0 : 5.4), 0, center.z+(index===2 ? 10 : 0)+Math.cos(a)*(boss ? 0 : 5.4))
      f.pos.copy(f.home)
      f.body.scale.setScalar(size)
      f.shadow.scale.setScalar(.65*size)
      f.halo.visible = boss
      f.timer = 1+i*.49
      f.stagger = f.cast = f.phase = 0
      f.offset = i*2.14
      f.body.position.y = size*1.18
      if(boss){
        f.origin??=new T.Vector3()
        f.move=''
        f.evade=f.breakTime=f.guard=f.flare=0
        f.root.rotation.y=Math.PI
        f.pose??=dressDusk(f)
        f.pose(0,0,measure(f))
        f.timer=duel?1.25:1
      }
    }
    if (index===2) altars[2].visible = false
    dirty = true
  }
  function serialize() {
    return {
      level:state.level, hp:state.hp, xp:state.xp, upgrades:{...state.upgrades},
      chapter:state.chapter, runs:state.runs, shards:mask, raceBest:state.raceBest,
      area, wave:state.wave
    }
  }
  if (saved.area >= 0 && Number.isInteger(saved.area) && saved.area <= 2 &&
      (saved.area===state.chapter-1 || saved.area===2 && state.chapter===5)) {
    begin(saved.area, saved.area===2 && saved.wave===2 ? 2 : 1)
  }
  function upgrade(id) {
    if (!Object.hasOwn(statNames,id) || state.upgrades[id] >= 5 || state.points < 1) return false
    state.points--
    state.upgrades[id]++
    stats()
    if (id==='vitality') state.hp += 25
    state.skillCooldown = Math.min(state.skillCooldown, state.skillDuration)
    sound('level')
    toast(statNames[id] + '提升至 ' + state.upgrades[id] + ' 级')
    write()
    return true
  }
  function gain(amount) {
    if (state.level >= 16) return
    state.xp += amount
    while (state.xp >= state.nextXp && state.level < 16) {
      state.xp -= state.nextXp
      state.level++
      state.points++
      stats()
      state.hp = state.maxHp
      sound('level')
      toast('达到 ' + state.level + ' 级 · 获得 1 点天赋')
    }
    if (state.level===16) state.xp = state.nextXp-1
    dirty = true
  }

  function tell(info) {
    sound('quest')
    story(info)
    dirty = true
  }
  function tale(p, title, ...lines) {
    tell({title,lines,x:p.x,z:p.z})
  }
  function cleared() {
    if(duel){
      state.verdict='victory'
      reset()
      const f=foes.at(-1)
      f.root.visible=true
      f.body.rotation.set(0,0,0)
      f.body.position.y=2.8
      f.head.material.emissive.setHex(0x330c10)
      fx.clear()
      story({title:'失声者 · 暮钟',finale:true,lines:['「原来，海风一直都在。」'],x:f.pos.x,z:f.pos.z})
      sound('liberate')
      return
    }
    if (area===2 && state.wave===1) {
      begin(2,2)
      state.skillCooldown = 0
      state.hp = state.maxHp
      tale(foes.at(-1).pos, '失声者 · 暮钟', '地底传来一声闷响。沉睡百年的守钟人，睁开了眼睛。', '「孩子，你怎么还在等我？」')
      return
    }
    const index = area, p = shrines[index]
    reset()
    state.skillCooldown = 0
    state.hp = state.maxHp
    if (index===0) {
      state.chapter = 2
      tale(p, '风息台', '风从空荡的钟腹穿过，吹出了一段摇篮曲。', '曲子断在最后一拍。东方的镜汐庭，传来了应和的潮声。')
    } else if (index===1) {
      state.chapter = 3
      tell(shoreStory)
    } else {
      altars[2].visible = true
      state.runs++
      if (state.chapter===3) {
        state.chapter = 4
        tale(p, '沉钟殿', '鎏金的面具裂开，里面只剩一封信。', '「弥拉，今天的风很好。去看看海吧。」')
      } else {
        toast('沉钟殿 · 第 ' + state.runs + ' 次通关')
        sound('quest')
      }
    }
    dirty = true
  }
  function closest(p) {
    let best = null, d = Infinity
    for (const f of foes) if (active(f)) {
      const r = distance(p, f.pos)
      if (r < d) { best = f; d = r }
    }
    return best
  }
  function impact(player, skill) {
    const p = player.position, nearest = closest(p)
    const counter=!skill&&state.counter
    const echo=skill&&state.echo
    const range = echo?24:counter?11.5:skill ? 9.6 : combo===2 ? 4.9 : 4.2
    const power = (1+state.upgrades.power*.18)*(1+(state.level-1)*.052)*(state.blessed?1.1:1)
    const damage = Math.round((counter?126:skill ? 73 : [22,27,41][combo])*power)
    if (nearest && distance(p, nearest.pos) < range+1) {
      player.rotation.y = Math.atan2(p.x-nearest.pos.x, p.z-nearest.pos.z)
    }
    if(echo){
      fx.pulse(p,2.24,frost,.36)
    }else if (skill) {
      fx.pulse(p, range, frost, .59)
      fx.pulse(p, range*.73, amber)
      fx.burst(p, .31, 3.76, frost)
    } else if(counter){
      fx.pulse(p,5.8,frost,.38)
      fx.cut(p,player.rotation.y,2,5.2)
      if(nearest)fx.burst(nearest.pos,2,3.39,amber)
    } else fx.cut(p, player.rotation.y, combo, range)
    let touched = false, slayed = false
    for (const f of foes) {
      if (!active(f)) continue
      const d = distance(p, f.pos)
      if (d > range + (f.boss ? .79 : 0)) continue
      const dot = (p.x-f.pos.x)*Math.sin(player.rotation.y) + (p.z-f.pos.z)*Math.cos(player.rotation.y)
      if (!skill && combo!==2 && dot < -.26*d) continue
      touched = true
      let amount=damage
      if(f.boss){
        if(f.breakTime>0)amount=Math.round(damage*1.65)
        else{
          f.guard+=echo?100:counter?75:skill?26:combo===2?22:9
          if(f.guard>=100){
            f.guard=f.cast=f.flare=0
            f.breakTime=2.25
            f.timer=.68
            state.breaks++
            field.clear()
            fx.burst(f.pos,2.65,3.4,frost)
            sound('shatter')
          }
        }
        if(counter||echo){
          if(echo)state.echoes++
          else state.lunges++
          strike.trigger(p,f.pos,!!f.breakTime)
        }
      }
      state.damage+=Math.min(f.hp,amount)
      f.hp = Math.max(0, f.hp - amount)
      f.stagger = skill ? .36 : .14
      if (skill && !f.boss) {
        f.cast = 0
        f.timer = .74
        f.telegraph.root.visible = false
      }
      fx.burst(f.pos, f.body.position.y, f.hp ? .87 : 2.13, skill ? frost : amber)
      if (!f.hp) {
        slayed = true
        f.root.visible = f.telegraph.root.visible = false
        if(!duel)gain(f.boss ? 177 : 28 + 8*area)
      }
    }
    if (slayed || touched) sound(slayed ? 'kill' : echo?'resonate':counter?'reversal':'hit')
    if (slayed && !foes.some(active)) cleared()
  }
  function damagePlayer(p, dmg, precise=false) {
    if(precise){
      state.parries++
      state.riposte=counterWindow
      queue=0
      state.skillCooldown=Math.max(0,state.skillCooldown-(state.resonant?3:1.5))
      invulnerable=.37
      fx.burst(p,1.1,1.95,frost)
      fx.pulse(p,3.3,amber,.46)
      sound('perfect')
      return
    }
    if (invulnerable > 0 || dodgeTime > 0) {
      if (dodgeTime > 0 && invulnerable <= 0 && !state.enemy?.boss) {
        state.skillCooldown = Math.max(0, state.skillCooldown-(state.resonant?3:1.5))
        fx.burst(p, 1, 1.28, frost)
        toast(state.resonant?'回风 · 冷却缩短 3 秒':'完美闪避 · 冷却缩短 1.5 秒')
        invulnerable = .35
      }
      return
    }
    state.hp = Math.max(0, Math.ceil(state.hp-dmg))
    state.hurt = .001
    quiet = 0
    invulnerable = .68
    sound('hurt')
    fx.burst(p, .96, .97, warning)
    if (state.hp) return
    if(duel){
      state.verdict='defeat'
      reset()
      return
    }
    reset()
    altars[2].visible = true
    state.hp = state.maxHp
    state.attack = state.skill = state.hurt = state.skillCooldown = 0
    queue = comboTime = 0
    attackPending = magicPending = false
    respawn()
    toast('已在主城苏醒 · 再次触碰祭坛可重启挑战')
    dirty = true
  }
  function foeTick(f, p, dt, t) {
    const dist = distance(f.pos,p)
    const a = Math.atan2(p.x-f.pos.x, p.z-f.pos.z)
    const enraged = f.boss && f.hp <= f.maxHp*.46
    const phase = f.offset + t*(enraged ? 7 : 4.5)
    const size = f.body.scale.x
    const windsUp = f.cast > 0
    f.stagger = Math.max(0,f.stagger-dt)
    f.body.position.y = size*(1.17+Math.sin(phase*.64)*.119) + (windsUp ? .21 : 0)
    f.body.rotation.z = Math.sin(phase*.44)*.11
    f.body.rotation.x = f.stagger ? -.24 : windsUp ? -.15 : .05
    f.wings[0].rotation.y = Math.sin(phase)*.71
    f.wings[1].rotation.y = -f.wings[0].rotation.y
    f.halo.rotation.z += dt*(enraged ? 1.4 : .49)
    f.head.material.emissive.setHex(f.stagger ? 0xffb061 : windsUp ? 0x641237 : enraged ? 0x491338 : 0x0c0215)
    if(f.boss){
      clockwork(f,dt,t,p,arena)
      if(!active(f))return
      state.cast=measure(f)
      f.pose(t,dt,state.cast)
      return
    }
    if (windsUp) {
      f.cast -= dt
      f.telegraph.inner.scale.setScalar(Math.max(.001,1-f.cast/f.duration))
      if (f.cast <= 0) {
        const aim = f.telegraph.root.position
        f.telegraph.root.visible = false
        f.timer = 1.52
        fx.pulse(aim, f.radius, warning, .31)
        fx.burst(aim, .12, f.radius*.72, warning)
        if (distance(aim,p) < f.radius) damagePlayer(p,11+area*2)
      }
      return
    }
    f.root.rotation.y = a
    if (f.stagger) return
    const ranged = area===1 && f.offset!==0
    const engage = ranged ? 12 : 2.68
    if (dist > engage-.62) {
      const speed = dt*(2.94+area*.38)
      f.pos.x += Math.sin(a)*speed
      f.pos.z += Math.cos(a)*speed
    }
    for (const other of foes) if (active(other) && other!==f) {
      const d = distance(other.pos,f.pos)
      if (d >= 1.94 || d < .0001) continue
      const push = dt*(1.94-d)*4/d
      f.pos.x += (f.pos.x-other.pos.x)*push
      f.pos.z += (f.pos.z-other.pos.z)*push
    }
    f.timer -= dt
    if (f.timer <= 0 && dist <= engage) {
      f.phase++
      f.radius = ranged ? 2.24 : 3.06
      f.cast = f.duration = .96
      const center = ranged ? p : f.pos
      f.telegraph.root.position.set(center.x,0,center.z)
      f.telegraph.root.scale.set(f.radius,1,f.radius)
      f.telegraph.inner.scale.setScalar(.01)
      f.telegraph.root.visible = true
    }
  }
  function combat(player, actions, dt, t) {
    const p = player.position
    strike.update(dt)
    invulnerable = Math.max(0,invulnerable-dt)
    dodgeTime = Math.max(0,dodgeTime-dt)
    comboTime = Math.max(0,comboTime-dt)
    queue = Math.max(0,queue-dt)
    state.skillCooldown = Math.max(0,state.skillCooldown-dt)
    state.riposte=Math.max(0,state.riposte-dt)
    if (actions.dodge && !dodgeTime) {
      const foe=foes.at(-1)
      if(active(foe)&&foe.boss&&foe.cast&&foe.cast<=.28&&inside(foe.move,foe.origin,foe.angle,actions.from||p)){
        foe.evade=t
      }
      dodgeTime = .45
      fx.pulse(p, 1.37, frost, .31)
      sound('dodge')
    }
    // A fresh press can cancel ordinary recovery. Holding a button across
    // the dodge must leave the choice open, even with a queued combo.
    const chooseSkill=!!state.riposte&&actions.skill
    const chooseBlade=!!state.riposte&&!chooseSkill&&(actions.attackPressed??actions.attack)
    const committed=(state.counter&&attackPending)||(state.echo&&magicPending)
    if (chooseBlade||chooseSkill) {
      state.riposte=state.attack=state.skill=queue=0
      attackPending=magicPending=false
      state.echo=state.counter=false
    }
    if (actions.attack&&!state.riposte&&!committed) queue = .24
    if (chooseSkill || (actions.skill && !state.skillCooldown && !committed)) {
      state.counter=false
      state.echo=!!chooseSkill
      state.skill = .001
      state.attack = queue = 0
      attackPending = false
      magicPending = true
      state.skillCooldown = state.skillDuration
      sound(chooseSkill?'attune':'skill')
    } else if (chooseBlade || (queue && !state.attack && !state.skill)) {
      queue = 0
      combo = comboTime ? (combo+1)%3 : 0
      state.counter=!!chooseBlade
      if(state.counter)combo=2
      state.combo = combo
      comboTime = 1.14
      attackDuration = combo===2 ? .57 : .39
      state.attack = .001
      attackPending = true
      sound('attack')
    }
    if ((state.counter&&attackPending)||(state.echo&&magicPending)) {
      const target=foes.at(-1).pos
      const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz)
      if (state.counter&&d>3.23&&d<14) {
        const step=Math.min(1,dt/Math.max(.001,(.31-state.attack)*attackDuration))
        const advance=(d-3.23)*step/d
        callbacks.walk?.(dx*advance,dz*advance)
      }
      player.rotation.y=Math.atan2(-dx,-dz)
    }
    if (state.hurt && (state.hurt+=dt/.36)>=1) state.hurt = 0
    if (state.attack) {
      state.attack += dt/attackDuration
      if (attackPending && state.attack >= .31) {
        attackPending = false
        impact(player,false)
      }
      if (state.attack >= 1){state.attack = 0;state.counter=false}
    }
    if (state.skill) {
      state.skill += dt/.82
      if (magicPending && state.skill >= .32) {
        magicPending = false
        impact(player,true)
      }
      if (state.skill >= 1){state.skill = 0;state.echo=false}
    }
    if (area >= 0 && distance(p, shrines[area]) > (area===2 ? 30 : 26)) {
      reset()
      if(duel){state.verdict='withdraw';return}
      altars[2].visible = true
      toast('已离开战场 · 触碰祭坛可重启挑战')
      dirty = true
    }
    for (const f of foes) if (active(f)) foeTick(f,p,dt,t)
    quiet += dt
    if (!duel && area < 0 && quiet > 3) state.hp = Math.min(state.maxHp,state.hp+dt*9)
  }

  function race(p, dt, t) {
    if (raceIdx < 0) return
    state.raceTime = Math.max(0, state.raceTime-dt)
    if (!state.raceTime) {
      raceIdx = -1
      note.visible = false
      toast('风停了 · 可回到阿洛身边重试')
      return
    }
    const next = notes[raceIdx]
    note.position.set(next.x,0,next.z)
    note.rotation.y = Math.atan2(p.x-next.x,p.z-next.z)
    note.children[1].position.y = 1.26 + .16*Math.sin(t*3)
    note.children[1].rotation.y = t*1.65
    if (distance(p,next) > 2.45) return
    fx.burst(next, 1.36, 1.32, amber)
    sound('quest')
    if (++raceIdx === notes.length) {
      const elapsed = Math.max(1,Math.round((45-state.raceTime)*1000))
      raceIdx = -1
      note.visible = false
      state.raceTime = 0
      const record = !state.raceBest || elapsed < state.raceBest
      gain(state.raceBest ? 20 : 70)
      if (record) state.raceBest = elapsed
      dirty = true
      toast((record ? '风信新纪录 · ' : '风信送达 · ') + (elapsed/1000).toFixed(2) + ' 秒')
    }
  }
  function interact(point) {
    if (point===luth) {
      raceIdx = 0
      state.raceTime = 45
      note.visible = true
      note.position.set(notes[0].x,0,notes[0].z)
      tale(luth,'邮差阿洛', '六封风信又被吹散了，四十五秒后它们就会消失。', '沿着金环把信追回来吧！最后一封交给我。')
    } else if (point===mira) {
      state.hp = state.maxHp
      if (state.chapter===0) {
        state.chapter = 1
        gain(12)
        tell(prologue)
      } else if (state.chapter===4) {
        state.chapter = 5
        gain(100)
        tell(homecoming)
      } else if (state.chapter===5) {
        tale(mira,'守钟人 · 弥拉', state.fragments===6 ? '六枚碎片合在一起，恰好是一张去海边的船票。' : '那些飘在风里的蓝色碎片，都藏着父亲的记忆。')
      } else tale(mira,'守钟人 · 弥拉', ['','西边的风息台，还在唱我儿时的歌。','东桥尽头的镜汐庭，藏着另一半歌谣。','南边沉钟殿的封印已经解开。'][state.chapter])
    } else if (point.type==='relic') {
      mask |= 1<<point.id
      relics[point.id].visible = false
      state.fragments++
      gain(state.fragments===6 ? 98 : 24)
      fx.burst(point,1.24,1.61,frost)
      tale(point,point.title + ' · ' + state.fragments + '/6', point.line)
    } else {
      const index = shrines.indexOf(point)
      if (index!==state.chapter-1 && !(state.chapter===5 && index===2)) {
        if (state.chapter > index+1) {
          state.hp = state.maxHp
          state.skillCooldown = 0
          fx.burst(point, 1, 1.87, frost)
          toast('回声庇佑 · 生命与技能已恢复')
          sound('level')
        } else {
          tale(point,point.name,'祭坛沉寂无声。',[
            '主城的弥拉在等待你的到来。',
            '西方的风才是唤醒镜中潮水的钥匙。',
            '先去东方的镜汐庭，找回另一半歌谣。'
          ][state.chapter])
        }
        return
      }
      begin(index)
      fx.pulse(point,6,amber)
      sound('quest')
      toast(['风蚀灵苏醒了', '镜潮灵正在聚集', '沉钟殿 · 第一波'][index])
    }
  }
  function guide(p) {
    let focus = null
    state.interact = ''
    state.markers.length = 0
    state.markers.push(mira,luth,...shrines)
    state.enemy = null
    state.questTitle = titles[state.chapter]
    state.target = state.chapter===0 || state.chapter===4 ? mira : shrines[Math.min(2,state.chapter-1)]
    state.objective = [
      '与守钟人弥拉交谈', '穿过西桥，唤醒风息台', '前往东岛，唤醒镜汐庭',
      '穿过南桥，进入沉钟殿', '将信交给弥拉', '再次挑战沉钟殿'
    ][state.chapter]
    state.event = ''
    if (raceIdx >= 0) {
      state.target = notes[raceIdx]
      state.markers.push(state.target)
      state.questTitle = '逐风送信'
      state.objective = '穿过金环 · '+raceIdx+'/6 · '+Math.ceil(state.raceTime)+' 秒'
      state.event = state.objective
    } else if (area >= 0) {
      const f = closest(p)
      state.enemy = { name:f.name, x:f.pos.x, z:f.pos.z, hp:f.hp, maxHp:f.maxHp, boss:f.boss, type:'enemy' }
      state.target = state.enemy
      for (const monster of foes) if (active(monster)) {
        state.markers.push({name:monster.name,x:monster.pos.x,z:monster.pos.z,type:'enemy'})
      }
      state.questTitle = shrines[area].name
      state.objective = f.boss ? '唤醒失声者 · 暮钟' : '击退'+f.name+' · 剩余 '+foes.filter(active).length
    } else if (distance(p,mira) <= 3.5) {
      focus = mira
      state.interact = state.chapter===4 ? '交还家书' : '与弥拉交谈'
    } else if (distance(p,luth) <= 3.3) {
      focus = luth
      state.interact = '逐风送信 · 45 秒'
    } else {
      const index = shrines.findIndex(a => distance(p,a) <= 4.25)
      if (index >= 0) {
        focus = shrines[index]
        if (focus===state.target) state.interact = state.chapter===5 ? '再战沉钟殿' : (state.chapter===3?'进入':'唤醒')+focus.name
        else state.interact = state.chapter > index+1 ? '接受回声庇佑' : '查看祭坛'
      }
    }
    for (const shard of shards) if (relics[shard.id].visible) {
      state.markers.push(shard)
      if (raceIdx < 0 && area < 0 && !focus && distance(p,shard) <= 2.81) {
        focus = shard
        state.interact = '拾取记忆碎片'
      }
    }
    return focus
  }
  function act(cut,t,dt,player) {
    if((cut?.prologue&&cut.replay)||cut?.ending){
      npcs[0].animate(cut,t,dt,cut.listener)
      return
    }
    for (const npc of npcs) npc.animate(cut,t,dt,player)
    const f=foes.at(-1)
    if(cut?.finale)f.pose(t,dt,{impact:Math.exp(-4*(t-cut.start))})
    else if(cut&&f.boss&&active(f))f.pose(t,dt,measure(f))
  }
  function update(dt,t,player,actions={}) {
    if(state.verdict)return
    const p = player.position
    dt = clamp(dt,0,.1)
    combat(player,actions,dt,t)
    race(p,dt,t)
    const focus = guide(p)
    if (!duel && actions.interact && focus) {
      interact(focus)
      guide(p)
    }
    act(null,t,dt,player)
    for (const a of altars) {
      a.children[1].position.y = 2+.09*Math.sin(t*2)
      a.children[1].rotation.y = t*1.28
    }
    for (const gem of relics) if (gem.visible) {
      gem.rotation.y = t*1.24
      gem.position.y = 1.1+.139*Math.sin(t*2.3+gem.position.x)
    }
    fx.update(dt)
    if (dirty) { dirty = false; write() }
  }
  guide({x:0,z:22})
  function clearOpening(){
    strike.clear()
    state.riposte=queue=0
    if(state.counter||state.echo){
      attackPending=magicPending=false
      state.attack=state.skill=0
      state.counter=state.echo=false
    }
  }
  function clearCombat() {
    clearOpening()
    state.hurt = state.skill = state.attack = state.skillCooldown = 0
    state.enemy = null
    invulnerable = comboTime = queue = dodgeTime = 0
    combo = -1
    attackPending = magicPending = false
  }
  function restartDuel(player){
    if(!duel||!state.verdict)return
    clearCombat()
    fx.clear()
    state.verdict=''
    state.hp=state.maxHp
    state.lunges=state.echoes=state.damage=state.parries=state.breaks=state.combo=0
    begin(2,2)
    guide(player.position)
  }
  return { update, serialize, state, upgrade, act, gain, clearCombat, restartDuel, createEffects: room => effects(room,art.unit) }
}
