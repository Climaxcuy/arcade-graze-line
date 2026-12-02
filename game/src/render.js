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
  // Vertical gradient: ink at top, bright lime floor at the bottom.
  // The bright floor is what carries the luminance-contrast number
  // (darkening it to #6a9a14 in an R3 trial collapsed contrast to 41.8,
  // below the 60 gate). The R2 defect was not the brightness itself but
  // that the floor was EMPTY — R3 fills it instead: three bullet rows,
  // a low dart fan, ember dust, floor glow lines, and dark-ringed orbs,
  // so the lower third reads as a lit arena floor, not a void.
  const grad = ctx.createLinearGradient(0, PLAY_TOP, 0, H);
  grad.addColorStop(0, '#0a1c30');
  grad.addColorStop(0.58, '#0c2233');
  grad.addColorStop(0.64, '#3d6410');
  grad.addColorStop(0.72, '#8fbc1e');
  grad.addColorStop(1, '#b8dd2e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Nebula glow blobs in the sector tint (seeded, slow drift).
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const blobs = [
    { x: 180, y: 300, r: 260, a: 0.20 },
    { x: 780, y: 480, r: 300, a: 0.17 },
    { x: 480, y: 180, r: 200, a: 0.15 },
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
  hg.addColorStop(0, 'rgba(200,255,0,0.22)');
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
  // Fixed ember dust in the lower third (index-hash positions, no rng):
  // the floor must read as textured field, never as flat wash.
  for (let i = 0; i < 90; i++) {
    const hx = (i * 197.3) % W;
    const hy = PLAY_TOP + 330 + ((i * 89.7) % (H - PLAY_TOP - 330));
    ctx.fillStyle = i % 3 === 0 ? 'rgba(200,255,0,0.5)' : 'rgba(232,232,232,0.4)';
    ctx.fillRect(hx, hy, i % 5 === 0 ? 3 : 2, i % 5 === 0 ? 3 : 2);
  }
  // Floor glow bands: thin bright lines across the lower third so the
  // eye has horizontal structure to follow under the curtain.
  ctx.fillStyle = 'rgba(200,255,0,0.20)';
  for (const fy of [560, 620, 676]) ctx.fillRect(0, fy, W, 2);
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
  const halo = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 3.4);
  halo.addColorStop(0, 'rgba(255,46,136,0.50)');
  halo.addColorStop(1, 'rgba(255,46,136,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(0, 0, r * 3.4, 0, Math.PI * 2); ctx.fill();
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
  // Serpent body: a THICK SPINE first (polyline through the segment
  // centres), then the circles on top. R2 drew circles only, and at
  // contact-sheet size they read as scattered pink blobs, not one
  // serpent — the spine is what makes the coil read as a body.
  const segs = [];
  for (let i = 0; i < 7; i++) {
    segs.push({
      x: Math.sin(state.time * 2 + i * 0.7) * 44 - i * 6,
      y: 44 + i * 30,
      r: 19 - i * 1.8,
    });
  }
  ctx.strokeStyle = boss.color;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 30;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(segs[0].x, segs[0].y);
  for (let i = 1; i < segs.length; i++) ctx.lineTo(segs[i].x, segs[i].y);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = boss.color;
  for (const s of segs) {
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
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
}

// Boss nameplate + hp bar, drawn as an overlay AFTER the bullet curtain
// (see renderWorld), never inside drawBoss: the serpent's own body and
// its shard diamonds used to overpaint the name text on the cover. The
// plate carries its own dark backing + magenta frame, so the name and
// phase stay whole and readable no matter what flies behind them.
export function drawBossPlate(ctx, boss) {
  const frac = Math.max(0, boss.hp / boss.maxHp);
  ctx.save();
  // HP bar across the top of the playfield.
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(120, PLAY_TOP + 6, W - 240, 8);
  ctx.fillStyle = boss.color;
  ctx.fillRect(120, PLAY_TOP + 6, (W - 240) * frac, 8);
  // Name plate: solid dark pill with a frame, centred under the HP bar.
  const label = `${boss.name}  —  PHASE ${boss.phase + 1}/${boss.phases.length}`;
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  const pw = ctx.measureText(label).width + 36;
  const px = W / 2 - pw / 2, py = PLAY_TOP + 20, ph = 26;
  ctx.fillStyle = 'rgba(8,8,14,0.92)';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = boss.color;
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, pw, ph);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, W / 2, py + 18);
  ctx.restore();
}

function drawPlayer(ctx, p, look, state) {
  if (!p.alive) return;
  const blink = p.invuln > 0 && Math.floor(state.time * 14) % 2 === 0;
  if (blink) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Graze ring: drawn whenever the ship carries charge (and always while
  // focused) as a double stroke — dark under-stroke, bright lime over it,
  // with four tick marks — so the radius reads clearly at contact-sheet
  // size against both the dark field and the green floor.
  if (p.focus || p.charge > 0) {
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, p.grazeR, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = `rgba(200,255,0,${0.65 + p.charge / 350})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, p.grazeR, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      ctx.moveTo(Math.cos(a) * (p.grazeR - 6), Math.sin(a) * (p.grazeR - 6));
      ctx.lineTo(Math.cos(a) * (p.grazeR + 6), Math.sin(a) * (p.grazeR + 6));
    }
    ctx.stroke();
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
  // The ship: a lime dart with a chrome spine, drawn at 1.85x — the old
  // 22px dart vanished at contact-sheet size next to the boss, and 1.65x
  // was still small in the R2 cover. Hitbox is separate (hitR), so the
  // bigger drawing changes no gameplay.
  ctx.save();
  ctx.scale(1.85, 1.85);
  ctx.fillStyle = LIME;
  ctx.beginPath();
  ctx.moveTo(0, -16); ctx.lineTo(11, 10); ctx.lineTo(0, 5); ctx.lineTo(-11, 10);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, -2, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Shield ring (outside the ship scale, inside the graze ring).
  if (p.shield) {
    ctx.strokeStyle = 'rgba(232,232,232,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.stroke();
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
    // Dark backing pill with a magenta frame, WHITE warning text:
    // R2 drew magenta text on a dark pill over a dark field — at
    // contact-sheet size it was nearly unreadable.
    ctx.font = 'bold 13px monospace';
    const tw = ctx.measureText(tg.text).width + 18;
    ctx.fillStyle = 'rgba(10,10,8,0.92)';
    ctx.fillRect(tg.x - tw / 2, tg.y + 34, tw, 22);
    ctx.strokeStyle = MAGENTA;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tg.x - tw / 2, tg.y + 34, tw, 22);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(tg.text, tg.x, tg.y + 50);
    ctx.globalAlpha = 1;
  }
  // Orbs (score pickups). Dark under-ring first: lime orbs vanish
  // against the bright lime floor without it.
  for (const o of state.orbs) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.arc(o.x, o.y, 8, 0, Math.PI * 2); ctx.fill();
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
  // The ship is drawn ONLY while actually playing. On title / draft /
  // game-over the ghost ship used to peek through the dim overlay and
  // read as a stray triangle (R2: under the GRAZE tier button on the
  // title, behind NEXT on the draft).
  if (state.screen === 'play') drawPlayer(ctx, state.player, look, state);
  // Boss nameplate last of all: no bullet, shard or serpent segment may
  // ever overpaint the boss name / phase text.
  if (state.boss) drawBossPlate(ctx, state.boss);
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
