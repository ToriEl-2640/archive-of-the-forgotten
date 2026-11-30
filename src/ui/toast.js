// Toasts in two live regions: polite for success, assertive (role alert) for errors.
import { h, icon } from './h.js';

/**
 * Show a message.
 * @param {string} message
 * @param {{type?: 'info'|'error', timeout?: number}} [o]
 */
export function toast(message, o = {}) {
  const isError = o.type === 'error';
  const region = document.getElementById(isError ? 'toasts-alert' : 'toasts');
  if (!region) return;
  const el = h('div', { class: ['toast', isError ? 'is-error' : ''] }, h('span', null, message),
    h('button', { type: 'button', 'aria-label': 'Dismiss message', onClick: () => el.remove() }, icon('close')));
  region.appendChild(el);
  setTimeout(() => el.remove(), o.timeout ?? (isError ? 9000 : 5000));
}
