// Single source of truth for categories, statuses, relation types and limits.

export const CATEGORIES = Object.freeze([
  'Historical Discoveries', 'Science & Technology', 'Research', 'Lost Ideas', 'Forgotten Stories',
  'Unsolved Mysteries', 'Inventions', 'Personal Discoveries', 'Other',
]);

export const RECORD_STATUSES = Object.freeze(['Lost', 'Discovered', 'Under Investigation', 'Restored', 'Archived']);

export const MYSTERY_STATUSES = Object.freeze(['Unexplored', 'Investigating', 'Evidence Collected', 'Solved', 'Unresolved']);

export const RELATION_TYPES = Object.freeze([
  'Supports', 'Contradicts', 'Expands upon', 'Related to', 'Inspired by', 'Same subject', 'Requires further investigation',
]);

/** Relation types where direction carries no meaning. */
export const SYMMETRIC_RELATION_TYPES = Object.freeze(['Related to', 'Same subject', 'Contradicts', 'Requires further investigation']);

/** Text label and SVG dash pattern per relation type, so type is never conveyed by color alone. */
export const RELATION_STYLES = Object.freeze({
  'Supports': { dash: '' },
  'Contradicts': { dash: '8 4' },
  'Expands upon': { dash: '2 3' },
  'Related to': { dash: '12 3 2 3' },
  'Inspired by': { dash: '4 4' },
  'Same subject': { dash: '1 4' },
  'Requires further investigation': { dash: '10 2 2 2 2 2' },
});

export const CONFIDENCE_LEVELS = Object.freeze(['Low', 'Medium', 'High']);

export const LIMITS = Object.freeze({
  title: 200, summary: 5000, notes: 10000, tag: 40, maxTags: 30, maxSources: 30,
  question: 1000, journalBody: 10000, name: 120, note: 500,
});

export const SORT_KEYS = Object.freeze(['relevance', 'date', 'title', 'importance']);
export const SCHEMA_VERSION = 2;
