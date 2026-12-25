// Synthesize the station's entire soundscape locally. Only start on user input.
export class StationAudio {
  unlock() {
    if (!window.AudioContext) return
    if (!this.ctx) {
      const c = this.ctx = new AudioContext()
      const limiter = c.createDynamicsCompressor()
      limiter.threshold.value = -14
      limiter.ratio.value = 10
      this.master = c.createGain()
      this.master.connect(limiter).connect(c.destination)
      this.room = c.createConvolver()
      this.room.buffer = this.noise(1.6, true)
      const wet = c.createGain()
      wet.gain.value = .28
      this.room.connect(wet).connect(this.master)
      this.hiss = this.noise(3)
      this.beds = [
        this.loop(53, 'sine'), this.loop(55.1, 'sine'), this.loop(108, 'triangle'),
        this.loop(235, 'noise'), this.loop(3200, 'noise'), this.loop(93, 'sawtooth'),
      ]
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
  }

  noise(seconds, decay = false) {
    const c = this.ctx
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (decay ? (1 - i / data.length) ** 4 : 1)
    }
    return buf
  }

  source(type, freq, end, time, length) {
    const c = this.ctx
    const noise = type === 'noise'
    const src = noise ? c.createBufferSource() : c.createOscillator()
    const out = noise ? c.createBiquadFilter() : src
    if (noise) {
      src.buffer = this.hiss
      src.loop = true
      out.type = 'bandpass'
      out.Q.value = .9
      src.connect(out)
    } else src.type = type
    out.frequency.setValueAtTime(freq, time)
    if (end) out.frequency.exponentialRampToValueAtTime(end, time + length)
    src.start(time)
    if (length) src.stop(time + length + .02)
    return out
  }

  loop(freq, type) {
    const gain = this.ctx.createGain()
    gain.gain.value = 0
    this.source(type, freq, 0, this.ctx.currentTime).connect(gain).connect(this.master)
    return gain.gain
  }

  sync(volume, scene, night) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const on = scene === 'play' && night.power > 0
    const gains = on
      ? [.16, .11, .045, .27, night.monitor ? .085 : .012, night.moth ** 5 * .067]
      : scene === 'menu' ? [.12, .1, .018, .17, .016, 0] : [0, 0, 0, 0, 0, 0]
    this.master.gain.setTargetAtTime(volume, t, .018)
    this.beds.forEach((param, i) => param.setTargetAtTime(gains[i], t, .13))
  }

  play(event, side) {
    if (!this.ctx) return
    const c = this.ctx
    const pan = side === 0 ? -.83 : side === 1 ? .83 : 0
    const sound = (type, hz, end, vol, duration, delay = 0, attack = .006) => {
      const t = c.currentTime + delay
      const env = c.createGain()
      env.gain.setValueAtTime(0, t)
      env.gain.linearRampToValueAtTime(vol, t + attack)
      env.gain.exponentialRampToValueAtTime(.0001, t + duration)
      const position = c.createStereoPanner()
      position.pan.value = pan
      this.source(type, hz, end, t, duration).connect(env).connect(position)
      position.connect(this.master)
      position.connect(this.room)
    }
    const tone = (...args) => sound('sine', ...args)
    const rustle = (...args) => sound('noise', ...args)
    const impact = (delay, strength) => {
      tone(170, 37, .7 * strength, .58, delay)
      rustle(850, 150, .68 * strength, .39, delay)
      for (const f of [407, 646, 1098, 1871]) tone(f, f * .97, .06 * strength, .53, delay)
    }
    switch (event) {
      case 'hover': tone(925, 585, .09, .068); break
      case 'switch':
      case 'select': rustle(3800, 460, .43, .145); tone(790, 320, .14, .11); break
      case 'monitor':
      case 'tune':
        rustle(7300, 720, .44, .37)
        tone(2460, 2220, .063, .17, .08)
        if (event === 'monitor') sound('triangle', 85, 295, .23, .36)
        break
      case 'close':
      case 'open':
        rustle(680, 180, .55, .57)
        sound('sawtooth', 61, event === 'open' ? 184 : 24, .12, .37)
        impact(.21, .73)
        break
      case 'steps': [0, .88, 1.72].forEach((d, i) => impact(d, .23 + i * .13)); break
      case 'knock': [0, .3, .56].forEach(d => impact(d, 1)); break
      case 'rattle': [.44, .6, .7].forEach(d => impact(d, .48)); break
      case 'clear': tone(410, 350, .17, .8); rustle(680, 90, .35, 1); break
      case 'reveal':
        sound('sawtooth', 147, 27, .22, 1)
        tone(65, 30, .84, 1.8)
        break
      case 'flutter':
      case 'screech':
        for (let i = 0; i < 15; i++) rustle(2600, 520, .19 + i * .019, .17, i * .082)
        sound('triangle', 470, event === 'screech' ? 2140 : 988, .14, 1.3, 0, .63)
        break
      case 'reset': tone(1175, 1175, .08, .32); tone(880, 880, .08, .39, .12); break
      case 'low': [0, .35].forEach(d => tone(780, 780, .2, .5, d)); break
      case 'blackout':
        impact(0, .85)
        sound('triangle', 310, 18, .37, 2.8)
        ;[0, 1, 2.2].forEach(d => tone(80, 39, .5, .5, 3 + d))
        break
      case 'start':
        impact(0, .74)
        rustle(160, 2700, .51, 1.8)
        tone(76, 29, .47, 2)
        break
      case 'scare':
        impact(0, 1)
        rustle(3200, 530, .94, 1.28, 0, .13)
        for (const f of [71, 138, 356, 369, 731]) {
          sound('sawtooth', f, f * 1.89, .12, .65, 0, .19)
          sound('sawtooth', f * 1.89, f * .28, .12, .79, .35)
        }
        break
      case 'ambient':
        if (Math.random() < .5) {
          rustle(320, 1600, .18, 3.6, 0, 1.2)
          tone(510, 501, .032, 3, 0, 1.18)
        } else {
          ;[784, 659, 622, 494].forEach((f, i) => {
            tone(f, f * .94, .048, 2.8, i * .58)
            tone(f * 2.01, f * 1.9, .013, 2, i * .58)
          })
        }
        break
      case 'hour': tone(392, 391, .23, 2.8); tone(587, 587, .09, 2.5, .15); break
      case 'dawn':
        ;[392, 494, 587, 784, 988, 1175].forEach((f, i) => {
          tone(f, f, .25, 3.5, i * .31)
          tone(f * 2.01, f * 2, .05, 3, i * .31)
        })
    }
  }
}
