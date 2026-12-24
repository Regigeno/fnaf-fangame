/* Procedural WebAudio sound design — no audio files needed. */
const Sound = (() => {
  let ctx = null, master = null, ambientNodes = [], enabled = true, humGain = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
      return true;
    } catch (e) { return false; }
  }
  function noiseBuffer(dur = 1) {
    const b = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function tone(freq, dur, type = 'sine', vol = 0.15, when = 0, slideTo = null) {
    if (!ensure() || !enabled) return;
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol = 0.2, filterFreq = 1200, when = 0, type = 'lowpass') {
    if (!ensure() || !enabled) return;
    const t = ctx.currentTime + when, s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    s.buffer = noiseBuffer(dur); f.type = type; f.frequency.value = filterFreq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
  }

  function startAmbience() {
    if (!ensure() || ambientNodes.length) return;
    // electrical hum + room tone
    humGain = ctx.createGain(); humGain.gain.value = 0.035; humGain.connect(master);
    const hum = ctx.createOscillator(); hum.type = 'sine'; hum.frequency.value = 59; hum.connect(humGain); hum.start();
    const drone = ctx.createOscillator(), dg = ctx.createGain();
    drone.type = 'triangle'; drone.frequency.value = 55; dg.gain.value = 0.018; drone.connect(dg); dg.connect(master); drone.start();
    const wind = ctx.createBufferSource(), wf = ctx.createBiquadFilter(), wg = ctx.createGain();
    wind.buffer = noiseBuffer(3); wind.loop = true; wf.type = 'bandpass'; wf.frequency.value = 320; wf.Q.value = 0.6; wg.gain.value = 0.012;
    wind.connect(wf); wf.connect(wg); wg.connect(master); wind.start();
    ambientNodes = [hum, drone, wind];
    // distant, detuned music-box phrase every ~26s
    const melody = [659, 784, 988, 784, 659, 587, 659];
    setInterval(() => {
      if (!enabled || Math.random() < 0.35) return;
      melody.forEach((f, i) => tone(f * (Math.random() < 0.08 ? 0.97 : 1), 1.4, 'sine', 0.028, i * 0.42));
    }, 26000);
  }
  function stopAmbience() { ambientNodes.forEach(n => { try { n.stop(); } catch(e){} }); ambientNodes = []; }

  return {
    get enabled() { return enabled; },
    toggle() { enabled = !enabled; if (!enabled) stopAmbience(); if (master) master.gain.value = enabled ? 0.9 : 0; return enabled; },
    unlock: ensure, startAmbience, stopAmbience,
    click: () => tone(2200, 0.05, 'square', 0.05),
    door: () => { noise(0.32, 0.5, 500); tone(82, 0.3, 'sawtooth', 0.22, 0, 48); tone(1400, 0.06, 'square', 0.09, 0.02); },
    lightOn: () => { tone(120, 0.12, 'sawtooth', 0.10); noise(0.1, 0.08, 3000, 0, 'highpass'); },
    camSwitch: () => { noise(0.16, 0.22, 2500, 0, 'highpass'); tone(900, 0.05, 'square', 0.04); },
    camUp: () => { tone(340, 0.16, 'square', 0.08, 0, 620); noise(0.14, 0.12, 1800); },
    camDown: () => { tone(620, 0.16, 'square', 0.08, 0, 300); noise(0.14, 0.12, 1200); },
    footstep: (far = true) => { noise(far ? 0.16 : 0.24, far ? 0.10 : 0.3, far ? 300 : 480); tone(far ? 58 : 46, 0.2, 'sine', far ? 0.10 : 0.25); },
    knock: () => { [0, 0.22, 0.52].forEach(t => { tone(96, 0.14, 'sine', 0.4, t); noise(0.08, 0.3, 700, t); }); },
    honk: () => { tone(620, 0.16, 'square', 0.16); tone(620, 0.22, 'square', 0.14, 0.18); },
    whisper: () => { noise(1.6, 0.14, 1600, 0, 'bandpass'); noise(1.2, 0.1, 900, 0.4, 'bandpass'); },
    powerDown: () => { tone(220, 1.4, 'sawtooth', 0.2, 0, 32); noise(1.1, 0.25, 600); },
    phoneBlip: () => tone(1050 + Math.random() * 500, 0.07, 'square', 0.035),
    sting: () => { tone(98, 1.1, 'sawtooth', 0.2); tone(104, 1.1, 'sawtooth', 0.18); noise(0.9, 0.12, 400); },
    jumpscare: () => {
      noise(1.15, 0.9, 5000, 0, 'highpass'); noise(1.15, 0.7, 900);
      tone(1240, 1.0, 'sawtooth', 0.5, 0, 180); tone(1560, 1.0, 'sawtooth', 0.4, 0.05, 220);
      tone(90, 1.1, 'square', 0.5, 0, 34);
    },
    chime6am: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.9, 'sine', 0.16, i * 0.28)); },
    heartbeat: () => { tone(52, 0.14, 'sine', 0.5); tone(48, 0.16, 'sine', 0.38, 0.2); },
  };
})();
