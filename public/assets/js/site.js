// Every public page: the top bar and menu, the living background, leaning cards that play themselves, light on buttons.
import { $, $$, on, readJson, prefersReducedMotion, lowPower } from './lib/dom.js';
import { shapes, leanWith } from './lib/shape.js';
import { wireCards, wireRow, rest } from './lib/autoplay.js';
import { aurora } from './lib/aurora.js';
import { wireSponsors } from './lib/sponsor.js';
import { toast } from './lib/ui.js';
import './lib/page-turn.js';

document.documentElement.classList.add('js');

/* ── the logo intro (partials/intro.php, shown by js/intro-gate.js) ── */
// It leaves once the logo has played (1.9 s from its own start) and the page has loaded, at the latest after 3.4 s, or at a
// tap. It counts as seen only when it leaves, so a page that is left or reloaded at once plays it again.
const intro = $('#lcIntro');
if (intro && document.documentElement.classList.contains('lc-intro-on')) {
  const from = window.__lcIntroAt || 0; let gone = false;
  const end = () => { document.documentElement.classList.remove('lc-intro-on'); intro.remove(); };
  const leave = () => {
    if (gone) return; gone = true;
    try { sessionStorage.setItem('lc-intro', '1'); } catch { /* no storage */ }
    intro.classList.add('lc-leave');
    intro.addEventListener('animationend', (e) => { if (e.target === intro) end(); });
    setTimeout(end, 900);
  };
  intro.addEventListener('pointerdown', leave);
  const tick = () => { const t = performance.now() - from; if (t >= 3400 || (t >= 1900 && document.readyState === 'complete')) leave(); else setTimeout(tick, 100); };
  tick();
} else if (intro) intro.remove();

/* ── top bar and menu ── */
const top = $('[data-top]'), btn = $('[data-menu]'), menu = $('#menu');
if (top) { const f = () => top.classList.toggle('small', scrollY > 40); addEventListener('scroll', f, { passive: true }); f(); }
if (btn && menu) {
  const main = $('main');
  const set = (open, focus = true) => {
    menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); btn.setAttribute('aria-label', open ? 'Close the menu' : 'Menu'); document.body.style.overflow = open ? 'hidden' : ''; if (main) main.inert = open; rest(open);
    if (open) $('a', menu).focus({ preventScroll: true }); else if (focus) btn.focus({ preventScroll: true });
  };
  on(btn, 'click', () => set(menu.hidden)); addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) set(false); }); on(menu, 'click', 'a', () => set(false, false));
  matchMedia('(min-width: 900px)').addEventListener('change', (e) => { if (e.matches && !menu.hidden) set(false, false); });
}

/* ── shapes, cards, background ── */
shapes(); leanWith(window); wireCards(); $$('[data-deck]').forEach((d) => { wireRow(d); leanWith(d, 'x'); });
if (!document.body.classList.contains('is-preview-page')) ('requestIdleCallback' in window ? requestIdleCallback : setTimeout)(() => aurora(Number(document.body.dataset.aurora || 0.62)), { timeout: 900 });

/* ── light follows the mouse over buttons ── */
on(document, 'pointermove', '.btn', (e, b) => { const r = b.getBoundingClientRect(); b.style.setProperty('--mx', `${e.clientX - r.left}px`); b.style.setProperty('--my', `${e.clientY - r.top}px`); }, { passive: true });

/* ── endless movements rest while nobody can see them ── */
const loops = $$('.band-mark, .a1, .a2, .a3, .urlbar, .lost img');
if (loops.length && 'IntersectionObserver' in window) { const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('rest', !e.isIntersecting)), { rootMargin: '40px' }); loops.forEach((x) => io.observe(x)); }
if (lowPower()) document.documentElement.classList.add('low');

/* ── the colour that runs through the words of a headline ── */
// Words with a moving colour are painted anew for every picture, so it runs for a moment, rests, and runs back; a weak phone sees it once.
$$('.shine').forEach((el) => {
  if (prefersReducedMotion() || !el.animate || !('IntersectionObserver' in window)) return;
  const phone = matchMedia('(hover: none)').matches, rest = phone ? 9000 : 3500, ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2); let at = 0, seen = false, timer = 0, end = null;
  const go = () => {
    if (!seen) return; if (document.hidden) { timer = setTimeout(go, 2500); return; }
    const from = at, to = at ? 0 : 100, place = (i) => from + (to - from) * ease(i / 10), next = () => { end = null; if (!lowPower()) timer = setTimeout(go, rest); }; at = to;
    if (!phone) { el.animate(Array.from({ length: 11 }, (_, i) => ({ offset: i / 10, backgroundPosition: `${place(i)}% 0`, easing: 'linear' })), 3500).finished.then(next, () => {}); el.style.backgroundPosition = `${to}% 0`; return; }
    // A phone sees the run as a hundred steps 35 ms apart, ten between each two of the places above (what steps(10) gave). Each is
    // drawn once, when it comes: as an animation, the phone drew the same picture again at every refresh of its screen.
    const t0 = performance.now(); let shown = -1;
    end = () => { clearTimeout(timer); el.style.backgroundPosition = `${to}% 0`; end = null; };
    const step = () => {
      const k = Math.floor((performance.now() - t0) / 35);
      if (k >= 100) { el.style.backgroundPosition = `${to}% 0`; next(); return; }
      if (k !== shown) { shown = k; const i = Math.floor(k / 10); el.style.backgroundPosition = `${place(i) + ((place(i + 1) - place(i)) * (k % 10)) / 10}% 0`; }
      timer = setTimeout(step, t0 + (k + 1) * 35 - performance.now());
    };
    step();
  };
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; clearTimeout(timer); if (end) end(); if (seen) timer = setTimeout(go, 900); else el.getAnimations().forEach((a) => a.cancel()); }).observe(el);
});

/* ── things arrive as you reach them ── */
const late = $$('[data-in]');
if (late.length) {
  if (!('IntersectionObserver' in window)) late.forEach((x) => x.classList.add('in')); // with "reduce motion" they still arrive, more gently (site.css)
  else { const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' }); late.forEach((x) => io.observe(x)); }
}

wireSponsors();
const flash = readJson('lc-flash');
if (flash && flash.message) toast(flash.message, { kind: flash.kind || 'ok' });
