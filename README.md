# Night Shift Collection

Nine original FNAF-inspired night-watch games, gathered into one Vercel site. The home page is a menu of every shift.

## Games

- Dead Air — WSKT-TV
- Night Shift at Alderbrook Observatory
- Lights Out at Tallow's
- The Mothglass Parlour
- Midnight at the Moth & Moon
- Lullaby Lanes
- Night Watch at the Gilded Gull
- Midnight Menagerie
- The Drowned Lantern

Each game keeps its own rules, cameras, and ending. Use **ALL SHIFTS** in the corner of a game to return to the menu.

## Play locally

```bash
npm install
npm run build
npm run preview
```

Open `http://127.0.0.1:4173/`.

`npm run dev` builds the collection and starts the same preview server.

## Deploy on Vercel

1. Import this repository.
2. Build command: `npm run build`
3. Output directory: `dist`

`vercel.json` already sets those values. The build installs and compiles each game, then publishes the menu at `/` and each game at `/games/<name>/`.

## Source layout

- `hub/` — collection menu
- `games/` — each original game project
- `scripts/build.mjs` — builds every game into `dist/`
