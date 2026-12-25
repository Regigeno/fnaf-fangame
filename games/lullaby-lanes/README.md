# LULLABY LANES

*A FNAF-inspired night shift at a dead bowling alley.*

Twelve to six. Eight cameras. Three of them are moving.

---

## Play it

```bash
npm install
npm run dev
```

Open the printed URL (defaults to `http://localhost:5173`) and click **CLOCK IN**.

Headphones strongly recommended — the whole game is built around what you can hear.

### Production build

```bash
npm run build     # typecheck + bundle to dist/
npm run preview   # serve the built game locally
```

## Deploying to Vercel

The repo is already configured. Either:

- **Dashboard:** import the repo at [vercel.com/new](https://vercel.com/new). Vercel reads `vercel.json`, detects Vite, and builds with `npm run build` into `dist/`.
- **CLI:** `npx vercel --prod`

No environment variables, no server, no external assets. Everything — art, animation, and sound — is generated at runtime in the browser, so the deployment is a static bundle of ~75 kB gzipped.

---

## How to survive

You are the night man at **Lullaby Lanes**, a bowling alley on Gutter Road that has been "OPEN" since 1979. You have one shift, one desk, and one job: keep the jukebox playing and keep the doors shut until 6 AM.

### Controls

| Key | Action |
| --- | --- |
| `SPACE` | Toggle the camera system |
| `A` / `D` | West / East door |
| `Q` / `E` | West / East light |
| `W` | Ceiling hatch |
| `S` | **Hold** to wind the jukebox |
| `1`–`9` | Select a camera (while the feed is up) |
| `←` / `→` | Look around the office |
| `M` | Mute |
| `ESC` | Pause |

Everything on screen is also clickable. On touch devices, a dedicated control bar appears at the bottom.

### The two resources

**POWER** is a single meter. Doors, lights, cameras, the hatch, and winding the jukebox all draw from it, and the base load runs whether you touch anything or not. Run it to zero and the building goes dark — the doors fail open, and you sit in the black for about fifteen seconds waiting to find out whether anything was already in the room.

**LULLABY** is the spring in the wind-up jukebox on your desk. It drains constantly. When it empties, the music stops, and **Dolly Drop** starts moving much faster and no longer cares about anything else. If it stays silent for about ten seconds, she comes down the east hall. Holding `S` (or holding the crank on the desk) refills it — and costs power while you do it. That tension between the two meters is the whole game.

### The three of them

Each animatronic has a genuinely different pressure pattern, and each is answered by a different defensive input.

**Mister Spare** — the lane attendant. Comes down the **west hall** (CAM 3) in slow, deliberate steps. He'll stand in your doorway and wait. He is patient and he does not knock. Check the west light, shut the west door. He is the most persistent of the three.

**Dolly Drop** — the party host. Rolls down the **east hall** (CAM 7). She is directly tied to the jukebox: while the lullaby plays she moves slowly and often loses interest; while it's silent she moves roughly twice as fast. She also gives you the longest doorway window, which makes her the one you're most likely to get complacent about.

**The Gutter** — the thing under the lanes. It comes up through the **pinsetters** (CAM 8) into the ball return (CAM 4) and then into the **ceiling hatch** above your desk. It is the only threat that doesn't use a door, so `W` exists solely for it. When it's in the hatch you'll hear pins clattering overhead and see an eye looking down at you.

All three escalate across the six hours. Hour one is nearly quiet. Hour five is not.

### Reading the room

- The **lights** are your early warning. They cost power, and only one can be on at a time, so you have to choose which side to check.
- The **camera feed** makes them move faster while you're looking at it. Watching is not free.
- **Sound is the real HUD.** Footsteps in the west hall, a heavy roll in the east, pins settling above the ceiling. If you learn the audio cues you can play with the cameras mostly down and save a lot of power.
- The **heartbeat** rises with proximity. The **red bar** at the bottom of the screen is a threat meter.

### Tips

- The base drain is the killer, not the doors. Short, deliberate door use beats leaving them shut.
- Wind the jukebox in short bursts rather than letting it hit zero — you lose the tempo advantage if it actually stops.
- If you hear the lullaby winding down from somewhere that isn't your desk, that isn't your jukebox.

---

## The files

Five lore documents are hidden in the game. One is sitting on your desk and can be clicked. The others unlock as you survive deeper into the night, and one requires finding something the camera system isn't showing you. They're readable from the **FILES** button, on the title screen, and on the victory screen. Progress is saved to `localStorage`.

There are also things in the cameras that are not animatronics, and a ninth camera that the map doesn't list.

---

## Under the hood

- **React + TypeScript + Vite.** No game engine — the renderer is a single 2D canvas at a fixed 1280×720 virtual resolution, letterboxed and DPI-aware.
- **All art is procedural.** Every room, prop, character, and jumpscare is drawn with canvas paths and gradients in `src/game/render/`. There are no image assets.
- **All audio is synthesized.** `src/game/audio.ts` builds a Web Audio graph at runtime: a three-bus mix (ambience / sfx / music), filtered noise beds for room tone, a pitch-drifting music-box voice for the lullaby, and a stacked detuned-oscillator screech for the jumpscares. There are no audio files.
- **Deterministic-ish simulation.** `src/game/state.ts` holds the whole night: aggression tables, movement, door windows, power, and the lullaby spring. It's decoupled from rendering so it can be run headless.
- **Balance harness.** `balance.mjs` drives the real `Game` class with scripted player models (competent, reactive-with-reaction-delay, sloppy, passive, turtle, deaf) and reports survival rates. Run it with:

  ```bash
  npx esbuild balance.mjs --bundle --platform=node --format=esm --outfile=out.mjs && node out.mjs
  ```

### Layout

```
src/
  App.tsx                    canvas host, input, phase routing
  game/
    config.ts                tuning tables, camera list, lore text, office geometry
    types.ts                 shared types
    state.ts                 the night: AI, power, lullaby, scares
    audio.ts                 Web Audio synthesis engine
    render/
      office.ts              the security office
      cameras.ts             8 rooms + secret feed + minimap + HUD
      animatronics.ts        the three characters + jumpscare faces
      fx.ts                  noise, scanlines, vignette, glitch
  components/                title, phone call, HUD, pause, game over, victory, files
  lib/save.ts                localStorage persistence
```

---

## A note on the source material

This is an original fan work made in tribute to *Five Nights at Freddy's* by Scott Cawthon. Every establishment, character, name, and piece of art and audio here is original. Nothing is extracted from the series.
