// Home: the film in the hero (the card leans out of its frame), your name on it as you type, the link that types itself.
import { $, on, h, debounce, prefersReducedMotion, saveData, lowPower, sleep } from './lib/dom.js';
import { roundPoly } from './lib/shape.js';
import { quadMatrix, under } from './renderer/quad.js';
import { wireQuick } from './quick.js';

/* ── hero ── */
const art = $('[data-hero]');
if (art) {
  const scene = $('.hero-scene', art), words = $('[data-words]', art), ink = $('[data-ink]', art), aside = $('[data-aside]', art), still = $('.hero-still', art), src = (still.currentSrc || still.src).replace(/still--.*$/, '');
  let d = null, v = null, shown = -1, playing = false;
  const px = (q) => { const W = scene.clientWidth, H = scene.clientHeight; return q.map((n, i) => n * (i % 2 ? H : W)); };
  const put = (el, q) => { el.hidden = !q; if (q) el.style.transform = quadMatrix(el.offsetWidth, el.offsetHeight, px(q)); };
  /** The room is cut to its frame; the glass card is not, so it leans out over the edge. */
  const cut = (i) => {
    const W = scene.clientWidth, H = scene.clientHeight, f = art.getBoundingClientRect(), s = scene.getBoundingClientRect(), x = f.left - s.left, y = f.top - s.top, low = Math.min(H, y + f.height), r = Math.min(30, f.width * 0.035), q = d.faces.frame && d.faces.frame[i];
    const room = roundPoly([[x, y, r], [x + f.width, y, r], [x + f.width, low, r], [x, low, r]]), card = q ? roundPoly([0, 1, 2, 3].map((k) => [q[k * 2] * W, q[k * 2 + 1] * H, W * 0.032])) : '';
    scene.style.setProperty('--hero', `path("${room}${card}")`);
  };
  const draw = (i) => { shown = i; put(words, d.faces.settled[i]); ink.style.clipPath = d.mask && d.mask[i] ? under(d.mask[i]) : ''; if (d.faces.aside) put(aside, d.faces.aside[i]); cut(i); };
  const ready = fetch(src + 'film--landscape.json').then((r) => r.json()).then((j) => { d = j; draw(d.frames - 1); addEventListener('resize', debounce(() => draw(shown), 60)); }).catch(() => {});
  const run = () => {
    if (playing || !d) return; playing = true;
    if (!v) { v = h('video', { playsinline: true, preload: 'auto', 'aria-hidden': 'true', tabindex: '-1', class: 'off', src: src + `film--landscape--${art.dataset.w}.mp4` }); v.muted = true; still.parentElement.after(v); }
    const end = () => { playing = false; draw(d.frames - 1); v.classList.add('off'); };
    const next = v.requestVideoFrameCallback ? () => v.requestVideoFrameCallback(f) : () => requestAnimationFrame(() => f());
    function f(now, m) { if (!playing) return; v.classList.remove('off'); draw(Math.min(d.frames - 1, Math.round((m ? m.mediaTime : v.currentTime) * d.fps))); next(); }
    v.onended = end; v.onerror = end; v.currentTime = 0; next(); const p = v.play(); if (p) p.catch(end);
  };
  // It plays once, like an entrance, so also with "reduce motion" (that only rests what would move forever). Data Saver: on a tap.
  if (!saveData()) {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); ready.then(() => sleep(lowPower() ? 1600 : 500)).then(run); } }, { threshold: 0.4 });
    io.observe(art); on(scene, 'click', run);
  } else on(scene, 'click', run);
}
wireQuick((names) => { const from = $('[data-from]'); if (from) from.textContent = names.sender || 'Alex'; });

/* ── the address that types itself ── */
const url = $('[data-url]');
if (url && !prefersReducedMotion()) {
  const all = ['wedding.lorcove.com/jeo-&-ghelee/invitation', 'christening.lorcove.com/baby-mika/invitation', 'birthday.lorcove.com/from-alex/greeting', 'christmas.lorcove.com/from-lola-remy/greeting']; let go = false;
  new IntersectionObserver((es) => { go = es[0].isIntersecting; }).observe(url); url.parentElement.classList.add('type');
  // The caret is a real element after the text, so it blinks on the compositor (as a ::after, the page drew ~12 frames a second
  // for it); only the text node's letters change, so typing no longer inserts nodes that restyle the whole section (:has()).
  const text = document.createTextNode(url.textContent); url.replaceChildren(text, h('i.caret', { 'aria-hidden': 'true' }));
  (async () => {
    for (let i = 1; ; i++) {
      await sleep(2600); while (!go || document.hidden) await sleep(400);
      const old = text.data, next = all[i % all.length];
      for (let k = old.length; k >= 0; k -= 2) { text.data = old.slice(0, k); await sleep(11); }
      for (let k = 1; k <= next.length; k++) { text.data = next.slice(0, k); await sleep(22); }
    }
  })();
}
