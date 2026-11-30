// Repository: owns the in-memory document, validates every write, saves after each mutation, emits change events.
import { newId } from '../core/ids.js';
import { SYMMETRIC_RELATION_TYPES } from '../core/constants.js';
import {
  validateRecordInput, validateRelationInput, validateMysteryInput, validateJournalInput,
  validateCollectionInput, validateDocument, normalizeIds,
} from '../core/validation.js';
import { emptyDocument, migrate } from './migrations.js';
import { getSampleData } from './sample-data.js';

const RECENT_LIMIT = 20;

/** Error for rejected writes. `errors` maps field name to message. */
export class RepositoryError extends Error {
  /** @param {string} message @param {Object<string,string>} [errors] */
  constructor(message, errors = {}) {
    super(message);
    this.name = 'RepositoryError';
    this.errors = errors;
  }
}

const clone = (v) => structuredClone(v);
const fail = (v) => { throw new RepositoryError(Object.values(v.errors)[0] ?? 'Invalid input.', v.errors); };

/**
 * Create a repository over a storage adapter.
 * @param {{load: Function, save: Function, clear: Function}} adapter
 * @param {{now?: () => string, idGen?: (prefix: string) => string}} [options]
 */
export function createRepository(adapter, options = {}) {
  const now = options.now ?? (() => new Date().toISOString());
  const idGen = options.idGen ?? newId;
  const listeners = new Set();
  let doc = emptyDocument();
  let loadError = null;

  try {
    const stored = adapter.load();
    if (stored) {
      const migrated = migrate(stored);
      const check = validateDocument(migrated);
      if (check.ok) doc = { ...emptyDocument(), ...migrated };
      else loadError = `Saved data was invalid: ${check.errors[0]}`;
    }
  } catch (e) { loadError = e.message; }
  loadError = loadError ?? adapter.lastLoadError ?? null;

  function commit() {
    adapter.save(doc);
    for (const fn of listeners) fn();
  }

  const findIn = (list, id) => list.find((x) => x.id === id) ?? null;
  const need = (list, id, label) => findIn(list, id) ?? (() => { throw new RepositoryError(`${label} not found.`); })();
  const existingIds = (ids) => normalizeIds(ids).filter((id) => doc.records.some((r) => r.id === id));

  /** Fill defaults on imported items so every stored item has the full shape. */
  function normalizeImported(key, item) {
    const t = now();
    const base = { id: item.id, isSample: item.isSample === true };
    if (key === 'records') {
      const v = validateRecordInput(item).value;
      return { ...base, ...v, favorite: item.favorite === true, createdAt: item.createdAt ?? t, updatedAt: item.updatedAt ?? item.createdAt ?? t };
    }
    if (key === 'relations') {
      const v = validateRelationInput(item).value;
      return { ...base, fromId: v.fromId, toId: v.toId, type: v.type, ...(v.note ? { note: v.note } : {}) };
    }
    if (key === 'mysteries') return { ...base, ...validateMysteryInput(item).value, createdAt: item.createdAt ?? t, updatedAt: item.updatedAt ?? t };
    if (key === 'journal') return { ...base, ...validateJournalInput(item).value, createdAt: item.createdAt ?? t };
    return { ...base, ...validateCollectionInput(item).value };
  }

  function touch(rec) { rec.updatedAt = now(); }

  const repo = {
    /** Message when saved data could not be loaded, else null. */
    get loadError() { return loadError; },

    /** @param {() => void} fn @returns {() => void} unsubscribe */
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

    // ---- records ----
    /** @returns {object[]} copies of all records */
    listRecords() { return clone(doc.records); },
    /** @param {string} id */
    getRecord(id) { const r = findIn(doc.records, id); return r ? clone(r) : null; },
    /** Create a record. @param {object} input @returns {object} */
    createRecord(input) {
      const v = validateRecordInput(input);
      if (!v.ok) fail(v);
      const t = now();
      const rec = { id: idGen('rec'), ...v.value, favorite: input.favorite === true, isSample: false, createdAt: t, updatedAt: t };
      doc.records.push(rec);
      commit();
      return clone(rec);
    },
    /** Edit a record with a partial patch. @param {string} id @param {object} patch */
    updateRecord(id, patch) {
      const rec = need(doc.records, id, 'Record');
      const v = validateRecordInput({ ...rec, ...patch });
      if (!v.ok) fail(v);
      Object.assign(rec, v.value);
      if ('favorite' in patch) rec.favorite = patch.favorite === true;
      if (Object.keys(patch).some((k) => k !== 'favorite')) rec.isSample = false;
      touch(rec);
      commit();
      return clone(rec);
    },
    /** Delete a record and cascade to relations, mystery links, journal links, collections, recents. */
    deleteRecord(id) {
      need(doc.records, id, 'Record');
      doc.records = doc.records.filter((r) => r.id !== id);
      doc.relations = doc.relations.filter((r) => r.fromId !== id && r.toId !== id);
      for (const m of doc.mysteries) m.linkedRecordIds = m.linkedRecordIds.filter((x) => x !== id);
      for (const j of doc.journal) j.recordIds = j.recordIds.filter((x) => x !== id);
      for (const c of doc.collections) c.recordIds = c.recordIds.filter((x) => x !== id);
      doc.recentlyViewed = doc.recentlyViewed.filter((x) => x !== id);
      commit();
    },
    /** @param {string} id @param {boolean} value */
    setFavorite(id, value) { return repo.updateRecord(id, { favorite: value === true }); },
    /** @param {string} id @param {string} notes */
    setNotes(id, notes) { return repo.updateRecord(id, { notes }); },
    /** @param {string} id @param {string} status */
    setStatus(id, status) { return repo.updateRecord(id, { status }); },
    /** @param {string} id @param {number} importance 1 to 5 */
    setImportance(id, importance) { return repo.updateRecord(id, { importance }); },
    /** @param {string} id @param {string} tag */
    addTag(id, tag) { const r = need(doc.records, id, 'Record'); return repo.updateRecord(id, { tags: [...r.tags, tag] }); },
    /** @param {string} id @param {string} tag */
    removeTag(id, tag) {
      const r = need(doc.records, id, 'Record');
      const t = String(tag).trim().toLowerCase();
      return repo.updateRecord(id, { tags: r.tags.filter((x) => x !== t) });
    },
    /** Mark a record viewed. Does not change updatedAt. */
    markViewed(id) {
      need(doc.records, id, 'Record');
      doc.recentlyViewed = [id, ...doc.recentlyViewed.filter((x) => x !== id)].slice(0, RECENT_LIMIT);
      commit();
    },
    /** @param {number} [limit] @returns {object[]} most recently viewed records */
    getRecentlyViewed(limit = 5) {
      return doc.recentlyViewed.map((id) => findIn(doc.records, id)).filter(Boolean).slice(0, limit).map(clone);
    },

    // ---- relations ----
    /** @returns {object[]} */
    listRelations() { return clone(doc.relations); },
    /** Relations touching a record. @param {string} recordId */
    relationsFor(recordId) { return clone(doc.relations.filter((r) => r.fromId === recordId || r.toId === recordId)); },
    /** Add a relation. Rejects self links, unknown records, and duplicates. */
    addRelation(input) {
      const v = validateRelationInput(input);
      if (!v.ok) fail(v);
      const { fromId, toId, type, note } = v.value;
      need(doc.records, fromId, 'Source record');
      need(doc.records, toId, 'Target record');
      const sym = SYMMETRIC_RELATION_TYPES.includes(type);
      const dup = doc.relations.some((r) => r.type === type
        && ((r.fromId === fromId && r.toId === toId) || (sym && r.fromId === toId && r.toId === fromId)));
      if (dup) throw new RepositoryError('That relation already exists.', { type: 'That relation already exists.' });
      const rel = { id: idGen('rel'), fromId, toId, type, isSample: false };
      if (note) rel.note = note;
      doc.relations.push(rel);
      commit();
      return clone(rel);
    },
    /** @param {string} id */
    removeRelation(id) {
      need(doc.relations, id, 'Relation');
      doc.relations = doc.relations.filter((r) => r.id !== id);
      commit();
    },

    // ---- mysteries ----
    /** @returns {object[]} */
    listMysteries() { return clone(doc.mysteries); },
    /** @param {string} id */
    getMystery(id) { const m = findIn(doc.mysteries, id); return m ? clone(m) : null; },
    /** Create a mystery. Status defaults to Unexplored. */
    createMystery(input) {
      const v = validateMysteryInput(input);
      if (!v.ok) fail(v);
      const t = now();
      const m = { id: idGen('mys'), ...v.value, linkedRecordIds: existingIds(v.value.linkedRecordIds), isSample: false, createdAt: t, updatedAt: t };
      doc.mysteries.push(m);
      commit();
      return clone(m);
    },
    /** @param {string} id @param {object} patch */
    updateMystery(id, patch) {
      const m = need(doc.mysteries, id, 'Mystery');
      const v = validateMysteryInput({ ...m, ...patch });
      if (!v.ok) fail(v);
      Object.assign(m, v.value, { linkedRecordIds: existingIds(v.value.linkedRecordIds), updatedAt: now(), isSample: false });
      commit();
      return clone(m);
    },
    /** Set status explicitly. Solved is only ever set by the caller. */
    setMysteryStatus(id, status) { return repo.updateMystery(id, { status }); },
    /** Link a record as evidence. @param {string} mysteryId @param {string} recordId */
    linkEvidence(mysteryId, recordId) {
      const m = need(doc.mysteries, mysteryId, 'Mystery');
      need(doc.records, recordId, 'Record');
      return repo.updateMystery(mysteryId, { linkedRecordIds: [...m.linkedRecordIds, recordId] });
    },
    /** @param {string} mysteryId @param {string} recordId */
    unlinkEvidence(mysteryId, recordId) {
      const m = need(doc.mysteries, mysteryId, 'Mystery');
      return repo.updateMystery(mysteryId, { linkedRecordIds: m.linkedRecordIds.filter((x) => x !== recordId) });
    },
    /** @param {string} id */
    deleteMystery(id) {
      need(doc.mysteries, id, 'Mystery');
      doc.mysteries = doc.mysteries.filter((m) => m.id !== id);
      commit();
    },

    // ---- journal ----
    /** @returns {object[]} */
    listJournal() { return clone(doc.journal); },
    /** Create a dated entry. */
    createEntry(input) {
      const v = validateJournalInput(input);
      if (!v.ok) fail(v);
      const e = { id: idGen('jrn'), ...v.value, recordIds: existingIds(v.value.recordIds), isSample: false, createdAt: now() };
      doc.journal.push(e);
      commit();
      return clone(e);
    },
    /** @param {string} id @param {object} patch */
    updateEntry(id, patch) {
      const e = need(doc.journal, id, 'Journal entry');
      const v = validateJournalInput({ ...e, ...patch });
      if (!v.ok) fail(v);
      Object.assign(e, v.value, { recordIds: existingIds(v.value.recordIds), isSample: false });
      commit();
      return clone(e);
    },
    /** @param {string} entryId @param {string} recordId */
    attachEntry(entryId, recordId) {
      const e = need(doc.journal, entryId, 'Journal entry');
      need(doc.records, recordId, 'Record');
      return repo.updateEntry(entryId, { recordIds: [...e.recordIds, recordId] });
    },
    /** @param {string} entryId @param {string} recordId */
    detachEntry(entryId, recordId) {
      const e = need(doc.journal, entryId, 'Journal entry');
      return repo.updateEntry(entryId, { recordIds: e.recordIds.filter((x) => x !== recordId) });
    },
    /** @param {string} id */
    deleteEntry(id) {
      need(doc.journal, id, 'Journal entry');
      doc.journal = doc.journal.filter((j) => j.id !== id);
      commit();
    },

    // ---- collections ----
    /** @returns {object[]} */
    listCollections() { return clone(doc.collections); },
    /** @param {object} input */
    createCollection(input) {
      const v = validateCollectionInput(input);
      if (!v.ok) fail(v);
      const c = { id: idGen('col'), ...v.value, recordIds: existingIds(v.value.recordIds), isSample: false };
      doc.collections.push(c);
      commit();
      return clone(c);
    },
    /** @param {string} id @param {object} patch */
    updateCollection(id, patch) {
      const c = need(doc.collections, id, 'Collection');
      const v = validateCollectionInput({ ...c, ...patch });
      if (!v.ok) fail(v);
      Object.assign(c, v.value, { recordIds: existingIds(v.value.recordIds), isSample: false });
      commit();
      return clone(c);
    },
    /** @param {string} collectionId @param {string} recordId */
    addToCollection(collectionId, recordId) {
      const c = need(doc.collections, collectionId, 'Collection');
      need(doc.records, recordId, 'Record');
      return repo.updateCollection(collectionId, { recordIds: [...c.recordIds, recordId] });
    },
    /** @param {string} collectionId @param {string} recordId */
    removeFromCollection(collectionId, recordId) {
      const c = need(doc.collections, collectionId, 'Collection');
      return repo.updateCollection(collectionId, { recordIds: c.recordIds.filter((x) => x !== recordId) });
    },
    /** @param {string} id */
    deleteCollection(id) {
      need(doc.collections, id, 'Collection');
      doc.collections = doc.collections.filter((c) => c.id !== id);
      commit();
    },

    // ---- sample data, reset, export, import ----
    /** @returns {boolean} whether any sample item exists */
    hasSampleData() {
      return [doc.records, doc.relations, doc.mysteries, doc.journal, doc.collections].some((l) => l.some((x) => x.isSample === true));
    },
    /** Number of sample records. */
    sampleCount() { return doc.records.filter((r) => r.isSample === true).length; },
    /** Add labeled sample data. Existing sample ids are skipped, so it is safe to call twice. @returns {number} records added */
    loadSampleData() {
      const s = getSampleData();
      let added = 0;
      const addAll = (list, items, isRecord) => {
        for (const item of items) {
          if (list.some((x) => x.id === item.id)) continue;
          list.push(item);
          if (isRecord) added += 1;
        }
      };
      addAll(doc.records, s.records, true);
      addAll(doc.relations, s.relations);
      addAll(doc.mysteries, s.mysteries);
      addAll(doc.journal, s.journal);
      addAll(doc.collections, s.collections);
      commit();
      return added;
    },
    /**
     * Describe what removeSampleData would delete. Items the user edited are no longer sample items and are kept.
     * @returns {{records: number, relations: number, userRelations: number, mysteries: number, journal: number, collections: number, userLinks: number}}
     */
    sampleRemovalImpact() {
      const gone = new Set(doc.records.filter((r) => r.isSample === true).map((r) => r.id));
      const rels = doc.relations.filter((r) => r.isSample === true || gone.has(r.fromId) || gone.has(r.toId));
      const kept = (l) => l.filter((x) => x.isSample !== true);
      const userLinks = kept(doc.mysteries).reduce((n, m) => n + m.linkedRecordIds.filter((x) => gone.has(x)).length, 0)
        + kept(doc.journal).reduce((n, j) => n + j.recordIds.filter((x) => gone.has(x)).length, 0)
        + kept(doc.collections).reduce((n, c) => n + c.recordIds.filter((x) => gone.has(x)).length, 0);
      return {
        records: gone.size,
        relations: rels.length,
        userRelations: rels.filter((r) => r.isSample !== true).length,
        mysteries: doc.mysteries.length - kept(doc.mysteries).length,
        journal: doc.journal.length - kept(doc.journal).length,
        collections: doc.collections.length - kept(doc.collections).length,
        userLinks,
      };
    },
    /** Remove every sample item and anything that pointed at sample records. @returns {number} sample records removed */
    removeSampleData() {
      const gone = new Set(doc.records.filter((r) => r.isSample === true).map((r) => r.id));
      const keep = (x) => x.isSample !== true;
      doc.records = doc.records.filter(keep);
      doc.relations = doc.relations.filter((r) => keep(r) && !gone.has(r.fromId) && !gone.has(r.toId));
      doc.mysteries = doc.mysteries.filter(keep);
      doc.journal = doc.journal.filter(keep);
      doc.collections = doc.collections.filter(keep);
      for (const m of doc.mysteries) m.linkedRecordIds = m.linkedRecordIds.filter((x) => !gone.has(x));
      for (const j of doc.journal) j.recordIds = j.recordIds.filter((x) => !gone.has(x));
      for (const c of doc.collections) c.recordIds = c.recordIds.filter((x) => !gone.has(x));
      doc.recentlyViewed = doc.recentlyViewed.filter((x) => !gone.has(x));
      commit();
      return gone.size;
    },
    /** Erase everything and clear storage. */
    reset() {
      doc = emptyDocument();
      adapter.clear();
      for (const fn of listeners) fn();
    },
    /** @returns {object} a deep copy of the full document for export */
    exportDocument() { return clone(doc); },
    /**
     * Import a document after validation. Throws RepositoryError with a clear message when malformed.
     * @param {unknown} incoming
     * @param {'merge'|'replace'} [mode]
     * @returns {{records: number}} count of records in the archive after import
     */
    importDocument(incoming, mode = 'merge') {
      if (mode !== 'merge' && mode !== 'replace') throw new RepositoryError('Import mode must be merge or replace.');
      if (incoming === null || typeof incoming !== 'object' || Array.isArray(incoming)) throw new RepositoryError('Import rejected: the file is not an archive document.');
      const pre = validateDocument(incoming);
      if (!pre.ok) throw new RepositoryError(`Import rejected: ${pre.errors[0]}`, { import: pre.errors.join(' ') });
      let migrated;
      try { migrated = migrate(incoming); } catch (e) { throw new RepositoryError(e.message); }
      const check = validateDocument(migrated);
      if (!check.ok) throw new RepositoryError(`Import rejected: ${check.errors[0]}`, { import: check.errors.join(' ') });
      const base = mode === 'replace' ? emptyDocument() : doc;
      const next = clone(base);
      const lists = ['records', 'relations', 'mysteries', 'journal', 'collections'];
      for (const key of lists) {
        for (const item of migrated[key]) {
          if (!next[key].some((x) => x.id === item.id)) next[key].push(normalizeImported(key, item));
        }
      }
      const ids = new Set(next.records.map((r) => r.id));
      next.relations = next.relations.filter((r) => ids.has(r.fromId) && ids.has(r.toId) && r.fromId !== r.toId);
      for (const m of next.mysteries) m.linkedRecordIds = (m.linkedRecordIds ?? []).filter((x) => ids.has(x));
      for (const j of next.journal) j.recordIds = (j.recordIds ?? []).filter((x) => ids.has(x));
      for (const c of next.collections) c.recordIds = (c.recordIds ?? []).filter((x) => ids.has(x));
      next.recentlyViewed = next.recentlyViewed.filter((x) => ids.has(x));
      doc = next;
      commit();
      return { records: doc.records.length };
    },
  };
  return repo;
}
