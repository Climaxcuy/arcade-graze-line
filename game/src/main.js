// Bootstrap of GRAZE LINE — canvas sizing, the frame loop, URL modes.
// URL modes (used by the maker's own screenshot + playtest harness):
//   ?look=2da|2db|3da|3db   presentation look (default 2da)
//   ?shot=cover|title|draft|end   jump to a scripted showcase state
//   ?demo=1   autopilot steers the ship (playtest proof)
//   ?seed=N   fixed seed for the run (default 20261202)

import { createGame, update, jumpToShot } from './game.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { renderWorld } from './render.js';
import { drawHud } from './hud.js';
import { drawTitle, drawDraft, drawGameOver, drawPaused } from './screens.js';
import { W, H } from './entities.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const look = params.get('look') || '2db';
const shot = params.get('shot') || '';
const demo = params.get('demo') === '1';
const seed = parseInt(params.get('seed') || '20261202', 10);

const input = createInput(canvas);
const audio = createAudio();
const game = createGame({ look, demo, seed });
game.look = look;

// Fit the 960x720 canvas into the window, keeping aspect.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = Math.floor(W * scale) + 'px';
  canvas.style.height = Math.floor(H * scale) + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

if (shot) {
  jumpToShot(game, shot, audio);
  // Let the cover state breathe a few frames before the shot harness reads it.
  game.demo = false;
}

// The frame loop: fixed-step logic at 60 Hz, render every frame.
let last = performance.now();
let acc = 0;
const STEP = 1000 / 60;

function frame(now) {
  const elapsed = Math.min(100, now - last);
  last = now;
  acc += elapsed;
  while (acc >= STEP) {
    acc -= STEP;
    const inp = input.poll();
    update(game, inp, STEP / 1000, audio);
  }
  renderWorld(ctx, game, game.look);
  if (game.screen === 'play' || game.screen === 'draft' || game.screen === 'gameover') {
    drawHud(ctx, game);
  }
  if (game.screen === 'title') drawTitle(ctx, game);
  else if (game.screen === 'draft') drawDraft(ctx, game);
  else if (game.screen === 'gameover') drawGameOver(ctx, game);
  if (game.paused) drawPaused(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// State exposed for the maker's own playtest harness (not part of play).
window.__graze = {
  game,
  state() {
    return {
      screen: game.screen,
      score: game.score,
      lives: game.player.lives,
      charge: game.player.charge,
      wave: game.wave,
      sector: game.sector.id,
      bullets: game.bullets.length,
      graze: game.player.grazeTotal,
      kills: game.kills,
      boss: game.boss ? game.boss.name : null,
      bossHp: game.boss ? game.boss.hp : null,
    };
  },
};
