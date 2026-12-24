import { existsSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SOUNDS, type SoundName } from '../src/audio/synth';
import { LINES } from '../src/game/script';

const LOOPS: SoundName[] = ['musicBox', 'tallowHum', 'ambience', 'dread', 'hallBuzz', 'staticLoop', 'lineNoise', 'flutter'];

describe('synthesised sounds', () => {
  it.each(Object.keys(SOUNDS) as SoundName[])('%s is finite, audible and does not clip', (name) => {
    const { data, rate } = SOUNDS[name]();
    let peak = 0, sum = 0, dc = 0;
    for (const v of data) {
      if (!Number.isFinite(v)) throw new Error('non-finite sample');
      peak = Math.max(peak, Math.abs(v));
      sum += v * v;
      dc += v;
    }
    expect(data.length / rate).toBeGreaterThan(0.1);
    expect(peak).toBeLessThanOrEqual(1.0001);
    expect(peak).toBeGreaterThan(0.2);
    expect(Math.sqrt(sum / data.length)).toBeGreaterThan(0.004);
    expect(Math.abs(dc / data.length)).toBeLessThan(0.08);
  });

  it.each(LOOPS)('%s loops without a click', (name) => {
    const { data } = SOUNDS[name]();
    let typical = 0;
    for (let i = 1; i < data.length; i++) typical = Math.max(typical, Math.abs(data[i]! - data[i - 1]!));
    expect(Math.abs(data[0]! - data[data.length - 1]!)).toBeLessThanOrEqual(typical * 1.05 + 0.01);
  });
});

describe('voice lines', () => {
  const dir = 'public/voice';
  it.each(Object.keys(LINES))('%s has a recording', (id) => {
    expect(existsSync(`${dir}/${id}.mp3`)).toBe(true);
    expect(statSync(`${dir}/${id}.mp3`).size).toBeGreaterThan(3000);
  });
  it('has no strays', () => {
    expect(readdirSync(dir).map((f) => f.replace('.mp3', '')).sort()).toEqual(Object.keys(LINES).sort());
  });
});
