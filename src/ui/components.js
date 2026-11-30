// Reusable presentational components. Each takes data and callbacks and returns a DOM node.
import { h, svg, icon } from './h.js';

let uid = 0;
/** @param {string} p @returns {string} a unique DOM id */
export const domId = (p = 'f') => `${p}-${(uid += 1)}`;

/**
 * Button or link-styled button.
 * @param {string} label
 * @param {{onClick?: Function, variant?: 'primary'|'danger'|'quiet'|'', icon?: string, type?: string, small?: boolean, pressed?: boolean, href?: string, ariaLabel?: string, disabled?: boolean}} [o]
 * @returns {HTMLElement}
 */
export function button(label, o = {}) {
  const cls = ['btn', o.variant ? `btn-${o.variant}` : '', o.small ? 'btn-sm' : ''];
  const kids = [o.icon ? icon(o.icon) : null, label ? h('span', null, label) : null];
  if (o.href) return h('a', { class: cls, href: o.href, 'aria-label': o.ariaLabel }, kids);
  return h('button', {
    class: cls, type: o.type ?? 'button', onClick: o.onClick, 'aria-label': o.ariaLabel,
    'aria-pressed': o.pressed === undefined ? undefined : String(o.pressed), disabled: o.disabled,
  }, kids);
}

/** Icon-only button. @param {string} name @param {string} ariaLabel @param {Function} onClick @param {boolean} [pressed] */
export function iconButton(name, ariaLabel, onClick, pressed) {
  return h('button', { class: 'icon-btn', type: 'button', 'aria-label': ariaLabel, onClick, 'aria-pressed': pressed === undefined ? undefined : String(pressed) }, icon(name));
}

/** Page heading block. The h1 is the focus target after navigation. */
export function pageHead(title, subtitle, actions) {
  return h('div', { class: 'page-head' },
    h('div', null, h('h1', { tabindex: '-1' }, title), subtitle ? h('p', null, subtitle) : null),
    actions ? h('div', { class: 'actions' }, actions) : null);
}

/** Card wrapper. */
export function card(...children) { return h('div', { class: 'card' }, ...children); }

/** Empty state with optional action buttons. */
export function emptyState(title, text, actions = []) {
  return h('div', { class: 'empty' }, h('h2', null, title), h('p', null, text), actions.length ? h('div', { class: 'actions' }, actions) : null);
}

/** Loading skeleton of n lines. */
export function skeleton(lines = 3) {
  return h('div', { role: 'status', 'aria-label': 'Loading' }, Array.from({ length: lines }, () => h('div', { class: 'skeleton' })));
}

const GLYPH = { Lost: '?', Discovered: '*', 'Under Investigation': '~', Restored: '+', Archived: '#',
  Unexplored: '?', Investigating: '~', 'Evidence Collected': '+', Solved: '=', Unresolved: '!' };

/** Status badge with a glyph and text, so state never relies on color. */
export function statusBadge(status) {
  return h('span', { class: ['badge', `badge-status-${String(status).toLowerCase().replace(/\s+/g, '')}`] },
    h('span', { class: 'glyph', 'aria-hidden': 'true' }, GLYPH[status] ?? '-'), status);
}

/** Sample badge. */
export function sampleBadge() { return h('span', { class: 'badge badge-sample', title: 'Sample data, removable from the Vault' }, 'Sample'); }

/** Plain badge. */
export function badge(text) { return h('span', { class: 'badge' }, text); }

/** Tag list; tags link to a filtered record list. */
export function tagList(tags) {
  return h('div', { class: 'chips' }, (tags ?? []).map((t) => h('a', { class: 'tag', href: `#/records?tag=${encodeURIComponent(t)}` }, t)));
}

/**
 * Labeled form field with inline error support.
 * @param {string} label
 * @param {HTMLElement} control input, select, or textarea
 * @param {{hint?: string}} [o]
 * @returns {HTMLElement & {setError: (msg: string) => void}}
 */
export function field(label, control, o = {}) {
  const id = control.id || domId('c');
  control.id = id;
  const errId = `${id}-err`;
  const hintId = `${id}-hint`;
  const err = h('div', { class: 'field-error', id: errId, hidden: true });
  const wrap = h('div', { class: 'field' }, h('label', { for: id }, label), o.hint ? h('div', { class: 'hint', id: hintId }, o.hint) : null, control, err);
  control.setAttribute('aria-describedby', [o.hint ? hintId : '', errId].filter(Boolean).join(' '));
  wrap.setError = (msg) => {
    err.hidden = !msg;
    err.textContent = msg || '';
    wrap.classList.toggle('has-error', Boolean(msg));
    if (msg) control.setAttribute('aria-invalid', 'true'); else control.removeAttribute('aria-invalid');
  };
  return wrap;
}

/** Text input. @param {Object} [attrs] */
export function textInput(attrs = {}) { return h('input', { type: 'text', ...attrs }); }

/** Textarea. */
export function textArea(attrs = {}) { return h('textarea', attrs); }

/**
 * Select. Value is applied after options exist.
 * @param {(string|{value: string, label: string})[]} options
 * @param {string} [value]
 * @param {Object} [attrs]
 */
export function select(options, value, attrs = {}) {
  const el = h('select', attrs, options.map((o) => {
    const opt = typeof o === 'string' ? { value: o, label: o } : o;
    return h('option', { value: opt.value }, opt.label);
  }));
  if (value !== undefined && value !== null) el.value = value;
  return el;
}

/**
 * Tag input: type then press Enter or comma, remove with the chip button.
 * @param {string[]} initial
 * @param {(tags: string[]) => void} [onChange]
 * @returns {{el: HTMLElement, input: HTMLInputElement, getValue: () => string[], setValue: (t: string[]) => void}}
 */
export function tagInput(initial = [], onChange) {
  let tags = [...initial];
  const list = h('div', { class: 'chips' });
  const input = h('input', { type: 'text', placeholder: 'Type a tag, press Enter', maxlength: '40', autocomplete: 'off' });
  const status = h('span', { class: 'visually-hidden', role: 'status' });
  function commitText() {
    const t = input.value.trim().toLowerCase().replace(/\s+/g, ' ');
    input.value = '';
    if (t && !tags.includes(t)) { tags.push(t); draw(); onChange?.([...tags]); status.textContent = `Added tag ${t}`; }
  }
  function remove(t) { tags = tags.filter((x) => x !== t); draw(); onChange?.([...tags]); status.textContent = `Removed tag ${t}`; input.focus(); }
  function draw() {
    list.replaceChildren(...tags.map((t) => h('span', { class: 'tag-chip' }, t,
      h('button', { type: 'button', 'aria-label': `Remove tag ${t}`, onClick: () => remove(t) }, icon('close')))));
  }
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); commitText(); }
    else if (e.key === 'Backspace' && !input.value && tags.length) remove(tags[tags.length - 1]);
  });
  input.addEventListener('blur', commitText);
  draw();
  const el = h('div', { class: 'tag-input' }, list, input, status);
  return { el, input, getValue: () => { commitText(); return [...tags]; }, setValue: (t) => { tags = [...t]; draw(); } };
}

/**
 * Horizontal bar chart as inline SVG with a text label and value per row.
 * @param {{label: string, value: number}[]} rows
 * @param {{max?: number, alt?: boolean, label: string}} o label names the chart for assistive tech
 */
export function barChart(rows, o) {
  const max = Math.max(o.max ?? 0, ...rows.map((r) => r.value), 1);
  return h('div', { class: 'chart', role: 'group', 'aria-label': o.label },
    rows.map((r) => {
      const w = Math.round((r.value / max) * 100);
      const s = svg('svg', { viewBox: '0 0 100 10', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
        svg('rect', { class: 'bar-bg', x: 0, y: 0, width: 100, height: 10, rx: 2 }),
        svg('rect', { class: o.alt ? 'bar-alt' : 'bar', x: 0, y: 0, width: w, height: 10, rx: 2 }));
      return h('div', { class: 'chart-row' }, h('span', null, r.label), s, h('span', { class: 'chart-val' }, String(r.value)));
    }));
}

/** @param {string|undefined} iso @returns {string} readable date, or empty text */
export function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/** Record summary card used in lists. */
export function recordCard(rec, o = {}) {
  return h('li', { class: 'card' },
    h('div', { class: 'card-head' },
      h('h3', null, h('a', { href: `#/records/${encodeURIComponent(rec.id)}` }, rec.title)),
      o.onFavorite ? iconButton(rec.favorite ? 'star-fill' : 'star', rec.favorite ? `Remove ${rec.title} from favorites` : `Add ${rec.title} to favorites`, () => o.onFavorite(rec), Boolean(rec.favorite)) : null),
    h('div', { class: 'row' }, statusBadge(rec.status), badge(rec.category), rec.isSample ? sampleBadge() : null),
    o.compact ? null : h('p', { class: 'muted small' }, rec.summary.length > 180 ? `${rec.summary.slice(0, 177)}...` : rec.summary),
    o.compact ? null : tagList(rec.tags.slice(0, 5)));
}
