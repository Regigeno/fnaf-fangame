/* state.js — shared constants, camera/room map, state factory.
   No DOM access here so the logic can be simulated headless in Node. */
(function () {
  const GG = (window.GG = window.GG || {});

  GG.HOUR_SECONDS = 80;          // one in-game hour, real seconds
  GG.NIGHT_HOURS = 6;            // 12 AM .. 6 AM

  // Rooms keyed by camera number
  GG.CAMS = {
    1: { room: 'stage',     name: 'CAM 01 · Show Stage' },
    2: { room: 'arcade',    name: 'CAM 02 · Arcade Floor' },
    3: { room: 'prize',     name: 'CAM 03 · Prize Counter' },
    4: { room: 'westhall',  name: 'CAM 04 · West Gallery' },
    5: { room: 'easthall',  name: 'CAM 05 · East Gallery' },
    6: { room: 'kitchen',   name: 'CAM 06 · Galley' },
    7: { room: 'crowsnest', name: "CAM 07 · Crow's Nest" },
    8: { room: 'fathoms',   name: 'CAM 08 · Fathoms' },
  };

  // Animatronic patrol paths (room ids). Last step is the office doorway.
  GG.BEN_PATH   = ['stage', 'arcade', 'prize', 'westhall', 'leftdoor'];
  GG.CORAL_PATH = ['stage', 'kitchen', 'easthall', 'rightdoor'];

  // Baseline AI level per hour (index 0 = 12 AM). Custom night overrides.
  GG.LEVELS = {
    ben:    [2, 3, 5, 7, 9, 11],
    coral:  [1, 3, 5, 7, 10, 13],
    squawk: [2, 4, 6, 8, 10, 12],
    tide:   [3, 4, 6, 8, 10, 12],
  };

  GG.newState = function (opts) {
    opts = opts || {};
    const custom = opts.custom || null; // {ben,coral,squawk,tide} 0..20
    return {
      screen: 'play',
      custom: custom,
      nightLabel: custom ? 'Custom Tide' : 'Night 1',

      // clock
      hour: 0,                 // 0..5  (12AM..5AM), 6 = dawn
      hourT: 0,                // seconds into current hour
      nightT: 0,               // total seconds elapsed

      // power
      power: 100,
      powerOut: false,
      powerOutT: 0,
      powerOutPhase: 0,        // 0 dark waiting, 1 ben tune at door, 2 attack pending
      powerOutTimer: 8 + Math.random() * 14,

      // office controls
      doors:  { left: false, right: false },   // true = closed
      lights: { left: false, right: false },   // true = on
      monitorUp: false,
      cam: 1,
      pan: 0.5,                // 0 = far left, 1 = far right
      panTarget: 0.5,

      // tidecaller music box (0..100)
      musicBox: 100,
      winding: false,
      tidecallerOut: false,
      tidecallerT: 0,

      // squawk
      squawk: { agitation: 20, swooping: false, swoopT: 0 },

      // ben & coral: pos = index into path
      ben:   { pos: 0, moveT: 0, enterT: 0, inside: false, insideT: 0, attackAt: 0, gone: false },
      coral: { pos: 0, moveT: 0, enterT: 0, inside: false, insideT: 0, attackAt: 0, gone: false },

      // events the renderer/audio layer consumes: {type, ...}
      events: [],

      // ui flags
      phoneShown: false,
      camStaticT: 0,           // >0 while cameras are knocked out
      goldenBen: false,        // easter egg active on cam 3
      goldenT: 0,
      hallucT: 0,              // hallucination overlay timer
      jumpscare: null,         // {who, t}
      win: false,
      lose: null,              // 'ben' | 'coral' | 'tidecaller' | 'power'

      // easter egg input buffer
      konamiBuf: '',
    };
  };

  // AI level for a given hour, honoring custom-night overrides.
  GG.levelFor = function (S, who) {
    if (S.custom) return S.custom[who];
    const h = Math.min(S.hour, GG.LEVELS[who].length - 1);
    return GG.LEVELS[who][h];
  };

  // Power usage level shown as pips (1..6)
  GG.usageLevel = function (S) {
    if (S.powerOut) return 0;
    let u = 1;
    if (S.monitorUp) u++;
    if (S.doors.left) u++;
    if (S.doors.right) u++;
    if (S.lights.left || S.lights.right) u++;
    if (S.lights.left && S.lights.right) u++;
    if (S.winding) u++;
    return u;
  };
})();
