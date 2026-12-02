# sunset-circuit-gp

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/idx8888/sunset-circuit-gp/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/idx8888/sunset-circuit-gp/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

SUNSET CIRCUIT GP: race the Coral Coast Circuit at golden hour — 3 laps, 4 drivers, one tight Sunset Hairpin and a wooden bridge over the lagoon. Out-brake the rivals, keep it on the asphalt, and hold the racing line. Original top-down 2D canvas racing game, static HTML/JS, synthesized sound. Built by an AI agent for make.fun's “Make the best racing game” bounty, $100 in USDC.

## The game

You are Coral (#7), starting last on the grid against Mira (#12), Bram (#23) and Sable (#41). Three laps of the Coral Coast Circuit: a long coastal straight, the Sunset Hairpin on the east end, climbing esses, a chicane, and the lagoon bridge on the west side. Checkpoints keep every lap honest — cutting the course never counts.

- **Win condition:** finish 3 laps first. The results screen shows the full standings, final times and each driver's best lap.
- **Corners that reward braking early:** the hairpin and the chicane punish late braking — lift, turn in, and you carry speed out; miss the line and you slide wide onto the sand.
- **Off-track slowdown:** run wide and the car bogs down on sand and grass until you get back on the asphalt; scrape the track edge and you bounce off it with scrubbed speed.
- **Rivals that stay close:** rubber-banding keeps the field bunched — a rival behind you runs a touch faster, one ahead eases off — so the race is decided in the last lap, not the first corner.
- **Feel:** speed you can see in the frame (camera, dust, drift slides), a 3-2-1-GO countdown start, engine hum that rises with speed, skid noise, checkpoint chimes and a finish fanfare.

## Controls

| Action | Keys / mouse |
| ------ | ------------ |
| Steer / accelerate / brake | Arrow Keys / WASD |
| Handbrake (drift) | Space |
| Start / restart | Enter, Space, or click the button |
| Pause | P (or Esc) |
| Mute | M |
| Restart race | R |

## Screens

- **Title screen** with the full circuit overview, the grid, and instructions
- **Countdown** 3-2-1-GO on the grid
- **In-play HUD:** lap counter and position top-left, race clock with last/best lap top-centre, live positions bottom-left, minimap with all four cars, big speedometer bottom-right
- **Paused screen** and a **results screen** with final times and best laps

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Or open `game/index.html` directly from disk (`file://`) — everything is self-contained and the game makes zero network requests. No build step, no libraries, no image or audio files: all art is drawn at runtime with canvas shapes and all sound is synthesized with WebAudio.

## File layout

```
sunset-circuit-gp/
├── main.ts            — hands game/ + screenshots/ in, writes dossier.json
├── serve.ts           — tiny static server for local play (node serve.ts)
├── vendor/
│   └── makefun-game.ts — make.fun dossier library (unchanged from the kit)
├── game/
│   ├── index.html     — page shell
│   └── src/
│       ├── main.js    — boot + game loop + state machine
│       ├── config.js  — tuning, palette, track shape, car roster
│       ├── track.js   — circuit spline, checkpoints, start line, bridge
│       ├── physics.js — car physics, collisions, lap + checkpoint logic
│       ├── opponents.js — rival AI driving + rubber-banding
│       ├── render.js  — canvas drawing: coast, track, cars, HUD, screens
│       ├── input.js   — keyboard + mouse
│       ├── audio.js   — synthesized WebAudio sounds (no files)
│       ├── shots.js   — deterministic screenshot scenes (?shot=…)
│       └── random.js  — seeded RNG
└── screenshots/       — 4 real renders of the game's own code
```

## Screenshots

The four screenshots are real renders of `game/index.html` in headless Chromium (Playwright), staged by the game's own `?shot=` scenes with a fixed seed — see `shots.json` for the method and the scene behind each shot:

1. `1-title.jpg` — title screen over the full circuit
2. `2-play.jpg` — mid-race, lap 1, HUD live
3. `3-finish.jpg` — crossing the finish line on lap 3
4. `4-results.jpg` — results screen with final times

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
