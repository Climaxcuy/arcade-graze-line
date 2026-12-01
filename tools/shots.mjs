// Screenshot harness for GRAZE LINE (maker's own tool, not part of game/).
// Serves game/ on localhost, loads it in headless Chromium, jumps to each
// scripted showcase state, and writes real renders as JPEGs.
// Usage: node tools/shots.mjs [look] [outdir]
//   look: 2da | 2db | 3da | 3db   (default 2da)
//   outdir: where the 4 JPEGs go (default screenshots/)

import http from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = fileURLToPath(new URL('.', import.meta.url));
const repo = join(here, '..');
const gameDir = join(repo, 'game');
const look = process.argv[2] || '2db';
const outDir = process.argv[3] || join(repo, 'screenshots');
mkdirSync(outDir, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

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

const shots = [
  { name: '1-cover', shot: 'cover' },
  { name: '2-title', shot: 'title' },
  { name: '3-choice', shot: 'draft' },
  { name: '4-end', shot: 'end' },
];

for (const s of shots) {
  await page.goto(`http://127.0.0.1:${port}/index.html?look=${look}&shot=${s.shot}&seed=20261202`, { waitUntil: 'load' });
  await page.waitForTimeout(s.shot === 'cover' ? 1200 : 700);
  const file = join(outDir, `${s.name}.jpg`);
  await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
  const st = await page.evaluate(() => window.__graze.state());
  console.log(`${s.name}.jpg  look=${look}  state=`, JSON.stringify(st));
}

// Sheetcheck (skill definition): density = non-background ratio — the
// fraction of pixels that differ from the background colour (top-left
// corner pixel) by more than a small tolerance; contrast = stddev of
// luminance on the 0..255 scale. Targets: density >= 0.80, contrast >= 60.
const coverPath = join(outDir, '1-cover.jpg');
const coverB64 = readFileSync(coverPath).toString('base64');
const metrics = await page.evaluate(async (b64) => {
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = 'data:image/jpeg;base64,' + b64; });
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  const bgR = d[0], bgG = d[1], bgB = d[2];
  let nonBg = 0, sum = 0, sum2 = 0;
  const n = d.length / 4;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    if (Math.abs(r - bgR) > 14 || Math.abs(gg - bgG) > 14 || Math.abs(b - bgB) > 14) nonBg++;
    const l = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
    sum += l; sum2 += l * l;
  }
  const mean = sum / n;
  const sd = Math.sqrt(Math.max(0, sum2 / n - mean * mean));
  return { density: +(nonBg / n).toFixed(3), contrast: +sd.toFixed(1), meanLum: +mean.toFixed(1), px: n };
}, coverB64);
console.log('SHEETCHECK cover:', JSON.stringify(metrics), `(target density>=0.80 contrast>=60)`);
console.log('shots done ->', outDir);
await browser.close();
server.close();
