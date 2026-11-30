// Local deterministic restoration analysis. No randomness, no network, not AI.
// It organizes what a record already says. It never recovers or invents lost facts.
import { CATEGORIES } from './constants.js';
import { tokenize } from './search.js';

export const ENGINE = 'local-deterministic';
export const ENGINE_LABEL = 'Local deterministic analysis';
export const DISCLAIMER = 'This analysis rearranges text already in the record using fixed rules. It does not recover lost facts and it is not AI.';

const STOP_WORDS = new Set(('a about above after again all also am an and any are as at be because been before being between both but by '
  + 'can did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its '
  + 'just me more most my no nor not now of off on once only or other our out over own same she should so some such than that the their '
  + 'them then there these they this those through to too under until up very was we were what when where which while who whom why will '
  + 'with would you your').split(' '));

/** Keyword lists per category used for suggestion scoring. */
export const CATEGORY_KEYWORDS = Object.freeze({
  'Historical Discoveries': ['excavation', 'archaeological', 'ancient', 'found', 'discovered', 'artifact', 'shipwreck', 'ruins', 'civilization', 'century'],
  'Science & Technology': ['experiment', 'physics', 'chemistry', 'engineering', 'device', 'mechanism', 'theory', 'measurement', 'computer', 'scientific'],
  'Research': ['study', 'studies', 'findings', 'replication', 'hypothesis', 'data', 'analysis', 'evidence', 'paper', 'disputed'],
  'Lost Ideas': ['forgotten', 'abandoned', 'proposed', 'unrealized', 'overlooked', 'ahead', 'vision', 'neglected', 'rediscovered', 'lost'],
  'Forgotten Stories': ['story', 'legend', 'folklore', 'tale', 'chronicle', 'colony', 'journal', 'memoir', 'people', 'village'],
  'Unsolved Mysteries': ['unexplained', 'mystery', 'unknown', 'puzzle', 'undeciphered', 'disappeared', 'origin', 'unresolved', 'cause', 'signal'],
  'Inventions': ['invented', 'invention', 'prototype', 'patent', 'machine', 'built', 'inventor', 'design', 'engine', 'apparatus'],
  'Personal Discoveries': ['i', 'my', 'family', 'attic', 'letter', 'grandmother', 'grandfather', 'diary', 'heirloom', 'inherited'],
});

const QUESTION_TEMPLATES = Object.freeze([
  (k) => `Which primary source first mentions ${k}?`,
  (k) => `What evidence supports or contradicts the claims about ${k}?`,
  (k) => `Who documented ${k} and when?`,
  (k) => `Are there independent accounts of ${k}?`,
]);

/**
 * Clean a title: collapse whitespace, trim stray punctuation, capitalize the first letter.
 * @param {string} title
 * @returns {string}
 */
export function cleanTitle(title) {
  const t = String(title ?? '').replace(/\s+/g, ' ').replace(/^[\s\-_.,;:!?]+|[\s\-_.,;:]+$/g, '').trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
}

/** @param {string} text @returns {string[]} sentences */
export function splitSentences(text) {
  return String(text ?? '').replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
}

/**
 * Rank keywords by frequency then alphabetically.
 * @param {string} text
 * @param {number} [limit]
 * @returns {string[]}
 */
export function extractKeywords(text, limit = 8) {
  const counts = new Map();
  for (const w of tokenize(text)) {
    if (w.length < 4 || STOP_WORDS.has(w) || /^\d+$/.test(w)) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en')).slice(0, limit).map(([w]) => w);
}

/**
 * Extractive summary: highest scoring sentences by keyword weight, kept in original order.
 * @param {string} text
 * @param {number} [count]
 * @returns {string}
 */
export function extractiveSummary(text, count = 2) {
  const sentences = splitSentences(text);
  if (sentences.length <= count) return sentences.join(' ');
  const weight = new Map(extractKeywords(text, 12).map((w, i) => [w, 12 - i]));
  const scored = sentences.map((s, i) => ({ s, i, score: tokenize(s).reduce((a, w) => a + (weight.get(w) ?? 0), 0) }));
  const top = [...scored].sort((a, b) => b.score - a.score || a.i - b.i).slice(0, count).sort((a, b) => a.i - b.i);
  return top.map((x) => x.s).join(' ');
}

/** Key facts: sentences that contain a year or number. @param {string} text @returns {string[]} */
export function extractKeyFacts(text, limit = 5) {
  return splitSentences(text).filter((s) => /\b\d{3,4}\b|\b\d+\b/.test(s)).slice(0, limit);
}

/**
 * Suggest a category by keyword scoring. Ties resolve by category order. Returns null when nothing matches.
 * @param {string} text
 * @returns {{category: string, score: number, matched: string[]} | null}
 */
export function suggestCategory(text) {
  const words = new Set(tokenize(text));
  let best = null;
  for (const category of CATEGORIES) {
    const list = CATEGORY_KEYWORDS[category];
    if (!list) continue;
    const matched = list.filter((k) => words.has(k));
    if (matched.length && (!best || matched.length > best.score)) best = { category, score: matched.length, matched };
  }
  return best;
}

/**
 * Detect gaps in a record.
 * @param {object} record
 * @returns {string[]}
 */
export function detectGaps(record) {
  const gaps = [];
  if (!record.summary || record.summary.trim().length < 80) gaps.push('The summary is missing or shorter than 80 characters.');
  if (!(record.sources ?? []).length) gaps.push('No sources are listed.');
  else if (!(record.sources ?? []).some((s) => s.url)) gaps.push('No source has a link.');
  if (!(record.tags ?? []).length) gaps.push('No tags are set.');
  if (!record.confidence || record.confidence === 'Low') gaps.push('Confidence is Low or unset.');
  return gaps;
}

/**
 * Analyze one record against the archive. Same input always gives the same output.
 * @param {object} record
 * @param {object[]} [allRecords]
 * @returns {object} analysis labeled engine "local-deterministic"
 */
export function restore(record, allRecords = []) {
  const text = `${record.title ?? ''}. ${record.summary ?? ''} ${record.notes ?? ''}`;
  const keywords = extractKeywords(text);
  const own = new Set(record.tags ?? []);
  const kwSet = new Set(keywords);
  const connections = allRecords
    .filter((r) => r.id !== record.id)
    .map((r) => {
      const sharedTags = (r.tags ?? []).filter((t) => own.has(t));
      const otherKw = new Set(extractKeywords(`${r.title}. ${r.summary ?? ''}`));
      const sharedKeywords = [...kwSet].filter((k) => otherKw.has(k));
      return { id: r.id, title: r.title, score: sharedTags.length * 2 + sharedKeywords.length, sharedTags, sharedKeywords };
    })
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, 'en') || a.id.localeCompare(b.id))
    .slice(0, 5);
  const suggestedTags = [...new Set(keywords.slice(0, 5).map((k) => k.toLowerCase()))].filter((k) => !own.has(k));
  const gaps = detectGaps(record);
  const questions = keywords.slice(0, 3).map((k, i) => QUESTION_TEMPLATES[i % QUESTION_TEMPLATES.length](k));
  const leads = [];
  if (keywords[0]) leads.push(`Find a primary source mentioning ${keywords[0]}.`);
  if (!(record.sources ?? []).length) leads.push('Add at least one real source, or leave the field empty rather than guess.');
  if (connections[0]) leads.push(`Compare this record with "${connections[0].title}".`);
  if (record.confidence === 'Low' || !record.confidence) leads.push('Look for a second independent source before raising confidence.');
  return {
    engine: ENGINE,
    label: ENGINE_LABEL,
    disclaimer: DISCLAIMER,
    recordId: record.id ?? null,
    cleanTitle: cleanTitle(record.title),
    summary: extractiveSummary(record.summary ?? ''),
    keyFacts: extractKeyFacts(record.summary ?? ''),
    gaps,
    keywords,
    suggestedTags,
    suggestedCategory: suggestCategory(text),
    questions,
    connections,
    leads,
  };
}
