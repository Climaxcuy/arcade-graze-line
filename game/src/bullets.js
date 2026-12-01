// Bullet patterns of GRAZE LINE — the readable curtains.
// Every pattern is spawned from a seeded stream and telegraphs itself:
// a warning ring or lane line appears before the bullets do, so a death
// is always the player's fault, never a surprise.

import { makeBullet } from './entities.js';

// Emit one bullet into the list with a speed multiplier.
function emit(list, x, y, angle, speed, kind) {
  list.push(makeBullet(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, kind));
}

// A slow stream from one emitter, aimed slightly off the player.
export function patternStream(list, rng, x, y, count, speed, spread) {
  for (let i = 0; i < count; i++) {
    const a = Math.PI / 2 + (rng() - 0.5) * spread;
    emit(list, x + (rng() - 0.5) * 40, y, a, speed * (0.9 + rng() * 0.2), 'orb');
  }
}

// A full ring with one deliberate gap (the seam the player slips through).
export function patternRing(list, rng, x, y, count, speed) {
  const gap = rng() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    if (Math.abs(((a - gap + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.28) continue;
    emit(list, x, y, a, speed, 'orb');
  }
}

// A rotating spiral arm — the signature curtain of the NULL SERPENT.
export function patternSpiral(list, rng, x, y, arms, baseAngle, speed) {
  for (let a = 0; a < arms; a++) {
    const ang = baseAngle + (a / arms) * Math.PI * 2;
    emit(list, x, y, ang, speed, 'shard');
  }
}

// Aimed 3-shot salvo at the player's position.
export function patternAimed(list, rng, x, y, px, py, speed) {
  const base = Math.atan2(py - y, px - x);
  for (const off of [-0.16, 0, 0.16]) {
    emit(list, x, y, base + off, speed, 'dart');
  }
}

// A horizontal wall with one hole the player must thread.
export function patternWall(list, rng, y, speed, holeX) {
  const hole = holeX !== undefined ? holeX : 120 + rng() * 720;
  for (let x = 24; x < 936; x += 26) {
    if (Math.abs(x - hole) < 46) continue;
    emit(list, x, y, Math.PI / 2, speed, 'orb');
  }
  return hole;
}

// A fan of bullets from one point, lanes readable by eye.
export function patternFan(list, rng, x, y, count, speed, arc) {
  const start = Math.PI / 2 - arc / 2;
  for (let i = 0; i < count; i++) {
    const a = start + (i / (count - 1)) * arc;
    emit(list, x, y, a, speed, 'dart');
  }
}

// The serpent: a weaving sine stream from a moving head.
export function patternSerpent(list, rng, x, y, t, speed) {
  const headX = x + Math.sin(t * 1.4) * 260;
  const a = Math.PI / 2 + Math.sin(t * 2.2) * 0.5;
  emit(list, headX - 14, y, a - 0.12, speed, 'shard');
  emit(list, headX + 14, y, a + 0.12, speed, 'shard');
  if (Math.floor(t * 4) % 3 === 0) {
    emit(list, headX, y, Math.PI / 2, speed * 0.8, 'orb');
  }
}

// A telegraph: a short-lived warning marker the render draws before a pattern fires.
export function makeTelegraph(x, y, text, life) {
  return { x, y, text, life: life || 0.9, maxLife: life || 0.9 };
}
