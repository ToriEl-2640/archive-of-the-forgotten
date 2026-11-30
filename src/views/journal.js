// Journal: dated research notes linked to records, shown as a chronological timeline.
import { h } from '../ui/h.js';
import { button, pageHead, field, textArea, textInput, emptyState, formatDate, sampleBadge, iconButton } from '../ui/components.js';
import { validateJournalInput } from '../core/validation.js';
import { tokenize } from '../core/search.js';
import { attempt, debounce, live } from './common.js';

function recordChecks(records, selected) {
  const boxes = records.map((r) => {
    const cb = h('input', { type: 'checkbox', value: r.id, checked: selected.includes(r.id) });
    return { cb, el: h('label', { class: 'check' }, cb, r.title) };
  });
  return { el: h('div', { class: 'checks', role: 'group', 'aria-label': 'Records this entry is about' }, boxes.map((b) => b.el)), value: () => boxes.filter((b) => b.cb.checked).map((b) => b.cb.value) };
}

/**
 * @param {object} ctx
 * @returns {HTMLElement}
 */
export function render(ctx) {
  const { repo } = ctx;
  const target = ctx.query.get('entry');
  const state = { q: ctx.query.get('q') ?? '', recordId: '' };
  const records = repo.listRecords();
  const byId = new Map(records.map((r) => [r.id, r]));

  function openForm(existing, presetRecord) {
    const body = textArea({ maxlength: '10000' }); body.value = existing?.body ?? '';
    const bodyField = field('Entry', body, { hint: 'What did you read, test, or decide? Mark guesses as guesses.' });
    const checks = recordChecks(records, existing?.recordIds ?? (presetRecord ? [presetRecord] : []));
    const form = h('form', { novalidate: true, onSubmit: (e) => { e.preventDefault(); save(); } }, bodyField,
      h('div', { class: 'field' }, h('span', { class: 'label' }, 'Link to records'), records.length ? checks.el : h('p', { class: 'muted small' }, 'No records to link yet.')));
    const dlg = ctx.openDialog({ title: existing ? 'Edit entry' : 'New journal entry', body: form, actions: [
      button('Cancel', { onClick: () => dlg.close() }), button('Save entry', { variant: 'primary', icon: 'check', onClick: () => save() })] });
    function save() {
      const data = { body: body.value, recordIds: checks.value() };
      const v = validateJournalInput(data);
      bodyField.setError(v.errors.body ?? '');
      if (!v.ok) { body.focus(); return; }
      if (attempt(() => (existing ? repo.updateEntry(existing.id, data) : repo.createEntry(data)), 'Entry saved.')) { dlg.close(); timeline.refresh(); }
    }
  }

  function entryItem(e) {
    const links = e.recordIds.length
      ? h('div', { class: 'chips' }, e.recordIds.map((id) => h('span', { class: 'row' },
        h('a', { class: 'tag', href: `#/records/${encodeURIComponent(id)}` }, byId.get(id)?.title ?? 'Unknown'),
        iconButton('close', `Detach ${byId.get(id)?.title ?? 'record'} from this entry`, () => { if (attempt(() => repo.detachEntry(e.id, id))) timeline.refresh(); }))))
      : h('p', { class: 'muted small' }, 'Not linked to any record.');
    const del = async () => {
      const ok = await ctx.confirm({ title: 'Delete this entry?', message: 'The entry is removed. Linked records stay.', confirmLabel: 'Delete entry' });
      if (ok && attempt(() => repo.deleteEntry(e.id), 'Entry deleted.')) timeline.refresh();
    };
    return h('li', { class: e.id === target ? 'is-target' : '', id: `entry-${e.id}` }, h('div', { class: 'card' },
      h('div', { class: 'card-head' }, h('h3', null, h('time', { datetime: e.createdAt }, formatDate(e.createdAt))), e.isSample ? sampleBadge() : null),
      h('p', { class: 'pre' }, e.body), links,
      h('div', { class: 'actions block' }, button('Edit', { small: true, icon: 'edit', onClick: () => openForm(e) }),
        button('Delete', { small: true, variant: 'danger', icon: 'trash', onClick: del }))));
  }

  const timeline = live(() => {
    const entries = repo.listJournal().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const tokens = tokenize(state.q);
    const shown = entries.filter((e) => (!state.recordId || e.recordIds.includes(state.recordId))
      && (!tokens.length || tokens.every((t) => tokenize(`${e.body} ${e.recordIds.map((id) => byId.get(id)?.title ?? '').join(' ')}`).some((w) => w.includes(t)))));
    if (!entries.length) return emptyState('The journal is blank', 'Write down what you are working on. Entries are dated automatically.', [button('Write the first entry', { variant: 'primary', icon: 'quill', onClick: () => openForm(null) })]);
    return [h('p', { class: 'muted', role: 'status' }, `${shown.length} of ${entries.length} entries shown, newest first.`),
      shown.length ? h('ol', { class: 'timeline' }, shown.map(entryItem)) : emptyState('No matching entries', 'Try different words.', [])];
  });

  const q = textInput({ type: 'search', value: state.q, maxlength: '200' });
  const refreshSoon = debounce(() => timeline.refresh());
  q.addEventListener('input', () => { state.q = q.value; refreshSoon(); });
  const rec = h('select', null, h('option', { value: '' }, 'All records'), ...[...records].sort((a, b) => a.title.localeCompare(b.title, 'en')).map((r) => h('option', { value: r.id }, r.title)));
  rec.addEventListener('change', () => { state.recordId = rec.value; timeline.refresh(); });

  const root = h('div', null, pageHead('Journal', 'Dated research notes, linked to the records they concern.', [button('New entry', { variant: 'primary', icon: 'plus', onClick: () => openForm(null) })]),
    h('div', { class: 'toolbar' }, field('Search entries', q), field('Show entries about', rec)), timeline.el);
  const preset = ctx.query.get('record');
  if (preset && byId.has(preset)) queueMicrotask(() => openForm(null, preset));
  if (target) queueMicrotask(() => document.getElementById(`entry-${target}`)?.scrollIntoView?.({ block: 'center' }));
  return root;
}
