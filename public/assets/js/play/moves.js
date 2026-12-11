// Moves shared by Treat Ko!, Sorry Na, Kilig Scanner and Basahan Kita: scene changes of their own (a cut with any two
// motions, a wipe that carries a piece along its edge), letters that fall off, typing, counting, press-and-hold, things
// flung from a point, and more sounds made on the spot. Same rules as kit.js: transform and opacity (short clip-path
// moves at most); nothing runs while the page rests, and every endless loop lives on a real element, never inside an SVG.
import { h } from '../lib/dom.js';
import { anim, sfx, calm, thin, wait, rnd, EASE } from './kit.js';

/** A scene that belongs to a run which was replaced (Play again) stops here: nothing after it happens. */
const stale = (stage, next) => next.plGen !== undefined && next.plGen !== stage.gen;

/**
 * A scene change with its own motion for the scene that leaves (out) and the one that comes (inn), as keyframes.
 * under: the new scene waits underneath and the old one moves off it.
 */
export async function cut(stage, next, { out = null, inn = null, dur = 760, outDur = dur, under = false, easeOut = EASE.io, easeIn = EASE.out, delayIn = 0 } = {}) {
  if (stale(stage, next)) return new Promise(() => {});
  const prev = stage.now; stage.now = next;
  if (under && prev && prev.parentNode === stage.el) stage.el.insertBefore(next, prev); else stage.el.append(next);
  if (calm() || (!out && !inn)) await Promise.all([prev ? anim(prev, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 }) : null, anim(next, [{ opacity: 0 }, { opacity: 1 }], { duration: 420 })]);
  else await Promise.all([prev && out ? anim(prev, out, { duration: outDur, easing: easeOut }) : null, inn ? anim(next, inn, { duration: dur, easing: easeIn, delay: delayIn }) : null]);
  if (prev && prev !== stage.now) prev.remove();
  next.getAnimations().forEach((a) => a.cancel()); // its last frame is its own look
  return next;
}

/**
 * The new scene is uncovered from one side while `piece` (a napkin, a scan bar, a wave of light) rides the edge.
 * dir: the way the edge travels: right | left | down | up.
 */
export async function wipe(stage, next, piece, { dir = 'right', dur = 900, ease = EASE.io } = {}) {
  if (stale(stage, next)) return new Promise(() => {});
  const prev = stage.now; stage.now = next; stage.el.append(next);
  if (calm() || !piece) { await anim(next, [{ opacity: 0 }, { opacity: 1 }], { duration: 420 }); }
  else {
    const horiz = dir === 'right' || dir === 'left';
    piece.classList.add('mv-piece', horiz ? 'mv-v' : 'mv-h'); stage.el.append(piece);
    const r = stage.el.getBoundingClientRect(), p = piece.getBoundingClientRect(), span = horiz ? r.width : r.height, size = horiz ? p.width : p.height;
    const clip = { right: 'inset(0 100% 0 0)', left: 'inset(0 0 0 100%)', down: 'inset(0 0 100% 0)', up: 'inset(100% 0 0 0)' }[dir];
    const [a, b] = dir === 'right' || dir === 'down' ? [-size / 2, span - size / 2] : [span - size / 2, -size / 2];
    const move = (v) => (horiz ? `translateX(${v.toFixed(1)}px)` : `translateY(${v.toFixed(1)}px)`);
    await Promise.all([anim(next, [{ clipPath: clip }, { clipPath: 'inset(0 0 0 0)' }], { duration: dur, easing: ease }), anim(piece, [{ transform: move(a) }, { transform: move(b) }], { duration: dur, easing: ease })]);
    piece.remove();
  }
  if (prev && prev !== stage.now) prev.remove();
  next.getAnimations().forEach((x) => x.cancel());
  return next;
}

/** Splits an element's words into letters (spans) that can fall off one by one; emoji stay whole, words stay together. */
export function letters(el, text = el.textContent) {
  el.textContent = ''; el.classList.add('mv-letters');
  const out = [];
  String(text).split(/(\s+)/).forEach((part) => {
    if (!part) return;
    if (/^\s+$/.test(part)) { el.append(' '); return; }
    const w = h('span.mv-word');
    for (const ch of Array.from(part)) { const s = h('span.mv-ch', { text: ch }); w.append(s); out.push(s); }
    el.append(w);
  });
  return out;
}

/** Letters fall off from x (px, on the screen), the nearest first, as if something heavy had landed on them. */
export function drop(chars, x, { height = 900 } = {}) {
  if (calm()) return Promise.all(chars.map((c) => anim(c, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 })));
  return Promise.all(chars.map((c) => {
    const b = c.getBoundingClientRect(), off = b.left + b.width / 2 - x, dx = off * 0.3 + rnd(-12, 12);
    return anim(c, [{ transform: 'none', opacity: 1 }, { transform: `translate(${(dx * 0.3).toFixed(0)}px, ${(-rnd(10, 26)).toFixed(0)}px) rotate(${rnd(-25, 25).toFixed(0)}deg)`, offset: 0.16 },
      { transform: `translate(${dx.toFixed(0)}px, ${(height * rnd(0.7, 0.95)).toFixed(0)}px) rotate(${rnd(-300, 300).toFixed(0)}deg)`, opacity: 1 }],
    { duration: rnd(950, 1350), delay: Math.abs(off) * 0.55, easing: 'cubic-bezier(.45,0,.9,.55)' });
  }));
}

/** Types text into el two letters at a time, with a soft key sound now and then. */
export async function typeOut(el, text, { cps = 34, sound = true } = {}) {
  const chars = Array.from(String(text));
  if (calm()) { el.textContent = chars.join(''); return; }
  el.textContent = '';
  for (let i = 0; i < chars.length; i += 2) {
    if (!el.isConnected && i > 0) return;
    el.textContent = chars.slice(0, i + 2).join('');
    if (sound && i % 6 === 0) sfx.key();
    await wait(2000 / cps);
  }
}

/** Counts a number up in el, about twenty times a second, landing exactly on `to`. */
export async function countTo(el, to, { from = 0, dur = 1400, fmt = (v) => String(v), tick = false } = {}) {
  if (calm()) { el.textContent = fmt(to); return; }
  const steps = Math.max(1, Math.round(dur / 50));
  for (let k = 1; k <= steps; k++) {
    if (!el.isConnected) return;
    const t = k / steps, e = 1 - (1 - t) ** 3; el.textContent = fmt(Math.round(from + (to - from) * e));
    if (tick && k % 2) sfx.tick();
    await wait(dur / steps);
  }
}

/**
 * Press and hold `target` for `ms`: the animations in `meters` (made paused by the caller: rings that fill, ridges that
 * light up) run while it is held and drain twice as fast when it is let go. Space and Enter hold it too.
 * Resolves with the number of times it was let go too early, once it has been held to the end.
 */
export function holdOn(target, meters, ms, { onDown = () => {}, onUp = () => {} } = {}) {
  const list = (Array.isArray(meters) ? meters : [meters]).filter(Boolean);
  list.forEach((a) => { a.pause(); a.currentTime = 0; });
  let early = 0, held = false, done = false, timer = 0, t0 = 0, have = 0, gone = 0;
  return new Promise((resolve) => {
    const finish = () => { if (done) return; done = true; clearTimeout(timer); list.forEach((a) => { a.pause(); a.currentTime = ms; }); off(); resolve(early); };
    const down = (e) => {
      if (done || held) return; if (e && e.preventDefault) e.preventDefault();
      held = true; if (e && e.pointerId !== undefined && target.setPointerCapture) try { target.setPointerCapture(e.pointerId); } catch { /* fine */ }
      // where the meter stands now: full minus what drained since it was let go
      have = list.length ? Math.max(0, Math.min(ms, list[0].currentTime || 0)) : Math.max(0, have - (performance.now() - gone) * 2);
      t0 = performance.now();
      list.forEach((a) => { a.playbackRate = 1; a.play(); });
      clearTimeout(timer); timer = setTimeout(finish, Math.max(0, ms - have)); onDown();
    };
    const up = () => {
      if (done || !held) return; held = false; clearTimeout(timer);
      have = Math.min(ms, have + (performance.now() - t0)); gone = performance.now();
      if (have >= ms - 30) return finish();
      early++; list.forEach((a) => { a.playbackRate = -2; a.play(); }); // runs back to empty and stops there by itself
      onUp(early);
    };
    const key = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (e.type === 'keydown' && !e.repeat) down(); else if (e.type === 'keyup') up(); } };
    const off = () => { target.removeEventListener('pointerdown', down); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => target.removeEventListener(t, up)); target.removeEventListener('keydown', key); target.removeEventListener('keyup', key); };
    target.addEventListener('pointerdown', down); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => target.addEventListener(t, up));
    target.addEventListener('keydown', key); target.addEventListener('keyup', key);
    target.addEventListener('contextmenu', (e) => e.preventDefault()); // a long press on a phone must not open a menu
  });
}

/**
 * Call right after finale(scene). On a Free guest's phone the end panel (play again, share, make your own) covers the
 * bottom half of the screen: the picture shrinks toward its own top and the words follow it up, so the last words stay
 * readable above the panel. If that is still not enough the words shrink a little from their top. Only translate and
 * scale move, and nothing moves when everything already fits (a preview, a Premium page, a tall screen).
 */
export function clearPanel(scene, pic, box, { pad = 14, min = 0.5 } = {}) {
  const panel = scene.querySelector('.pl-end');
  if (!panel || !box) return;
  const over = box.offsetTop + box.offsetHeight + pad - panel.offsetTop;
  if (over <= 0) return;
  const o = { duration: calm() ? 300 : 1000, delay: 250, easing: EASE.io };
  let lift = 0;
  if (pic) {
    const top = pic.getBoundingClientRect().top, bottom = Math.max(...[pic, ...pic.querySelectorAll('*')].map((e) => e.getBoundingClientRect().bottom));
    const tall = Math.max(1, bottom - top), k = Math.max(min, 1 - over / tall);
    pic.style.transformOrigin = '50% 0';
    anim(pic, [{ scale: '1' }, { scale: k.toFixed(3) }], o);
    lift = Math.min(over, tall * (1 - k));
  }
  const rest = over - lift, kb = rest > 0 ? Math.max(0.72, 1 - rest / box.offsetHeight) : 1;
  box.style.transformOrigin = '50% 0';
  anim(box, [{ translate: '0 0', scale: '1' }, { translate: `0 ${-lift.toFixed(1)}px`, scale: kb.toFixed(3) }], o);
}

/** Things thrown from (x, y) in the layer, made by make(i): each flies out, falls and leaves (like kit's burst()). */
export function fling(layer, x, y, make, { n = 18, power = 1, up = 1, gravity = 1, spin = 540, life = [1.1, 1.8] } = {}) {
  if (!layer) return; const count = Math.round(n * (thin() ? 0.45 : 1));
  for (let i = 0; i < count; i++) {
    const el = make(i); el.classList.add('mv-bit'); el.style.left = x + 'px'; el.style.top = y + 'px'; layer.append(el);
    const a = up > 0 ? rnd(-Math.PI * 0.92, -Math.PI * 0.08) : rnd(0, Math.PI * 2), v = rnd(170, 480) * power, vx = Math.cos(a) * v, vy = Math.sin(a) * v * Math.abs(up || 1), g = 900 * gravity, T = rnd(life[0], life[1]), sp = rnd(-spin, spin);
    const frames = []; for (let k = 0; k <= 6; k++) { const t = (T * k) / 6; frames.push({ transform: `translate(${(vx * t).toFixed(1)}px, ${(vy * t + 0.5 * g * t * t).toFixed(1)}px) rotate(${(sp * k / 6).toFixed(0)}deg)`, opacity: k < 4 ? 1 : 1 - (k - 3) / 3 }); }
    el.animate(frames, { duration: T * 1000, easing: 'linear', fill: 'both' }).finished.then(() => el.remove(), () => el.remove());
  }
}

/** A hop along a parabola from where el is now by (dx, dy) px, height `top` px: crouch, stretch in the air, squash on landing. */
export function hop(el, dx, dy, { top = 120, dur = 620, spin = 0, from = [0, 0] } = {}) {
  if (calm()) return anim(el, [{ transform: `translate(${from[0]}px, ${from[1]}px)` }, { transform: `translate(${from[0] + dx}px, ${from[1] + dy}px)` }], { duration: 1 });
  const at = (s) => [from[0] + dx * s, from[1] + dy * s - top * 4 * s * (1 - s)];
  // [time, place on the arc, width, height, tilt]: crouch, take off stretched, fly, land squashed, stand
  const keys = [[0, 0, 1, 1, 0], [0.1, 0, 1.14, 0.8, 0], [0.2, 0.1, 0.9, 1.16, -6], [0.32, 0.25, 0.96, 1.07, -3], [0.44, 0.4, 1, 1.02, 0], [0.56, 0.55, 1, 1, 3],
    [0.68, 0.7, 0.99, 1.02, 2], [0.8, 0.85, 0.97, 1.05, 0], [0.9, 1, 1.18, 0.8, 0], [1, 1, 1, 1, 0]];
  return anim(el, keys.map(([t, s, sx, sy, r]) => { const [x, y] = at(s); return { transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(spin * s + r).toFixed(1)}deg) scale(${sx}, ${sy})`, offset: t }; }), { duration: dur, easing: 'linear' });
}

// ── More sounds, built from kit's sfx (heard only while the guest has the sound on) ───────────────────────────────────
export const snd = {
  clink(at = 0) { sfx.tone('sine', 2637, 2637, 0.5, 0.08, at); sfx.tone('sine', 3951, 3951, 0.32, 0.045, at + 0.012); sfx.noise(0.02, { type: 'highpass', f0: 5000, vol: 0.1, at }); },
  lift() { sfx.whoosh(); sfx.tone('sine', 1300, 2200, 0.24, 0.05); },
  croak() { for (let i = 0; i < 2; i++) { sfx.tone('sawtooth', 190, 118, 0.12, 0.09, i * 0.22); sfx.noise(0.12, { f0: 540, f1: 360, q: 5, vol: 0.26, at: i * 0.22 }); } },
  arf() { for (let i = 0; i < 2; i++) { sfx.tone('sawtooth', 640, 390, 0.09, 0.08, i * 0.2); sfx.noise(0.08, { f0: 1150, f1: 700, q: 2.4, vol: 0.2, at: i * 0.2 }); } },
  meow() { sfx.tone('triangle', 540, 1000, 0.2, 0.09); sfx.tone('triangle', 1000, 620, 0.46, 0.09, 0.2); sfx.noise(0.6, { f0: 1700, f1: 1100, q: 7, vol: 0.05, attack: 0.06 }); },
  splat() { sfx.noise(0.14, { type: 'lowpass', f0: 900, f1: 300, vol: 0.4 }); sfx.tone('sine', 220, 90, 0.14, 0.22); },
  boing() { sfx.tone('sine', 180, 620, 0.16, 0.18); sfx.tone('sine', 620, 300, 0.3, 0.1, 0.16); },
  heartbeat(vol = 0.5) { sfx.tone('sine', 74, 44, 0.16, vol); sfx.tone('sine', 70, 42, 0.14, vol * 0.62, 0.17); },
  thunder(big = true) { sfx.noise(big ? 2.6 : 1.6, { type: 'lowpass', f0: 460, f1: 70, q: 0.7, vol: big ? 0.55 : 0.32, attack: 0.03 }); if (big) sfx.noise(0.28, { type: 'lowpass', f0: 2200, f1: 300, vol: 0.32 }); },
  rain(on = true, vol = 0.05) { if (on) sfx.loop('rain', { f0: 2600, q: 0.3, vol }); else sfx.stop('rain'); },
  print(n = 10) { for (let i = 0; i < n; i++) { sfx.noise(0.05, { f0: 2900, q: 3, vol: 0.07, at: i * 0.075 }); sfx.tone('square', 250, 230, 0.04, 0.018, i * 0.075); } },
  harp(freqs) { freqs.forEach((f, i) => sfx.tone('triangle', f, f, 1.3, 0.06, i * 0.06)); },
  beep(f = 1320, at = 0, vol = 0.09) { sfx.tone('sine', f, f, 0.08, vol, at); },
  scan(sec = 0.9) { sfx.tone('sine', 280, 1700, sec, 0.045); sfx.noise(sec, { f0: 600, f1: 4200, q: 3, vol: 0.035 }); },
  glitch() { for (let i = 0; i < 6; i++) sfx.tone('square', rnd(90, 1800), rnd(90, 1800), 0.03, 0.035, i * 0.04); },
  crack() { sfx.noise(0.07, { type: 'highpass', f0: 3200, vol: 0.42 }); for (let i = 0; i < 6; i++) sfx.noise(0.03, { f0: rnd(1800, 6500), q: 4, vol: 0.2, at: 0.03 + i * rnd(0.02, 0.05) }); sfx.tone('sine', 120, 60, 0.2, 0.25); },
  rise() { for (let i = 0; i < 10; i++) { const f = 1046.5 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][i] / 12); sfx.tone('sine', f, f, 0.7, 0.035, i * 0.055); } },
  riffle() { for (let i = 0; i < 16; i++) sfx.noise(0.028, { f0: rnd(2600, 4800), q: 1.4, vol: 0.11, at: i * 0.04 }); },
  flip() { sfx.noise(0.09, { f0: 2000, f1: 900, q: 1.1, vol: 0.2 }); sfx.tone('sine', 900, 1400, 0.08, 0.03); },
  mystic() { [293.7, 440, 587.3, 698.5, 880].forEach((f, i) => sfx.tone('sine', f, f * 1.003, 2.2, 0.045, i * 0.11)); },
  stamp() { sfx.thud(); sfx.noise(0.05, { f0: 2000, vol: 0.12, at: 0.02 }); },
  rip() { sfx.rip(); },
};
