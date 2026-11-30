// Ordered schema migrations. Each entry upgrades a document from version N to N + 1.
import { SCHEMA_VERSION } from '../core/constants.js';

const list = (v) => (Array.isArray(v) ? v : []);

/** Ordered migrations. Index i upgrades schemaVersion i to i + 1. */
export const MIGRATIONS = [
  // 0 -> 1: unversioned documents gain all entity lists.
  (doc) => ({
    ...doc,
    records: list(doc.records), relations: list(doc.relations), mysteries: list(doc.mysteries),
    journal: list(doc.journal), collections: list(doc.collections), recentlyViewed: list(doc.recentlyViewed),
  }),
  // 1 -> 2: records gain favorite, importance and notes.
  (doc) => ({
    ...doc,
    records: doc.records.map((r) => ({
      ...r,
      favorite: r.favorite === true,
      importance: Number.isInteger(r.importance) ? r.importance : 3,
      notes: typeof r.notes === 'string' ? r.notes : '',
    })),
  }),
];

/**
 * Create an empty current-version document.
 * @returns {object}
 */
export function emptyDocument() {
  return {
    schemaVersion: SCHEMA_VERSION, records: [], relations: [], mysteries: [], journal: [], collections: [], recentlyViewed: [],
  };
}

/**
 * Upgrade a document to the current schema version. Does not mutate the input.
 * @param {object} doc
 * @returns {object}
 * @throws {Error} when the document is newer than this app understands
 */
export function migrate(doc) {
  let version = Number.isInteger(doc?.schemaVersion) ? doc.schemaVersion : 0;
  if (version > SCHEMA_VERSION) throw new Error(`Document schema ${version} is newer than supported ${SCHEMA_VERSION}.`);
  let out = { ...doc };
  while (version < SCHEMA_VERSION) {
    out = MIGRATIONS[version](out);
    version += 1;
    out.schemaVersion = version;
  }
  return out;
}
