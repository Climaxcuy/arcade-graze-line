// Entities of GRAZE LINE: the player ship, bullets, enemies, orbs, particles.
// Pure state + step functions; drawing lives in render.js.

// Logical playfield.
export const W = 960;
export const H = 720;
export const PLAY_TOP = 96;    // HUD band at the top
export const PLAY_BOTTOM = 672; // control bar at the bottom

export function makePlayer() {
  return {
    x: W / 2, y: 560, vx: 0, vy: 0,
    hitR: 5, grazeR: 34,          // hitbox tiny, graze ring generous
    speed: 340, focusSpeed: 150,
    lives: 3, credits: 3,
    charge: 0,                    // 0..100
    shield: false,                // ONCE SHIELD armed
    focus: false, slowmo: false,
    blinkCd: 0, invuln: 0,        // seconds
    alive: true, deadTimer: 0,
    grazeStreak: 0, grazeTotal: 0,
    shots: [],                    // player bullets
    fireCd: 0,
  };
}

export function makeBullet(x, y, vx, vy, kind) {
  return { x, y, vx, vy, kind: kind || 'orb', r: 6, grazed: false, dead: false, spin: 0 };
}

export function makeEnemy(x, y, kind, hp) {
  return { x, y, kind, hp, maxHp: hp, t: 0, vx: 0, vy: 40, fireCd: 1.2, dead: false, score: 100 };
}

export function makeOrb(x, y, value) {
  return { x, y, vx: 0, vy: 60, value: value || 50, dead: false, t: 0 };
}

export function makeParticle(x, y, vx, vy, life, color, size) {
  return { x, y, vx, vy, life, maxLife: life, color, size: size || 3 };
}

// Move the player from input; returns nothing, mutates player.
export function stepPlayer(p, input, dt, mods) {
  if (!p.alive) return;
  const focus = input.held.has('focus');
  p.focus = focus;
  const speed = (focus ? p.focusSpeed : p.speed) * (mods.slowmo ? 0.5 : 1);
  let dx = 0, dy = 0;
  if (input.held.has('left')) dx -= 1;
  if (input.held.has('right')) dx += 1;
  if (input.held.has('up')) dy -= 1;
  if (input.held.has('down')) dy += 1;
  if (dx !== 0 || dy !== 0) {
    const len = Math.hypot(dx, dy);
    p.x += (dx / len) * speed * dt;
    p.y += (dy / len) * speed * dt;
  } else if (input.usingMouse) {
    // Mouse steers: ship eases toward the pointer.
    const tx = Math.max(24, Math.min(W - 24, input.mouseX));
    const ty = Math.max(PLAY_TOP + 24, Math.min(PLAY_BOTTOM - 24, input.mouseY));
    p.x += (tx - p.x) * Math.min(1, dt * 14);
    p.y += (ty - p.y) * Math.min(1, dt * 14);
  }
  p.x = Math.max(20, Math.min(W - 20, p.x));
  p.y = Math.max(PLAY_TOP + 20, Math.min(PLAY_BOTTOM - 20, p.y));
  if (p.invuln > 0) p.invuln -= dt;
  if (p.blinkCd > 0) p.blinkCd -= dt;
  // Autofire, always on: the game is about weaving, not aiming.
  p.fireCd -= dt;
  if (p.fireCd <= 0) {
    p.fireCd = 0.12;
    const streams = mods.echo ? [-8, 0, 8] : [0];
    for (const off of streams) {
      p.shots.push({ x: p.x + off, y: p.y - 18, vx: off * 6, vy: -620, r: 3, dead: false });
    }
  }
}

// Step one bullet; returns false when it left the field.
export function stepBullet(b, dt) {
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.spin += dt * 3;
  if (b.x < -24 || b.x > W + 24 || b.y < PLAY_TOP - 24 || b.y > H + 24) { b.dead = true; return false; }
  return true;
}

// Distance from player centre to a bullet.
export function distToPlayer(p, b) {
  return Math.hypot(b.x - p.x, b.y - p.y);
}
