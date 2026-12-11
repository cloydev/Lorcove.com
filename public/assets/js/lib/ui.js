// Accessible dialogs/sheets, toasts and live announcements.
import { h, icon, $ } from './dom.js';
import { shapePanel } from './shape.js';

let live;
export function announce(text, politeness = 'polite') {
  if (!live) {
    live = h('div', { class: 'sr-only', 'aria-live': politeness, 'aria-atomic': 'true' });
    document.body.append(live);
  }
  live.textContent = '';
  setTimeout(() => { live.textContent = text; }, 30);
}

let toastHost;
export function toast(message, { kind = 'ok', action, timeout = 4200 } = {}) {
  if (!toastHost) { toastHost = h('div', { class: 'toasts' }); document.body.append(toastHost); }
  if (message) [...toastHost.children].forEach((x) => { if (x.dataset.said === message) x.remove(); }); // the same message twice is one message
  const t = h('div', { class: 'toast ' + kind, role: kind === 'err' ? 'alert' : 'status', 'data-said': message || null }, icon(kind === 'err' ? 'alert' : 'check'), h('span', { text: message }));
  if (action) t.append(h('button', { type: 'button', onclick: () => { action.fn(); t.remove(); } }, action.label));
  toastHost.append(t);
  if (timeout) setTimeout(() => t.remove(), timeout);
  return t;
}

const stack = [];

/**
 * Opens a native <dialog> as a centered dialog (desktop) or bottom sheet (mobile).
 * Contains focus, closes on Escape/backdrop (unless `persistent`), makes the page inert
 * and returns focus to the opener.
 */
export function openDialog({ title, body, footer, wide = false, xwide = false, persistent = false, labelledBy, onClose, initialFocus, className = '' }) {
  const opener = document.activeElement;
  const titleId = 'dlg-' + Math.random().toString(36).slice(2);
  const closeBtn = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close' }, icon('close'));
  const panel = h('div', { class: 'panel' },
    h('header', {}, h('h2', { id: titleId, text: title }), closeBtn),
    h('div', { class: 'body' }, body),
    footer ? h('footer', {}, footer) : null);
  const dlg = h('dialog', { class: 'dlg' + (wide ? ' wide' : '') + (xwide ? ' xwide' : '') + (className ? ' ' + className : ''), 'aria-labelledby': labelledBy || titleId }, panel);
  document.body.append(dlg);
  let closed = false;
  const close = (result) => {
    if (closed) return;
    closed = true;
    dlg.setAttribute('data-closing', '');
    const done = () => {
      dlg.close(); dlg.remove();
      const i = stack.indexOf(api); if (i >= 0) stack.splice(i, 1);
      if (opener && opener.focus && document.contains(opener)) opener.focus({ preventScroll: true });
      onClose && onClose(result);
    };
    matchMedia('(prefers-reduced-motion: reduce)').matches ? done() : setTimeout(done, 130);
  };
  closeBtn.addEventListener('click', () => close('close'));
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); if (!persistent) close('escape'); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg && !persistent) close('backdrop'); });
  dlg.showModal(); shapePanel(panel); // native modal: focus containment + inert background
  const target = initialFocus ? (typeof initialFocus === 'string' ? $(initialFocus, dlg) : initialFocus) : $('[autofocus], input, select, textarea, button.primary, .btn:not(.ghost)', panel.querySelector('.body')) || closeBtn;
  target && target.focus({ preventScroll: true });
  const api = { el: dlg, panel, close };
  stack.push(api);
  return api;
}

export function confirmDialog({ title, message, confirmLabel = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    let result = false;
    const ok = h('button', { type: 'button', class: 'btn' + (danger ? ' coral' : ''), onclick: () => { result = true; d.close('ok'); } }, confirmLabel);
    const cancel = h('button', { type: 'button', class: 'btn secondary', onclick: () => d.close('cancel') }, 'Cancel');
    const d = openDialog({ title, body: h('p', { text: message }), footer: [cancel, ok], initialFocus: cancel, onClose: () => resolve(result) });
  });
}

/** Busy state that keeps the button width stable. */
export function busy(btn, on, label) {
  if (!btn) return;
  if (on) {
    btn.dataset.label = btn.dataset.label || btn.innerHTML;
    btn.style.minWidth = btn.offsetWidth + 'px';
    btn.setAttribute('aria-busy', 'true'); btn.disabled = true;
    btn.innerHTML = '';
    btn.append(h('span', { class: 'spin', 'aria-hidden': 'true' }), h('span', { text: label || 'Working…' }));
  } else {
    btn.removeAttribute('aria-busy'); btn.disabled = false;
    if (btn.dataset.label) btn.innerHTML = btn.dataset.label;
    delete btn.dataset.label;
    btn.style.minWidth = '';
  }
}

export async function copyText(text, fallbackInput) {
  try {
    await navigator.clipboard.writeText(text);
    announce('Link copied');
    return true;
  } catch {
    if (fallbackInput) { fallbackInput.focus(); fallbackInput.select(); }
    announce('Select the link and copy it');
    return false;
  }
}
