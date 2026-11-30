import { test } from 'node:test';
import assert from 'node:assert/strict';
import { restore, cleanTitle, extractKeywords, extractiveSummary, suggestCategory, detectGaps, extractKeyFacts, ENGINE } from '../src/core/restoration.js';
import { getSampleData } from '../src/data/sample-data.js';
import { forAll, genString } from './helpers/prop.js';

const s = getSampleData();
const voy = s.records.find((r) => r.id === 'sample-rec-voynich');

test('output is labeled local deterministic and never AI', () => {
  const out = restore(voy, s.records);
  assert.equal(out.engine, 'local-deterministic');
  assert.equal(ENGINE, 'local-deterministic');
  assert.match(out.label, /Local deterministic analysis/);
  assert.match(out.disclaimer, /not AI/);
  assert.doesNotMatch(JSON.stringify({ label: out.label }), /\bAI\b/);
});

test('same input gives the same output', () => {
  assert.deepEqual(restore(voy, s.records), restore(structuredClone(voy), structuredClone(s.records)));
});

test('title cleanup', () => {
  assert.equal(cleanTitle('  the   lost -- map. '), 'The lost -- map');
  assert.equal(cleanTitle(''), '');
  assert.equal(cleanTitle(null), '');
});

test('keywords exclude stop words and rank by frequency then alphabet', () => {
  assert.deepEqual(extractKeywords('copper copper jar the and wire wire zinc'), ['copper', 'wire', 'zinc']);
  assert.deepEqual(extractKeywords(''), []);
});

test('extractive summary uses only original sentences, in order', () => {
  const text = 'Alpha beta gamma. Delta epsilon. Alpha beta again here. Zeta.';
  const sum = extractiveSummary(text, 2);
  for (const part of sum.split(/(?<=\.)\s/)) assert.ok(text.includes(part));
  assert.equal(extractiveSummary('One sentence only.', 2), 'One sentence only.');
});

test('key facts contain numbers', () => {
  assert.deepEqual(extractKeyFacts('It began in 1847. Nothing else. 3 doctors left.'), ['It began in 1847.', '3 doctors left.']);
});

test('category suggestion by keyword scoring', () => {
  assert.equal(suggestCategory('a mystery with an unexplained signal and unknown origin').category, 'Unsolved Mysteries');
  assert.equal(suggestCategory('grandmother left a diary and a letter in the attic').category, 'Personal Discoveries');
  assert.equal(suggestCategory('zzz qqq'), null);
});

test('gap detection', () => {
  assert.equal(detectGaps({ summary: '', sources: [], tags: [], confidence: 'Low' }).length, 4);
  assert.equal(detectGaps({ summary: 'x'.repeat(100), sources: [{ title: 't', url: 'https://a.b' }], tags: ['a'], confidence: 'High' }).length, 0);
  assert.match(detectGaps({ summary: 'x'.repeat(100), sources: [{ title: 't' }], tags: ['a'], confidence: 'High' })[0], /link/);
});

test('suggested connections come from shared tags and keywords, excluding self', () => {
  const out = restore(voy, s.records);
  assert.ok(out.connections.length > 0);
  assert.ok(out.connections.every((c) => c.id !== voy.id && c.score > 0));
  assert.equal(out.connections[0].id, 'sample-rec-phaistos');
  for (let i = 1; i < out.connections.length; i += 1) assert.ok(out.connections[i - 1].score >= out.connections[i].score);
});

test('restoration adds no facts: every key fact and summary sentence comes from the record', () => {
  for (const r of s.records) {
    const out = restore(r, s.records);
    for (const f of out.keyFacts) assert.ok(r.summary.includes(f));
    for (const sent of out.summary.split(/(?<=[.!?])\s+/)) assert.ok(r.summary.includes(sent));
  }
});

test('empty record does not throw', () => {
  const out = restore({ title: '', summary: '' }, []);
  assert.equal(out.engine, 'local-deterministic');
  assert.ok(out.gaps.length >= 3);
});

test('property: deterministic, tags unique and lowercase, never throws', () => {
  forAll('restoration', (r) => {
    const record = { id: 'x', title: genString(r, 30), summary: genString(r, 200), tags: [genString(r, 5).toLowerCase()], sources: r.bool() ? [] : [{ title: 't' }], confidence: r.pick(['Low', 'Medium', 'High']) };
    const a = restore(record, s.records);
    const b = restore(record, s.records);
    assert.deepEqual(a, b);
    assert.equal(new Set(a.suggestedTags).size, a.suggestedTags.length);
    for (const t of a.suggestedTags) assert.equal(t, t.toLowerCase());
    assert.equal(new Set(a.keywords).size, a.keywords.length);
    assert.equal(a.engine, 'local-deterministic');
  });
});
