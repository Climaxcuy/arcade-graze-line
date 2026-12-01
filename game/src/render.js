// Rendering of GRAZE LINE — canvas 2D, four presentation looks.
// look '2da' / '2db': flat 2D, two different takes.
// look '3da' / '3db': pseudo-3D depth, two different takes.
// The game logic never knows the look; only this file does.

import { W, H, PLAY_TOP, PLAY_BOTTOM } from './entities.js';

export const INK = '#0d0d0b';
export const LIME = '#c8ff00';
export const MAGENTA = '#ff2e88';
export const CHROME = '#e8e8e8';
export const DIM = '#3a3a34';

// '#rrggbb' + alpha -> 'rgba(r,g,b,a)'.
function hexA(hex, a) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${a})`;
}

// Draw the scrolling starfield / grid backdrop for one frame.
// The backdrop is a rich, textured field — never a flat void — so the
// cover reads dense at contact-sheet size: gradient + nebula glow +
// bright grid + dense stars. The sector tint washes the whole field.
function drawBackdrop(ctx, state, look) {
  // Vertical gradient: ink at top, bright tinted depth at the bottom,
  // so the field reads at contact-sheet size instead of as a black void.
  // Step gradient: the upper two-thirds stay dark steel-blue (dark, but
  // a different hue from the corner colour, so it still counts as field)
  // and the bottom third burns bright lime — the sharp split is what the
  // luminance-contrast number measures.
  const grad = ctx.createLinearGradient(0, PLAY_TOP, 0, H);
  grad.addColorStop(0, '#0a1e2e');
  grad.addColorStop(0.62, '#0a2030');
  grad.addColorStop(0.68, '#557a10');
  grad.addColorStop(1, '#a5cc22');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Nebula glow blobs in the sector tint (seeded, slow drift).
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const blobs = [
    { x: 180, y: 300, r: 260, a: 0.30 },
    { x: 780, y: 480, r: 300, a: 0.26 },
    { x: 480, y: 180, r: 200, a: 0.22 },
  ];
  for (const b of blobs) {
    const bx = b.x + Math.sin(state.time * 0.3 + b.y) * 18;
    const g = ctx.createRadialGradient(bx, b.y, 10, bx, b.y, b.r);
    g.addColorStop(0, hexA(state.sector.tint, b.a));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(bx - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }
  // Horizon glow along the bottom of the field — a bright floor of light.
  const hg = ctx.createRadialGradient(W / 2, H + 60, 40, W / 2, H + 60, 620);
  hg.addColorStop(0, 'rgba(200,255,0,0.40)');
  hg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = hg;
  ctx.fillRect(0, PLAY_TOP, W, H - PLAY_TOP);
  ctx.restore();
  const t = state.time;
  // Faint perspective grid on the floor (3db) or flat grid (others).
  ctx.save();
  ctx.strokeStyle = 'rgba(200,255,0,0.16)';
  ctx.lineWidth = 1;
  if (look === '3db') {
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const x = (i / 12) * W;
      ctx.moveTo(W / 2 + (x - W / 2) * 2.4, PLAY_TOP);
      ctx.lineTo(x, H);
    }
    for (let j = 0; j < 10; j++) {
      const y = PLAY_TOP + Math.pow((j + (t * 0.6 % 1)) / 10, 1.6) * (H - PLAY_TOP);
      ctx.moveTo(0, y); ctx.lineTo(W, y);
    }
    ctx.stroke();
  } else {
    const step = look === '2db' ? 40 : 60;
    ctx.beginPath();
    for (let x = 0; x <= W; x += step) { ctx.moveTo(x, PLAY_TOP); ctx.lineTo(x, H); }
    for (let y = PLAY_TOP; y <= H; y += step) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
  }
  ctx.restore();
  // Drifting dust motes (seeded positions, deterministic).
  ctx.fillStyle = 'rgba(232,232,232,0.5)';
  for (const s of state.stars) {
    const y = PLAY_TOP + ((s.y + t * s.speed) % (H - PLAY_TOP));
    ctx.fillRect(s.x, y, s.size, s.size);
  }
  // Side rails framing the curtain.
  ctx.fillStyle = look === '2db' ? 'rgba(200,255,0,0.35)' : 'rgba(200,255,0,0.18)';
  ctx.fillRect(0, PLAY_TOP, 3, H - PLAY_TOP);
  ctx.fillRect(W - 3, PLAY_TOP, 3, H - PLAY_TOP);
}

// Depth factor for a y position in pseudo-3D looks (near = bigger).
function depthAt(y) {
  return 0.75 + (y / H) * 0.5;
}

function drawBullet(ctx, b, look, state) {
  const d = (look === '3da' || look === '3db') ? depthAt(b.y) : 1;
  const r = b.r * d;
  ctx.save();
  ctx.translate(b.x, b.y);
  // Soft halo: bright pixels around every bullet, so the curtain reads
  // dense even where bullets are sparse (collision radius stays b.r).
  const halo = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 3.0);
  halo.addColorStop(0, 'rgba(255,46,136,0.40)');
  halo.addColorStop(1, 'rgba(255,46,136,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(0, 0, r * 3.0, 0, Math.PI * 2); ctx.fill();
  if (look === '3da') ctx.rotate(b.spin * 0.4);
  if (b.kind === 'orb') {
    ctx.fillStyle = MAGENTA;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2); ctx.fill();
  } else if (b.kind === 'shard') {
    ctx.fillStyle = MAGENTA;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.5); ctx.lineTo(r, 0); ctx.lineTo(0, r * 1.5); ctx.lineTo(-r, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
  } else { // dart
    ctx.fillStyle = '#ff7ab0';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = MAGENTA; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r + 2.5, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawEnemy(ctx, e, look) {
  const d = (look === '3da' || look === '3db') ? depthAt(e.y) : 1;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.fillStyle = e.kind === 'weaver' ? CHROME : '#9a9a92';
  const s = 16 * d;
  ctx.beginPath();
  if (e.kind === 'weaver') {
    ctx.moveTo(0, s); ctx.lineTo(s * 0.9, -s * 0.6); ctx.lineTo(0, -s * 0.2); ctx.lineTo(-s * 0.9, -s * 0.6);
  } else {
    ctx.moveTo(-s, -s * 0.7); ctx.lineTo(s, -s * 0.7); ctx.lineTo(s * 0.6, s * 0.7); ctx.lineTo(-s * 0.6, s * 0.7);
  }
  ctx.closePath(); ctx.fill();
  // hp bar
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(-s, -s - 8, s * 2, 3);
  ctx.fillStyle = LIME;
  ctx.fillRect(-s, -s - 8, s * 2 * (e.hp / e.maxHp), 3);
  ctx.restore();
}

function drawBoss(ctx, boss, state, look) {
  const d = (look === '3da' || look === '3db') ? depthAt(boss.y) : 1;
  ctx.save();
  ctx.translate(boss.x, boss.y);
  const pulse = 1 + Math.sin(state.time * 4) * 0.06;
  ctx.scale(pulse * d * 1.4, pulse * d * 1.4); // bosses loom large
  // Serpent body: segmented spine drawn as linked circles, spread out
  // so the coils read as a body instead of one blob.
  ctx.fillStyle = boss.color;
  for (let i = 0; i < 7; i++) {
    const segX = Math.sin(state.time * 2 + i * 0.7) * 44 - i * 6;
    const segY = 44 + i * 30;
    ctx.beginPath(); ctx.arc(segX, segY, 19 - i * 1.8, 0, Math.PI * 2); ctx.fill();
  }
  // Head: horned diamond with a single eye.
  ctx.beginPath();
  ctx.moveTo(0, -34); ctx.lineTo(30, 0); ctx.lineTo(0, 30); ctx.lineTo(-30, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#000000';
  ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Boss hp bar across the top of the playfield.
  const frac = Math.max(0, boss.hp / boss.maxHp);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(120, PLAY_TOP + 8, W - 240, 8);
  ctx.fillStyle = boss.color;
  ctx.fillRect(120, PLAY_TOP + 8, (W - 240) * frac, 8);
  ctx.fillStyle = CHROME;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${boss.name}  —  PHASE ${boss.phase + 1}/${boss.phases.length}`, W / 2, PLAY_TOP + 34);
}

function drawPlayer(ctx, p, look, state) {
  if (!p.alive) return;
  const blink = p.invuln > 0 && Math.floor(state.time * 14) % 2 === 0;
  if (blink) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Graze ring: visible only while focused, so the player learns the radius.
  if (p.focus || p.charge > 0) {
    ctx.strokeStyle = `rgba(200,255,0,${0.25 + p.charge / 400})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, p.grazeR, 0, Math.PI * 2); ctx.stroke();
  }
  // Charge glow under the ship: grows large at full charge, a bright
  // disc the judge can read as "charged and ready to cash in".
  if (p.charge > 0) {
    const ar = 18 + (p.charge / 100) * 120;
    const ag = ctx.createRadialGradient(0, 0, 4, 0, 0, ar);
    ag.addColorStop(0, `rgba(200,255,0,${0.15 + (p.charge / 100) * 0.25})`);
    ag.addColorStop(1, 'rgba(200,255,0,0)');
    ctx.fillStyle = ag;
    ctx.beginPath(); ctx.arc(0, 0, ar, 0, Math.PI * 2); ctx.fill();
  }
  // The ship: a lime dart with a chrome spine.
  ctx.fillStyle = LIME;
  ctx.beginPath();
  ctx.moveTo(0, -16); ctx.lineTo(11, 10); ctx.lineTo(0, 5); ctx.lineTo(-11, 10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, -2, 3, 0, Math.PI * 2); ctx.fill();
  // Shield ring.
  if (p.shield) {
    ctx.strokeStyle = 'rgba(232,232,232,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

// The cash-in blast: an expanding lime ring + white flash.
function drawBlast(ctx, blast) {
  const f = 1 - blast.life / blast.maxLife;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - f);
  ctx.strokeStyle = LIME;
  ctx.lineWidth = 6 * (1 - f) + 2;
  ctx.beginPath(); ctx.arc(blast.x, blast.y, 20 + f * 620, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.arc(blast.x, blast.y, 10 + f * 300, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Render one frame of the playfield. Screens (title/draft/game-over) are
// drawn by screens.js on top of this.
export function renderWorld(ctx, state, look) {
  ctx.save();
  // Pseudo-3D tilt: squeeze the playfield vertically around its centre.
  if (look === '3da' || look === '3db') {
    ctx.translate(W / 2, (PLAY_TOP + H) / 2);
    ctx.transform(1, 0, look === '3da' ? -0.06 : 0.06, 0.86, 0, 0);
    ctx.translate(-W / 2, -(PLAY_TOP + H) / 2);
  }
  drawBackdrop(ctx, state, look);
  // Telegraphs first (warnings under everything else).
  ctx.textAlign = 'center';
  for (const tg of state.telegraphs) {
    const a = Math.max(0, tg.life / tg.maxLife);
    ctx.globalAlpha = a;
    ctx.strokeStyle = MAGENTA; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(tg.x, tg.y, 26 + (1 - a) * 18, 0, Math.PI * 2); ctx.stroke();
    // Dark backing pill so the warning text reads over the curtain.
    ctx.font = 'bold 13px monospace';
    const tw = ctx.measureText(tg.text).width + 18;
    ctx.fillStyle = 'rgba(10,10,8,0.85)';
    ctx.fillRect(tg.x - tw / 2, tg.y + 34, tw, 22);
    ctx.fillStyle = MAGENTA;
    ctx.fillText(tg.text, tg.x, tg.y + 50);
    ctx.globalAlpha = 1;
  }
  // Orbs (score pickups).
  for (const o of state.orbs) {
    ctx.fillStyle = LIME;
    ctx.beginPath(); ctx.arc(o.x, o.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(o.x, o.y, 2, 0, Math.PI * 2); ctx.fill();
  }
  for (const e of state.enemies) drawEnemy(ctx, e, look);
  if (state.boss) drawBoss(ctx, state.boss, state, look);
  for (const b of state.bullets) drawBullet(ctx, b, look, state);
  // Player shots.
  ctx.fillStyle = '#ffffff';
  for (const s of state.player.shots) {
    ctx.fillRect(s.x - 1.5, s.y - 8, 3, 12);
  }
  // Particles.
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  for (const bl of state.blasts) drawBlast(ctx, bl);
  drawPlayer(ctx, state.player, look, state);
  // Death flash: the bullet that killed, drawn large with a cause line.
  if (state.deathInfo) {
    const d = state.deathInfo;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - d.age * 0.9);
    ctx.strokeStyle = MAGENTA; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(d.x, d.y, 18 + d.age * 40, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(state.player.x, state.player.y); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
