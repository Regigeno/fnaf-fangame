/* animatronics.js — AI behaviors. DOM-free: pure state transitions + event queue,
   so the whole night can be simulated headless in Node for balance testing.

   Event types pushed onto S.events:
     footstep {heavy}  slither  bang {side}  enter {who}  squawk  swoopStart
     swoopEnd  tideWarning  tideOut  attack {who}  move {who, room}
*/
(function () {
  const GG = (window.GG = window.GG || {});

  const ai = {};

  // movement opportunity intervals (seconds)
  const INTERVAL = { ben: 4.6, coral: 3.4 };

  // seconds an animatronic needs at an open door before slipping inside
  function enterThreshold(who, level) {
    const base = who === 'ben' ? 8 : 5;
    return Math.max(2.2, base - level * 0.18);
  }

  function retreatChance(who) { return who === 'ben' ? 0.65 : 0.5; }

  function pathOf(who) { return who === 'ben' ? GG.BEN_PATH : GG.CORAL_PATH; }
  function doorSide(who) { return who === 'ben' ? 'left' : 'right'; }

  function roomOf(S, who) {
    const p = pathOf(who);
    return p[Math.min(S[who].pos, p.length - 1)];
  }
  ai.roomOf = roomOf;

  function atDoor(S, who) {
    return S[who].pos === pathOf(who).length - 1;
  }
  ai.atDoor = atDoor;

  function push(S, ev) { S.events.push(ev); }

  // ---------- shared stalker update (Ben & Coral) ----------
  function updateStalker(S, dt, who) {
    const st = S[who];
    if (st.gone || S.powerOut) return;
    const level = GG.levelFor(S, who);
    const path = pathOf(who);
    const side = doorSide(who);

    // already inside the office: count down to the attack
    if (st.inside) {
      st.insideT += dt;
      if (st.insideT >= st.attackAt) {
        push(S, { type: 'attack', who });
        st.gone = true; // consumed by game over
      }
      return;
    }

    st.moveT += dt;
    if (st.moveT < INTERVAL[who]) return;
    st.moveT = 0;

    // movement opportunity
    let chance = level / 20;

    // Coral is drawn to the right lamp-light: lit gallery calls to her
    if (who === 'coral' && S.lights.right && roomOf(S, who) === 'easthall') {
      chance = Math.min(1, chance * 1.8);
    }

    if (Math.random() * 1 > chance && !(level >= 20)) {
      // even at max level a small fail chance keeps it organic
      if (!(level >= 20 && Math.random() < 0.9)) return;
    }

    if (atDoor(S, who)) {
      const doorClosed = S.doors[side];
      if (doorClosed) {
        if (Math.random() < retreatChance(who)) {
          st.pos = Math.max(1, st.pos - 2);
          st.enterT = 0;
          push(S, { type: 'bang', side });
          push(S, { type: 'move', who, room: roomOf(S, who) });
        }
        // else: keeps testing the door
      } else {
        // doorway is open — start/continue slipping in (handled by enterT below)
        st.enterT += INTERVAL[who];
        if (st.enterT >= enterThreshold(who, level)) {
          st.inside = true;
          st.insideT = 0;
          st.attackAt = 6 + Math.random() * 9;
          push(S, { type: 'enter', who });
        }
      }
      return;
    }

    // advance along the path
    const prevRoom = roomOf(S, who);
    st.pos = Math.min(st.pos + 1, path.length - 1);
    const newRoom = roomOf(S, who);
    if (newRoom !== prevRoom) {
      push(S, { type: who === 'coral' ? 'slither' : 'footstep', heavy: who === 'ben' });
      push(S, { type: 'move', who, room: newRoom });
    }
  }

  // ---------- Captain Squawk: camera-saboteur parrot ----------
  function updateSquawk(S, dt) {
    const sq = S.squawk;
    const level = GG.levelFor(S, 'squawk');
    if (S.powerOut) return;

    if (sq.swooping) {
      sq.swoopT -= dt;
      if (sq.swoopT <= 0) {
        sq.swooping = false;
        sq.agitation = 25;
        push(S, { type: 'swoopEnd' });
      }
      return;
    }

    // being watched calms him; neglect feeds him
    if (S.monitorUp && S.cam === 7 && S.camStaticT <= 0) {
      sq.agitation = Math.max(0, sq.agitation - 7 * dt);
    } else {
      sq.agitation += (0.55 + level * 0.11) * dt;
    }

    if (sq.agitation >= 100) {
      sq.swooping = true;
      sq.swoopT = 12;
      S.camStaticT = Math.max(S.camStaticT, 12);
      S.power = Math.max(0, S.power - 6);
      push(S, { type: 'squawk' });
      push(S, { type: 'swoopStart' });
    }
  }

  // ---------- The Tidecaller: the lullaby must not stop ----------
  function updateTidecaller(S, dt) {
    if (S.tidecallerOut) {
      S.tidecallerT += dt;
      // he surfaces through the dark; doors mean nothing to him
      if (S.tidecallerT >= 14) {
        push(S, { type: 'attack', who: 'tidecaller' });
      }
      return;
    }
    if (S.powerOut) return; // the dark has its own plans

    const level = GG.levelFor(S, 'tide');
    if (S.winding && S.monitorUp && S.camStaticT <= 0) {
      S.musicBox = Math.min(100, S.musicBox + 26 * dt);
    } else {
      const drainPerSec = 100 / (62 - level * 1.9); // ~62s at lvl 0 → ~24s at lvl 20
      S.musicBox = Math.max(0, S.musicBox - drainPerSec * dt);
    }

    if (!S._tideWarned && S.musicBox <= 30) {
      S._tideWarned = true;
      push(S, { type: 'tideWarning' });
    }
    if (S.musicBox > 45) S._tideWarned = false;

    if (S.musicBox <= 0) {
      S.tidecallerOut = true;
      S.tidecallerT = 0;
      push(S, { type: 'tideOut' });
    }
  }

  // ---------- power-out endgame: a tune in the dark ----------
  function updatePowerOut(S, dt) {
    if (!S.powerOut) return;
    S.powerOutT += dt;

    if (S.powerOutPhase === 0 && S.powerOutT >= S.powerOutTimer) {
      S.powerOutPhase = 1;
      S.powerOutT = 0;
      S.powerOutTimer = 6 + Math.random() * 8;
      push(S, { type: 'powerTune' });
    } else if (S.powerOutPhase === 1 && S.powerOutT >= S.powerOutTimer) {
      S.powerOutPhase = 2;
      S.powerOutT = 0;
      S.powerOutTimer = 3 + Math.random() * 5;
    } else if (S.powerOutPhase === 2 && S.powerOutT >= S.powerOutTimer) {
      push(S, { type: 'attack', who: 'power' });
      S.powerOutPhase = 3;
    }
  }

  ai.update = function (S, dt) {
    updateStalker(S, dt, 'ben');
    updateStalker(S, dt, 'coral');
    updateSquawk(S, dt);
    updateTidecaller(S, dt);
    updatePowerOut(S, dt);
  };

  // monitor flip while someone is inside is dangerous
  ai.onMonitorFlip = function (S) {
    ['ben', 'coral'].forEach((who) => {
      const st = S[who];
      if (st.inside && !st.gone && Math.random() < 0.45) {
        st.attackAt = Math.min(st.attackAt, st.insideT + 0.6);
      }
    });
  };

  GG.ai = ai;
})();
