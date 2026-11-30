// Helpers shared by views.
import { h } from '../ui/h.js';
import { toast } from '../ui/toast.js';

/**
 * Run a repository action. Shows a toast on failure and returns undefined.
 * @template T
 * @param {() => T} fn
 * @param {string} [okMessage]
 * @returns {T|undefined}
 */
export function attempt(fn, okMessage) {
  try {
    const out = fn();
    if (okMessage) toast(okMessage);
    return out ?? true;
  } catch (e) {
    toast(e.message || 'That did not work.', { type: 'error' });
    return undefined;
  }
}

/**
 * A container whose content is rebuilt by calling the returned refresh().
 * Focus on an element with data-keep-focus is restored after a rebuild.
 * @param {() => Node|Node[]} build
 * @returns {{el: HTMLElement, refresh: () => void}}
 */
export function live(build, tag = 'div', attrs = {}) {
  const el = h(tag, attrs);
  function refresh() {
    const keep = document.activeElement?.closest?.('[data-keep]')?.dataset.keep;
    const out = build();
    el.replaceChildren(...(Array.isArray(out) ? out : [out]));
    if (keep) el.querySelector(`[data-keep="${CSS.escape(keep)}"]`)?.focus();
  }
  refresh();
  return { el, refresh };
}

/** Options list of records for a select. @param {object[]} records */
export function recordOptions(records, placeholder) {
  const sorted = [...records].sort((a, b) => a.title.localeCompare(b.title, 'en'));
  return [...(placeholder ? [{ value: '', label: placeholder }] : []), ...sorted.map((r) => ({ value: r.id, label: r.title }))];
}

/** @param {Record<string,string>} errors @param {Record<string, {setError: Function}>} fields */
export function showErrors(errors, fields) {
  for (const [k, f] of Object.entries(fields)) f.setError(errors[k] ?? '');
}

/**
 * Delay calling fn until `ms` milliseconds pass without another call.
 * @param {(...args: any[]) => void} fn
 * @param {number} [ms]
 * @returns {(...args: any[]) => void}
 */
export function debounce(fn, ms = 150) {
  let timer = 0;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}
