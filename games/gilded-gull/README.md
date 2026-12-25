# Night Watch at the Gilded Gull

A complete, original **FNAF-inspired survival horror fangame** that runs entirely in the browser. No build step, no assets to download — every sprite is drawn procedurally on canvas and every sound is synthesized live with the Web Audio API.

You are the new night watchman at the **Gilded Gull**, a fog-drowned seaside boardwalk arcade. Survive from **12 AM to 6 AM** while the mascots wander the dark.

## The Cast

| Animatronic | Behavior |
|---|---|
| **Barnacle Ben** | A hulking fisherman mascot. Slow, patient, relentless. Approaches the **left** door through the arcade and prize counter. |
| **Coral** | A mermaid mascot with a too-wide smile. Fast and twitchy, approaches the **right** door — and she is *drawn to your lamp-light*. Check the right side sparingly. |
| **Captain Squawk** | A threadbare parrot in the Crow's Nest (CAM 07). Ignore him too long and he tears the camera lines out, costing you power and blinding you for 12 seconds. Watching him calms him. |
| **The Tidecaller** | A deep-sea marionette in the Fathoms basement tank. The **Tide Lullaby** music box keeps it asleep — hold the WIND button on the monitor to keep it playing. If the music stops, no door will save you. |

## How to Play

**Goal:** survive until 6 AM on one shared power supply. Doors, lights, the camera monitor, and winding the lullaby all drain power. At 0%, everything opens… and something comes to keep you company in the dark.

| Input | Action |
|---|---|
| Mouse to screen edges / ← → | Look around the office |
| Bottom bar / `S` / `Space` | Raise & lower the camera monitor |
| `1`–`8` | Switch camera |
| `A` / `D` | Toggle left / right door |
| `Q` / `E` | Toggle left / right light |
| Hold **WIND** (monitor, lower-left) | Wind the Tide Lullaby |
| `M` | Mute |

**Tips**
- Check door lights before trusting the dark. A closed door is a power leak — reopen it once they leave.
- If you hear something settle *inside* the office, cameras won't help you anymore.
- Keep one eye on Squawk's temper meter and the lullaby gauge; both kill quietly.
- Difficulty ramps every hour. Save power for 4–5 AM.

**Secrets:** the previous watchman left logs each hour. Click around the office. Some things only appear after 2 AM. Rumor says typing `1987` on the title screen stirs the water. Beat the night to unlock **Custom Tide** (AI levels 0–20); beat 4/20 for the true ending.

## Run Locally

It's a fully static site — serve the folder with anything:

```bash
npx serve .            # or
python -m http.server  # or
php -S localhost:8000
```

Then open the printed URL (e.g. http://localhost:3000). Opening `index.html` directly from disk also works in most browsers.

> Click anywhere once to enable sound (browser autoplay policy). Headphones strongly recommended.

## Deploy to Vercel

The repo is deployment-ready (`vercel.json` included, no build command needed):

```bash
npm i -g vercel
vercel        # from the repo root — accept the defaults
```

Or import the repo in the Vercel dashboard; framework preset **Other**, no build command, output directory `/`.

## Tech Notes

- **Vanilla JS + Canvas 2D + Web Audio** — zero runtime dependencies, zero asset files.
- `js/state.js` — shared constants & state factory (DOM-free).
- `js/animatronics.js` — AI behaviors (DOM-free; the whole night can be simulated headless in Node for balance testing).
- `js/audio.js` — procedural sound engine: ambience, fan hum, door servos, camera static, the Tide Lullaby music box (which slows and detunes as it dies), jumpscare screech.
- `js/art.js` — procedural renderer: office, 8 camera rooms, 4 animatronics, jumpscares, film grain, scanlines, the sweeping lighthouse beam.
- `js/game.js` / `js/office.js` / `js/cameras.js` / `js/ui.js` / `js/main.js` — orchestration, interaction, monitor, DOM screens, boot.

Night length: 80 real seconds per in-game hour (~8 minutes per night).
