/* office.js — office view: panning, door/light buttons, easter-egg spots. */
(function () {
  const GG = (window.GG = window.GG || {});

  const office = {
    hit: null,
    doorAnim: { left: 0, right: 0 },
  };

  office.update = function (S, dt, mouseX, viewW) {
    // pan toward screen edges
    const edge = 130;
    if (mouseX != null) {
      if (mouseX < edge) S.panTarget = Math.max(0, S.panTarget - dt * 1.6 * (1 - mouseX / edge));
      else if (mouseX > viewW - edge) S.panTarget = Math.min(1, S.panTarget + dt * 1.6 * (1 - (viewW - mouseX) / edge));
    }
    S.pan += (S.panTarget - S.pan) * Math.min(1, dt * 8);

    // door shutters slide
    ['left', 'right'].forEach((side) => {
      const target = S.doors[side] ? 1 : 0;
      const cur = office.doorAnim[side];
      const speed = 3.2;
      office.doorAnim[side] = cur + Math.sign(target - cur) * Math.min(Math.abs(target - cur), dt * speed);
    });
  };

  office.nudge = function (S, dir) {
    S.panTarget = Math.max(0, Math.min(1, S.panTarget + dir * 0.34));
  };

  office.draw = function (ctx, S, t) {
    office.hit = GG.art.drawOffice(ctx, S, t, office.doorAnim);
  };

  function inBox(x, y, b) { return b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }

  /* returns an action string or null */
  office.click = function (x, y, S) {
    const h = office.hit;
    if (!h) return null;
    if (inBox(x, y, h.doorL)) return 'door:left';
    if (inBox(x, y, h.lightL)) return 'light:left';
    if (inBox(x, y, h.doorR)) return 'door:right';
    if (inBox(x, y, h.lightR)) return 'light:right';
    if (h.beak && Math.hypot(x - h.beak.x, y - h.beak.y) < h.beak.r) return 'honk';
    return null;
  };

  GG.office = office;
})();
