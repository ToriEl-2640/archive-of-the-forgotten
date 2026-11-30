// Hash router. Maps "#/path?query" to views, runs cleanups, updates the title and moves focus to the main heading.
import { h } from './ui/h.js';
import { toast } from './ui/toast.js';

/**
 * Split a hash into path segments and query params.
 * @param {string} hash
 * @returns {{path: string, segments: string[], query: URLSearchParams}}
 */
export function parseHash(hash) {
  const raw = String(hash ?? '').replace(/^#/, '') || '/';
  const [p, q = ''] = raw.split('?');
  const path = `/${p.split('/').filter(Boolean).map((s) => decodeURIComponent(s)).join('/')}`;
  return { path, segments: path.split('/').filter(Boolean), query: new URLSearchParams(q) };
}

/**
 * Match a route pattern like "/records/:id" against segments.
 * @param {string} pattern
 * @param {string[]} segments
 * @returns {Object<string,string>|null}
 */
export function matchRoute(pattern, segments) {
  const parts = pattern.split('/').filter(Boolean);
  if (parts.length !== segments.length) return null;
  const params = {};
  for (let i = 0; i < parts.length; i += 1) {
    if (parts[i].startsWith(':')) params[parts[i].slice(1)] = segments[i];
    else if (parts[i] !== segments[i]) return null;
  }
  return params;
}

/**
 * Create a router.
 * @param {{routes: {pattern: string, title: string|((p: object) => string), load: () => Promise<{render: Function}>, chrome?: string}[], outlet: HTMLElement, ctx: object, onRoute?: (info: object) => void}} o
 */
export function createRouter(o) {
  let cleanups = [];
  let token = 0;

  async function render() {
    const my = (token += 1);
    for (const fn of cleanups) { try { fn(); } catch { /* ignore cleanup errors */ } }
    cleanups = [];
    const { path, segments, query } = parseHash(location.hash);
    let route = null;
    let params = {};
    for (const r of o.routes) {
      const m = matchRoute(r.pattern, segments);
      if (m) { route = r; params = m; break; }
    }
    const notFound = !route;
    if (!route) route = o.routes.find((r) => r.pattern === '/404');
    const info = { path, params, query, route };
    o.onRoute?.(info);
    const routeCtx = { ...o.ctx, params, query, route: info, onCleanup: (fn) => cleanups.push(fn) };
    let node;
    try {
      const mod = await route.load();
      if (my !== token) return;
      node = await mod.render(routeCtx);
    } catch (e) {
      console.error(e);
      toast(`This page failed to render: ${e.message}`, { type: 'error' });
      node = h('section', { class: 'empty' }, h('h1', { tabindex: '-1' }, 'The page could not be opened'),
        h('p', null, 'Something went wrong while drawing this page. Your data is untouched.'),
        h('a', { class: 'btn', href: '#/dashboard' }, 'Back to the dashboard'));
    }
    if (my !== token) return;
    o.outlet.replaceChildren(node);
    const title = typeof route.title === 'function' ? route.title(params) : route.title;
    document.title = `${notFound ? 'Not found' : title} | The Archive of the Forgotten`;
    const heading = o.outlet.querySelector('h1');
    if (heading) { heading.setAttribute('tabindex', '-1'); heading.focus({ preventScroll: true }); } else o.outlet.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', render);
  return {
    start: render,
    refresh: render,
    /** @param {string} hash */
    go(hash) { if (location.hash === hash) render(); else location.hash = hash; },
  };
}
