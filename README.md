[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/qsc985/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/qsc985/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

# Ember Clash — a two-player fighting game

**Ember**, the Fox Spark, versus **Terra**, the Stone Warden, on a sunset dojo stage.
Two fighters on one screen, health bars, a 60-second clock, and a best-of-3 match that
ends with a winner. An original game: its own fighters, art, sounds and music — drawn
and synthesized in code, no copied characters, no external assets, no network requests.

## The fight

- **Moves with different reach and recovery** — a fast jab, a long heavy kick/slam, and
  a meter-powered special: Ember's Foxfire Bolt flies across the stage, Terra's Quake
  Wave rolls along the ground. Jump over a fireball, duck a high attack, hold away to
  block (chip damage only).
- **Rounds that reward reading your opponent** — best of 3, 60-second rounds, KO or
  time-up decides the round; the meter builds as you deal and take hits, so specials
  come out when the fight gets heated.
- **Feel** — hitstop freezes the action on every landed blow, the screen shakes with
  the damage, hits burst into sparks with floating damage numbers, combos are called
  out, and a KO drops into slow motion before the big K.O. banner.
- **Look and sound** — Ember is a slim orange fox with a swaying tail and headband;
  Terra is a bulky teal stone golem with rock shoulders. The stage is a wooden dojo
  under a setting sun, with torches, lanterns and drifting embers. All sounds and the
  bass-and-hat music loop are synthesized with WebAudio.

## Controls (one keyboard, two players)

| | Player 1 — Ember | Player 2 — Terra |
| --- | --- | --- |
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Crouch | S | ↓ |
| Jab | F | K |
| Heavy | G | L |
| Special (50 meter) | F+G together | K+L together |
| Block | hold away from your opponent (or crouch) | hold away from your opponent (or crouch) |

P pauses, R rematches, M toggles the music, Enter/click starts.

## How to run it

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Or serve `game/` with any static server and open `game/index.html`. The game is
plain static files under `game/` and makes no network requests.

## Layout

- `main.ts` — the entry hand-in: copies `game/` and `screenshots/` to `/output` and
  writes `/output/dossier.json` with the vendored make.fun library.
- `game/index.html` — the page; `game/src/` holds the game, one job per file:
  `config.js` (stage and round constants), `fighters.js` (the two fighters' move
  data), `combat.js` (the fixed-step fight simulation), `render.js` (arena, fighters
  and HUD), `fx.js` (sparks, dust, embers, floating text), `audio.js` (synthesized
  WebAudio sounds and music), `input.js` (two-player keyboard), `ai.js` (the
  autopilot that stages screenshots), `shots.js` (the four screenshot scenes),
  `main.js` (boot and the game loop).
- `screenshots/` — four real renders of the game: title, mid-fight, KO, winner.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
