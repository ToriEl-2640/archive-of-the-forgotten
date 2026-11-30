// Forgotten records: list or grid with search, filters, sort, favorites, and sample data removal.
import { h } from '../ui/h.js';
import { button, pageHead, emptyState, field, select, recordCard, sampleBadge } from '../ui/components.js';
import { CATEGORIES, RECORD_STATUSES } from '../core/constants.js';
import { search, filterRecords, sortItems } from '../core/search.js';
import { attempt, debounce, live } from './common.js';

/**
 * @param {object} ctx
 * @returns {HTMLElement}
 */
export function render(ctx) {
  const { repo } = ctx;
  const state = { q: ctx.query.get('q') ?? '', category: '', status: '', tag: ctx.query.get('tag') ?? '', sort: 'date', favorite: false, view: 'list' };

  const q = h('input', { type: 'search', value: state.q, maxlength: '200', placeholder: 'Filter by words in title, summary, tags' });
  const cat = select([{ value: '', label: 'All categories' }, ...CATEGORIES], '');
  const st = select([{ value: '', label: 'All statuses' }, ...RECORD_STATUSES], '');
  const sort = select([{ value: 'date', label: 'Recently updated' }, { value: 'title', label: 'Title A to Z' }, { value: 'importance', label: 'Importance' }, { value: 'relevance', label: 'Relevance' }], 'date');

  const list = live(() => {
    const all = repo.listRecords();
    const filtered = filterRecords(all, { category: state.category, status: state.status, tag: state.tag, favorite: state.favorite ? true : undefined });
    let items;
    if (state.q.trim()) {
      const ids = new Set(filtered.map((r) => r.id));
      items = search(state.q, { records: filtered }, { types: ['record'], sort: state.sort }).results.map((r) => r.item).filter((r) => ids.has(r.id));
    } else {
      items = sortItems(filtered, state.sort === 'relevance' ? 'date' : state.sort, state.sort === 'title' ? 'asc' : 'desc');
    }
    if (!all.length) {
      return emptyState('No records yet', 'Start with a record of your own, or load labeled sample data.', [
        button('New record', { href: '#/records/new', variant: 'primary', icon: 'plus' }),
        button('Load sample data', { onClick: () => { if (attempt(() => repo.loadSampleData(), 'Sample data loaded.')) ctx.refreshRoute(); } }),
      ]);
    }
    const toggleFav = (rec) => { if (attempt(() => repo.setFavorite(rec.id, !rec.favorite))) list.refresh(); };
    return [
      h('p', { class: 'muted', role: 'status' }, `${items.length} of ${all.length} records shown${state.tag ? `, tag "${state.tag}"` : ''}.`),
      items.length
        ? h('ul', { class: ['card-list', state.view === 'grid' ? 'is-grid' : ''] }, items.map((r) => recordCard(r, { onFavorite: toggleFav })))
        : emptyState('No matching records', 'Try clearing a filter.', [button('Clear filters', { onClick: clear })]),
    ];
  });

  function clear() {
    Object.assign(state, { q: '', category: '', status: '', tag: '', favorite: false });
    q.value = ''; cat.value = ''; st.value = ''; favBtn.setAttribute('aria-pressed', 'false');
    list.refresh();
  }
  const refreshSoon = debounce(() => list.refresh());
  const on = (el, key) => el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', () => { state[key] = el.value; if (el.tagName === 'INPUT') refreshSoon(); else list.refresh(); });
  on(q, 'q'); on(cat, 'category'); on(st, 'status'); on(sort, 'sort');

  const favBtn = button('Favorites only', { icon: 'star', pressed: false, onClick: () => { state.favorite = !state.favorite; favBtn.setAttribute('aria-pressed', String(state.favorite)); list.refresh(); } });
  const viewBtn = button('Grid view', { icon: 'grid', pressed: false, onClick: () => {
    state.view = state.view === 'grid' ? 'list' : 'grid';
    viewBtn.setAttribute('aria-pressed', String(state.view === 'grid'));
    list.refresh();
  } });

  const head = pageHead('Forgotten records', 'Everything the archive holds. Filter, sort, open, or add.', [button('New record', { href: '#/records/new', variant: 'primary', icon: 'plus' })]);
  const toolbar = h('div', { class: 'toolbar', role: 'search', 'aria-label': 'Filter records' },
    field('Search', q), field('Category', cat), field('Status', st), field('Sort by', sort), h('div', { class: 'actions' }, favBtn, viewBtn));
  const sampleBar = repo.hasSampleData()
    ? h('div', { class: 'panel row' }, sampleBadge(), h('span', null, `${repo.sampleCount()} sample records are present.`),
      button('Remove sample data', { small: true, variant: 'danger', icon: 'trash', onClick: async () => {
        const ok = await ctx.confirm({ title: 'Remove sample data?', message: 'All sample records, connections, mysteries, journal entries, and collections will be deleted. Your own data is kept.', confirmLabel: 'Remove sample data' });
        if (ok && attempt(() => repo.removeSampleData(), 'Sample data removed.')) ctx.refreshRoute();
      } }))
    : null;
  return h('div', null, head, sampleBar, toolbar, list.el);
}
