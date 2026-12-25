export const HOUR = 45
export const DAWN = 6 * HOUR
export const rooms = ['Soundstage', 'Tape vault', 'West hall', 'East hall']

// All timers run on the shift clock. Pausing or hiding the tab stops every threat.
export class Night {
  constructor(emit = () => {}, random = Math.random) {
    this.emit = emit
    this.random = random
    this.time = 0
    this.power = 100
    this.blackout = 0
    this.result = null
    this.doors = [false, false]
    this.lamps = [0, 0]
    this.monitor = false
    this.camera = 0
    this.moth = 0
    this.sol = 'stage'
    this.side = 0
    this.moveAt = 13 + random() * 4
    this.ambientAt = 7
    this.rebound = false
  }

  get hour() { return Math.floor(this.time / HOUR) }

  get solCamera() {
    if (this.sol === 'stage') return 0
    if (this.sol === 'hall') return 2 + this.side
    return -1
  }

  get drain() {
    return .206 + this.doors.filter(Boolean).length * .54
      + this.lamps.filter(Boolean).length * .26 + (this.monitor ? .16 : 0)
  }

  control(action, index) {
    if (this.result || !this.power) return
    if (action === 'monitor') {
      this.monitor = !this.monitor
      this.lamps.fill(0)
      this.emit('monitor')
    } else if (action === 'camera' && this.monitor && this.camera !== index) {
      this.camera = index
      this.emit('tune')
    } else if (action === 'lamp' && !this.monitor && !this.doors[index]) {
      this.lamps[index] = this.lamps[index] ? 0 : this.time + 2.6
      this.emit('switch', index)
      if (this.sol === 'door' && this.side === index && !this.stunned && this.lamps[index]) {
        this.stunned = true
        this.moveAt += 1.8
        this.emit('reveal', index)
      }
    } else if (action === 'door' && !this.monitor) {
      this.doors[index] = !this.doors[index]
      this.lamps[index] = 0
      this.emit(this.doors[index] ? 'close' : 'open', index)
    }
  }

  // A shut door must hold through the impact, not just the first knock.
  updateSol() {
    const { time, hour, side } = this
    if (this.sol === 'door' && this.doors[side]) {
      this.sol = 'blocked'
      this.moveAt = time + 1.4
      this.emit('rattle', side)
    } else if (this.sol === 'blocked' && !this.doors[side]) {
      this.sol = 'door'
      this.moveAt = time + .85
      this.emit('knock', side)
    }
    if (time < this.moveAt) return
    switch (this.sol) {
      case 'stage':
        this.side = this.random() < .5 ? 0 : 1
        this.sol = 'hall'
        this.moveAt = time + 7.5 - hour * .71 + this.random() * 3
        this.emit('steps', hour < 2 ? this.side : undefined)
        break
      case 'hall':
        this.sol = 'door'
        this.stunned = false
        this.moveAt = time + 5.6 - hour * .34
        // The stereo relay fails at 2 AM. Track Sol visually after that.
        this.emit('knock', hour < 2 ? side : undefined)
        break
      case 'door':
        this.result = 'sol'
        break
      case 'blocked':
        this.emit('clear', side)
        // Late in the night Sol can cross the studio instead of returning to set.
        this.rebound = !this.rebound && hour >= 3 && this.random() < .42
        if (this.rebound) {
          this.sol = 'hall'
          this.side = 1 - side
          this.moveAt = time + 4.8
        } else {
          this.sol = 'stage'
          this.moveAt = time + 13 - hour * 1.55 + this.random() * 5
        }
    }
  }

  tick(dt) {
    if (this.result) return
    const hour = this.hour
    this.time += dt
    if (this.time >= DAWN) {
      this.result = 'dawn'
      return
    }
    if (hour !== this.hour) this.emit('hour')
    if (!this.power) {
      if (this.time >= this.blackout) this.result = 'power'
      return
    }

    this.lamps.forEach((until, i) => {
      if (until && until <= this.time) this.lamps[i] = 0
    })
    const power = this.power
    this.power = Math.max(0, power - this.drain * dt)
    if (!this.power) {
      this.doors.fill(false)
      this.lamps.fill(0)
      this.monitor = false
      this.blackout = this.time + 7 + this.random() * 5
      this.emit('blackout')
      return
    }
    if (power > 15 && this.power <= 15) this.emit('low')
    if (this.time >= this.ambientAt) {
      this.emit('ambient', this.random() < .5 ? 0 : 1)
      this.ambientAt = this.time + 8 + this.random() * 12
    }

    const before = this.moth
    if (this.monitor && this.camera === 1) {
      this.moth = Math.max(0, before - dt * .32)
      if (before > 0 && !this.moth) this.emit('reset')
    } else if (this.time > 18) {
      this.moth += dt / (36 - this.hour * 3.7)
      if (before < .65 && this.moth >= .65) this.emit('flutter')
      if (before < .86 && this.moth >= .86) this.emit('screech')
      if (this.moth >= 1) this.result = 'moth'
    }
    if (this.monitor && this.camera === this.solCamera) this.moveAt += dt * .5
    if (!this.result) this.updateSol()
  }
}
