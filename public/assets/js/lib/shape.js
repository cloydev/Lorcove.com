// The Lorcove shape: a card whose top and bottom edges lean the same way, with one corner cut out for a round button.
// It is a live path, so it can lean with the swipe and settle like something with weight.
import { prefersReducedMotion, lowPower } from './dom.js';

/** An SVG path of a polygon with soft corners: [[x, y, radius], …] */
export function roundPoly(pts) {
  const n = pts.length, f = (v) => Math.round(v * 10) / 10, out = [];
  for (let i = 0; i < n; i++) {
    const [x, y, r] = pts[i], [ax, ay] = pts[(i - 1 + n) % n], [bx, by] = pts[(i + 1) % n];
    const la = Math.hypot(ax - x, ay - y) || 1, lb = Math.hypot(bx - x, by - y) || 1, da = Math.min(r, la / 2), db = Math.min(r, lb / 2);
    const s = [x + (ax - x) / la * da, y + (ay - y) / la * da], e = [x + (bx - x) / lb * db, y + (by - y) / lb * db], k = 0.42;
    out.push(`${i ? 'L' : 'M'}${f(s[0])} ${f(s[1])}C${f(s[0] + (x - s[0]) * (1 - k))} ${f(s[1] + (y - s[1]) * (1 - k))} ${f(e[0] + (x - e[0]) * (1 - k))} ${f(e[1] + (y - e[1]) * (1 - k))} ${f(e[0])} ${f(e[1])}`);
  }
  return out.join('') + 'Z';
}

/** room: how much height is kept for leaning; lean: −room…room, positive means the right side is higher; notch: size of the cut-out corner. */
export function leanPath(w, h, { lean = 0, room = Math.abs(lean), r = 28, notch = 0 } = {}) {
  const top = (x) => room / 2 + lean * (0.5 - x / w), low = (x) => h - room / 2 + lean * (0.5 - x / w);
  const pts = [[0, top(0), r], [w, top(w), r]];
  if (notch) { const y = low(w) - notch; pts.push([w, y, r * 0.8], [w - notch, y, r * 0.86], [w - notch, low(w - notch), r * 0.8]); } else pts.push([w, low(w), r]);
  pts.push([0, low(0), r]);
  return roundPoly(pts);
}

const items = new Map(); // element → its size and motion
let raf = 0, lastY = 0, lastT = 0, pull = 0;
const still = prefersReducedMotion() || lowPower();

/* While a card moves it leans by a skew of its skin (the content inside is skewed back, so it stays upright): the graphics card
   does that without redrawing anything, so a weak phone scrolls as smoothly with the lean as without it. The exact outline is
   drawn once, when the card comes to rest, so a card at rest looks exactly as it always did. */
function exact(el, s) { s.base = s.x; s.skin.style.clipPath = `path("${leanPath(s.w, s.h, { lean: s.x * s.room, room: s.room, r: s.r, notch: s.notch })}")`; s.skin.style.transform = s.skin.firstChild.style.transform = ''; }
function paint(el, s) { const a = (Math.atan(-(s.x - s.base) * s.room / s.w) * 57.29578).toFixed(3); s.skin.style.transform = `skewY(${a}deg)`; s.skin.firstChild.style.transform = `skewY(${-a}deg)`; } // only these two layers change: nothing else is restyled
/** The skin carries the outline and the colour; everything the card holds goes inside it. */
function wrap(el) {
  const skin = document.createElement('span'), inner = document.createElement('span'), cs = getComputedStyle(el);
  skin.className = 'shape-skin'; inner.className = 'shape-in'; skin.style.backgroundColor = cs.backgroundColor; skin.style.backgroundImage = cs.backgroundImage;
  inner.append(...el.childNodes); skin.append(inner); el.append(skin); el.classList.add('leans'); return skin;
}
function measure(el, s) {
  const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
  s.w = w; s.h = h; s.r = Math.min(34, Math.max(18, w * 0.085)); s.room = Math.min(44, Math.max(16, w * 0.105)); s.notch = el.dataset.notch ? Math.round(Math.min(78, Math.max(56, w * 0.21))) : 0;
  el.parentElement.style.setProperty('--notch', s.notch + 'px'); el.parentElement.style.setProperty('--low', Math.round(s.room) + 'px'); exact(el, s);
}
function step(t) {
  const dt = Math.min(0.034, (t - lastT) / 1000 || 0.016); lastT = t; pull *= Math.exp(-dt * 7); let busy = Math.abs(pull) > 0.004;
  for (const [el, s] of items) {
    if (!s.seen || !s.w) continue;
    const goal = Math.max(-1, Math.min(1, s.goal + pull * s.side)), a = (goal - s.x) * 150 - s.v * 15; s.v += a * dt; const x = s.x + s.v * dt;
    if (Math.abs(x - s.x) > 0.0006 || Math.abs(s.v) > 0.01) { s.x = x; paint(el, s); busy = true; } else if (Math.abs(goal - s.x) > 0.002) busy = true;
  }
  if (!busy) for (const [el, s] of items) if (s.w && s.base !== s.x) exact(el, s); // at rest: the exact outline again
  raf = busy ? requestAnimationFrame(step) : 0;
}
const wake = () => { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(step); } };

const ro = 'ResizeObserver' in window ? new ResizeObserver((es) => es.forEach((e) => { const s = items.get(e.target); if (s) measure(e.target, s); })) : null;
const io = new IntersectionObserver((es) => es.forEach((e) => { const s = items.get(e.target); if (s) s.seen = e.isIntersecting; }), { rootMargin: '120px' });

/** Gives an element the shape. data-lean (−1…1) is how it rests, data-notch cuts the corner. */
export function shape(el) {
  if (items.has(el)) return;
  const rest = el.dataset.lean ? Number(el.dataset.lean) : 0.72, s = { x: rest, base: rest, v: 0, goal: rest, rest, side: rest < 0 ? -1 : 1, seen: true, skin: wrap(el) }; items.set(el, s); measure(el, s); ro && ro.observe(el); io.observe(el);
}
/** Stands a card up (it plays, or someone points at it) or lets it lean again. */
export function stand(el, up) { const s = items.get(el); if (!s) return; s.goal = up ? s.rest * 0.16 : s.rest; if (still) { s.x = s.goal; if (s.w) exact(el, s); } else wake(); }

export function shapes(root = document) { root.querySelectorAll('[data-shape]').forEach(shape); }

/** Cards lean with the speed of the page or of a row that is swiped. */
export function leanWith(target, axis = 'y') {
  if (still) return;
  const pos = () => (target === window ? window.scrollY : target[axis === 'x' ? 'scrollLeft' : 'scrollTop']); let p = pos(), t = performance.now();
  target.addEventListener('scroll', () => { const now = performance.now(), q = pos(), v = (q - p) / Math.max(8, now - t); p = q; t = now; pull = Math.max(-0.9, Math.min(0.9, pull * 0.6 + v * (axis === 'x' ? 0.30 : 0.16))); wake(); }, { passive: true });
}

/** Dialogs wear the same slanted edge: the outer line of light and the sheet inside it. */
export function shapePanel(panel) {
  const fit = () => { const w = panel.offsetWidth, h = panel.offsetHeight; if (!w) return; const m = innerWidth <= 640, lean = 20, p = (iw, ih, r) => roundPoly([[0, lean, r], [iw, 0, r], [iw, ih, m ? 0 : r], [0, ih, m ? 0 : r]]); panel.style.setProperty('--shape', `path("${p(w, h, 30)}")`); panel.style.setProperty('--shape-in', `path("${p(w - 4, h - 4, 28)}")`); };
  fit(); if (ro) new ResizeObserver(fit).observe(panel);
}
