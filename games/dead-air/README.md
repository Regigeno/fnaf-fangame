# Dead Air — WSKT-TV, Channel 08

The last episode of *Good Morning Sol* is locked in the tape vault. The studio is empty. Your shift just started, and the **ON AIR** sign is lit.

Dead Air is an original, single-player security-office horror game inspired by Five Nights at Freddy’s. Survive one shift from midnight to 6 AM. Each in-game hour lasts 45 seconds, for a total of 4½ minutes of active play.

**Content warning:** jumpscares, sudden loud sounds and flickering images. Settings include volume, sound captions and reduced motion/flashes. Start at a comfortable volume. Headphones help with directional cues.

## Launch locally

Use Node.js 22.12+ and npm. From the repository root:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`), then choose **Start shift**. Use a current browser. On phones, landscape gives the clearest view of both halls. Audio starts after a click, tap or keypress.

## Work the shift

Use the on-screen buttons or these keys:

| Keys | Action |
| --- | --- |
| Space | Raise the camera monitor or return to the office |
| 1 / 2 / 3 / 4 | Select soundstage / tape vault / west hall / east hall while monitoring |
| Q / E | Flash the west / east hall light |
| A / D | Toggle the west / east shutter |
| Esc or P | Pause; use Resume or Esc to return |
| M / F | Mute / toggle fullscreen where supported |

- **Sol** leaves the soundstage and picks a hall. Watching him on the correct feed slows him down. Three knocks mean he's at a shutter. Lower the monitor, light the hall to briefly stun him, then shut that side. Wait for the rattling to stop before reopening. At 2 AM the approach cues lose their direction. Later, he may head straight for the opposite hall.
- **Moth** travels through the signal. When you hear wings or see the interference warning, watch **CAM 02** until the meter reaches zero. Shutters won't help. Check more frequently as dawn approaches.
- **Battery** powers everything. Closed shutters cost the most, followed by lights and the monitor. Lights turn off automatically. A blackout releases both shutters and leaves you defenseless.

The game pauses when you hide the tab. Settings persist locally when browser storage is available; reloading starts a new session. If you have a quiet moment, try the small screen to the right of the color bars.

## Test and preview

```sh
npm test
npm run build
npm run preview
```

The Node tests cover both hosts, shutter timing, power failure and 100 seeded full shifts. Preview serves the production build at the URL Vite prints (normally `http://localhost:4173`).

## Deploy on Vercel

Import the repository with the game branch selected, or use `main` once merged. Use the **Vite** preset, repository root, `npm ci` install command, `npm run build` build command and `dist` output directory. Serve at the site root. No backend, secrets, environment variables or external media services are required.

All game artwork is bundled in `public/`. Web Audio synthesizes the soundscape in the browser. Anton, Barlow Condensed and IBM Plex Mono are packaged locally via Fontsource; see [font licenses](public/font-licenses.txt).
