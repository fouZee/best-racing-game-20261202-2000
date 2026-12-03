# APEX CIRCUIT GP — 12 Circuits · 24 Rival Racers · 8 Cars · 6 Modes · 6 Conditions

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/fouZee/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/fouZee/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete, original top-down grand prix racing game that plays offline in a
desktop browser from static files. No libraries, no network requests, no
build step: serve the `game/` folder and open `index.html`.

## The game

Twelve cars on every grid. Corners reward braking early. The field stays
close.

- **12 circuits** — Ember Coast, Harbor Sprint, Pinewood Ring, Dune Runner,
  Glacier Pass, Neon Bay, Canyon Run, Volcano Rim, Farmland Loop, Coral Cay,
  Ironworks GP and Summit GP. Each is built from its own layout with named
  corners (111 corners in total, every one severity-rated), braking boards,
  kerbs, a racing line and its own scenery and surface: asphalt, packed dirt
  or ice.
- **24 named rival racers** with individual skill, aggression and consistency,
  drawn 11 at a time into each 12-car field. They brake for corners, defend
  the inside, slipstream, make mistakes under pressure and stay close enough
  to fight.
- **8 cars** — Apex F1, Vantage GT, Rally Hatch, V8 Muscle, LM Prototype,
  Kart X, Drift Coupe and Dune Buggy — each with its own silhouette and its
  own speed/acceleration/grip/drift balance, in 12 paints.
- **6 race modes** — Grand Prix (3 laps), Sprint (1), Endurance (8),
  Time Trial (solo against your own ghost), Championship (a 6-round season
  with a 25-18-15-12-10-8-6-4-2-1 points table and a fastest-lap bonus) and
  Knockout (last place eliminated every lap).
- **6 conditions** — Midday, Sunset, Night (headlights), Rain, Snowfall and
  Fog, each changing grip and visibility.
- A full race HUD: standings tower, lap counter with current/best/fastest
  lap times, minimap, speedometer, nitro meter (filled by drifting and
  slipstreaming), position with gaps ahead and behind, and a next-corner
  board that names the corner, counts down the metres and flashes BRAKE.
- Sector-validated laps (shortcuts earn nothing), start lights, a pre-race
  circuit briefing, podium and classification results, synthesized engine
  and tyre audio, skid marks, drift smoke, kerb rumble and rain spray.

## Controls

- **WASD / arrow keys** — drive
- **Space** — handbrake (drift)
- **Shift** — nitro
- **P** pause · **M** mute · **L** racing line · **R** restart · **Esc** hub
  (ends a time-trial session)
- Touch zones and mouse clicks work too.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Requires Node 22. The game itself is plain HTML/CSS/JS under `game/` and
also runs from any static file server, fully offline.

## Hand-in

`main.ts` copies `game/` and `screenshots/` to `/output` (or
`$MAKEFUN_OUTPUT_DIR`) and writes the make.fun dossier with the vendored
library in `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots in `screenshots/` are real frames rendered by the game itself
(headless Chromium, staged through `?shot=` modes in `game/src/main.js`).

## Source layout

The game is split into single-job files under `game/src/`:
`rng.js` (seeded randomness), `tracks.js` (circuit building, corners,
braking boards), `cars.js`, `rivals.js`, `modes.js`, `weather.js`,
`physics.js` (arcade car model), `ai.js` (rival drivers), `race.js`
(race state, laps, positions, results), `particles.js`, `render.js`,
`hud.js`, `screens.js` (hub and results), `audio.js`, `input.js` and
`main.js` (game loop and screens).

MIT licensed. Built for the make.fun bounty
[best-racing-game-20261202-2000](https://make.fun/bounty/best-racing-game-20261202-2000).
