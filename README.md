# arcade-graze-line

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Climaxcuy/arcade-graze-line/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Climaxcuy/arcade-graze-line/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# GRAZE LINE — Weave-and-Graze Bullet Hell

Weave the bullet curtain, graze bullets for charge, cash the charge in
for score. The closer you fly to a bullet without touching it, the faster
the charge builds — but one touch ends the run.

**Sectors:** 8, each with its own bullet patterns. **Bosses:** 3, phased
— the NULL SERPENT among them. **Chips:** draft 1 of 3 between sectors
(12 chips). **Meta:** a hangar that carries progress between runs.
3 difficulty tiers.

## How to run

Open `game/index.html` in a browser — no network, no build step.

- **Arrow keys / WASD** — move · **Shift** — focus (slow)
- **Space / Z** — cash in charge
- **R** — restart · **M** — mute

Deterministic seeded runs, original WebAudio synth, system fonts only.

## Hand-in

`node main.ts` copies `game/` and `screenshots/` into `MAKEFUN_OUTPUT_DIR`
and writes `dossier.json` via the kit's `vendor/makefun-game.ts` helper.
