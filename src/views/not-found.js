import { h } from '../ui/h.js';
import { emptyState, button } from '../ui/components.js';

/** @returns {HTMLElement} */
export function render() {
  return h('section', null, h('h1', { tabindex: '-1' }, 'Nothing is filed here'),
    emptyState('This page does not exist', 'The address does not match any room in the archive.', [button('Go to the dashboard', { href: '#/dashboard', variant: 'primary' })]));
}
