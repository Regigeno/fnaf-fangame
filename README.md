# Lights Out at Tallow's

*St Lucy's Eve. One night only.*

A browser horror game inspired by Five Nights at Freddy's. You have taken the night desk at Mother Tallow's Candlelight Theatre, a supper theatre that closed in 1983 after five children went missing during a birthday party. The wax cast is still there. Last from 12 AM to 6 AM.

A night takes seven minutes. Wear headphones: most of what can kill you can be heard first.

> **Content warning:** sudden loud sounds, flashing light, wax faces and the implied deaths of children. Settings has an option to reduce flashing and shake.

## Play it locally

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
npm install
npm run dev
```

Open the address it prints, normally <http://localhost:5173>. Any current desktop browser with WebGL 2 will do.

To run the production build instead:

```bash
npm run build
npm run preview
```

## Deploy to Vercel

The repo is ready to import as it is. In Vercel choose **Add New > Project**, pick this repository and press **Deploy**. `vercel.json` already sets the framework, build command, output folder and caching. There are no environment variables and no server code.

From a terminal:

```bash
npx vercel --prod
```

## Controls

| Action | Keyboard | Mouse |
| --- | --- | --- |
| Look around | `←` `→` | Move to the edges of the screen |
| Shut or open a door | `Q` left, `E` right | Click the red buttons |
| Hall light | Hold `A` left, `D` right | Hold the amber buttons |
| Raise or lower the monitor | `Space` or `S` | Click the monitor |
| Change camera | `1` to `8`, or `←` `→` | Click the map |
| Desk lamp | `F` at the desk | Click the lamp |
| Floodlight | Hold `F` on the monitor | Hold on the picture |
| Hang up the phone | `M` | Click the phone |
| Pause | `Esc` or `P` | Click Pause |

Phones and tablets get on-screen buttons. Drag to look.

## How to survive

The candle on your desk is your power. Doors, lights and the monitor all burn it faster. When it goes out, so do you.

- **Mother Tallow** comes to the right door. She never moves while you watch her, and she hums as she walks. When the humming stops, she has arrived. The floodlight softens her and slows her down.
- **Wick** runs to the left door. He wants to be looked in on, so glance at the nursery now and then. Stare at him, or put the floodlight on him, and he lights. A match strike means he is coming.
- **Dame Gossamer** follows electric light through the flue, from 1 AM. When the hatch above you opens, lower the monitor, turn everything off and sit in the dark until she leaves.
- **The Snuffer** arrives from 2 AM and puts out every light near him, at either door. If a hall light will not come on, he is standing in it. Catch him on camera with the floodlight to drive him back a room.

<details>
<summary>Spoilers: secrets and the other ending</summary>

- Five name candles are hidden around the building, on cameras 1, 2, 3, 4 and 7. Hold the floodlight and click one to light it. Each gives back a little power.
- Light all five and last the night for the good ending.
- Winning once unlocks **Midwinter**, a harder version of the night.
- The newspaper and the note on the board can be read, and the doll on the desk can be squeezed.
- Some of what you see on the cameras is not one of the four.

</details>

## How it is built

TypeScript, [three.js](https://threejs.org) and Vite. Every model, texture and sound effect is generated in code when the game loads, so there are no art files to go missing. Only the voice lines are recordings.

| Path | What is there |
| --- | --- |
| `src/game/sim.ts` | The whole night as a pure simulation: AI, power, doors, difficulty |
| `src/game/game.ts` | Input, sound cues and the flow between screens |
| `src/game/script.ts` | Phone calls, notes, epitaphs and tips |
| `src/gfx/` | Characters, rooms, office, camera feeds and film effects |
| `src/audio/` | Sound synthesis and the mixer |
| `src/ui/` | Menus, HUD and camera map |
| `test/` | Rule tests, sound tests, and scripted players that check the difficulty |

```bash
npm test
npm run typecheck
```

Difficulty is set by the tables near the top of `sim.ts`. After changing them, `npm test` plays many nights with skilled, average and novice scripted players and fails if the balance drifts.

Progress and settings are kept in the browser's local storage.

## Credits and licences

- Voices were generated with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0).
- [IM Fell English](https://fonts.google.com/specimen/IM+Fell+English) and [Share Tech Mono](https://fonts.google.com/specimen/Share+Tech+Mono) are under the SIL Open Font License.
- three.js is under the MIT licence.

This is an unofficial fan work inspired by *Five Nights at Freddy's*. It is not affiliated with or endorsed by Scott Cawthon or Steel Wool Studios, and it uses none of their characters, names or assets.
