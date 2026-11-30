// DOM builder. Text always goes through text nodes or textContent, never through HTML parsing.

const SVG_NS = 'http://www.w3.org/2000/svg';
const SAFE_URL = /^(https?:|#|\/|\.\/|mailto:)/i;

function applyAttr(el, key, value) {
  if (value === false || value === null || value === undefined) return;
  if (key === 'class') el.setAttribute('class', Array.isArray(value) ? value.filter(Boolean).join(' ') : value);
  else if (key === 'text') el.textContent = String(value);
  else if (key === 'dataset') Object.assign(el.dataset, value);
  else if (key.startsWith('on')) {
    if (typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
  } else if (key === 'href' || key === 'src' || key === 'xlink:href') {
    if (SAFE_URL.test(String(value).trim())) el.setAttribute(key, String(value));
  } else if (key === 'value' && 'value' in el) el.value = String(value);
  else if (key === 'style') { /* inline style attributes are blocked by CSP; set el.style in code instead */ }
  else el.setAttribute(key, value === true ? '' : String(value));
}

function appendChildren(el, children) {
  for (const c of children) {
    if (c === null || c === undefined || c === false || c === true) continue;
    if (Array.isArray(c)) appendChildren(el, c);
    else if (c instanceof Node) el.appendChild(c);
    else el.appendChild(document.createTextNode(String(c)));
  }
}

/**
 * Create an HTML element.
 * @param {string} tag
 * @param {Object<string, unknown>|null} [attrs] class, dataset, on* handlers, and plain attributes
 * @param {...unknown} children strings, nodes, or arrays of them
 * @returns {HTMLElement}
 */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) applyAttr(el, k, v);
  appendChildren(el, children);
  return el;
}

/**
 * Create an SVG element.
 * @param {string} tag
 * @param {Object<string, unknown>|null} [attrs]
 * @param {...unknown} children
 * @returns {SVGElement}
 */
export function svg(tag, attrs, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs ?? {})) applyAttr(el, k, v);
  appendChildren(el, children);
  return el;
}

/**
 * Replace all children of a node.
 * @param {Node} parent
 * @param {...unknown} children
 * @returns {Node}
 */
export function mount(parent, ...children) {
  parent.replaceChildren();
  appendChildren(parent, children);
  return parent;
}

/**
 * Icon from the inline sprite in index.html.
 * @param {string} name symbol id without the "i-" prefix
 * @returns {SVGElement}
 */
export function icon(name) {
  const el = svg('svg', { class: 'icon', 'aria-hidden': 'true', focusable: 'false' });
  el.appendChild(svg('use', { href: `#i-${name}` }));
  return el;
}
