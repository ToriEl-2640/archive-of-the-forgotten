// Pure input validation and normalization. Each validate function returns { ok, errors, value }.
import {
  CATEGORIES, RECORD_STATUSES, MYSTERY_STATUSES, RELATION_TYPES, CONFIDENCE_LEVELS, LIMITS,
} from './constants.js';

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const str = (v) => (typeof v === 'string' ? v.trim() : '');
const result = (errors, value) => ({ ok: Object.keys(errors).length === 0, errors, value });

/**
 * Normalize a tag list: trimmed, lowercase, unique, non-empty.
 * @param {unknown} tags
 * @returns {string[]}
 */
export function normalizeTags(tags) {
  const list = Array.isArray(tags) ? tags : typeof tags === 'string' ? tags.split(',') : [];
  const out = [];
  for (const t of list) {
    const tag = str(t).toLowerCase().replace(/\s+/g, ' ');
    if (tag && !out.includes(tag)) out.push(tag);
  }
  return out;
}

/** @param {unknown} v @returns {string[]} unique non-empty string ids */
export function normalizeIds(v) {
  return [...new Set((Array.isArray(v) ? v : []).filter((x) => typeof x === 'string' && x))];
}

function normalizeSources(raw, errors) {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) { errors.sources = 'Sources must be a list.'; return []; }
  const out = [];
  raw.forEach((s, i) => {
    if (!isObj(s)) { errors.sources = `Source ${i + 1} is not an object.`; return; }
    const title = str(s.title);
    const url = str(s.url);
    const note = str(s.note);
    if (!title) { errors.sources = `Source ${i + 1} needs a title.`; return; }
    if (url && !/^https?:\/\/[^\s]+$/i.test(url)) { errors.sources = `Source ${i + 1} URL must start with http:// or https://.`; return; }
    const src = { title };
    if (url) src.url = url;
    if (note) src.note = note;
    out.push(src);
  });
  if (out.length > LIMITS.maxSources) errors.sources = `At most ${LIMITS.maxSources} sources.`;
  return out;
}

/**
 * Validate and normalize record form input.
 * @param {unknown} input
 * @returns {{ok: boolean, errors: Object<string,string>, value: object}}
 */
export function validateRecordInput(input) {
  const errors = {};
  if (!isObj(input)) return result({ _: 'Record must be an object.' }, {});
  const title = str(input.title);
  if (!title) errors.title = 'Title is required.';
  else if (title.length > LIMITS.title) errors.title = `Title must be at most ${LIMITS.title} characters.`;
  const summary = str(input.summary);
  if (summary.length > LIMITS.summary) errors.summary = `Summary must be at most ${LIMITS.summary} characters.`;
  const category = input.category === undefined || input.category === '' ? 'Other' : input.category;
  if (!CATEGORIES.includes(category)) errors.category = 'Unknown category.';
  const status = input.status === undefined || input.status === '' ? 'Discovered' : input.status;
  if (!RECORD_STATUSES.includes(status)) errors.status = 'Unknown status.';
  const confidence = input.confidence === undefined || input.confidence === '' ? 'Low' : input.confidence;
  if (!CONFIDENCE_LEVELS.includes(confidence)) errors.confidence = 'Unknown confidence level.';
  const tags = normalizeTags(input.tags);
  if (tags.length > LIMITS.maxTags) errors.tags = `At most ${LIMITS.maxTags} tags.`;
  if (tags.some((t) => t.length > LIMITS.tag)) errors.tags = `Each tag must be at most ${LIMITS.tag} characters.`;
  const sources = normalizeSources(input.sources, errors);
  const notes = typeof input.notes === 'string' ? input.notes.trim() : '';
  if (notes.length > LIMITS.notes) errors.notes = `Notes must be at most ${LIMITS.notes} characters.`;
  const importance = input.importance === undefined ? 3 : input.importance;
  if (!Number.isInteger(importance) || importance < 1 || importance > 5) errors.importance = 'Importance is a whole number from 1 to 5.';
  return result(errors, { title, summary, category, status, confidence, tags, sources, notes, importance });
}

/**
 * Validate a relation. Rejects unknown types and self links.
 * @param {unknown} input
 */
export function validateRelationInput(input) {
  const errors = {};
  if (!isObj(input)) return result({ _: 'Relation must be an object.' }, {});
  const fromId = str(input.fromId);
  const toId = str(input.toId);
  if (!fromId) errors.fromId = 'Source record is required.';
  if (!toId) errors.toId = 'Target record is required.';
  if (fromId && fromId === toId) errors.toId = 'A record cannot be related to itself.';
  if (!RELATION_TYPES.includes(input.type)) errors.type = 'Unknown relation type.';
  const note = str(input.note);
  if (note.length > LIMITS.note) errors.note = `Note must be at most ${LIMITS.note} characters.`;
  return result(errors, { fromId, toId, type: input.type, note });
}

/**
 * Validate a mystery. Status defaults to Unexplored and is never inferred.
 * @param {unknown} input
 */
export function validateMysteryInput(input) {
  const errors = {};
  if (!isObj(input)) return result({ _: 'Mystery must be an object.' }, {});
  const title = str(input.title);
  if (!title) errors.title = 'Title is required.';
  else if (title.length > LIMITS.title) errors.title = `Title must be at most ${LIMITS.title} characters.`;
  const question = str(input.question);
  if (!question) errors.question = 'The open question is required.';
  else if (question.length > LIMITS.question) errors.question = `Question must be at most ${LIMITS.question} characters.`;
  const status = input.status === undefined || input.status === '' ? 'Unexplored' : input.status;
  if (!MYSTERY_STATUSES.includes(status)) errors.status = 'Unknown mystery status.';
  const explanations = (Array.isArray(input.explanations) ? input.explanations : []).map(str).filter(Boolean);
  if (explanations.length > 10) errors.explanations = 'At most 10 possible explanations.';
  if (explanations.some((x) => x.length > LIMITS.note)) errors.explanations = `Each explanation must be at most ${LIMITS.note} characters.`;
  return result(errors, { title, question, status, linkedRecordIds: normalizeIds(input.linkedRecordIds), explanations });
}

/**
 * Validate a journal entry.
 * @param {unknown} input
 */
export function validateJournalInput(input) {
  const errors = {};
  if (!isObj(input)) return result({ _: 'Entry must be an object.' }, {});
  const body = str(input.body);
  if (!body) errors.body = 'Write something in the entry.';
  else if (body.length > LIMITS.journalBody) errors.body = `Entry must be at most ${LIMITS.journalBody} characters.`;
  return result(errors, { body, recordIds: normalizeIds(input.recordIds) });
}

/**
 * Validate a collection.
 * @param {unknown} input
 */
export function validateCollectionInput(input) {
  const errors = {};
  if (!isObj(input)) return result({ _: 'Collection must be an object.' }, {});
  const name = str(input.name);
  if (!name) errors.name = 'Name is required.';
  else if (name.length > LIMITS.name) errors.name = `Name must be at most ${LIMITS.name} characters.`;
  return result(errors, { name, recordIds: normalizeIds(input.recordIds) });
}

/**
 * Validate an imported storage document shape. Returns clear errors for unknown shapes.
 * Does not mutate input. Checks entity arrays, required ids, and enumerations.
 * @param {unknown} doc
 * @returns {{ok: boolean, errors: string[]}}
 */
export function validateDocument(doc) {
  const errors = [];
  if (!isObj(doc)) return { ok: false, errors: ['The file is not an archive document.'] };
  if (doc.schemaVersion !== undefined && !Number.isInteger(doc.schemaVersion)) errors.push('schemaVersion must be an integer.');
  for (const key of ['records', 'relations', 'mysteries', 'journal', 'collections']) {
    if (doc[key] !== undefined && !Array.isArray(doc[key])) errors.push(`${key} must be a list.`);
  }
  if (errors.length) return { ok: false, errors };
  const seen = new Set();
  for (const key of ['records', 'relations', 'mysteries', 'journal', 'collections']) {
    (doc[key] ?? []).forEach((item, i) => {
      if (!isObj(item) || typeof item.id !== 'string' || !item.id) { errors.push(`${key}[${i}] needs a string id.`); return; }
      const k = `${key}:${item.id}`;
      if (seen.has(k)) errors.push(`${key}[${i}] has a duplicate id ${item.id}.`);
      seen.add(k);
    });
  }
  (doc.records ?? []).forEach((r, i) => {
    if (!isObj(r)) return;
    const v = validateRecordInput(r);
    if (!v.ok) errors.push(`records[${i}]: ${Object.values(v.errors).join(' ')}`);
  });
  (doc.relations ?? []).forEach((r, i) => {
    if (!isObj(r)) return;
    const v = validateRelationInput(r);
    if (!v.ok) errors.push(`relations[${i}]: ${Object.values(v.errors).join(' ')}`);
  });
  (doc.mysteries ?? []).forEach((m, i) => {
    if (!isObj(m)) return;
    const v = validateMysteryInput(m);
    if (!v.ok) errors.push(`mysteries[${i}]: ${Object.values(v.errors).join(' ')}`);
  });
  (doc.journal ?? []).forEach((j, i) => {
    if (!isObj(j)) return;
    const v = validateJournalInput(j);
    if (!v.ok) errors.push(`journal[${i}]: ${Object.values(v.errors).join(' ')}`);
  });
  (doc.collections ?? []).forEach((c, i) => {
    if (!isObj(c)) return;
    const v = validateCollectionInput(c);
    if (!v.ok) errors.push(`collections[${i}]: ${Object.values(v.errors).join(' ')}`);
  });
  return { ok: errors.length === 0, errors: errors.slice(0, 20) };
}
