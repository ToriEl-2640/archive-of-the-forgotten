import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeStats } from '../src/core/stats.js';
import { buildGraph, neighbors, describeEdges, seededRandom } from '../src/core/graph.js';
import { getSampleData } from '../src/data/sample-data.js';
import { RELATION_TYPES, RECORD_STATUSES, CATEGORIES, MYSTERY_STATUSES, RELATION_STYLES } from '../src/core/constants.js';
import { forAll } from './helpers/prop.js';

const s = getSampleData();

test('stats are derived from real records and sum to the total', () => {
  const st = computeStats(s);
  assert.equal(st.total, s.records.length);
  assert.equal(Object.values(st.byStatus).reduce((a, b) => a + b, 0), st.total);
  assert.equal(Object.values(st.byCategory).reduce((a, b) => a + b, 0), st.total);
  assert.deepEqual(Object.keys(st.byStatus), RECORD_STATUSES);
  assert.deepEqual(Object.keys(st.byCategory), CATEGORIES);
  assert.deepEqual(Object.keys(st.mysteriesByStatus), MYSTERY_STATUSES);
  assert.equal(st.sampleCount, st.total);
  assert.equal(st.recent.length, 5);
  assert.equal(st.openMysteries.length, s.mysteries.length);
  assert.equal(st.relationCount, s.relations.length);
  assert.equal(st.isEmpty, false);
});

test('stats for an empty archive', () => {
  const st = computeStats({});
  assert.equal(st.total, 0);
  assert.equal(st.isEmpty, true);
  assert.equal(st.recent.length, 0);
  assert.ok(Object.values(st.byStatus).every((n) => n === 0));
});

test('stats: recent is ordered by updatedAt, solved mysteries are not open', () => {
  const st = computeStats({
    records: [{ id: 'a', title: 'A', updatedAt: '2026-01-01' }, { id: 'b', title: 'B', updatedAt: '2026-02-01' }],
    mysteries: [{ id: 'm1', status: 'Solved' }, { id: 'm2', status: 'Unresolved' }],
  });
  assert.deepEqual(st.recent.map((r) => r.id), ['b', 'a']);
  assert.deepEqual(st.openMysteries.map((m) => m.id), ['m2']);
  assert.equal(st.withoutSources, 2);
});

test('graph is deterministic for the same input and seed', () => {
  const a = buildGraph(s.records, s.relations, { seed: 7 });
  const b = buildGraph([...s.records].reverse(), [...s.relations].reverse(), { seed: 7 });
  assert.deepEqual(a, b);
  const c = buildGraph(s.records, s.relations, { seed: 8 });
  assert.notDeepEqual(a.nodes, c.nodes);
});

test('graph nodes stay in bounds and edges carry a dash style and type', () => {
  const g = buildGraph(s.records, s.relations);
  assert.equal(g.nodes.length, s.records.length);
  for (const n of g.nodes) { assert.ok(n.x >= 20 && n.x <= g.width - 20); assert.ok(n.y >= 20 && n.y <= g.height - 20); }
  for (const e of g.edges) { assert.ok(RELATION_TYPES.includes(e.type)); assert.equal(e.dash, RELATION_STYLES[e.type].dash); }
  assert.equal(new Set(Object.values(RELATION_STYLES).map((x) => x.dash)).size, RELATION_TYPES.length);
});

test('graph drops dangling and self edges; neighbors and text alternative', () => {
  const recs = [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }];
  const g = buildGraph(recs, [
    { id: '1', fromId: 'a', toId: 'b', type: 'Supports' },
    { id: '2', fromId: 'a', toId: 'zzz', type: 'Supports' },
    { id: '3', fromId: 'a', toId: 'a', type: 'Supports' },
    { id: '4', fromId: 'b', toId: 'a', type: 'Bogus' },
  ]);
  assert.equal(g.edges.length, 1);
  assert.deepEqual(neighbors(g, 'b').map((n) => [n.node.id, n.direction]), [['a', 'in']]);
  assert.deepEqual(describeEdges(g), ['A supports B']);
  assert.deepEqual(buildGraph([], []).nodes, []);
  assert.equal(buildGraph([recs[0]], []).nodes.length, 1);
});

test('seeded random is reproducible', () => {
  const a = seededRandom(5); const b = seededRandom(5);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
});

test('property: layout is finite, in bounds and repeatable for random graphs', () => {
  forAll('graph layout', (r) => {
    const n = r.int(0, 10);
    const recs = Array.from({ length: n }, (_, i) => ({ id: `n${i}`, title: `N${i}` }));
    const rels = Array.from({ length: r.int(0, 12) }, (_, i) => ({ id: `e${i}`, fromId: `n${r.int(0, 11)}`, toId: `n${r.int(0, 11)}`, type: r.pick(RELATION_TYPES) }));
    const seed = r.int(1, 1000);
    const g = buildGraph(recs, rels, { seed });
    assert.deepEqual(g, buildGraph(recs, rels, { seed }));
    for (const nd of g.nodes) { assert.ok(Number.isFinite(nd.x) && Number.isFinite(nd.y)); assert.ok(nd.x >= 20 && nd.x <= 780); }
    const ids = new Set(recs.map((x) => x.id));
    for (const e of g.edges) assert.ok(ids.has(e.from) && ids.has(e.to) && e.from !== e.to);
  });
});
