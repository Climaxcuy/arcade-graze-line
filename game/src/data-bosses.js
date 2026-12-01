// The 3 phased bosses of GRAZE LINE.
// Each boss fights in phases; a phase change is telegraphed (boss flashes,
// pattern name shown) and the pattern must be read, not tanked.

export const BOSSES = [
  {
    id: 'dust-wyrm', name: 'DUST WYRM', sector: 3, hp: 420,
    phases: [
      { at: 1.0, pattern: 'spiral',  note: 'SPIRAL CURTAIN — weave the gaps' },
      { at: 0.5, pattern: 'ring',    note: 'RING BURST — slip the seam' },
    ],
    color: '#ff2e88',
  },
  {
    id: 'chrome-hydra', name: 'CHROME HYDRA', sector: 6, hp: 700,
    phases: [
      { at: 1.0, pattern: 'fan',    note: 'TRIPLE FAN — read the lanes' },
      { at: 0.66, pattern: 'aimed', note: 'AIMED SALVO — keep moving' },
      { at: 0.33, pattern: 'wall',  note: 'WALL SWEEP — thread the hole' },
    ],
    color: '#e8e8e8',
  },
  {
    id: 'null-serpent', name: 'NULL SERPENT', sector: 8, hp: 1000,
    phases: [
      { at: 1.0, pattern: 'serpent', note: 'SERPENT SPIRAL — graze the tail' },
      { at: 0.66, pattern: 'spiral', note: 'DOUBLE HELIX — two curtains, one gap' },
      { at: 0.33, pattern: 'serpent', note: 'FINAL COIL — everything, at once' },
    ],
    color: '#ff2e88',
  },
];

export function bossForSector(sectorId) {
  return BOSSES.find((b) => b.sector === sectorId) || null;
}

// Phase index for a boss at a given hp fraction.
export function phaseIndex(boss, hpFrac) {
  let idx = 0;
  boss.phases.forEach((p, i) => { if (hpFrac <= p.at) idx = i; });
  return idx;
}
