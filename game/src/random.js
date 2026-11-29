// Tumbleworks — random.js
// One job: a tiny seeded RNG so every scene and screenshot is reproducible.
// mulberry32: small, fast, deterministic across engines for the same seed.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Integer in [min, max] inclusive, from a seeded rng.
export function randomInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Float in [min, max), from a seeded rng.
export function randomRange(rng, min, max) {
  return min + rng() * (max - min);
}

// Pick one entry of an array, from a seeded rng.
export function randomPick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
