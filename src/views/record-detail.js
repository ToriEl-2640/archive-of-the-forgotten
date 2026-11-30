// Record detail: facts, sources, annotations, status, connections, collections, and delete.
import { h } from '../ui/h.js';
import { button, pageHead, field, select, textArea, textInput, statusBadge, badge, sampleBadge, tagList, formatDate, iconButton, emptyState } from '../ui/components.js';
import { RECORD_STATUSES, RELATION_TYPES } from '../core/constants.js';
import { attempt, live, recordOptions } from './common.js';

/**
 * @param {object} ctx
 * @returns {HTMLElement}
 */
export function render(ctx) {
  const { repo } = ctx;
  const id = ctx.params.id;
  if (!repo.getRecord(id)) {
    return h('div', null, pageHead('Record not found', 'It may have been deleted or never existed.', [button('Back to records', { href: '#/records', variant: 'primary' })]));
  }
  attempt(() => repo.markViewed(id));

  const view = live(() => {
    const rec = repo.getRecord(id);
    const all = repo.listRecords();
    const byId = new Map(all.map((r) => [r.id, r]));
    const rels = repo.relationsFor(id);
    const mysteries = repo.listMysteries().filter((m) => m.linkedRecordIds.includes(id));
    const entries = repo.listJournal().filter((j) => j.recordIds.includes(id));
    const collections = repo.listCollections();

    const statusSel = select(RECORD_STATUSES, rec.status, { id: 'status-sel', 'data-keep': 'status' });
    statusSel.addEventListener('change', () => { if (attempt(() => repo.setStatus(id, statusSel.value), `Status set to ${statusSel.value}.`)) view.refresh(); });

    const notes = textArea({ maxlength: '10000', 'aria-label': 'Annotations' }); notes.value = rec.notes ?? '';
    const saveNotes = button('Save annotations', { small: true, icon: 'check', onClick: () => { if (attempt(() => repo.setNotes(id, notes.value), 'Annotations saved.')) view.refresh(); } });

    const target = select(recordOptions(all.filter((r) => r.id !== id), 'Choose a record'), '', { 'aria-label': 'Connect to record' });
    const type = select(RELATION_TYPES, 'Related to', { 'aria-label': 'Relation type' });
    const note = textInput({ maxlength: '500', placeholder: 'Optional note', 'aria-label': 'Relation note' });
    const connect = h('form', { class: 'toolbar', onSubmit: (e) => {
      e.preventDefault();
      if (!target.value) { ctx.toast('Choose a record to connect to.', { type: 'error' }); target.focus(); return; }
      if (attempt(() => repo.addRelation({ fromId: id, toId: target.value, type: type.value, note: note.value }), 'Connection added.')) view.refresh();
    } }, field('This record', target, { hint: 'is connected to' }), field('Relation', type), field('Note', note), button('Connect', { type: 'submit', icon: 'link' }));

    const addCol = collections.length ? h('div', { class: 'row' }, ...collections.map((c) => {
      const inIt = c.recordIds.includes(id);
      return button(`${inIt ? 'In' : 'Add to'} ${c.name}`, { small: true, pressed: inIt, onClick: () => {
        if (attempt(() => (inIt ? repo.removeFromCollection(c.id, id) : repo.addToCollection(c.id, id)), inIt ? 'Removed from collection.' : 'Added to collection.')) view.refresh();
      } });
    })) : h('p', { class: 'muted small' }, 'No collections yet. Create one in the Vault.');

    return [
      pageHead(rec.title, null, [
        iconButton(rec.favorite ? 'star-fill' : 'star', rec.favorite ? 'Remove from favorites' : 'Add to favorites', () => { if (attempt(() => repo.setFavorite(id, !rec.favorite))) view.refresh(); }, Boolean(rec.favorite)),
        button('Resurrect', { href: `#/chamber?record=${encodeURIComponent(id)}`, icon: 'flame' }),
        button('Edit', { href: `#/records/${encodeURIComponent(id)}/edit`, icon: 'edit' }),
        button('Delete', { variant: 'danger', icon: 'trash', onClick: async () => {
          const ok = await ctx.confirm({ title: 'Delete this record?', message: `"${rec.title}" and its connections, mystery links, and journal links will be removed. This cannot be undone.`, confirmLabel: 'Delete record' });
          if (ok && attempt(() => repo.deleteRecord(id), 'Record deleted.')) ctx.go('#/records');
        } }),
      ]),
      h('div', { class: 'row' }, statusBadge(rec.status), badge(rec.category), badge(`Confidence: ${rec.confidence}`), badge(`Importance: ${rec.importance}/5`), rec.isSample ? sampleBadge() : null),
      h('div', { class: 'grid grid-2 block' },
        h('div', { class: 'card' }, h('h2', null, 'Summary'), rec.summary ? h('p', { class: 'pre' }, rec.summary) : h('p', { class: 'muted' }, 'No summary yet.'),
          h('h3', null, 'Tags'), rec.tags.length ? tagList(rec.tags) : h('p', { class: 'muted' }, 'No tags.'),
          h('dl', { class: 'meta block' }, h('dt', null, 'Created'), h('dd', null, formatDate(rec.createdAt)), h('dt', null, 'Updated'), h('dd', null, formatDate(rec.updatedAt)))),
        h('div', { class: 'card' }, h('h2', null, 'Sources'),
          rec.sources.length
            ? h('ul', null, rec.sources.map((s) => h('li', null, s.url ? h('a', { href: s.url, rel: 'noopener noreferrer', target: '_blank' }, s.title) : s.title, s.note ? ` (${s.note})` : '')))
            : h('p', { class: 'muted' }, 'No sources listed. Add a real source when you find one.'),
          h('div', { class: 'field block' }, h('label', { for: 'status-sel' }, 'Status'), statusSel))),
      h('section', { class: 'block' }, h('h2', null, 'Annotations'), h('div', { class: 'card' }, notes, h('div', { class: 'actions block' }, saveNotes))),
      h('section', { class: 'block' }, h('h2', null, 'Connections'),
        rels.length ? h('ul', { class: 'conn-list' }, rels.map((r) => {
          const otherId = r.fromId === id ? r.toId : r.fromId;
          const other = byId.get(otherId);
          return h('li', { class: 'row' },
            h('span', null, r.fromId === id ? 'This record ' : '', h('strong', null, r.type.toLowerCase()), r.fromId === id ? ' ' : ' this record: ', other ? h('a', { href: `#/records/${encodeURIComponent(otherId)}` }, other.title) : 'unknown record', r.note ? ` (${r.note})` : ''),
            iconButton('trash', `Remove connection to ${other?.title ?? 'record'}`, async () => {
              const ok = await ctx.confirm({ title: 'Remove connection?', message: 'The two records stay. Only the connection is removed.', confirmLabel: 'Remove connection' });
              if (ok && attempt(() => repo.removeRelation(r.id), 'Connection removed.')) view.refresh();
            }));
        })) : h('p', { class: 'muted' }, 'No connections yet.'),
        all.length > 1 ? h('div', { class: 'card block' }, h('h3', null, 'Connect to another record'), connect) : emptyState('Only one record', 'Create another record to connect them.')),
      h('section', { class: 'block' }, h('h2', null, 'Mysteries using this record as evidence'),
        mysteries.length ? h('ul', null, mysteries.map((m) => h('li', null, h('a', { href: `#/mysteries?open=${encodeURIComponent(m.id)}` }, m.title), ' ', statusBadge(m.status)))) : h('p', { class: 'muted' }, 'None yet. Link this record as evidence from the Mystery Board.')),
      h('section', { class: 'block' }, h('h2', null, 'Journal entries'),
        entries.length ? h('ul', null, entries.map((j) => h('li', null, h('a', { href: `#/journal?entry=${encodeURIComponent(j.id)}` }, `${formatDate(j.createdAt)}: ${j.body.slice(0, 80)}`)))) : h('p', { class: 'muted' }, 'No entries mention this record.'),
        button('Write an entry about this record', { href: `#/journal?record=${encodeURIComponent(id)}`, icon: 'quill', small: true })),
      h('section', { class: 'block' }, h('h2', null, 'Collections'), addCol),
    ];
  });
  return view.el;
}
