// Videos in the pages: they play by themselves while they are in view and stop when they are not, so only one thing at a time
// keeps a phone busy. If the guest has sound on and the video has any, it is heard and the music steps back for it; where the
// browser does not allow that without a tap, a small "Tap for sound" appears on the video.
import { h } from '../lib/dom.js';
import { music } from './audio.js';

const speaks = (v) => !!(v.mozHasAudio || (v.webkitAudioDecodedByteCount || 0) > 0 || (v.audioTracks && v.audioTracks.length));

/** Looks after every video under host; returns a function that lets go of them. canSound(): has the guest opened the page with sound on? auto: false for Simple view and less motion, where people press play themselves. */
export function films(host, { root = null, canSound = () => false, auto = true } = {}) {
  if (!auto) { const all = [...host.querySelectorAll('video')], duck = () => music.duck(all.some((v) => !v.paused && !v.muted)); all.forEach((v) => { v.controls = true; ['play', 'pause', 'volumechange'].forEach((t) => v.addEventListener(t, duck)); }); return () => all.forEach((v) => v.pause()); }
  let talking = null; const ask = new Map(), wish = new WeakMap();
  const quiet = (v) => { const b = ask.get(v); if (b) { b.remove(); ask.delete(v); } }, hear = (v) => { talking = v; music.duck(true); quiet(v); };
  const offer = (v) => { if (ask.has(v)) return; const b = h('button.g-hear', { type: 'button', onclick: (e) => { e.preventDefault(); wish.set(v, true); v.muted = false; v.play().catch(() => {}); hear(v); } }, 'Tap for sound'); ask.set(v, b); (v.closest('.stage') || v.parentElement).append(b); };
  const start = async (v) => {
    v._in = true; if (!v.paused) return; const loud = wish.get(v) || canSound(); v.muted = !loud;
    try { await v.play(); } catch { if (v.muted) return; v.muted = true; try { await v.play(); } catch { return; } }
    setTimeout(() => { if (v.paused || !v._in) return; if (!speaks(v)) { v.muted = true; return; } if (v.muted) offer(v); else hear(v); }, 450);
  };
  const stop = (v) => { v._in = false; v.pause(); if (talking === v) { talking = null; music.duck(false); } };
  const own = [...host.querySelectorAll('video')].filter((v) => !v.closest('.stage')); own.forEach((v) => { v.removeAttribute('controls'); v.removeAttribute('autoplay'); v.muted = true; });
  const near = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.preload = 'auto'; near.unobserve(e.target); } }), { root, rootMargin: '60% 0px' }), io = new IntersectionObserver((es) => es.forEach((e) => (e.intersectionRatio > 0.42 ? start(e.target) : stop(e.target))), { root, threshold: [0, 0.2, 0.43, 0.7] }); own.forEach((v) => { near.observe(v); io.observe(v); });
  const into = (e) => start(e.target), out = (e) => stop(e.target), hide = () => { if (document.hidden) own.concat(talking || []).forEach((v) => v.pause()); else own.forEach((v) => v._in && v.play().catch(() => {})); };
  host.addEventListener('lc-in', into); host.addEventListener('lc-out', out); document.addEventListener('visibilitychange', hide);
  return () => { near.disconnect(); io.disconnect(); host.removeEventListener('lc-in', into); host.removeEventListener('lc-out', out); document.removeEventListener('visibilitychange', hide); own.forEach((v) => v.pause()); if (talking) { talking.pause(); music.duck(false); } ask.forEach((b) => b.remove()); };
}
