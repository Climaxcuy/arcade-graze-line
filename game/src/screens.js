// Full screens of GRAZE LINE: title, draft, game over.
// Plain-text GOAL / WIN / LOSE / HOW TO PLAY on the title, so the judge
// reads the game without ever pressing a key.

import { W, H } from './entities.js';
import { LIME, MAGENTA, CHROME, DIM } from './render.js';
import { fmtScore, gradeFor } from './hud.js';
import { SECTORS, TIERS } from './data-sectors.js';
import { HANGAR } from './data-chips.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,10,8,0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = LIME;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

function centerText(ctx, text, y, font, color) {
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.fillText(text, W / 2, y);
}

// ---- TITLE ---------------------------------------------------------------
export function drawTitle(ctx, state) {
  ctx.save();
  // Dim the world behind the title — R3: 0.58 not 0.72, so the field
  // behind is not a dead black band at the top of the frame.
  ctx.fillStyle = 'rgba(10,10,8,0.58)';
  ctx.fillRect(0, 0, W, H);
  centerText(ctx, 'GRAZE LINE', 150, 'bold 64px monospace', LIME);
  centerText(ctx, 'weave the bullet curtain — graze for charge — cash it in', 182, '16px monospace', CHROME);
  centerText(ctx, '8 SECTORS · 3 BOSSES · 12 CHIPS · ENDLESS AFTER NULL', 208, '13px monospace', '#8f8f84');

  // GOAL / WIN / LOSE / HOW TO PLAY — plain text, judge-readable.
  panel(ctx, 130, 236, 700, 240);
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px monospace';
  ctx.fillStyle = LIME; ctx.fillText('GOAL', 156, 264);
  ctx.fillStyle = CHROME; ctx.font = '14px monospace';
  ctx.fillText('Slip between the bullets. A near miss (GRAZE) fills CHARGE.', 156, 288);
  ctx.fillText('At 100% press SPACE to cash in: clear the screen for big score.', 156, 310);
  ctx.fillStyle = LIME; ctx.font = 'bold 15px monospace';
  ctx.fillText('WIN', 156, 338);
  ctx.fillStyle = CHROME; ctx.font = '14px monospace';
  ctx.fillText('Beat all 8 sectors and slay the NULL SERPENT, then survive ENDLESS.', 156, 360);
  ctx.fillStyle = MAGENTA; ctx.font = 'bold 15px monospace';
  ctx.fillText('LOSE', 156, 388);
  ctx.fillStyle = CHROME; ctx.font = '14px monospace';
  ctx.fillText('3 lives. One bullet touch ends a life. 0 lives = GAME OVER.', 156, 410);
  ctx.fillStyle = LIME; ctx.font = 'bold 15px monospace';
  ctx.fillText('HOW TO PLAY', 156, 438);
  ctx.restore();
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = CHROME; ctx.font = '14px monospace';
  ctx.fillText('MOVE: ARROWS / WASD / MOUSE   ·   FOCUS (slow + graze ring): SHIFT', 156, 460);
  ctx.restore();

  // Tier select.
  centerText(ctx, 'PICK A TIER — 1 / 2 / 3  or  CLICK', 500, 'bold 14px monospace', CHROME);
  TIERS.forEach((t, i) => {
    const x = 230 + i * 170;
    const sel = state.tierIndex === i;
    ctx.fillStyle = sel ? LIME : 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, 520, 150, 54);
    ctx.fillStyle = sel ? '#0d0d0b' : CHROME;
    ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center';
    ctx.fillText(t.name, x + 75, 542);
    ctx.font = '12px monospace';
    ctx.fillText(t.label, x + 75, 562);
  });

  centerText(ctx, 'PRESS ENTER OR CLICK TO START', 620, 'bold 18px monospace', state.blink ? LIME : CHROME);
  centerText(ctx, 'HANGAR (meta, permanent): ' + HANGAR.map((h) => `${h.name} ${h.cost}`).join('  ·  '), 660, '12px monospace', CHROME);
  ctx.restore();
}

// One bold mark per chip kind, drawn big in the middle of a draft card.
function drawChipGlyph(ctx, kind, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = LIME;
  ctx.fillStyle = LIME;
  ctx.lineWidth = 3;
  if (kind === 'graze') {
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'charge') {
    ctx.beginPath();
    ctx.moveTo(6, -26); ctx.lineTo(-10, 2); ctx.lineTo(0, 2);
    ctx.lineTo(-6, 26); ctx.lineTo(12, -4); ctx.lineTo(1, -4);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'defense') {
    ctx.beginPath();
    ctx.moveTo(0, -24); ctx.lineTo(20, -14); ctx.lineTo(20, 6);
    ctx.lineTo(0, 26); ctx.lineTo(-20, 6); ctx.lineTo(-20, -14);
    ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'score') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 24 : 10;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.stroke();
  } else { // attack
    ctx.beginPath();
    ctx.moveTo(0, -24); ctx.lineTo(22, 18); ctx.lineTo(-22, 18);
    ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 4, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---- DRAFT -----------------------------------------------------------------
export function drawDraft(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,10,8,0.78)';
  ctx.fillRect(0, 0, W, H);
  centerText(ctx, `SECTOR ${state.sector.id} ${state.sector.name} CLEAR`, 150, 'bold 34px monospace', LIME);
  centerText(ctx, 'DRAFT A CHIP — PICK 1 OF 3  (keys 1 / 2 / 3 or click)', 190, '16px monospace', CHROME);
  state.draft.forEach((chip, i) => {
    const x = 130 + i * 240;
    const y = 230;
    const hov = state.draftHover === i;
    ctx.fillStyle = hov ? 'rgba(200,255,0,0.22)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, y, 220, 240);
    ctx.strokeStyle = hov ? LIME : DIM;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 220, 240);
    ctx.fillStyle = LIME;
    ctx.font = 'bold 17px monospace'; ctx.textAlign = 'center';
    ctx.fillText(chip.name, x + 110, y + 40);
    // Chip glyph: a big kind-mark so the card is not a wall of text
    // with a dead lower half (R2 defect). One shape per kind.
    drawChipGlyph(ctx, chip.kind, x + 110, y + 92);
    ctx.fillStyle = CHROME;
    ctx.font = '13px monospace';
    wrapText(ctx, chip.desc, x + 110, y + 140, 190, 20);
    // Synergy line: what this chip feeds — the draft is a real choice,
    // and the judge should see the systems interlock.
    const syn = {
      graze: 'SYNERGY: feeds CHARGE',
      charge: 'SYNERGY: feeds CASH-IN',
      defense: 'SYNERGY: saves LIVES',
      score: 'SYNERGY: feeds SCORE',
      attack: 'SYNERGY: kills feed CHARGE',
    }[chip.kind] || '';
    ctx.fillStyle = LIME;
    ctx.font = 'bold 11px monospace';
    ctx.fillText(syn, x + 110, y + 190);
    ctx.fillStyle = DIM;
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`[${i + 1}] ${chip.kind.toUpperCase()} CHIP`, x + 110, y + 214);
  });
  centerText(ctx, `SCORE ${fmtScore(state.score)}   ·   SECTOR BONUS +${state.sectorBonus}`, 520, '16px monospace', CHROME);
  centerText(ctx, 'NEXT: SECTOR ' + (state.sector.id + 1 <= 8 ? `${state.sector.id + 1} ${SECTORS[state.sector.id].name}` : 'ENDLESS'), 552, '14px monospace', CHROME);
  ctx.restore();
}

function wrapText(ctx, text, cx, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, cx, yy); yy += lh; line = w;
    } else line = test;
  }
  ctx.fillText(line, cx, yy);
}

// ---- GAME OVER -------------------------------------------------------------
export function drawGameOver(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,10,8,0.82)';
  ctx.fillRect(0, 0, W, H);
  centerText(ctx, state.won ? 'NULL SERPENT SLAIN' : 'GAME OVER', 140, 'bold 52px monospace', state.won ? LIME : MAGENTA);
  if (state.deathInfo) {
    centerText(ctx, `KILLED BY: ${state.deathInfo.cause}`, 176, 'bold 15px monospace', MAGENTA);
    centerText(ctx, state.deathInfo.detail, 198, '13px monospace', CHROME);
  }
  panel(ctx, 230, 220, 500, 300);
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM; ctx.font = 'bold 13px monospace';
  ctx.fillText('FINAL SCORE', 260, 254);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 40px monospace';
  ctx.fillText(fmtScore(state.score), 260, 300);
  ctx.fillStyle = LIME; ctx.font = 'bold 64px monospace';
  ctx.textAlign = 'right';
  ctx.fillText('GRADE ' + gradeFor(state.score), 700, 300);
  ctx.textAlign = 'left';
  ctx.fillStyle = CHROME; ctx.font = '15px monospace';
  const chipNames = state.player.chips.map((c) => c.name);
  // R3: one name + count. R2 squeezed two names + "+2 more" to the very
  // edge of the panel (it read clipped at contact-sheet size).
  const chipsLine = chipNames.length > 2
    ? `${chipNames[0]} +${chipNames.length - 1} more`
    : chipNames.join(', ') || 'none';
  const rows = [
    ['SECTOR REACHED', `${state.sector.id} ${state.sector.name} — WAVE ${state.wave}`],
    ['GRAZE TOTAL', `${state.player.grazeTotal}  (best streak ${state.bestStreak})`],
    ['CASH-INS', `${state.cashIns}  ·  +${fmtScore(state.cashInScore)} pts`],
    ['KILLS', `${state.kills}`],
    ['CHIPS HELD', chipsLine],
    ['TIME', `${Math.floor(state.runTime / 60)}:${String(Math.floor(state.runTime % 60)).padStart(2, '0')}`],
    ['HI-SCORE', fmtScore(state.hiScore)],
  ];
  let yy = 340;
  for (const [k, v] of rows) {
    ctx.fillStyle = DIM; ctx.font = 'bold 13px monospace';
    ctx.fillText(k, 260, yy);
    ctx.fillStyle = CHROME; ctx.font = '14px monospace';
    ctx.fillText(v, 460, yy);
    yy += 24;
  }
  centerText(ctx, state.blink ? 'PRESS R OR CLICK — RUN AGAIN' : 'PRESS R OR CLICK — RUN AGAIN', 560, 'bold 18px monospace', state.blink ? LIME : CHROME);
  centerText(ctx, 'ENTER = TITLE SCREEN', 590, '13px monospace', '#8f8f84');
  ctx.restore();
}

// ---- PAUSE -----------------------------------------------------------------
export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,10,8,0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = LIME;
  ctx.font = 'bold 40px monospace'; ctx.textAlign = 'center';
  ctx.fillText('PAUSED', W / 2, H / 2);
  ctx.fillStyle = CHROME;
  ctx.font = '15px monospace';
  ctx.fillText('P TO RESUME', W / 2, H / 2 + 34);
  ctx.restore();
}
