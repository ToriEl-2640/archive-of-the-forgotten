import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo, rec } from './helpers/fixtures.js';
import { forAll, genString } from './helpers/prop.js';
import { RepositoryError } from '../src/data/repository.js';

test('create, edit, delete a record', () => {
  const { repo } = makeRepo();
  const a = repo.createRecord(rec('Alpha', { tags: ['X', 'x', ' y '], confidence: 'High' }));
  assert.equal(a.isSample, false);
  assert.deepEqual(a.tags, ['x', 'y']);
  assert.equal(a.confidence, 'High');
  const b = repo.updateRecord(a.id, { title: 'Alpha 2', status: 'Restored' });
  assert.equal(b.title, 'Alpha 2');
  assert.equal(b.status, 'Restored');
  assert.ok(b.updatedAt > a.updatedAt);
  repo.deleteRecord(a.id);
  assert.equal(repo.getRecord(a.id), null);
  assert.throws(() => repo.deleteRecord(a.id), RepositoryError);
});

test('rejects invalid records with field errors', () => {
  const { repo } = makeRepo();
  assert.throws(() => repo.createRecord({ title: '  ' }), (e) => Boolean(e.errors.title));
  assert.throws(() => repo.createRecord({ title: 'x', category: 'Nope' }), (e) => Boolean(e.errors.category));
  assert.throws(() => repo.createRecord({ title: 'x', sources: [{ url: 'https://a.b' }] }), (e) => Boolean(e.errors.sources));
  assert.throws(() => repo.createRecord({ title: 'x', sources: [{ title: 't', url: 'javascript:alert(1)' }] }), (e) => Boolean(e.errors.sources));
  assert.throws(() => repo.createRecord({ title: 'x', importance: 9 }), (e) => Boolean(e.errors.importance));
  assert.equal(repo.listRecords().length, 0);
});

test('favorites, notes, status, importance, tags', () => {
  const { repo } = makeRepo();
  const a = repo.createRecord(rec('A'));
  assert.equal(repo.setFavorite(a.id, true).favorite, true);
  assert.equal(repo.setNotes(a.id, 'hello').notes, 'hello');
  assert.equal(repo.setStatus(a.id, 'Lost').status, 'Lost');
  assert.equal(repo.setImportance(a.id, 5).importance, 5);
  assert.deepEqual(repo.addTag(a.id, 'Ghost').tags, ['ghost']);
  assert.deepEqual(repo.addTag(a.id, 'ghost').tags, ['ghost']);
  assert.deepEqual(repo.removeTag(a.id, 'GHOST').tags, []);
  assert.throws(() => repo.setStatus(a.id, 'Bogus'), RepositoryError);
});

test('recently viewed is ordered and bounded', () => {
  const { repo } = makeRepo();
  const ids = Array.from({ length: 25 }, (_, i) => repo.createRecord(rec(`R${i}`)).id);
  for (const id of ids) repo.markViewed(id);
  repo.markViewed(ids[3]);
  const recent = repo.getRecentlyViewed(3);
  assert.equal(recent[0].id, ids[3]);
  assert.equal(recent.length, 3);
  assert.ok(repo.exportDocument().recentlyViewed.length <= 20);
});

test('relations reject self links, duplicates, unknown records', () => {
  const { repo } = makeRepo();
  const a = repo.createRecord(rec('A'));
  const b = repo.createRecord(rec('B'));
  assert.throws(() => repo.addRelation({ fromId: a.id, toId: a.id, type: 'Supports' }), RepositoryError);
  assert.throws(() => repo.addRelation({ fromId: a.id, toId: 'nope', type: 'Supports' }), RepositoryError);
  assert.throws(() => repo.addRelation({ fromId: a.id, toId: b.id, type: 'Friends' }), RepositoryError);
  const r = repo.addRelation({ fromId: a.id, toId: b.id, type: 'Supports' });
  assert.throws(() => repo.addRelation({ fromId: a.id, toId: b.id, type: 'Supports' }), RepositoryError);
  repo.addRelation({ fromId: b.id, toId: a.id, type: 'Supports' }); // directed: reverse is distinct
  repo.addRelation({ fromId: a.id, toId: b.id, type: 'Related to' });
  assert.throws(() => repo.addRelation({ fromId: b.id, toId: a.id, type: 'Related to' }), RepositoryError);
  repo.removeRelation(r.id);
  assert.equal(repo.relationsFor(a.id).length, 2);
});

test('deleting a record cascades everywhere', () => {
  const { repo } = makeRepo();
  const a = repo.createRecord(rec('A'));
  const b = repo.createRecord(rec('B'));
  repo.addRelation({ fromId: a.id, toId: b.id, type: 'Supports' });
  const m = repo.createMystery({ title: 'M', question: 'Q?', linkedRecordIds: [a.id, b.id] });
  const j = repo.createEntry({ body: 'note', recordIds: [a.id, b.id] });
  const c = repo.createCollection({ name: 'C', recordIds: [a.id, b.id] });
  repo.markViewed(a.id);
  repo.deleteRecord(a.id);
  assert.equal(repo.listRelations().length, 0);
  assert.deepEqual(repo.getMystery(m.id).linkedRecordIds, [b.id]);
  assert.deepEqual(repo.listJournal().find((x) => x.id === j.id).recordIds, [b.id]);
  assert.deepEqual(repo.listCollections().find((x) => x.id === c.id).recordIds, [b.id]);
  assert.equal(repo.getRecentlyViewed().length, 0);
});

test('mystery tracking never infers Solved', () => {
  const { repo } = makeRepo();
  const a = repo.createRecord(rec('A'));
  const m = repo.createMystery({ title: 'M', question: 'Q?' });
  assert.equal(m.status, 'Unexplored');
  repo.linkEvidence(m.id, a.id);
  repo.linkEvidence(m.id, a.id);
  assert.deepEqual(repo.getMystery(m.id).linkedRecordIds, [a.id]);
  assert.equal(repo.getMystery(m.id).status, 'Unexplored');
  assert.equal(repo.setMysteryStatus(m.id, 'Evidence Collected').status, 'Evidence Collected');
  assert.equal(repo.setMysteryStatus(m.id, 'Solved').status, 'Solved');
  assert.throws(() => repo.setMysteryStatus(m.id, 'Done'), RepositoryError);
  assert.throws(() => repo.linkEvidence(m.id, 'ghost'), RepositoryError);
  repo.unlinkEvidence(m.id, a.id);
  assert.deepEqual(repo.getMystery(m.id).linkedRecordIds, []);
  repo.deleteMystery(m.id);
  assert.equal(repo.listMysteries().length, 0);
});

test('journal CRUD and attach to records', () => {
  const { repo } = makeRepo();
  const a = repo.createRecord(rec('A'));
  const e = repo.createEntry({ body: '  first  ' });
  assert.equal(e.body, 'first');
  assert.ok(e.createdAt);
  assert.throws(() => repo.createEntry({ body: ' ' }), RepositoryError);
  repo.attachEntry(e.id, a.id);
  repo.attachEntry(e.id, a.id);
  assert.deepEqual(repo.listJournal()[0].recordIds, [a.id]);
  assert.throws(() => repo.attachEntry(e.id, 'ghost'), RepositoryError);
  repo.updateEntry(e.id, { body: 'second' });
  assert.equal(repo.listJournal()[0].body, 'second');
  repo.detachEntry(e.id, a.id);
  assert.deepEqual(repo.listJournal()[0].recordIds, []);
  repo.deleteEntry(e.id);
  assert.equal(repo.listJournal().length, 0);
});

test('collections', () => {
  const { repo } = makeRepo();
  const a = repo.createRecord(rec('A'));
  const c = repo.createCollection({ name: 'Shelf' });
  repo.addToCollection(c.id, a.id);
  repo.addToCollection(c.id, a.id);
  assert.deepEqual(repo.listCollections()[0].recordIds, [a.id]);
  repo.updateCollection(c.id, { name: 'Shelf 2' });
  repo.removeFromCollection(c.id, a.id);
  assert.equal(repo.listCollections()[0].name, 'Shelf 2');
  assert.deepEqual(repo.listCollections()[0].recordIds, []);
  assert.throws(() => repo.createCollection({ name: '' }), RepositoryError);
  repo.deleteCollection(c.id);
  assert.equal(repo.listCollections().length, 0);
});

test('sample data load, labeled, removed in one action, user data kept', () => {
  const { repo } = makeRepo();
  const mine = repo.createRecord(rec('Mine'));
  const added = repo.loadSampleData();
  assert.ok(added >= 14);
  assert.equal(repo.loadSampleData(), 0);
  assert.ok(repo.hasSampleData());
  repo.addRelation({ fromId: mine.id, toId: 'sample-rec-voynich', type: 'Related to' });
  const own = repo.createMystery({ title: 'Own', question: 'Q?' });
  repo.updateMystery(own.id, { linkedRecordIds: [mine.id, 'sample-rec-voynich'] });
  const removed = repo.removeSampleData();
  assert.equal(removed, added);
  assert.equal(repo.hasSampleData(), false);
  assert.deepEqual(repo.listRecords().map((r) => r.id), [mine.id]);
  assert.equal(repo.listRelations().length, 0);
  assert.deepEqual(repo.listMysteries().map((m) => m.id), [own.id]);
  assert.deepEqual(repo.getMystery(own.id).linkedRecordIds, [mine.id]);
});

test('reset clears everything and notifies', () => {
  const { repo, adapter } = makeRepo();
  repo.loadSampleData();
  let calls = 0;
  const off = repo.subscribe(() => { calls += 1; });
  repo.createRecord(rec('A'));
  repo.reset();
  assert.equal(repo.listRecords().length, 0);
  assert.equal(adapter.load(), null);
  assert.equal(calls, 2);
  off();
  repo.createRecord(rec('B'));
  assert.equal(calls, 2);
});

test('export and import round trip, merge and replace', () => {
  const a = makeRepo();
  a.repo.loadSampleData();
  a.repo.createRecord(rec('Mine'));
  const exported = JSON.parse(JSON.stringify(a.repo.exportDocument()));
  const b = makeRepo();
  b.repo.importDocument(exported, 'replace');
  assert.deepEqual(b.repo.exportDocument(), a.repo.exportDocument());
  const c = makeRepo(undefined, 1000);
  c.repo.createRecord(rec('Other'));
  c.repo.importDocument(exported, 'merge');
  assert.equal(c.repo.listRecords().length, a.repo.listRecords().length + 1);
  c.repo.importDocument(exported, 'replace');
  assert.equal(c.repo.listRecords().length, a.repo.listRecords().length);
});

test('import rejects malformed data and leaves the archive unchanged', () => {
  const { repo } = makeRepo();
  repo.createRecord(rec('Keep'));
  const bad = [null, 5, [], { records: 'x' }, { records: [{ id: 'a' }] }, { records: [{ id: 'a', title: 't' }, { id: 'a', title: 'u' }] },
    { relations: [{ id: 'r', fromId: 'a', toId: 'a', type: 'Supports' }] }, { schemaVersion: 99 }, { mysteries: [{ id: 'm', title: 't', question: 'q', status: 'Done' }] }];
  for (const doc of bad) assert.throws(() => repo.importDocument(doc), RepositoryError, JSON.stringify(doc));
  assert.throws(() => repo.importDocument({}, 'zap'), RepositoryError);
  assert.equal(repo.listRecords().length, 1);
});

test('import of a minimal old unversioned document is migrated and filled', () => {
  const { repo } = makeRepo();
  repo.importDocument({ records: [{ id: 'x1', title: 'Old', category: 'Research' }] }, 'replace');
  const r = repo.getRecord('x1');
  assert.equal(r.importance, 3);
  assert.equal(r.favorite, false);
  assert.ok(r.createdAt);
  assert.equal(r.isSample, false);
});

test('property: relations never dangle after random deletes', () => {
  forAll('no dangling relations', (r) => {
    const { repo } = makeRepo();
    const ids = Array.from({ length: r.int(2, 8) }, (_, i) => repo.createRecord(rec(`R${i} ${genString(r, 8)}`)).id);
    const types = ['Supports', 'Contradicts', 'Related to', 'Inspired by'];
    for (let i = 0; i < 15; i += 1) {
      try { repo.addRelation({ fromId: r.pick(ids), toId: r.pick(ids), type: r.pick(types) }); } catch (e) { assert.ok(e instanceof RepositoryError); }
    }
    for (const id of ids.filter(() => r.bool())) repo.deleteRecord(id);
    const alive = new Set(repo.listRecords().map((x) => x.id));
    for (const rel of repo.listRelations()) {
      assert.ok(alive.has(rel.fromId) && alive.has(rel.toId));
      assert.notEqual(rel.fromId, rel.toId);
    }
  });
});

test('property: arbitrary record input never corrupts state', () => {
  forAll('hostile input', (r) => {
    const { repo } = makeRepo();
    try { repo.createRecord({ title: genString(r, 30), summary: genString(r, 60), tags: [genString(r, 10), genString(r, 10)] }); } catch (e) {
      assert.ok(e instanceof RepositoryError);
    }
    for (const x of repo.listRecords()) {
      assert.ok(x.title.length > 0);
      assert.equal(new Set(x.tags).size, x.tags.length);
    }
  });
});

test('editing a sample record adopts it so removeSampleData keeps it', () => {
  const { repo } = makeRepo();
  repo.loadSampleData();
  const edited = repo.updateRecord('sample-rec-voynich', { notes: 'My own notes' });
  assert.equal(edited.isSample, false);
  const before = repo.sampleCount();
  repo.removeSampleData();
  assert.ok(before > 0);
  assert.equal(repo.getRecord('sample-rec-voynich').notes, 'My own notes');
  assert.equal(repo.hasSampleData(), false);
});

test('favoriting a sample record does not adopt it', () => {
  const { repo } = makeRepo();
  repo.loadSampleData();
  assert.equal(repo.setFavorite('sample-rec-voynich', true).isSample, true);
});

test('editing a sample mystery, entry, or collection adopts it', () => {
  const { repo } = makeRepo();
  repo.loadSampleData();
  const m = repo.listMysteries()[0];
  const j = repo.listJournal()[0];
  const c = repo.listCollections()[0];
  repo.updateMystery(m.id, { title: m.title + ' (mine)' });
  repo.updateEntry(j.id, { title: j.title + ' (mine)' });
  repo.updateCollection(c.id, { name: c.name + ' (mine)' });
  repo.removeSampleData();
  assert.ok(repo.getMystery(m.id));
  assert.ok(repo.listJournal().some((x) => x.id === j.id));
  assert.ok(repo.listCollections().some((x) => x.id === c.id));
});

test('sampleRemovalImpact counts user relations and links, and the message is accurate', async () => {
  const { describeSampleRemoval } = await import('../src/core/sample-impact.js');
  const { repo } = makeRepo();
  const mine = repo.createRecord(rec('Mine'));
  repo.loadSampleData();
  const base = repo.sampleRemovalImpact();
  assert.equal(base.userRelations, 0);
  assert.equal(base.userLinks, 0);
  repo.addRelation({ fromId: mine.id, toId: 'sample-rec-voynich', type: 'Related to' });
  const own = repo.createMystery({ title: 'Own mystery', question: 'Q?' });
  repo.updateMystery(own.id, { linkedRecordIds: [mine.id, 'sample-rec-voynich'] });
  const impact = repo.sampleRemovalImpact();
  assert.equal(impact.userRelations, 1);
  assert.equal(impact.userLinks, 1);
  assert.equal(impact.relations, base.relations + 1);
  const msg = describeSampleRemoval(impact);
  assert.match(msg, /1 connection you created to sample records will be deleted/);
  assert.match(msg, /1 link from your own/);
  assert.equal(msg.includes('\u2014'), false);
  const removed = repo.removeSampleData();
  assert.equal(removed, impact.records);
  assert.deepEqual(repo.getMystery(own.id).linkedRecordIds, [mine.id]);
  assert.equal(repo.listRelations().length, 0);
});
