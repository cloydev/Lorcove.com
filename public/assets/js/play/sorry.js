// Sorry Na?: a rainy night, a steamed-up window, and someone outside it holding cardboard signs. The guest wipes the
// fog to see who; says how upset they are (the weather follows: drizzle, rain, a storm, the glass cracks); takes or
// refuses the peace offerings (each one taken calms the sky); holds the broken heart while gold fills its cracks; the
// rain falls upward into light and a rainbow comes out; a pinky promise; their moments; the two of them under one
// umbrella. The creator hears how upset they were, what they took, and how they said yes.
import { h } from '../lib/dom.js';
import { anim, words, rise, fadeIn, fadeOut, wait, burst, drift, buzz, sfx, stories, photo, EASE, calm, thin, rnd, pick, fit, tap, centre } from './kit.js';
import { cut, holdOn, clearPanel, snd } from './moves.js';

const MOODS = [
  { name: 'Medyo lang', icon: '🌦️', sky: 'drizzle', face: '🥺', reply: 'Phew. Okay, I can fix this.' },
  { name: 'Tampo', icon: '🌧️', sky: 'rain', face: '😟', reply: 'Noted. I’ll make it up to you.' },
  { name: 'Galit', icon: '⛈️', sky: 'storm', face: '😰', reply: 'Okay… I deserve that.' },
  { name: 'Super galit', icon: '🌪️', sky: 'crack', face: '😱', reply: 'Ay. Big sorry it is.' },
];
const SKIES = ['clear', 'drizzle', 'rain', 'storm', 'crack'];
const OFFERS = [
  ['🧋', 'Your milk tea', 'Large, full sugar. I won’t say a word.', 'milk tea'],
  ['🌷', 'Fresh flowers', 'Every Friday, the whole month.', 'flowers'],
  ['🍫', 'Chocolates', 'And I won’t eat a single one.', 'chocolates'],
  ['🍜', 'I’ll cook tonight', 'You rest. I’ll wash the dishes too.', 'dinner'],
  ['📵', 'I’ll really listen', 'Phone face down. No “hmm”.', 'listening'],
  ['🎬', 'Your movie pick', 'Even the three-hour one.', 'movie pick'],
  ['🧸', 'A new stuffed toy', 'To hug when I’m being annoying.', 'stuffed toy'],
  ['✍️', 'A handwritten letter', 'Three pages, both sides.', 'letter'],
];
/** [icon, title, note, the short name the creator reads] */
const LAST = ['💝', 'Me. All of me.', 'Everything above, every single day.', 'all of me'];
const MORE = ['Hmm. How about…', 'Okay okay, then…', 'Still not enough? Then…', 'Wait, wait. How about…', 'Okay, almost my final offer…', 'Name it, it’s yours…', 'One more before the big one…'];
const THANKS = ['Yes! 🥹', 'Thank you 🥹', 'Okay! 🥹', 'One step closer 🥹'];
const GOLD = ['#ffe19a', '#f6c45f', '#fff6d8', '#ffffff'];
const PINK = ['#ff8fab', '#ffc2d1', '#ffffff', '#ffd6a5'];
const ROUND = '"Lorcove Round", "Google Sans Flex", system-ui, sans-serif';
const TITLE = 'Sorry na? 🥺', FOGGED = 'Sorry na?'; // a fingertip writes words; an emoji would wipe a solid disc
/** The heart wiped over the face (100 × 100, as the cover's mask draws it): the heart and three runs of water. */
const PEEK = (() => {
  const p = new Path2D('M50 88C26 72 6 56 6 34 6 18 17 8 30 8c9 0 16 5 20 13 4-8 11-13 20-13 13 0 24 10 24 26 0 22-20 38-44 54z');
  for (const [cx, y0, y1, w, r] of [[50, 84, 96, 2, 1.7], [24.3, 66, 77, 1.8, 1.53], [75.75, 66, 74, 1.5, 1.28]]) { p.rect(cx - w / 2, y0, w, y1 - y0); p.moveTo(cx + r, y1); p.arc(cx, y1, r, 0, Math.PI * 2); }
  return p;
})();

export async function play(ctx, stage, fx, { finale }) {
  const S = { ctx, stage, fx, mood: 2, sky: '', world: world(), accepted: [], refused: 0, cracked: false };
  stage.el.prepend(S.world); setSky(S, 'drizzle', true);
  snd.rain(true, 0.04);
  await outside(S);
  await meter(S);
  await offers(S);
  await mend(S);
  await clearSky(S);
  await pinky(S);
  await moments(S);
  await theEnd(S, finale);
}

// ── The night outside ───────────────────────────────────────────────────────────────────────────────────────────────
/** City lights, rain in three depths, lightning, the crack in the glass, mist on its edges, the frame. Stays under every scene. */
function world() {
  return h('div.so-world', { 'aria-hidden': 'true' }, h('i.so-sky'), h('i.so-dawn'), h('i.so-stars'), h('i.so-city'),
    h('div.so-rain', {}, h('i.so-r.r1'), h('i.so-r.r2'), h('i.so-r.r3')), h('i.so-flash'), crackSvg(), h('i.so-mist'), h('i.so-frame'));
}
/** A star of cracks from one point, drawn once: rays that wander, and a few rings between them. */
function crackSvg() {
  const rays = 11, lines = []; let d = '';
  for (let i = 0; i < rays; i++) {
    let a = (i / rays) * Math.PI * 2 + rnd(-0.2, 0.2), r = 0; const line = [[0, 0]];
    while (r < 58) { r += rnd(6, 13); a += rnd(-0.2, 0.2); line.push([Math.cos(a) * r, Math.sin(a) * r]); }
    lines.push(line); d += 'M' + line.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
  }
  for (const k of [1, 2, 3]) for (let i = 0; i < rays; i++) {
    if (Math.random() < 0.4) continue; const p = lines[i][k], q = lines[(i + 1) % rays][k]; if (!p || !q) continue;
    d += `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${((p[0] + q[0]) / 2 + rnd(-2, 2)).toFixed(1)} ${((p[1] + q[1]) / 2 + rnd(-2, 2)).toFixed(1)}L${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
  }
  return h('div.so-crack', { html: `<svg viewBox="-60 -60 120 120" aria-hidden="true"><path class="sh" d="${d}"/><path class="ln" d="${d}"/><circle class="pit" r="2.4"/></svg>` });
}
/** The weather, as the guest's mood: thunder and a flash when it gets worse past rain, the glass cracks at the top. */
function setSky(S, sky, quiet = false) {
  if (S.sky === sky) return;
  const was = S.sky; S.sky = sky; S.world.dataset.sky = sky;
  if (quiet) return;
  const big = sky === 'crack';
  if (SKIES.indexOf(sky) >= 3 && SKIES.indexOf(sky) > SKIES.indexOf(was)) {
    snd.thunder(big); buzz(big ? [30, 40, 70] : 24);
    if (!calm()) S.world.querySelector('.so-flash').animate([{ opacity: 0 }, { opacity: big ? 0.9 : 0.7, offset: 0.06 }, { opacity: 0.08, offset: 0.14 }, { opacity: big ? 0.6 : 0.42, offset: 0.2 }, { opacity: 0 }], { duration: 1000, easing: 'ease-out' });
  }
  if (big && !S.cracked) {
    S.cracked = true; const c = S.world.querySelector('.so-crack'); c.classList.add('on'); snd.crack();
    if (!calm()) c.animate([{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(72% at 50% 50%)' }], { duration: 360, easing: EASE.out });
  }
}

// ── 1 · Someone at the window ───────────────────────────────────────────────────────────────────────────────────────
/** Rubbing a finger on wet glass: a little squeak, not too often. */
let rubAt = 0;
function rub() { const t = performance.now(); if (t - rubAt < 150) return; rubAt = t; sfx.noise(0.08, { f0: rnd(2600, 3500), q: 7, vol: 0.03 }); sfx.tone('sine', rnd(2000, 2400), rnd(2600, 3000), 0.05, 0.01); }

/**
 * The steamed-up glass: a canvas the finger wipes clear, with the title already written in it (as on the cover).
 * heart(): a finger draws a heart under the words; wiped(): resolves once enough is clear; auto(): wipes it for you;
 * clear(): the rest of the fog goes.
 */
function fogLayer(stage) {
  const box = stage.el.getBoundingClientRect(), W = Math.max(1, box.width), H = Math.max(1, box.height), k = Math.min(1.5, window.devicePixelRatio || 1), u = Math.min(W / 100, H * 0.0054);
  const el = h('canvas.so-fog', { 'aria-hidden': 'true' }); el.width = Math.round(W * k); el.height = Math.round(H * k);
  const x = el.getContext('2d'); x.scale(k, k);
  // the fog itself: cool and thick, lighter and darker breaths in it, beads of water
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(150, 165, 205, .8)'); g.addColorStop(0.55, 'rgba(136, 151, 192, .82)'); g.addColorStop(1, 'rgba(120, 134, 178, .86)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) {
    const cx = rnd(0, W), cy = rnd(0, H), r = rnd(14, 46) * u, light = i % 2, b = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    b.addColorStop(0, light ? 'rgba(220, 228, 250, .16)' : 'rgba(60, 70, 110, .14)'); b.addColorStop(1, 'rgba(0, 0, 0, 0)'); x.fillStyle = b; x.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  for (let i = 0, n = thin() ? 160 : 420; i < n; i++) {
    const cx = rnd(0, W), cy = rnd(0, H), r = rnd(0.25, 0.85) * u * (Math.random() < 0.08 ? 2.3 : 1);
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = 'rgba(0, 0, 0, .5)'; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
    x.globalCompositeOperation = 'source-over'; x.fillStyle = 'rgba(255, 255, 255, .5)'; x.beginPath(); x.arc(cx - r * 0.3, cy - r * 0.35, r * 0.36, 0, Math.PI * 2); x.fill();
  }
  // the words, written with a fingertip, and the water that ran from them
  x.globalCompositeOperation = 'destination-out'; x.fillStyle = 'rgba(0, 0, 0, .9)';
  x.font = `800 ${(12.5 * u).toFixed(1)}px ${ROUND}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  const ty = H * 0.15 + 6.6 * u, tw = Math.min(W * 0.9, x.measureText(FOGGED).width); x.fillText(FOGGED, W / 2, ty, W * 0.9);
  for (let i = 0; i < 4; i++) { const px = W / 2 + rnd(-0.42, 0.36) * tw, len = rnd(3, 9) * u, w = rnd(0.35, 0.6) * u; x.fillRect(px - w / 2, ty + 3.6 * u, w, len); x.beginPath(); x.arc(px, ty + 3.6 * u + len, w * 0.9, 0, Math.PI * 2); x.fill(); }
  // the heart already wiped over the face, where the cover had it (.so-person: top 27cqh, min(60u, 40cqh) wide, 4:5)
  const pw = Math.min(60 * u, 0.4 * H), hs = pw * 0.86;
  x.save(); x.translate(W / 2 - hs / 2, 0.27 * H + (pw * 1.25 - hs) * 0.4); x.scale(hs / 100, hs / 100); x.fillStyle = '#000'; x.filter = `blur(${(hs * 0.013).toFixed(1)}px)`; x.fill(PEEK); x.restore();
  x.globalCompositeOperation = 'source-over';

  const brush = 15 * u;
  const erase = (ax, ay, bx, by, wid = brush) => {
    x.globalCompositeOperation = 'destination-out'; x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = 'rgba(0, 0, 0, .4)'; x.lineWidth = wid * 1.38; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke();
    x.strokeStyle = '#000'; x.lineWidth = wid; x.stroke();
    x.globalCompositeOperation = 'source-over';
  };
  /** Water running down from a wiped stroke, for a moment. */
  const drip = (px, py) => {
    if (calm()) return; const len = rnd(4, 12) * u, w = rnd(0.45, 0.8) * u, t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / 800); x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000';
      x.fillRect(px - w * 0.5, py, w, len * p); x.beginPath(); x.ellipse(px, py + len * p, w * 0.9, w * 1.3, 0, 0, Math.PI * 2); x.fill(); x.globalCompositeOperation = 'source-over';
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  // how much is clear: the glass read small, now and then
  const probe = document.createElement('canvas'); probe.width = 20; probe.height = 36; const px = probe.getContext('2d', { willReadFrequently: true });
  const clearness = () => { px.clearRect(0, 0, 20, 36); px.drawImage(el, 0, 0, 20, 36); const d = px.getImageData(0, 0, 20, 36).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 96) n++; return n / (d.length / 4); };
  let done = null, finished = false, last = null, length = 0, checked = 0;
  const finish = () => { if (finished) return; finished = true; if (done) done(); };
  const check = () => { const t = performance.now(); if (t - checked < 280) return; checked = t; if (length > (W + H) * 3.4 || clearness() > 0.4) finish(); };
  const pos = (e) => { const b = el.getBoundingClientRect(); return [(e.clientX - b.left) * (W / b.width), (e.clientY - b.top) * (H / b.height)]; };
  el.addEventListener('pointerdown', (e) => { if (finished) return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* fine */ } last = pos(e); erase(last[0], last[1], last[0] + 0.1, last[1]); rub(); });
  el.addEventListener('pointermove', (e) => {
    if (!last || finished) return; const p = pos(e), d = Math.hypot(p[0] - last[0], p[1] - last[1]); if (d < 2) return;
    erase(last[0], last[1], p[0], p[1]); length += d; rub();
    if (Math.random() < d / (36 * u)) drip(p[0] + rnd(-brush / 3, brush / 3), p[1] + brush * 0.42);
    last = p; check();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => el.addEventListener(t, () => { last = null; }));

  return {
    el,
    /** A fingertip draws a small heart under the words. */
    heart() {
      if (calm()) return Promise.resolve();
      const cx = W / 2, cy = ty + 15 * u, s = 3.2 * u, pts = [];
      for (let i = 0; i <= 48; i++) { const t = (i / 48) * Math.PI * 2; pts.push([cx + s * 16 * Math.sin(t) ** 3 / 8, cy - s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 8]); }
      return new Promise((res) => {
        const t0 = performance.now(); let i = 0;
        const step = (t) => { const n = Math.min(pts.length - 1, Math.floor(((t - t0) / 900) * (pts.length - 1))); for (; i < n; i++) erase(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 1.5 * u); if (i % 6 === 0) rub(); if (n < pts.length - 1) requestAnimationFrame(step); else { drip(cx, cy + 2.4 * s); res(); } };
        requestAnimationFrame(step);
      });
    },
    wiped() { return finished ? Promise.resolve() : new Promise((r) => { done = r; }); },
    /** Wipes it for the guest (the hint is a button too): back and forth down the glass. */
    auto() {
      if (finished) return Promise.resolve();
      if (calm()) { finish(); return Promise.resolve(); }
      const pts = []; for (let r = 0; r <= 6; r++) pts.push([W * (r % 2 ? 0.1 : 0.9), H * (0.22 + 0.6 * r / 6)]);
      return new Promise((res) => {
        const t0 = performance.now(), dur = 1300; let prev = pts[0];
        const at = (p) => { const f = p * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), t = f - i; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]; };
        const step = (t) => { const p = Math.min(1, (t - t0) / dur), q = at(p); erase(prev[0], prev[1], q[0], q[1], brush * 1.3); prev = q; rub(); if (p < 1) requestAnimationFrame(step); else { finish(); res(); } };
        requestAnimationFrame(step);
      });
    },
    async clear() { await anim(el, [{ opacity: 1 }, { opacity: 0 }], { duration: calm() ? 200 : 1100, easing: 'ease-in' }); el.remove(); },
  };
}

async function outside(S) {
  const { ctx, stage } = S;
  const s = stage.scene('so-out');
  const signs = [ctx.text('line1'), ctx.text('line2'), TITLE].filter(Boolean), tilt = [-2.5, 1.8, -1.4, 2.2];
  const cards = signs.map((t, i) => h('div.so-card', { style: { zIndex: signs.length - i, transform: `rotate(${tilt[i % 4]}deg)` } }, h('p', { text: t })));
  const person = h('figure.so-person', {}, photo(ctx.fromPics[0], 'so-face.kb', `Photo of ${ctx.from}`), h('div.so-cards', {}, ...cards));
  await document.fonts.load(`800 40px ${ROUND}`).catch(() => {});
  const fog = fogLayer(stage);
  const hint = h('button.so-hint', { type: 'button' }, h('i.so-finger', { 'aria-hidden': 'true' }, h('b', { text: '👆' })), h('span', { text: 'Wipe the window' }));
  const go = h('button.pl-btn.so-go', { type: 'button' }, h('span', { text: 'Hmph 😤' }));
  s.append(person, h('div.so-rain.front', { 'aria-hidden': 'true' }, h('i.so-r.r1')), h('i.so-wet', { 'aria-hidden': 'true' }, h('b'), h('b'), h('b')), fog.el, hint, go);
  hint.style.opacity = 0; go.hidden = true;
  await cut(stage, s, { inn: [{ opacity: 0 }, { opacity: 1 }], dur: 300 });
  await fog.heart();
  hint.style.opacity = ''; fadeIn(hint, { y: 12 });
  await Promise.race([fog.wiped(), new Promise((r) => hint.addEventListener('click', () => fog.auto().then(r), { once: true }))]);
  hint.disabled = true; fadeOut(hint, { dur: 300 });
  sfx.chime(); buzz(10);
  await fog.clear();
  // the signs, one after another
  for (let i = 0; i < cards.length - 1; i++) {
    await wait(i ? 2000 : 1500);
    snd.flip();
    await anim(cards[i], [{ transform: `rotate(${tilt[i % 4]}deg)`, opacity: 1 }, { transform: 'translate(-8%, 6%) rotate(-12deg)', opacity: 1, offset: 0.35 }, { transform: 'translate(-46%, 80%) rotate(-32deg)', opacity: 0 }], { duration: calm() ? 1 : 640, easing: EASE.in });
    cards[i].remove();
  }
  await wait(1300);
  go.hidden = false; fadeIn(go, { y: 18 });
  await tap(go); sfx.pop(); buzz(10);
}

// ── 2 · How upset: the weather follows ──────────────────────────────────────────────────────────────────────────────
async function meter(S) {
  const { ctx, stage } = S;
  const s = stage.scene('so-meter');
  const q = words('How upset are you?', 'h2', 'so-q'), sub = h('p.so-sub', { text: 'Be honest. I can take it 🥲' });
  const react = h('i.so-react', { text: '🥺', 'aria-hidden': 'true' });
  const face = h('div.so-mini', {}, photo(ctx.fromPics[0], 'so-mini-ph', ctx.from), react);
  const icon = h('b', { text: '🌧️' }), name = h('p.so-mood', { text: 'Tampo' });
  const range = h('input.so-range', { type: 'range', min: '1', max: '4', step: '1', value: '2', 'aria-label': 'How upset are you', 'aria-valuetext': 'Tampo' });
  const ticks = h('div.so-ticks', { 'aria-hidden': 'true' }, ...MOODS.map((m, i) => h('button', { type: 'button', tabindex: '-1', onClick: () => { range.value = String(i + 1); show(i + 1); sfx.tick(); } }, h('b', { text: m.icon }), h('small', { text: m.name }))));
  const reply = h('p.so-reply', { 'aria-live': 'polite' });
  const dial = h('div.so-dial', {}, face, h('p.so-wx', { 'aria-hidden': 'true' }, icon), name, range, ticks, reply);
  const go = h('button.pl-btn.so-go', { type: 'button' }, h('span', { text: 'That’s how I feel' }));
  s.append(h('div.so-head', {}, q, sub), dial, go);
  const show = (v, first = false) => {
    const m = MOODS[v - 1]; S.mood = v; s.dataset.level = v;
    name.textContent = m.name; range.setAttribute('aria-valuetext', m.name); icon.textContent = m.icon; react.textContent = m.face;
    [...ticks.children].forEach((t, i) => t.classList.toggle('on', i === v - 1));
    if (!first && !calm()) { anim(icon, [{ transform: 'scale(.55) rotate(-14deg)' }, { transform: 'none' }], { duration: 440, easing: EASE.spring }); anim(react, [{ transform: 'scale(.4)' }, { transform: 'none' }], { duration: 380, easing: EASE.spring }); }
    setSky(S, m.sky);
  };
  range.addEventListener('input', () => { show(+range.value); sfx.tick(); buzz(6); });
  show(2, true);
  [q, sub, dial, go].forEach((x) => (x.style.opacity = 0));
  await cut(stage, s, { out: [{ opacity: 1 }, { opacity: 0 }], inn: [{ opacity: 0 }, { opacity: 1 }], dur: 600 });
  q.style.opacity = ''; fit(q); rise(q, { stagger: 80 });
  await wait(300); sub.style.opacity = ''; fadeIn(sub, { y: 8 });
  dial.style.opacity = ''; await fadeIn(dial, { y: 30, scale: 0.96 });
  go.style.opacity = ''; fadeIn(go, { y: 16 });
  await tap(go); sfx.pop(); buzz(10);
  range.disabled = true; ticks.inert = true; fadeOut(go, { dur: 260 });
  reply.textContent = MOODS[S.mood - 1].reply; reply.classList.add('on');
  anim(reply, [{ transform: 'translateY(10px) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: EASE.spring });
  await wait(2000);
}

// ── 3 · Peace offerings: each one taken calms the sky ─────────────────────────────────────────────────────────────────
/** Waits for one of the two buttons (no may be null) and forgets the other. */
const choose = (yes, no) => new Promise((res) => {
  const off = () => { yes.removeEventListener('click', y); if (no) no.removeEventListener('click', n); };
  const y = () => { off(); res(true); }, n = () => { off(); res(false); };
  yes.addEventListener('click', y); if (no) no.addEventListener('click', n);
});

async function offers(S) {
  const { stage, fx } = S;
  const s = stage.scene('so-offers');
  const need = Math.max(2, S.mood);
  const title = words('Let me make it up to you.', 'h2', 'so-q'), left = h('p.so-left');
  const basket = h('div.so-basket', { 'aria-label': 'What you took' });
  const say = h('p.so-say', { 'aria-live': 'polite' }), slot = h('div.so-slot');
  const no = h('button.pl-btn.ghost.so-no', { type: 'button' }, h('span', { text: 'Kulang pa 😤' }));
  const yes = h('button.pl-btn.so-yes', { type: 'button' }, h('span', { text: 'Tanggap 💗' }));
  const row = h('div.so-choose', {}, no, yes);
  s.append(h('div.so-head', {}, title, left), basket, say, slot, row);
  const count = () => { const n = need - S.accepted.length; left.textContent = n > 0 ? `${n} more to clear the sky ${'☁️'.repeat(n)}` : 'The sky is clearing ☀️'; };
  count();
  [title, left, row].forEach((x) => (x.style.opacity = 0));
  await cut(stage, s, { out: [{ opacity: 1 }, { opacity: 0 }], inn: [{ opacity: 0 }, { opacity: 1 }], dur: 600 });
  title.style.opacity = ''; fit(title); rise(title, { stagger: 70 });
  await wait(350); left.style.opacity = ''; fadeIn(left, { y: 8 });
  let i = 0, shown = false;
  while (S.accepted.length < need) {
    const last = i >= OFFERS.length, [e, t, n, short] = last ? LAST : OFFERS[i];
    const card = h('article.so-offer', {}, h('small', { text: last ? 'The final offer' : `Peace offering no. ${i + 1}` }), h('i', { text: e, 'aria-hidden': 'true' }), h('h3', { text: t }), h('p', { text: n }));
    slot.replaceChildren(card); sfx.whoosh();
    yes.disabled = no.disabled = true;
    await anim(card, [{ transform: 'translateY(46%) rotate(7deg) scale(.88)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 640, easing: EASE.spring });
    if (!shown) { shown = true; row.style.opacity = ''; fadeIn(row, { y: 14 }); }
    if (last && !no.hidden) {
      say.textContent = 'No more “kulang pa” 😌'; sfx.pop();
      await anim(no, [{ transform: getComputedStyle(no).transform, opacity: 1 }, { transform: 'scale(1.2)', opacity: 1, offset: 0.3 }, { transform: 'scale(0) rotate(-30deg)', opacity: 0 }], { duration: 480, easing: EASE.in });
      no.hidden = true;
    }
    yes.disabled = false; no.disabled = last;
    const took = await choose(yes, last ? null : no);
    yes.disabled = no.disabled = true;
    if (took) {
      S.accepted.push(short);
      const chip = h('span.so-chip', { text: e, title: t }); chip.style.transform = 'scale(0)'; basket.append(chip);
      const [cx, cy] = centre(card, stage), [bx, by] = centre(chip, stage);
      sfx.chime(); buzz(12); say.textContent = pick(THANKS);
      await anim(card, [{ transform: 'none', opacity: 1 }, { transform: `translate(${(bx - cx).toFixed(0)}px, ${(by - cy).toFixed(0)}px) scale(.1) rotate(-8deg)`, opacity: 0.3 }], { duration: calm() ? 1 : 560, easing: EASE.in });
      chip.style.transform = ''; anim(chip, [{ transform: 'scale(0)' }, { transform: 'scale(1.35)', offset: 0.6 }, { transform: 'none' }], { duration: 460, easing: EASE.out });
      burst(fx, bx, by, { kind: 'spark', n: 12, colors: GOLD, power: 0.42 });
      setSky(S, SKIES[Math.max(1, SKIES.indexOf(S.sky) - 1)]);
      count();
    } else {
      S.refused++; sfx.whiff(); buzz(8);
      await anim(card, [{ transform: 'none', opacity: 1 }, { transform: 'translate(-140%, 8%) rotate(-26deg)', opacity: 0 }], { duration: calm() ? 1 : 480, easing: EASE.in });
      say.textContent = MORE[(S.refused - 1) % MORE.length];
      no.style.setProperty('--grow', Math.max(0.56, 1 - S.refused * 0.08).toFixed(2));
    }
    i++;
  }
  say.textContent = 'Salamat 🥹'; fadeOut(row, { dur: 300 });
  await wait(1100);
}

// ── 4 · Kintsugi: the broken heart, mended with gold ────────────────────────────────────────────────────────────────
const HEART = 'M100 172C60 140 8 108 8 58 8 26 32 6 60 6c20 0 34 12 40 26 6-14 20-26 40-26 28 0 52 20 52 52 0 50-52 82-92 114z';
const CRACKS = ['M100 32L92 58L106 80L95 102L108 124L97 146L100 170', 'M8 74L32 88L50 80L70 96L95 102', 'M192 62L166 72L148 64L128 80L106 80'];
const SHARDS = ['-10,-10 100,-10 100,32 92,58 106,80 95,102 70,96 50,80 32,88 8,74 -10,74', '-10,74 8,74 32,88 50,80 70,96 95,102 108,124 97,146 100,170 100,200 -10,200',
  '100,-10 210,-10 210,62 192,62 166,72 148,64 128,80 106,80 92,58 100,32', '210,62 192,62 166,72 148,64 128,80 106,80 95,102 108,124 97,146 100,170 100,200 210,200'];
const APART = [[-10, -8, -10], [-12, 9, 8], [11, -9, 9], [10, 10, -7]];
function shard(i) {
  return `<svg viewBox="0 0 200 180" aria-hidden="true"><defs><clipPath id="soCl${i}"><polygon points="${SHARDS[i]}"/></clipPath><radialGradient id="soCe${i}" cx="100" cy="60" r="130" gradientUnits="userSpaceOnUse">`
    + '<stop offset="0" stop-color="#fff4f6"/><stop offset=".42" stop-color="#ffc6d3"/><stop offset=".8" stop-color="#f08ca6"/><stop offset="1" stop-color="#cf5f80"/></radialGradient></defs>'
    + `<g clip-path="url(#soCl${i})"><path d="${HEART}" fill="url(#soCe${i})"/><path d="M40 34c12-16 34-18 44-6" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none" opacity=".55"/>`
    + `<ellipse cx="152" cy="40" rx="12" ry="6" fill="#fff" opacity=".35" transform="rotate(20 152 40)"/><path d="${HEART}" fill="none" stroke="#b9476a" stroke-width="2" opacity=".35"/>`
    + `<path d="${CRACKS.join('')}" fill="none" stroke="#9c3a5a" stroke-width="2.4" opacity=".45"/></g></svg>`;
}
const SEAMS = '<svg viewBox="0 0 200 180" aria-hidden="true"><defs><linearGradient id="soGd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1c0"/><stop offset=".4" stop-color="#f2c15a"/><stop offset=".7" stop-color="#ffe7a1"/><stop offset="1" stop-color="#c8902e"/></linearGradient></defs>'
  + CRACKS.map((d) => `<path class="gl" d="${d}" pathLength="1"/><path class="gd" d="${d}" pathLength="1"/>`).join('') + '</svg>';

async function mend(S) {
  const { stage, fx } = S;
  const s = stage.scene('so-mend');
  const q = words('Let me fix what I broke.', 'h2', 'so-q'), sub = h('p.so-sub', { text: 'Press and hold the heart' });
  const pieces = SHARDS.map((_, i) => h('i.so-shard', { style: { '--i': i } }, h('span', { html: shard(i) })));
  const seams = h('i.so-seams', { html: SEAMS });
  const ring = h('i.so-hring', { html: '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" pathLength="1"/></svg>' });
  const heart = h('button.so-heart', { type: 'button', 'aria-label': 'Press and hold to mend the heart' }, h('i.so-hglow'), ring, ...pieces, seams, h('i.so-glint', {}, h('b')));
  const go = h('button.pl-btn.so-go', { type: 'button' }, h('span', { text: 'Look outside' }), h('i', { text: '🌈', 'aria-hidden': 'true' }));
  s.append(h('div.so-head', {}, q, sub), heart, go);
  [q, sub, heart, go].forEach((x) => (x.style.opacity = 0)); go.disabled = true;
  await cut(stage, s, { out: [{ opacity: 1 }, { opacity: 0 }], inn: [{ opacity: 0 }, { opacity: 1 }], dur: 600 });
  q.style.opacity = ''; fit(q); rise(q, { stagger: 70 });
  await wait(300); heart.style.opacity = ''; fadeIn(heart, { y: 0, scale: 0.85, dur: 900 }); sfx.sad();
  await wait(600); sub.style.opacity = ''; fadeIn(sub, { y: 8 });
  const ms = 2600;
  const meters = pieces.map((p, i) => p.firstChild.animate([{ transform: `translate(${APART[i][0]}%, ${APART[i][1]}%) rotate(${APART[i][2]}deg)` }, { transform: 'none' }], { duration: ms, fill: 'both', easing: 'cubic-bezier(.3,.7,.4,1)' }));
  seams.querySelectorAll('path').forEach((p) => meters.push(p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 1, offset: 0.55 }, { strokeDashoffset: 0 }], { duration: ms, fill: 'both' })));
  meters.push(ring.querySelector('circle').animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: ms, fill: 'both' }));
  heart.classList.add('wait');
  await holdOn(heart, meters, ms, { onDown: () => { buzz(8); heart.classList.add('held'); sfx.loop('mend', { f0: 640, q: 9, vol: 0.022 }); }, onUp: () => { heart.classList.remove('held'); sfx.stop('mend'); } });
  sfx.stop('mend'); heart.classList.remove('wait', 'held'); heart.classList.add('done'); heart.disabled = true;
  snd.rise(); snd.heartbeat(0.6); buzz([20, 60, 20]);
  anim(heart, [{ transform: 'none' }, { transform: 'scale(1.1)', offset: 0.15 }, { transform: 'none', offset: 0.32 }, { transform: 'scale(1.07)', offset: 0.47 }, { transform: 'none' }], { duration: calm() ? 1 : 1300 });
  const [x, y] = centre(heart, stage); burst(fx, x, y, { kind: 'spark', n: 34, colors: GOLD, power: 0.85 });
  if (S.cracked) S.world.querySelector('.so-crack').classList.add('gold');
  sub.textContent = 'Mended with gold. Stronger where it broke.'; anim(sub, [{ opacity: 0 }, { opacity: 1 }], { duration: 500 });
  await wait(1700);
  go.disabled = false; go.style.opacity = ''; fadeIn(go, { y: 16 });
  await tap(go); sfx.pop(); buzz(10);
}

// ── 5 · The rain stops, falls upward, and a rainbow comes out ─────────────────────────────────────────────────────────
function upRain(S) {
  if (calm()) return; const H = S.stage.el.clientHeight;
  for (let i = 0, n = thin() ? 18 : 44; i < n; i++) {
    const el = h('i.so-up', { style: { left: rnd(2, 98).toFixed(1) + '%', top: rnd(72, 104).toFixed(1) + '%' } }); S.fx.append(el);
    el.animate([{ transform: 'translateY(0) scaleY(3)', opacity: 0 }, { transform: `translateY(${(-H * 0.18).toFixed(0)}px) scaleY(2.2)`, opacity: 1, offset: 0.2 }, { transform: `translateY(${(-H * rnd(0.6, 1)).toFixed(0)}px) scaleY(.5)`, opacity: 0 }],
      { duration: rnd(1500, 2600), delay: rnd(0, 900), easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'both' }).finished.then(() => el.remove(), () => el.remove());
  }
}

async function clearSky(S) {
  const { ctx, stage, fx } = S;
  const s = stage.scene('so-clear');
  const bow = h('i.so-bow', { 'aria-hidden': 'true' });
  const q = words('Bati na tayo? 🌈', 'h2', 'so-big'), sub = h('p.so-sub', { text: 'The rain stopped. Did the tampo?' });
  const yes = h('button.pl-btn.so-yes', { type: 'button' }, h('span', { text: 'Bati na 🤙' }));
  const meh = h('button.pl-btn.ghost.so-meh', { type: 'button' }, h('span', { text: 'Sige na nga 🙄' }));
  const row = h('div.so-choose.col', {}, yes, meh);
  s.append(bow, h('div.so-head.mid', {}, q, sub), row);
  [q, sub, row].forEach((x) => (x.style.opacity = 0)); bow.style.opacity = 0;
  await cut(stage, s, { out: [{ opacity: 1 }, { opacity: 0 }], inn: [{ opacity: 0 }, { opacity: 1 }], dur: 500 });
  sfx.stop('rain'); setSky(S, 'clear'); upRain(S); S.world.querySelector('.so-crack').classList.add('healed'); snd.harp([523.25, 659.25, 783.99, 1046.5, 1318.5, 1568]);
  await wait(calm() ? 0 : 1200);
  bow.style.opacity = ''; anim(bow, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' }], { duration: calm() ? 1 : 1900, easing: EASE.io }); sfx.chime();
  await wait(calm() ? 0 : 900);
  q.style.opacity = ''; fit(q); await rise(q, { stagger: 90 });
  sub.style.opacity = ''; fadeIn(sub, { y: 8 });
  await wait(450); row.style.opacity = ''; fadeIn(row, { y: 20 });
  const said = await new Promise((r) => { yes.addEventListener('click', () => r(yes), { once: true }); meh.addEventListener('click', () => r(meh), { once: true }); });
  yes.disabled = meh.disabled = true;
  const how = said === yes ? 'Bati na' : 'Sige na nga';
  ctx.send({ anger: S.mood, offers: S.accepted.join(', '), refused: S.refused, forgiven: how });
  sfx.pop(); sfx.kiss(); buzz([16, 30, 16]);
  const [x, y] = centre(said, stage); burst(fx, x, y, { kind: 'heart', n: 26, colors: PINK, power: 0.9 });
  fadeOut(row, { dur: 400 });
  await wait(1100);
}

// ── 6 · Pinky promise ───────────────────────────────────────────────────────────────────────────────────────────────
/** A fist with its little finger out. side l: from the left, the finger hooks up; r: from the right, it hooks down. */
function hand(side) {
  const r = side === 'r', id = `soH${side}`, sleeve = r ? ['#ffb3c6', '#e56b8f'] : ['#9fb4ff', '#5a6fd6'];
  const body = `<path d="M-30 38h106q10 0 10 10v62q0 10-10 10h-106z" fill="url(#${id}s)"/><path d="M58 40v78M66 40v78" stroke="rgba(255,255,255,.28)" stroke-width="3"/>`
    + `<rect x="70" y="32" width="96" height="90" rx="34" fill="url(#${id}k)"/>`
    + `<path d="M${r ? '150 120h62q12 0 16 12' : '150 112h62q12 0 16-12'}" fill="none" stroke="url(#${id}f)" stroke-width="17" stroke-linecap="round"/>`
    + `<path d="M${r ? '214 122q8 1 10 6' : '214 110q8-1 10-6'}" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55"/>`
    + `<rect x="136" y="50" width="40" height="21" rx="10.5" fill="url(#${id}k)" stroke="rgba(150,80,50,.22)" stroke-width="1.5"/><rect x="138" y="71" width="40" height="21" rx="10.5" fill="url(#${id}k)" stroke="rgba(150,80,50,.22)" stroke-width="1.5"/>`
    + `<rect x="134" y="92" width="34" height="19" rx="9.5" fill="url(#${id}k)" stroke="rgba(150,80,50,.22)" stroke-width="1.5"/>`
    + '<path d="M92 44c10-15 48-17 64-4 8 7 3 16-7 16h-50c-10 0-14-6-7-12z" fill="#f8c9a8" stroke="rgba(150,80,50,.22)" stroke-width="1.5"/><ellipse cx="112" cy="58" rx="20" ry="7" fill="#fff" opacity=".18"/>';
  return `<svg viewBox="0 0 240 150" aria-hidden="true"><defs><linearGradient id="${id}k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffdcc4"/><stop offset=".6" stop-color="#f4bb96"/><stop offset="1" stop-color="#d99671"/></linearGradient>`
    + `<linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd9c0"/><stop offset="1" stop-color="#e7a47c"/></linearGradient>`
    + `<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sleeve[0]}"/><stop offset="1" stop-color="${sleeve[1]}"/></linearGradient></defs>`
    + (r ? `<g transform="translate(240 -12) scale(-1 1)">${body}</g>` : body) + '</svg>';
}

async function pinky(S) {
  const { stage, fx } = S;
  const s = stage.scene('so-pinky');
  const q = words('Pinky promise?', 'h2', 'so-q'), sub = h('p.so-sub', { text: 'Hold to seal it' });
  const L = h('i.so-hand.l', { html: hand('l') }), R = h('i.so-hand.r', { html: hand('r') });
  const ring = h('i.so-pring', { html: '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" pathLength="1"/></svg>' });
  const seal = h('button.so-seal', { type: 'button', 'aria-label': 'Press and hold to seal the promise' }, ring, h('b', { text: '🤙', 'aria-hidden': 'true' }), h('small', { text: 'Hold' }));
  const vow = h('div.so-vow', {}, h('p.so-vow-1', { text: 'Promise.' }), h('p.so-vow-2', { text: 'Next time, I’ll say sorry first.' }));
  const hands = h('div.so-hands', {}, L, R);
  s.append(h('div.so-head', {}, q, sub), hands, seal, vow);
  [q, sub, hands, seal, vow].forEach((x) => (x.style.opacity = 0));
  await cut(stage, s, { out: [{ opacity: 1 }, { opacity: 0 }], inn: [{ opacity: 0 }, { opacity: 1 }], dur: 600 });
  q.style.opacity = ''; fit(q); rise(q, { stagger: 80 });
  const ms = 1800;
  const meters = [L.animate([{ transform: 'translateX(-36%)' }, { transform: 'none' }], { duration: ms, fill: 'both', easing: 'cubic-bezier(.3,.7,.4,1)' }),
    R.animate([{ transform: 'translateX(36%)' }, { transform: 'none' }], { duration: ms, fill: 'both', easing: 'cubic-bezier(.3,.7,.4,1)' }),
    ring.querySelector('circle').animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: ms, fill: 'both' })];
  meters.forEach((a) => a.pause());
  hands.style.opacity = ''; fadeIn(hands, { y: 0, dur: 700 });
  await wait(400); sub.style.opacity = ''; fadeIn(sub, { y: 8 }); seal.style.opacity = ''; fadeIn(seal, { y: 14, scale: 0.9 });
  await holdOn(seal, meters, ms, { onDown: () => { buzz(8); seal.classList.add('held'); }, onUp: () => seal.classList.remove('held') });
  seal.classList.remove('held'); seal.disabled = true;
  sfx.chime(); snd.clink(); buzz([20, 40, 20]);
  if (!calm()) anim(hands, [{ transform: 'none' }, { transform: 'translateY(-3%) rotate(-2deg)' }, { transform: 'translateY(2%) rotate(1.5deg)' }, { transform: 'none' }], { duration: 700, easing: 'ease-in-out' });
  const [x, y] = centre(hands, stage); burst(fx, x, y, { kind: 'star', n: 22, colors: GOLD, power: 0.8 });
  fadeOut(seal, { dur: 300 });
  vow.style.opacity = ''; anim(vow, [{ transform: 'translateY(16px) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 700, easing: EASE.spring });
  await wait(2600);
}

// ── 7 · Their moments, then the two of them under one umbrella ────────────────────────────────────────────────────────
async function moments(S) {
  const { ctx, stage } = S;
  if (!ctx.reel) return; // the reel is a Premium extra the creator turns on (kit.js context)
  const items = [];
  for (let i = 0; i < 3; i++) { if (ctx.videos[i]) items.push(ctx.videos[i]); if (ctx.pics.me[i]) items.push({ type: 'image', ...ctx.pics.me[i], alt: ctx.me }); if (ctx.pics.you[i]) items.push({ type: 'image', ...ctx.pics.you[i], alt: ctx.you }); }
  if (!items.length) return;
  const s = stage.scene('so-moments'), st = stories(items, { cls: 'so-st', label: 'Our moments' });
  s.append(st, h('p.so-mtitle', {}, h('b', { text: 'after the rain' }), h('span', { text: `${ctx.me} & ${ctx.you}` })));
  await cut(stage, s, { inn: [{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(75% at 50% 50%)' }], dur: 900 });
  await st.play(); st.stop();
}

const UMBRELLA = '<svg viewBox="0 0 320 214" aria-hidden="true"><defs><linearGradient id="soUm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb3c6"/><stop offset=".7" stop-color="#ee7396"/><stop offset="1" stop-color="#d4547b"/></linearGradient></defs>'
  + '<path d="M160 14C250 16 306 62 312 122c-17-14-35-14-52 0-17-14-34-14-50 0-17-14-33-14-50 0-17-14-33-14-50 0-17-14-35-14-52 0C14 62 70 16 160 14z" fill="url(#soUm)"/>'
  + '<path d="M160 14c-30 22-48 60-50 108-17-14-33-14-50 0 6-50 40-90 100-108zM160 14c30 22 48 60 50 108 17-14 33-14 50 0-6-50-40-90-100-108z" fill="#fff" opacity=".16"/>'
  + '<path d="M160 14C112 36 74 76 60 122M160 14c-24 26-44 62-50 108M160 14v108M160 14c24 26 44 62 50 108M160 14c48 22 86 62 100 108" stroke="#9b2c55" stroke-width="1.6" fill="none" opacity=".3"/>'
  + '<path d="M160 14V3" stroke="#6b3d22" stroke-width="4" stroke-linecap="round"/><path d="M160 122v74q0 12-11 12t-11-11" stroke="#6b3d22" stroke-width="5.5" fill="none" stroke-linecap="round"/></svg>';

async function theEnd(S, finale) {
  const { ctx, stage } = S;
  const s = stage.scene('so-end');
  const two = h('div.so-two', {}, photo(ctx.pics.you[0], 'p1', ctx.you), photo(ctx.pics.me[0], 'p2', ctx.me));
  const umb = h('div.so-umb', {}, h('i.so-canopy', { html: UMBRELLA }), two);
  const head = words('Thank you for staying.', 'h2', 'so-e1');
  const msg = ctx.text('message').split(/\n+/).filter(Boolean).map((t) => words(t, 'p', 'so-e2'));
  const sign = h('p.so-sign', { text: `— ${ctx.from}` });
  const box = h('div.so-ebox', {}, head, ...msg, sign);
  s.append(umb, box);
  [umb, head, sign, ...msg].forEach((x) => (x.style.opacity = 0));
  await cut(stage, s, { inn: [{ opacity: 0, transform: 'scale(1.04)' }, { opacity: 1, transform: 'none' }], dur: 900 });
  drift(s, { kind: 'spark', n: 14, colors: ['#fff6d8', '#ffd6e0', '#cfe3ff'], speed: 0.8 });
  umb.style.opacity = ''; anim(umb, [{ transform: 'translateY(-24px) scale(.92)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 1000, easing: EASE.spring }); sfx.chime();
  await wait(500); head.style.opacity = ''; fit(head); await rise(head, { stagger: 80 });
  for (const m of msg) { m.style.opacity = ''; await rise(m, { stagger: 40, dur: 600 }); }
  sign.style.opacity = ''; await fadeIn(sign, { y: 6 });
  finale(s);
  clearPanel(s, umb, box);
}
