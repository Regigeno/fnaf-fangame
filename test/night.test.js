import test from 'node:test'
import assert from 'node:assert/strict'
import { DAWN, HOUR, Night } from '../src/night.js'

function advance(night, seconds) {
  for (let i = 0; i < Math.round(seconds * 20); i++) night.tick(.05)
}

test('doing nothing is fatal, and a finished night is immutable', () => {
  const n = new Night()
  advance(n, HOUR)
  assert.equal(n.result, 'sol')
  const stopped = n.time
  n.control('monitor')
  advance(n, DAWN)
  assert.equal(n.monitor, false)
  assert.equal(n.time, stopped)
})

test('watching Sol delays but cannot prevent his approach', () => {
  const n = new Night(undefined, () => 0)
  n.control('monitor')
  advance(n, 20)
  assert.equal(n.solCamera, 0)
  advance(n, 7)
  assert.equal(n.solCamera, 2)
  n.control('door', 0)
  n.control('lamp', 1)
  assert.deepEqual(n.doors, [false, false])
  assert.deepEqual(n.lamps, [0, 0])
})

test('light stalls once and the correct shutter must hold until Sol leaves', () => {
  const n = new Night(undefined, () => 0)
  advance(n, 21)
  assert.equal(n.sol, 'door')
  const deadline = n.moveAt
  n.control('lamp', 1)
  assert.equal(n.moveAt, deadline)
  n.control('lamp', 0)
  n.control('lamp', 0)
  n.control('lamp', 0)
  assert.equal(n.moveAt, deadline + 1.8)
  advance(n, 1)
  n.control('door', 0)
  assert.equal(n.lamps[0], 0)
  advance(n, 1)
  assert.equal(n.sol, 'blocked')
  n.control('door', 0)
  advance(n, 1)
  assert.equal(n.lamps[1], 0)
  assert.equal(n.result, 'sol')
})

test('Moth defeats sealed doors but is repelled by CAM 02', () => {
  const n = new Night()
  n.control('door', 0)
  n.control('door', 1)
  advance(n, 45)
  assert.ok(n.moth >= .65)
  n.control('monitor')
  n.control('camera', 1)
  advance(n, 3)
  assert.equal(n.moth, 0)
  n.control('camera', 2)
  advance(n, 9)
  assert.ok(n.moth > 0)

  const sealed = new Night()
  sealed.control('door', 0)
  sealed.control('door', 1)
  advance(sealed, 60)
  assert.equal(sealed.result, 'moth')
})

test('blackout releases both shutters; dawn can still beat the last attack', () => {
  for (const late of [false, true]) {
    const n = new Night()
    if (late) n.time = DAWN - 5
    n.control('door', 0)
    n.control('door', 1)
    n.control('monitor')
    n.control('camera', 1)
    n.power = .02
    advance(n, .1)
    assert.equal(n.power, 0)
    assert.deepEqual(n.doors, [false, false])
    n.control('monitor')
    assert.equal(n.monitor, false)
    advance(n, 13)
    assert.equal(n.result, late ? 'dawn' : 'power')
  }
})

test('100 different full shifts are survivable using lights, shutters and short vault checks', () => {
  for (let seed = 1; seed <= 100; seed++) {
    let value = seed
    const random = () => (value = value * 16807 % 2147483647) / 2147483647
    const n = new Night(undefined, random)
    const hours = new Set()
    let releaseAt = 0
    let shutAt = 0
    let visits = 0
    while (!n.result && n.time <= DAWN + 1) {
      hours.add(n.hour)
      if (releaseAt && n.time >= releaseAt) {
        n.control('door', n.doors.indexOf(true))
        releaseAt = 0
      } else if (n.sol === 'door') {
        if (n.monitor) n.control('monitor')
        if (!shutAt) {
          n.control('lamp', 0)
          if (n.side === 1) n.control('lamp', 1)
          shutAt = n.time + .75
        } else if (n.time >= shutAt) {
          n.control('door', n.side)
          shutAt = 0
          releaseAt = n.time + 2.25
          visits++
        }
      } else if (!releaseAt && !n.monitor && n.moth >= .65) {
        n.control('monitor')
        n.control('camera', 1)
      } else if (n.monitor && !n.moth) n.control('monitor')
      advance(n, .25)
    }
    assert.equal(n.result, 'dawn', `seed ${seed} failed at ${n.time}`)
    assert.equal(hours.size, 6)
    assert.ok(visits > 9)
    assert.ok(n.power > 0 && n.power < 30)
  }
})
