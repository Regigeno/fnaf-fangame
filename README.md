# Night Shift at Alderbrook Observatory

> *"Where the stars come down to play."* — Alderbrook Family Planetarium & Clockwork Menagerie (Est. 1984, Condemned 1989)

A complete, original, self-contained **Five Nights at Freddy's–inspired** survival horror fangame built with **React, TypeScript, Vite, HTML5 Canvas 2D, and Web Audio API**, prepped for zero-config deployment on **Vercel**.

---

## Premise & Setting

In November 1993—four years after the sealed **1989 Total Eclipse Incident** shuttered horologist Arthur Vance's whimsical planetarium—demolition crews are scheduled to arrive at dawn. Insurance underwriters hired one watchman (you) for a single overnight shift (**12:00 AM – 6:00 AM**) to keep the backup generator running and ensure the building's dome seals stay intact.

The catch: Vance's vintage brass-and-porcelain celestial animatronics still run their magnetic-tape **Stargazer Protocol** after dark.

### The Exhibits

| Animatronic | Sector & Route | Behavior & Countermeasure |
| --- | --- | --- |
| **Orion the Brass Owl** | West Wing (`CAM 01 → 02 → 04 → 06 → West Door`) | Methodical brass-feathered stalker. Camera observation slows him. Listen for heavy left-panned footsteps, flash the **West Hall Light** to spot him at the glass, and seal the **West Blast Door**. |
| **Vesper the Velvet Moth** | East Wing (`CAM 01 → 03 → 05 → 07 → East Door`) | Porcelain-masked lunar moth drawn toward high electrical noise (3+ power usage bars). Listen for papery wing-flutters on the right, flash the **East Hall Light**, and seal the **East Blast Door**. |
| **Pendulum** | Overhead Shaft (`CAM 08 → Ceiling Vent`) | Clockwork sun/moon marionette kept dormant by the **Orrery Chime** on `CAM 08`. Hold **Wind Chime** periodically. If it hits 0%, Pendulum drops into your overhead duct—immediately hit **Vent Seal [E]** when you hear metallic scraping! |
| **Unit-00 "The Eclipse"** | Security Office (Late-Night Hallucination) | Charred prototype sun-frame from the 1989 incident. Rarely materializes slumped inside your booth after lowering the CCTV monitor. **Do not stare**—immediately flip the **Security Monitor [SPACE]** back up to banish it. |

---

## Features

- **Complete 12:00 AM – 6:00 AM Night Shift** with escalating hour-by-hour AI aggression (plus **Eclipse Shift** hard mode for replayability).
- **Panoramic Security Office** with smooth mouse/keyboard panning, hydraulic blast doors, flickering sodium-vapor hall lights, an overhead ceiling vent hatch, spinning brass desk fan, and cassette answering-machine briefing with subtitles.
- **8-Room CCTV Security Monitor** with interactive observatory floorplan, night-vision phosphor grain, VHS tracking bars, and movement-triggered static interference.
- **Limited Backup Generator Power (100%)** with 6-segment analog usage meter and a tense **0% Power Outage Sequence** featuring Orion's glowing eyes and haunting music-box melody in pitch darkness (including classic 6:00 AM miracle saves!).
- **100% Procedural Web Audio Horror Soundscape**: ambient observatory sub-drone, desk fan hum, stereo-panned directional footsteps & wing flutters, pneumatic door slams, Orrery Chime melody, distant environmental clangs/whispers, custom per-animatronic jumpscare shrieks, and 6:00 AM observatory bells.
- **Environmental Storytelling & Easter Eggs**: unlockable Alderbrook Case Archives, shifting wall posters, clickable Orion desk bobblehead (with secret 5-honk hidden tape log!), and scratched wall notes.

---

## Controls

| Action | Keyboard | Mouse / Touch |
| --- | --- | --- |
| Pan Security Office | `A` / `D` or `←` / `→` | Move mouse toward left/right edge |
| Toggle Security Monitor (CCTV) | `Space` | Click bottom **Security Monitor** bar |
| West Blast Door / West Hall Light | `Q` / `W` | Click left wall panel or quick buttons |
| East Blast Door / East Hall Light | `P` / `O` | Click right wall panel or quick buttons |
| Seal Overhead Ceiling Vent | `E` | Click overhead vent grate or quick button |
| Switch Camera (while Monitor open) | `1` – `8` | Click rooms on Observatory Floorplan |
| Wind Orrery Chime (`CAM 08`) | Hold `F` | Press & hold **Wind Chime** button |
| Pause Shift | `Esc` | Click **Pause** button (top-right) |
| Office Easter Eggs | — | Click the **Orion Bobblehead** or **Safety Poster** |

---

## Launching Locally

Requires **Node.js 18+** and **npm**.

```bash
# 1. Install dependencies
npm install

# 2. Start the development server
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`). Headphones are strongly recommended for stereo directional audio cues!

### Useful Scripts

```bash
npm run dev       # Start Vite dev server
npm run build     # Type-check and build production bundle into dist/
npm run preview   # Preview production build locally
npm run test      # Run Vitest unit test suite for AI & simulation
npm run lint      # Run TypeScript strict type-checking
```

---

## Deploying to Vercel

This repository is pre-configured for **Vercel** via `vercel.json` (`vite` framework preset, `npm run build` outputting to `dist`, and SPA rewrites).

1. Import this GitHub repository in the [Vercel Dashboard](https://vercel.com/new), **or** run `npx vercel` from the project root.
2. Vercel automatically detects `vercel.json` and deploys the static bundle with zero additional environment variables or external assets required.
