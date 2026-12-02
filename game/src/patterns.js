// patterns.js — GRAZE LINE. One job: how bullets are born.
// Every pattern is a pure spawner: it appends bullets/mines to the state
// and nothing else. Patterns are READABLE by design — lanes have a visible
// gap, spirals rotate slowly, rings expand evenly, fans aim at where the
// ship was, never at where it will be. The scheduler below picks which
// patterns a sector may use and how fast they come.
import { makeBullet, makeMine } from './entities.js';

const TAU = Math.PI * 2;

export function spawnSpiral(S, cx, cy, angle, arms, speed, r) {
  for (let i = 0; i < arms; i += 1) {
    const a = angle + (i / arms) * TAU;
    S.bullets.push(makeBullet(
      cx + Math.cos(a) * 26, cy + Math.sin(a) * 26,
      Math.cos(a) * speed, Math.sin(a) * speed,
      r || 6, 'shard',
    ));
  }
}

export function spawnRing(S, cx, cy, n, speed, r) {
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    S.bullets.push(makeBullet(
      cx + Math.cos(a) * 20, cy + Math.sin(a) * 20,
      Math.cos(a) * speed, Math.sin(a) * speed,
      r || 6, 'orb',
    ));
  }
}

export function spawnFan(S, cx, cy, tx, ty, n, spread, speed) {
  const base = Math.atan2(ty - cy, tx - cx);
  for (let i = 0; i < n; i += 1) {
    const a = base + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread);
    S.bullets.push(makeBullet(
      cx, cy, Math.cos(a) * speed, Math.sin(a) * speed, 6, 'dart',
    ));
  }
}

// A horizontal wall with one readable gap. The gap drifts slowly so the
// player follows it instead of camping a corner.
export function spawnLaneWall(S, y, gapX, gapW, speed) {
  const step = 34;
  for (let x = 24; x <= S.bounds.w - 24; x += step) {
    if (x > gapX - gapW / 2 && x < gapX + gapW / 2) continue;
    S.bullets.push(makeBullet(x, y, 0, speed, 6, 'shard'));
  }
}

export function spawnMineField(S, n) {
  for (let i = 0; i < n; i += 1) {
    const x = S.rng.range(90, S.bounds.w - 90);
    const y = S.rng.range(120, S.bounds.h * 0.55);
    S.mines.push(makeMine(x, y, S.rng.range(2.2, 3.2)));
  }
}

// --- scheduler: what the sector fires, and when ---

// One spawner head per sector, drifting across the top of the field.
// Its x is the anchor for stream/spiral/ring patterns.
export function spawnerX(S, t) {
  const w = S.bounds.w;
  const cx = w / 2 + Math.sin(t * 0.32) * (w * 0.32);
  return cx;
}

// Wave-phase pattern tick. Called every frame while screen === 'play'
// and no boss is live. `S.spawnT` counts down; when it hits zero a
// pattern fires and the timer resets from the sector's tempo.
export function patternTick(S, dt) {
  S.spawnT -= dt;
  if (S.spawnT > 0) return;
  const sec = S.sectorData;
  const speed = sec.speed * S.speedMult;
  const cx = spawnerX(S, S.time);
  const kind = sec.patterns[Math.floor(S.rng.next() * sec.patterns.length)];
  const gapX = S.rng.range(180, S.bounds.w - 180);
  if (kind === 'stream') {
    spawnFan(S, cx, 84, S.ship.x, S.ship.y, 3, 0.5, speed * 1.5);
    S.spawnT = 0.9 / sec.density;
  } else if (kind === 'lanes' || kind === 'wall') {
    spawnLaneWall(S, 84, gapX, 150, speed);
    S.spawnT = 1.5 / sec.density;
  } else if (kind === 'ring') {
    spawnRing(S, cx, 110, 16, speed * 0.8);
    S.spawnT = 1.7 / sec.density;
  } else if (kind === 'fan') {
    spawnFan(S, cx, 84, S.ship.x, S.ship.y, 5, 0.9, speed * 1.4);
    S.spawnT = 1.2 / sec.density;
  } else if (kind === 'spiral') {
    spawnSpiral(S, cx, 100, S.spiralA, 3, speed * 0.9, 6);
    S.spiralA += 0.55;
    S.spawnT = 0.55 / sec.density;
  } else if (kind === 'mines') {
    if (S.mines.length < 5) spawnMineField(S, 2);
    S.spawnT = 2.2 / sec.density;
  } else {
    S.spawnT = 1;
  }
}

// Boss-phase firing. The boss head is the emitter; the phase name picks
// the family, the phase rate picks the tempo. Tail phase (serpent phase
// 3) also drops mines while the spiral runs.
export function bossTick(S, dt) {
  const boss = S.boss;
  if (!boss) return;
  boss.fireT -= dt;
  if (boss.fireT > 0) return;
  const head = boss.segments[0];
  const speed = S.sectorData.speed * S.speedMult;
  const fam = boss.phase.pattern;
  if (fam === 'spiral' || fam === 'spiral-fan' || fam === 'spiral-mines' || fam === 'spiral-wall') {
    spawnSpiral(S, head.x, head.y, boss.spiralA, 4, speed * 0.85, 6);
    boss.spiralA += 0.42;
  }
  if (fam === 'fan' || fam === 'spiral-fan') {
    spawnFan(S, head.x, head.y, S.ship.x, S.ship.y, 5, 0.8, speed * 1.35);
  }
  if (fam === 'ring') {
    spawnRing(S, head.x, head.y, 18, speed * 0.75);
  }
  if (fam === 'mines' || fam === 'spiral-mines') {
    if (S.mines.length < 6) spawnMineField(S, 1);
  }
  if (fam === 'spiral-wall') {
    spawnLaneWall(S, 96, S.rng.range(200, S.bounds.w - 200), 170, speed * 0.9);
  }
  boss.fireT = boss.phase.rate;
}
