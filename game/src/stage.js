// stage.js — GRAZE LINE. One job: build the four screenshot scenes.
// A staged scene is a real game state, configured deterministically from
// the fixed seed — same code path as play, same renderer, no compositing.
// The shots tool loads ?shot=<name> and screenshots what it sees, so
// every scene must read complete on the FIRST frame and stay composed
// while it drifts slowly afterwards.
import { makeStream } from './rng.js';
import { SEED } from './game.js';
import { makeBullet, makeMine } from './entities.js';
import { spawnSpiral, spawnRing, spawnLaneWall } from './patterns.js';
import { bossOfId } from './data-bosses.js';
import { chipOf } from './data-chips.js';

const W = 1280;
const H = 720;

function seedBullets(S, rng, n, yTop, yBot) {
  for (let i = 0; i < n; i += 1) {
    S.bullets.push(makeBullet(
      rng.range(40, W - 40),
      rng.range(yTop, yBot),
      rng.range(-14, 14),
      rng.range(28, 66),
      6,
      rng.pick(['shard', 'shard', 'orb', 'dart']),
    ));
  }
}

// The cover: late-phase climax. NULL SERPENT phase 3 coiled dead centre,
// a spiral curtain + readable lanes + pulse mines around it, the ship at
// the curtain's edge with its graze ring lit, CHARGE 100%, 6-digit score,
// streak ribbon hot. Nothing clipped, nothing empty.
export function stageCover(S) {
  const rng = makeStream(SEED + 7);
  S.resetRun('ACE');
  S.screen = 'play';
  S.score = 287090;
  S.charge = 100;
  S.graze = 393;
  S.streak = 47;
  S.maxStreak = 58;
  S.kills = 214;
  S.dodged = 1240;
  S.sector = 8;
  S.wave = 3;
  S.sectorData = { name: 'NULL', sub: 'SECTOR 8 · THE SERPENT', speed: 180, density: 2.1, grid: 32, patterns: ['spiral'], flavor: 'Break the coil or be the coil.' };
  S.time = 42;
  S.ship.x = 640;
  S.ship.y = 528;
  S.ship.shield = true;
  // Boss: NULL SERPENT, phase 3, coil centred, radius 280 -> 560px wide
  // (44% of the frame), fully in frame.
  const def = bossOfId('null-serpent');
  S.boss = {
    def, hp: 300, maxHp: 900,
    phase: def.phases[2], phaseIdx: 2,
    segments: [], fireT: 1, spiralA: 0.6, coilT: 0.35, flash: 0,
  };
  S.updateBossShape(0);
  // Spiral curtain around the coil, dense but laned.
  for (let arm = 0; arm < 4; arm += 1) {
    spawnSpiral(S, 640, 330, arm * 1.1 + 0.3, 9, 46, 6);
  }
  spawnRing(S, 640, 330, 22, 52);
  spawnLaneWall(S, 560, 640, 190, 58);
  spawnLaneWall(S, 470, 420, 170, 52);
  spawnLaneWall(S, 610, 880, 180, 62);
  spawnLaneWall(S, 420, 760, 160, 50);
  seedBullets(S, rng, 110, 96, 620);
  // Pulse mines as the second hazard class, placed in the open lanes.
  S.mines.push(makeMine(300, 250, 2.4));
  S.mines.push(makeMine(980, 250, 2.8));
  S.mines.push(makeMine(180, 470, 2.2));
  S.mines.push(makeMine(1100, 470, 2.6));
  S.mines.push(makeMine(640, 180, 3.0));
  S.mines.push(makeMine(420, 600, 2.5));
  S.mines.push(makeMine(980, 580, 2.4));
  S.mines.push(makeMine(240, 350, 2.7));
  S.telegraph = 'NULL SERPENT — PHASE 3/3 · FINAL COIL';
  S.banner = null;
}

// Title: the plain-text GOAL / WIN / LOSE / HOW TO PLAY screen, tier
// PILOT selected, hangar listed. No world behind it but the dim.
export function stageTitle(S) {
  S.resetRun('PILOT');
  S.screen = 'title';
  S.tierId = 'PILOT';
  S.time = 0;
}

// Choice: a real draft moment after sector 3 — three named chips with
// glyphs, text and synergy lines, score and graze carried on the header.
export function stageChoice(S) {
  S.resetRun('PILOT');
  S.screen = 'draft';
  S.score = 48210;
  S.graze = 96;
  S.maxStreak = 31;
  S.streak = 12;
  S.sector = 3;
  S.wave = 3;
  S.chips = ['wide-graze', 'double-charge', 'thin-line'];
  S.draftChoices = [
    chipOf('double-charge'),
    chipOf('once-shield'),
    chipOf('slow-mo'),
  ];
  S.time = 0;
}

// End: game over with grade, the death cause, full stats and RUN AGAIN.
// The run died in sector 6 to a spiral shard — the cause line says so.
export function stageEnd(S) {
  S.resetRun('PILOT');
  S.screen = 'gameover';
  S.score = 187420;
  S.grade = 'A';
  S.lives = 0;
  S.credits = 2;
  S.graze = 342;
  S.maxStreak = 58;
  S.streak = 0;
  S.released = 12;
  S.kills = 58;
  S.dodged = 1180;
  S.runTime = 272;
  S.sector = 6;
  S.wave = 2;
  S.sectorData = { name: 'HOLLOW', sub: 'SECTOR 6 · CHROME HYDRA', speed: 152, density: 1.75, grid: 40, patterns: ['spiral'], flavor: 'Three heads, one rhythm.' };
  S.chips = ['wide-graze', 'double-charge', 'thin-line', 'once-shield', 'slow-mo'];
  S.cause = 'KILLED BY SPIRAL SHARD — SECTOR 6 · WAVE 2';
  S.time = 0;
}

// Dispatcher: shot names the tool uses, plus the aliases it has used in
// earlier rounds (draft/gameover/play/start). Unknown names fall back
// to the cover — a screenshot must never be a blank page.
export function stageShot(S, name) {
  const n = String(name || 'cover').toLowerCase();
  if (n === 'cover' || n === 'play') stageCover(S);
  else if (n === 'title' || n === 'start') stageTitle(S);
  else if (n === 'choice' || n === 'draft') stageChoice(S);
  else if (n === 'end' || n === 'gameover') stageEnd(S);
  else stageCover(S);
}
