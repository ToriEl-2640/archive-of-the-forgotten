import { createRepository } from '../../src/data/repository.js';
import { memoryAdapter } from '../../src/data/storage.js';

/** Fresh repository with deterministic ids and a ticking clock. */
export function makeRepo(adapter = memoryAdapter(), idBase = 0) {
  let n = idBase;
  let t = Date.parse('2026-03-01T00:00:00.000Z');
  const repo = createRepository(adapter, {
    idGen: (p) => `${p}-${(n += 1)}`,
    now: () => new Date((t += 1000)).toISOString(),
  });
  return { repo, adapter };
}

export const rec = (title, extra = {}) => ({ title, summary: `${title} summary text`, category: 'Research', ...extra });
