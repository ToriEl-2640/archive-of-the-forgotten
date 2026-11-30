// Create or edit a record with inline validation.
import { h, icon } from '../ui/h.js';
import { button, pageHead, field, textInput, textArea, select, tagInput } from '../ui/components.js';
import { CATEGORIES, RECORD_STATUSES, CONFIDENCE_LEVELS } from '../core/constants.js';
import { validateRecordInput } from '../core/validation.js';
import { attempt, showErrors } from './common.js';

function sourceRow(src, onRemove) {
  const title = textInput({ value: src.title ?? '', maxlength: '300', 'aria-label': 'Source title' });
  const url = textInput({ value: src.url ?? '', maxlength: '500', 'aria-label': 'Source link', placeholder: 'https://...' });
  const note = textInput({ value: src.note ?? '', maxlength: '300', 'aria-label': 'Source note' });
  const el = h('div', { class: 'source-row', role: 'group', 'aria-label': 'Source' },
    h('div', { class: 'field' }, h('span', { class: 'hint' }, 'Title'), title),
    h('div', { class: 'field' }, h('span', { class: 'hint' }, 'Link (optional)'), url),
    h('div', { class: 'field' }, h('span', { class: 'hint' }, 'Note (optional)'), note),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Remove this source', onClick: () => { el.remove(); onRemove(); } }, icon('trash')));
  el.read = () => ({ title: title.value, url: url.value, note: note.value });
  return el;
}

/**
 * @param {object} ctx
 * @returns {HTMLElement}
 */
export function render(ctx) {
  const { repo } = ctx;
  const editing = ctx.params.id ? repo.getRecord(ctx.params.id) : null;
  if (ctx.params.id && !editing) {
    return h('div', null, pageHead('Record not found', 'It may have been deleted.', [button('Back to records', { href: '#/records' })]));
  }
  const r = editing ?? { title: '', summary: '', category: 'Other', status: 'Discovered', confidence: 'Low', importance: 3, tags: [], sources: [], notes: '' };

  const title = textInput({ value: r.title, maxlength: '200', required: true });
  const summary = textArea({ maxlength: '5000' }); summary.value = r.summary;
  const category = select(CATEGORIES, r.category);
  const status = select(RECORD_STATUSES, r.status);
  const confidence = select(CONFIDENCE_LEVELS, r.confidence);
  const importance = select(['1', '2', '3', '4', '5'], String(r.importance ?? 3));
  const notes = textArea({ maxlength: '10000' }); notes.value = r.notes ?? '';
  const tags = tagInput(r.tags);
  const sourcesBox = h('div');
  r.sources.forEach((s) => sourcesBox.append(sourceRow(s, () => {})));

  const fields = {
    title: field('Title', title, { hint: 'Required.' }),
    summary: field('Summary', summary, { hint: 'What is this, and what is known? Only claim what you can source.' }),
    category: field('Category', category), status: field('Status', status),
    confidence: field('Confidence', confidence, { hint: 'How well supported is this record?' }),
    importance: field('Importance (1 low to 5 high)', importance),
    notes: field('Annotations', notes),
  };
  const tagField = h('div', { class: 'field' }, h('span', { class: 'label' }, 'Tags'), tags.el, h('div', { class: 'field-error', id: 'tags-err', hidden: true }));
  const sourcesField = h('fieldset', null, h('legend', null, 'Sources'),
    h('p', { class: 'hint muted small' }, 'Add real sources only. A missing source is better than an invented one.'),
    sourcesBox, h('div', { class: 'field-error', id: 'sources-err', hidden: true }),
    button('Add source', { small: true, icon: 'plus', onClick: () => { const row = sourceRow({}, () => {}); sourcesBox.append(row); row.querySelector('input').focus(); } }));

  function collect() {
    const sources = [...sourcesBox.children].map((row) => row.read()).filter((s) => s.title.trim() || s.url.trim() || s.note.trim());
    return {
      title: title.value, summary: summary.value, category: category.value, status: status.value, confidence: confidence.value,
      importance: Number(importance.value), notes: notes.value, tags: tags.getValue(), sources,
    };
  }
  function paint(errors) {
    showErrors(errors, fields);
    for (const [key, id] of [['tags', 'tags-err'], ['sources', 'sources-err']]) {
      const el = document.getElementById(id) ?? (key === 'tags' ? tagField : sourcesField).querySelector(`#${id}`);
      if (el) { el.hidden = !errors[key]; el.textContent = errors[key] ?? ''; }
    }
  }
  title.addEventListener('blur', () => paint(validateRecordInput(collect()).errors));

  const form = h('form', { novalidate: true, onSubmit: (e) => {
    e.preventDefault();
    const v = validateRecordInput(collect());
    paint(v.errors);
    if (!v.ok) { (form.querySelector('[aria-invalid="true"]') ?? form.querySelector('.field-error:not([hidden])'))?.focus?.(); return; }
    const saved = attempt(() => (editing ? repo.updateRecord(editing.id, v.value) : repo.createRecord(v.value)), editing ? 'Record updated.' : 'Record created.');
    if (saved && saved.id) ctx.go(`#/records/${encodeURIComponent(saved.id)}`);
  } },
  fields.title, fields.summary,
  h('div', { class: 'grid grid-3' }, fields.category, fields.status, fields.confidence),
  fields.importance, tagField, sourcesField, fields.notes,
  h('div', { class: 'actions' }, button(editing ? 'Save changes' : 'Create record', { type: 'submit', variant: 'primary', icon: 'check' }),
    button('Cancel', { href: editing ? `#/records/${encodeURIComponent(editing.id)}` : '#/records' })));
  return h('div', null, pageHead(editing ? `Edit: ${editing.title}` : 'New record', 'Fields marked required must be filled in.'), h('div', { class: 'card' }, form));
}
