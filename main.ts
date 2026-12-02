// main.ts — GRAZE LINE entrypoint (Node 22, standard library only).
// The game is the static files in game/ beside this file; the hand-in is
// those files plus screenshots/ plus dossier.json, all written under
// MAKEFUN_OUTPUT_DIR (default /output). This program never deletes or
// re-modes the output directory itself — it only fills it — and it never
// reads the clock, the network, or unseeded randomness, so two runs of
// the same repo produce a byte-identical dossier.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps for this bounty: source text is capped at
// 160 KiB inside the dossier; at most 4 screenshots, each at most
// 256 KiB; game/ holds at most 993 files / 48 MiB, paths under 1000
// bytes. Passing the same caps buildDossier is checked against keeps a
// local run honest about what the grader will accept.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(src: string, dst: string): void {
  mkdirSync(dst, { recursive: true });
  cpSync(src, dst, { recursive: true, force: true });
}

mkdirSync(out, { recursive: true });
copyTree(join(here, 'game'), join(out, 'game'));
if (existsSync(join(here, 'screenshots'))) {
  copyTree(join(here, 'screenshots'), join(out, 'screenshots'));
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json written: ${dossier.length} bytes`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list every refusal this
  // directory would hit so one local run shows them all at once.
  for (const line of listRefusals(out)) console.error(line);
  process.exitCode = 1;
}

// A small, independent re-check of the same caps buildDossier enforces:
// screenshot count/size/type, game file count/size, path lengths. It
// reads directory listings and each image's first bytes only.
function listRefusals(dir: string): string[] {
  const found: string[] = [];
  const shotsDir = join(dir, 'screenshots');
  let names: string[] = [];
  try {
    names = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
  } catch {
    found.push('dossier: screenshots/ cannot be read');
  }
  if (names.length > 4) found.push(`dossier cap: ${names.length} screenshots, over 4`);
  for (const name of names) {
    const bytes = readFileSync(join(shotsDir, name));
    if (bytes.length > 262144) found.push(`dossier cap: screenshots/${name} is ${bytes.length} bytes, over 262144`);
    const png = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    const jpg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    if (!png && !jpg) found.push(`dossier: screenshots/${name} is neither PNG nor JPEG`);
  }
  let files = 0;
  let total = 0;
  const walk = (d: string, rel: string): void => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, entry.name);
      const r = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(p, r);
      } else {
        files += 1;
        total += readFileSync(p).length;
        if (Buffer.byteLength(r, 'utf8') > 1000) found.push(`dossier cap: game/${r} path over 1000 bytes`);
      }
    }
  };
  try {
    walk(join(dir, 'game'), '');
  } catch {
    found.push('dossier: game/ cannot be read');
  }
  if (files > 993) found.push(`dossier cap: ${files} files in game/, over 993`);
  if (total > 50331648) found.push(`dossier cap: game/ is ${total} bytes, over 50331648`);
  if (found.length === 0) found.push('dossier: buildDossier refused this directory (see its message above)');
  return found;
}
