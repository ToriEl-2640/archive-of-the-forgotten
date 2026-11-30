// Global search across records, mysteries and journal entries. Pure, no DOM.
// Scoring: title match 5, tag match 3, body match 1, per query token.

/**
 * Split text into lowercase word tokens.
 * @param {unknown} text
 * @returns {string[]}
 */
export function tokenize(text) {
  if (typeof text !== 'string') return [];
  return text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

const has = (hay, token) => hay.some((w) => w.includes(token));

function fieldsOf(type, item) {
  if (type === 'record') return { title: item.title, tags: item.tags ?? [], body: [item.summary, item.notes, ...(item.sources ?? []).map((s) => s.title)].join(' ') };
  if (type === 'mystery') return { title: item.title, tags: [], body: item.question };
  return { title: '', tags: [], body: item.body };
}

/**
 * Score one item against query tokens.
 * @param {'record'|'mystery'|'journal'} type
 * @param {object} item
 * @param {string[]} tokens
 * @returns {number}
 */
export function scoreItem(type, item, tokens) {
  const f = fieldsOf(type, item);
  const title = tokenize(f.title);
  const tags = f.tags.flatMap(tokenize);
  const body = tokenize(f.body);
  let score = 0;
  for (const t of tokens) {
    if (has(title, t)) score += 5;
    if (has(tags, t)) score += 3;
    if (has(body, t)) score += 1;
  }
  return score;
}

const labelOf = (type, item) => (type === 'journal' ? (item.body ?? '').slice(0, 80) : item.title ?? '');
const dateOf = (item) => item.updatedAt ?? item.createdAt ?? '';

/**
 * Sort items without mutating. Ties break on title then id so order is total and stable.
 * @template T
 * @param {T[]} items
 * @param {'date'|'title'|'importance'|'relevance'} by
 * @param {'asc'|'desc'} [dir]
 * @returns {T[]}
 */
export function sortItems(items, by, dir) {
  const arr = [...items];
  const natural = by === 'title' ? 'asc' : 'desc';
  const sign = (dir ?? natural) === 'asc' ? 1 : -1;
  const keyCmp = (a, b) => {
    if (by === 'title') return String(a.title ?? '').localeCompare(String(b.title ?? ''), 'en');
    if (by === 'importance') return (a.importance ?? 0) - (b.importance ?? 0);
    if (by === 'date') return dateOf(a) < dateOf(b) ? -1 : dateOf(a) > dateOf(b) ? 1 : 0;
    return 0;
  };
  return arr.sort((a, b) => {
    const c = keyCmp(a, b) * sign;
    if (c !== 0) return c;
    const t = String(a.title ?? '').localeCompare(String(b.title ?? ''), 'en');
    return t !== 0 ? t : String(a.id ?? '').localeCompare(String(b.id ?? ''), 'en');
  });
}

/**
 * Filter records by category, status, tag, confidence, favorite, and sample flag. Empty filters match everything.
 * @param {object[]} records
 * @param {{category?: string, status?: string, tag?: string, confidence?: string, favorite?: boolean, isSample?: boolean}} [f]
 * @returns {object[]}
 */
export function filterRecords(records, f = {}) {
  return records.filter((r) => (!f.category || r.category === f.category)
    && (!f.status || r.status === f.status)
    && (!f.tag || (r.tags ?? []).includes(String(f.tag).toLowerCase()))
    && (!f.confidence || r.confidence === f.confidence)
    && (f.favorite === undefined || f.favorite === null || (r.favorite === true) === f.favorite)
    && (f.isSample === undefined || f.isSample === null || (r.isSample === true) === f.isSample));
}

/**
 * Global search.
 * @param {string} query
 * @param {{records?: object[], mysteries?: object[], journal?: object[]}} data
 * @param {{filters?: object, sort?: string, dir?: 'asc'|'desc', types?: string[]}} [opts]
 * @returns {{query: string, total: number, results: {type: string, item: object, score: number, label: string}[], groups: {record: object[], mystery: object[], journal: object[]}}}
 */
export function search(query, data, opts = {}) {
  const tokens = tokenize(typeof query === 'string' ? query : '');
  const types = opts.types ?? ['record', 'mystery', 'journal'];
  const sort = opts.sort ?? 'relevance';
  const hasFilters = opts.filters && Object.values(opts.filters).some((v) => v !== undefined && v !== null && v !== '');
  const sources = {
    record: filterRecords(data.records ?? [], opts.filters),
    mystery: hasFilters ? [] : data.mysteries ?? [],
    journal: hasFilters ? [] : data.journal ?? [],
  };
  let results = [];
  for (const type of types) {
    for (const item of sources[type] ?? []) {
      const score = tokens.length ? scoreItem(type, item, tokens) : 0;
      if (tokens.length && score === 0) continue;
      results.push({ type, item, score, label: labelOf(type, item) });
    }
  }
  const tie = (a, b) => a.label.localeCompare(b.label, 'en') || String(a.item.id).localeCompare(String(b.item.id), 'en');
  if (sort === 'relevance') {
    results.sort((a, b) => b.score - a.score || tie(a, b));
  } else {
    const order = sortItems(results.map((r) => ({ ...r.item, __r: r })), sort, opts.dir);
    results = order.map((o) => o.__r);
  }
  const groups = { record: [], mystery: [], journal: [] };
  for (const r of results) groups[r.type].push(r);
  return { query: tokens.join(' '), total: results.length, results, groups };
}

/**
 * Suggest completions from titles and tags that start a word with the prefix.
 * @param {string} prefix
 * @param {{records?: object[], mysteries?: object[]}} data
 * @param {number} [limit]
 * @returns {string[]}
 */
export function suggest(prefix, data, limit = 6) {
  const p = (typeof prefix === 'string' ? prefix : '').trim().toLowerCase();
  if (!p) return [];
  const pool = [
    ...(data.records ?? []).flatMap((r) => [r.title, ...(r.tags ?? [])]),
    ...(data.mysteries ?? []).map((m) => m.title),
  ];
  const out = [];
  for (const s of pool) {
    if (typeof s !== 'string' || out.includes(s)) continue;
    if (tokenize(s).some((w) => w.startsWith(p))) out.push(s);
  }
  return out.sort((a, b) => a.localeCompare(b, 'en')).slice(0, limit);
}
