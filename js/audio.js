/* audio.js — fully procedural sound engine (Web Audio API). No audio files.
   Everything is synthesized: ambience, fan, doors, static, music box, screech. */
(function () {
  const GG = (window.GG = window.GG || {});

  const A = {
    ctx: null,
    master: null,
    muted: false,
    started: false,
    _loops: {},
    _musicTimer: null,
    _musicLevel: 1,
    _ambTimer: null,
  };

  function now() { return A.ctx.currentTime; }

  A.init = function () {
    if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    A.ctx = new AC();
    A.master = A.ctx.createGain();
    A.master.gain.value = A.muted ? 0 : 0.9;
    // gentle limiter so the screech doesn't clip into distortion mud
    const comp = A.ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 20; comp.ratio.value = 8;
    A.master.connect(comp); comp.connect(A.ctx.destination);
  };

  A.setMuted = function (m) {
    A.muted = m;
    if (A.master) A.master.gain.setTargetAtTime(m ? 0 : 0.9, now(), 0.05);
  };

  // ---------- helpers ----------
  function noiseBuffer(seconds) {
    const len = Math.floor(A.ctx.sampleRate * seconds);
    const buf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function brownNoiseBuffer(seconds) {
    const len = Math.floor(A.ctx.sampleRate * seconds);
    const buf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.2;
    }
    return buf;
  }

  function env(g, t0, a, peak, d, sustain) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(Math.max(sustain || 0.0001, 0.0001), t0 + a + d);
  }

  function blip(freq, dur, type, vol, when) {
    const t0 = when || now();
    const o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = type || 'square'; o.frequency.value = freq;
    env(g, t0, 0.004, vol || 0.15, dur);
    o.connect(g); g.connect(A.master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  function noiseHit(dur, filterFreq, vol, type, when) {
    const t0 = when || now();
    const src = A.ctx.createBufferSource();
    src.buffer = noiseBuffer(dur + 0.1);
    const f = A.ctx.createBiquadFilter();
    f.type = type || 'lowpass'; f.frequency.value = filterFreq;
    const g = A.ctx.createGain();
    env(g, t0, 0.005, vol, dur);
    src.connect(f); f.connect(g); g.connect(A.master);
    src.start(t0); src.stop(t0 + dur + 0.1);
  }

  // ---------- one-shot UI / office sounds ----------
  A.click = function () { if (!A.ctx) return; blip(2200, 0.03, 'square', 0.06); };
  A.lightOn  = function () { if (!A.ctx) return; blip(1400, 0.04, 'square', 0.1); };
  A.lightOff = function () { if (!A.ctx) return; blip(900, 0.04, 'square', 0.09); };

  A.doorClose = function () {
    if (!A.ctx) return;
    noiseHit(0.28, 300, 0.5);
    const t0 = now();
    const o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(90, t0);
    o.frequency.exponentialRampToValueAtTime(38, t0 + 0.22);
    env(g, t0, 0.004, 0.7, 0.3);
    o.connect(g); g.connect(A.master); o.start(t0); o.stop(t0 + 0.4);
    // servo whirr
    const o2 = A.ctx.createOscillator(), g2 = A.ctx.createGain();
    o2.type = 'sawtooth'; o2.frequency.setValueAtTime(120, t0);
    o2.frequency.linearRampToValueAtTime(70, t0 + 0.25);
    env(g2, t0, 0.01, 0.05, 0.25);
    o2.connect(g2); g2.connect(A.master); o2.start(t0); o2.stop(t0 + 0.3);
  };

  A.doorOpen = function () {
    if (!A.ctx) return;
    const t0 = now();
    const o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t0);
    o.frequency.linearRampToValueAtTime(130, t0 + 0.22);
    env(g, t0, 0.01, 0.05, 0.22);
    o.connect(g); g.connect(A.master); o.start(t0); o.stop(t0 + 0.3);
    noiseHit(0.12, 500, 0.18, 'bandpass');
  };

  A.monitorUp = function () {
    if (!A.ctx) return;
    const t0 = now();
    [660, 880, 990].forEach((f, i) => blip(f, 0.05, 'square', 0.05, t0 + i * 0.05));
    A.setStaticLoop(true);
  };
  A.monitorDown = function () {
    if (!A.ctx) return;
    const t0 = now();
    [990, 770, 550].forEach((f, i) => blip(f, 0.05, 'square', 0.05, t0 + i * 0.045));
    A.setStaticLoop(false);
  };

  A.camSwitch = function () {
    if (!A.ctx) return;
    noiseHit(0.09, 2500, 0.16, 'highpass');
    blip(1800, 0.03, 'square', 0.05);
  };

  A.bang = function () {
    if (!A.ctx) return;
    const t0 = now();
    for (let i = 0; i < 3; i++) {
      noiseHit(0.12, 220, 0.55, 'lowpass', t0 + i * 0.22);
      const o = A.ctx.createOscillator(), g = A.ctx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(140 - i * 20, t0 + i * 0.22);
      env(g, t0 + i * 0.22, 0.003, 0.4, 0.14);
      o.connect(g); g.connect(A.master); o.start(t0 + i * 0.22); o.stop(t0 + i * 0.22 + 0.2);
    }
  };

  A.footsteps = function (heavy) {
    if (!A.ctx) return;
    const t0 = now();
    const n = heavy ? 4 : 3;
    for (let i = 0; i < n; i++) {
      noiseHit(0.09, heavy ? 160 : 320, heavy ? 0.3 : 0.14, 'lowpass', t0 + i * (heavy ? 0.34 : 0.2));
    }
  };

  A.slither = function () {
    if (!A.ctx) return;
    const t0 = now();
    const src = A.ctx.createBufferSource();
    src.buffer = noiseBuffer(0.9);
    const f = A.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.setValueAtTime(500, t0);
    f.frequency.linearRampToValueAtTime(900, t0 + 0.4);
    f.frequency.linearRampToValueAtTime(350, t0 + 0.8);
    f.Q.value = 2;
    const g = A.ctx.createGain();
    env(g, t0, 0.08, 0.12, 0.7);
    src.connect(f); f.connect(g); g.connect(A.master);
    src.start(t0); src.stop(t0 + 1);
  };

  A.enterCue = function () {
    // something heavy settling inside the office: low rattle + creak
    if (!A.ctx) return;
    const t0 = now();
    noiseHit(0.5, 140, 0.4, 'lowpass', t0);
    const o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(55, t0);
    o.frequency.linearRampToValueAtTime(42, t0 + 0.9);
    const f = A.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 200;
    env(g, t0, 0.05, 0.22, 1.0);
    o.connect(f); f.connect(g); g.connect(A.master);
    o.start(t0); o.stop(t0 + 1.2);
  };

  A.squawkCry = function () {
    if (!A.ctx) return;
    const t0 = now();
    for (let i = 0; i < 2; i++) {
      const o = A.ctx.createOscillator(), g = A.ctx.createGain();
      o.type = 'sawtooth';
      const tt = t0 + i * 0.28;
      o.frequency.setValueAtTime(1900, tt);
      o.frequency.exponentialRampToValueAtTime(900, tt + 0.2);
      const am = A.ctx.createOscillator(), amg = A.ctx.createGain();
      am.frequency.value = 30; amg.gain.value = 0.5;
      am.connect(amg); amg.connect(g.gain);
      env(g, tt, 0.01, 0.28, 0.22);
      o.connect(g); g.connect(A.master);
      o.start(tt); o.stop(tt + 0.3); am.start(tt); am.stop(tt + 0.3);
    }
  };

  A.honk = function () {
    if (!A.ctx) return;
    const t0 = now();
    const o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = 'square'; o.frequency.setValueAtTime(310, t0);
    o.frequency.linearRampToValueAtTime(250, t0 + 0.12);
    env(g, t0, 0.01, 0.18, 0.13);
    o.connect(g); g.connect(A.master); o.start(t0); o.stop(t0 + 0.2);
  };

  A.typeBlip = function () { if (!A.ctx) return; blip(1200 + Math.random() * 300, 0.015, 'square', 0.025); };

  A.kitchenClatter = function () {
    if (!A.ctx) return;
    const t0 = now();
    for (let i = 0; i < 4; i++) {
      const tt = t0 + Math.random() * 1.4;
      noiseHit(0.05, 3000 + Math.random() * 3000, 0.08, 'highpass', tt);
      blip(400 + Math.random() * 800, 0.05, 'triangle', 0.04, tt);
    }
  };

  A.foghorn = function (vol) {
    if (!A.ctx) return;
    const t0 = now();
    [65, 65.8].forEach((fq) => {
      const o = A.ctx.createOscillator(), g = A.ctx.createGain();
      o.type = 'sine'; o.frequency.value = fq;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol || 0.05, t0 + 0.8);
      g.gain.linearRampToValueAtTime(0.0001, t0 + 2.6);
      o.connect(g); g.connect(A.master); o.start(t0); o.stop(t0 + 2.8);
    });
  };

  // ---------- loops ----------
  function startLoop(name, build) {
    if (A._loops[name]) return;
    const nodes = build();
    A._loops[name] = nodes;
  }
  function stopLoop(name) {
    const L = A._loops[name];
    if (!L) return;
    try {
      L.gain.gain.setTargetAtTime(0.0001, now(), 0.08);
      setTimeout(() => { try { L.src.stop(); } catch (e) {} }, 400);
    } catch (e) {}
    delete A._loops[name];
  }

  A.setStaticLoop = function (on) {
    if (!A.ctx) return;
    if (on) {
      startLoop('static', () => {
        const src = A.ctx.createBufferSource();
        src.buffer = noiseBuffer(2); src.loop = true;
        const f = A.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1200;
        const g = A.ctx.createGain(); g.gain.value = 0.035;
        src.connect(f); f.connect(g); g.connect(A.master); src.start();
        return { src, gain: g };
      });
    } else stopLoop('static');
  };

  A.setFanLoop = function (on) {
    if (!A.ctx) return;
    if (on) {
      startLoop('fan', () => {
        const src = A.ctx.createBufferSource();
        src.buffer = brownNoiseBuffer(2); src.loop = true;
        const f = A.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 240; f.Q.value = 1.2;
        const g = A.ctx.createGain(); g.gain.value = 0.05;
        const lfo = A.ctx.createOscillator(), lg = A.ctx.createGain();
        lfo.frequency.value = 9; lg.gain.value = 0.02;
        lfo.connect(lg); lg.connect(g.gain);
        src.connect(f); f.connect(g); g.connect(A.master);
        src.start(); lfo.start();
        return { src, gain: g, lfo };
      });
    } else stopLoop('fan');
  };

  A.setHeartbeat = function (on) {
    if (!A.ctx) return;
    if (on && !A._loops.heart) {
      A._loops.heart = { interval: setInterval(() => {
        if (!A.ctx) return;
        const t0 = now();
        [0, 0.18].forEach((d, i) => {
          const o = A.ctx.createOscillator(), g = A.ctx.createGain();
          o.type = 'sine'; o.frequency.setValueAtTime(58, t0 + d);
          o.frequency.exponentialRampToValueAtTime(35, t0 + d + 0.12);
          env(g, t0 + d, 0.005, i ? 0.28 : 0.4, 0.14);
          o.connect(g); g.connect(A.master); o.start(t0 + d); o.stop(t0 + d + 0.2);
        });
      }, 950) };
    } else if (!on && A._loops.heart) {
      clearInterval(A._loops.heart.interval);
      delete A._loops.heart;
    }
  };

  // ---------- ambience ----------
  A.startAmbience = function () {
    if (!A.ctx || A.started) return;
    A.started = true;
    // deep sea bed
    startLoop('amb', () => {
      const src = A.ctx.createBufferSource();
      src.buffer = brownNoiseBuffer(4); src.loop = true;
      const f = A.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 120;
      const g = A.ctx.createGain(); g.gain.value = 0.11;
      src.connect(f); f.connect(g); g.connect(A.master); src.start();
      return { src, gain: g };
    });
    A.setFanLoop(true);
    // random creaks / drips / distant horn
    function scheduleAmbient() {
      const delay = 5000 + Math.random() * 12000;
      A._ambTimer = setTimeout(() => {
        if (!A.ctx) return;
        const r = Math.random();
        if (r < 0.36) { // creak
          const t0 = now();
          const o = A.ctx.createOscillator(), g = A.ctx.createGain();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(90 + Math.random() * 60, t0);
          o.frequency.linearRampToValueAtTime(60 + Math.random() * 40, t0 + 0.7);
          const f = A.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 300; f.Q.value = 6;
          env(g, t0, 0.15, 0.035, 0.8);
          o.connect(f); f.connect(g); g.connect(A.master); o.start(t0); o.stop(t0 + 1);
        } else if (r < 0.6) { // drip
          blip(900 + Math.random() * 600, 0.06, 'sine', 0.05);
        } else if (r < 0.75) {
          A.foghorn(0.035);
        } else if (r < 0.87) {
          A.kitchenClatter();
        }
        scheduleAmbient();
      }, delay);
    }
    scheduleAmbient();
  };

  A.stopAmbience = function () {
    A.started = false;
    stopLoop('amb'); stopLoop('fan'); stopLoop('static');
    A.setHeartbeat(false);
    if (A._ambTimer) clearTimeout(A._ambTimer);
  };

  // ---------- the Tide Lullaby (music box) ----------
  // original minor lullaby; tempo & tuning sag as the box unwinds
  const LULLABY = [
    [0,   'E5'], [0.5, 'G5'], [1,   'B5'], [1.5, 'G5'],
    [2,   'A5'], [2.5, 'G5'], [3,   'E5'], [4,   'D5'],
    [4.5, 'E5'], [5,   'G5'], [6,   'E5'], [7,   'D5'],
    [8,   'C5'], [8.5, 'D5'], [9,   'E5'], [10,  'B4'],
    [11,  'A4'], [11.5,'B4'], [12,  'C5'], [13,  'D5'],
    [14,  'E5'], [16,  'D5'], [17,  'E5'], [18,  'G5'],
    [19,  'A5'], [20,  'G5'], [21,  'E5'], [22,  'D5'],
    [23,  'C5'], [24,  'B4'], [26,  'A4'], [28,  'B4'],
    [30,  'E5'],
  ];
  const NOTE_FREQ = {};
  (function () {
    const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    for (let oct = 2; oct <= 7; oct++) {
      names.forEach((n, i) => {
        NOTE_FREQ[n + oct] = 440 * Math.pow(2, (i - 9) / 12 + (oct - 4));
      });
    }
  })();

  function musicNote(freq, t0, vol, detune) {
    const o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    if (detune) o.frequency.setValueAtTime(freq * (1 - detune), t0);
    // music-box ping: bright attack, long ring + a quiet octave
    env(g, t0, 0.004, vol, 1.6);
    const o2 = A.ctx.createOscillator(), g2 = A.ctx.createGain();
    o2.type = 'sine'; o2.frequency.value = freq * 2;
    env(g2, t0, 0.004, vol * 0.25, 0.7);
    o.connect(g); g.connect(A.master); o.start(t0); o.stop(t0 + 1.8);
    o2.connect(g2); g2.connect(A.master); o2.start(t0); o2.stop(t0 + 0.9);
  }

  A.musicBoxStart = function () {
    if (!A.ctx || A._musicTimer) return;
    let idx = 0;
    let nextTime = now() + 0.1;
    A._musicTimer = setInterval(() => {
      if (!A.ctx) return;
      const lvl = A._musicLevel;               // 1 = full, 0 = dead
      const tempoScale = 1 + (1 - lvl) * 1.1;  // slows as it dies
      const detune = (1 - lvl) * 0.05;
      const vol = 0.055 + lvl * 0.05;
      while (nextTime < now() + 0.4) {
        const beat = LULLABY[idx][0];
        const f = NOTE_FREQ[LULLABY[idx][1]];
        musicNote(f, nextTime, vol, detune * Math.random());
        idx++;
        const nextBeat = LULLABY[idx] ? LULLABY[idx][0] : LULLABY[LULLABY.length - 1][0] + 4;
        nextTime += (nextBeat - beat) * 0.5 * tempoScale;
        if (idx >= LULLABY.length) idx = 0;
      }
    }, 120);
  };

  A.musicBoxStop = function () {
    if (A._musicTimer) { clearInterval(A._musicTimer); A._musicTimer = null; }
  };
  A.musicBoxSetLevel = function (lvl) { A._musicLevel = Math.max(0, Math.min(1, lvl)); };

  // ---------- power-out tune: a broken little sea-shanty from the dark ----------
  A.powerOutTune = function () {
    if (!A.ctx) return;
    const t0 = now();
    const seq = ['G4', 'A4', 'B4', 'D5', 'B4', 'A4', 'G4', 'E4'];
    seq.forEach((n, i) => {
      musicNote(NOTE_FREQ[n], t0 + i * 0.42, 0.09, 0.01 * Math.random());
    });
  };

  // ---------- jumpscare ----------
  A.screech = function () {
    if (!A.ctx) return;
    const t0 = now();
    // detuned saw cluster diving + noise blast
    for (let i = 0; i < 5; i++) {
      const o = A.ctx.createOscillator(), g = A.ctx.createGain();
      o.type = 'sawtooth';
      const base = 700 + i * 180 + Math.random() * 60;
      o.frequency.setValueAtTime(base, t0);
      o.frequency.exponentialRampToValueAtTime(base * 0.4, t0 + 0.9);
      env(g, t0, 0.008, 0.22, 1.0);
      o.connect(g); g.connect(A.master); o.start(t0); o.stop(t0 + 1.1);
    }
    noiseHit(1.0, 4000, 0.5, 'highpass', t0);
    noiseHit(0.8, 250, 0.6, 'lowpass', t0);
  };

  // ---------- 6 AM ----------
  A.chime6 = function () {
    if (!A.ctx) return;
    const t0 = now();
    for (let i = 0; i < 6; i++) {
      const f = NOTE_FREQ['E5'];
      const o = A.ctx.createOscillator(), g = A.ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      env(g, t0 + i * 0.9, 0.01, 0.16, 1.4);
      o.connect(g); g.connect(A.master); o.start(t0 + i * 0.9); o.stop(t0 + i * 0.9 + 1.6);
      const o2 = A.ctx.createOscillator(), g2 = A.ctx.createGain();
      o2.type = 'sine'; o2.frequency.value = f * 2.76;
      env(g2, t0 + i * 0.9, 0.01, 0.03, 0.5);
      o2.connect(g2); g2.connect(A.master); o2.start(t0 + i * 0.9); o2.stop(t0 + i * 0.9 + 0.7);
    }
    // distant gulls
    for (let i = 0; i < 3; i++) {
      const tt = t0 + 1 + i * 1.7 + Math.random();
      const o = A.ctx.createOscillator(), g = A.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(1400, tt);
      o.frequency.exponentialRampToValueAtTime(900, tt + 0.35);
      env(g, tt, 0.05, 0.04, 0.4);
      o.connect(g); g.connect(A.master); o.start(tt); o.stop(tt + 0.5);
    }
  };

  A.hallucSting = function () {
    if (!A.ctx) return;
    const t0 = now();
    [110, 116.5, 220].forEach((f) => {
      const o = A.ctx.createOscillator(), g = A.ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = f;
      env(g, t0, 0.02, 0.12, 0.5);
      o.connect(g); g.connect(A.master); o.start(t0); o.stop(t0 + 0.6);
    });
    noiseHit(0.4, 800, 0.2, 'bandpass', t0);
  };

  GG.audio = A;
})();
