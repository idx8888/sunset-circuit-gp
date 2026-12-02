// random.js — a tiny seeded RNG (mulberry32) so screenshot scenes are reproducible.
// Every scene that needs randomness takes its seed from ?seed= and builds its
// own generator; gameplay itself uses Math.random and is unaffected.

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

// Pick an integer in [min, max] from a seeded generator.
export function randomInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Pick a value in [min, max) from a seeded generator.
export function randomRange(rng, min, max) {
  return min + rng() * (max - min);
}

// Deterministic shuffle (Fisher-Yates) driven by a seeded generator.
export function shuffleSeeded(rng, array) {
  const out = array.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
