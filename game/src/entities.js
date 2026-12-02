// entities.js — GRAZE LINE. One job: the things that move.
// Plain data + small update functions. No drawing here (render.js) and
// no rules here (game.js) — this file only knows how a bullet flies, how
// a mine pulses, how a spark fades, and how far apart two things are.
export function makeShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    hitR: 7, grazeR: 46,
    invuln: 0, // seconds of post-respawn / phase-drift safety
    shield: false, // ONCE SHIELD armed for this sector
    alive: true,
  };
}

// kind: 'shard' | 'dart' | 'orb' — the death-cause line names the kind.
// grazed: this bullet already paid a graze once (one graze per bullet).
// slow: per-bullet slow factor from SLOW-MO (1 = normal).
export function makeBullet(x, y, vx, vy, r, kind) {
  return {
    x, y, vx, vy, r, kind: kind || 'shard',
    grazed: false, slow: 1, spin: 0, born: 0,
  };
}

// Pulse mine: the second hazard class. It drifts slowly, pulses, and
// every pulseInterval seconds it spits one aimed shard. It never leaves
// the field on its own — cash-in is how you clear it.
export function makeMine(x, y, pulseInterval) {
  return {
    x, y, r: 16, kind: 'mine',
    pulse: 0, pulseInterval: pulseInterval || 2.6,
    grazed: false, slow: 1,
  };
}

export function makeParticle(x, y, vx, vy, life, color, size) {
  return { x, y, vx, vy, life, maxLife: life, color, size: size || 3 };
}

export function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

// --- updates (pure-ish: mutate the arrays, return counts) ---

export function updateBullets(bullets, dt, bounds) {
  let dodged = 0;
  for (let i = bullets.length - 1; i >= 0; i -= 1) {
    const b = bullets[i];
    // A bullet with a non-finite coordinate is unrecoverable garbage —
    // drop it here instead of letting it poison the render loop forever
    // (a NaN bullet is never culled by the bounds check and throws in
    // the halo gradient every frame).
    if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.vx) || !Number.isFinite(b.vy)) {
      bullets.splice(i, 1);
      continue;
    }
    b.x += b.vx * b.slow * dt;
    b.y += b.vy * b.slow * dt;
    b.spin += dt * 3;
    if (b.x < -30 || b.x > bounds.w + 30 || b.y < -30 || b.y > bounds.h + 30) {
      bullets.splice(i, 1);
      dodged += 1;
    }
  }
  return dodged;
}

export function updateMines(mines, dt, bounds, onPulse) {
  for (let i = mines.length - 1; i >= 0; i -= 1) {
    const m = mines[i];
    m.pulse += dt * m.slow;
    if (m.pulse >= m.pulseInterval) {
      m.pulse = 0;
      if (onPulse) onPulse(m);
    }
    if (m.x < -40 || m.x > bounds.w + 40 || m.y < -40 || m.y > bounds.h + 40) {
      mines.splice(i, 1);
    }
  }
}

export function updateParticles(parts, dt) {
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    const p = parts[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 2.2 * dt;
    p.vy *= 1 - 2.2 * dt;
    p.life -= dt;
    if (p.life <= 0) parts.splice(i, 1);
  }
}

// Lime burst on a graze, magenta burst on a clear — same helper.
export function burst(parts, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const s = speed * (0.4 + 0.6 * ((i * 37) % 10) / 10);
    parts.push(makeParticle(
      x, y,
      Math.cos(a) * s, Math.sin(a) * s,
      0.45 + ((i * 13) % 10) / 40,
      color, 2 + ((i * 7) % 3),
    ));
  }
}
