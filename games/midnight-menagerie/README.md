# MIDNIGHT MENAGERIE

### Night Shift at Marlowe's Museum of Automata

An original FNAF-style survival horror fangame. One night. Four clockwork exhibits that want to finish their show. A generator with opinions about your survival.

**Hollow Creek, November 1987.** After thirty-three years sealed, the Marlowe Museum of Automata is reopening — and the insurance company insists on a night watchman. That's you. Sit in the watch office from **12 AM to 6 AM**, work the cameras, ration the generator, and whatever happens, **do not let them finish the waltz.**

---

## Playing

**Survive from 12 AM to 6 AM** (one in-game hour ≈ 55 seconds; a full night ≈ 5½ minutes). Everything you do costs generator power — when it hits 0%, the doors open themselves and Madame Vesper comes to pay her respects.

### The exhibits

| Exhibit | Behavior | Counter-play |
|---|---|---|
| **Madame Vesper** — the fortune teller | Stalks down the east side toward your **right door** | Check the right door light; shut the door until she retreats |
| **Corporal Brass** — the tin drummer | Marches down the west side toward your **left door**, but **only moves while his room is unobserved** | Keep CAM 02 (Workshop) / CAM 03 (West Hall) on screen to freeze him |
| **Maestro Orpheus** — the conductor | You can **hear his metronome** from the office. The longer he goes unwatched, the faster the tempo — and the faster *everything else* moves. At full tempo he forces a crescendo: the whole menagerie moves at once | Watch CAM 01 (Stage) to slow his beat |
| **Pip** — the marionette | Hangs in the glass atrium, counting the seconds you ignore him. Ignored too long, he sprints at a random door (bells and a giggle are your warning). Sometimes he is already sitting in your office chair when you lower the monitor | Glance at CAM 08 (Atrium) regularly; a closed door turns his sprint away; if he's in your chair, **raise the monitor immediately** |

### Controls

- **Mouse** for everything
- **DOOR / LIGHT** panels flank each doorway in the office
- **▲ MONITOR** button (bottom center) or **SPACE** — raise/lower the camera system
- **1–8** — switch cameras while the monitor is up
- **ESC** — pause · **M** — mute

Headphones strongly recommended — the sound is fully synthesized and positional (footsteps are panned by direction, and the Maestro's tick tells you how much trouble you're in).

### Tips from the last watchman

- Lights and doors each add a **usage bar**; so does the monitor. Usage bars = drain rate. Play at 1–2 bars when you can.
- Door lights reveal who's standing in the doorway — and sometimes you'll see eyes in the dark even with the light off.
- The exhibits get bolder every hour. 12 AM is a rehearsal; 5 AM is opening night.
- If the power dies: doors open, the room goes dark, and somewhere a music box starts. The night still ends at 6 AM. Good luck.

## Hidden things (minor spoilers)

The museum rewards the curious: a previous watchman's note, a journal that can be found by typing the clockmaker's name on the title screen, a poster that sometimes changes, a fan that appreciates attention, and a feed that occasionally shows something that isn't any of your cameras.

## Running locally

Requires [Node.js](https://nodejs.org) 18+.

```bash
npm install
npm run dev        # play at the printed localhost URL
```

Production build & preview:

```bash
npm run build      # typechecks, then bundles to dist/
npm run preview    # serve the production build locally
```

## Deploying to Vercel

The game is a fully static site — no server, no environment variables, no external assets (all art is drawn procedurally on canvas and all audio is synthesized with the Web Audio API at runtime).

- **Vercel dashboard:** import the repo; it auto-detects Vite. Build command `npm run build`, output directory `dist` (already declared in `vercel.json`).
- **CLI:** `npm i -g vercel && vercel` from the repo root.

## Tech

- **Vite + TypeScript**, zero runtime dependencies
- **Canvas 2D** — the office, all eight camera rooms, the animatronics and the jumpscares are drawn procedurally each frame (film grain, scanlines, CRT roll, vignette)
- **Web Audio API** — every sound (ambience, footsteps, door slams, the music box, the 6 AM chimes, the screams) is synthesized live; no audio files ship with the game
- Total payload: ~25 KB gzipped

## Project layout

```
src/
  main.ts    game loop, state machine, input
  game.ts    night logic: AI, power, time, doors, cameras, blackout
  art.ts     procedural rendering: office, rooms, animatronics, CCTV, scares
  audio.ts   Web Audio synthesis engine
  ui.ts      screens, HUD, camera panel, memos, lore
```

---

*Marlowe's Museum of Automata is a fictional institution. No clockwork was harmed — or wound — in the making of this game.*
