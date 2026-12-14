// Each island has its own eight-bar path through a shared set of voicings.
// Notes are MIDI numbers, listed from the bass up.
const chords = [
  [38, 57, 62, 65, 76], [34, 53, 60, 62, 69], [41, 57, 60, 67, 72],
  [36, 55, 62, 64, 69], [43, 58, 62, 65, 69], [33, 52, 55, 60, 64],
  [38, 57, 62, 66, 76], [31, 55, 59, 62, 69], [40, 55, 59, 62, 69],
  [45, 57, 64, 71, 73], [35, 54, 62, 66, 73], [36, 55, 64, 71, 78],
  [33, 52, 61, 67, 70]
]
const score = [
  { bpm: 78, changes: [6, 7, 8, 6, 7, 3, 7, 6], motif: [2, 4, -1, 3, 2, -1, 1, -1] },
  { bpm: 92, changes: [0, 3, 2, 3, 1, 2, 4, 5], motif: [1, -1, 3, 2, -1, 4, 2, -1] },
  { bpm: 70, changes: [2, 3, 0, 1, 4, 2, 3, 0], motif: [4, -1, -1, 2, 3, -1, 4, 1] },
  { bpm: 66, changes: [0, 5, 1, 4, 0, 1, 4, 5], motif: [2, -1, -1, 1, -1, -1, 3, 2] },
  { bpm: 84, changes: [11, 7, 10, 6, 8, 11, 7, 9], motif: [1, 2, -1, 4, -1, 3, 2, -1] },
  { bpm: 64, changes: [10, 8, 7, 9, 10, 6, 8, 7], motif: [4, -1, -1, 3, -1, 1, -1, -1] },
  { bpm: 102, changes: [9, 10, 7, 6, 8, 7, 10, 9], motif: [2, -1, 1, 2, -1, 3, 4, -1] },
  { bpm: 88, changes: [7, 6, 9, 10, 7, 11, 8, 6], motif: [2, -1, -1, 4, 3, -1, 1, -1] },
  { bpm: 56, changes: [0, 1, 4, 5, 0, 2, 1, 12], motif: [2, -1, -1, 1, 3, -1, -1, -1] }
]
const guardian = { bpm: 112, changes: [0, 0, 1, 12, 4, 0, 1, 12], motif: [0, 1, 2, 0, 3, 2, 0, 1] }
const hz = midi => 440 * 2 ** ((midi - 69) / 12)
const level = 0.74
const cooldowns = { step: 0.12, click: 0.06, attack: 0.09, hit: 0.055, kill: 0.095, hurt: 0.12,
  takeoff: 0.45, soar: 0.32, align: 0.22, seal: 0.2, omen: 0.36, sunburst: 0.27, liberate: 2.8 }

export function createSound() {
  let ctx, master, music, effects, noise, bowed, reed, brass, organ, choir
  let enabled = true, paused = false, attempted = false, sleepTimer
  let island = 0, danger = false, pulse = 0, next = 0, variation = 0
  let air, harmony, shower
  const last = Object.create(null)

  function gain(target, amount) {
    const node = ctx.createGain()
    node.gain.value = amount
    node.connect(target)
    return node
  }

  function setup() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!Audio) return
    ctx = new Audio({ latencyHint: 'interactive' })
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -12
    limiter.knee.value = 8
    limiter.ratio.value = 7
    limiter.attack.value = 0.004
    limiter.release.value = 0.17
    limiter.connect(ctx.destination)
    master = gain(limiter, 0)
    music = gain(master, 0.82)
    effects = gain(master, 1)

    // A small stereo hall shared by all voices. Random reflections decay into a diffuse tail.
    const room = ctx.createConvolver()
    const ir = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.36), ctx.sampleRate)
    const random = () => Math.random() * 2 - 1
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch)
      let low = 0
      for (let i = Math.floor(ctx.sampleRate * 0.022); i < data.length; i++) {
        low += (random() - low) * 0.36
        data[i] = low * (1 - i / data.length) ** 3
      }
    }
    room.buffer = ir
    room.connect(master)
    music.connect(gain(room, 0.39))
    effects.connect(gain(room, 0.17))

    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const track = noise.getChannelData(0)
    for (let i = 0; i < track.length; i++) track[i] = random()
    const wave = overtones => ctx.createPeriodicWave(new Float32Array(overtones.length), new Float32Array(overtones))
    bowed = wave([0, 1, 0.46, 0.23, 0.18, 0.13, 0.07, 0.05, 0.04, 0.03, 0.02])
    reed = wave([0, 1, 0.13, 0.3, 0.07, 0.11, 0.025, 0.03])
    brass = wave([0, 0.65, 0.8, 1, 0.5, 0.26, 0.1, 0.06])
    organ = wave([0, 1, 0.63, 0.2, 0.37, 0.05, 0.14, 0.02, 0.105, 0, 0.033, 0, 0.04])
    choir = wave([0, 0.77, 0.47, 1, 0.51, 0.18, 0.09, 0.045, 0.06, 0.1, 0.12, 0.071, 0.025])
  }

  function sync() {
    if (!ctx) return
    clearTimeout(sleepTimer)
    const live = enabled && !paused
    master.gain.setTargetAtTime(live ? level : 0, ctx.currentTime, 0.013)
    if (live) {
      if (ctx.state !== 'running') ctx.resume().catch(() => {})
    } else {
      stopShower(ctx.currentTime, 0.075)
      sleepTimer = setTimeout(() => {
        if (paused || !enabled) ctx.suspend().catch(() => {})
      }, 90)
    }
  }

  function unlock() {
    attempted = true
    if (!enabled || paused) return
    if (!ctx) {
      try { setup() }
      catch {
        ctx?.close().catch(() => {})
        ctx = null
        return
      }
      sync()
    } else if (ctx.state !== 'running') {
      sync()
    }
  }

  function setEnabled(value) {
    enabled = Boolean(value)
    if (enabled && attempted && !ctx) unlock()
    else sync()
  }

  function suspend(value) {
    if (paused === Boolean(value)) return
    paused = Boolean(value)
    sync()
  }

  function voice(src, bus, time, length, volume, attack, pan, hold = 0) {
    const out = gain(bus, 0)
    const env = out.gain
    env.setValueAtTime(0, time)
    env.linearRampToValueAtTime(volume, time + attack)
    if (hold) env.linearRampToValueAtTime(volume * 0.78, time + attack + hold)
    env.exponentialRampToValueAtTime(0.00001, time + length)
    env.linearRampToValueAtTime(0, time + length + 0.008)
    if (pan && ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner()
      panner.pan.value = pan
      src.connect(panner)
      panner.connect(out)
    } else src.connect(out)
  }

  function note(bus, time, frequency, volume, length, shape = 'sine', attack = 0.008, pan = 0, end = 0, hold = 0) {
    const osc = ctx.createOscillator()
    if (typeof shape === 'string') osc.type = shape
    else osc.setPeriodicWave(shape)
    osc.frequency.setValueAtTime(frequency, time)
    if (end) osc.frequency.exponentialRampToValueAtTime(end, time + length * 0.73)
    voice(osc, bus, time, length, volume, attack, pan, hold)
    osc.start(time)
    osc.stop(time + length + 0.012)
  }

  function wind(bus, time, start, end, volume, length, attack, pan = 0, resonance = 0.7) {
    const source = ctx.createBufferSource()
    source.buffer = noise
    source.loop = length > 1.2
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = resonance
    filter.frequency.setValueAtTime(start, time)
    filter.frequency.exponentialRampToValueAtTime(end, time + length)
    source.connect(filter)
    voice(filter, bus, time, length, volume, attack, pan)
    source.start(time, Math.random() * 0.75)
    source.stop(time + length + 0.012)
  }

  function bell(bus, time, pitch, volume, length, pan = 0) {
    const f = hz(pitch)
    note(bus, time, f, volume, length, 'sine', 0.006, pan)
    note(bus, time, f * 2.007, volume * 0.34, length * 0.48, 'sine', 0.003, pan)
    note(bus, time, f * 3.98, volume * 0.115, length * 0.24, 'sine', 0.002, pan)
  }

  // Cathedral bells carry a hum below the strike and an inharmonic minor third.
  function toll(bus, time, pitch, volume) {
    const f = hz(pitch)
    note(bus, time, f * 0.499, volume * 0.55, 5.4, 'sine', 0.041)
    note(bus, time, f, volume, 4.8, 'sine', 0.005, -0.16)
    note(bus, time, f * 1.19, volume * 0.41, 2.1, 'sine', 0.007, 0.3)
    note(bus, time, f * 2.013, volume * 0.52, 2.75, 'sine', 0.003, 0.16)
    note(bus, time, f * 3.77, volume * 0.19, 0.7, 'sine', 0.002, -0.28)
    wind(bus, time, 3500, 520, volume * 0.56, 0.17, 0.003)
  }

  function chorus(bus, time, pitch, volume, length) {
    const f = hz(pitch)
    note(bus, time, f * 0.988, volume, length, choir, 0.24, -0.52, f * 1.004, length * 0.49)
    note(bus, time + 0.043, f * 1.009, volume * 0.87, length, choir, 0.32, 0.58, f * 0.996, length * 0.47)
  }

  // One filtered loop for the slipstream. Audio-clock smoothing bridges frame drops.
  function slipstream(now, flight, speed) {
    if (flight <= 0.001) {
      if (air) {
        air.out.gain.setTargetAtTime(0, now, 0.055)
        air.source.stop(now + 0.36)
        air = null
      }
      return
    }
    if (!air) {
      const source = ctx.createBufferSource()
      const filter = ctx.createBiquadFilter()
      const out = gain(master, 0)
      source.buffer = noise
      source.loop = true
      filter.type = 'bandpass'
      filter.Q.value = 0.6
      source.connect(filter)
      filter.connect(out)
      source.start(now)
      air = { source, filter, out, refresh: 0 }
    }
    if (now < air.refresh) return
    air.refresh = now + 0.075
    const drift = 1 + 0.09 * Math.sin(now * 1.8) + 0.05 * Math.sin(now * 4.7)
    air.filter.frequency.setTargetAtTime((330 + 990 * speed * speed) * drift, now, 0.11)
    air.out.gain.setTargetAtTime(flight * (0.058 + 0.097 * speed) * drift, now, 0.095)
  }

  function stopShower(now, fade = 0.24) {
    if (!shower) return
    shower.bus.gain.setTargetAtTime(0, now, fade / 6)
    for (const source of shower.sources) source.stop(now + fade)
    shower = null
  }

  function rainfall(now, amount) {
    if (!(amount > 0.001)) return stopShower(now)
    if (!shower) {
      // Independent offsets and playback rates keep the distant rain diffuse.
      const bus = gain(master, 0)
      const sources = [-1, 1].map(side => {
        const source = ctx.createBufferSource()
        source.buffer = noise
        source.loop = true
        source.playbackRate.value = 0.91 + side * 0.073
        const filter = ctx.createBiquadFilter()
        filter.type = 'bandpass'
        filter.frequency.value = 1840 + side * 270
        filter.Q.value = 0.63
        source.connect(filter)
        if (ctx.createStereoPanner) {
          const pan = ctx.createStereoPanner()
          pan.pan.value = side * 0.73
          filter.connect(pan)
          pan.connect(bus)
        } else filter.connect(bus)
        source.start(now, Math.random() * 1.8)
        return source
      })
      shower = { bus, sources, refresh: 0, drop: now }
    }
    if (now >= shower.refresh) {
      const gust = 1 + 0.08 * Math.sin(now * 1.12) + 0.045 * Math.sin(now * 3.1)
      shower.bus.gain.setTargetAtTime(0.092 * amount * gust, now, 0.115)
      shower.refresh = now + 0.085
    }
    // Only schedule the next splash. A stalled frame should never produce a burst.
    if (now >= shower.drop) {
      const side = Math.random() * 1.8 - 0.9
      const pitch = 1100 + Math.random() * 4300
      wind(shower.bus, now, pitch, pitch * 0.57, 0.7 + Math.random(), 0.05 + Math.random() * 0.06, 0.002, side, 2.4)
      if (pitch < 2100) note(shower.bus, now + 0.003, pitch * 0.54, 0.23, 0.074, 'sine', 0.002, side, pitch * 0.88)
      shower.drop = now + (0.32 + Math.random() * 1.36) / (3 + 12 * amount)
    }
  }

  function cathedral(time, eighth, bar, index, chord, part) {
    const duration = eighth * 8
    if (index === 0) {
      note(music, time, hz(chord[0]), 0.135, duration + 1.4, organ, 0.085, 0, 0, duration * 0.82)
      note(music, time, hz(chord[1]), 0.053, duration + 1, organ, 0.12, 0.26, 0, duration * 0.73)
      chorus(music, time, chord[3], 0.049, duration + 0.86)
      if (bar % 4 === 0) toll(music, time, chord[0] + 12, 0.08)
    }
    if (!danger) {
      if (part > 0) note(music, time, hz(chord[part] + 12), 0.053, 2.05, organ, 0.12, -0.29, 0, 0.39)
      if (index === 4 && bar % 2) chorus(music, time, chord[2], 0.037, 2.67)
      return
    }
    // A 3+3+2 ostinato under the sustained pipe and choral lines.
    const accent = index === 0 || index === 3 || index === 6
    note(music, time, hz(chord[part]), accent ? 0.128 : 0.066, eighth * 1.9, accent ? brass : bowed, 0.024, 0, 0, 0.055)
    if (accent) {
      note(music, time, index ? 127 : 174, 0.21, 0.63, 'sine', 0.005, 0, index ? 52 : 33)
      wind(music, time, 1320, 200, 0.148, 0.29, 0.004, index === 3 ? -0.3 : 0.3)
    }
    if (index === 3) chorus(music, time, chord[2], 0.043, 1.51)
  }

  function beat(time, eighth, area) {
    const bar = Math.floor(pulse / 8)
    const index = pulse % 8
    // Keep the new melody in tune with the strings still ringing through a crossing.
    if (index === 0) harmony = chords[area.changes[bar % 8]]
    const chord = harmony
    pulse = (pulse + 1) % 128
    if (island === 8) return cathedral(time, eighth, bar, index, chord, area.motif[index])
    const minor = island === 3
    const pan = bar % 2 ? -0.36 : 0.36
    if (index === 0) {
      const duration = eighth * 8
      const bass = hz(chord[0])
      note(music, time, bass, 0.097, duration + 1.7, bowed, 0.24, 0, bass * 1.002, duration * 0.68)
      for (let i = 1; i <= 3; i++) {
        const f = hz(chord[i])
        note(music, time, f * 0.998, 0.047, duration + 1.9, bowed, 0.47, (i - 2) * 0.63, f * 1.002, duration * 0.6)
        note(music, time, f * 1.004, 0.027, duration + 1.8, reed, 0.76, (2 - i) * 0.52, f * 0.997, duration * 0.48)
      }
      wind(music, time, minor ? 260 : 520, island === 1 ? 1700 : 860, 0.047, duration + 2.3, duration * 0.58, pan)
      if (bar % 4 === 0) bell(music, time, chord[2] - (minor ? 12 : 0), 0.07, 4.8, -pan)
    }
    if (danger) {
      const strong = index === 0 || index === 4
      if (strong || index === 3 || index === 6) {
        note(music, time, strong ? 154 : 185, strong ? 0.21 : 0.11, 0.47, 'sine', 0.004, 0, strong ? 36 : 58)
        wind(music, time, 980, 220, 0.14, 0.26, 0.003, -pan)
      }
      const pitch = chord[[0, 1, 0, 2, 0, 1, 3, 1][index]]
      note(music, time, hz(pitch), strong ? 0.093 : 0.062, eighth * 1.57, brass, 0.03, pan)
      if (index === 0 || index === 5) note(music, time, hz(chord[3]), 0.04, eighth * 3, reed, 0.08, -pan)
    } else {
      let part = area.motif[(index + ((bar & 2) ? 2 : 0)) % 8]
      if (part > 0 && (bar % 4 !== 3 || index < 4)) {
        if (bar >= 8 && part === 4) part = 2
        const pitch = chord[part] - (minor ? 12 : 0)
        if (island === 4) {
          bell(music, time, pitch + (part < 3 ? 12 : 0), 0.044, 2.1, index % 2 ? -pan : pan)
        } else if (island === 5) {
          const f = hz(pitch + 12)
          note(music, time, f * 0.99, 0.049, 2.36, 'sine', 0.21, pan, f, 0.43)
          note(music, time, f * 2.004, 0.013, 1.45, 'sine', 0.13, -pan)
        } else if (island === 6) {
          note(music, time, hz(pitch), 0.046, 1.15, brass, 0.075, pan, 0, 0.12)
        } else if (island === 7) {
          const f = hz(pitch)
          note(music, time, f * 0.982, 0.061, 2.12, reed, 0.17, -pan, f, 0.46)
        } else if (island === 2 || index % 2 === 1) {
          bell(music, time, pitch + (island === 2 && part < 4 ? 12 : 0), 0.047, 1.92, pan)
        } else {
          const f = hz(pitch)
          note(music, time, f * 0.993, 0.056, 1.82, reed, 0.09, -pan, f * 1.003, 0.26)
        }
      }
    }
  }

  // Follow the audio clock. A slow render frame must never replay a backlog of notes.
  function update(dt, zone, battle, flight = 0, speed = 0, rain = 0) {
    if (zone === 8 && (island !== 8 || Boolean(battle) !== danger)) pulse = 0
    island = score[zone] ? zone : 0
    danger = Boolean(battle)
    if (!ctx || paused || !enabled || ctx.state !== 'running') return
    const now = ctx.currentTime
    if (air || flight > 0.001) slipstream(now, flight, speed)
    if (shower || rain > 0.001) rainfall(now, Math.min(1, rain))
    if (next < now) next = now + 0.012
    if (next < now + 0.14) {
      const area = island === 8 && danger ? guardian : score[island]
      const eighth = 30 / (danger && island !== 8 ? 128 : area.bpm)
      beat(next, eighth, area)
      next += eighth
    }
  }

  function play(name) {
    if (!ctx || paused || !enabled) return
    const t = ctx.currentTime + 0.004
    if (t - last[name] < (cooldowns[name] || 0.05)) return
    last[name] = t
    const shift = 0.94 + Math.random() * 0.12
    const pan = variation++ % 2 ? -0.26 : 0.26
    const fx = effects
    switch (name) {
      case 'note0':
      case 'note1':
      case 'note2': {
        const i=Number(name[4]),pitch=[62,66,69][i]
        bell(fx,t,pitch,.17,1.55,(i-1)*.39)
        bell(fx,t+.023,pitch+12,.036,1.89,(i-1)*.39)
        music.gain.cancelScheduledValues(t)
        music.gain.setTargetAtTime(.18,t,.027)
        music.gain.setTargetAtTime(.82,t+.77,.31)
        break
      }
      case 'paper':
        wind(fx,t,1150,5100,.055,.34,.061,-.25,1.15)
        wind(fx,t+.17,3700,1770,.067,.49,.096,.23,1.32)
        break
      case 'belfry':
      case 'answer': {
        const far=name==='answer'
        const pitch=far?57:50
        const f=hz(pitch)
        toll(fx,t,pitch,far?.115:.19)
        note(fx,t,f*.498,.107,3.2,'sine',.046,far?.25:-.2)
        note(fx,t+.012,f*1.003,.078,2.52,'sine',.02,far?-.34:.29)
        wind(fx,t,3300,265,.09,.57,.008,0,1.25)
        bell(fx,t+.23,pitch+24,.038,1.65,-.73)
        bell(fx,t+.41,pitch+31,.028,1.26,.72)
        music.gain.cancelScheduledValues(t)
        music.gain.setTargetAtTime(.17,t,.05)
        music.gain.setTargetAtTime(.82,t+1.65,.5)
        break
      }
      case 'promise':
        chorus(fx,t,62,.058,2.17)
        bell(fx,t+.14,81,.045,2,-.24)
        break
      case 'perfect':
        wind(fx,t,3100,240,.16,.46,.006,-pan)
        bell(fx,t,88,.116,1.03,-pan)
        bell(fx,t+.054,95,.057,1.16,pan)
        break
      case 'attune':
        wind(fx,t,420,4800,.12,.27,.16,-pan)
        bell(fx,t,76,.077,.45,-pan)
        bell(fx,t+.082,83,.054,.4,pan)
        break
      case 'resonate':
        note(fx,t,196,.118,.55,organ,.004,0,52,.35)
        for(let i=0;i<3;i++)bell(fx,t+.069*i,[74,81,90][i],.066-.012*i,.94+i*.22,(i-1)*.62)
        break
      case 'tell':
        note(fx,t,124,.083,.69,brass,.08,pan,311,.37)
        wind(fx,t,318,2300,.075,.71,.23,pan)
        break
      case 'crash':
        wind(fx,t,2210,120,.23,.77,.003)
        note(fx,t,136,.19,.51,organ,.003,0,38,.38)
        break
      case 'shatter':
      case 'reversal':
        wind(fx,t,4500,146,.21,.66,.002)
        toll(fx,t,55,.153)
        bell(fx,t+.031,81,.088,.81,-pan)
        if(name==='shatter')bell(fx,t+.078,88,.082,1.53,pan)
        break
      case 'visitor':
        wind(fx,t,2460,344,.21,1.73,.47,.37,1.2)
        wind(fx,t+.27,830,124,.32,1.94,.36,-.46,1)
        note(fx,t,330,.071,1.28,'sine',.17,.36,266,.11)
        note(fx,t+.085,494,.048,1.64,'sine',.24,.14,402,.18)
        note(fx,t+.19,164,.082,2.18,'sine',.31,-.37,131,.09)
        bell(fx,t+.59,86,.037,1.89,-.59)
        break
      case 'shell':
        wind(fx,t,1900,480,.067,.18,.006,.12)
        note(fx,t,410,.108,.11,brass,.002,.11,96)
        bell(fx,t+.019,88,.041,.79,.12)
        break
      case 'roll':
        wind(fx,t,345,1720,.063,1.4,.27,.25,1.16)
        break
      case 'seal':
        toll(fx, t, 62, 0.117)
        bell(fx, t + 0.17, 81, 0.066, 1.87, pan)
        break
      case 'omen':
        wind(fx, t, 490, 3200, 0.17, 0.92, 0.56, 0, 1.5)
        note(fx, t, 220, 0.127, 0.86, brass, 0.045, -pan, 294, 0.36)
        note(fx, t + 0.16, 311, 0.091, 0.68, brass, 0.062, pan, 445, 0.32)
        break
      case 'sunburst':
        note(fx, t, 165, 0.325, 1.13, organ, 0.004, 0, 28)
        wind(fx, t, 4100, 125, 0.36, 0.99, 0.006)
        wind(fx, t + 0.061, 2300, 225, 0.17, 1.24, 0.03, -pan)
        bell(fx, t + 0.083, 74, 0.057, 1.32, pan)
        break
      case 'liberate':
        // Leave the final D major cadence exposed before the next bar.
        next = t + 3.1
        pulse = 0
        toll(fx, t, 50, 0.143)
        note(fx, t + 0.23, hz(38), 0.14, 4.36, organ, 0.28, 0, 0, 1.53)
        chorus(fx, t + 0.24, 57, 0.072, 3.8)
        chorus(fx, t + 0.48, 66, 0.062, 3.45)
        bell(fx, t + 0.63, 74, 0.079, 3.11, 0.32)
        break
      case 'takeoff':
        wind(fx, t, 260, 2400, 0.26, 0.97, 0.19, -pan)
        note(fx, t, 110, 0.127, 0.86, bowed, 0.065, 0, 220)
        bell(fx, t + 0.18, 76, 0.074, 1.45, pan)
        break
      case 'soar':
        wind(fx, t, 430, 3400, 0.18, 0.63, 0.14, pan)
        wind(fx, t + 0.12, 2400, 530, 0.13, 0.6, 0.072, -pan)
        break
      case 'align':
        bell(fx, t, 74, 0.083, 1.42, -pan)
        bell(fx, t + 0.085, 81, 0.078, 1.24, pan)
        bell(fx, t + 0.17, 86, 0.068, 1.7)
        break
      case 'step':
        wind(fx, t, 1450 * shift, 360, 0.073, 0.13, 0.006, pan)
        note(fx, t, 138 * shift, 0.052, 0.154, 'sine', 0.005, pan, 66)
        break
      case 'jump':
      case 'dodge':
        wind(fx, t, 420, name === 'jump' ? 1400 : 3700, 0.18, 0.49, 0.083, pan)
        if (name === 'dodge') note(fx, t, 356, 0.066, 0.36, reed, 0.052, -pan, 97)
        break
      case 'land':
        note(fx, t, 170, 0.155, 0.29, 'sine', 0.005, 0, 51)
        wind(fx, t, 1250, 194, 0.14, 0.32, 0.006)
        break
      case 'attack':
        wind(fx, t, 710, 5200, 0.25, 0.25, 0.074, pan)
        note(fx, t, 390 * shift, 0.105, 0.34, 'triangle', 0.044, -pan, 75)
        bell(fx, t + 0.057, 81, 0.052, 0.43, -pan)
        break
      case 'skill':
        wind(fx, t, 290, 6100, 0.31, 0.89, 0.24, 0, 1.3)
        note(fx, t + 0.18, 182, 0.26, 1.13, 'sine', 0.012, 0, 33)
        ;[62, 69, 74, 81, 86].forEach((n, i) => bell(fx, t + i * 0.047, n, 0.08, 1.19, i * 0.3 - 0.6))
        break
      case 'hit':
        note(fx, t, 298 * shift, 0.19, 0.214, 'triangle', 0.003, pan, 69)
        wind(fx, t, 2900, 320, 0.21, 0.19, 0.003, pan)
        break
      case 'hurt':
        note(fx, t, 158, 0.28, 0.56, brass, 0.007, 0, 49)
        wind(fx, t, 1260, 170, 0.28, 0.53, 0.007)
        break
      case 'kill':
        wind(fx, t, 2800, 290, 0.17, 0.77, 0.023, pan)
        bell(fx, t + 0.025, 74, 0.092, 1.13, -pan)
        bell(fx, t + 0.094, 81, 0.074, 0.92, pan)
        break
      case 'quest':
      case 'level':
      case 'story': {
        const theme = name === 'level' ? [62, 69, 74, 78, 81] : name === 'quest' ? [69, 76, 81] : [50, 57, 64]
        theme.forEach((n, i) => bell(fx, t + i * 0.123, n, 0.106, 2.56, (i - 2) * 0.17))
        break
      }
      case 'click':
        bell(fx, t, 78, 0.067, 0.22)
        break
    }
    if (name === 'hurt' || name === 'skill' || name === 'story' ||
        name === 'omen' || name === 'sunburst' || name === 'liberate') {
      const release = name === 'liberate' ? 2.5 : name === 'story' ? 1.4 : name === 'omen' ? 0.73 : 0.31
      music.gain.cancelScheduledValues(t)
      music.gain.setTargetAtTime(0.36, t, 0.034)
      music.gain.setTargetAtTime(0.82, t + release, 0.39)
    }
  }

  return { unlock, setEnabled, play, update, suspend, get running(){return ctx?.state==='running'} }
}
