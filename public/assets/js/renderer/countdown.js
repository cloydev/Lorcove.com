// Countdown to an explicit UTC instant. Clamps at zero, never rolls over, resyncs with the server clock.
import { at } from '../lib/dom.js';

let offset = 0; // serverNow - Date.now()

export function setServerNow(ms) { if (ms) offset = ms - Date.now(); }

async function resync() {
  try {
    const t0 = Date.now();
    const r = await fetch(at('/time'), { cache: 'no-store' });
    const d = await r.json();
    const t1 = Date.now();
    offset = d.now - (t0 + t1) / 2;
  } catch { /* keep the previous offset */ }
}

const pad = (n) => String(n).padStart(2, '0');

export function startCountdowns(root = document, { onArrive } = {}) {
  const els = Array.from(root.querySelectorAll('[data-countdown]'));
  if (!els.length) return () => {};
  const tick = () => {
    const now = Date.now() + offset;
    for (const el of els) {
      const target = Date.parse(el.dataset.utc);
      if (Number.isNaN(target)) continue;
      let s = Math.max(0, Math.floor((target - now) / 1000));
      const arrived = el.querySelector('[data-arrived]');
      if (s === 0) {
        if (arrived && arrived.hidden) {
          arrived.hidden = false;
          el.querySelectorAll('.tiles, .when, .label').forEach((n) => n.remove());
          onArrive && onArrive(el);
        }
        continue;
      }
      const d = Math.floor(s / 86400); s -= d * 86400;
      const hh = Math.floor(s / 3600); s -= hh * 3600;
      const mm = Math.floor(s / 60); const ss = s - mm * 60;
      const set = (u, v) => { const b = el.querySelector(`[data-u="${u}"]`); if (b && b.textContent !== v) b.textContent = v; };
      set('d', String(d)); set('h', pad(hh)); set('m', pad(mm)); set('s', pad(ss));
      const timer = el.querySelector('[role="timer"]');
      if (timer) timer.setAttribute('aria-label', `${d} days, ${hh} hours and ${mm} minutes to go`);
    }
  };
  tick();
  let iv = setInterval(tick, 1000);
  const onVis = () => { if (document.hidden) { clearInterval(iv); } else { resync().then(tick); clearInterval(iv); iv = setInterval(tick, 1000); } };
  document.addEventListener('visibilitychange', onVis);
  return () => { clearInterval(iv); document.removeEventListener('visibilitychange', onVis); };
}
