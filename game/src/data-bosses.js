// data-bosses.js — GRAZE LINE. One job: the 3 phased bosses.
// A boss is data: name, sector, max HP, coil geometry for the serpent
// body, and three phases. Each phase names the pattern family it fires
// and the HP fraction where the next phase begins. Drawing lives in
// render.js; firing lives in patterns.js; this file only declares.
export const BOSSES = [
  {
    id: 'dust-wyrm', name: 'DUST WYRM', sector: 3,
    maxHp: 420, color: '#b6ff2e', accent: '#ff4fd8',
    coils: 1, segments: 14, segGap: 26, bodyR: 15,
    intro: 'THE WYRM READS YOU BACK',
    phases: [
      { name: 'PHASE 1/3 · BURROW', hpFrom: 1.0, pattern: 'spiral', rate: 1.5 },
      { name: 'PHASE 2/3 · DUST FAN', hpFrom: 0.66, pattern: 'fan', rate: 1.1 },
      { name: 'PHASE 3/3 · TAIL WHIP', hpFrom: 0.33, pattern: 'spiral-fan', rate: 0.85 },
    ],
  },
  {
    id: 'chrome-hydra', name: 'CHROME HYDRA', sector: 6,
    maxHp: 640, color: '#e8ffe0', accent: '#ff2ea6',
    coils: 3, segments: 18, segGap: 24, bodyR: 14,
    intro: 'THREE HEADS, ONE RHYTHM',
    phases: [
      { name: 'PHASE 1/3 · TRIPLE RING', hpFrom: 1.0, pattern: 'ring', rate: 1.4 },
      { name: 'PHASE 2/3 · MINE BLOOM', hpFrom: 0.66, pattern: 'mines', rate: 1.2 },
      { name: 'PHASE 3/3 · HYDRA SPIRAL', hpFrom: 0.33, pattern: 'spiral-mines', rate: 0.9 },
    ],
  },
  {
    id: 'null-serpent', name: 'NULL SERPENT', sector: 8,
    maxHp: 900, color: '#b6ff2e', accent: '#ff2ea6',
    coils: 3, segments: 26, segGap: 22, bodyR: 16,
    intro: 'BREAK THE COIL OR BE THE COIL',
    phases: [
      { name: 'PHASE 1/3 · SPIRAL CURTAIN', hpFrom: 1.0, pattern: 'spiral', rate: 1.2 },
      { name: 'PHASE 2/3 · PULSE MINES', hpFrom: 0.66, pattern: 'spiral-mines', rate: 1.0 },
      { name: 'PHASE 3/3 · FINAL COIL', hpFrom: 0.33, pattern: 'spiral-wall', rate: 0.8 },
    ],
  },
];

export function bossOfSector(sector) {
  return BOSSES.find((b) => b.sector === sector) || null;
}

export function bossOfId(id) {
  return BOSSES.find((b) => b.id === id) || null;
}

// Phase lookup: given a boss and its current HP fraction, which phase
// is live. Phases are ordered by hpFrom descending in the data above.
export function phaseOf(boss, hpFrac) {
  let live = boss.phases[0];
  for (const p of boss.phases) {
    if (hpFrac <= p.hpFrom) live = p;
  }
  return live;
}

// Phase index (0-based) for HUD text like "PHASE 3/3".
export function phaseIndex(boss, hpFrac) {
  let idx = 0;
  boss.phases.forEach((p, i) => {
    if (hpFrac <= p.hpFrom) idx = i;
  });
  return idx;
}
