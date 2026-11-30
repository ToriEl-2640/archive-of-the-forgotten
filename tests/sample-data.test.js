import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getSampleData } from '../src/data/sample-data.js';
import { validateDocument, validateRecordInput } from '../src/core/validation.js';
import { CATEGORIES, RECORD_STATUSES, RELATION_TYPES } from '../src/core/constants.js';

const s = getSampleData();

test('at least 14 records, 5 mysteries, journal entries and collections', () => {
  assert.ok(s.records.length >= 14);
  assert.ok(s.mysteries.length >= 5);
  assert.ok(s.journal.length >= 3);
  assert.ok(s.collections.length >= 1);
  assert.ok(s.relations.length >= 10);
});

test('everything is flagged isSample and ids are unique', () => {
  for (const list of Object.values(s)) {
    assert.ok(list.every((x) => x.isSample === true));
    assert.equal(new Set(list.map((x) => x.id)).size, list.length);
  }
});

test('records are valid and use known categories and statuses', () => {
  for (const r of s.records) {
    assert.ok(validateRecordInput(r).ok, r.id);
    assert.ok(CATEGORIES.includes(r.category));
    assert.ok(RECORD_STATUSES.includes(r.status));
    assert.ok(r.summary.length >= 80);
  }
  assert.ok(validateDocument({ ...s }).ok);
});

test('every source has a title and every URL is https on a known reference host', () => {
  const hosts = new Set(['en.wikipedia.org', 'www.britannica.com', 'www.si.edu', 'www.smithsonianmag.com']);
  for (const r of s.records) {
    assert.ok(r.sources.length >= 1, r.id);
    for (const src of r.sources) {
      assert.ok(src.title);
      if (src.url) {
        const u = new URL(src.url);
        assert.equal(u.protocol, 'https:');
        assert.ok(hosts.has(u.hostname), src.url);
      }
    }
  }
});

test('relations reference existing records, no self links, known types, no duplicates', () => {
  const ids = new Set(s.records.map((r) => r.id));
  const seen = new Set();
  for (const rel of s.relations) {
    assert.ok(ids.has(rel.fromId) && ids.has(rel.toId), rel.id);
    assert.notEqual(rel.fromId, rel.toId);
    assert.ok(RELATION_TYPES.includes(rel.type));
    const k = `${rel.fromId}|${rel.toId}|${rel.type}`;
    assert.ok(!seen.has(k)); seen.add(k);
  }
});

test('mysteries, journal and collections reference existing records', () => {
  const ids = new Set(s.records.map((r) => r.id));
  for (const m of s.mysteries) assert.ok(m.linkedRecordIds.every((i) => ids.has(i)));
  for (const j of s.journal) assert.ok(j.recordIds.every((i) => ids.has(i)));
  for (const c of s.collections) assert.ok(c.recordIds.every((i) => ids.has(i)));
});

test('no known open mystery is marked solved', () => {
  assert.ok(s.mysteries.every((m) => m.status !== 'Solved'));
  assert.ok(new Set(s.mysteries.map((m) => m.status)).size >= 3);
});

test('includes a record with conflicting findings and a Contradicts or further-investigation relation', () => {
  assert.ok(s.records.some((r) => /conflicting|disputed/i.test(r.summary + r.tags.join(' '))));
  assert.ok(s.relations.some((r) => r.type === 'Requires further investigation'));
});

test('no em dashes and no AI claims in sample text', () => {
  const text = JSON.stringify(s);
  assert.ok(!text.includes('\u2014'));
  assert.doesNotMatch(text, /\bAI\b/);
});

test('getSampleData returns independent copies', () => {
  const a = getSampleData();
  a.records[0].title = 'changed';
  assert.notEqual(getSampleData().records[0].title, 'changed');
});
