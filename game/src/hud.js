// The HUD of GRAZE LINE — the arcade cabinet frame.
// K1 demands it all visible at a glance: SCORE on top, LIVES/CREDITS in a
// corner, WAVE/SECTOR number, charge meter, and the control bar below.

import { W, H, PLAY_TOP, PLAY_BOTTOM } from './entities.js';
import { LIME, MAGENTA, CHROME, DIM } from './render.js';

function fmtScore(n) {
  return String(Math.floor(n)).padStart(6, '0');
}

function gradeFor(score) {
  if (score >= 250000) return 'S';
  if (score >= 150000) return 'A';
  if (score >= 80000) return 'B';
  if (score >= 40000) return 'C';
  if (score >= 15000) return 'D';
  return 'E';
}

export { gradeFor, fmtScore };

// Top band: score centre, lives left, wave right, charge meter.
export function drawHud(ctx, state) {
  ctx.save();
  // Top band background: a shallow gradient, so the band itself reads as
  // field rather than flat background colour.
  const topGrad = ctx.createLinearGradient(0, 0, 0, PLAY_TOP);
  topGrad.addColorStop(0, '#101010');
  topGrad.addColorStop(1, '#26260f');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, PLAY_TOP);
  ctx.fillStyle = LIME;
  ctx.fillRect(0, PLAY_TOP - 3, W, 3);

  // LIVES (left) + CREDITS.
  ctx.textAlign = 'left';
  ctx.fillStyle = CHROME;
  ctx.font = 'bold 13px monospace';
  ctx.fillText('LIVES', 16, 22);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < state.player.lives ? LIME : DIM;
    ctx.beginPath();
    const x = 20 + i * 20, y = 40;
    ctx.moveTo(x, y - 8); ctx.lineTo(x + 7, y + 6); ctx.lineTo(x - 7, y + 6);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = CHROME;
  ctx.fillText(`CREDITS ${state.player.credits}`, 16, 74);

  // SCORE (centre, big).
  ctx.textAlign = 'center';
  ctx.fillStyle = DIM;
  ctx.font = 'bold 12px monospace';
  ctx.fillText('SCORE', W / 2, 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(fmtScore(state.score), W / 2, 56);
  // Hi-score + graze counter under the score.
  ctx.fillStyle = CHROME;
  ctx.font = '12px monospace';
  ctx.fillText(`HI ${fmtScore(state.hiScore)}    GRAZE ${state.player.grazeTotal}    x${state.combo}`, W / 2, 78);

  // SECTOR + WAVE (right).
  ctx.textAlign = 'right';
  ctx.fillStyle = CHROME;
  ctx.font = 'bold 13px monospace';
  ctx.fillText(`SECTOR ${state.sector.id} ${state.sector.name}`, W - 16, 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(`WAVE ${state.wave}`, W - 16, 52);
  ctx.fillStyle = state.sector.tint;
  ctx.font = '12px monospace';
  ctx.fillText(state.sector.tag.toUpperCase(), W - 16, 74);

  // Charge meter: a lime bar under the top band, centre; label to its right
  // so it never collides with the HI/GRAZE line above it.
  const cw = 300, cx = (W - cw) / 2, cy = PLAY_TOP - 3;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(cx, cy - 8, cw, 6);
  ctx.fillStyle = state.player.charge >= 100 ? '#ffffff' : LIME;
  ctx.fillRect(cx, cy - 8, cw * (state.player.charge / 100), 6);
  ctx.fillStyle = state.player.charge >= 100 ? LIME : CHROME;
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(state.player.charge >= 100 ? 'CHARGE 100% — SPACE TO CASH IN!' : `CHARGE ${Math.floor(state.player.charge)}%`, cx + cw + 10, cy - 1);

  // Bottom control bar: every button named, plus systems inventory.
  const botGrad = ctx.createLinearGradient(0, PLAY_BOTTOM, 0, H);
  botGrad.addColorStop(0, '#101010');
  botGrad.addColorStop(1, '#22220e');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, PLAY_BOTTOM, W, H - PLAY_BOTTOM);
  ctx.fillStyle = LIME;
  ctx.fillRect(0, PLAY_BOTTOM, W, 3);
  ctx.fillStyle = CHROME;
  ctx.font = '12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('MOVE: ARROWS/WASD/MOUSE   FOCUS: SHIFT   CASH-IN: SPACE/CLICK   MUTE: M   RESTART: R', 16, PLAY_BOTTOM + 22);
  ctx.textAlign = 'right';
  const chipNames = state.player.chips.map((c) => c.name);
  const chipsShort = chipNames.length > 2
    ? `${chipNames.slice(0, 2).join(' · ')} +${chipNames.length - 2}`
    : chipNames.join(' · ');
  const chips = chipNames.length ? chipsShort : 'NO CHIPS YET';
  ctx.fillText(`CHIPS: ${chips}`, W - 16, PLAY_BOTTOM + 22);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.audioMuted ? MAGENTA : CHROME;
  ctx.fillText(state.audioMuted ? 'SOUND: MUTED (M)' : 'SOUND: SYNTH ON (M)', W / 2, PLAY_BOTTOM + 40);
  ctx.restore();
}
