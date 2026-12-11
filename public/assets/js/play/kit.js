// The toolkit of the Fun pages (js/play/*): scenes and their transitions, words that rise, bursts and drifts of petals,
// confetti and hearts, the button that runs away, sounds made on the spot, a stories reel, and the answer sent to the
// creator. Everything moves with transform and opacity (Web Animations or CSS keyframes); nothing draws every frame
// while the page rests.
import { h, uid, prefersReducedMotion, lowPower } from '../lib/dom.js';
import { music } from '../renderer/audio.js';

export const EASE = { out: 'cubic-bezier(.16,1,.3,1)', in: 'cubic-bezier(.7,0,.84,0)', io: 'cubic-bezier(.65,0,.35,1)', spring: 'cubic-bezier(.34,1.56,.64,1)', snap: 'cubic-bezier(.2,.9,.1,1)' };
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const calm = () => prefersReducedMotion() || document.documentElement.classList.contains('simple');
export const thin = () => calm() || lowPower();
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Resolves on the next click of el. */
export const tap = (el) => new Promise((r) => el.addEventListener('click', r, { once: true }));
/** Where an element's middle is, in px inside the stage (for bursts and iris transitions). */
export function centre(el, stage) { const b = el.getBoundingClientRect(), a = stage.el.getBoundingClientRect(); return [b.left - a.left + b.width / 2, b.top - a.top + b.height / 2]; }

/** One Web Animation; resolves when it ends (also when it is cancelled). */
export function anim(el, frames, opts = {}) {
  if (!el || !el.animate) return Promise.resolve(null);
  const a = el.animate(frames, { duration: 700, easing: EASE.out, fill: 'both', ...opts });
  return a.finished.then(() => a, () => a);
}

/** Text in rising words: <span class="w"><span>word</span></span>, revealed by rise(). */
export function words(text, tag = 'span', cls = '') {
  const el = h(`${tag}.kw${cls ? '.' + cls : ''}`);
  String(text).split(/(\s+)/).forEach((part) => { if (!part) return; if (/^\s+$/.test(part)) el.append(' '); else el.append(h('span.w', {}, h('span', { text: part }))); });
  return el;
}
export function rise(el, { delay = 0, stagger = 70, dur = 900, from = '110%' } = {}) {
  const parts = [...el.querySelectorAll('.w > span')];
  if (calm()) return Promise.all(parts.map((p, i) => anim(p, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: delay + i * 30 })));
  return Promise.all(parts.map((p, i) => anim(p, [{ transform: `translateY(${from}) rotate(4deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: dur, delay: delay + i * stagger })));
}
export const fadeIn = (el, { delay = 0, dur = 700, y = 18, scale = 1 } = {}) => anim(el, [{ opacity: 0, transform: `translateY(${calm() ? 0 : y}px) scale(${calm() ? 1 : scale})` }, { opacity: 1, transform: 'none' }], { duration: dur, delay });
export const fadeOut = (el, { delay = 0, dur = 400, y = -12 } = {}) => anim(el, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateY(${calm() ? 0 : y}px)` }], { duration: dur, delay, easing: EASE.in });

/** Shrinks a line until it fits its box (long names). */
export function fit(el, min = 0.45) {
  el.style.setProperty('--fit', 1);
  const box = el.parentElement; if (!box) return;
  const w = box.clientWidth, sw = el.scrollWidth;
  if (w > 0 && sw > w) el.style.setProperty('--fit', Math.max(min, (w / sw) * 0.98).toFixed(3));
}

/** The scenes of one page: one at a time, each arriving in its own way. */
export class Stage {
  constructor(el) { this.el = el; this.now = null; this.gen = 0; }
  scene(cls = '') { const el = h(`section.pl-scene${cls ? '.' + cls : ''}`, { 'aria-live': 'polite' }); el.plGen = this.gen; return el; }
  /** how: fade | up | zoom | iris | flash | wipe. at: [x, y] in px inside the stage, for iris. */
  async show(next, { how = 'fade', at = null, dur = 760 } = {}) {
    if (next.plGen !== undefined && next.plGen !== this.gen) return new Promise(() => {}); // a run that was replaced stops here
    const prev = this.now; this.now = next; this.el.append(next);
    if (calm()) how = 'fade';
    const r = this.el.getBoundingClientRect(), x = at ? at[0] : r.width / 2, y = at ? at[1] : r.height / 2;
    const out = prev ? (how === 'zoom' ? anim(prev, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.12)' }], { duration: dur, easing: EASE.io })
      : how === 'up' ? anim(prev, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-14%) scale(.96)' }], { duration: dur, easing: EASE.io })
        : anim(prev, [{ opacity: 1 }, { opacity: 0 }], { duration: Math.min(dur, 520), delay: how === 'iris' || how === 'wipe' ? dur * 0.6 : 0 })) : Promise.resolve();
    let inn;
    if (how === 'iris') inn = anim(next, [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y)) + 20}px at ${x}px ${y}px)` }], { duration: dur * 1.1, easing: EASE.io });
    else if (how === 'wipe') inn = anim(next, [{ clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: dur, easing: EASE.io });
    else if (how === 'up') inn = anim(next, [{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: dur, easing: EASE.out });
    else if (how === 'zoom') inn = anim(next, [{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: dur, easing: EASE.out });
    else if (how === 'flash') { const f = h('i.pl-flash'); this.el.append(f); anim(f, [{ opacity: 0 }, { opacity: 1, offset: 0.18 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' }).then(() => f.remove()); inn = anim(next, [{ opacity: 0, transform: 'scale(1.06)' }, { opacity: 1, transform: 'none' }], { duration: dur, delay: 120 }); }
    else inn = anim(next, [{ opacity: 0 }, { opacity: 1 }], { duration: dur });
    await Promise.all([out, inn]);
    if (prev && prev !== this.now) prev.remove();
    next.getAnimations().forEach((a) => a.cancel()); // its last frame is its own look
    return next;
  }
  clear() { this.gen++; this.el.replaceChildren(); this.now = null; }
}

// ── Particles ───────────────────────────────────────────────────────────────────────────────────────────────────────
const SHAPES = {
  petal: (c) => h('i.pt.pt-petal', { style: { '--c': c } }),
  heart: (c) => h('i.pt.pt-heart', { style: { '--c': c } }),
  confetti: (c) => h('i.pt.pt-confetti', { style: { '--c': c } }),
  spark: (c) => h('i.pt.pt-spark', { style: { '--c': c } }),
  popcorn: () => h('i.pt.pt-popcorn'),
  star: (c) => h('i.pt.pt-star', { style: { '--c': c } }),
};
/** A burst from (x, y): every piece flies out and falls, then leaves. */
export function burst(layer, x, y, { kind = 'confetti', n = 28, colors = ['#ff5a5f', '#ffc531', '#ffffff'], power = 1, up = 1, gravity = 1, size = 1 } = {}) {
  if (!layer) return; const count = Math.round(n * (thin() ? 0.4 : 1));
  for (let i = 0; i < count; i++) {
    const el = SHAPES[kind](pick(colors)); el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.setProperty('--s', (rnd(0.7, 1.3) * size).toFixed(2)); layer.append(el);
    const a = up > 0 ? rnd(-Math.PI * 0.94, -Math.PI * 0.06) : rnd(0, Math.PI * 2), v = rnd(180, 520) * power, vx = Math.cos(a) * v, vy = Math.sin(a) * v * Math.abs(up || 1), g = 900 * gravity, T = rnd(1.1, 1.9), spin = rnd(-540, 540);
    const frames = []; for (let k = 0; k <= 6; k++) { const t = (T * k) / 6; frames.push({ transform: `translate(${(vx * t).toFixed(1)}px, ${(vy * t + 0.5 * g * t * t).toFixed(1)}px) rotate(${(spin * k / 6).toFixed(0)}deg) scale(var(--s))`, opacity: k < 4 ? 1 : 1 - (k - 3) / 3 }); }
    el.animate(frames, { duration: T * 1000, easing: 'linear', fill: 'both' }).finished.then(() => el.remove(), () => el.remove());
  }
}
/** Pieces drifting down for as long as the scene stays (CSS keyframes, on the compositor). @returns stop() */
export function drift(layer, { kind = 'petal', n = 14, colors = ['#e4472d'], speed = 1 } = {}) {
  if (!layer) return () => {}; const count = Math.round(n * (thin() ? 0.45 : 1)), els = [];
  for (let i = 0; i < count; i++) {
    const d = rnd(7, 13) / speed, el = h('i.pl-drift', { style: { left: rnd(-4, 100) + '%', animationDuration: d + 's', animationDelay: -rnd(0, d) + 's' } }, SHAPES[kind](pick(colors)));
    el.firstChild.style.setProperty('--s', rnd(0.6, 1.25).toFixed(2)); el.firstChild.style.animationDuration = rnd(2.4, 4.2) + 's';
    layer.append(el); els.push(el);
  }
  return () => els.forEach((el) => anim(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 600 }).then(() => el.remove()));
}

export const buzz = (p = 12) => { try { if (navigator.vibrate && !calm()) navigator.vibrate(p); } catch { /* not allowed */ } };

// ── Sound: short effects made on the spot (no files), heard only while the guest has the sound on ─────────────────────
class Sfx {
  constructor() { this.ctx = null; this.out = null; this.noiseBuf = null; this.loops = new Map(); }
  wake() {
    try {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        const comp = this.ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(this.ctx.destination);
        this.out = this.ctx.createGain(); this.out.gain.value = 0.55; this.out.connect(comp);
        const len = this.ctx.sampleRate * 2, b = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = b;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch { this.ctx = null; }
  }
  get ok() { return !!this.ctx && !music.muted && !document.hidden; }
  env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  tone(type, f0, f1, dur, vol = 0.3, at = 0) {
    if (!this.ok) return; const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    this.env(g, t, 0.005, vol, dur); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + dur + 0.05);
  }
  noise(dur, { type = 'bandpass', f0 = 1200, f1 = f0, q = 1, vol = 0.3, at = 0, attack = 0.004 } = {}) {
    if (!this.ok) return; const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, attack, vol, dur); s.connect(f); f.connect(g); g.connect(this.out); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  pop() { this.tone('sine', 680, 140, 0.09, 0.35); this.noise(0.03, { f0: 3000, vol: 0.12 }); }
  zip() { this.tone('triangle', 380, 1500, 0.14, 0.16); this.noise(0.16, { f0: 900, f1: 4000, vol: 0.08 }); }
  whoosh() { this.noise(0.32, { f0: 320, f1: 2400, q: 0.8, vol: 0.22, attack: 0.06 }); }
  chime() { [1318.5, 1975.5, 2637].forEach((f, i) => this.tone('sine', f, f, 1.4 - i * 0.2, 0.12, i * 0.07)); }
  sparkle() { for (let i = 0; i < 7; i++) this.tone('sine', rnd(2200, 4200), rnd(2200, 4200), 0.18, 0.05, i * rnd(0.03, 0.07)); }
  tick(at = 0) { this.noise(0.012, { type: 'highpass', f0: 2500, vol: 0.25, at }); this.tone('square', 1800, 1800, 0.01, 0.03, at); }
  key() { this.noise(0.018, { f0: rnd(1700, 2800), q: 3, vol: 0.16 }); this.tone('square', 140, 90, 0.02, 0.03); }
  sad() { [[392, 0.3], [370, 0.3], [349, 0.3], [330, 0.75]].forEach(([f, d], i) => this.tone('triangle', f, i === 3 ? f * 0.94 : f * 0.995, d, 0.16, i * 0.28)); }
  whistle() { this.tone('sine', 2100, 2600, 0.12, 0.14); this.tone('sine', 2600, 2000, 0.35, 0.14, 0.13); }
  whiff() { this.noise(0.12, { f0: 700, f1: 2600, q: 1.4, vol: 0.18, attack: 0.02 }); }
  boo() { this.tone('sawtooth', 180, 120, 0.4, 0.05); this.noise(0.4, { f0: 500, q: 0.7, vol: 0.12, attack: 0.08 }); }
  ding() { this.tone('sine', 1760, 1760, 0.6, 0.12); this.tone('sine', 2637, 2637, 0.4, 0.06, 0.02); }
  beep() { this.tone('sine', 1000, 1000, 0.14, 0.18); }
  punch(big = false) { this.tone('sine', big ? 160 : 130, 45, big ? 0.22 : 0.14, big ? 0.7 : 0.5); this.noise(big ? 0.12 : 0.07, { type: 'lowpass', f0: big ? 1800 : 1200, vol: big ? 0.45 : 0.32 }); }
  thud() { this.tone('sine', 90, 40, 0.25, 0.6); this.noise(0.1, { type: 'lowpass', f0: 600, vol: 0.3 }); }
  bell(times = 2) { for (let k = 0; k < times; k++) [[523, 1], [1310, 0.5], [2190, 0.32], [3180, 0.18]].forEach(([f, v]) => this.tone('sine', f, f * 0.998, 1.6, 0.16 * v, k * 0.32)); }
  clap() { this.noise(0.05, { f0: 2400, q: 1.2, vol: 0.45 }); this.tone('triangle', 720, 380, 0.06, 0.22); }
  rip() { for (let i = 0; i < 9; i++) this.noise(0.05, { f0: rnd(1400, 4200), q: 2, vol: rnd(0.08, 0.2), at: i * 0.035 }); }
  stamp() { this.thud(); this.noise(0.05, { f0: 2000, vol: 0.12, at: 0.02 }); }
  kiss() { this.noise(0.09, { f0: 1500, f1: 700, q: 4, vol: 0.35 }); this.tone('sine', 900, 1500, 0.08, 0.12, 0.06); }
  popcorn(n = 8) { for (let i = 0; i < n; i++) { const at = rnd(0, 1.1); this.tone('sine', rnd(500, 900), 160, 0.06, 0.18, at); this.noise(0.02, { f0: 3200, vol: 0.08, at }); } }
  cheer() { this.noise(1.8, { f0: 900, f1: 1400, q: 0.6, vol: 0.2, attack: 0.25 }); this.noise(1.4, { f0: 2600, f1: 1800, q: 0.9, vol: 0.08, attack: 0.3 }); for (let i = 0; i < 3; i++) this.tone('sine', rnd(1800, 2400), rnd(2600, 3200), 0.35, 0.04, rnd(0.1, 0.9)); }
  /** A bed of sound (crowd, projector) that runs until stopped. */
  loop(name, { f0 = 700, q = 0.5, vol = 0.06, trem = 0 } = {}) {
    if (!this.ok || this.loops.has(name)) return; const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = f0; f.Q.value = q; g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(vol, c.currentTime + 0.8);
    s.connect(f); f.connect(g);
    if (trem) { const lfo = c.createOscillator(), lg = c.createGain(), tg = c.createGain(); lfo.frequency.value = trem; lg.gain.value = 0.5; tg.gain.value = 0.5; lfo.connect(lg); lg.connect(tg.gain); g.connect(tg); tg.connect(this.out); lfo.start(); this.loops.set(name, { s, g, lfo }); }
    else { g.connect(this.out); this.loops.set(name, { s, g }); }
    s.start();
  }
  stop(name) { const l = this.loops.get(name); if (!l || !this.ctx) return; this.loops.delete(name); const t = this.ctx.currentTime; l.g.gain.cancelScheduledValues(t); l.g.gain.setValueAtTime(Math.max(0.0001, l.g.gain.value), t); l.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6); l.s.stop(t + 0.7); if (l.lfo) l.lfo.stop(t + 0.7); }
  stopAll() { [...this.loops.keys()].forEach((k) => this.stop(k)); }
}
export const sfx = new Sfx();

// ── The button that runs away ───────────────────────────────────────────────────────────────────────────────────────
/**
 * btn flees from the finger (a tap anywhere on it, or near it) and from the mouse, inside `area`, never over `avoid`.
 * Each escape changes its words (lines); after lines.length escapes it gives up: onTired() decides what it becomes.
 */
export function runaway(btn, area, { avoid = null, lines = [], onDodge = () => {}, onTired = () => {}, margin = 14 } = {}) {
  let n = 0, tired = false, lastDodge = 0, placed = false;
  const box = () => area.getBoundingClientRect();
  const place = () => { // from its spot in the row to free roaming, without a jump
    if (placed) return; placed = true; const a = box(), b = btn.getBoundingClientRect();
    btn.style.position = 'absolute'; btn.style.left = '0'; btn.style.top = '0'; btn.style.margin = '0'; btn.style.width = b.width + 'px';
    btn.style.transform = `translate(${b.left - a.left}px, ${b.top - a.top}px)`; btn.dataset.x = b.left - a.left; btn.dataset.y = b.top - a.top; area.append(btn);
  };
  const flee = (px, py) => {
    if (tired) return; const now = performance.now(); if (now - lastDodge < 160) return; lastDodge = now;
    place(); const a = box(), bw = btn.offsetWidth, bh = btn.offsetHeight, av = avoid ? avoid.getBoundingClientRect() : null;
    let best = null, bestScore = -1;
    for (let i = 0; i < 24; i++) { // the free spot farthest from the finger, away from the "yes" button
      const x = rnd(margin, a.width - bw - margin), y = rnd(margin + a.height * 0.12, a.height - bh - margin), cx = a.left + x + bw / 2, cy = a.top + y + bh / 2;
      const over = av && cx + bw / 2 > av.left - 12 && cx - bw / 2 < av.right + 12 && cy + bh / 2 > av.top - 12 && cy - bh / 2 < av.bottom + 12;
      const score = Math.hypot(cx - px, cy - py) - (over ? 9999 : 0); if (score > bestScore) { bestScore = score; best = [x, y]; }
    }
    const [x0, y0] = [+btn.dataset.x || 0, +btn.dataset.y || 0], [x, y] = best, tilt = rnd(-10, 10);
    btn.dataset.x = x; btn.dataset.y = y;
    anim(btn, [{ transform: `translate(${x0}px, ${y0}px)` }, { transform: `translate(${x}px, ${y}px) rotate(${tilt}deg)` }], { duration: calm() ? 1 : 330, easing: EASE.spring });
    n++; sfx.zip(); buzz(8);
    const label = btn.querySelector('span') || btn;
    if (n < lines.length + 1) { if (lines[n - 1]) label.textContent = lines[n - 1]; onDodge(n); }
    if (n >= lines.length + 1) { tired = true; onTired(n - 1, btn); }
  };
  const near = (e) => { if (e.pointerType !== 'mouse' || tired) return; const b = btn.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2; if (Math.hypot(e.clientX - cx, e.clientY - cy) < Math.max(b.width, b.height) * 0.75) flee(e.clientX, e.clientY); };
  const down = (e) => { if (tired) return; e.preventDefault(); flee(e.clientX, e.clientY); };
  const key = (e) => { if (tired) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const b = btn.getBoundingClientRect(); flee(b.left + b.width / 2, b.top + b.height / 2); } };
  const click = (e) => { if (!tired) { e.preventDefault(); e.stopImmediatePropagation(); } };
  area.addEventListener('pointermove', near); btn.addEventListener('pointerdown', down); btn.addEventListener('keydown', key); btn.addEventListener('click', click, true);
  return { get count() { return n; }, stop() { tired = true; area.removeEventListener('pointermove', near); btn.removeEventListener('pointerdown', down); btn.removeEventListener('keydown', key); btn.removeEventListener('click', click, true); } };
}

// ── Stories: videos and photos one after the other, tap to go on ──────────────────────────────────────────────────────
/**
 * items: [{type: 'video'|'image'|'title', src, srcset, poster, text, sub}]. Returns the element; play() starts it and
 * resolves when the last one ends (or the guest taps through).
 */
export function stories(items, { cls = '', imageMs = 4200, titleMs = 2200, label = 'Our moments' } = {}) {
  const bars = h('div.st-bars', {}, ...items.map(() => h('i', {}, h('b')))), track = h('div.st-track'), el = h(`div.pl-stories${cls ? '.' + cls : ''}`, { role: 'region', 'aria-label': label }, track, bars,
    h('button.st-prev', { type: 'button', 'aria-label': 'Back' }), h('button.st-next', { type: 'button', 'aria-label': 'Next' }));
  const slides = items.map((it) => {
    if (it.type === 'video') { const v = h('video', { src: it.src, poster: it.poster || null, playsinline: true, preload: 'metadata', 'aria-label': it.alt || 'Video' }); v.muted = true; return h('div.st-slide.vid', {}, v); }
    if (it.type === 'title') return h('div.st-slide.title', {}, h('p', { text: it.text }), it.sub ? h('small', { text: it.sub }) : null);
    return h('div.st-slide.img', {}, h('img', { src: it.src, srcset: it.srcset || null, sizes: '100vw', alt: it.alt || '', decoding: 'async' }));
  });
  track.append(...slides);
  let i = -1, timer = 0, done, fill = null, paused = false;
  const finish = () => { clearTimeout(timer); if (done) { done(); done = null; } };
  const go = (k) => {
    clearTimeout(timer); if (fill) fill.cancel();
    if (k >= slides.length) return finish(); i = Math.max(0, k);
    slides.forEach((s, j) => { s.classList.toggle('on', j === i); const v = s.querySelector('video'); if (v && j !== i) { v.pause(); } });
    [...bars.children].forEach((b, j) => { b.firstChild.style.transform = j < i ? 'scaleX(1)' : 'scaleX(0)'; });
    const s = slides[i], v = s.querySelector('video'), it = items[i];
    const run = (ms) => { fill = bars.children[i].firstChild.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: ms, easing: 'linear', fill: 'forwards' }); timer = setTimeout(() => go(i + 1), ms); };
    if (v) { v.currentTime = 0; const p = v.play(); const ms = Math.min(9000, (isFinite(v.duration) && v.duration > 0 ? v.duration * 1000 : 8000)); if (p && p.catch) p.catch(() => {}); run(ms); }
    else run(it.type === 'title' ? titleMs : imageMs);
    const nx = slides[i + 1] && slides[i + 1].querySelector('video'); if (nx) nx.preload = 'auto';
  };
  const hold = (on) => { paused = on; const v = slides[i] && slides[i].querySelector('video'); if (fill) on ? fill.pause() : fill.play(); if (v) on ? v.pause() : v.play().catch(() => {}); if (on) clearTimeout(timer); else if (fill) timer = setTimeout(() => go(i + 1), (fill.effect.getTiming().duration || 0) - (fill.currentTime || 0)); };
  el.querySelector('.st-next').addEventListener('click', () => { if (!paused) go(i + 1); });
  el.querySelector('.st-prev').addEventListener('click', () => { if (!paused) go(i - 1); });
  let pressT = 0; el.addEventListener('pointerdown', () => { pressT = setTimeout(() => hold(true), 260); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => el.addEventListener(t, () => { clearTimeout(pressT); if (paused) setTimeout(() => hold(false), 0); }));
  el.play = () => new Promise((r) => { done = r; go(0); });
  el.stop = () => { clearTimeout(timer); slides.forEach((s) => { const v = s.querySelector('video'); if (v) v.pause(); }); };
  return el;
}

// ── The page and its people ───────────────────────────────────────────────────────────────────────────────────────────
/**
 * The two people of a Fun page: "me" made it and sends it, "you" opens it (myName, yourName, myPhotos, yourPhotos).
 * A page made before 11 December 2026 named her and him and said which of them sent it: it reads the same way.
 */
export function meYou(f = {}) {
  if ('myName' in f || !('herName' in f || 'hisName' in f || 'sender' in f)) return f;
  const she = f.sender === 'her', out = { ...f };
  out.myName = (she ? f.herName : f.hisName) || ''; out.yourName = (she ? f.hisName : f.herName) || '';
  out.myPhotos = (she ? f.herPhotos : f.hisPhotos) || []; out.yourPhotos = (she ? f.hisPhotos : f.herPhotos) || [];
  return out;
}

/** What a game needs: names, photos and videos of the draft, its words with their defaults, and where answers go. */
export function context(payload, { mode = 'guest', answerUrl = '', token = '' } = {}) {
  const T = payload.template, D = payload.draft, M = payload.media || { stock: {}, uploads: {} }, F = meYou(D.fields);
  const field = (id) => (T.fields || []).find((f) => f.id === id) || {};
  const text = (id) => { const v = D.fields[id]; return typeof v === 'string' && v.trim() !== '' ? v.trim() : String(field(id).default ?? ''); };
  const item = (v) => (!v || v.source === 'none' ? null : v.source === 'stock' ? M.stock[v.id] : M.uploads[v.id]) || null;
  const photos = (id) => (Array.isArray(F[id]) ? F[id] : []).map((v) => { const m = item(v); return m && m.url ? { src: m.url, srcset: m.srcset || null, focal: v.focal || [0.5, 0.5] } : null; }).filter(Boolean);
  const me = String(F.myName || '').trim() || 'Me', you = String(F.yourName || '').trim() || 'You';
  const send = (() => { const key = uid(20); return async (answers) => { if (mode !== 'guest' || !answerUrl) return; try { await fetch(answerUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ token, game: T.play.game, submitKey: key, answers }) }); } catch { /* offline: the game goes on */ } }; })();
  const pics = { me: photos('myPhotos'), you: photos('yourPhotos') };
  const clips = (ids) => ids.map((id) => [D.fields[id] || {}, item(D.fields[id])]).filter(([, m]) => m && m.url && m.kind !== 'image')
    .map(([v, m]) => ({ type: 'video', src: m.url + (v.start > 0 ? '#t=' + v.start : ''), poster: m.poster || null })); // #t=: from where the creator chose
  return {
    T, D, M, mode, game: T.play.game, text, send, art: (p) => T.art.base + p,
    me, you, from: me, to: you, pics, fromPics: pics.me, toPics: pics.you,
    videos: clips(['video1', 'video2', 'video3']),
    surprise: D.sections && D.sections.surprise === true ? clips(['clip1', 'clip2', 'clip3']) : [], // played the moment the cover is tapped (mount.js)
    // The reel of their photos and videos at the end is a Premium extra the creator turns on (section "reel"). Without it
    // a game goes from its last scene straight to its last words.
    reel: !!(D.sections && D.sections.reel === true),
  };
}

/** <img> of a person's photo, focal point kept. */
export function photo(p, cls = '', alt = '') {
  if (!p) return h(`div.pl-ph${cls ? '.' + cls : ''}.pl-noph`);
  return h(`div.pl-ph${cls ? '.' + cls : ''}`, {}, h('img', { src: p.src, srcset: p.srcset, sizes: '(min-aspect-ratio: 1/1) 40vw, 90vw', alt, decoding: 'async', draggable: 'false', style: { objectPosition: `${(p.focal[0] * 100).toFixed(1)}% ${(p.focal[1] * 100).toFixed(1)}%` } }));
}
