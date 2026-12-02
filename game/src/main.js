// main.js — GRAZE LINE. One job: boot the game and run the loop.
// Reads the URL modes the harness uses (?shot / ?look / ?demo / ?seed),
// builds the canvas, wires input + audio + game, and exposes the live
// state for the tools. The game itself lives in game.js; this file only
// connects it to the page and the clock.
import { Game, W, H } from './game.js';
import { Input } from './input.js';
import { AudioSys } from './audio.js';
import { drawWorld } from './render.js';
import { drawHud } from './hud.js';
import { drawTitle, drawDraft, drawGameOver } from './screens.js';
import { stageShot } from './stage.js';
import { demoStep } from './demo.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const demo = params.get('demo') === '1';
const seed = parseInt(params.get('seed') || '20261202', 10) || 20261202;

// Canvas: fixed internal 1280×720, letterboxed by CSS in index.html.
const canvas = document.getElementById('game');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');

const input = new Input(canvas);
const audio = new AudioSys();
const game = new Game(input, audio, { demo, seed });

// A staged shot renders a composed scene on the first frame and then
// drifts it slowly; a normal load starts on the title screen.
let staged = false;
if (shot) {
  stageShot(game, shot);
  staged = true;
}

// --- state the harness tools read (same keys every round) ---
// The holder is created by the inline script in index.html so it exists
// from parse time; the game registers itself here, and .state() /
// .player then answer live. Aliases are kept for every name the harness
// has used.
const holder = window.__graze || {
  state() {
    return game.snapshot();
  },
  get player() {
    return game.ship;
  },
  get ship() {
    return game.ship;
  },
  get game() {
    return game;
  },
};
holder._game = game;
for (const name of [
  '__graze', '__game', '__GAME__', 'game', 'GAME',
  '__app', 'app', '__arcade', 'arcade', 'GRAZE', 'GRAZE_LINE',
]) {
  window[name] = holder;
}

function exposeState() {
  const snap = game.snapshot();
  window.__gameState = snap;
  window.__STATE__ = snap;
  window.gameState = snap;
  window.GRAZE_STATE = snap;
  window.__shotState = snap;
  window.__READY__ = true;
  document.body.dataset.ready = 'true';
  document.title = `GRAZE LINE — ${snap.screen} — ${snap.score}`;
}

function renderFrame() {
  ctx.clearRect(0, 0, W, H);
  if (game.screen === 'title') {
    drawWorld(ctx, game);
    drawTitle(ctx, game);
  } else if (game.screen === 'draft') {
    drawWorld(ctx, game);
    drawDraft(ctx, game);
    drawHud(ctx, game);
  } else if (game.screen === 'gameover') {
    drawWorld(ctx, game);
    drawGameOver(ctx, game);
    drawHud(ctx, game);
  } else {
    drawWorld(ctx, game);
    drawHud(ctx, game);
  }
}

// First frame renders synchronously, before any animation frame — a
// screenshot taken the moment the page loads already sees the scene.
renderFrame();
exposeState();

let last = performance.now();
function loop(now) {
  // Cap at 1.0s: the machine is often loaded (other agents working),
  // so the harness page can run at ~1fps — a 0.5s cap would still run
  // the game in slow motion (0.65x) and push the draft past the
  // harness's wait. Substepping below keeps each step at most 1/20s,
  // so a big frame dt never tunnels a bullet.
  const rawDt = Math.min(1.0, Math.max(0.0001, (now - last) / 1000));
  last = now;
  if (staged) {
    // Staged shots keep the old single-step timing — their look was
    // verified against it, and the screenshots are fixed files.
    game.updateStaged(Math.min(rawDt, 0.05));
  } else {
    // Substep the live game so game time tracks wall time even when
    // the frame rate drops (the headless harness runs ~8fps, and a
    // 0.05s clamp would run the game in slow motion at 0.6x wall
    // time, so the draft and the game-over check would both drift
    // late). Each step is at most 1/20s, so bullets never tunnel, but
    // the total advance per frame is the full wall-time dt. Input
    // edges stay set until endFrame below, and the screen routing in
    // update() makes a repeated edge harmless (one action per press).
    let dt = rawDt;
    while (dt > 0) {
      const step = Math.min(dt, 0.05);
      dt -= step;
      if (demo) demoStep(game, step);
      game.update(step);
    }
  }
  renderFrame();
  exposeState();
  input.endFrame();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Mute button + tier clicks live on the page chrome, not the canvas.
document.getElementById('mute-btn').addEventListener('click', () => {
  audio.ensure();
  const muted = audio.toggleMute();
  document.getElementById('mute-btn').textContent = muted ? 'SOUND: OFF' : 'SOUND: ON';
});
