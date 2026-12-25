/* MIDNIGHT AT THE MOTH & MOON — game logic */
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

/* ---------------- Characters & rooms ---------------- */
const ROOMS = {
  stage:    { label:'CAM 1A — SHOW STAGE', cls:'scene-stage', title:'THE MOONLIGHT STAGE', desc:'Mabel & Oswald opened every show here from 1969 to 1974. The curtain has not moved since. Except when it has.' },
  dining:   { label:'CAM 1B — DINING ROOM', cls:'scene-dining', title:'DINING ROOM', desc:'Moon-moth lamps over every table. The festival banners from July 1974 are still up. Nobody took them down. Nobody wanted to touch them.' },
  arcade:   { label:'CAM 2 — ARCADE ROW', cls:'scene-arcade', title:'ARCADE ROW', desc:'Mothball machines and a prize counter. One cabinet still takes tokens at night. It pays out in moths.' },
  lefthall: { label:'CAM 3 — WEST HALL', cls:'scene-hall', title:'WEST HALL → YOUR LEFT DOOR', desc:'Waitress station, then your office. If she is standing at the far end, she is already deciding.' },
  righthall:{ label:'CAM 4 — EAST HALL', cls:'scene-hall', title:'EAST HALL → YOUR RIGHT DOOR', desc:'The old watchman\'s corridor. Oswald patrols it the way Finch used to. Slowly. Only when unwatched.' },
  kitchen:  { label:'CAM 5 — KITCHEN (NO VIDEO)', cls:'scene-kitchen', title:'KITCHEN', desc:'Camera dead since 1974. Sound only. Pots still fall here on nights when nobody is in the building. You are in the building.' },
  backroom: { label:'CAM 6 — BACKROOM', cls:'scene-backroom', title:'BACKROOM / PARTS', desc:'Spare heads. Spare wings. A spare something on the third hook that the inventory sheet does not list.' },
};
const LORE_NOTES = [
  '— from E. Finch\'s notebook, p.1 —\n"Day 3. Mabel watches the moon window. Oswald watches ME, but only when the cameras don\'t. Fair enough. I watch him back. We have an understanding."',
  '— from E. Finch\'s notebook, p.7 —\n"There is a third one. Tall. Wears the usher\'s cap from the old picture palace days. He stands in the office doorway of the CAMERA BLIND SPOT. If you hear whispering, do not look at him. Look at anything else. Look at the cameras."',
  '— from E. Finch\'s notebook, last page —\n"She doesn\'t hate the dark. She hates WASTED light. Every lamp left burning is a door you cannot close later. I left mine on all night, every night, like a fool. Finch, E. — final entry, July 1974."',
];

function figureSVG(kind, scale = 1) {
  const eyes = kind === 'gold' ? '#fff6c9' : kind === 'oswald' ? '#bfe6ff' : kind === 'usher' ? '#ff3b46' : '#ffe9a8';
  const body = kind === 'usher' ? '#050508' : kind === 'oswald' ? '#101820' : kind === 'gold' ? '#2a2110' : '#0b0b0e';
  if (kind === 'oswald') return `<svg width="${170*scale}" height="${210*scale}" viewBox="0 0 170 210"><path d="M25 48 L40 8 L62 38 M145 48 L130 8 L108 38" fill="${body}"/><ellipse cx="85" cy="92" rx="62" ry="80" fill="${body}"/><ellipse cx="85" cy="150" rx="40" ry="46" fill="#1b2833" opacity=".8"/><circle cx="62" cy="78" r="17" fill="#e9f4ff"/><circle cx="108" cy="78" r="17" fill="#e9f4ff"/><circle cx="62" cy="80" r="6" fill="${eyes}"/><circle cx="108" cy="80" r="6" fill="${eyes}"/><path d="M76 98 L85 110 L94 98" fill="#ffb347"/><path d="M62 132 Q85 142 108 132" stroke="#5b7185" fill="none" stroke-width="3"/></svg>`;
  if (kind === 'usher') return `<svg width="${120*scale}" height="${260*scale}" viewBox="0 0 120 260"><rect x="34" y="4" width="52" height="16" rx="4" fill="#141018"/><rect x="28" y="18" width="64" height="8" fill="#141018"/><ellipse cx="60" cy="52" rx="26" ry="32" fill="#cfc8b8"/><rect x="38" y="84" width="44" height="150" rx="10" fill="${body}"/><circle cx="50" cy="48" r="3.5" fill="${eyes}"/><circle cx="70" cy="48" r="3.5" fill="${eyes}"/><path d="M48 66 Q60 72 72 66" stroke="#222" fill="none" stroke-width="2"/><rect x="20" y="96" width="10" height="105" fill="${body}"/><rect x="90" y="96" width="10" height="105" fill="${body}"/></svg>`;
  // Mabel / gold moth
  return `<svg width="${200*scale}" height="${230*scale}" viewBox="0 0 200 230"><path d="M72 34 Q58 2 38 8 M128 34 Q142 2 162 8" stroke="${body}" stroke-width="6" fill="none"/><ellipse cx="52" cy="118" rx="44" ry="66" fill="${body}" transform="rotate(22 52 118)"/><ellipse cx="148" cy="118" rx="44" ry="66" fill="${body}" transform="rotate(-22 148 118)"/><ellipse cx="100" cy="118" rx="30" ry="66" fill="${body}"/><ellipse cx="100" cy="58" rx="34" ry="38" fill="${body}"/><circle cx="87" cy="52" r="6" fill="${eyes}"/><circle cx="113" cy="52" r="6" fill="${eyes}"/><path d="M86 76 Q100 84 114 76" stroke="#554a2e" fill="none" stroke-width="3"/><circle cx="52" cy="112" r="10" fill="${eyes}" opacity=".16"/><circle cx="148" cy="112" r="10" fill="${eyes}" opacity=".16"/></svg>`;
}

/* ---------------- State ---------------- */
const HOUR_LEN = 45; // seconds per in-game hour, 4.5 min night
let G = null;
function freshState(hard) {
  return {
    running:false, paused:false, over:false, hard:!!hard, outage:false,
    elapsed:0, hour:0, power:100, usage:1,
    doorL:false, doorR:false, lightL:false, lightR:false,
    monitor:false, cam:'stage', goldenCam:false,
    mabel:{ pos:0, atDoor:false, attackAt:0 },   // route idx, door = 4
    oswald:{ pos:0, atDoor:false, attackAt:0 },
    usher:{ present:false, timer:0, cooldown:18, monitorTime:0 },
    aiAcc:0, camChecks:0, doorCloses:0, scareAcc:0, startTime:Date.now(),
  };
}
const MABEL_ROUTE = ['stage','dining','arcade','lefthall','doorL'];
const OSWALD_ROUTE = ['stage','dining','kitchen','righthall','doorR'];
const roomOf = (route, pos) => route[Math.min(pos, route.length - 1)];

/* ---------------- Screens ---------------- */
function show(id) { $$('.screen').forEach(s => s.classList.remove('active')); $(id).classList.add('active'); }

/* ---------------- Phone intro ---------------- */
const PHONE = `Uh… hello? If you're hearing this, you took the job. Brave. Stupid, but brave.\n\nSo — the troupe. Mabel's sweet, really. She just… follows light and routine. Stage, dining, arcade, west hall — then she's at your left door. Oswald? East side. Kitchen, east hall, right door. He only walks when no camera's on him. Old habit. He was the watchman act.\n\nAnd… if the room goes cold and you hear whispering — that's the Usher. He's INSIDE. Don't stare at him. Get on the cameras and look anywhere else 'til he goes.\n\nKeep the power alive. Every light you waste is a door you can't close at 5AM.\n\nGood luck. Finch — uh, management. Management.`;
let phoneTimer = null;
function typePhone() {
  const el = $('#phone-text'); el.textContent = '';
  let i = 0; clearInterval(phoneTimer);
  phoneTimer = setInterval(() => {
    el.textContent = PHONE.slice(0, ++i);
    if (i % 3 === 0) Sound.phoneBlip();
    if (i >= PHONE.length) clearInterval(phoneTimer);
  }, 18);
}

/* ---------------- Camera rendering ---------------- */
function propsFor(cam) {
  const p = [];
  if (cam === 'dining') for (let i = 0; i < 5; i++) p.push(`<div class="prop table" style="left:${8+i*18}%;top:${46+(i%2)*22}%"></div>`);
  if (cam === 'arcade') for (let i = 0; i < 4; i++) p.push(`<div class="prop cabinet" style="left:${10+i*21}%;top:38%"></div>`);
  if (cam === 'stage') p.push('<div class="prop" style="left:6%;right:6%;top:32%;height:8px;background:#5a1630"></div>');
  if (cam === 'kitchen') p.push('<div class="prop shelf" style="left:12%;top:38%"></div><div class="prop shelf" style="left:12%;top:56%"></div>');
  if (cam === 'backroom') p.push('<div class="prop shelf" style="left:10%;top:34%"></div><div class="prop shelf" style="left:10%;top:52%"></div><div class="prop shelf" style="left:10%;top:70%"></div><div class="prop" style="right:14%;bottom:12%;width:90px;height:70px"></div><div class="prop" style="right:22%;bottom:12%;width:60px;height:46px"></div>');
  if (cam === 'lefthall' || cam === 'righthall') p.push('<div class="prop" style="left:44%;top:26%;width:110px;height:230px;background:rgba(0,0,0,.55)"></div><div class="prop shelf" style="left:8%;top:44%"></div><div class="prop shelf" style="right:8%;top:58%"></div><div class="prop" style="left:12%;bottom:10%;width:44px;height:60px"></div>');
  if (cam === 'kitchen') p.push('<div class="prop" style="left:38%;top:24%;width:34px;height:34px;border-radius:50%"></div><div class="prop" style="left:48%;top:24%;width:26px;height:26px;border-radius:50%"></div><div class="prop" style="right:16%;bottom:12%;width:120px;height:80px"></div>');
  if (cam === 'stage') p.push('<div class="prop" style="left:18%;bottom:14%;width:70px;height:90px"></div><div class="prop" style="right:18%;bottom:14%;width:70px;height:90px"></div>');
  return p.join('');
}
function renderCam() {
  if (!G) return;
  const cam = G.cam, room = ROOMS[cam];
  let figures = '';
  const inRoom = [];
  if (roomOf(MABEL_ROUTE, G.mabel.pos) === cam && !G.mabel.atDoor) inRoom.push('mabel');
  if (roomOf(OSWALD_ROUTE, G.oswald.pos) === cam && !G.oswald.atDoor) inRoom.push('oswald');
  if (cam === 'kitchen') {
    figures = inRoom.length ? `<div style="opacity:.55;transform:scale(.7)">${figureSVG(inRoom[0])}</div>` : '';
  } else if (G.goldenCam && cam === 'stage') {
    figures = `<div style="filter:drop-shadow(0 0 26px gold)">${figureSVG('gold')}</div>`;
  } else {
    figures = inRoom.map((k, i) => `<div style="margin:0 ${i? -30:0}px;transform:translateX(${i?70:-30}px)">${figureSVG(k)}</div>`).join('');
    if (cam === 'backroom' && Math.random() < 0.3) figures += `<div style="position:absolute;right:6%;top:24%;opacity:.8">${figureSVG('usher', .62)}</div>`;
  }
  $('#cam-scene').innerHTML = `<div class="room-art ${room.cls}"><h3>${room.title}</h3><p>${room.desc}</p>${propsFor(cam)}${cam==='backroom'?'<div class="clickable-note" id="back-note">a faded notebook…</div>':''}</div>`;
  $('#cam-figure').innerHTML = figures;
  $('#cam-label').textContent = room.label;
  let hint = '';
  if (cam === 'kitchen') hint = inRoom.length ? 'SOUND: heavy, patient breathing among the pans…' : 'SOUND: dripping. Only dripping. For now.';
  if (cam === OSWALD_ROUTE[G.oswald.pos] && !G.oswald.atDoor) hint = 'Oswald is still. He knows this camera is on him.';
  if (cam === 'stage' && G.goldenCam) hint = 'That is not Mabel. That has never been Mabel. Change the camera.';
  $('#cam-hint').textContent = hint;
  $$('.cam-btn').forEach(b => b.classList.toggle('active', b.dataset.cam === cam));
  const note = $('#back-note');
  if (note) note.addEventListener('click', cycleNote);
}
let noteIdx = 0;
function cycleNote() {
  $('#lore-note-text').textContent = LORE_NOTES[noteIdx % LORE_NOTES.length]; noteIdx++;
  $('#lore-note').classList.remove('hidden'); Sound.click();
}

/* ---------------- Office rendering ---------------- */
function renderOffice() {
  $('#door-left').classList.toggle('closed', G.doorL);
  $('#door-right').classList.toggle('closed', G.doorR);
  $('#btn-door-left').classList.toggle('active', G.doorL);
  $('#btn-door-right').classList.toggle('active', G.doorR);
  $('#btn-light-left').classList.toggle('active', G.lightL);
  $('#btn-light-right').classList.toggle('active', G.lightR);
  document.querySelector('.beam-left').classList.toggle('on', G.lightL);
  document.querySelector('.beam-right').classList.toggle('on', G.lightR);
  const fl = $('#fig-left'), fr = $('#fig-right');
  fl.innerHTML = G.mabel.atDoor ? figureSVG('mabel') : '';
  fr.innerHTML = G.oswald.atDoor ? figureSVG('oswald') : '';
  fl.classList.toggle('seen', G.lightL && G.mabel.atDoor);
  fr.classList.toggle('seen', G.lightR && G.oswald.atDoor);
  $('#usher-figure').classList.toggle('hidden', !G.usher.present);
  if (G.usher.present) $('#usher-figure').innerHTML = figureSVG('usher', 1.05);
  const threat = (G.mabel.atDoor || G.oswald.atDoor);
  $('#threat-box').classList.toggle('hidden', !threat);
  if (threat) $('#threat-text').textContent = G.mabel.atDoor && G.oswald.atDoor ? 'BOTH DOORS. NOW.' : G.mabel.atDoor ? 'SOMETHING AT THE LEFT DOOR' : 'SOMETHING AT THE RIGHT DOOR';
}
function usageCalc() {
  if (!G || G.outage) return 0;
  return 1 + (G.doorL?1:0) + (G.doorR?1:0) + (G.lightL?1:0) + (G.lightR?1:0) + (G.monitor?1:0) + (G.usher.present?1:0);
}

/* ---------------- Actions ---------------- */
function setDoor(side, val) {
  if (!G || !G.running || G.outage || G.over) return;
  const key = side === 'L' ? 'doorL' : 'doorR';
  if (G[key] !== val) { G[key] = val; if (val) G.doorCloses++; Sound.door(); }
  renderOffice();
}
function toggleDoor(side) { setDoor(side, !(side === 'L' ? G.doorL : G.doorR)); }
function toggleLight(side) {
  if (!G || !G.running || G.outage || G.over) return;
  const key = side === 'L' ? 'lightL' : 'lightR';
  G[key] = !G[key]; if (G[key]) Sound.lightOn();
  renderOffice();
  if (G[key]) { // checked the doorway
    if (side === 'L' && G.mabel.atDoor) { Sound.sting(); subtitle('MABEL. LEFT DOOR. CLOSE IT.', 1600); }
    if (side === 'R' && G.oswald.atDoor) { Sound.sting(); subtitle('OSWALD. RIGHT DOOR. CLOSE IT.', 1600); }
  }
}
function setMonitor(open) {
  if (!G || !G.running || G.outage || G.over) return;
  if (G.monitor === open) return;
  G.monitor = open;
  $('#monitor').classList.toggle('hidden', !open);
  if (open) { Sound.camUp(); G.camChecks++; renderCam(); } else Sound.camDown();
  renderOffice();
}
let subTimer = null;
function subtitle(text, ms = 2600) {
  const el = $('#subtitle'); el.textContent = text;
  clearTimeout(subTimer); subTimer = setTimeout(() => el.textContent = '', ms);
}

/* ---------------- AI ---------------- */
function levelFor(kind) {
  const base = G.hard ? 5 : 3;
  return Math.min(16, base + G.hour * 1.7 + (kind === 'oswald' ? -1 : 0));
}
function moveChar(c, route, side) {
  // c at door?
  if (c.atDoor) return;
  c.pos++;
  if (c.pos >= route.length - 1) {
    c.pos = route.length - 1; c.atDoor = true;
    c.attackAt = G.elapsed + 4 + Math.random() * 4;
    Sound.footstep(false); subtitle(side === 'L' ? 'Heavy steps stop… just outside the left door.' : 'A slow scrape stops… just outside the right door.', 2400);
    if (side === 'L' ? G.doorL : G.doorR) { /* will be handled as blocked */ }
  } else {
    const near = c.pos >= route.length - 3;
    Sound.footstep(!near);
    if (G.monitor && G.cam === roomOf(route, c.pos)) renderCam();
  }
  renderOffice();
}
function blockedCheck(c, route, side) {
  if (!c.atDoor) return;
  const closed = side === 'L' ? G.doorL : G.doorR;
  if (closed && G.elapsed > c.attackAt - 2.2) {
    // bounced off the closed door
    Sound.knock();
    subtitle(side === 'L' ? 'A knock. Three, polite. She retreats… for now.' : 'A thud against steel. Oswald retreats… for now.', 2400);
    c.atDoor = false; c.pos = 1 + Math.floor(Math.random() * 2); // back to dining / arcade-ish
    renderOffice(); if (G.monitor) renderCam();
  } else if (!closed && G.elapsed >= c.attackAt) {
    jumpscare(side === 'L' ? 'mabel' : 'oswald');
  }
}
function aiTick() {
  // opportunity every ~4s
  if (Math.random() * 20 < levelFor('mabel')) moveChar(G.mabel, MABEL_ROUTE, 'L');
  const oswaldWatched = G.monitor && roomOf(OSWALD_ROUTE, G.oswald.pos) === G.cam && !G.oswald.atDoor;
  if (!oswaldWatched && Math.random() * 20 < levelFor('oswald')) moveChar(G.oswald, OSWALD_ROUTE, 'R');
  else if (oswaldWatched && G.monitor) renderCam();
}

/* ---------------- Usher ---------------- */
function usherTick(dt) {
  const u = G.usher;
  if (G.hour < 2) return;
  if (u.present) {
    u.timer -= dt;
    if (G.monitor) { u.monitorTime += dt; if (u.monitorTime > 0.9) { u.present = false; u.cooldown = 26 + Math.random() * 22; u.monitorTime = 0; subtitle('The cold leaves the room. He is gone. For now.', 2200); renderOffice(); } }
    else u.monitorTime = 0;
    if (u.timer <= 0 && u.present) jumpscare('usher');
  } else {
    u.cooldown -= dt;
    if (u.cooldown <= 0 && Math.random() < 0.011 + G.hour * 0.002) {
      u.present = true; u.timer = 8.5; u.monitorTime = 0;
      Sound.whisper(); Sound.heartbeat();
      subtitle('The room is cold. WHISPERING. Don\'t look at him — get on the cameras.', 3600);
      renderOffice();
    }
  }
}

/* ---------------- Endings ---------------- */
function jumpscare(kind) {
  if (!G || G.over) return;
  G.over = true; G.running = false;
  Sound.stopAmbience(); Sound.jumpscare();
  $('#scare-face').innerHTML = `<div style="transform:scale(2.6)">${figureSVG(kind === 'oswald' ? 'oswald' : kind)}</div>`;
  show('#screen-scare');
  const causes = {
    mabel: 'Mabel found the light left on for her. The last thing on the security log: "she was already in the room."',
    oswald: 'Oswald finished the patrol Finch never did. He was very thorough. He checked the office last.',
    usher: 'You looked at the Usher. Nobody looks at the Usher. The cameras found the office empty, the chair still warm.',
    power: 'The generator died, the doors sighed open, and in the dark something with wings politely introduced itself.',
  };
  setTimeout(() => {
    $('#death-cause').textContent = causes[kind] || causes.mabel;
    $('#death-stats').innerHTML = `Survived to ${fmtClock()} &nbsp;•&nbsp; Power left: ${Math.max(0, Math.floor(G.power))}% &nbsp;•&nbsp; Cameras checked: ${G.camChecks} &nbsp;•&nbsp; Doors closed: ${G.doorCloses}<br>The diner is hiring again. It is always hiring.`;
    show('#screen-gameover');
  }, 1250);
}
function startOutage() {
  G.outage = true; G.doorL = G.doorR = G.lightL = G.lightR = false; G.monitor = false;
  $('#monitor').classList.add('hidden');
  Sound.powerDown(); renderOffice();
  subtitle('POWER LOST. The doors are open. If you are very, very lucky… the hour is almost over.', 5000);
  setTimeout(() => { if (G && !G.over) { $('#fig-left').innerHTML = figureSVG('mabel'); $('#fig-left').classList.add('seen'); Sound.sting(); } }, 2600);
  setTimeout(() => { if (G && !G.over && G.outage) jumpscare('power'); }, 7000 + Math.random() * 3500);
}
function win() {
  if (G.over) return;
  G.over = true; G.running = false; Sound.stopAmbience(); Sound.chime6am();
  show('#screen-win'); $('#win-clock').textContent = '5 AM'; $('#win-body').classList.add('hidden');
  setTimeout(() => { $('#win-clock').textContent = '6 AM'; Sound.chime6am(); }, 1300);
  setTimeout(() => {
    $('#win-clock').classList.add('hidden'); $('#win-body').classList.remove('hidden');
    $('#win-stats').innerHTML = `Power left: ${Math.floor(G.power)}% &nbsp;•&nbsp; Cameras checked: ${G.camChecks} &nbsp;•&nbsp; Doors closed: ${G.doorCloses}${G.hard ? '<br><b>Hard night cleared. She will remember that, too.</b>' : ''}`;
  }, 2400);
}
function fmtClock() { return `${G.hour === 0 ? 12 : G.hour} AM`; }

/* ---------------- Main loop ---------------- */
let loopTimer = null, lastTs = 0;
function loop(ts) {
  if (!G || !G.running) return;
  const dt = Math.min(0.25, (ts - lastTs) / 1000 || 0.1); lastTs = ts;
  if (!G.paused) {
    G.elapsed += dt;
    const newHour = Math.floor(G.elapsed / HOUR_LEN);
    if (newHour !== G.hour) {
      G.hour = newHour;
      if (G.hour >= 6) { win(); return; }
      subtitle(`${fmtClock()} — ${['It begins.','The building settles. It does not sleep.','2AM. The whispering hour approaches.','3AM. She is braver now.','4AM. Hold the power. Hold your nerve.','5AM. One hour. Do not get generous with the lights.'][G.hour] || ''}`, 3200);
      Sound.footstep(true);
    }
    // power
    if (!G.outage) {
      G.usage = usageCalc();
      G.power -= dt * (0.085 + G.usage * 0.075) * (G.hard ? 1.25 : 1);
      if (G.power <= 0) { G.power = 0; startOutage(); }
    }
    // AI
    G.aiAcc += dt;
    if (G.aiAcc >= 4) { G.aiAcc = 0; aiTick(); }
    blockedCheck(G.mabel, MABEL_ROUTE, 'L');
    blockedCheck(G.oswald, OSWALD_ROUTE, 'R');
    usherTick(dt);
    // ambient scares
    G.scareAcc += dt;
    if (G.scareAcc > 14) { G.scareAcc = 0; if (Math.random() < 0.4) { $('#office-flash').style.opacity = .16; setTimeout(() => $('#office-flash').style.opacity = 0, 90); Sound.footstep(true); } }
    // HUD
    $('#clock').textContent = fmtClock();
    $('#power-pct').textContent = `${Math.max(0, Math.ceil(G.power))}%`;
    const pf = $('#power-fill'); pf.style.width = `${Math.max(0, G.power)}%`; pf.classList.toggle('low', G.power < 25);
    $('#usage-pips').textContent = '▮'.repeat(Math.max(1, G.usage));
    if (G.lightL || G.lightR || G.doorL || G.doorR || G.monitor) renderOfficeThrottled();
  }
  loopTimer = requestAnimationFrame(loop);
}
let renderAcc = 0;
function renderOfficeThrottled() { const n = performance.now(); if (n - renderAcc > 400) { renderAcc = n; renderOffice(); } }

function startNight(hard) {
  G = freshState(hard); G.running = true;
  $('#night-label').textContent = hard ? 'Night 1 — HARDER' : 'Night 1';
  $('#win-clock').classList.remove('hidden');
  show('#screen-game');
  $('#monitor').classList.add('hidden'); $('#lore-note').classList.add('hidden'); $('#pause-menu').classList.add('hidden');
  Sound.unlock(); Sound.startAmbience();
  renderOffice(); renderCam();
  subtitle('12 AM — First night. Watch the stage. Mind the power.', 3600);
  cancelAnimationFrame(loopTimer); lastTs = performance.now();
  loopTimer = requestAnimationFrame(loop);
}
function quitToTitle() {
  if (G) { G.running = false; } cancelAnimationFrame(loopTimer); Sound.stopAmbience(); show('#screen-title');
}

/* ---------------- Wiring ---------------- */
function bind(id, ev, fn) { const el = $(id); if (el) el.addEventListener(ev, e => { fn(e); el.blur && el.blur(); }); }
bind('#btn-new', 'click', () => { Sound.unlock(); Sound.click(); show('#screen-intro'); typePhone(); });
bind('#btn-how', 'click', () => show('#screen-how'));
bind('#btn-lore', 'click', () => show('#screen-lore'));
$$('[data-back]').forEach(b => b.addEventListener('click', () => show('#screen-title')));
bind('#btn-skip-phone', 'click', () => { clearInterval(phoneTimer); $('#phone-text').textContent = PHONE; });
bind('#btn-begin', 'click', () => startNight(false));
bind('#btn-retry', 'click', () => startNight(G ? G.hard : false));
bind('#btn-harder', 'click', () => startNight(true));
bind('#btn-menu-1', 'click', quitToTitle);
bind('#btn-menu-2', 'click', quitToTitle);
bind('#btn-resume', 'click', () => { G.paused = false; $('#pause-menu').classList.add('hidden'); });
bind('#btn-quit', 'click', quitToTitle);
bind('#btn-door-left', 'click', () => toggleDoor('L'));
bind('#btn-door-right', 'click', () => toggleDoor('R'));
bind('#btn-light-left', 'click', () => toggleLight('L'));
bind('#btn-light-right', 'click', () => toggleLight('R'));
bind('#cam-toggle', 'click', () => setMonitor(!G.monitor));
$$('.cam-btn').forEach(b => b.addEventListener('click', () => {
  if (!G) return; G.cam = b.dataset.cam; G.goldenCam = Math.random() < 0.015; G.camChecks++;
  Sound.camSwitch(); renderCam(); b.blur();
}));
bind('#lore-note-close', 'click', () => $('#lore-note').classList.add('hidden'));
bind('#mabel-nose', 'click', e => { e.stopPropagation(); Sound.honk(); subtitle('Honk. Somewhere, something honks back.', 1800); });
const soundBtn = $('#btn-sound-test');
soundBtn.addEventListener('click', () => { const on = Sound.toggle(); soundBtn.textContent = on ? '♪ SOUND: ON' : '♪ SOUND: OFF'; if (on) { Sound.unlock(); Sound.honk(); } soundBtn.blur(); });

document.addEventListener('keydown', e => {
  if (!G || !G.running) return;
  const k = e.key.toLowerCase();
  if (k === 'escape') { G.paused = !G.paused; $('#pause-menu').classList.toggle('hidden', !G.paused); return; }
  if (G.paused) return;
  if (k === 'q') toggleDoor('L'); else if (k === 'e') toggleDoor('R');
  else if (k === 'a') toggleLight('L'); else if (k === 'd') toggleLight('R');
  else if (k === 'c' || k === ' ') { e.preventDefault(); setMonitor(!G.monitor); }
  else if (k === 'm') soundBtn.click();
});
/* office look-around */
document.addEventListener('mousemove', e => {
  if (!G || !G.running || G.monitor) return;
  const f = e.clientX / window.innerWidth - 0.5;
  $('#office').style.transform = `translateX(${(-f * window.innerWidth * 0.24).toFixed(0)}px)`;
});
/* raise monitor by hovering bottom edge (desktop) */
$('#cam-toggle').addEventListener('mouseenter', () => { if (G && G.running && !G.monitor) setMonitor(true); });
document.addEventListener('click', e => { if (Sound.unlock) Sound.unlock(); }, { once: true });
