// Storage adapters. Contract: { load(): Document | null, save(doc): void, clear(): void }.
// A backend can replace these without touching views or the repository.

/** Error raised when saving fails. `code` is "quota" or "unavailable". */
export class StorageError extends Error {
  /** @param {string} message @param {'quota'|'unavailable'|'corrupt'} code */
  constructor(message, code) {
    super(message);
    this.name = 'StorageError';
    this.code = code;
  }
}

/**
 * Serialize a document to JSON text.
 * @param {object} doc
 * @returns {string}
 */
export function serialize(doc) {
  return JSON.stringify(doc);
}

/**
 * Parse JSON text into a document object.
 * @param {string} text
 * @returns {object}
 * @throws {StorageError} when the text is not a JSON object
 */
export function deserialize(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new StorageError('Stored data is not valid JSON.', 'corrupt'); }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) throw new StorageError('Stored data has an unknown shape.', 'corrupt');
  return data;
}

const isQuota = (e) => e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);

/**
 * In-memory adapter for tests and private browsing fallback.
 * @param {object|null} [initial]
 */
export function memoryAdapter(initial = null) {
  let text = initial ? serialize(initial) : null;
  return {
    kind: 'memory',
    lastLoadError: null,
    load() { return text === null ? null : deserialize(text); },
    save(doc) { text = serialize(doc); },
    clear() { text = null; },
    /** Test helper: replace stored raw text. */
    setRaw(raw) { text = raw; },
    getRaw() { return text; },
  };
}

/**
 * localStorage adapter. Corrupted data is copied to `${key}:corrupt` and load() returns null.
 * @param {string} key
 * @param {Pick<Storage,'getItem'|'setItem'|'removeItem'>} [store]
 */
export function localStorageAdapter(key, store = globalThis.localStorage) {
  const adapter = {
    kind: 'localStorage',
    lastLoadError: null,
    load() {
      adapter.lastLoadError = null;
      let raw;
      try { raw = store.getItem(key); } catch { adapter.lastLoadError = 'Browser storage is unavailable.'; return null; }
      if (raw === null || raw === undefined) return null;
      try { return deserialize(raw); } catch (e) {
        adapter.lastLoadError = 'Saved data was unreadable. A copy was kept under a backup key and the archive started empty.';
        try { store.setItem(`${key}:corrupt`, raw); } catch { /* backup is best effort */ }
        return null;
      }
    },
    save(doc) {
      try { store.setItem(key, serialize(doc)); } catch (e) {
        if (isQuota(e)) throw new StorageError('Browser storage is full. Export your archive from the Vault and free space.', 'quota');
        throw new StorageError('Browser storage is unavailable, changes were not saved.', 'unavailable');
      }
    },
    clear() { try { store.removeItem(key); } catch { /* nothing to clear */ } },
  };
  return adapter;
}
