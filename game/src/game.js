// Game logic of GRAZE LINE — state machine, waves, graze/charge,
// cash-in, bosses, drafts, death. No drawing here (see render.js,
// hud.js, screens.js); no input handling here (see input.js).

import { makeRng } from './rng.js';
import { SECTORS, TIERS } from './data-sectors.js';
import { CHIPS, drawDraft } from './data-chips.js';
import { bossForSector, phaseIndex } from './data-bosses.js';
import {
  W, H, PLAY_TOP, PLAY_BOTTOM,
  makePlayer, makeEnemy, makeOrb, makeParticle,
  stepPlayer, stepBullet, distToPlayer,
} from './entities.js';
import {
  patternStream, patternRing, patternSpiral, patternAimed,
  patternWall, patternFan, patternSerpent, makeTelegraph,
} from './bullets.js';

export const FIXED_SEED = 20261202;

export function createGame(opts) {
  const o = opts || {};
  const rng = makeRng(o.seed || FIXED_SEED);
  const game = {
    rng,
    screen: 'title',        // title | play | draft | gameover
    time: 0, runTime: 0,
    score: 0, hiScore: 0, combo: 1,
    cashIns: 0, cashInScore: 0, kills: 0, bestStreak: 0,
    sectorIndex: 0, sector: SECTORS[0], wave: 1,
    waveT: 0, spawnCd: 0, patternCd: 0, bossWarn: 0,
    player: makePlayer(),
    bullets: [], enemies: [], orbs: [], particles: [], blasts: [], telegraphs: [],
    boss: null, bossPhase: 0,
    draft: [], draftHover: -1, sectorBonus: 0,
    tierIndex: 1, tier: TIERS[1],
    paused: false, blink: false, blinkT: 0,
    deathInfo: null, won: false, endless: 0,
    stars: [],
    look: o.look || '2da',
    demo: !!o.demo,
    audioMuted: false,
    onEvent: o.onEvent || null,   // (name, data) — used by the shot harness
  };
  // Seeded starfield: fixed positions, deterministic drift.
  for (let i = 0; i < 140; i++) {
    game.stars.push({ x: rng() * W, y: rng() * (H - PLAY_TOP), speed: 6 + rng() * 22, size: rng() < 0.7 ? 1 : rng() < 0.9 ? 2 : 3 });
  }
  return game;
}

// Chip-derived modifiers, recomputed from owned chips.
export function chipMods(player) {
  const has = (id) => player.chips.some((c) => c.id === id);
  return {
    grazeR: has('wide-graze') ? 1.6 : 1.0,
    chargeRate: has('double-charge') ? 2 : 1,
    shield: has('once-shield'),
    slowmo: has('slow-mo'),
    magnet: has('magnet'),
    overclock: has('overclock'),
    hitR: has('thread') ? 0.7 : 1.0,
    echo: has('echo-shot'),
    greed: has('greed'),
    phase: has('phase-step'),
    surge: has('surge'),
    hoard: has('hoard'),
  };
}

function applyChip(game, chip) {
  const p = game.player;
  p.chips.push(chip);
  if (chip.id === 'once-shield') p.shield = true;
  if (chip.id === 'hangar-graze') { /* hangar meta, informational */ }
}

function burst(game, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = game.rng() * Math.PI * 2;
    const v = speed * (0.4 + game.rng() * 0.8);
    game.particles.push(makeParticle(x, y, Math.cos(a) * v, Math.sin(a) * v, 0.5 + game.rng() * 0.4, color, 2 + game.rng() * 3));
  }
}

function startSector(game, index) {
  game.sectorIndex = index;
  game.sector = SECTORS[index];
  game.wave = 1;
  game.waveT = 0;
  game.spawnCd = 1.0;
  game.patternCd = 2.0;
  game.boss = null;
  game.bullets.length = 0;
  game.enemies.length = 0;
  game.telegraphs.length = 0;
  if (game.onEvent) game.onEvent('sector', { sector: game.sector.id });
}

export function startRun(game) {
  game.player = makePlayer();
  game.player.chips = [];
  game.score = 0; game.combo = 1; game.cashIns = 0; game.cashInScore = 0;
  game.kills = 0; game.bestStreak = 0; game.runTime = 0; game.endless = 0;
  game.won = false; game.deathInfo = null;
  game.bullets.length = 0; game.enemies.length = 0; game.orbs.length = 0;
  game.particles.length = 0; game.blasts.length = 0; game.telegraphs.length = 0;
  game.tier = TIERS[game.tierIndex];
  startSector(game, 0);
  game.screen = 'play';
  if (game.onEvent) game.onEvent('start', {});
}

function sectorClear(game) {
  const bonus = 1000 * game.sector.id + game.wave * 100;
  game.sectorBonus = bonus;
  game.score += bonus;
  game.draft = drawDraft(game.rng, game.player.chips.map((c) => c.id));
  game.draftHover = -1;
  game.screen = 'draft';
  game.bullets.length = 0;
  game.enemies.length = 0;
  if (game.onEvent) game.onEvent('draft', { sector: game.sector.id });
}

function spawnWaveEnemies(game) {
  const n = 2 + Math.min(3, game.sector.id);
  for (let i = 0; i < n; i++) {
    const kind = game.rng() < 0.6 ? 'weaver' : 'blocker';
    const x = 80 + game.rng() * (W - 160);
    game.enemies.push(makeEnemy(x, PLAY_TOP + 30 + game.rng() * 60, kind, kind === 'weaver' ? 3 : 6));
  }
}

function fireSectorPattern(game) {
  const s = game.sector;
  const speed = 130 * s.speed * game.tier.mult;
  const cx = W / 2 + (game.rng() - 0.5) * 300;
  switch (s.pattern) {
    case 'stream': patternStream(game.bullets, game.rng, cx, PLAY_TOP + 10, Math.round(6 * s.density), speed, 1.1); break;
    case 'ring': patternRing(game.bullets, game.rng, cx, PLAY_TOP + 60, Math.round(18 * s.density), speed); break;
    case 'spiral': {
      const base = game.rng() * Math.PI * 2;
      patternSpiral(game.bullets, game.rng, cx, PLAY_TOP + 50, 3, base, speed * 0.8);
      patternSpiral(game.bullets, game.rng, cx, PLAY_TOP + 50, 3, base + Math.PI / 3, speed * 0.8);
      break;
    }
    case 'aimed':
      for (const e of game.enemies.slice(0, 2)) patternAimed(game.bullets, game.rng, e.x, e.y, game.player.x, game.player.y, speed * 1.1);
      break;
    case 'wall': patternWall(game.bullets, game.rng, PLAY_TOP + 10, speed, game.player.x + (game.rng() - 0.5) * 200); break;
    case 'fan': patternFan(game.bullets, game.rng, cx, PLAY_TOP + 10, Math.round(9 * s.density), speed, 1.5); break;
    case 'serpent': patternSerpent(game.bullets, game.rng, cx, PLAY_TOP + 20, game.time, speed); break;
    default: patternStream(game.bullets, game.rng, cx, PLAY_TOP + 10, 6, speed, 1.0);
  }
}

function spawnBoss(game) {
  const def = bossForSector(game.sector.id);
  if (!def) return;
  game.boss = {
    def, name: def.name, x: W / 2, y: PLAY_TOP + 110,
    hp: def.hp, maxHp: def.hp, phase: 0, phases: def.phases,
    color: def.color, t: 0, fireCd: 1.5, warnCd: 0,
  };
  game.bossPhase = 0;
  game.telegraphs.push(makeTelegraph(W / 2, PLAY_TOP + 110, `${def.name} — ${def.phases[0].note}`, 1.6));
  if (game.onEvent) game.onEvent('boss', { name: def.name });
}

function fireBossPattern(game) {
  const b = game.boss;
  const phase = b.phases[b.phase];
  const speed = 150 * game.sector.speed * game.tier.mult;
  const p = game.player;
  switch (phase.pattern) {
    case 'spiral':
      patternSpiral(game.bullets, game.rng, b.x, b.y + 30, 4, b.t * 1.7, speed * 0.75);
      break;
    case 'ring': patternRing(game.bullets, game.rng, b.x, b.y + 30, 22, speed); break;
    case 'fan': patternFan(game.bullets, game.rng, b.x, b.y + 30, 11, speed, 1.8); break;
    case 'aimed': patternAimed(game.bullets, game.rng, b.x, b.y + 30, p.x, p.y, speed * 1.15); break;
    case 'wall': patternWall(game.bullets, game.rng, b.y + 60, speed, p.x); break;
    case 'serpent': patternSerpent(game.bullets, game.rng, b.x, b.y + 30, b.t, speed); break;
    default: patternStream(game.bullets, game.rng, b.x, b.y + 30, 6, speed, 1.0);
  }
}

function killPlayer(game, bullet) {
  const p = game.player;
  if (p.invuln > 0 || !p.alive) return;
  const mods = chipMods(p);
  if (p.shield) {
    p.shield = false;
    p.invuln = 2.5;
    game.blasts.push({ x: p.x, y: p.y, life: 0.5, maxLife: 0.5 });
    game.bullets.length = 0;
    burst(game, p.x, p.y, '#e8e8e8', 24, 200);
    if (game.onEvent) game.onEvent('shield', {});
    return;
  }
  const kindName = bullet.kind === 'orb' ? 'SPIRAL ORB' : bullet.kind === 'shard' ? 'SERPENT SHARD' : 'AIMED DART';
  const d = distToPlayer(p, bullet);
  p.lives -= 1;
  p.combo = 1;
  p.grazeStreak = 0;
  game.deathInfo = {
    x: bullet.x, y: bullet.y, age: 0,
    cause: `${kindName} — GRAZE WAS ${(d - p.hitR).toFixed(1)}px AWAY`,
    detail: `A ${kindName.toLowerCase()} touched your hitbox. The graze ring is ${Math.round(p.grazeR)}px — stay inside it, outside the bullet.`,
  };
  burst(game, p.x, p.y, '#ff2e88', 40, 320);
  burst(game, p.x, p.y, '#c8ff00', 24, 220);
  if (game.onEvent) game.onEvent('death', { lives: p.lives });
  if (p.lives <= 0) {
    p.alive = false;
    p.credits = Math.max(0, p.credits - 1);
    gameOver(game);
  } else {
    p.invuln = 2.5;
    game.bullets.length = 0;
    p.x = W / 2; p.y = 560;
  }
}

function gameOver(game) {
  game.screen = 'gameover';
  game.hiScore = Math.max(game.hiScore, game.score);
  if (game.onEvent) game.onEvent('gameover', { score: game.score });
}

function cashIn(game) {
  const p = game.player;
  if (p.charge < 25 || !p.alive) return;
  const mods = chipMods(p);
  const power = p.charge / 100;
  const radius = 200 + power * 420 * (mods.overclock ? 1.8 : 1);
  game.blasts.push({ x: p.x, y: p.y, life: 0.6, maxLife: 0.6 });
  let cleared = 0;
  for (const b of game.bullets) {
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    if (d < radius) { b.dead = true; cleared++; }
  }
  const gained = Math.round(cleared * 25 * (1 + power) * (mods.overclock ? 1.5 : 1) * game.combo);
  game.score += gained;
  game.cashInScore += gained;
  game.cashIns += 1;
  p.charge = 0;
  burst(game, p.x, p.y, '#c8ff00', 30, 380);
  if (game.onEvent) game.onEvent('cashin', { cleared, gained });
}

// Autopilot for demo / playtest: steer to the candidate point whose
// nearest bullet is farthest, preferring the centre of the field.
function autopilot(game, dt) {
  const p = game.player;
  const candidates = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      candidates.push({ x: p.x + dx * 90, y: p.y + dy * 70 });
    }
  }
  let best = candidates[4];
  let bestScore = -Infinity;
  for (const c of candidates) {
    if (c.x < 30 || c.x > W - 30 || c.y < PLAY_TOP + 30 || c.y > PLAY_BOTTOM - 30) continue;
    let nearest = Infinity;
    for (const b of game.bullets) {
      const d = Math.hypot(b.x - c.x, b.y - c.y);
      if (d < nearest) nearest = d;
    }
    const centrePull = 60 - Math.abs(c.x - W / 2) * 0.05;
    const s = nearest + centrePull;
    if (s > bestScore) { bestScore = s; best = c; }
  }
  p.x += (best.x - p.x) * Math.min(1, dt * 6);
  p.y += (best.y - p.y) * Math.min(1, dt * 6);
  if (p.charge >= 100) cashIn(game);
}

// ---- per-frame update ------------------------------------------------------
export function update(game, input, dt, audio) {
  game.time += dt;
  game.blinkT += dt;
  if (game.blinkT > 0.5) { game.blinkT = 0; game.blink = !game.blink; }
  if (game.deathInfo) game.deathInfo.age += dt;

  if (input.pressed.has('mute')) {
    game.audioMuted = audio.toggleMute();
  }

  if (game.screen === 'title') {
    if (input.pressed.has('confirm') || input.mousePressed) {
      if (audio) audio.ensure();
      startRun(game);
    }
    if (input.pressed.has('pick1')) game.tierIndex = 0;
    if (input.pressed.has('pick2')) game.tierIndex = 1;
    if (input.pressed.has('pick3')) game.tierIndex = 2;
    // Click a tier box.
    if (input.mousePressed) {
      const mx = input.mouseX, my = input.mouseY;
      if (my >= 520 && my <= 574) {
        const i = Math.floor((mx - 230) / 170);
        if (i >= 0 && i < 3) game.tierIndex = i;
      }
    }
    return;
  }

  if (game.screen === 'draft') {
    let pick = -1;
    if (input.pressed.has('pick1')) pick = 0;
    if (input.pressed.has('pick2')) pick = 1;
    if (input.pressed.has('pick3')) pick = 2;
    if (input.mousePressed) {
      const mx = input.mouseX, my = input.mouseY;
      if (my >= 230 && my <= 470) {
        const i = Math.floor((mx - 130) / 240);
        if (i >= 0 && i < 3) pick = i;
      }
    }
    if (input.mouseX >= 130 && input.mouseX <= 850 && input.mouseY >= 230 && input.mouseY <= 470) {
      game.draftHover = Math.floor((input.mouseX - 130) / 240);
    } else game.draftHover = -1;
    if (pick >= 0 && game.draft[pick]) {
      applyChip(game, game.draft[pick]);
      if (audio) audio.pick();
      const next = game.sectorIndex + 1;
      if (next >= SECTORS.length) {
        // Endless: loop the NULL sector, harder each loop.
        game.endless += 1;
        startSector(game, SECTORS.length - 1);
        game.sector.speed = 1.55 + game.endless * 0.12;
      } else {
        startSector(game, next);
      }
      game.screen = 'play';
    }
    return;
  }

  if (game.screen === 'gameover') {
    if (input.pressed.has('restart') || input.mousePressed) startRun(game);
    if (input.pressed.has('confirm')) game.screen = 'title';
    return;
  }

  // ---- play ----
  if (input.pressed.has('pause')) game.paused = !game.paused;
  if (game.paused) return;
  if (input.pressed.has('restart')) { startRun(game); return; }

  game.runTime += dt;
  const p = game.player;
  const mods = chipMods(p);
  p.grazeR = 34 * mods.grazeR;
  p.hitR = 5 * mods.hitR;
  p.shield = p.shield || false;

  if (game.demo) autopilot(game, dt);
  else stepPlayer(p, input, dt, mods);
  if (input.pressed.has('charge') || (input.mousePressed && game.screen === 'play')) {
    if (p.charge >= 25) { cashIn(game); if (audio) audio.cashIn(); }
  }

  // Wave clock.
  game.waveT += dt;
  game.spawnCd -= dt;
  game.patternCd -= dt;
  const waveLen = 16;
  if (!game.boss) {
    if (game.spawnCd <= 0 && game.enemies.length < 6) {
      spawnWaveEnemies(game);
      game.spawnCd = 5 + game.rng() * 2;
    }
    if (game.patternCd <= 0) {
      fireSectorPattern(game);
      game.patternCd = Math.max(0.7, 2.4 - game.sector.density);
    }
    if (game.waveT >= waveLen) {
      game.waveT = 0;
      if (game.wave >= game.sector.waves) {
        if (bossForSector(game.sector.id)) {
          spawnBoss(game);
          if (audio) audio.bossAlarm();
        } else {
          sectorClear(game);
          if (audio) audio.sectorClear();
          return;
        }
      } else {
        game.wave += 1;
        game.telegraphs.push(makeTelegraph(W / 2, 300, `WAVE ${game.wave}`, 1.0));
      }
    }
  }

  // Boss behaviour.
  if (game.boss) {
    const b = game.boss;
    b.t += dt;
    b.x = W / 2 + Math.sin(b.t * 0.35) * 140;
    b.y = PLAY_TOP + 110 + Math.sin(b.t * 1.3) * 24;
    b.fireCd -= dt;
    if (b.fireCd <= 0) {
      fireBossPattern(game);
      b.fireCd = Math.max(0.55, 1.5 - b.phase * 0.25 - game.sector.density * 0.4);
    }
    const frac = b.hp / b.maxHp;
    const ph = phaseIndex(b.def, frac);
    if (ph !== b.phase) {
      b.phase = ph;
      game.bossPhase = ph;
      game.telegraphs.push(makeTelegraph(b.x, b.y + 80, b.phases[ph].note, 1.6));
      game.bullets.length = 0;
      burst(game, b.x, b.y, b.color, 30, 260);
      if (audio) audio.bossAlarm();
    }
    // Player shots vs boss.
    for (const s of p.shots) {
      if (s.dead) continue;
      if (Math.hypot(s.x - b.x, s.y - b.y) < 46) {
        s.dead = true;
        b.hp -= 1;
        game.score += 5;
        if (b.hp <= 0) {
          burst(game, b.x, b.y, b.color, 60, 420);
          burst(game, b.x, b.y, '#ffffff', 30, 300);
          game.kills += 1;
          game.score += 5000 * game.sector.id;
          game.boss = null;
          if (game.sector.id === 8) {
            game.won = true;
            gameOver(game);
            return;
          }
          sectorClear(game);
          if (audio) audio.sectorClear();
          return;
        }
      }
    }
  }

  // Enemies drift + fire.
  for (const e of game.enemies) {
    e.t += dt;
    e.y += e.vy * dt * 0.6;
    e.x += Math.sin(e.t * 1.8) * 24 * dt;
    e.fireCd -= dt;
    if (e.fireCd <= 0 && e.y < 420) {
      patternAimed(game.bullets, game.rng, e.x, e.y, p.x, p.y, 150 * game.sector.speed);
      e.fireCd = 2.2 + game.rng();
    }
    if (e.y > PLAY_BOTTOM) e.dead = true;
    for (const s of p.shots) {
      if (s.dead || e.dead) continue;
      if (Math.hypot(s.x - e.x, s.y - e.y) < 22) {
        s.dead = true;
        e.hp -= 1;
        if (e.hp <= 0) {
          e.dead = true;
          game.kills += 1;
          game.score += e.score * game.combo;
          burst(game, e.x, e.y, '#e8e8e8', 14, 180);
          game.orbs.push(makeOrb(e.x, e.y, 50));
          if (audio) audio.shoot();
        }
      }
    }
  }
  game.enemies = game.enemies.filter((e) => !e.dead);

  // Player shots move.
  for (const s of p.shots) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.y < PLAY_TOP - 20 || s.x < -20 || s.x > W + 20) s.dead = true;
  }
  p.shots = p.shots.filter((s) => !s.dead);

  // Bullets move, graze, hit.
  const slowmo = mods.slowmo && input.held.has('focus');
  const timeScale = (slowmo ? 0.5 : 1) * (mods.surge && p.charge >= 100 ? 0.85 : 1);
  for (const b of game.bullets) {
    stepBullet(b, dt * timeScale);
    if (b.dead || !p.alive) continue;
    const d = distToPlayer(p, b);
    if (!b.grazed && d < p.grazeR + b.r && d > p.hitR + b.r) {
      b.grazed = true;
      p.grazeStreak += 1;
      p.grazeTotal += 1;
      game.bestStreak = Math.max(game.bestStreak, p.grazeStreak);
      game.combo = Math.min(8, 1 + Math.floor(p.grazeStreak / 10));
      p.charge = Math.min(100, p.charge + 3 * mods.chargeRate);
      const pts = 10 * game.combo * (mods.greed ? 2 : 1);
      game.score += pts;
      game.orbs.push(makeOrb(b.x, b.y, 10));
      burst(game, b.x, b.y, '#c8ff00', 3, 90);
      if (p.charge >= 100 && p.charge - 3 * mods.chargeRate < 100 && audio) audio.chargeFull();
      else if (audio) audio.graze();
      if (mods.hoard && p.grazeTotal % 100 === 0 && p.lives < 5) p.lives += 1;
    } else if (d < p.hitR + b.r) {
      killPlayer(game, b);
      if (game.screen !== 'play') return;
    }
  }
  game.bullets = game.bullets.filter((b) => !b.dead);

  // Orbs drift to the player (magnet) and score on pickup.
  for (const o of game.orbs) {
    o.t += dt;
    if (mods.magnet) {
      const dx = p.x - o.x, dy = p.y - o.y;
      const d = Math.hypot(dx, dy) || 1;
      o.x += (dx / d) * 260 * dt;
      o.y += (dy / d) * 260 * dt;
    } else {
      o.y += o.vy * dt;
    }
    if (Math.hypot(o.x - p.x, o.y - p.y) < 18) {
      o.dead = true;
      game.score += o.value * game.combo;
    }
    if (o.y > H + 20) o.dead = true;
  }
  game.orbs = game.orbs.filter((o) => !o.dead);

  // Telegraphs, particles, blasts decay.
  for (const tg of game.telegraphs) tg.life -= dt;
  game.telegraphs = game.telegraphs.filter((tg) => tg.life > 0);
  for (const pt of game.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
  }
  game.particles = game.particles.filter((pt) => pt.life > 0);
  for (const bl of game.blasts) bl.life -= dt;
  game.blasts = game.blasts.filter((bl) => bl.life > 0);

  // Music tick (time-based, not seeded — sound only, never gameplay).
  if (audio && game.screen === 'play') audio.musicTick(performance.now());
}

// ---- scripted states for screenshots --------------------------------------
// Jump the game into a named, deterministic showcase state. These are real
// game states reached through the same state machine the player uses.

export function jumpToShot(game, name, audio) {
  // NOTE: startRun() replaces game.player, so grab the player AFTER it.
  if (name === 'cover') {
    startRun(game);
    const p = game.player;
    game.sectorIndex = 7;
    game.sector = SECTORS[7];
    // Final wave of the final sector, boss in its last phase: the cover
    // must read as the climax of the run, not an early wave.
    game.wave = 3;
    game.score = 286450;
    game.hiScore = 286450;
    game.combo = 8;
    p.charge = 100;
    p.grazeTotal = 386;
    p.grazeStreak = 63;
    p.lives = 3;
    p.chips = [CHIPS[0], CHIPS[1], CHIPS[3]];
    p.shield = true;
    // The ship sits INSIDE the lower curtain, ring lit, mid-graze —
    // not stranded alone under an empty floor.
    p.x = 430;
    p.y = 505;
    p.focus = true;
    spawnBoss(game);
    game.boss.phase = 2;
    game.boss.hp = Math.round(game.boss.maxHp * 0.3);
    game.bossPhase = 2;
    // Only the FINAL COIL warning stays on screen; the spawn warning is cleared.
    game.telegraphs.length = 0;
    // The curtain is composed by hand (deterministic, no rng) so it
    // fills the WHOLE frame — including the lower third that used to be
    // empty gradient. Every bullet drifts slowly, and the nearest one
    // stays ~85px from the ship: inside the picture, outside the graze
    // ring, far outside the hitbox, so the staged frame is stable.
    const B = (x, y, vx, vy, kind) => {
      game.bullets.push({ x, y, vx, vy, kind, r: 6, grazed: false, dead: false, spin: 0 });
    };
    // Spiral arms winding out of the boss (upper frame).
    for (let arm = 0; arm < 3; arm++) {
      for (let i = 0; i < 10; i++) {
        const r = 34 + i * 15.8;
        const a = arm * (Math.PI * 2 / 3) + r * 0.022;
        B(480 + Math.cos(a) * r, 215 + Math.sin(a) * r, Math.cos(a) * 26, Math.sin(a) * 26, 'shard');
      }
    }
    // A fan of darts at mid distance under the boss.
    for (let i = 0; i < 13; i++) {
      const a = Math.PI / 2 + (i - 6) * 0.11;
      B(480 + Math.cos(a) * 128, 250 + Math.sin(a) * 128, Math.cos(a) * 30, Math.sin(a) * 30, 'dart');
    }
    // Two rings flanking the ship in the lower half.
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      B(640 + Math.cos(a) * 105, 425 + Math.sin(a) * 105, Math.cos(a) * 22, Math.sin(a) * 22, 'orb');
    }
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      B(235 + Math.cos(a) * 88, 450 + Math.sin(a) * 88, Math.cos(a) * 22, Math.sin(a) * 22, 'orb');
    }
    // Diagonal shard lines from the boss down to both lower corners.
    for (let i = 1; i <= 9; i++) {
      const t = i / 10;
      B(480 - 330 * t, 265 + 320 * t, -14, 14, 'shard');
      B(480 + 335 * t, 265 + 320 * t, 14, 14, 'shard');
    }
    // Two descending stream rows across the bottom, with a lane gap
    // under the ship so the weave line stays readable. R3 adds a
    // THIRD row hugging the ship's graze ring: the R2 cover's lower
    // third read empty even with two rows, because the bright wash
    // swallowed them — the third row + the darker floor fix that.
    for (const rowY of [552, 585, 632]) {
      for (let x = 90; x <= 880; x += 44) {
        if (Math.abs(x - 430) < 70) continue;
        B(x, rowY, 0, 34, (x / 44) % 5 === 0 ? 'shard' : 'orb');
      }
    }
    // A low fan of darts rising under the boss, filling the middle band
    // between the serpent and the ship.
    for (let i = 0; i < 9; i++) {
      const a = Math.PI / 2 + (i - 4) * 0.16;
      B(480 + Math.cos(a) * 210, 300 + Math.sin(a) * 210, Math.cos(a) * 26, Math.sin(a) * 26, 'dart');
    }
    // Two escort enemies flanking the serpent's coil (R3: moved in from
    // the frame edges, where they read as stray grey triangles).
    game.enemies.push(makeEnemy(300, 292, 'weaver', 3));
    game.enemies.push(makeEnemy(660, 292, 'blocker', 6));
    for (const [ox, oy] of [[330, 560], [520, 575], [610, 540], [250, 520], [700, 590], [150, 600]]) {
      game.orbs.push(makeOrb(ox, oy, 10));
    }
    // Graze sparks hugging the ship's ring — proof of a live graze.
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.2;
      const gx = p.x + Math.cos(a) * 48, gy = p.y + Math.sin(a) * 48;
      game.particles.push(makeParticle(gx, gy, Math.cos(a) * 12, Math.sin(a) * 12, 3.0, i % 3 === 0 ? '#ffffff' : '#c8ff00', 3 + (i % 3)));
    }
    game.telegraphs.push(makeTelegraph(745, 148, 'FINAL COIL — everything, at once', 3.0));
  } else if (name === 'draft') {
    startRun(game);
    const p = game.player;
    game.sectorIndex = 2;
    game.sector = SECTORS[2];
    game.score = 48210;
    game.hiScore = 48210;
    p.grazeTotal = 96;
    p.chips = [CHIPS[0]];
    game.draft = [CHIPS[1], CHIPS[2], CHIPS[3]];
    game.sectorBonus = 3200;
    game.screen = 'draft';
  } else if (name === 'end') {
    startRun(game);
    const p = game.player;
    game.score = 187420;
    game.sectorIndex = 5;
    game.sector = SECTORS[5];
    game.wave = 2;
    p.grazeTotal = 342;
    p.lives = 0;
    p.alive = false;
    p.chips = [CHIPS[0], CHIPS[1], CHIPS[2], CHIPS[4]];
    game.cashIns = 7;
    game.cashInScore = 42300;
    game.kills = 58;
    game.bestStreak = 61;
    game.runTime = 487;
    game.deathInfo = {
      x: 480, y: 480, age: 0,
      cause: 'SERPENT SHARD — GRAZE WAS 0.4px AWAY',
      detail: 'A serpent shard touched your hitbox. The graze ring is 54px — stay inside it, outside the bullet.',
    };
    game.hiScore = 187420;
    game.screen = 'gameover';
  } else if (name === 'title') {
    game.screen = 'title';
  }
  if (game.onEvent) game.onEvent('shot', { name });
}
