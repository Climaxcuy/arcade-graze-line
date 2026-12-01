// Playtest harness for GRAZE LINE (maker's own tool, not part of game/).
// Loads the game in headless Chromium and proves it actually PLAYS:
// title -> start -> score moves -> graze counted -> cash-in works ->
// draft appears -> game over shows grade + RUN AGAIN -> restart works.
// Usage: node tools/playtest.mjs [look]

import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = fileURLToPath(new URL('.', import.meta.url));
const repo = join(here, '..');
const gameDir = join(repo, 'game');
const look = process.argv[2] || '2db';

const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = join(gameDir, path === '/' ? 'index.html' : path);
  if (!existsSync(file) || !file.startsWith(gameDir)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

const state = () => page.evaluate(() => window.__graze.state());
const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail: detail || '' });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}

// 1. Title screen loads.
await page.goto(`http://127.0.0.1:${port}/index.html?look=${look}&seed=20261202`, { waitUntil: 'load' });
await page.waitForTimeout(500);
let s = await state();
check('title screen shows', s.screen === 'title', JSON.stringify(s));

// 2. Start the run, autopilot plays (demo mode proves movement + scoring).
await page.goto(`http://127.0.0.1:${port}/index.html?look=${look}&demo=1&seed=20261202`, { waitUntil: 'load' });
await page.waitForTimeout(400);
await page.keyboard.press('Enter');
await page.waitForTimeout(3000);
s = await state();
check('run starts (screen=play)', s.screen === 'play', JSON.stringify(s));
check('bullets on screen (curtain live)', s.bullets > 0, `bullets=${s.bullets}`);
const scoreT3 = s.score;

// 3. Play longer: score and graze must move.
await page.waitForTimeout(9000);
s = await state();
check('score moves while playing', s.score > scoreT3, `score ${scoreT3} -> ${s.score}`);
check('graze counted', s.graze > 0, `graze=${s.graze}`);
check('wave/sector advancing or boss present', s.wave >= 1 && s.sector >= 1, `wave=${s.wave} sector=${s.sector}`);

// 4. Cash-in: force full charge via the exposed game object, press Space.
await page.evaluate(() => { window.__graze.game.player.charge = 100; });
await page.keyboard.press('Space');
await page.waitForTimeout(600);
s = await state();
check('cash-in fires (charge spent)', s.charge < 100, `charge=${s.charge}`);

// 5. Draft screen: jump to sector clear via the exposed game object.
await page.evaluate(() => {
  const g = window.__graze.game;
  g.wave = g.sector.waves; g.waveT = 999;
});
await page.waitForTimeout(1200);
s = await state();
check('draft screen appears after sector', s.screen === 'draft', JSON.stringify(s));
await page.keyboard.press('1');
await page.waitForTimeout(500);
s = await state();
check('draft pick resumes play', s.screen === 'play', JSON.stringify(s));

// 6. Game over: stop the autopilot, force lives to 0 and a fatal hit.
await page.evaluate(() => {
  const g = window.__graze.game;
  g.demo = false;
  g.player.lives = 1; g.player.invuln = 0; g.player.shield = false;
  g.bullets.push({ x: g.player.x, y: g.player.y, vx: 0, vy: 0, kind: 'orb', r: 6, grazed: true, dead: false, spin: 0 });
});
await page.waitForTimeout(800);
s = await state();
check('game over shows', s.screen === 'gameover', JSON.stringify(s));

// 7. RUN AGAIN restarts instantly.
await page.keyboard.press('r');
await page.waitForTimeout(500);
s = await state();
check('restart works (RUN AGAIN)', s.screen === 'play' && s.score === 0, JSON.stringify(s));

check('no page errors', errors.length === 0, errors.join(' | ') || 'clean');
const failed = results.filter((r) => !r.ok).length;
console.log(failed === 0 ? 'PLAYTEST: ALL PASS (PLAYING)' : `PLAYTEST: ${failed} FAILURES`);
await browser.close();
server.close();
process.exit(failed === 0 ? 0 : 1);
