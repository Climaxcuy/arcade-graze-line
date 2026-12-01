// GRAZE LINE — hand-in program for best-arcade-game-20261201-2000.
// Copies this repo's game/ and screenshots/ into the output directory and
// writes /output/dossier.json with the kit's vendored buildDossier library.
// The output directory comes from MAKEFUN_OUTPUT_DIR (default /output);
// this program never deletes or renames that directory itself, only
// writes files inside it. Standard library only; runs on Node 22+.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for a game entry (see the competition's RULES.txt):
// dossier text at most 160 KiB, at most 4 screenshots of 256 KiB each,
// game/ at most 993 entries / 48 MiB, every game path at most 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`GRAZE LINE: dossier written (${dossier.length} bytes) to ${outDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    // A refusal names the cap or rule the entry broke; print it plainly so
    // the maker can fix the files and re-run instead of guessing.
    console.error(`GRAZE LINE: dossier refused for ${outDir} — ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
