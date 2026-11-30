// Vault: favorites, important records, recents, collections, export and import, sample data.
import { h } from '../ui/h.js';
import { describeSampleRemoval } from '../core/sample-impact.js';
import { button, pageHead, field, textInput, select, recordCard, statusBadge, sampleBadge, emptyState, iconButton } from '../ui/components.js';
import { attempt, live, recordOptions } from './common.js';

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = h('a', { download: name });
  a.href = url;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * @param {object} ctx
 * @returns {HTMLElement}
 */
export function render(ctx) {
  const { repo } = ctx;
  const sec = (title, ...kids) => h('section', { class: 'block' }, h('h2', null, title), ...kids);
  const recList = (rs, empty) => (rs.length ? h('ul', { class: 'card-list is-grid' }, rs.map((r) => recordCard(r, { compact: true }))) : h('p', { class: 'muted' }, empty));

  const collections = live(() => {
    const cols = repo.listCollections();
    const records = repo.listRecords();
    const byId = new Map(records.map((r) => [r.id, r]));
    const name = textInput({ maxlength: '120', placeholder: 'Collection name' });
    const nameField = field('New collection', name);
    return [
      h('form', { class: 'row', onSubmit: (e) => { e.preventDefault(); if (attempt(() => repo.createCollection({ name: name.value }), 'Collection created.')) collections.refresh(); else name.focus(); } },
        nameField, button('Create collection', { type: 'submit', icon: 'plus' })),
      cols.length ? h('div', { class: 'grid grid-2' }, cols.map((c) => {
        const pick = select(recordOptions(records.filter((r) => !c.recordIds.includes(r.id)), 'Add a record'), '', { 'aria-label': `Add a record to ${c.name}` });
        return h('div', { class: 'card' },
          h('div', { class: 'card-head' }, h('h3', null, c.name), c.isSample ? sampleBadge() : null),
          c.recordIds.length ? h('ul', { class: 'conn-list' }, c.recordIds.map((id) => h('li', { class: 'row' },
            h('a', { href: `#/records/${encodeURIComponent(id)}` }, byId.get(id)?.title ?? 'Unknown'),
            iconButton('close', `Remove ${byId.get(id)?.title ?? 'record'} from ${c.name}`, () => { if (attempt(() => repo.removeFromCollection(c.id, id))) collections.refresh(); })))) : h('p', { class: 'muted' }, 'This collection is empty.'),
          h('div', { class: 'row block' }, pick, button('Add', { small: true, onClick: () => { if (pick.value && attempt(() => repo.addToCollection(c.id, pick.value), 'Added to collection.')) collections.refresh(); } })),
          h('div', { class: 'actions block' },
            button('Rename', { small: true, icon: 'edit', onClick: () => rename(c) }),
            button('Delete collection', { small: true, variant: 'danger', icon: 'trash', onClick: async () => {
              const ok = await ctx.confirm({ title: 'Delete collection?', message: `"${c.name}" is removed. The records inside stay in the archive.`, confirmLabel: 'Delete collection' });
              if (ok && attempt(() => repo.deleteCollection(c.id), 'Collection deleted.')) collections.refresh();
            } })));
      })) : h('p', { class: 'muted' }, 'No collections yet.'),
    ];
  });

  function rename(c) {
    const input = textInput({ value: c.name, maxlength: '120' });
    const f = field('Name', input);
    const dlg = ctx.openDialog({ title: 'Rename collection', body: h('form', { onSubmit: (e) => { e.preventDefault(); go(); } }, f), actions: [
      button('Cancel', { onClick: () => dlg.close() }), button('Save', { variant: 'primary', onClick: () => go() })] });
    function go() {
      if (!input.value.trim()) { f.setError('Name is required.'); input.focus(); return; }
      if (attempt(() => repo.updateCollection(c.id, { name: input.value }), 'Collection renamed.')) { dlg.close(); collections.refresh(); }
    }
  }

  const importMsg = h('p', { role: 'status', class: 'muted small' });
  const mode = select([{ value: 'merge', label: 'Merge with current archive' }, { value: 'replace', label: 'Replace current archive' }], 'merge');
  const file = h('input', { type: 'file', accept: '.json,application/json' });
  async function doImport() {
    const f = file.files?.[0];
    if (!f) { importMsg.textContent = 'Choose a JSON file first.'; file.focus(); return; }
    if (f.size > 5_000_000) { importMsg.textContent = 'That file is larger than 5 MB.'; return; }
    let data;
    try { data = JSON.parse(await f.text()); } catch { importMsg.textContent = 'Import rejected: the file is not valid JSON.'; return; }
    if (mode.value === 'replace') {
      const ok = await ctx.confirm({ title: 'Replace the whole archive?', message: 'Everything currently in the archive will be deleted and replaced by the file. Export first if you are unsure.', confirmLabel: 'Replace archive' });
      if (!ok) return;
    }
    const out = attempt(() => repo.importDocument(data, mode.value));
    if (out) { importMsg.textContent = `Import complete. The archive now holds ${out.records} records.`; ctx.toast('Import complete.'); ctx.refreshRoute(); } else importMsg.textContent = 'Import failed. Nothing was changed.';
  }

  const recents = repo.getRecentlyViewed(8);
  const all = repo.listRecords();
  const sampleCount = repo.sampleCount();
  const mysteries = repo.listMysteries();
  return h('div', null, pageHead('The Vault', 'Favorites, collections, backups, and housekeeping.'),
    sec('Favorites', recList(all.filter((r) => r.favorite), 'Star a record to keep it here.')),
    sec('Important records', recList(all.filter((r) => (r.importance ?? 0) >= 4).sort((a, b) => b.importance - a.importance), 'No records have importance 4 or 5.')),
    sec('Mysteries on the board', mysteries.length ? h('ul', { class: 'conn-list' }, mysteries.map((m) => h('li', { class: 'row' }, h('a', { href: `#/mysteries?open=${encodeURIComponent(m.id)}` }, m.title), statusBadge(m.status)))) : h('p', { class: 'muted' }, 'No mysteries yet.')),
    sec('Recently viewed', recList(recents, 'Records you open will appear here.')),
    sec('Collections', collections.el),
    sec('Backup and restore',
      h('div', { class: 'grid grid-2' },
        h('div', { class: 'card' }, h('h3', null, 'Export'), h('p', { class: 'muted' }, 'Download the whole archive as a JSON file.'),
          button('Export archive', { icon: 'download', variant: 'primary', onClick: () => { download(`archive-of-the-forgotten-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(repo.exportDocument(), null, 2)); ctx.toast('Export downloaded.'); } })),
        h('div', { class: 'card' }, h('h3', null, 'Import'), field('Archive file', file), field('Mode', mode), button('Import', { icon: 'upload', onClick: doImport }), importMsg))),
    sec('Sample data',
      h('div', { class: 'card' },
        h('p', null, sampleCount ? `${sampleCount} labeled sample records are in the archive, with their connections, mysteries, journal entries, and collections.` : 'No sample data is loaded.'),
        h('div', { class: 'actions' },
          sampleCount ? button('Remove sample data', { variant: 'danger', icon: 'trash', onClick: async () => {
            const ok = await ctx.confirm({ title: 'Remove sample data?', message: describeSampleRemoval(repo.sampleRemovalImpact()), confirmLabel: 'Remove sample data' });
            if (ok && attempt(() => repo.removeSampleData(), 'Sample data removed.')) ctx.refreshRoute();
          } }) : button('Load sample data', { icon: 'download', onClick: () => { if (attempt(() => repo.loadSampleData(), 'Sample data loaded.')) ctx.refreshRoute(); } })))),
    sec('Erase everything',
      h('div', { class: 'card' }, h('p', null, 'Deletes all records, mysteries, journal entries, and collections from this browser. Export first if you want a copy.'),
        button('Erase the archive', { variant: 'danger', icon: 'trash', onClick: async () => {
          const ok = await ctx.confirm({ title: 'Erase the whole archive?', message: 'This deletes everything stored in this browser and cannot be undone.', confirmLabel: 'Erase everything' });
          if (ok && attempt(() => repo.reset(), 'The archive was erased.')) ctx.refreshRoute();
        } }))),
    all.length || mysteries.length ? null : emptyState('Nothing stored yet', 'Records you create will be summarized here.', []));
}
