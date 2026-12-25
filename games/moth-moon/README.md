# Midnight at the Moth & Moon

An **original FNAF-inspired horror game** built from scratch for the browser. No engine, no build step, no external assets — all art is CSS/SVG and all sound is synthesized live with the Web Audio API.

> The Moth & Moon Diner has sat dark on Route 9 since the summer of 1974. Tonight it needs a night watchman again. The pay is $120. Nobody asked why the last watchman left only his keys, his torch, and a note: **"SHE SEES THE LIGHT."**

## Play it

**Locally (Node 18+):**
```bash
npm start          # zero-dependency dev server
# open http://localhost:3000
```
Or just open `index.html` in a browser, or serve the folder with any static host (`npx serve .`, `python -m http.server`, etc.).

**Deploy to Vercel:** this repo is prepped — import it in Vercel (or run `vercel`) with **no build command** and **no output-directory override**; `vercel.json` is already configured. It's a fully static site.

## How to survive (12AM – 6AM)

| Mechanic | How |
|---|---|
| **Look around** | Move the mouse |
| **Cameras** | Click/hover the bottom bar, or press `C` / `Space`. Click CAM buttons on the map |
| **Doors** | Side buttons or `Q` (left) / `E` (right) |
| **Doorway lights** | Side buttons or `A` (left) / `D` (right) — reveals what's standing at a door |
| **Pause / mute** | `Esc` / `M` |

- **Power is life.** Base drain plus every door, light, and the camera monitor. At 0% the doors open and the dark finishes the shift.
- Each hour (45 real seconds) the troupe gets bolder. Survive to the **6AM** screen; fail and meet the **game-over** screen.

## Know them

- **Mabel the Moth** (mascot, left route): Stage → Dining → Arcade → West Hall → **left door**. She knocks once, politely, on a closed door. Don't make her knock twice.
- **Oswald the Owl** (right route): Stage → Dining → Kitchen → East Hall → **right door**. He only moves **when no camera is watching him** — check on him, or pay for the right door.
- **The Usher** (from 2AM): never hired, never explained. If the room goes cold and whispering starts, he's already inside. **Raise the monitor and look elsewhere** until he leaves — staring gets you killed.

## Lore & secrets

Read the '74 newspaper on the title screen, take the phone message, click the faded notebook in **CAM 6 (Backroom)** for E. Finch's notes, try the nose on Mabel's office poster, and keep an eye out on CAM 1A for something gold that was never Mabel.

## Tech

- `index.html` / `css/style.css` — office, cameras, screens (pure CSS/SVG art, film grain, flicker)
- `js/game.js` — night clock, animatronic AI (hour-scaled movement levels), power economy, Usher event, outage sequence, jumpscares, win/lose states
- `js/audio.js` — procedural Web Audio: hum/drone ambience, detuned music box, footsteps, knocks, whispers, 6AM chime, jumpscare
- `server.js` — zero-dependency local server; `vercel.json` — deployment config

*An original fan-made tribute. Not affiliated with Scott Cawthon or Five Nights at Freddy's.*
