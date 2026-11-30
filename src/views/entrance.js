// Entrance: atmospheric landing. The intro is skippable, remembered, and never blocks entry.
import { h } from '../ui/h.js';
import { button } from '../ui/components.js';

const LINES = [
  'Libraries burn. Languages fall silent. Notebooks end up in attics.',
  'Somewhere beneath the stacks, something has kept every page.',
  'It is waiting for someone to ask.',
];

/**
 * @param {object} ctx
 * @returns {HTMLElement}
 */
export function render(ctx) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const skipped = ctx.prefs.get('introSeen') === true || reduce;
  const lines = LINES.map((t) => h('p', { class: ['intro-line', skipped ? 'is-shown' : ''] }, t));
  const intro = h('div', { class: 'intro', 'aria-label': 'Introduction' }, lines);
  const timers = [];
  function showAll() { timers.forEach(clearTimeout); lines.forEach((l) => l.classList.add('is-shown')); }
  const skip = button('Skip intro', {
    small: true, variant: 'quiet',
    onClick: () => { showAll(); ctx.prefs.set('introSeen', true); skip.remove(); enter.focus(); },
  });
  const enter = button('Enter the Archive', {
    variant: 'primary', icon: 'right',
    onClick: () => { ctx.prefs.set('introSeen', true); ctx.go('#/dashboard'); },
  });
  if (!skipped) {
    lines.forEach((l, i) => timers.push(setTimeout(() => l.classList.add('is-shown'), 600 + i * 1600)));
    timers.push(setTimeout(() => { ctx.prefs.set('introSeen', true); skip.remove(); }, 600 + LINES.length * 1600));
  }
  ctx.onCleanup(() => timers.forEach(clearTimeout));
  return h('section', { class: 'entrance' }, h('div', { class: 'entrance-inner' },
    h('h1', { tabindex: '-1' }, 'THE ARCHIVE OF THE FORGOTTEN'),
    h('p', { class: 'tagline' }, 'Some knowledge never dies. It waits.'),
    intro,
    h('div', { class: 'actions' }, enter, skipped ? null : skip),
    h('div', { class: 'card archivist' },
      h('h2', null, 'Your role: the Archivist'),
      h('p', null, 'You tend this collection. You record forgotten ideas, inventions, stories, and unsolved mysteries, link them with evidence, and keep honest notes about what is known and what is not.'),
      h('p', { class: 'muted small' }, 'Everything is stored in this browser. Sample records are labeled and can be removed in one action.'))));
}
