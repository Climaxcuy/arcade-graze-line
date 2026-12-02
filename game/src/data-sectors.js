// data-sectors.js — GRAZE LINE. One job: the 8 sectors + 3 tiers.
// A sector is a difficulty step and a look: bullet speed, curtain density,
// which patterns the spawner may use, and the floor flavour the player
// reads in the HUD. The palette never changes (ink + acid lime + magenta);
// sectors change density, tempo and pattern mix instead.
export const SECTORS = [
  {
    name: 'DUST', sub: 'SECTOR 1 · THE DRIFT', speed: 92, density: 1.0,
    patterns: ['stream', 'lanes'], dust: 60, grid: 80,
    flavor: 'Learn the ring. Graze is charge.',
  },
  {
    name: 'NEON', sub: 'SECTOR 2 · SIGN ROW', speed: 104, density: 1.15,
    patterns: ['stream', 'lanes', 'ring'], dust: 70, grid: 64,
    flavor: 'Lanes open, lanes close. Read them.',
  },
  {
    name: 'STATIC', sub: 'SECTOR 3 · DUST WYRM', speed: 116, density: 1.3,
    patterns: ['lanes', 'ring', 'fan'], dust: 80, grid: 56,
    flavor: 'The Wyrm reads you back. Boss ahead.',
  },
  {
    name: 'CHROME', sub: 'SECTOR 4 · MIRROR FIELD', speed: 128, density: 1.45,
    patterns: ['ring', 'fan', 'spiral'], dust: 90, grid: 48,
    flavor: 'Spirals start here. Stay on the edge.',
  },
  {
    name: 'PULSE', sub: 'SECTOR 5 · HEARTBEAT', speed: 140, density: 1.6,
    patterns: ['spiral', 'fan', 'mines'], dust: 100, grid: 44,
    flavor: 'Mines pulse before they bite.',
  },
  {
    name: 'HOLLOW', sub: 'SECTOR 6 · CHROME HYDRA', speed: 152, density: 1.75,
    patterns: ['spiral', 'mines', 'wall'], dust: 110, grid: 40,
    flavor: 'Three heads, one rhythm. Boss ahead.',
  },
  {
    name: 'ZENITH', sub: 'SECTOR 7 · HIGH CURTAIN', speed: 166, density: 1.9,
    patterns: ['wall', 'spiral', 'mines', 'fan'], dust: 120, grid: 40,
    flavor: 'The curtain is the level now.',
  },
  {
    name: 'NULL', sub: 'SECTOR 8 · THE SERPENT', speed: 180, density: 2.1,
    patterns: ['spiral', 'wall', 'mines', 'fan', 'ring'], dust: 140, grid: 32,
    flavor: 'Break the coil or be the coil.',
  },
];

export function sectorOf(n) {
  const idx = Math.max(0, Math.min(SECTORS.length - 1, n - 1));
  return SECTORS[idx];
}

// Difficulty tiers picked on the title screen. They scale bullet speed,
// curtain density and starting lives — the same game, three honest gears.
export const TIERS = [
  {
    id: 'ROOKIE', label: 'ROOKIE', key: '1',
    speedMult: 0.82, densityMult: 0.8, lives: 4,
    blurb: 'Slow curtain, 4 lives. Learn the ring.',
  },
  {
    id: 'PILOT', label: 'PILOT', key: '2',
    speedMult: 1.0, densityMult: 1.0, lives: 3,
    blurb: 'The intended game. 3 lives, full curtain.',
  },
  {
    id: 'ACE', label: 'ACE', key: '3',
    speedMult: 1.18, densityMult: 1.25, lives: 2,
    blurb: 'Fast curtain, 2 lives. For grazers only.',
  },
];

export function tierOf(id) {
  return TIERS.find((t) => t.id === id) || TIERS[1];
}

// Endless scaling after the Serpent falls: each loop adds speed and
// density, and the sector readout rolls past 8 with a loop counter.
export function endlessScale(loop) {
  return {
    speedMult: 1 + 0.12 * loop,
    densityMult: 1 + 0.15 * loop,
    label: loop > 0 ? `ENDLESS ×${loop + 1}` : '',
  };
}
