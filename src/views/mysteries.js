// Mystery Board: columns by status, CRUD, evidence linking, and clearly labeled speculation.
import { h } from '../ui/h.js';
import { button, pageHead, emptyState, field, select, textInput, textArea, statusBadge, sampleBadge, iconButton } from '../ui/components.js';
import { MYSTERY_STATUSES } from '../core/constants.js';
import { validateMysteryInput } from '../core/validation.js';
import { attempt, live, recordOptions, showErrors } from './common.js';

/**
 * @param {object} ctx
 * @returns {HTMLElement}
 */
export function render(ctx) {
  const { repo } = ctx;

  function openForm(existing) {
    const title = textInput({ value: existing?.title ?? '', maxlength: '200' });
    const question = textArea({ maxlength: '1000' }); question.value = existing?.question ?? '';
    const status = select(MYSTERY_STATUSES, existing?.status ?? 'Unexplored');
    const f = { title: field('Title', title), question: field('The open question', question), status: field('Status', status, { hint: 'Solved is never set automatically. Only choose it if you have settled the question yourself.' }) };
    const body = h('form', { id: 'mystery-form', novalidate: true, onSubmit: (e) => { e.preventDefault(); save(); } }, f.title, f.question, f.status);
    const dlg = ctx.openDialog({ title: existing ? 'Edit mystery' : 'New mystery', body, actions: [
      button('Cancel', { onClick: () => dlg.close() }),
      button('Save mystery', { variant: 'primary', icon: 'check', type: 'submit', onClick: () => save() })] });
    function save() {
      const data = { title: title.value, question: question.value, status: status.value };
      const v = validateMysteryInput({ ...existing, ...data });
      showErrors(v.errors, f);
      if (!v.ok) { body.querySelector('[aria-invalid="true"]')?.focus(); return; }
      const saved = attempt(() => (existing ? repo.updateMystery(existing.id, data) : repo.createMystery(data)), 'Mystery saved.');
      if (saved) { dlg.close(); board.refresh(); }
    }
  }

  function openDetail(id) {
    const body = live(() => {
      const m = repo.getMystery(id);
      if (!m) return h('p', null, 'This mystery no longer exists.');
      const all = repo.listRecords();
      const byId = new Map(all.map((r) => [r.id, r]));
      const pick = select(recordOptions(all.filter((r) => !m.linkedRecordIds.includes(r.id)), 'Choose a record'), '', { 'aria-label': 'Record to link as evidence' });
      const stat = select(MYSTERY_STATUSES, m.status, { 'aria-label': 'Mystery status' });
      stat.addEventListener('change', () => { if (attempt(() => repo.setMysteryStatus(id, stat.value), `Status set to ${stat.value}.`)) { body.refresh(); board.refresh(); } });
      const exp = textInput({ maxlength: '500', 'aria-label': 'Possible explanation', placeholder: 'A possible explanation, stated as a guess' });
      return h('div', { class: 'stack' },
        h('div', { class: 'row' }, statusBadge(m.status), m.isSample ? sampleBadge() : null),
        h('p', null, m.question),
        h('div', { class: 'field' }, h('label', { for: 'mys-status' }, 'Status'), (stat.id = 'mys-status', stat)),
        h('section', null, h('h3', null, 'Evidence'),
          m.linkedRecordIds.length ? h('ul', { class: 'conn-list' }, m.linkedRecordIds.map((rid) => h('li', { class: 'row' },
            h('a', { href: `#/records/${encodeURIComponent(rid)}`, onClick: () => dlgRef.close() }, byId.get(rid)?.title ?? 'Unknown record'),
            iconButton('trash', `Unlink ${byId.get(rid)?.title ?? 'record'} from this mystery`, () => { if (attempt(() => repo.unlinkEvidence(id, rid), 'Evidence unlinked.')) { body.refresh(); board.refresh(); } }))))
            : h('p', { class: 'muted' }, 'No evidence linked yet.'),
          h('div', { class: 'row' }, pick, button('Link evidence', { small: true, icon: 'link', onClick: () => {
            if (!pick.value) { ctx.toast('Choose a record to link.', { type: 'error' }); pick.focus(); return; }
            if (attempt(() => repo.linkEvidence(id, pick.value), 'Evidence linked.')) { body.refresh(); board.refresh(); }
          } }))),
        h('section', { class: 'speculation' }, h('h3', null, 'Possible explanations (speculation)'),
          h('p', { class: 'muted small' }, 'These are your guesses, not findings. Nothing here is verified.'),
          m.explanations?.length ? h('ul', null, m.explanations.map((x, i) => h('li', { class: 'row' }, h('span', null, `Speculation: ${x}`),
            iconButton('trash', `Remove explanation ${i + 1}`, () => { if (attempt(() => repo.updateMystery(id, { explanations: m.explanations.filter((_, j) => j !== i) }), 'Explanation removed.')) body.refresh(); })))) : h('p', { class: 'muted small' }, 'None recorded.'),
          h('form', { class: 'row', onSubmit: (e) => { e.preventDefault(); if (!exp.value.trim()) { exp.focus(); return; } if (attempt(() => repo.updateMystery(id, { explanations: [...(m.explanations ?? []), exp.value] }), 'Speculation added.')) body.refresh(); } },
            exp, button('Add speculation', { small: true, type: 'submit', icon: 'plus' }))));
    });
    const dlgRef = ctx.openDialog({ title: 'Mystery details', body: body.el, actions: [
      button('Edit', { icon: 'edit', onClick: () => { dlgRef.close(); openForm(repo.getMystery(id)); } }),
      button('Delete', { variant: 'danger', icon: 'trash', onClick: async () => {
        const ok = await ctx.confirm({ title: 'Delete this mystery?', message: 'The mystery is removed. Linked records stay in the archive.', confirmLabel: 'Delete mystery' });
        if (ok && attempt(() => repo.deleteMystery(id), 'Mystery deleted.')) { dlgRef.close(); board.refresh(); }
      } }),
      button('Close', { variant: 'primary', onClick: () => dlgRef.close() })] });
  }

  const board = live(() => {
    const ms = repo.listMysteries();
    if (!ms.length) {
      return emptyState('No mysteries yet', 'Record an open question and link the records that bear on it.', [
        button('New mystery', { variant: 'primary', icon: 'plus', onClick: () => openForm(null) }),
        button('Load sample data', { onClick: () => { if (attempt(() => repo.loadSampleData(), 'Sample data loaded.')) ctx.refreshRoute(); } })]);
    }
    return h('div', { class: 'board' }, MYSTERY_STATUSES.map((s) => {
      const items = ms.filter((m) => m.status === s).sort((a, b) => a.title.localeCompare(b.title, 'en'));
      return h('section', { class: ['column', `col-${s.toLowerCase().replace(/\s+/g, '')}`], 'aria-label': `${s}, ${items.length} mysteries` },
        h('h2', null, statusBadge(s), h('span', { class: 'count' }, `${items.length}`)),
        items.length ? h('ul', { class: 'card-list' }, items.map((m) => h('li', { class: 'card' },
          h('h3', null, m.title), h('p', { class: 'muted small' }, m.question),
          h('div', { class: 'row' }, h('span', { class: 'small' }, `${m.linkedRecordIds.length} evidence`), m.isSample ? sampleBadge() : null),
          h('div', { class: 'row' }, button('Open', { small: true, onClick: () => openDetail(m.id), ariaLabel: `Open ${m.title}` }),
            select(MYSTERY_STATUSES, m.status, { 'aria-label': `Move ${m.title} to status`, onChange: (e) => { if (attempt(() => repo.setMysteryStatus(m.id, e.target.value), `Moved to ${e.target.value}.`)) board.refresh(); } }))))) : h('p', { class: 'muted small' }, 'Empty.'));
    }));
  });

  const head = pageHead('Mystery Board', 'Open questions, sorted by how far the investigation has come. The archive never marks a mystery as solved on its own.',
    [button('New mystery', { variant: 'primary', icon: 'plus', onClick: () => openForm(null) })]);
  const root = h('div', null, head, board.el);
  const open = ctx.query.get('open');
  if (ctx.query.get('new') === '1') queueMicrotask(() => openForm(null));
  else if (open && repo.getMystery(open)) queueMicrotask(() => openDetail(open));
  return root;
}
