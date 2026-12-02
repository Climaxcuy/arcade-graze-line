// rng.js — GRAZE LINE. One job: deterministic randomness.
// Every random draw in the game comes from a mulberry32 stream seeded at
// run start. No Math.random, no Date.now anywhere in game logic, so a
// staged screenshot and a played run are reproducible from the seed alone.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A stream bundles the raw generator with the helpers the game actually
// uses, so call sites never touch raw floats.
export function makeStream(seed) {
  const next = mulberry32(seed);
  return {
    next,
    range(lo, hi) {
      return lo + (hi - lo) * next();
    },
    int(lo, hi) {
      return Math.floor(lo + (hi - lo + 1) * next());
    },
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    },
    chance(p) {
      return next() < p;
    },
    angle() {
      return next() * Math.PI * 2;
    },
  };
}

// Fisher-Yates with an explicit stream — draft order is seeded too.
export function shuffle(stream, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(stream.next() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

// A cheap deterministic hash for turning a string (sector name, chip id)
// into a stable seed offset.
export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
