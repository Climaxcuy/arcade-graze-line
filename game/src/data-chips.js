// data-chips.js — GRAZE LINE. One job: the 12 draft chips + hangar meta.
// A chip is data, not code: an id, a glyph, plain-language text, a synergy
// line the draft card prints, and a `mod` bag the game reads when it
// derives the ship's real numbers. Nothing here executes game logic.
// `stack` chips may be drafted twice; the rest are one-per-run.
export const CHIPS = [
  {
    id: 'wide-graze', name: 'WIDE GRAZE', glyph: '◎',
    desc: 'Graze ring +40%. Near-misses count from farther away.',
    synergy: 'Pairs with DOUBLE CHARGE — fat ring, fat meter.',
    mod: { grazeRadius: 1.4 }, stack: false,
  },
  {
    id: 'double-charge', name: 'DOUBLE CHARGE', glyph: '⇈',
    desc: 'Every graze fills CHARGE twice as fast.',
    synergy: 'Pairs with CHAIN STORM — streaks become bombs.',
    mod: { chargeMult: 2 }, stack: false,
  },
  {
    id: 'once-shield', name: 'ONCE SHIELD', glyph: '⬡',
    desc: 'Survive one lethal hit per sector. Shield shatters loud.',
    synergy: 'Pairs with PHASE DRIFT — two free mistakes a sector.',
    mod: { shield: true }, stack: false,
  },
  {
    id: 'slow-mo', name: 'SLOW-MO', glyph: '◐',
    desc: 'Cash-in also slows every bullet 50% for 3 seconds.',
    synergy: 'Pairs with NOVA BURST — clear, slow, punish the boss.',
    mod: { slowmo: true }, stack: false,
  },
  {
    id: 'thin-line', name: 'THIN LINE', glyph: '·',
    desc: 'Hitbox −30%. Your ship is a needle now.',
    synergy: 'Pairs with WIDE GRAZE — huge ring, tiny heart.',
    mod: { hitRadius: 0.7 }, stack: false,
  },
  {
    id: 'chain-storm', name: 'CHAIN STORM', glyph: '≋',
    desc: 'Graze streak lasts 5s instead of 2.5s before it drops.',
    synergy: 'Pairs with DOUBLE CHARGE — never let the chain cool.',
    mod: { streakWindow: 5 }, stack: false,
  },
  {
    id: 'overclock', name: 'OVERCLOCK', glyph: '»',
    desc: 'Ship speed +25%. Outrun the spiral, not just through it.',
    synergy: 'Pairs with THIN LINE — a needle that teleports.',
    mod: { speed: 1.25 }, stack: false,
  },
  {
    id: 'nova-burst', name: 'NOVA BURST', glyph: '✦',
    desc: 'Cash-in also wounds the boss for 10% of its max HP.',
    synergy: 'Pairs with SLOW-MO — the boss never gets a breather.',
    mod: { bossDmg: 0.1 }, stack: false,
  },
  {
    id: 'second-wind', name: 'SECOND WIND', glyph: '+',
    desc: '+1 life immediately, up to 5. A spare ship in the hangar.',
    synergy: 'Pairs with ONCE SHIELD — the run that refuses to end.',
    mod: { life: 1 }, stack: false,
  },
  {
    id: 'storm-cell', name: 'STORM CELL', glyph: '◍',
    desc: 'Grazing a pulse mine fills double charge. Mines pay rent.',
    synergy: 'Pairs with WIDE GRAZE — harvest the minefield.',
    mod: { mineCharge: 2 }, stack: false,
  },
  {
    id: 'phase-drift', name: 'PHASE DRIFT', glyph: '◌',
    desc: '1s invulnerable right after every cash-in.',
    synergy: 'Pairs with ONCE SHIELD — cash in through the wall.',
    mod: { phaseDrift: 1 }, stack: false,
  },
  {
    id: 'lucky-seven', name: 'LUCKY SEVEN', glyph: '7',
    desc: 'All score +25%. Stacks if drafted again.',
    synergy: 'Pairs with everything — greed is a strategy.',
    mod: { scoreMult: 1.25 }, stack: true,
  },
];

export function chipOf(id) {
  return CHIPS.find((c) => c.id === id) || null;
}

// Hangar meta: permanent chips the pilot owns between runs. The title
// screen lists them; the run starts with their mods already applied.
export const HANGAR = [
  { id: 'wide-graze', level: 2, note: 'HANGAR Lv2 — ring +15% forever' },
  { id: 'double-charge', level: 1, note: 'HANGAR Lv1 — charge +10% forever' },
  { id: 'thin-line', level: 1, note: 'HANGAR Lv1 — hitbox −5% forever' },
];

export function hangarChipIds() {
  return HANGAR.map((h) => h.id);
}

// Draft pool: chips not yet held, plus stackable ones still allowed.
// The game shuffles this with the run stream and offers the first three.
export function draftPool(heldIds) {
  const held = new Set(heldIds);
  return CHIPS.filter((c) => !held.has(c.id) || c.stack);
}

// Fallback offers when every chip is held: pure score greed.
export const GREED_OFFERS = [
  {
    id: 'greed-a', name: 'GREED A', glyph: '$',
    desc: '+5,000 score, right now. No tricks.',
    synergy: 'The house always pays the bold.',
    mod: { bonus: 5000 }, stack: true,
  },
  {
    id: 'greed-b', name: 'GREED B', glyph: '$$',
    desc: '+10,000 score, right now. Still no tricks.',
    synergy: 'The house always pays the bold.',
    mod: { bonus: 10000 }, stack: true,
  },
  {
    id: 'greed-c', name: 'GREED C', glyph: '$$$',
    desc: '+15,000 score, right now. You earned it.',
    synergy: 'The house always pays the bold.',
    mod: { bonus: 15000 }, stack: true,
  },
];
