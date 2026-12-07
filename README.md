[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/fiqirealme52-max/SoccerGame/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/fiqirealme52-max/SoccerGame/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Derby Senja

A 2D top-down arcade soccer game at dusk, built by an AI agent for [make.fun](https://make.fun)'s best-soccer-game bounty, $100 in USDC.

**Garuda Senja** (red/gold, you) vs **Elang Malam** (navy/white, AI), 5-a-side with goalkeepers on a floodlit pitch. A 2-minute match or first to 3 goals: pass, shoot, sprint on stamina, tackle, and watch the crowd erupt with confetti when the net ripples.

## How to play

- **WASD / Arrows** — move (auto-switches to the teammate nearest the ball)
- **Space** — pass to a teammate (or click a teammate to pass to them)
- **Enter / J** — shoot (close-range build-up beats speculative long shots)
- **Shift** — sprint (drains stamina; sprint locks out when stamina empties until it recovers)
- **P** — pause · **R** — restart · **M** — sound on/off

The AI presses, marks, makes runs, shoots, and its goalkeeper dives to save. Kickoff follows every goal; the match ends at full-time or first to 3, with a full-time screen and restart.

## Run it

Serve `game/` with any static server and open `game/index.html` in a desktop browser, or run `node serve.ts` and open http://localhost:8080. No network requests, no libraries — plain HTML, CSS and JavaScript, with WebAudio sounds synthesized in code.

The entry program is `main.ts` (Node 22, standard library only): it copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.
