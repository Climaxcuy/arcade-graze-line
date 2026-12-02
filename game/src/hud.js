// hud.js — GRAZE LINE. One job: every number the judge needs to see.
// Top bar: SCORE (big, left), sector + wave (centre), lives + credits
// (right). Boss bar under the top bar when a boss is live. Bottom bar:
// CHARGE gauge, graze-streak ribbon, sector progress pips, controls.
// The HUD is drawn on every gameplay screen — cover, draft and game
// over all carry the score with them.
import { W, H, PLAY_TOP, PLAY_BOTTOM, CASH_MIN } from './game.js';
import { SECTORS } from './data-sectors.js';

const LIME = '#b6ff2e';
const MAGENTA = '#ff4fd8';

function padScore(n) {
  return String(Math.max(0, Math.floor(n))).padStart(7, '0');
}

export function drawHud(ctx, S) {
  drawTopBar(ctx, S);
  if (S.boss) drawBossBar(ctx, S);
  drawBottomBar(ctx, S);
}

function drawTopBar(ctx, S) {
  ctx.fillStyle = 'rgba(182,255,46,0.13)';
  ctx.fillRect(0, 0, W, PLAY_TOP);
  ctx.fillStyle = 'rgba(182,255,46,0.25)';
  ctx.fillRect(0, PLAY_TOP - 2, W, 2);
  // SCORE, big, top-left.
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px monospace';
  ctx.fillStyle = '#8fae6a';
  ctx.fillText('SCORE', 24, 24);
  ctx.font = 'bold 34px monospace';
  ctx.fillStyle = LIME;
  ctx.fillText(padScore(S.score), 24, 56);
  // Sector + wave, centre.
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = '#ffffff';
  const secName = S.sectorData ? S.sectorData.name : 'DUST';
  const endless = S.endlessLoop > 0 ? ` · ENDLESS ×${S.endlessLoop + 1}` : '';
  ctx.fillText(`SECTOR ${S.sector} · ${secName}${endless}`, W / 2, 32);
  ctx.font = '16px monospace';
  ctx.fillStyle = '#eaffb0';
  const waveTxt = S.boss ? `${S.boss.def.name} — ${S.boss.phase.name}` : `WAVE ${S.wave}/3`;
  ctx.fillText(waveTxt, W / 2, 56);
  // Lives + credits, top-right.
  ctx.textAlign = 'right';
  ctx.font = 'bold 15px monospace';
  ctx.fillStyle = '#8fae6a';
  ctx.fillText('LIVES', W - 24, 24);
  let pips = '';
  for (let i = 0; i < Math.max(0, S.lives); i += 1) pips += '●';
  for (let i = S.lives; i < 5; i += 1) pips += '○';
  ctx.font = 'bold 22px monospace';
  ctx.fillStyle = LIME;
  ctx.fillText(pips, W - 24, 52);
  ctx.font = 'bold 14px monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`CREDITS ${String(S.credits).padStart(2, '0')}`, W - 24, 68);
}

function drawBossBar(ctx, S) {
  const b = S.boss;
  const bw = 560;
  const bx = (W - bw) / 2;
  const by = PLAY_TOP + 10;
  const frac = Math.max(0, b.hp / b.maxHp);
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${b.def.name} — PHASE ${b.phaseIdx + 1}/3`, W / 2, by - 4);
  ctx.fillStyle = 'rgba(255,79,216,0.2)';
  ctx.fillRect(bx, by + 4, bw, 10);
  ctx.fillStyle = MAGENTA;
  ctx.fillRect(bx, by + 4, bw * frac, 10);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx, by + 4, bw, 10);
  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${Math.round(b.hp)} / ${b.maxHp}`, W / 2, by + 30);
}

function drawBottomBar(ctx, S) {
  const y0 = PLAY_BOTTOM;
  ctx.fillStyle = 'rgba(182,255,46,0.16)';
  ctx.fillRect(0, y0, W, H - y0);
  ctx.fillStyle = 'rgba(182,255,46,0.25)';
  ctx.fillRect(0, y0, W, 2);
  // CHARGE gauge, left: the meter is the game, so it gets the width.
  ctx.textAlign = 'left';
  ctx.font = 'bold 14px monospace';
  ctx.fillStyle = '#8fae6a';
  ctx.fillText('CHARGE', 24, y0 + 22);
  const gx = 24;
  const gw = 420;
  const gh = 18;
  const gy = y0 + 30;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(gx, gy, gw, gh);
  const frac = Math.max(0, Math.min(1, S.charge / 100));
  ctx.fillStyle = frac >= 1 ? '#eaffb0' : LIME;
  ctx.fillRect(gx, gy, gw * frac, gh);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  ctx.strokeRect(gx, gy, gw, gh);
  // Threshold tick at the cash-in minimum.
  ctx.fillStyle = MAGENTA;
  ctx.fillRect(gx + gw * (CASH_MIN / 100) - 1, gy - 3, 2, gh + 6);
  ctx.font = 'bold 16px monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${Math.round(S.charge)}%`, gx + gw + 12, gy + 15);
  ctx.font = 'bold 13px monospace';
  ctx.fillStyle = S.charge >= CASH_MIN ? LIME : '#8fae6a';
  ctx.fillText(S.charge >= CASH_MIN ? 'SPACE = CASH IN!' : 'SPACE = CASH IN (25%+)', gx, gy + 34);
  // Graze-streak ribbon, centre.
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px monospace';
  ctx.fillStyle = '#8fae6a';
  ctx.fillText('GRAZE STREAK', W / 2, y0 + 22);
  ctx.font = 'bold 28px monospace';
  ctx.fillStyle = S.streak > 0 ? LIME : '#5a7a3a';
  ctx.fillText(`×${S.streak}`, W / 2, y0 + 52);
  ctx.font = '13px monospace';
  ctx.fillStyle = '#eaffb0';
  ctx.fillText(`BEST ×${S.maxStreak} · TOTAL ${S.graze}`, W / 2, y0 + 68 - 2);
  // Sector progress, right: 8 pips + wave dots.
  ctx.textAlign = 'right';
  ctx.font = 'bold 14px monospace';
  ctx.fillStyle = '#8fae6a';
  ctx.fillText('SECTOR PROGRESS', W - 24, y0 + 22);
  const pipW = 26;
  const pipH = 14;
  const totalW = SECTORS.length * (pipW + 6);
  let px = W - 24 - totalW;
  const py = y0 + 32;
  SECTORS.forEach((sec, i) => {
    const done = i + 1 < S.sector;
    const cur = i + 1 === S.sector;
    ctx.fillStyle = done ? LIME : cur ? MAGENTA : 'rgba(255,255,255,0.14)';
    ctx.fillRect(px, py, pipW, pipH);
    ctx.fillStyle = cur ? '#ffffff' : '#050807';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), px + pipW / 2, py + 11);
    px += pipW + 6;
  });
  ctx.textAlign = 'right';
  ctx.font = '13px monospace';
  ctx.fillStyle = '#eaffb0';
  ctx.fillText(`WAVE ${S.wave}/3 · ${S.sectorData ? S.sectorData.sub : ''}`, W - 24, py + 30);
}
