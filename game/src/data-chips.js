// The 12 draftable chips of GRAZE LINE.
// A chip is picked after every sector (draft of 3). Chips stack and
// synergise: wide graze feeds charge, charge feeds cash-in, cash-in feeds score.

export const CHIPS = [
  { id: 'wide-graze',   name: 'WIDE GRAZE',   desc: 'Graze radius +60%. Near misses pay sooner.',        kind: 'graze' },
  { id: 'double-charge', name: 'DOUBLE CHARGE', desc: 'Charge fills 2x faster. Cash in twice as often.', kind: 'charge' },
  { id: 'once-shield',  name: 'ONCE SHIELD',  desc: 'Survive one fatal hit per sector. Shield re-arms.', kind: 'defense' },
  { id: 'slow-mo',      name: 'SLOW-MO',      desc: 'Hold FOCUS to slow time 50%. Bullets crawl.',      kind: 'defense' },
  { id: 'magnet',       name: 'MAGNET CORE',  desc: 'Graze orbs fly to you. Score pickups +40%.',       kind: 'score' },
  { id: 'overclock',    name: 'OVERCLOCK',    desc: 'Cash-in blast radius +80% and +50% score.',        kind: 'charge' },
  { id: 'thread',       name: 'THREAD NEEDLE', desc: 'Hitbox -30%. Slip through gaps that should kill.', kind: 'defense' },
  { id: 'echo',         name: 'ECHO SHOT',    desc: 'Your shots echo: +1 stream. Kills feed charge.',   kind: 'attack' },
  { id: 'greed',        name: 'GREED',        desc: 'Graze score x2, but one hit costs 2 lives.',       kind: 'score' },
  { id: 'phase',        name: 'PHASE STEP',   desc: 'Tap FOCUS twice to blink 60px. 4s cooldown.',      kind: 'defense' },
  { id: 'surge',        name: 'SURGE',        desc: 'At full charge, bullets near you slow 30%.',       kind: 'charge' },
  { id: 'hoard',        name: 'HOARD',        desc: 'Every 100 graze: +1 life, max 5. Bank them.',      kind: 'score' },
];

// Draw 3 distinct chips for a draft, seeded so a run is reproducible.
export function drawDraft(rng, ownedIds) {
  const pool = CHIPS.filter((c) => !ownedIds.includes(c.id));
  const shuffled = pool.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = t;
  }
  return shuffled.slice(0, 3);
}

// Permanent hangar meta: chips bought between runs (shown, not simulated).
export const HANGAR = [
  { id: 'hangar-graze', name: 'GRAZE SIGHT', cost: 5000, desc: 'Start every run with WIDE GRAZE.' },
  { id: 'hangar-life',  name: 'SPARE HULL',  cost: 8000, desc: 'Start every run with +1 life.' },
  { id: 'hangar-charge', name: 'HOT CELL',   cost: 12000, desc: 'Start every run at 25% charge.' },
];
