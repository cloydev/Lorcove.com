// A page that unlocks a free upload (views/pages/unlock.php): the button counts the wait down, then Continue opens the
// owner's ad link in a new tab (inside the tap, so no pop-up blocker stops it) and goes on to the next page. The server
// keeps the order and the wait (Domain\Unlock), so this only makes it pleasant. Without JavaScript the form still works.
import { $, prefersReducedMotion } from './lib/dom.js';

const root = $('[data-unlock]');
if (root) {
  const form = $('[data-unlock-form]', root), btn = $('[data-go]', root), label = $('.ul-label', btn), fill = $('.ul-fill', btn), lock = $('.ul-lock', root);
  const link = root.dataset.link || '', last = +root.dataset.step >= +root.dataset.steps;
  let left = Math.max(0, +root.dataset.wait || 0), busy = false;

  const ready = () => { btn.removeAttribute('aria-disabled'); label.textContent = label.dataset.label; btn.classList.add('ready'); };
  if (left > 0) {
    const ms = left * 1000;
    if (fill.animate && !prefersReducedMotion()) fill.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: ms, easing: 'linear', fill: 'forwards' });
    const end = performance.now() + ms;
    const tick = () => {
      const s = Math.ceil((end - performance.now()) / 1000);
      if (s <= 0) return ready();
      const b = $('[data-count]', label); if (b && b.textContent !== String(s)) b.textContent = s;
      setTimeout(tick, Math.min(250, end - performance.now()));
    };
    tick();
  } else ready();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (btn.getAttribute('aria-disabled') === 'true' || busy) return;
    busy = true;
    if (link) { try { window.open(link, '_blank', 'noopener'); } catch { /* blocked: the page goes on anyway */ } }
    btn.setAttribute('aria-busy', 'true');
    if (last && lock) lock.classList.add('opened');
    try {
      const r = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json', 'X-CSRF-Token': $('meta[name="csrf-token"]').content }, credentials: 'same-origin' });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.ok && d.next) { root.classList.add('leave'); setTimeout(() => location.assign(d.next), last ? 650 : 300); return; }
      if (d.error && d.error.code === 'unlock_wait') { // the timer was early: wait the rest, then try again
        busy = false; btn.removeAttribute('aria-busy'); btn.setAttribute('aria-disabled', 'true'); if (lock) lock.classList.remove('opened'); left = (d.error.details && d.error.details.wait) || 1;
        label.textContent = 'Please wait'; setTimeout(ready, left * 1000); return;
      }
      throw new Error((d.error && d.error.message) || 'Something went wrong.');
    } catch (err) {
      busy = false; btn.removeAttribute('aria-busy'); if (lock) lock.classList.remove('opened');
      let p = $('.ul-err', root); if (!p) { p = document.createElement('p'); p.className = 'ul-err'; p.setAttribute('role', 'alert'); form.before(p); }
      p.textContent = err.message || 'You seem to be offline. Try again.';
    }
  });
}
