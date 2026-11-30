// Application bootstrap: storage, repository, nav, router, and global error handling.
import { createRepository } from './data/repository.js';
import { localStorageAdapter, memoryAdapter } from './data/storage.js';
import { createRouter } from './router.js';
import { h, icon, mount } from './ui/h.js';
import { toast } from './ui/toast.js';
import { openDialog, confirmDialog } from './ui/dialog.js';
import { startMist } from './ui/mist.js';

const STORE_KEY = 'archive-of-the-forgotten:v1';
const PREFS_KEY = 'archive-of-the-forgotten:prefs';

const NAV = [
  { href: '#/dashboard', label: 'Dashboard', icon: 'home', match: 'dashboard' },
  { href: '#/records', label: 'Records', icon: 'book', match: 'records' },
  { href: '#/chamber', label: 'Chamber', icon: 'flame', match: 'chamber' },
  { href: '#/evidence', label: 'Evidence', icon: 'graph', match: 'evidence' },
  { href: '#/mysteries', label: 'Mysteries', icon: 'eye', match: 'mysteries' },
  { href: '#/vault', label: 'Vault', icon: 'vault', match: 'vault' },
  { href: '#/journal', label: 'Journal', icon: 'quill', match: 'journal' },
];

const ROUTES = [
  { pattern: '/', title: 'Welcome', load: () => import('./views/entrance.js') },
  { pattern: '/dashboard', title: 'Dashboard', load: () => import('./views/dashboard.js') },
  { pattern: '/records', title: 'Forgotten records', load: () => import('./views/forgotten.js') },
  { pattern: '/records/new', title: 'New record', load: () => import('./views/record-form.js') },
  { pattern: '/records/:id', title: 'Record', load: () => import('./views/record-detail.js') },
  { pattern: '/records/:id/edit', title: 'Edit record', load: () => import('./views/record-form.js') },
  { pattern: '/chamber', title: 'Resurrection Chamber', load: () => import('./views/chamber.js') },
  { pattern: '/evidence', title: 'Evidence Room', load: () => import('./views/evidence.js') },
  { pattern: '/mysteries', title: 'Mystery Board', load: () => import('./views/mysteries.js') },
  { pattern: '/vault', title: 'Vault', load: () => import('./views/vault.js') },
  { pattern: '/journal', title: 'Journal', load: () => import('./views/journal.js') },
  { pattern: '/search', title: 'Search', load: () => import('./views/search.js') },
  { pattern: '/404', title: 'Not found', load: () => import('./views/not-found.js') },
];

/** Preferences kept apart from the archive document. Never throws. */
function createPrefs() {
  let data = {};
  try { data = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') ?? {}; } catch { data = {}; }
  return {
    get: (k) => data[k],
    set(k, v) { data[k] = v; try { localStorage.setItem(PREFS_KEY, JSON.stringify(data)); } catch { /* preferences are optional */ } },
  };
}

function createAdapter() {
  try {
    const probe = `${STORE_KEY}:probe`;
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    return { adapter: localStorageAdapter(STORE_KEY), persistent: true };
  } catch {
    return { adapter: memoryAdapter(), persistent: false };
  }
}

function buildNav(nav) {
  mount(nav, h('ul', null, NAV.map((n) => h('li', null,
    h('a', { class: 'nav-link', href: n.href, dataset: { match: n.match } }, icon(n.icon), h('span', null, n.label))))));
}

function markNav(nav, info) {
  const first = info.path.split('/').filter(Boolean)[0] ?? '';
  const current = first === 'search' ? '' : first;
  for (const a of nav.querySelectorAll('.nav-link')) {
    if (a.dataset.match === current) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  document.body.classList.toggle('is-entrance', info.path === '/');
}

function boot() {
  const { adapter, persistent } = createAdapter();
  const repo = createRepository(adapter);
  const prefs = createPrefs();
  const nav = document.getElementById('site-nav');
  buildNav(nav);
  let router;
  const ctx = {
    repo, prefs, toast, openDialog, confirm: confirmDialog,
    go: (hash) => router.go(hash),
    refreshRoute: () => router.refresh(),
  };
  router = createRouter({
    routes: ROUTES, outlet: document.getElementById('main'), ctx,
    onRoute: (info) => markNav(nav, info),
  });
  document.getElementById('header-search').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = new FormData(e.currentTarget).get('q');
    router.go(`#/search?q=${encodeURIComponent(String(q ?? '').trim())}`);
  });
  window.addEventListener('error', (e) => toast(`Unexpected error: ${e.message}`, { type: 'error' }));
  window.addEventListener('unhandledrejection', (e) => toast(`Unexpected error: ${e.reason?.message ?? e.reason}`, { type: 'error' }));
  startMist(document.getElementById('mist'));
  router.start();
  if (repo.loadError) toast(repo.loadError, { type: 'error' });
  if (!persistent) toast('Browser storage is unavailable. Changes last only until you close this tab. Use Export in the Vault to keep your work.', { type: 'error' });
}

boot();
