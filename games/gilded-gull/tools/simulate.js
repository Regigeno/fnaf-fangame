/* tools/simulate.js — headless balance/logic test.
   Loads the DOM-free game logic (state.js + animatronics.js) and simulates
   full nights under different player policies.

   Run: node tools/simulate.js
*/
'use strict';
global.window = {};
require('../js/state.js');
require('../js/animatronics.js');
const GG = window.GG;

const DT = 0.1;

function simulateNight(policy, opts) {
  const S = GG.newState(opts || {});
  const maxT = GG.HOUR_SECONDS * GG.NIGHT_HOURS + 60;
  while (S.nightT < maxT) {
    S.hourT += DT;
    S.nightT += DT;
    if (S.hourT >= GG.HOUR_SECONDS) {
      S.hourT = 0;
      S.hour++;
      if (S.hour >= GG.NIGHT_HOURS) {
        return { result: 'win', power: S.power, t: S.nightT };
      }
    }
    if (!S.powerOut) {
      const lvl = GG.usageLevel(S);
      S.power -= (DT * lvl) / 11;
      if (S.power <= 0) {
        S.power = 0;
        S.powerOut = true;
        S.doors.left = S.doors.right = false;
        S.lights.left = S.lights.right = false;
        S.monitorUp = false;
        S.winding = false;
      }
    }
    policy(S, DT);
    GG.ai.update(S, DT);
    for (const ev of S.events) {
      if (ev.type === 'attack') {
        return { result: 'lose', who: ev.who, t: S.nightT, hour: S.hour, power: S.power };
      }
    }
    S.events.length = 0;
  }
  return { result: 'timeout' };
}

// ---------- policies ----------

// does absolutely nothing
function passive() {}

// winds the lullaby and calms squawk, but never touches the doors
function noDoors(S) {
  manageUtilities(S);
}

// a competent player: doors when needed, lullaby fed, squawk watched
function skilled(S) {
  manageUtilities(S);
  // doors: shut only when someone is in the doorway
  const benAtDoor = GG.ai.atDoor(S, 'ben') && !S.ben.inside;
  const coralAtDoor = GG.ai.atDoor(S, 'coral') && !S.coral.inside;
  S.doors.left = benAtDoor;
  S.doors.right = coralAtDoor;
}

function manageUtilities(S) {
  if (S.powerOut) return;
  // lullaby: wind when below 55, stop at 95
  if (S.musicBox < 55) { S.monitorUp = true; S.winding = true; }
  else if (S.musicBox >= 95) { S.winding = false; }
  // squawk: watch cam 7 when he's getting mad
  if (S.squawk.agitation > 65) { S.monitorUp = true; S.cam = 7; }
  else if (S.cam === 7 && S.squawk.agitation < 30 && !S.winding) { S.monitorUp = false; }
  if (!S.winding && S.cam !== 7) S.monitorUp = false;
  if (!S.monitorUp) S.winding = false;
}

// ---------- run batches ----------
function batch(name, policy, opts, n) {
  const tally = { win: 0 };
  let powerSum = 0, winCount = 0;
  const loseHours = {};
  for (let i = 0; i < n; i++) {
    const r = simulateNight(policy, opts);
    if (r.result === 'win') {
      tally.win++;
      powerSum += r.power; winCount++;
    } else {
      tally[r.who] = (tally[r.who] || 0) + 1;
      const h = r.hour === 0 ? '12AM' : r.hour + 'AM';
      loseHours[h] = (loseHours[h] || 0) + 1;
    }
  }
  console.log(`\n== ${name} (${n} nights) ==`);
  console.log('  results:', JSON.stringify(tally));
  if (winCount) console.log(`  avg power remaining on wins: ${(powerSum / winCount).toFixed(1)}%`);
  if (Object.keys(loseHours).length) console.log('  deaths by hour:', JSON.stringify(loseHours));
  return tally;
}

console.log('--- Gilded Gull night simulation ---');
batch('passive player (idle)', passive, null, 200);
batch('utilities only, no doors', noDoors, null, 300);
batch('skilled player', skilled, null, 300);
batch('skilled player, 4/20 custom', skilled, { custom: { ben: 20, coral: 20, squawk: 20, tide: 20 } }, 300);
batch('skilled player, all-zero custom', skilled, { custom: { ben: 0, coral: 0, squawk: 0, tide: 0 } }, 100);
