/* game.js — orchestration: the night clock, power, events, win/lose flow. */
(function () {
  const GG = (window.GG = window.GG || {});

  const game = {
    S: null,
    running: false,
    scareT: 0,
    endT: 0,
  };

  game.startNight = function (opts) {
    game.S = GG.newState(opts);
    game.running = true;
    game.scareT = 0;
    const S = game.S;
    GG.ui.hideAll();
    GG.ui.hud(S);
    GG.audio.init();
    GG.audio.startAmbience();
    GG.audio.musicBoxStart();
    GG.audio.musicBoxSetLevel(1);
    // opening log arrives a few seconds in
    setTimeout(() => {
      if (game.running && S.screen === 'play') GG.ui.showLog(0, GG.audio);
      S.phoneShown = true;
    }, 2500);
  };

  game.stop = function () {
    game.running = false;
    GG.audio.stopAmbience();
    GG.audio.musicBoxStop();
    GG.ui.hideLog();
  };

  // ---------- player actions ----------
  game.toggleDoor = function (side) {
    const S = game.S;
    if (!S || S.powerOut || S.screen !== 'play') return;
    S.doors[side] = !S.doors[side];
    S.doors[side] ? GG.audio.doorClose() : GG.audio.doorOpen();
  };

  game.toggleLight = function (side) {
    const S = game.S;
    if (!S || S.powerOut || S.screen !== 'play') return;
    S.lights[side] = !S.lights[side];
    S.lights[side] ? GG.audio.lightOn() : GG.audio.lightOff();
  };

  game.flipMonitor = function () {
    const S = game.S;
    if (!S || S.screen !== 'play') return;
    if (S.powerOut) return;
    S.monitorUp = !S.monitorUp;
    S.monitorUp ? GG.audio.monitorUp() : GG.audio.monitorDown();
    GG.ai.onMonitorFlip(S);
    if (!S.monitorUp) {
      S.winding = false;
      maybeHallucinate(S);
    }
  };

  game.switchCam = function (id) {
    const S = game.S;
    if (!S || !S.monitorUp || S.powerOut) return;
    if (id === S.cam) return;
    S.cam = id;
    GG.audio.camSwitch();
    GG.cams.onSwitch();
    // golden ben: rare, only glanced on the prize counter
    if (id === 3 && !S.goldenBen && Math.random() < 0.03 && S.hour >= 2) {
      S.goldenBen = true;
      S.goldenT = 0;
      GG.audio.hallucSting();
    } else if (id !== 3 && S.goldenBen) {
      S.goldenBen = false;
    }
  };

  game.setWinding = function (on) {
    const S = game.S;
    if (!S) return;
    S.winding = !!(on && S.monitorUp && !S.powerOut);
  };

  function maybeHallucinate(S) {
    if (Math.random() < 0.035 && S.hour >= 2) {
      S.hallucT = 0.5;
      GG.audio.hallucSting();
    }
  }

  // ---------- per-frame ----------
  game.update = function (dt) {
    const S = game.S;
    if (!S || !game.running) return;

    if (S.screen === 'jumpscare') {
      game.scareT += dt;
      if (game.scareT > 1.35) {
        game.scareT = 0;
        endToGameOver(S);
      }
      return;
    }
    if (S.screen !== 'play') return;

    // ----- clock -----
    S.hourT += dt;
    S.nightT += dt;
    if (S.hourT >= GG.HOUR_SECONDS) {
      S.hourT = 0;
      S.hour++;
      if (S.hour >= GG.NIGHT_HOURS) {
        return endToWin(S);
      }
      GG.ui.showLog(S.hour, GG.audio);
      GG.audio.foghorn(0.06);
    }

    // ----- power -----
    if (!S.powerOut) {
      const lvl = GG.usageLevel(S);
      S.power -= (dt * lvl) / 11; // 1% per (11/lvl) seconds
      if (S.power <= 0) {
        S.power = 0;
        triggerPowerOut(S);
      }
    }

    // ----- AI -----
    GG.ai.update(S, dt);
    consumeEvents(S);

    // ----- music box audio follows the winding -----
    GG.audio.musicBoxSetLevel(S.musicBox / 100);

    // ----- timers -----
    if (S.camStaticT > 0) S.camStaticT -= dt;
    if (S.hallucT > 0) S.hallucT -= dt;
    if (S.goldenBen) {
      S.goldenT += dt;
      if (S.goldenT > 3.5) {
        // staring at the gilt suit too long is bad for you
        S.goldenBen = false;
        S.monitorUp = false;
        GG.audio.monitorDown();
        S.hallucT = 0.7;
        GG.audio.hallucSting();
      }
    }

    // heartbeat when someone is inside the office
    const danger = S.ben.inside || S.coral.inside || S.tidecallerOut;
    GG.audio.setHeartbeat(danger && !S.powerOut);

    GG.ui.hud(S);
  };

  function consumeEvents(S) {
    while (S.events.length) {
      const ev = S.events.shift();
      switch (ev.type) {
        case 'footstep': GG.audio.footsteps(ev.heavy); break;
        case 'slither': GG.audio.slither(); break;
        case 'bang': GG.audio.bang(); break;
        case 'enter': GG.audio.enterCue(); break;
        case 'squawk': GG.audio.squawkCry(); break;
        case 'swoopStart': break;
        case 'swoopEnd': break;
        case 'tideWarning': GG.audio.hallucSting(); break;
        case 'tideOut':
          GG.audio.musicBoxStop();
          GG.audio.enterCue();
          break;
        case 'powerTune': GG.audio.powerOutTune(); break;
        case 'attack': return startJumpscare(S, ev.who);
      }
    }
  }

  function triggerPowerOut(S) {
    S.powerOut = true;
    S.doors.left = S.doors.right = false;
    S.lights.left = S.lights.right = false;
    if (S.monitorUp) { S.monitorUp = false; GG.audio.monitorDown(); }
    S.winding = false;
    GG.audio.setStaticLoop(false);
    GG.audio.setFanLoop(false);
    GG.audio.doorOpen();
  }

  function startJumpscare(S, who) {
    if (S.screen !== 'play') return;
    S.screen = 'jumpscare';
    S.lose = who === 'power' ? 'power' : who;
    S.monitorUp = false;
    game.scareT = 0;
    GG.audio.setStaticLoop(false);
    GG.audio.setHeartbeat(false);
    GG.audio.musicBoxStop();
    GG.audio.screech();
    GG.ui.hideLog();
  }

  function endToGameOver(S) {
    game.running = false;
    GG.audio.stopAmbience();
    GG.audio.musicBoxStop();
    GG.ui.showGameOver(S.lose || 'ben');
  }

  function endToWin(S) {
    S.screen = 'win';
    S.win = true;
    game.running = false;
    GG.audio.setStaticLoop(false);
    GG.audio.setHeartbeat(false);
    GG.audio.musicBoxStop();
    GG.audio.chime6();
    GG.ui.hideLog();

    const wasCustom = !!S.custom;
    const beaten420 = wasCustom && ['ben', 'coral', 'squawk', 'tide'].every((k) => S.custom[k] >= 20);
    let unlocked = false;
    try {
      if (!localStorage.getItem('gg_custom')) {
        localStorage.setItem('gg_custom', '1');
        unlocked = true;
      }
      if (beaten420) localStorage.setItem('gg_420', '1');
    } catch (e) {}
    GG.ui.showWin(S, unlocked && !wasCustom, beaten420);
  }

  GG.game = game;
})();
