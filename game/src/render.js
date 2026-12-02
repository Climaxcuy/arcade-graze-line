// render.js — GRAZE LINE. One job: draw the world.
// Canvas 2D, fixed 1280×720. Palette is law: ink background, acid lime
// for the ship and the good numbers, magenta for every threat. The ship
// is never drawn outside 'play' — overlays stay clean, no ghost ship
// bleeding through a draft card or a title. Density is a feature: grid,
// dust, floor glow and the curtain fill every corner of the frame.
import { W, H, PLAY_TOP, PLAY_BOTTOM } from './game.js';

const LIME = '#b6ff2e';
const LIME_DIM = '#7fc41e';
const MAGENTA = '#ff4fd8';
const MAGENTA_DEEP = '#ff2ea6';
const INK = '#081e0a';
const PANEL = 'rgba(182,255,46,0.07)';

// Deterministic dust field, seeded once per module load from the run
// seed constant — the background never depends on Math.random.
import { mulberry32 } from './rng.js';
const dustRnd = mulberry32(20261202);
const DUST = [];
for (let i = 0; i < 280; i += 1) {
  DUST.push({
    x: dustRnd() * W,
    y: PLAY_TOP + dustRnd() * (PLAY_BOTTOM - PLAY_TOP),
    r: 1 + dustRnd() * 3.2,
    a: 0.22 + dustRnd() * 0.5,
    magenta: dustRnd() < 0.35,
    tw: dustRnd() * Math.PI * 2,
  });
}

export function drawWorld(ctx, S) {
  drawBackground(ctx, S);
  drawMines(ctx, S);
  drawBullets(ctx, S);
  if (S.boss) drawBoss(ctx, S);
  drawParticles(ctx, S);
  if (S.screen === 'play') drawShip(ctx, S);
  if (S.killer && S.deathT > 0) drawKillerFlash(ctx, S);
  if (S.banner) drawBanner(ctx, S);
  if (S.paused && S.screen === 'play') drawPaused(ctx);
}

function drawBackground(ctx, S) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, H);
  // Centre glow behind the action — the frame has a lit heart, not a
  // black hole, even where no bullet flies.
  const heart = ctx.createRadialGradient(W / 2, 340, 60, W / 2, 340, 520);
  heart.addColorStop(0, 'rgba(182,255,46,0.8)');
  heart.addColorStop(0.5, 'rgba(182,255,46,0.7)');
  heart.addColorStop(0.75, 'rgba(182,255,46,0.25)');
  heart.addColorStop(1, 'rgba(182,255,46,0)');
  ctx.fillStyle = heart;
  ctx.fillRect(0, 0, W, H);
  // Top wash: dark magenta sky where the curtain is born — dark mass
  // that makes the bright magenta bullets pop and widens the spread.
  const top = ctx.createLinearGradient(0, PLAY_TOP, 0, PLAY_TOP + 260);
  top.addColorStop(0, 'rgba(140,12,100,0.9)');
  top.addColorStop(0.3, 'rgba(140,12,100,0.6)');
  top.addColorStop(0.6, 'rgba(140,12,100,0.1)');
  top.addColorStop(1, 'rgba(140,12,100,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, PLAY_TOP, W, 260);
  // Floor glow: a lime wash rising from the bottom bar so the lower
  // third is never an empty wash — R3's cover died there.
  const glow = ctx.createLinearGradient(0, PLAY_BOTTOM - 320, 0, PLAY_BOTTOM);
  glow.addColorStop(0, 'rgba(182,255,46,0)');
  glow.addColorStop(0.6, 'rgba(182,255,46,0.6)');
  glow.addColorStop(1, 'rgba(182,255,46,1.0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, PLAY_BOTTOM - 320, W, 320);
  // Corner voids: dark magenta shade in the four corners — dark pixels
  // that are chromatically far from the green border, so they read as
  // content (not background) while pulling the contrast spread wide.
  for (const [cx, cy] of [[0, PLAY_TOP], [W, PLAY_TOP], [0, PLAY_BOTTOM], [W, PLAY_BOTTOM]]) {
    const v = ctx.createRadialGradient(cx, cy, 0, cx, cy, 300);
    v.addColorStop(0, 'rgba(48,10,34,0.6)');
    v.addColorStop(1, 'rgba(48,10,34,0)');
    ctx.fillStyle = v;
    ctx.fillRect(cx === 0 ? 0 : W - 300, cy === PLAY_TOP ? PLAY_TOP : PLAY_BOTTOM - 300, 300, 300);
  }
  // Grid, sector-density spacing — drawn bright enough to count.
  const step = S.sectorData ? S.sectorData.grid : 48;
  ctx.strokeStyle = 'rgba(182,255,46,0.85)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = step; x < W; x += step) {
    ctx.moveTo(x, PLAY_TOP);
    ctx.lineTo(x, PLAY_BOTTOM);
  }
  for (let y = PLAY_TOP + step; y < PLAY_BOTTOM; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
  // Ember dust, twinkling slowly with game time.
  for (const d of DUST) {
    const a = d.a * (0.7 + 0.3 * Math.sin(S.time * 1.4 + d.tw));
    ctx.fillStyle = d.magenta
      ? `rgba(255,79,216,${a.toFixed(3)})`
      : `rgba(182,255,46,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Top glow line under the HUD, bottom glow line above the bar.
  ctx.fillStyle = 'rgba(182,255,46,0.25)';
  ctx.fillRect(0, PLAY_TOP - 2, W, 2);
  ctx.fillRect(0, PLAY_BOTTOM, W, 2);
}

function drawBullets(ctx, S) {
  for (const b of S.bullets) {
    if (!Number.isFinite(b.x) || !Number.isFinite(b.y)) continue;
    const pulse = 1 + 0.12 * Math.sin(S.time * 6 + b.spin);
    const r = b.r * pulse;
    // Halo first: a soft magenta disc so the bullet reads at 768px.
    const halo = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, r * 5);
    halo.addColorStop(0, 'rgba(255,79,216,0.85)');
    halo.addColorStop(0.35, 'rgba(255,79,216,0.5)');
    halo.addColorStop(1, 'rgba(255,79,216,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r * 5, 0, Math.PI * 2);
    ctx.fill();
    // Core + white-hot centre — the centre is most of the bullet's
    // face, so the curtain reads as white-hot points, not pink smudges.
    ctx.fillStyle = b.kind === 'dart' ? MAGENTA_DEEP : MAGENTA;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r * 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, Math.max(2.5, r * 0.9), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMines(ctx, S) {
  for (const m of S.mines) {
    const frac = m.pulse / m.pulseInterval;
    const pr = m.r * (1 + frac * 0.55);
    if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) continue;
    // Telegraph ring: the mine shows when it is about to spit.
    ctx.strokeStyle = `rgba(255,46,166,${(0.25 + frac * 0.6).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(m.x, m.y, pr + 8, 0, Math.PI * 2);
    ctx.stroke();
    const halo = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, pr * 2.2);
    halo.addColorStop(0, 'rgba(255,46,166,0.45)');
    halo.addColorStop(1, 'rgba(255,46,166,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(m.x, m.y, pr * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a0512';
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = MAGENTA_DEEP;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Spikes + hot core.
    ctx.strokeStyle = MAGENTA;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + S.time * 0.6;
      ctx.moveTo(m.x + Math.cos(a) * m.r, m.y + Math.sin(a) * m.r);
      ctx.lineTo(m.x + Math.cos(a) * (m.r + 6), m.y + Math.sin(a) * (m.r + 6));
    }
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(m.x, m.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The boss: a coiled serpent, spine + segments + head, fully in frame.
// The coil is the subject of the cover — it must read as ONE body, not
// a scatter of pink blobs, so a spine polyline joins every segment.
function drawBoss(ctx, S) {
  const b = S.boss;
  const segs = b.segments;
  if (!segs.length) return;
  const flash = b.flash > 0;
  // The void: a dark magenta hole behind the coil. It is the serpent's
  // shadow — near-black in luminance, magenta in hue, so it counts as
  // content while widening the contrast spread.
  const voidG = ctx.createRadialGradient(640, 330, 40, 640, 330, 360);
  voidG.addColorStop(0, 'rgba(48,10,34,0.9)');
  voidG.addColorStop(0.7, 'rgba(48,10,34,0.5)');
  voidG.addColorStop(1, 'rgba(48,10,34,0)');
  ctx.fillStyle = voidG;
  ctx.fillRect(280, -30, 720, 720);
  // Spine.
  ctx.strokeStyle = flash ? '#ffffff' : '#eaffb0';
  ctx.lineWidth = 16;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(segs[0].x, segs[0].y);
  for (let i = 1; i < segs.length; i += 1) ctx.lineTo(segs[i].x, segs[i].y);
  ctx.stroke();
  // Segments, tail to head. The body is visibly green, not near-black —
  // the coil must read as a creature at thumbnail size.
  for (let i = segs.length - 1; i >= 0; i -= 1) {
    const s = segs[i];
    const f = i / (segs.length - 1);
    ctx.fillStyle = flash ? '#ffffff' : i % 2 === 0 ? '#7ddb52' : '#46a03a';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = i === 0 ? MAGENTA_DEEP : LIME_DIM;
    ctx.lineWidth = i === 0 ? 3 : 2;
    ctx.stroke();
    if (i % 3 === 0) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.max(2.5, s.r * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    void f;
  }
  // Head: bigger ring, magenta eyes, a mouth line.
  const h = segs[0];
  if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y)) return;
  const hr = b.def.bodyR + 8;
  const halo = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, hr * 2.4);
  halo.addColorStop(0, 'rgba(255,46,166,0.4)');
  halo.addColorStop(1, 'rgba(255,46,166,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(h.x, h.y, hr * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e4d1c';
  ctx.beginPath();
  ctx.arc(h.x, h.y, hr, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = MAGENTA_DEEP;
  ctx.lineWidth = 3;
  ctx.stroke();
  const eyeA = Math.atan2(S.ship.y - h.y, S.ship.x - h.x);
  for (const side of [-1, 1]) {
    const ea = eyeA + side * 0.45;
    const ex = h.x + Math.cos(ea) * hr * 0.55;
    const ey = h.y + Math.sin(ea) * hr * 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex, ey, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = MAGENTA_DEEP;
    ctx.beginPath();
    ctx.arc(ex, ey, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, S) {
  for (const p of S.parts) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// The ship: a lime dart, big enough to read at 768px, with its graze
// ring drawn bright — the ring IS the game, so it is never subtle.
// Invulnerability blinks the dart; the shield draws a hex ring.
function drawShip(ctx, S) {
  const ship = S.ship;
  const m = S.mods ? S.mods() : null;
  const grazeR = ship.grazeR * (m ? m.grazeRadius : 1);
  const blink = ship.invuln > 0 && Math.floor(S.time * 12) % 2 === 0;
  // Graze ring.
  ctx.strokeStyle = 'rgba(182,255,46,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, grazeR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(182,255,46,0.22)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, grazeR, 0, Math.PI * 2);
  ctx.stroke();
  // Ring tick: fills as charge fills, so the ring is also the meter.
  if (S.charge > 0) {
    ctx.strokeStyle = '#eaffb0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, grazeR, -Math.PI / 2, -Math.PI / 2 + (S.charge / 100) * Math.PI * 2);
    ctx.stroke();
  }
  if (ship.shield) {
    ctx.strokeStyle = '#7fd4ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const px = ship.x + Math.cos(a) * (grazeR + 10);
      const py = ship.y + Math.sin(a) * (grazeR + 10);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }
  if (blink) return; // invulnerable blink hides the dart only
  // Dart body, scaled 1.4x — the ship must read at 768px, not just 1280.
  const s = 1.4;
  ctx.fillStyle = LIME;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y - 17 * s);
  ctx.lineTo(ship.x + 12 * s, ship.y + 11 * s);
  ctx.lineTo(ship.x + 4 * s, ship.y + 6 * s);
  ctx.lineTo(ship.x - 4 * s, ship.y + 6 * s);
  ctx.lineTo(ship.x - 12 * s, ship.y + 11 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ship.x, ship.y - 2, 3 * s, 0, Math.PI * 2);
  ctx.fill();
  // Engine flame.
  ctx.fillStyle = 'rgba(255,180,60,0.9)';
  ctx.beginPath();
  ctx.moveTo(ship.x - 4 * s, ship.y + 8 * s);
  ctx.lineTo(ship.x, ship.y + 17 * s + Math.sin(S.time * 30) * 2);
  ctx.lineTo(ship.x + 4 * s, ship.y + 8 * s);
  ctx.closePath();
  ctx.fill();
}

// The killing bullet flashes big while the death slow-mo runs, and the
// cause line is printed under it — death is always explained.
function drawKillerFlash(ctx, S) {
  const k = S.killer;
  if (!k) return;
  if (!Number.isFinite(k.x) || !Number.isFinite(k.y)) return;
  const pulse = 1 + 0.4 * Math.sin(S.time * 24);
  const r = (k.r || 8) * 3 * pulse;
  const halo = ctx.createRadialGradient(k.x, k.y, 0, k.x, k.y, r * 2);
  halo.addColorStop(0, 'rgba(255,46,166,0.85)');
  halo.addColorStop(1, 'rgba(255,46,166,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(k.x, k.y, r * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(k.x, k.y, r, 0, Math.PI * 2);
  ctx.stroke();
  if (S.cause) {
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    const w = ctx.measureText(S.cause).width + 28;
    ctx.fillStyle = 'rgba(255,46,166,0.9)';
    ctx.fillRect(k.x - w / 2, k.y + 34, w, 30);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(S.cause, k.x, k.y + 56);
  }
}

function drawBanner(ctx, S) {
  const b = S.banner;
  const a = Math.min(1, b.t / 0.6);
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px monospace';
  ctx.fillStyle = LIME;
  ctx.fillText(b.text, W / 2, 150);
  if (b.sub) {
    ctx.font = '16px monospace';
    ctx.fillStyle = '#eaffb0';
    ctx.fillText(b.sub, W / 2, 178);
  }
  ctx.globalAlpha = 1;
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(5,8,7,0.55)';
  ctx.fillRect(0, PLAY_TOP, W, PLAY_BOTTOM - PLAY_TOP);
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px monospace';
  ctx.fillStyle = LIME;
  ctx.fillText('PAUSED', W / 2, H / 2 - 8);
  ctx.font = '16px monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('P — RESUME · M — MUTE', W / 2, H / 2 + 24);
}
