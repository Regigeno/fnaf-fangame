# The Mothglass Parlour

An original night-watch horror game. You are the last keeper of a closed moth-collection tea parlour. Survive one full night from **12 AM to 6 AM**.

This is a fan-made homage to classic security-office horror. The establishment, Keepers, art, and story are original.

## Play

The live game is a static Vite site and is ready for Vercel.

### Local launch

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

### Production build

```bash
npm install
npm run build
npm run preview
```

### Tests

```bash
npm test
```

## How to play

- Survive **12 AM–6 AM**. Difficulty rises each hour.
- Move the mouse left and right to look at the office doors. **A / D** also work.
- Hold a **hall light** to see the corridor. If a Keeper is waiting, close the door.
- Press **C** or the camera bar to raise the tablet. Click camera buttons to change rooms.
- **Vela** walks the west path. Staring at her on camera can make her retreat.
- **Bram** walks the east path and follows noise: camera flips and door slams.
- **Pip** leaves the atelier for the vents. Seal the vent with **V**.
- **The Curator** stays in his case if you check Collection Hall. If he enters the office, turn on the desk lamp with **SPACE**.
- Doors, lights, cameras, the vent seal, and the lamp all drain **power**. At 0%, the building goes dark.
- Click the desk papers for notes.

Keyboard shortcuts: **Q / E** doors, **1 / 2** hold hall lights, **C** cameras, **V** vent, **SPACE** lamp.

A debug overlay and shorter hours are available at `?debug=1`.

## Deploy on Vercel

1. Import this repository into Vercel.
2. Framework preset: **Vite**.
3. Build command: `npm run build`.
4. Output directory: `dist`.

`vercel.json` already sets those values.

## The Keepers

- **Vela**, the moth-winged hostess
- **Bram**, the candle-bearing usher
- **Pip**, the seamstress doll
- **The Curator**, who prefers an occupied case
