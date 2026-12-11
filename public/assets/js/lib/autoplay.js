// Cards play their own preview, the way a video feed does: the card you swipe to plays by itself, silently, inside the card.
// One plays at a time. With a mouse, the card you point at plays. Nothing loads until it is about to play.
import { h, icon, prefersReducedMotion, saveData, lowPower } from './dom.js';
import { stand } from './shape.js';

const cards = new Set(), seen = new Map(); let now = null, timer = 0, hold = false;
const touch = () => matchMedia('(hover: none)').matches, auto = !prefersReducedMotion() && !saveData();

function video(card) {
  let v = card.querySelector('video'); if (v || !card.dataset.video) return v;
  v = h('video', { playsinline: true, loop: true, preload: 'none', tabindex: '-1', 'aria-hidden': 'true', disablepictureinpicture: true, disableremoteplayback: true }); v.muted = true; v.defaultMuted = true; v.src = card.dataset.video;
  v.addEventListener('playing', () => { if (now === card) { card.classList.add('is-playing'); card.classList.remove('is-loading'); } }); v.addEventListener('waiting', () => card.classList.add('is-loading')); v.addEventListener('error', () => { card.classList.remove('is-loading'); delete card.dataset.video; v.remove(); });
  progress(card, v); (card.querySelector('[data-shape] .shape-in') || card.querySelector('[data-shape]')).append(v); return v;
}

/** The bar under a playing card fills with its clip: one animation carries it to the clip's end, and the page steps in only when the
 *  clip starts, loops, jumps or waits. It moves as before (280 ms to where the clip is, then on at the clip's pace, the way the
 *  .tc-fill transition followed each timeupdate). Moved at every timeupdate, the bar restarted its transition four times a second
 *  and the page drew a frame for each step of it; set on the card, the value also reached the moving bars of the "Preview" badge
 *  and took them off the compositor. (The fill is a real element: Chrome animates a ::after only with the page's help.) */
const bars = new WeakMap();
function progress(card, v) {
  const bar = card.querySelector('.tc-bar'), fill = bar && bar.querySelector('.tc-fill'), put = (x) => (bar || card).style.setProperty('--p', x.toFixed(3));
  if (!fill || !fill.animate) { v.addEventListener('timeupdate', () => put(v.duration ? v.currentTime / v.duration : 0)); return; }
  let run = null, from = 0, p0 = 0, t0 = 0, rate = 0, still = 0; // the bar glides from `from` to `p0` in 280 ms after t0, then grows `rate` a ms
  const shown = (t) => (!run ? still : t < 280 ? from + ((p0 - from) * t) / 280 : Math.min(1, p0 + (t - 280) * rate));
  const park = (x) => { if (run) { put(shown(performance.now() - t0)); run.cancel(); run = null; } still = x; }; // `x`: what shows next (1 while loading: a full bar)
  const aim = () => {
    const d = v.duration; if (!d || !isFinite(d) || v.paused || !card.classList.contains('is-playing') || card.classList.contains('is-loading')) return;
    const t = performance.now(), cur = shown(t - t0), p = Math.min(1, v.currentTime / d), r = (v.playbackRate || 1) / (d * 1000), total = 280 + (1 - p) / r;
    if (run) run.cancel(); put(p); // the same target for the transition a class change may start alongside (it wins for those 280 ms)
    run = fill.animate([{ transform: `scaleX(${cur})` }, { transform: `scaleX(${p})`, offset: 280 / total }, { transform: 'scaleX(1)' }], { duration: total, easing: 'linear', fill: 'forwards' });
    from = cur; p0 = p; t0 = t; rate = r;
  };
  v.addEventListener('playing', aim);
  // On course, nothing to do; the clip looped, jumped or fell half a second out of step: aim again.
  v.addEventListener('timeupdate', () => { if (!run || Math.abs(v.currentTime - (p0 + (performance.now() - t0) * rate) * v.duration) > 0.5) aim(); });
  v.addEventListener('pause', () => park(run ? shown(performance.now() - t0) : still));
  v.addEventListener('waiting', () => park(1)); v.addEventListener('error', () => park(0));
  bars.set(card, () => park(1));
}
export function play(card) {
  if (now === card) return; stop(); const v = video(card); now = card; card.classList.add('is-on'); stand(card.querySelector('[data-shape]'), true); if (!v) return;
  card.classList.add('is-loading'); const b = bars.get(card); if (b) b(); const p = v.play(); if (p) p.catch(() => { card.classList.remove('is-loading'); });
}
export function stop(card = now) {
  if (!card) return; const v = card.querySelector('video'); if (v) v.pause(); card.classList.remove('is-on', 'is-playing', 'is-loading'); stand(card.querySelector('[data-shape]'), false); if (now === card) now = null;
}
/** While a dialog or a full preview is open, the cards behind it rest. */
export function rest(on) { hold = on; if (on) stop(); else choose(); }

/** The card nearest to where the eye rests: the middle of the screen, or of the row that is swiped. */
function choose() {
  if (hold || !auto || !touch()) return; let best = null, d0 = Infinity; const ex = innerWidth / 2, ey = innerHeight * 0.46;
  for (const [card, part] of seen) { if (part < 0.6) continue; const r = card.querySelector('[data-shape]').getBoundingClientRect(), d = Math.hypot((r.left + r.width / 2 - ex) * 1.15, r.top + r.height / 2 - ey); if (d < d0) { d0 = d; best = card; } }
  if (best && d0 < Math.max(innerWidth * 0.62, innerHeight * 0.42)) play(best); else if (now && (seen.get(now) || 0) < 0.35) stop();
}
const soon = (ms = 170) => { clearTimeout(timer); timer = setTimeout(choose, ms); };
const io = new IntersectionObserver((es) => { es.forEach((e) => { const c = e.target.closest('.tc'); seen.set(c, e.intersectionRatio); if (e.intersectionRatio < 0.3 && c === now) stop(); }); soon(); }, { threshold: [0, 0.3, 0.6, 0.85] });

export function wireCards(root = document) {
  root.querySelectorAll('.tc').forEach((card) => {
    if (cards.has(card)) return; cards.add(card); const face = card.querySelector('[data-shape]'); io.observe(face); let t;
    card.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'mouse' || hold || prefersReducedMotion()) return; clearTimeout(t); t = setTimeout(() => play(card), 110); });
    card.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'mouse') return; clearTimeout(t); if (now === card) stop(); const m = card.querySelector('.tc-media'); m.style.setProperty('--rx', '0deg'); m.style.setProperty('--ry', '0deg'); });
    card.addEventListener('focusin', () => { if (!touch() && auto && card.matches(':focus-within:has(:focus-visible)')) play(card); }); card.addEventListener('focusout', (e) => { if (!touch() && now === card && !card.contains(e.relatedTarget)) stop(); });
    if (!lowPower() && !prefersReducedMotion()) card.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const m = card.querySelector('.tc-media'), r = m.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; m.style.setProperty('--ry', ((x - 0.5) * 9).toFixed(2) + 'deg'); m.style.setProperty('--rx', ((0.5 - y) * 7).toFixed(2) + 'deg'); m.style.setProperty('--gx', (x * 100).toFixed(1) + '%'); m.style.setProperty('--gy', (y * 100).toFixed(1) + '%'); });
  });
  soon(300);
}
addEventListener('scroll', () => soon(), { passive: true }); addEventListener('resize', () => soon(300)); document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else soon(400); });
/** A row that is swiped sideways chooses again when it comes to rest. */
export function wireRow(row) { row.addEventListener('scroll', () => soon(140), { passive: true }); }
