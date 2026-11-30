// Evidence Room: interactive SVG relation graph plus a keyboard navigable list alternative.
import { h, svg } from '../ui/h.js';
import { button, pageHead, emptyState, field, select, textInput, iconButton, card } from '../ui/components.js';
import { RELATION_TYPES, RELATION_STYLES } from '../core/constants.js';
import { buildGraph, neighbors, describeEdges } from '../core/graph.js';
import { attempt, live, recordOptions } from './common.js';

const W = 800;
const H = 600;
const trim = (s, n = 26) => (s.length > n ? `${s.slice(0, n - 1)}...` : s);

// Layout state survives re-renders within a session.
const session = { positions: new Map(), view: { x: 0, y: 0, k: 1 } };

/**
 * @param {object} ctx
 * @returns {HTMLElement}
 */
export function render(ctx) {
  const { repo } = ctx;
  const records = repo.listRecords();
  if (records.length < 2) {
    return h('div', null, pageHead('Evidence Room', 'Connect records to see how knowledge fits together.'),
      emptyState('Not enough records', 'The graph needs at least two records. Add records or load sample data.', [
        button('New record', { href: '#/records/new', icon: 'plus', variant: 'primary' }),
        button('Load sample data', { onClick: () => { if (attempt(() => repo.loadSampleData(), 'Sample data loaded.')) ctx.refreshRoute(); } })]));
  }
  const state = { selected: ctx.query.get('record') ?? null };
  let graph;
  const stage = h('div', { class: 'graph-box' });
  let svgEl;
  let status;

  function load() {
    graph = buildGraph(repo.listRecords(), repo.listRelations(), { width: W, height: H });
    for (const n of graph.nodes) {
      const p = session.positions.get(n.id);
      if (p) { n.x = p.x; n.y = p.y; }
    }
    if (state.selected && !graph.nodes.some((n) => n.id === state.selected)) state.selected = null;
  }

  function draw() {
    load();
    const v = session.view;
    const g = svg('g', { transform: `translate(${v.x} ${v.y}) scale(${v.k})` });
    const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
    const edgeEls = graph.edges.map((e) => {
      const a = nodeById.get(e.from); const b = nodeById.get(e.to);
      const line = svg('line', { class: ['edge', state.selected && (e.from === state.selected || e.to === state.selected) ? 'is-hot' : ''], x1: a.x, y1: a.y, x2: b.x, y2: b.y, 'stroke-dasharray': e.dash || undefined });
      line.append(svg('title', null, `${a.title} ${e.type.toLowerCase()} ${b.title}`));
      return { e, line };
    });
    edgeEls.forEach(({ line }) => g.append(line));
    const nodeEls = graph.nodes.map((n) => {
      const sel = n.id === state.selected;
      const el = svg('g', { class: ['node', sel ? 'is-selected' : ''], tabindex: '0', role: 'button', transform: `translate(${n.x} ${n.y})`, 'aria-pressed': String(sel),
        'aria-label': `${n.title}, ${n.degree} connection${n.degree === 1 ? '' : 's'}${sel ? ', selected' : ''}`, 'data-id': n.id },
      svg('circle', { r: 10 + Math.min(n.degree, 6) * 2 }), svg('text', { x: 0, y: 28 + Math.min(n.degree, 6) * 2, 'text-anchor': 'middle' }, trim(n.title)));
      el.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); select_(n.id); }
        const step = ev.shiftKey ? 30 : 10;
        const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
        if (d && ev.altKey) { ev.preventDefault(); n.x += d[0]; n.y += d[1]; session.positions.set(n.id, { x: n.x, y: n.y }); place(n, el); }
      });
      attachDrag(el, n);
      return el;
    });
    function place(n, el) {
      el.setAttribute('transform', `translate(${n.x} ${n.y})`);
      for (const { e, line } of edgeEls) {
        if (e.from === n.id) { line.setAttribute('x1', n.x); line.setAttribute('y1', n.y); }
        if (e.to === n.id) { line.setAttribute('x2', n.x); line.setAttribute('y2', n.y); }
      }
    }
    function attachDrag(el, n) {
      el.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation();
        el.setPointerCapture(ev.pointerId);
        const start = { x: ev.clientX, y: ev.clientY, nx: n.x, ny: n.y, moved: false };
        const scale = () => (svgEl.getBoundingClientRect().width / W) * session.view.k || 1;
        const move = (m) => {
          const dx = (m.clientX - start.x) / scale(); const dy = (m.clientY - start.y) / scale();
          if (Math.abs(dx) + Math.abs(dy) > 3) start.moved = true;
          n.x = start.nx + dx; n.y = start.ny + dy; session.positions.set(n.id, { x: n.x, y: n.y }); place(n, el);
        };
        const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); if (!start.moved) select_(n.id); };
        el.addEventListener('pointermove', move); el.addEventListener('pointerup', up);
      });
    }
    nodeEls.forEach((el) => g.append(el));
    svgEl = svg('svg', { class: 'graph', viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': `Evidence graph with ${graph.nodes.length} records and ${graph.edges.length} connections. Use Tab to move between records, Enter to select, Alt with arrow keys to move one. A list version follows below.` }, g);
    // pan by dragging empty space
    svgEl.addEventListener('pointerdown', (ev) => {
      if (ev.target !== svgEl) return;
      const s = { x: ev.clientX, y: ev.clientY, vx: session.view.x, vy: session.view.y };
      svgEl.setPointerCapture(ev.pointerId);
      const ratio = () => W / svgEl.getBoundingClientRect().width;
      const move = (m) => { session.view.x = s.vx + (m.clientX - s.x) * ratio(); session.view.y = s.vy + (m.clientY - s.y) * ratio(); g.setAttribute('transform', `translate(${session.view.x} ${session.view.y}) scale(${session.view.k})`); };
      const up = () => { svgEl.removeEventListener('pointermove', move); svgEl.removeEventListener('pointerup', up); };
      svgEl.addEventListener('pointermove', move); svgEl.addEventListener('pointerup', up);
    });
    stage.replaceChildren(controls(g), svgEl);
  }

  function applyView(g) { g.setAttribute('transform', `translate(${session.view.x} ${session.view.y}) scale(${session.view.k})`); }
  function controls(g) {
    const zoom = (f) => {
      const v = session.view; const k = Math.min(3, Math.max(0.4, v.k * f)); const r = k / v.k;
      v.x = W / 2 - (W / 2 - v.x) * r; v.y = H / 2 - (H / 2 - v.y) * r; v.k = k; applyView(g); status.textContent = `Zoom ${Math.round(session.view.k * 100)} percent`; };
    const pan = (dx, dy) => { session.view.x += dx; session.view.y += dy; applyView(g); };
    status = h('span', { class: 'visually-hidden', role: 'status' });
    return h('div', { class: 'graph-controls', role: 'group', 'aria-label': 'Graph view controls' },
      iconButton('plus', 'Zoom in', () => zoom(1.25)), iconButton('minus', 'Zoom out', () => zoom(0.8)),
      iconButton('left', 'Pan left', () => pan(60, 0)), iconButton('up', 'Pan up', () => pan(0, 60)), iconButton('down', 'Pan down', () => pan(0, -60)), iconButton('right', 'Pan right', () => pan(-60, 0)),
      button('Reset view', { small: true, onClick: () => { session.view = { x: 0, y: 0, k: 1 }; session.positions.clear(); redraw(); } }), status);
  }

  function select_(id) { state.selected = id; markSelection(); side.refresh(); listAlt.refresh(); }
  function markSelection() {
    for (const el of stage.querySelectorAll('.node')) {
      const on = el.dataset.id === state.selected;
      el.classList.toggle('is-selected', on); el.setAttribute('aria-pressed', String(on));
    }
    stage.querySelectorAll('.edge').forEach((line, i) => { const e = graph.edges[i]; line.classList.toggle('is-hot', Boolean(state.selected) && (e.from === state.selected || e.to === state.selected)); });
  }
  function redraw() { draw(); side.refresh(); listAlt.refresh(); }

  function sidePanel() {
    if (!state.selected) return card(h('h2', null, 'Selection'), h('p', { class: 'muted' }, 'Select a record in the graph or in the list below to see its connections.'));
    const rec = repo.getRecord(state.selected);
    if (!rec) return card(h('p', null, 'That record no longer exists.'));
    const nb = neighbors(graph, rec.id);
    const others = repo.listRecords().filter((r) => r.id !== rec.id);
    const target = select(recordOptions(others, 'Choose a record'), '', { 'aria-label': 'Connect to record' });
    const type = select(RELATION_TYPES, 'Related to', { 'aria-label': 'Relation type' });
    const note = textInput({ maxlength: '500', 'aria-label': 'Relation note', placeholder: 'Optional note' });
    return card(h('h2', null, rec.title),
      h('p', { class: 'muted small' }, `${rec.category}, ${rec.status}`),
      h('div', { class: 'actions' }, button('Open record', { href: `#/records/${encodeURIComponent(rec.id)}`, variant: 'primary', icon: 'book' })),
      h('h3', { class: 'block' }, `Connections (${nb.length})`),
      nb.length ? h('ul', { class: 'conn-list' }, nb.map(({ node, edge, direction }) => h('li', { class: 'row' },
        h('span', null, direction === 'out' ? '' : 'From ', h('strong', null, edge.type), direction === 'out' ? ' to ' : ': ', h('a', { href: `#/records/${encodeURIComponent(node.id)}` }, node.title), edge.note ? ` (${edge.note})` : ''),
        iconButton('trash', `Remove connection ${edge.type} with ${node.title}`, async () => {
          const ok = await ctx.confirm({ title: 'Remove connection?', message: 'Only the connection is removed. Both records stay.', confirmLabel: 'Remove connection' });
          if (ok && attempt(() => repo.removeRelation(edge.id), 'Connection removed.')) redraw();
        })))) : h('p', { class: 'muted' }, 'No connections yet.'),
      h('h3', { class: 'block' }, 'Add a connection'),
      h('form', { onSubmit: (e) => {
        e.preventDefault();
        if (!target.value) { ctx.toast('Choose a record to connect to.', { type: 'error' }); target.focus(); return; }
        if (attempt(() => repo.addRelation({ fromId: rec.id, toId: target.value, type: type.value, note: note.value }), 'Connection added.')) redraw();
      } }, field('Connect to', target), field('Relation type', type), field('Note', note), button('Add connection', { type: 'submit', icon: 'link' })));
  }

  function listView() {
    const lines = describeEdges(graph);
    return [
      h('h2', null, 'Records and connections as a list'),
      h('p', { class: 'muted small' }, 'This list has the same information as the graph. Choose a record to show its details above.'),
      h('div', { class: 'grid grid-2' },
        h('div', null, h('h3', null, `Records (${graph.nodes.length})`), h('ul', { class: 'conn-list' }, graph.nodes.map((n) => h('li', { class: 'row' },
          button(n.title, { small: true, pressed: n.id === state.selected, onClick: () => select_(n.id), ariaLabel: `Select ${n.title}, ${n.degree} connections` }), h('span', { class: 'muted small' }, `${n.degree} connections`))))),
        h('div', null, h('h3', null, `Connections (${lines.length})`), lines.length ? h('ul', null, lines.map((l) => h('li', null, l))) : h('p', { class: 'muted' }, 'No connections yet. Select a record and add one.'))),
    ];
  }

  draw();
  const side = live(() => sidePanel());
  const listAlt = live(() => listView());
  const legend = h('ul', { class: 'legend', 'aria-label': 'Relation types and line styles' }, RELATION_TYPES.map((t) => h('li', null,
    svg('svg', { 'aria-hidden': 'true', viewBox: '0 0 56 10' }, svg('line', { x1: 0, y1: 5, x2: 56, y2: 5, 'stroke-dasharray': RELATION_STYLES[t].dash || undefined })), t)));
  return h('div', null, pageHead('Evidence Room', 'Records are nodes and connections are lines. Each relation type has its own line pattern and a text label.'),
    h('div', { class: 'graph-wrap' }, stage, side.el),
    h('section', { class: 'block' }, h('details', null, h('summary', null, 'Line style legend'), legend)),
    h('section', { class: 'block' }, listAlt.el));
}
