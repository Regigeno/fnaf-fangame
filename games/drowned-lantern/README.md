# The Drowned Lantern

An original, browser-based FNAF-inspired survival horror fangame. You are the night watchman at **The Drowned Lantern**, a chowder house built into the shell of the Gannet Rock lighthouse. The restaurant closed in 1994. The show machines did not.

Survive one complete night, **12 AM–6 AM**, while managing a single power reserve, two security doors, a vent seal, two door lights, and a nine-camera surveillance network.

> **Content warning:** sudden loud sounds, flashing images, and sustained dread. Headphones recommended. An in-game option reduces flashing/static.

## Features

- **Complete 12 AM–6 AM night** with hour-by-hour AI escalation and a 6 AM victory sequence.
- **Three original animatronics with interlocking behavior:**
  - **Old Wick**, the lantern-headed keeper, advances through the west rooms and must be stopped at the left door.
  - **Mur**, an anglerfish vent-dweller, moves only while the camera rig is powered — every camera check gives it an opening.
  - **Bellow**, a pressure-suit diver in The Hold, unwinds unless you watch CAM 08. Ignore the gauge and he comes for the right door.
- **Full security office** with animated doors, vent seal, hand-on-the-switch door lights, a spinning desk fan, a porthole, and a roaming lighthouse beam.
- **Ten camera feeds** (including an audio-only galley and a hidden frequency), a clickable service map, tracking noise, scanlines, and camera-switch static.
- **Resource management:** doors, vent seal, lights, and cameras all drain the same reserve. At 0% the building goes dark and the lantern keeps turning without you.
- **Fully procedural art and sound:** every sprite, room, texture, ambient drone, foghorn, footstep, whisper, and jumpscare is generated at runtime. There are no external art or audio files to load, hotlink, or license.
- **Lore and secrets:** recoverable case files, a clickable tide chart, a rare after-hours silhouette, and a hidden CAM 00 unlocked after 3 AM.
- **Persistent settings and unlocks** via `localStorage`, a reduced-flashing mode, fullscreen support, and touch-friendly controls.

## Quick start

Requires **Node.js 18+** and npm.

```bash
npm install
npm run dev
```

Open the printed local URL (default `http://localhost:5173`). Click **Begin the Night** — the first click also starts the Web Audio soundscape.

Other commands:

```bash
npm run build     # type-check + production build into dist/
npm run preview   # serve the production build locally
npm test          # run the simulation test suite
```

## Controls

| Input | Action |
| --- | --- |
| `A` | Toggle left security door |
| `D` | Toggle right security door |
| `F` | Toggle right vent seal |
| Hold `Q` | West doorway light |
| Hold `E` | East doorway light / vent |
| `Space` | Raise / lower camera |
| `Esc` | Lower camera |
| Mouse / touch | All on-screen controls and camera map |

The office poster is clickable. The service map has a dead frequency that only answers after 3 AM.

## How to survive

- **Listen first.** Old Wick's footsteps and bell come from the left. Mur clicks and whispers near the right vent. Bellow's heavy boots and sonar ping mean the right door must be shut.
- **Do not camp the camera.** Mur only moves while the camera is raised. Raise it to check CAM 08, then put it down.
- **Do not ignore The Hold.** Bellow's gauge drains whenever CAM 08 is not being watched. A short check restores it; zero pressure starts a countdown.
- **Spend power deliberately.** Lights are momentary, doors should be closed only when needed, and the vent seal is Mur's only counter.
- **At 0% power** every defense opens. The office fan stops. The music box starts. The lantern beam keeps sweeping.

## Deploying to Vercel

This repo is preconfigured for Vercel with `vercel.json` (Vite framework, `dist` output, SPA rewrite).

1. Push the repository to GitHub/GitLab/Bitbucket.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Leave the detected settings as-is (`npm install`, `npm run build`, output `dist`).
4. Deploy. No environment variables, serverless functions, or external services are required.

You can also deploy with the Vercel CLI:

```bash
npx vercel --prod
```

## Project structure

```text
src/
  App.tsx                 Game loop, input, persistence, screen flow
  components/             Menu, HUD, camera map, end screens
  game/
    Game.ts               Deterministic simulation and AI state machine
    config.ts             AI tables, power costs, camera definitions
    audio.ts              Procedural Web Audio soundscape
    art.ts                Original vector animatronic sprites and effects
    renderOffice.ts       Security office renderer
    renderCameras.ts      Camera room renderers
    renderJumpscare.ts    Jumpscare presentation
    lore.ts               Case files and death text
    storage.ts            Versioned localStorage save data
    Game.test.ts          Mechanics and balance simulation tests
```

## Testing

`npm test` runs 13 simulation tests covering the clock/victory path, power drain and blackout, each animatronic's attack and counter, secret-camera unlock rules, snapshot immutability, deterministic RNG, and a 12-seed reactive-defender balance simulation. The same logic is what runs in the browser — there is no separate "test mode" ruleset.

## Assets and dependencies

All visual and audio assets are generated by the code in this repository. The runtime dependencies are React and ReactDOM; Vite, TypeScript, and Vitest are development-only. There are no CDN assets, remote fonts, tracking scripts, or network calls during play. A production `npm audit --omit=dev` reports zero vulnerabilities.

## Spoilers

- Clicking the tide chart cycles its poster art. The third version hides a recovered tape.
- After 3 AM, a `?` appears at the top of the camera map. It opens CAM 00, the Lamp Room.
- Between 4 AM and 5 AM, a small silhouette sometimes appears in the Supply Closet when the beam passes.
- Surviving the night unlocks the Low Tide incident report. The hidden poster and CAM 00 unlock additional case files.

## Disclaimer

This is a non-commercial fan project inspired by the survival-horror genre. It is not affiliated with or endorsed by Scott Cawthon or the Five Nights at Freddy's franchise. All characters, names, artwork, writing, and sounds here are original.