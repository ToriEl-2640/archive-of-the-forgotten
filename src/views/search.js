// Global search results with filters, across records, mysteries, journal entries, and tags.
import { h } from '../ui/h.js';
import { button, pageHead, field, select, textInput, statusBadge, badge, sampleBadge, emptyState, tagList, formatDate } from '../ui/components.js';
import { CATEGORIES, RECORD_STATUSES } from '../core/constants.js';
import { search } from '../core/search.js';

/**
 * @param {object} ctx
 * @returns {HTMLElement}
 */
export function render(ctx) {
  const { repo } = ctx;
  const p = ctx.query;
  const state = { q: p.get('q') ?? '', type: p.get('type') ?? '', category: p.get('category') ?? '', status: p.get('status') ?? '', sort: p.get('sort') ?? 'relevance' };
  const data = { records: repo.listRecords(), mysteries: repo.listMysteries(), journal: repo.listJournal() };
  const byId = new Map(data.records.map((r) => [r.id, r]));

  const q = textInput({ type: 'search', value: state.q, name: 'q', maxlength: '200' });
  const type = select([{ value: '', label: 'Everything' }, { value: 'record', label: 'Records' }, { value: 'mystery', label: 'Mysteries' }, { value: 'journal', label: 'Journal entries' }], state.type);
  const cat = select([{ value: '', label: 'Any category' }, ...CATEGORIES], state.category);
  const st = select([{ value: '', label: 'Any status' }, ...RECORD_STATUSES], state.status);
  const sort = select([{ value: 'relevance', label: 'Relevance' }, { value: 'date', label: 'Date' }, { value: 'title', label: 'Title' }, { value: 'importance', label: 'Importance' }], state.sort);
  const form = h('form', { class: 'toolbar', role: 'search', onSubmit: (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    for (const [k, el] of [['q', q], ['type', type], ['category', cat], ['status', st], ['sort', sort]]) if (el.value) params.set(k, el.value);
    ctx.go(`#/search?${params}`);
  } }, field('Search words', q), field('Show', type), field('Category', cat), field('Record status', st), field('Sort by', sort), button('Search', { type: 'submit', variant: 'primary', icon: 'search' }));

  const filters = { category: state.category, status: state.status };
  const res = search(state.q, data, { types: state.type ? [state.type] : undefined, filters, sort: state.sort });
  const hasQuery = state.q.trim() || state.category || state.status;

  const row = (r) => {
    if (r.type === 'record') return h('li', { class: 'card' }, h('h3', null, h('a', { href: `#/records/${encodeURIComponent(r.item.id)}` }, r.item.title)), h('div', { class: 'row' }, badge('Record'), statusBadge(r.item.status), badge(r.item.category), r.item.isSample ? sampleBadge() : null), h('p', { class: 'muted small' }, r.item.summary.slice(0, 160)), tagList(r.item.tags));
    if (r.type === 'mystery') return h('li', { class: 'card' }, h('h3', null, h('a', { href: `#/mysteries?open=${encodeURIComponent(r.item.id)}` }, r.item.title)), h('div', { class: 'row' }, badge('Mystery'), statusBadge(r.item.status), r.item.isSample ? sampleBadge() : null), h('p', { class: 'muted small' }, r.item.question));
    return h('li', { class: 'card' }, h('h3', null, h('a', { href: `#/journal?entry=${encodeURIComponent(r.item.id)}` }, `Journal, ${formatDate(r.item.createdAt)}`)), h('div', { class: 'row' }, badge('Journal entry'), r.item.isSample ? sampleBadge() : null), h('p', { class: 'muted small' }, r.item.body.slice(0, 200)),
      r.item.recordIds.length ? h('p', { class: 'small' }, `About: ${r.item.recordIds.map((id) => byId.get(id)?.title).filter(Boolean).join(', ')}`) : null);
  };
  const groups = [['record', 'Records'], ['mystery', 'Mysteries'], ['journal', 'Journal entries']];
  const body = !hasQuery
    ? emptyState('Search the archive', 'Type words above. Titles, tags, summaries, mysteries, and journal entries are searched.', [])
    : res.total === 0
      ? emptyState('Nothing found', 'No record, mystery, or journal entry matches. Try fewer words or clear the filters.', [button('Clear filters', { href: `#/search?q=${encodeURIComponent(state.q)}` })])
      : h('div', null, h('p', { class: 'muted', role: 'status' }, `${res.total} result${res.total === 1 ? '' : 's'}.`),
        groups.filter(([k]) => res.groups[k].length).map(([k, label]) => h('section', { class: 'block' }, h('h2', null, `${label} (${res.groups[k].length})`), h('ul', { class: 'card-list' }, res.groups[k].map(row)))));
  return h('div', null, pageHead(state.q ? `Search: ${state.q}` : 'Search', 'Across records, mysteries, journal entries, and tags.'), form, body);
}
