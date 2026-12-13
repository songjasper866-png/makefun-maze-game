[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/songjasper866-png/makefun-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/songjasper866-png/makefun-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Lanterndeep — a maze of the last light

Entry for the "Make the best maze game" bounty on make.fun:
https://make.fun/bounty/best-maze-game-20261212-1200

Carry the last lantern through eight dark, procedurally generated mazes.
The map fills in as you explore; brass keys hide in dead ends and open the
locked gates barring the way out; swirling portals fold the dark into
shortcuts; stars feed your lantern oil and chain into combo score; and from
the third descent, shadow wisps hunt your flame. When they close in, burn
oil on a lantern flare — a burst of light that reveals the maze and stuns
wisps — and follow your own fading light-footprints back out of dead ends. Every run is timed and counted —
time, steps, stars, keys, oil, and score are always on screen — and wrong
turns cost oil, so the maze is always asking what a detour is worth.

## Play

Open `game/index.html` in desktop Chrome, or serve it:

```
node serve.ts        # then open http://localhost:8080
```

- **WASD / arrow keys** — walk (hold to keep going, queue turns at corners)
- **Click a corridor** — pathfind and walk there (portal-aware; through gates, if you hold a key)
- **Space / F** (or the FLARE button) — lantern flare: -8 oil, wide light, wisps stunned
- **P** pause · **M** mute · **R** retry the maze

Eight levels grow from a 15×15 mossy maze to the 35×35 Heart of
Lanterndeep, each with its own palette, more gates, portals, and wisps.
Sound is synthesised with WebAudio; there are no assets and no network
requests — the whole game is the static files under `game/`.

## Hand in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
kit's vendored `buildDossier`.

## Layout

- `game/index.html` — page shell
- `game/src/config.js` — level table, themes, tuning
- `game/src/maze-generator.js` — labyrinth generation and fair placement
- `game/src/game-state.js` — rules: player, wisps, oil, scoring
- `game/src/renderer.js` — lantern-lit rendering, fog, minimap, HUD
- `game/src/screens.js` — title, pause, clear, and victory overlays
- `game/src/particles.js`, `game/src/audio-synth.js` — sparks and sound
- `game/src/input.js`, `game/src/shots.js`, `game/src/main.js` — controls,
  screenshot staging, boot and main loop

MIT licensed; see `LICENSE`.
