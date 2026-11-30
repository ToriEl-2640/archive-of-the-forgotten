// Modal dialogs on the native <dialog> element: focus trap, Escape to close, focus returns to the trigger.
import { h, icon } from './h.js';
import { button } from './components.js';

/** Find a re-rendered trigger by aria-label. Returns null when the label is missing or not unique. */
function findByLabel(label) {
  if (!label) return null;
  const found = document.querySelectorAll(`[aria-label="${CSS.escape(label)}"]`);
  return found.length === 1 ? found[0] : null;
}

/**
 * Open a modal dialog.
 * @param {{title: string, body: Node, actions?: Node[], onClose?: () => void, wide?: boolean}} o
 * @returns {{close: () => void, el: HTMLDialogElement}}
 */
export function openDialog(o) {
  const trigger = document.activeElement;
  const triggerLabel = trigger?.getAttribute?.('aria-label') ?? null;
  const titleId = `dlg-${Math.random().toString(36).slice(2, 8)}`;
  const el = h('dialog', { class: 'modal', 'aria-labelledby': titleId });
  const closeBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close dialog', onClick: () => close() }, icon('close'));
  el.append(
    h('div', { class: 'modal-head' }, h('h2', { id: titleId }, o.title), closeBtn),
    h('div', { class: 'modal-body' }, o.body),
    o.actions?.length ? h('div', { class: 'modal-foot' }, o.actions) : null,
  );
  let closed = false;
  function close() { if (!closed && el.open) el.close(); else if (!closed) finish(); }
  function finish() {
    if (closed) return;
    closed = true;
    el.remove();
    const back = trigger && document.contains(trigger) ? trigger : findByLabel(triggerLabel);
    if (back && typeof back.focus === 'function') back.focus();
    o.onClose?.();
  }
  el.addEventListener('close', finish);
  el.addEventListener('click', (e) => { if (e.target === el) close(); });
  document.body.appendChild(el);
  el.showModal();
  const first = el.querySelector('.modal-body input, .modal-body textarea, .modal-body select, .modal-body button, .modal-body a') ?? closeBtn;
  first.focus();
  return { close, el };
}

/**
 * Ask for confirmation before a destructive action.
 * @param {{title: string, message: string, confirmLabel?: string, cancelLabel?: string}} o
 * @returns {Promise<boolean>}
 */
export function confirmDialog(o) {
  return new Promise((resolve) => {
    let answer = false;
    const dlg = openDialog({
      title: o.title,
      body: h('p', null, o.message),
      actions: [
        button(o.cancelLabel ?? 'Cancel', { onClick: () => dlg.close() }),
        button(o.confirmLabel ?? 'Confirm', { variant: 'danger', onClick: () => { answer = true; dlg.close(); } }),
      ],
      onClose: () => resolve(answer),
    });
    dlg.el.querySelector('.modal-foot button')?.focus();
  });
}
