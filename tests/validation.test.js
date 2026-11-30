import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateRecordInput, validateRelationInput, validateMysteryInput, validateJournalInput,
  validateCollectionInput, validateDocument, normalizeTags,
} from '../src/core/validation.js';
import { forAll, genString } from './helpers/prop.js';

test('record validation applies defaults and normalizes', () => {
  const v = validateRecordInput({ title: '  T  ', tags: 'A, b ,a,,' });
  assert.ok(v.ok);
  assert.equal(v.value.title, 'T');
  assert.deepEqual(v.value.tags, ['a', 'b']);
  assert.equal(v.value.category, 'Other');
  assert.equal(v.value.status, 'Discovered');
  assert.equal(v.value.importance, 3);
});

test('record validation rejects bad shapes', () => {
  for (const bad of [null, 'x', [], 5]) assert.equal(validateRecordInput(bad).ok, false);
  assert.equal(validateRecordInput({ title: 'x'.repeat(201) }).ok, false);
  assert.equal(validateRecordInput({ title: 'x', sources: 'nope' }).ok, false);
  assert.equal(validateRecordInput({ title: 'x', sources: [5] }).ok, false);
  assert.equal(validateRecordInput({ title: 'x', sources: [{ title: 'a', url: 'ftp://x.y' }] }).ok, false);
  assert.equal(validateRecordInput({ title: 'x', sources: [{ title: 'a' }] }).ok, true);
  assert.equal(validateRecordInput({ title: 'x', importance: 2.5 }).ok, false);
  assert.equal(validateRecordInput({ title: 'x', confidence: 'Certain' }).ok, false);
});

test('relation validation', () => {
  assert.ok(validateRelationInput({ fromId: 'a', toId: 'b', type: 'Supports' }).ok);
  assert.ok(validateRelationInput({ fromId: 'a', toId: 'a', type: 'Supports' }).errors.toId);
  assert.ok(validateRelationInput({ fromId: 'a', toId: 'b', type: 'x' }).errors.type);
  assert.ok(validateRelationInput({ toId: 'b', type: 'Supports' }).errors.fromId);
});

test('mystery, journal, collection validation', () => {
  assert.equal(validateMysteryInput({ title: 'T', question: 'Q' }).value.status, 'Unexplored');
  assert.ok(validateMysteryInput({ title: 'T' }).errors.question);
  assert.ok(validateMysteryInput({ title: 'T', question: 'Q', status: 'Closed' }).errors.status);
  assert.ok(validateJournalInput({ body: '' }).errors.body);
  assert.deepEqual(validateJournalInput({ body: 'x', recordIds: ['a', 'a', 5, ''] }).value.recordIds, ['a']);
  assert.ok(validateCollectionInput({ name: ' ' }).errors.name);
});

test('document validation reports clear errors', () => {
  assert.ok(validateDocument({}).ok);
  assert.equal(validateDocument('x').ok, false);
  assert.match(validateDocument({ records: {} }).errors[0], /records must be a list/);
  assert.match(validateDocument({ records: [{ title: 'x' }] }).errors[0], /needs a string id/);
  assert.match(validateDocument({ schemaVersion: 'x' }).errors[0], /schemaVersion/);
});

test('property: normalizeTags is lowercase, unique, non-empty, idempotent', () => {
  forAll('tags', (r) => {
    const tags = normalizeTags(Array.from({ length: r.int(0, 8) }, () => genString(r, 8)));
    assert.equal(new Set(tags).size, tags.length);
    for (const t of tags) { assert.equal(t, t.toLowerCase()); assert.ok(t.length > 0); assert.equal(t, t.trim()); }
    assert.deepEqual(normalizeTags(tags), tags);
  });
});

test('property: validators never throw on arbitrary values', () => {
  forAll('validators total', (r) => {
    const junk = r.pick([null, undefined, 1, 'x', [], {}, { title: genString(r), tags: genString(r), sources: [genString(r)] }, { body: genString(r) }, { records: [genString(r)] }]);
    for (const fn of [validateRecordInput, validateRelationInput, validateMysteryInput, validateJournalInput, validateCollectionInput, validateDocument]) {
      assert.doesNotThrow(() => fn(junk));
    }
  });
});
