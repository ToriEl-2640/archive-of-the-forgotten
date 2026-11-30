// Resurrection Chamber: three step wizard around local deterministic restoration analysis.
import { h } from '../ui/h.js';
import { button, pageHead, field, textInput, textArea, select, tagInput, card, badge } from '../ui/components.js';
import { restore, ENGINE_LABEL, DISCLAIMER } from '../core/restoration.js';
import { CATEGORIES, RECORD_STATUSES } from '../core/constants.js';
import { attempt, live, recordOptions } from './common.js';

const STEPS = ['Offer a fragment', 'Analysis', 'Review and save'];
const MAX_FILE = 200000;

function stepper(n) {
  return h('ol', { class: 'steps', 'aria-label': 'Progress' }, STEPS.map((s, i) => h('li', { 'aria-current': i === n ? 'step' : undefined, class: i < n ? 'is-done' : '' }, `${i + 1}. ${s}`)));
}

/**
 * @param {object} ctx
 * @returns {HTMLElement}
 */
export function render(ctx) {
  const { repo } = ctx;
  const records = repo.listRecords();
  const st = { step: 0, recordId: ctx.query.get('record') ?? '', title: '', text: '', result: null, progress: 0, phase: '' };
  if (st.recordId && !repo.getRecord(st.recordId)) st.recordId = '';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const timers = [];
  ctx.onCleanup(() => timers.forEach(clearTimeout));

  const label = h('div', { class: 'honest', role: 'note' }, h('strong', null, `${ENGINE_LABEL}. `), 'This is a fixed set of local rules, not an AI service. It reorganizes text already in the record and never recovers lost facts. Nothing is sent anywhere.');

  const wizard = live(() => {
    if (st.step === 0) return stepOne();
    if (st.step === 1) return stepTwo();
    return stepThree();
  });

  function stepOne() {
    const sel = select(recordOptions(records, 'A new fragment (not yet a record)'), st.recordId, { 'data-keep': 'rec' });
    const title = textInput({ value: st.title, maxlength: '200' });
    const text = textArea({ maxlength: '5000' }); text.value = st.text;
    const file = h('input', { type: 'file', accept: '.txt,.md,text/plain,text/markdown' });
    const fileMsg = h('p', { class: 'muted small', role: 'status' });
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      if (!f) return;
      if (!/\.(txt|md)$/i.test(f.name)) { fileMsg.textContent = 'Only .txt and .md files are accepted.'; return; }
      if (f.size > MAX_FILE) { fileMsg.textContent = 'That file is larger than 200 KB.'; return; }
      try { const body = await f.text(); text.value = body.slice(0, 5000); if (!title.value) title.value = f.name.replace(/\.(txt|md)$/i, ''); fileMsg.textContent = `Read ${f.name} in your browser. It was not uploaded anywhere.${body.length > 5000 ? ' Only the first 5000 characters were kept.' : ''}`; } catch { fileMsg.textContent = 'The file could not be read.'; }
    });
    const tField = field('Title of the fragment', title); const xField = field('Fragment text', text, { hint: 'Paste a damaged note, a half-remembered account, or a passage.' });
    const sync = () => { const existing = Boolean(sel.value); tField.hidden = existing; xField.hidden = existing; fileField.hidden = existing; };
    const fileField = field('Or read a .txt or .md file', file, { hint: 'Read in this browser only.' });
    sel.addEventListener('change', sync);
    const f = h('form', { onSubmit: (e) => {
      e.preventDefault();
      if (sel.value) { st.recordId = sel.value; st.title = ''; st.text = ''; } else {
        st.recordId = ''; st.title = title.value.trim(); st.text = text.value.trim();
        if (!st.title) { tField.setError('Give the fragment a title.'); title.focus(); return; }
        if (!st.text) { xField.setError('Add some text to analyze.'); text.focus(); return; }
      }
      st.step = 1; wizard.refresh(); runAnalysis();
    } }, field('Start from', sel), tField, xField, fileField, fileMsg, button('Begin analysis', { type: 'submit', variant: 'primary', icon: 'flame' }));
    sync();
    return [stepper(0), label, card(f)];
  }

  function source() {
    if (st.recordId) return repo.getRecord(st.recordId);
    return { id: null, title: st.title, summary: st.text, notes: '', category: 'Other', status: 'Under Investigation', confidence: 'Low', importance: 3, tags: [], sources: [] };
  }

  function runAnalysis() {
    const phases = ['Reading the fragment', 'Counting words and gaps', 'Matching keywords across the archive'];
    st.progress = 0; st.phase = phases[0];
    const finish = () => { st.result = restore(source(), repo.listRecords()); st.step = 2; wizard.refresh(); };
    if (reduce) { st.progress = 100; finish(); return; }
    phases.forEach((p, i) => timers.push(setTimeout(() => {
      st.progress = Math.round(((i + 1) / phases.length) * 100); st.phase = p;
      const bar = document.getElementById('chamber-bar'); const msg = document.getElementById('chamber-msg');
      if (bar) { bar.style.width = `${st.progress}%`; document.getElementById('chamber-track')?.setAttribute('aria-valuenow', String(st.progress)); }
      if (msg) msg.textContent = p;
    }, 300 + i * 600)));
    timers.push(setTimeout(finish, 300 + phases.length * 600));
  }

  function stepTwo() {
    const fill = h('div', { class: 'progress-bar-fill', id: 'chamber-bar' });
    fill.style.width = '0%';
    return [stepper(1), label, card(h('h2', null, 'Analyzing'), h('p', { id: 'chamber-msg', role: 'status' }, st.phase),
      h('div', { class: 'progress-track', id: 'chamber-track', role: 'progressbar', 'aria-label': 'Analysis progress', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' }, fill),
      h('div', { class: 'actions block' }, button('Cancel', { onClick: () => { timers.forEach(clearTimeout); st.step = 0; wizard.refresh(); } })))];
  }

  function stepThree() {
    const r = st.result;
    const src = source();
    const title = textInput({ value: r.cleanTitle || src.title, maxlength: '200' });
    const summary = textArea({ maxlength: '5000' }); summary.value = src.summary || r.summary;
    const category = select(CATEGORIES, r.suggestedCategory && !st.recordId ? r.suggestedCategory.category : src.category);
    const status = select(RECORD_STATUSES, st.recordId ? src.status : 'Under Investigation');
    const tags = tagInput(src.tags);
    const tField = field('Title', title);
    const addTag = (t) => { tags.setValue([...new Set([...tags.getValue(), t])]); };
    const list = (items, empty) => (items.length ? h('ul', null, items.map((x) => h('li', null, x))) : h('p', { class: 'muted' }, empty));

    const accept = () => {
      if (!title.value.trim()) { tField.setError('Title is required.'); title.focus(); return; }
      const patch = { title: title.value, summary: summary.value, category: category.value, status: status.value, tags: tags.getValue() };
      const saved = attempt(() => (st.recordId ? repo.updateRecord(st.recordId, patch) : repo.createRecord({ ...patch, confidence: 'Low', importance: 3, notes: 'Created from a fragment in the Resurrection Chamber. Sources still needed.' })),
        'Saved to the archive.');
      if (saved?.id) ctx.go(`#/records/${encodeURIComponent(saved.id)}`);
    };
    return [stepper(2), label,
      h('p', { class: 'muted small' }, DISCLAIMER),
      h('div', { class: 'grid grid-2' },
        card(h('h2', null, 'Editable result'), tField, field('Summary', summary, { hint: 'Suggested from the sentences you provided. Edit freely.' }),
          h('div', { class: 'grid grid-2' }, field('Category', category, { hint: r.suggestedCategory ? `Suggested by keywords: ${r.suggestedCategory.matched.join(', ')}` : 'No keyword match, so none suggested.' }), field('Status', status)),
          h('div', { class: 'field' }, h('span', { class: 'label' }, 'Tags'), tags.el,
            r.suggestedTags.length ? h('div', { class: 'row' }, h('span', { class: 'hint' }, 'Suggested:'), ...r.suggestedTags.map((t) => button(`+ ${t}`, { small: true, onClick: () => addTag(t) }))) : null)),
        card(h('h2', null, 'What the analysis found'),
          h('h3', null, 'Gaps'), list(r.gaps, 'No gaps detected by the fixed rules.'),
          h('h3', null, 'Keywords'), r.keywords.length ? h('div', { class: 'chips' }, r.keywords.map((k) => badge(k))) : h('p', { class: 'muted' }, 'No keywords found.'),
          h('h3', null, 'Key facts already in the text'), list(r.keyFacts, 'No sentences with numbers or dates.'),
          h('h3', null, 'Suggested leads'), list(r.leads, 'No leads.'),
          h('h3', null, 'Questions to ask'), list(r.questions, 'No questions.'),
          h('h3', null, 'Possibly related records'), r.connections.length ? h('ul', null, r.connections.map((c) => h('li', null, h('a', { href: `#/records/${encodeURIComponent(c.id)}` }, c.title), ` (shared: ${[...c.sharedTags, ...c.sharedKeywords].join(', ')})`))) : h('p', { class: 'muted' }, 'No related records found.'))),
      h('div', { class: 'actions block' }, button('Accept and save', { variant: 'primary', icon: 'check', onClick: accept }), button('Start over', { onClick: () => { st.step = 0; st.result = null; wizard.refresh(); } }))];
  }

  return h('div', null, pageHead('Resurrection Chamber', 'Offer a fragment or an existing record. The chamber lists gaps, keywords, and leads. It does not claim to recover what was lost.'), wizard.el);
}
