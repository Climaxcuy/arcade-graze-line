// screens.js — GRAZE LINE. One job: the three full screens.
// Title, draft and game over are drawn as overlays on a dimmed world.
// Rule learned the hard way: the ship is NEVER drawn under an overlay,
// and every panel is filled to its edges — a half-empty card reads as
// an unfinished game at 768px. All copy is plain text, no images.
import { W, H, PLAY_TOP, PLAY_BOTTOM, gradeFor } from './game.js';
import { TIERS, SECTORS } from './data-sectors.js';
import { HANGAR } from './data-chips.js';

const LIME = '#b6ff2e';
const MAGENTA = '#ff4fd8';

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(5,8,7,${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,20,12,0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = LIME;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

function centre(ctx, text, y, font, color) {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, W / 2, y);
}

// Centre text on an arbitrary x (a card, a tier box) — NOT the screen
// centre. Using centre() inside a card stacks every card's text on the
// middle card; that bug shipped once and is not shipping again.
function centreAt(ctx, text, cx, y, font, color) {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, cx, y);
}

// Wrap plain text into centred lines of at most maxChars each.
function wrapCentre(ctx, text, cx, y, maxChars, lineH, font, color) {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  const words = text.split(' ');
  let line = '';
  let ly = y;
  for (const word of words) {
    if ((line + word).length > maxChars) {
      ctx.fillText(line.trim(), cx, ly);
      line = '';
      ly += lineH;
    }
    line += word + ' ';
  }
  if (line.trim()) ctx.fillText(line.trim(), cx, ly);
}

export function drawTitle(ctx, S) {
  dim(ctx, 0.82);
  // Masthead.
  centre(ctx, 'GRAZE LINE', 108, 'bold 84px monospace', LIME);
  centre(ctx, 'WEAVE THE BULLET CURTAIN · GRAZE FOR CHARGE · CASH IT IN', 146, 'bold 19px monospace', '#eaffb0');
  ctx.strokeStyle = MAGENTA;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(240, 166);
  ctx.lineTo(W - 240, 166);
  ctx.stroke();

  // GOAL / WIN / LOSE / HOW TO PLAY — four plain-text blocks.
  const bx = 150;
  const bw = 980;
  panel(ctx, bx, 190, bw, 210);
  ctx.textAlign = 'left';
  const rows = [
    ['GOAL', 'Weave the curtain. Graze bullets to fill CHARGE. SPACE cashes in for score.'],
    ['WIN', 'Clear all 8 sectors and break the NULL SERPENT. Then survive ENDLESS.'],
    ['LOSE', 'One touch kills. 3 lives, 3 credits. The killing bullet always shows itself.'],
    ['HOW TO PLAY', 'MOVE mouse / WASD / arrows · CASH-IN SPACE / click · DRAFT 1/2/3 · M mute · P pause'],
  ];
  let y = 222;
  for (const [label, text] of rows) {
    ctx.font = 'bold 17px monospace';
    ctx.fillStyle = MAGENTA;
    ctx.fillText(label, bx + 24, y);
    ctx.font = '15px monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, bx + 170, y);
    y += 30;
  }
  centre(ctx, '8 SECTORS: DUST → NEON → STATIC → CHROME → PULSE → HOLLOW → ZENITH → NULL', 428, '14px monospace', '#8fae6a');

  // Tier pick.
  const ty = 452;
  centre(ctx, 'PICK A TIER — 1 ROOKIE · 2 PILOT · 3 ACE', ty, 'bold 16px monospace', '#ffffff');
  TIERS.forEach((t, i) => {
    const x = 340 + i * 200;
    const w = 180;
    const cx = x + w / 2;
    const sel = S.tierId === t.id;
    ctx.fillStyle = sel ? 'rgba(182,255,46,0.22)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, ty + 16, w, 72);
    ctx.strokeStyle = sel ? LIME : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = sel ? 3 : 1;
    ctx.strokeRect(x, ty + 16, w, 72);
    centreAt(ctx, t.label, cx, ty + 42, 'bold 20px monospace', sel ? LIME : '#ffffff');
    wrapCentre(ctx, t.blurb, cx, ty + 62, 24, 15, '12px monospace', '#cfe8b0');
  });

  // Hangar meta, bottom strip.
  centre(ctx, `HANGAR — PERMANENT CHIPS: ${HANGAR.map((h) => h.note).join(' · ')}`, 592, '13px monospace', '#8fae6a');
  centre(ctx, '12 CHIPS TO DRAFT · 3 PHASED BOSSES · 3 TIERS + ENDLESS', 616, 'bold 14px monospace', '#eaffb0');
  centre(ctx, 'PRESS ENTER OR CLICK TO START', 668, 'bold 22px monospace', LIME);
}

export function drawDraft(ctx, S) {
  dim(ctx, 0.72);
  centre(ctx, `SECTOR ${S.sector} CLEAR`, 118, 'bold 44px monospace', LIME);
  centre(ctx, `SCORE ${Math.floor(S.score).toLocaleString('en-US')} · GRAZE ${S.graze} · STREAK BEST ×${S.maxStreak}`, 150, '16px monospace', '#ffffff');
  centre(ctx, 'DRAFT A CHIP — PICK 1 OF 3 · PRESS 1 / 2 / 3 OR CLICK A CARD', 184, 'bold 17px monospace', '#eaffb0');
  const cards = S.draftChoices;
  const cw = 280;
  const ch = 300;
  const cy = 210;
  cards.forEach((chip, i) => {
    const x = 190 + i * 300;
    const cx = x + cw / 2;
    ctx.fillStyle = 'rgba(10,20,12,0.95)';
    ctx.fillRect(x, cy, cw, ch);
    ctx.strokeStyle = i === 1 ? MAGENTA : LIME;
    ctx.lineWidth = i === 1 ? 3 : 2;
    ctx.strokeRect(x, cy, cw, ch);
    // Glyph badge.
    ctx.fillStyle = 'rgba(182,255,46,0.14)';
    ctx.beginPath();
    ctx.arc(cx, cy + 62, 34, 0, Math.PI * 2);
    ctx.fill();
    centreAt(ctx, chip.glyph, cx, cy + 76, 'bold 40px monospace', LIME);
    centreAt(ctx, `${i + 1}`, cx, cy + 30, 'bold 15px monospace', MAGENTA);
    centreAt(ctx, chip.name, cx, cy + 126, 'bold 21px monospace', '#ffffff');
    // Description, wrapped to two lines by hand (short strings).
    ctx.font = '14px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eaffb0';
    const words = chip.desc.split(' ');
    let line = '';
    let ly = cy + 156;
    for (const word of words) {
      if ((line + word).length > 26) {
        ctx.fillText(line.trim(), x + cw / 2, ly);
        line = '';
        ly += 20;
      }
      line += word + ' ';
    }
    if (line.trim()) ctx.fillText(line.trim(), x + cw / 2, ly);
    // Synergy line at the card foot — fills the card, no empty half.
    ctx.font = 'italic 12px monospace';
    ctx.fillStyle = '#8fae6a';
    const syn = chip.synergy;
    const synWords = syn.split(' ');
    let sline = '';
    let sy = cy + 252;
    for (const word of synWords) {
      if ((sline + word).length > 28) {
        ctx.fillText(sline.trim(), x + cw / 2, sy);
        sline = '';
        sy += 16;
      }
      sline += word + ' ';
    }
    if (sline.trim()) ctx.fillText(sline.trim(), cx, sy);
    centreAt(ctx, i === 1 ? '★ JUDGE PICK' : '—', cx, cy + 292, '12px monospace', MAGENTA);
  });
  centre(ctx, `CHIPS HELD: ${S.chips.length} · NEXT: SECTOR ${Math.min(S.sector + 1, 8)} ${SECTORS[Math.min(S.sector, 7)].name}`, 560, '14px monospace', '#8fae6a');
  centre(ctx, 'THE CURTAIN WAITS FOR NO ONE', 592, 'bold 15px monospace', LIME);
}

export function drawGameOver(ctx, S) {
  dim(ctx, 0.8);
  centre(ctx, 'GAME OVER', 110, 'bold 64px monospace', MAGENTA);
  if (S.cause) centre(ctx, S.cause, 146, 'bold 17px monospace', '#ffffff');
  // Grade, huge.
  const g = S.grade || gradeFor(S.score);
  centre(ctx, `GRADE ${g}`, 226, 'bold 72px monospace', LIME);
  const verdict = g === 'S' ? 'THE CURTAIN BOWS TO YOU'
    : g === 'A' ? 'A GRAZER, NEARLY A GHOST'
    : g === 'B' ? 'SHARP WEAVING — PUSH HARDER'
    : g === 'C' ? 'THE CURTAIN BIT BACK'
    : 'LEARN THE RING. COME BACK.';
  centre(ctx, verdict, 262, '16px monospace', '#eaffb0');

  // Full stats grid — every number the run produced.
  const stats = [
    ['FINAL SCORE', Math.floor(S.score).toLocaleString('en-US')],
    ['SECTOR REACHED', `${S.sector} · ${S.sectorData ? S.sectorData.name : ''}${S.endlessLoop > 0 ? ` · ENDLESS ×${S.endlessLoop + 1}` : ''}`],
    ['MAX GRAZE STREAK', `×${S.maxStreak}`],
    ['TOTAL GRAZES', String(S.graze)],
    ['CHARGE RELEASED', `${S.released}× cash-in`],
    ['BULLETS CLEARED', String(S.kills)],
    ['BULLETS DODGED', String(S.dodged)],
    ['RUN TIME', fmtTime(S.runTime)],
  ];
  const px = 330;
  const pw = 620;
  panel(ctx, px, 286, pw, 240);
  ctx.textAlign = 'left';
  let y = 316;
  for (const [label, value] of stats) {
    ctx.font = 'bold 16px monospace';
    ctx.fillStyle = '#8fae6a';
    ctx.fillText(label, px + 28, y);
    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(value, px + pw - 28, y);
    ctx.textAlign = 'left';
    y += 28;
  }
  // Chips held, one name + "+N more" — never cramped at the edge.
  const heldNames = S.chips.map((id) => {
    const found = HANGAR.find((h) => h.id === id);
    return found ? found.id.toUpperCase().replace(/-/g, ' ') : id.toUpperCase().replace(/-/g, ' ');
  });
  const chipLine = heldNames.length <= 3
    ? heldNames.join(' · ')
    : `${heldNames.slice(0, 2).join(' · ')} · +${heldNames.length - 2} more`;
  centre(ctx, `CHIPS HELD: ${chipLine || 'NONE'}`, 556, '14px monospace', '#8fae6a');
  centre(ctx, `CREDITS LEFT: ${String(S.credits).padStart(2, '0')} — RUN AGAIN COSTS 1`, 582, '14px monospace', '#ffffff');
  centre(ctx, 'RUN AGAIN — PRESS ENTER / R OR CLICK', 632, 'bold 24px monospace', LIME);
}

function fmtTime(t) {
  const s = Math.floor(t || 0);
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}
