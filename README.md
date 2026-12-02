# Ember Coast Grand Prix

[![make.fun bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![make.fun rank](https://make.fun/badge/best-racing-game-20261202-2000/aldi235/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![make.fun reward](https://make.fun/badge/best-racing-game-20261202-2000/aldi235/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete top-down racing game that runs offline in desktop Chrome from
static files — no build step, no network, no libraries. Eight cars race
over three original circuits (Ember Coast, Pinewood Switchbacks and Dusk
Dunes) with three selectable cars that handle differently, seven AI rivals
that brake for corners and keep the field close, drift physics, nitro
earned by sliding, a lap counter, position tower, minimap, speedometer,
countdown lights and a full results table.

## Play

Serve the `game/` folder with any static HTTP server and open it, e.g.:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Controls: WASD / arrow keys drive, Space drifts, Shift spends nitro,
P pauses, R restarts, M mutes. In the menu, 1–3 pick a circuit, Q/E pick
a car, L cycles laps, Enter starts; everything is clickable too.

## Layout

- `game/index.html` + `game/styles.css` — the page shell
- `game/src/tracks.js` — circuit definitions and centreline geometry
- `game/src/cars.js` — car models, rival field, starting grid
- `game/src/physics.js` — driving model, AI drivers, contact, race order
- `game/src/render-world.js` — road, scenery, skid marks, cars
- `game/src/render-hud.js` — HUD, minimap, menus, results
- `game/src/audio.js` — generated WebAudio engine sound
- `game/src/main.js` — state machine, input, main loop
- `main.ts` — hands `game/` and `screenshots/` in with `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed.
