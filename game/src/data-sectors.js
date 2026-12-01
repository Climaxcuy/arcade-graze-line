// The 8 sectors of GRAZE LINE — the escalating ladder of bullet curtains.
// Each sector names its mood, its bullet density, its speed, and the
// pattern family it teaches. Sectors 3, 6 and 8 end in a boss fight.

export const SECTORS = [
  { id: 1, name: 'DUST',    tag: 'learn to weave',   density: 0.45, speed: 1.00, waves: 3, pattern: 'stream',  tint: '#c8ff00', boss: null },
  { id: 2, name: 'NEON',    tag: 'rings open up',    density: 0.55, speed: 1.08, waves: 3, pattern: 'ring',    tint: '#c8ff00', boss: null },
  { id: 3, name: 'STATIC',  tag: 'the wyrm wakes',   density: 0.62, speed: 1.15, waves: 2, pattern: 'spiral',  tint: '#ff2e88', boss: 'DUST WYRM' },
  { id: 4, name: 'CHROME',  tag: 'aimed fire',       density: 0.68, speed: 1.22, waves: 3, pattern: 'aimed',   tint: '#e8e8e8', boss: null },
  { id: 5, name: 'PULSE',   tag: 'walls of light',   density: 0.74, speed: 1.30, waves: 3, pattern: 'wall',    tint: '#c8ff00', boss: null },
  { id: 6, name: 'HOLLOW',  tag: 'the hydra splits', density: 0.80, speed: 1.38, waves: 2, pattern: 'fan',     tint: '#ff2e88', boss: 'CHROME HYDRA' },
  { id: 7, name: 'ZENITH',  tag: 'everything at once', density: 0.86, speed: 1.46, waves: 3, pattern: 'spiral', tint: '#c8ff00', boss: null },
  { id: 8, name: 'NULL',    tag: 'the serpent',      density: 0.94, speed: 1.55, waves: 2, pattern: 'serpent', tint: '#ff2e88', boss: 'NULL SERPENT' },
];

// How many waves a sector runs before its draft (or boss).
export function wavesForSector(sector) {
  return sector.waves;
}

// Difficulty tiers shown on the title screen.
export const TIERS = [
  { id: 'drift',  name: 'DRIFT',  label: 'relaxed curtain', mult: 0.8 },
  { id: 'graze',  name: 'GRAZE',  label: 'the intended line', mult: 1.0 },
  { id: 'null',   name: 'NULL',   label: 'no mercy', mult: 1.25 },
];
