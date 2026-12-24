/* ui.js — DOM screens, HUD, and the watchman's log (lore delivery). */
(function () {
  const GG = (window.GG = window.GG || {});
  const $ = (id) => document.getElementById(id);

  const ui = {};

  // ---------- the watchman's log: Elias Rook, the man before you ----------
  const LOGS = [
    // 12 AM
    "If you're reading this, you're the new watch. Congratulations. Three things before you get comfortable.\n\nOne: Ben and Coral walk at night. Management calls it 'servo drift'. It is not servo drift. Check the door lights before you trust the dark.\n\nTwo: everything runs on one tired breaker. Doors, lamps, monitor — it all drinks from the same cup.\n\nThree, and this one matters most: keep the Tide Lullaby wound. The WIND button is on the monitor. If the music slows, drop everything. If it stops… don't let it stop.\n\n— E. Rook",
    // 1 AM
    "Ben takes the west side. He's slow, but he is patient in a way machines shouldn't be. If you see him in the left doorway, shut the door and wait for him to get bored.\n\nCoral comes up the east. She's quicker. And watch the lamp-light on that side — she drifts toward it like a moth. I stopped keeping it on.\n\n— E. Rook",
    // 2 AM
    "The parrot. Don't forget the parrot. Squawk sits in his roost on CAM 07 and he HATES being ignored. Keep an eye on him or he'll tear the camera lines out of the walls. Took me a week to rewire them last time.\n\n— E. Rook",
    // 3 AM
    "About the basement exhibit. The thing from the wreck of the MV Lullaby. The manifest listed one crate that no crew member would sign for.\n\nThe lullaby box on the pedestal keeps it sleeping. It only wakes for silence. I wind it every chance I get, and I never, ever look at the tank longer than I have to.\n\n— E. Rook",
    // 4 AM
    "Head office keeps asking why I quit. I told them: ask the tide. Three of us before you, and the sea gave none of us back our sleep.\n\nThe lights flicker more after 4. That's when they get bold. Save power for the last stretch. You're closer to dawn than you feel.\n\n— E. Rook",
    // 5 AM
    "Last hour. Whatever's been watching you all night knows it too. Keep the lullaby fed, keep the doors honest, and when the clock rolls over — walk out and don't look at the tank in Fathoms on your way.\n\nIt's been an honor, whoever you are.\n\n— E. Rook (1987)",
  ];
  ui.LOGS = LOGS;

  const GAMEOVER_PAPERS = {
    ben: "FOURTH NIGHT WATCHMAN VANISHES FROM GILDED GULL ARCADE — Police report the office empty at dawn, left door found hanging from one hinge. A fisherman mascot costume was discovered 'standing at attention' beside the desk. Management declined comment.",
    coral: "SEARCH CALLED OFF FOR MISSING WATCHMAN — Coast Guard reports no sign of the Gilded Gull's overnight employee. Wet footprints, described as 'webbed', led from the east gallery to the office and stopped. A mermaid mascot was found seated in his chair.",
    tidecaller: "BASEMENT EXHIBIT FOUND EMPTY — Fire crews responding to a flooded breaker room at the Gilded Gull discovered the Fathoms tank shattered from the inside. The night watchman is presumed drowned, though no water was found above the ankles.",
    power: "BLACKOUT AT BOARDWALK ARCADE — A tripped breaker plunged the Gilded Gull into darkness shortly before dawn. The night watchman was found at sunrise, unresponsive, staring at the left doorway. He keeps whispering about a lantern in the fog.",
  };

  const CAUSES = {
    ben: 'Barnacle Ben finally caught his fish.',
    coral: 'Coral pulled you under.',
    tidecaller: 'The lullaby stopped. The Tidecaller surfaced.',
    power: 'The lights went out, and the fog came in.',
  };

  // ---------- screens ----------
  const SCREENS = ['menu', 'howto', 'custom', 'gameover', 'win'];

  ui.show = function (name) {
    SCREENS.forEach((s) => $(s).classList.toggle('hidden', s !== name));
    $('hud').classList.toggle('hidden', name !== null);
    if (name === null) $('hud').classList.remove('hidden');
  };
  ui.hideAll = function () {
    SCREENS.forEach((s) => $(s).classList.add('hidden'));
    $('hud').classList.remove('hidden');
  };
  ui.hideHud = function () { $('hud').classList.add('hidden'); };

  ui.showGameOver = function (who) {
    $('go-cause').textContent = CAUSES[who] || '';
    $('go-paper-body').textContent = GAMEOVER_PAPERS[who] || GAMEOVER_PAPERS.ben;
    ui.show('gameover');
    ui.hideHud();
  };

  ui.showWin = function (S, unlockedCustom, beaten420) {
    $('win-extra').textContent = beaten420
      ? '★ 4/20 — THE TIDE REMEMBERS YOU ★'
      : unlockedCustom
        ? 'CUSTOM TIDE UNLOCKED — set your own storm'
        : '';
    $('win-memo').textContent = S.custom ? 'memo: custom storm weathered' : 'memo: one night, no refunds';
    ui.show('win');
    ui.hideHud();
  };

  ui.setCustomLocked = function (locked) {
    $('btn-custom').classList.toggle('locked', locked);
    $('custom-lock').textContent = locked ? '🔒' : '';
  };

  // ---------- HUD ----------
  ui.hud = function (S) {
    $('power-pct').textContent = Math.max(0, Math.ceil(S.power));
    const fill = $('power-fill');
    fill.style.width = Math.max(0, S.power) + '%';
    fill.classList.toggle('low', S.power < 25);
    const lvl = GG.usageLevel(S);
    $('usage-pips').textContent = '▮'.repeat(lvl) + '▯'.repeat(Math.max(0, 6 - lvl));
    $('clock-hour').textContent = (S.hour === 0 ? 12 : S.hour) + ' AM';
    $('clock-night').textContent = S.nightLabel;
  };

  // ---------- phone log typewriter ----------
  let typeTimer = null, autoHideTimer = null;
  ui.showLog = function (hourIdx, audio) {
    const box = $('phonelog');
    const txt = $('phonelog-text');
    box.classList.remove('hidden');
    const full = LOGS[Math.min(hourIdx, LOGS.length - 1)];
    let i = 0;
    txt.textContent = '';
    if (typeTimer) clearInterval(typeTimer);
    if (autoHideTimer) clearTimeout(autoHideTimer);
    typeTimer = setInterval(() => {
      i += 2;
      txt.textContent = full.slice(0, i);
      if (audio && i % 6 === 0) audio.typeBlip();
      if (i >= full.length) {
        clearInterval(typeTimer);
        // fades itself out so it never lingers over the monitor
        autoHideTimer = setTimeout(ui.hideLog, 4000 + full.length * 12);
      }
    }, 24);
  };
  ui.hideLog = function () {
    if (typeTimer) clearInterval(typeTimer);
    if (autoHideTimer) clearTimeout(autoHideTimer);
    $('phonelog').classList.add('hidden');
  };
  ui.logVisible = function () { return !$('phonelog').classList.contains('hidden'); };

  ui.setMuteLabel = function (muted) {
    $('btn-mute').textContent = 'Sound: ' + (muted ? 'OFF' : 'ON');
    $('mute-corner').classList.toggle('muted', muted);
  };

  GG.ui = ui;
})();
