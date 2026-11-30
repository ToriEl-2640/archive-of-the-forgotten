import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryAdapter, localStorageAdapter, StorageError, serialize, deserialize } from '../src/data/storage.js';
import { migrate, emptyDocument } from '../src/data/migrations.js';
import { createRepository } from '../src/data/repository.js';
import { SCHEMA_VERSION } from '../src/core/constants.js';
import { makeRepo, rec } from './helpers/fixtures.js';
import { forAll, genString } from './helpers/prop.js';

function fakeStore(opts = {}) {
  const m = new Map();
  return {
    m,
    getItem: (k) => { if (opts.unavailable) throw new Error('denied'); return m.has(k) ? m.get(k) : null; },
    setItem: (k, v) => {
      if (opts.quota) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; }
      if (opts.unavailable) throw new Error('denied');
      m.set(k, v);
    },
    removeItem: (k) => m.delete(k),
  };
}

test('persistence round trip through the memory adapter', () => {
  const adapter = memoryAdapter();
  const { repo } = makeRepo(adapter);
  repo.loadSampleData();
  repo.createRecord(rec('Mine'));
  const { repo: again } = makeRepo(adapter);
  assert.deepEqual(again.exportDocument(), repo.exportDocument());
});

test('persistence round trip through the localStorage adapter', () => {
  const store = fakeStore();
  const { repo } = makeRepo(localStorageAdapter('k', store));
  repo.createRecord(rec('Kept'));
  const { repo: again } = makeRepo(localStorageAdapter('k', store));
  assert.equal(again.listRecords()[0].title, 'Kept');
  assert.equal(again.loadError, null);
});

test('corrupted JSON is backed up and the archive starts empty', () => {
  const store = fakeStore();
  store.m.set('k', '{not json');
  const adapter = localStorageAdapter('k', store);
  const { repo } = makeRepo(adapter);
  assert.equal(repo.listRecords().length, 0);
  assert.ok(repo.loadError);
  assert.equal(store.m.get('k:corrupt'), '{not json');
});

test('wrong shape and invalid documents surface loadError, not a crash', () => {
  for (const raw of ['[]', '"x"', '123', JSON.stringify({ records: [{ id: 'a' }] }), JSON.stringify({ schemaVersion: 99 })]) {
    const a = memoryAdapter();
    a.setRaw(raw);
    let repo;
    assert.doesNotThrow(() => { repo = createRepository(a); });
    assert.equal(repo.listRecords().length, 0);
    assert.ok(repo.loadError, raw);
  }
});

test('quota and unavailable errors are typed', () => {
  const q = localStorageAdapter('k', fakeStore({ quota: true }));
  assert.throws(() => q.save({}), (e) => e instanceof StorageError && e.code === 'quota');
  const u = localStorageAdapter('k', fakeStore({ unavailable: true }));
  assert.throws(() => u.save({}), (e) => e.code === 'unavailable');
  assert.equal(u.load(), null);
  assert.ok(u.lastLoadError);
});

test('repository surfaces quota errors from commit', () => {
  const { repo } = makeRepo(localStorageAdapter('k', fakeStore({ quota: true })));
  assert.throws(() => repo.createRecord(rec('A')), (e) => e.code === 'quota');
});

test('migrations upgrade old documents without mutating input', () => {
  const old = { records: [{ id: 'a', title: 'A' }] };
  const snapshot = JSON.stringify(old);
  const out = migrate(old);
  assert.equal(out.schemaVersion, SCHEMA_VERSION);
  assert.equal(out.records[0].importance, 3);
  assert.deepEqual(out.relations, []);
  assert.equal(JSON.stringify(old), snapshot);
  const v1 = migrate({ schemaVersion: 1, records: [{ id: 'a', title: 'A', favorite: true, importance: 5, notes: 'n' }], relations: [], mysteries: [], journal: [], collections: [], recentlyViewed: [] });
  assert.equal(v1.records[0].favorite, true);
  assert.equal(v1.records[0].importance, 5);
  assert.throws(() => migrate({ schemaVersion: SCHEMA_VERSION + 1 }));
});

test('deserialize rejects non-objects', () => {
  assert.throws(() => deserialize('nope'), StorageError);
  assert.throws(() => deserialize('[]'), StorageError);
});

test('property: serialize and deserialize round trip', () => {
  forAll('round trip', (r) => {
    const { repo } = makeRepo();
    for (let i = 0; i < r.int(0, 5); i += 1) {
      try { repo.createRecord({ title: `T${genString(r, 20)}`, summary: genString(r, 50), tags: [genString(r, 6)] }); } catch { /* invalid input is fine */ }
    }
    const doc = repo.exportDocument();
    assert.deepEqual(deserialize(serialize(doc)), doc);
    assert.deepEqual(migrate(doc), doc);
    assert.deepEqual(emptyDocument().schemaVersion, SCHEMA_VERSION);
  });
});
