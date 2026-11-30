// Tiny seeded property-test helper. Reproducible: failures print the seed and case index.
import assert from 'node:assert/strict';

/** Seeded PRNG (mulberry32). @param {number} seed */
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    bool: () => next() < 0.5,
  };
}

const ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEF 0123456789.,;:!?-_\'"<>&/\\\u00e9\u00fc\u4e2d\n\t';

/** Random string, possibly hostile. @param {ReturnType<typeof rng>} r @param {number} [max] */
export function genString(r, max = 40) {
  const n = r.int(0, max);
  let s = '';
  for (let i = 0; i < n; i += 1) s += ALPHABET[r.int(0, ALPHABET.length - 1)];
  return s;
}

/**
 * Run a property over many seeded cases.
 * @param {string} name
 * @param {(r: ReturnType<typeof rng>, i: number) => void} prop throws on failure
 * @param {{runs?: number, seed?: number}} [opts]
 * @returns {number} cases run
 */
export function forAll(name, prop, opts = {}) {
  const runs = opts.runs ?? 100;
  const seed = opts.seed ?? 20260101;
  for (let i = 0; i < runs; i += 1) {
    const r = rng(seed + i);
    try { prop(r, i); } catch (e) {
      e.message = `Property "${name}" failed at case ${i} (seed ${seed + i}): ${e.message}`;
      throw e;
    }
  }
  assert.ok(runs >= 100 || opts.runs !== undefined);
  return runs;
}
