// Seeded random number generator for GRAZE LINE.
// Every run of game logic uses this stream only, so a run is fully
// deterministic from its seed: no Date.now, no Math.random in gameplay.

// mulberry32 — small, fast, good enough for bullet patterns.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an integer in [min, max) from a seeded stream.
export function rngInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min));
}

// Pick one element of an array from a seeded stream.
export function rngPick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// A tiny shuffle driven by a seeded stream (Fisher-Yates).
export function rngShuffle(rng, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
  }
  return out;
}
