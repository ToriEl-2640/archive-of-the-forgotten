import { test } from 'node:test';
import assert from 'node:assert/strict';
import { search, suggest, sortItems, filterRecords, tokenize } from '../src/core/search.js';
import { getSampleData } from '../src/data/sample-data.js';
import { forAll, genString } from './helpers/prop.js';

const data = {
  records: [
    { id: 'a', title: 'Copper vessel', summary: 'An old jar', tags: ['metal'], category: 'Research', status: 'Lost', confidence: 'Low', importance: 2, updatedAt: '2026-01-02', isSample: false },
    { id: 'b', title: 'Jar notes', summary: 'copper copper wire', tags: ['copper'], category: 'Lost Ideas', status: 'Restored', confidence: 'High', importance: 5, updatedAt: '2026-01-05', isSample: true, favorite: true },
    { id: 'c', title: 'Zebra', summary: 'stripes', tags: [], category: 'Research', status: 'Lost', confidence: 'Low', importance: 5, updatedAt: '2026-01-03', isSample: false },
  ],
  mysteries: [{ id: 'm', title: 'Where is the copper?', question: 'Who took it', status: 'Unexplored' }],
  journal: [{ id: 'j', body: 'Thinking about copper today', recordIds: [], createdAt: '2026-01-04' }],
};

test('ranking: title 5, tag 3, body 1, ties by label', () => {
  const r = search('copper', data);
  const rec = r.groups.record.map((x) => [x.item.id, x.score]);
  assert.deepEqual(rec, [['a', 5], ['b', 4]]);
  assert.equal(r.groups.mystery[0].score, 5);
  assert.equal(r.groups.journal[0].score, 1);
  assert.equal(r.total, 4);
});

test('search covers records, mysteries, journal and tags', () => {
  assert.equal(search('metal', data).groups.record[0].item.id, 'a');
  assert.equal(search('took', data).groups.mystery.length, 1);
  assert.equal(search('today', data).groups.journal.length, 1);
  assert.equal(search('nothingmatches', data).total, 0);
});

test('empty query lists everything', () => {
  assert.equal(search('', data).total, 5);
  assert.equal(search('   ', data).total, 5);
});

test('filters apply to records only and exclude other types', () => {
  const r = search('', data, { filters: { category: 'Research' } });
  assert.deepEqual(r.results.map((x) => x.item.id), ['a', 'c']);
  assert.equal(filterRecords(data.records, { status: 'Restored' }).length, 1);
  assert.equal(filterRecords(data.records, { tag: 'COPPER' }).length, 1);
  assert.equal(filterRecords(data.records, { confidence: 'High' }).length, 1);
  assert.equal(filterRecords(data.records, { favorite: true }).length, 1);
  assert.equal(filterRecords(data.records, { isSample: false }).length, 2);
  assert.equal(filterRecords(data.records, { category: 'Research', status: 'Restored' }).length, 0);
  assert.equal(filterRecords(data.records, {}).length, 3);
});

test('sorting by title, date, importance with tie breaks', () => {
  assert.deepEqual(sortItems(data.records, 'title').map((x) => x.id), ['a', 'b', 'c']);
  assert.deepEqual(sortItems(data.records, 'title', 'desc').map((x) => x.id), ['c', 'b', 'a']);
  assert.deepEqual(sortItems(data.records, 'date').map((x) => x.id), ['b', 'c', 'a']);
  assert.deepEqual(sortItems(data.records, 'importance').map((x) => x.id), ['b', 'c', 'a']);
  assert.deepEqual(sortItems(data.records, 'importance', 'asc').map((x) => x.id), ['a', 'b', 'c']);
  const r = search('', data, { filters: { category: 'Research' }, sort: 'title' });
  assert.deepEqual(r.results.map((x) => x.item.id), ['a', 'c']);
});

test('suggestions', () => {
  assert.deepEqual(suggest('cop', data), ['Copper vessel', 'copper', 'Where is the copper?'].sort((a, b) => a.localeCompare(b, 'en')));
  assert.deepEqual(suggest('', data), []);
  assert.deepEqual(suggest('zzz', data), []);
  assert.equal(suggest('c', data, 1).length, 1);
});

test('search finds sample voynich', () => {
  const s = getSampleData();
  const r = search('voynich', s);
  assert.ok(r.groups.record.length >= 1);
  assert.equal(r.groups.record[0].item.id, 'sample-rec-voynich');
});

test('tokenize handles non-strings', () => {
  assert.deepEqual(tokenize(null), []);
  assert.deepEqual(tokenize('Hello, WORLD-wide'), ['hello', 'world', 'wide']);
});

test('property: search never throws on arbitrary strings', () => {
  forAll('search total', (r) => {
    const q = genString(r, 30);
    assert.doesNotThrow(() => search(q, data, { sort: r.pick(['relevance', 'date', 'title', 'importance']) }));
    assert.doesNotThrow(() => suggest(q, data));
  });
});

test('property: sort is an ordered permutation', () => {
  forAll('sort permutation', (r) => {
    const items = Array.from({ length: r.int(0, 12) }, (_, i) => ({ id: `i${i}`, title: genString(r, 6), importance: r.int(1, 5), updatedAt: `2026-01-0${r.int(1, 9)}` }));
    const by = r.pick(['title', 'date', 'importance']);
    const dir = r.pick(['asc', 'desc']);
    const out = sortItems(items, by, dir);
    assert.deepEqual(out.map((x) => x.id).sort(), items.map((x) => x.id).sort());
    const key = (x) => (by === 'title' ? x.title : by === 'date' ? x.updatedAt : x.importance);
    for (let i = 1; i < out.length; i += 1) {
      const a = key(out[i - 1]); const b = key(out[i]);
      const c = by === 'title' ? a.localeCompare(b, 'en') : a < b ? -1 : a > b ? 1 : 0;
      assert.ok(dir === 'asc' ? c <= 0 : c >= 0);
    }
    assert.deepEqual(sortItems(items, by, dir), out);
  });
});

test('property: relevance results are ordered by score', () => {
  forAll('relevance order', (r) => {
    const out = search(r.pick(['copper', 'jar', 'o', 'the']), data).results;
    for (let i = 1; i < out.length; i += 1) assert.ok(out[i - 1].score >= out[i].score);
  });
});
