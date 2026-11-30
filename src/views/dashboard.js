// Dashboard: counts, recent activity, open mysteries, search, quick actions, and statistics.
import { h } from '../ui/h.js';
import { button, pageHead, emptyState, barChart, recordCard, card, statusBadge, domId } from '../ui/components.js';
import { computeStats } from '../core/stats.js';
import { suggest } from '../core/search.js';
import { attempt } from './common.js';

function section(title, ...kids) { return h('section', { class: 'block' }, h('h2', null, title), ...kids); }

function recordList(records, empty) {
  return records.length ? h('ul', { class: 'card-list is-grid' }, records.map((r) => recordCard(r, { compact: true }))) : h('p', { class: 'muted' }, empty);
}

function searchBox(ctx, data) {
  const id = domId('dash-q');
  const listId = `${id}-list`;
  const input = h('input', { id, type: 'search', name: 'q', list: listId, autocomplete: 'off', placeholder: 'Search records, mysteries, journal, tags', maxlength: '200' });
  const list = h('datalist', { id: listId });
  input.addEventListener('input', () => list.replaceChildren(...suggest(input.value, data).map((s) => h('option', { value: s }))));
  return h('form', { class: 'row', role: 'search', onSubmit: (e) => { e.preventDefault(); ctx.go(`#/search?q=${encodeURIComponent(input.value.trim())}`); } },
    h('label', { class: 'visually-hidden', for: id }, 'Search the archive'), input, list, button('Search', { type: 'submit', variant: 'primary', icon: 'search' }));
}

/**
 * @param {object} ctx
 * @returns {HTMLElement}
 */
export function render(ctx) {
  const { repo } = ctx;
  const data = { records: repo.listRecords(), relations: repo.listRelations(), mysteries: repo.listMysteries(), journal: repo.listJournal() };
  const stats = computeStats(data);
  const root = h('div', null, pageHead('Welcome back, Archivist', 'The archive remembers what you give it. Here is what stirs today.',
    [button('New record', { href: '#/records/new', variant: 'primary', icon: 'plus' })]));
  if (stats.isEmpty) {
    root.append(emptyState('The shelves are empty', 'Create your first record, or load clearly labeled sample records to explore the archive.', [
      button('Create a record', { href: '#/records/new', variant: 'primary', icon: 'plus' }),
      button('Load sample data', { icon: 'download', onClick: () => { if (attempt(() => repo.loadSampleData(), 'Sample data loaded. It is labeled and can be removed from the Vault.')) ctx.refreshRoute(); } }),
    ]));
    return root;
  }
  const restored = data.records.filter((r) => r.status === 'Restored').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const lost = data.records.filter((r) => r.status === 'Lost');
  const unexplored = data.mysteries.filter((m) => m.status === 'Unexplored');
  const featured = [...data.records].filter((r) => r.status === 'Discovered' || r.status === 'Restored')
    .sort((a, b) => (b.importance ?? 0) - (a.importance ?? 0) || a.title.localeCompare(b.title, 'en'))[0] ?? data.records[0];
  const recent = repo.getRecentlyViewed(4);

  root.append(
    searchBox(ctx, data),
    h('div', { class: 'grid grid-3 block' },
      h('div', { class: 'card stat' }, h('span', { class: 'num' }, String(stats.byStatus.Restored)), h('span', { class: 'label' }, 'Restored records')),
      h('div', { class: 'card stat' }, h('span', { class: 'num' }, String(stats.byStatus.Discovered)), h('span', { class: 'label' }, 'Discoveries')),
      h('div', { class: 'card stat' }, h('span', { class: 'num' }, String(stats.openMysteries.length)), h('span', { class: 'label' }, 'Open mysteries'))),
    section('Quick actions', h('div', { class: 'actions' },
      button('New record', { href: '#/records/new', icon: 'plus' }),
      button('Resurrection Chamber', { href: '#/chamber', icon: 'flame' }),
      button('New mystery', { href: '#/mysteries?new=1', icon: 'eye' }),
      button('Journal entry', { href: '#/journal', icon: 'quill' }),
      button('Resurrect something random', { icon: 'dice', onClick: () => {
        const pick = data.records[Math.floor(Math.random() * data.records.length)];
        ctx.go(`#/records/${encodeURIComponent(pick.id)}`);
      } }))),
    featured ? section('Featured discovery', h('ul', { class: 'card-list' }, recordCard(featured))) : null,
    section('Recently resurrected', recordList(restored.slice(0, 4), 'No restored records yet. Use the Resurrection Chamber to begin.')),
    section('Lost in the shadows', recordList(lost.slice(0, 4), 'No records are marked Lost.')),
    section('The unexplored', unexplored.length
      ? h('ul', { class: 'card-list is-grid' }, unexplored.slice(0, 4).map((m) => h('li', { class: 'card' }, h('h3', null, h('a', { href: `#/mysteries?open=${encodeURIComponent(m.id)}` }, m.title)), statusBadge(m.status), h('p', { class: 'muted small' }, m.question))))
      : h('p', { class: 'muted' }, 'No unexplored mysteries. All known mysteries have been started.')),
    section('Recently accessed', recordList(recent, 'Open a record and it will appear here.')),
    section('Archive statistics', h('div', { class: 'grid grid-2' },
      card(h('h3', null, 'Records by status'), barChart(Object.entries(stats.byStatus).map(([label, value]) => ({ label, value })), { label: 'Records by status' })),
      card(h('h3', null, 'Records by category'), barChart(Object.entries(stats.byCategory).map(([label, value]) => ({ label, value })), { label: 'Records by category', alt: true })),
      card(h('h3', null, 'Mysteries by status'), barChart(Object.entries(stats.mysteriesByStatus).map(([label, value]) => ({ label, value })), { label: 'Mysteries by status' })),
      card(h('h3', null, 'Archive at a glance'), h('dl', { class: 'meta' },
        h('dt', null, 'Records'), h('dd', null, String(stats.total)),
        h('dt', null, 'Connections'), h('dd', null, String(stats.relationCount)),
        h('dt', null, 'Journal entries'), h('dd', null, String(stats.journalCount)),
        h('dt', null, 'Without sources'), h('dd', null, String(stats.withoutSources)),
        h('dt', null, 'Sample records'), h('dd', null, String(stats.sampleCount)))))));
  return root;
}
