// WCAG 2.x contrast ratios for the palette combinations used in styles/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tokens = readFileSync(join(root, 'styles/tokens.css'), 'utf8');
const color = (name) => tokens.match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`))[1];

function channel(c) {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}
function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}
function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// [foreground, background, minimum ratio]. 4.5 for text, 3 for UI borders and focus rings.
const pairs = [
  ['parchment', 'ink', 4.5],
  ['parchment', 'violet-deep', 4.5],
  ['mist', 'ink', 4.5],
  ['mist', 'violet-deep', 4.5],
  ['spectral', 'ink', 4.5],
  ['spectral', 'violet-deep', 4.5],
  ['brass', 'ink', 4.5],
  ['brass', 'violet-deep', 4.5],
  ['arcane', 'ink', 3],
  ['arcane', 'violet-deep', 3],
  ['ink', 'spectral', 4.5],
  ['ink', 'brass', 4.5],
];

test('ratio helper matches known values', () => {
  assert.equal(Math.round(ratio('#000000', '#FFFFFF')), 21);
  assert.equal(ratio('#FFFFFF', '#FFFFFF'), 1);
});

for (const [fg, bg, min] of pairs) {
  test(`${fg} on ${bg} is at least ${min}:1`, () => {
    const r = ratio(color(fg), color(bg));
    assert.ok(r >= min, `${fg} on ${bg} is ${r.toFixed(2)}`);
  });
}
