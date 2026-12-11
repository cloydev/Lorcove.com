// Kilig Scanner: a love lab at night. The screen powers on like an old monitor; the guest ticks their symptoms, holds a
// thumb on the scanner while a heart monitor races, and watches the readings climb (butterflies counted, the kilig gauge
// pinned past the red). The lab searches its records for the cause: a redacted name decodes into the sender's, their
// photo inside an X-ray heart. The prescription is the creator's own words, signed Dr. {from}; every second opinion
// agrees; the capsule opens into hearts. The creator hears the symptoms, the slips, the second opinions and the dose.
import { h } from '../lib/dom.js';
import { anim, words, rise, fadeIn, fadeOut, wait, burst, buzz, sfx, stories, photo, EASE, calm, thin, rnd, fit, tap, centre } from './kit.js';
import { cut, typeOut, countTo, holdOn, clearPanel, snd } from './moves.js';

/** [icon, what the guest reads, the short name the creator reads] */
const SYMPTOMS = [
  ['📱', 'Smiling at my phone', 'phone smiles'],
  ['🦋', 'Butterflies in my tummy', 'butterflies'],
  ['🌙', 'Up late thinking of someone', 'up late'],
  ['🔁', 'Rereading our old chats', 'rereading chats'],
  ['🎧', 'Every love song is about us', 'love songs'],
  ['😳', 'Blushing at one name', 'blushing'],
];
const SLIPS = ['Keep it there 🫣', 'Almost! Hold still…', 'The lab needs the whole scan 🥺', 'No escaping this test 😌'];
const OPINIONS = [['🩺', 'Asking Dr. Internet…', 'Dr. Internet agrees.'], ['✨', 'Asking the stars…', 'The stars agree.'], ['🫀', 'Asking your heart directly…', 'Your heart agrees. Loudly.']];
const CYAN = ['#38e8ff', '#bff6ff', '#ffffff'], MAG = ['#ff4fd8', '#ffb3f0', '#ffffff'], PILL = ['#ff4fd8', '#38e8ff', '#ffffff', '#ffd1f4'];
const GLYPHS = '█▓▒░#%&@$*+=?<>/';

/** A thumbprint: loops around a core, each broken somewhere low on the left, and a few ridges sweeping under it (the cover draws the same). */
const PRINT = (() => {
  let d = '';
  for (let i = 0; i < 12; i++) {
    const rx = 5 + i * 4.6, ry = 7 + i * 5.6, g = ((112 + ((i * 47) % 50)) * Math.PI) / 180, w = ((26 + (i % 3) * 10) * Math.PI) / 180;
    const p = (a) => `${(60 + rx * Math.cos(a)).toFixed(1)} ${(70 + ry * Math.sin(a)).toFixed(1)}`;
    d += `<path d="M${p(g + w / 2)}A${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 1 ${p(g - w / 2 + Math.PI * 2)}"/>`;
  }
  for (let k = 0; k < 3; k++) { const y = 132 + k * 6; d += `<path d="M${6 + k * 6} ${y}Q60 ${y - 16 + k * 3} ${114 - k * 6} ${y}"/>`; }
  return `<svg viewBox="0 0 120 150" aria-hidden="true">${d}</svg>`;
})();
const beat = (x) => `M${x} 24H${x + 30}Q${x + 35} 18 ${x + 40} 24H${x + 46}L${x + 48} 27L${x + 51} 4L${x + 54} 34L${x + 57} 24H${x + 66}Q${x + 73} 14 ${x + 80} 24H${x + 100}`;
/** Two heartbeats side by side: the strip slides left by one, forever, so it never jumps. */
const ECG = `<svg viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true"><path d="${beat(0)}${beat(100)}"/></svg>`;
const XRAY = '<svg viewBox="0 0 200 180" aria-hidden="true"><path class="o" d="M100 172C60 140 8 108 8 58 8 26 32 6 60 6c20 0 34 12 40 26 6-14 20-26 40-26 28 0 52 20 52 52 0 50-52 82-92 114z"/>'
  + '<path class="i" d="M100 142C72 120 38 98 38 64c0-18 13-30 28-30 15 0 26 9 34 22 8-13 19-22 34-22 15 0 28 12 28 30 0 34-34 56-62 78z"/><path class="t" d="M100 20V2M100 178v-6M8 58H-6M192 58h14"/></svg>';
const LINK = '<svg viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 24H34L40 24L44 12L50 34L55 4L60 30L64 24H120" pathLength="1"/></svg>';

export async function play(ctx, stage, fx, { finale }) {
  const S = { ctx, stage, fx, lab: lab(ctx), picked: [], denial: false, tries: 0, opinions: 0, dose: 'Daily' };
  stage.el.prepend(S.lab);
  await boot(S);
  await symptoms(S);
  await scan(S);
  await analysis(S);
  await cause(S);
  await rx(S);
  await moments(S);
  await theEnd(S, finale);
}

// ── The lab ───────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Around every scene: a dark room, a grid, a band of light drifting down the glass, scanlines, the HUD's corners. */
function lab(ctx) {
  return h('div.ks-lab', { 'aria-hidden': 'true' }, h('i.ks-bg'), h('i.ks-grid'), h('i.ks-band'), h('i.ks-lines'), h('i.ks-vig'),
    h('div.ks-hud', {}, h('b.c1'), h('b.c2'), h('b.c3'), h('b.c4'), h('span.ks-tag.l', { text: 'LOVE LAB · KL-14' }), h('span.ks-tag.r', {}, h('i.ks-live'), 'LIVE'),
      h('span.ks-tag.b', { text: `PATIENT · ${String(ctx.to || '').toUpperCase()}` })),
    h('i.ks-flash'));
}

/** A redacted name decodes: random glyphs settle into its letters, left to right. */
function decode(el, text) {
  const target = Array.from(String(text));
  if (calm()) { el.textContent = text; return Promise.resolve(); }
  const t0 = performance.now(), dur = 900;
  return new Promise((res) => {
    const step = () => {
      const p = Math.min(1, (performance.now() - t0) / dur), fixed = Math.floor(p * target.length);
      el.textContent = target.map((c, i) => (i < fixed || /\s/.test(c) ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join('');
      if (p < 1) setTimeout(step, 45); else res();
    };
    step();
  });
}

/** A pen scratching across paper, for about as long as the words take. */
function scribble(n) { for (let i = 0, k = Math.min(10, 2 + Math.round(n / 5)); i < k; i++) sfx.noise(0.06, { f0: rnd(2600, 4200), q: 2.2, vol: 0.045, at: i * 0.09 }); }

// ── 1 · The monitor powers on ─────────────────────────────────────────────────────────────────────────────────────────
async function boot(S) {
  const { ctx, stage } = S;
  const s = stage.scene('ks-boot');
  const lines = ['LOVE LAB OS 14.2', '> powering kilig sensors ..... OK', '> calibrating butterflies ..... OK', '> warming up heart monitor ... OK', `> patient on file: ${ctx.to}`];
  const term = h('div.ks-term', {}, ...lines.map(() => h('p')));
  const title = h('h2.ks-title', {}, h('span', { text: 'KILIG' }), h('span', { text: 'SCANNER' }));
  const ready = h('p.ks-ready', {}, h('i'), h('span', { text: 'Diagnostic ready' }));
  s.append(term, title, ready);
  title.style.opacity = 0; ready.style.opacity = 0;
  // an old monitor: a dot, a line across, the picture, the glare fading
  sfx.tone('sine', 55, 46, 0.42, 0.22); sfx.noise(0.3, { type: 'highpass', f0: 2400, vol: 0.06 }); sfx.tone('sine', 7400, 7400, 0.7, 0.008, 0.1);
  if (!calm()) {
    anim(S.lab, [{ transform: 'scale(.03, .004)' }, { transform: 'scale(1, .004)', offset: 0.38 }, { transform: 'scale(1, .004)', offset: 0.5 }, { transform: 'none' }], { duration: 780, easing: 'cubic-bezier(.2,.8,.2,1)' });
    anim(S.lab.querySelector('.ks-flash'), [{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], { duration: 1100, easing: 'ease-out' });
    await wait(650);
  }
  await cut(stage, s, { inn: [{ opacity: 0 }, { opacity: 1 }], dur: 300 });
  for (let i = 0; i < lines.length; i++) {
    await typeOut(term.children[i], lines[i], { cps: i ? 80 : 44 });
    if (i) snd.beep(i === lines.length - 1 ? 1760 : 1320, 0, 0.05);
    await wait(i ? 110 : 260);
  }
  title.style.opacity = ''; sfx.tone('square', 110, 110, 0.4, 0.016); snd.beep(1976, 0.05, 0.06);
  await anim(title, [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 0.15, offset: 0.22 }, { opacity: 1, offset: 0.34 }, { opacity: 0.45, offset: 0.48 }, { opacity: 1 }], { duration: calm() ? 1 : 760 });
  ready.style.opacity = ''; fadeIn(ready, { y: 10 });
  await wait(1500);
}

// ── 2 · Symptoms ──────────────────────────────────────────────────────────────────────────────────────────────────────
async function symptoms(S) {
  const { stage } = S;
  const s = stage.scene('ks-sym');
  const q = words('Any of these lately?', 'h2', 'ks-q');
  const head = h('div.ks-head', {}, h('p.ks-step', { text: 'Step 1 · Symptoms' }), q, h('p.ks-sub', { text: 'Tick all that apply. The lab will know anyway.' }));
  const rows = SYMPTOMS.map(([e, t]) => h('button.ks-row', { type: 'button', 'aria-pressed': 'false' }, h('i.ks-box', { 'aria-hidden': 'true' }, h('b', { text: '✓' })),
    h('i.ks-ico', { text: e, 'aria-hidden': 'true' }), h('span', { text: t }), h('i.ks-sweep', { 'aria-hidden': 'true' })));
  const tick = (r, on, quiet = false) => {
    r.setAttribute('aria-pressed', String(on)); r.classList.toggle('on', on);
    if (!quiet) { snd.beep(on ? 1568 : 988, 0, 0.05); buzz(6); }
    if (on && !calm()) anim(r.querySelector('.ks-box b'), [{ transform: 'scale(0) rotate(-45deg)' }, { transform: 'scale(1.35)', offset: 0.6 }, { transform: 'none' }], { duration: 320, easing: EASE.out });
  };
  rows.forEach((r) => r.addEventListener('click', () => tick(r, r.getAttribute('aria-pressed') !== 'true')));
  const note = h('p.ks-note', { 'aria-live': 'polite' });
  const go = h('button.pl-btn.ks-go', { type: 'button' }, h('span', { text: 'Run diagnostic' }), h('i', { text: '⚡', 'aria-hidden': 'true' }));
  s.append(head, h('div.ks-list', { role: 'group', 'aria-label': 'Symptoms' }, ...rows), note, go);
  [head, go, ...rows].forEach((x) => (x.style.opacity = 0));
  await cut(stage, s, { out: [{ opacity: 1 }, { opacity: 0 }], inn: [{ opacity: 0 }, { opacity: 1 }], dur: 500 });
  head.style.opacity = ''; fit(q); rise(q, { stagger: 60 });
  rows.forEach((r, i) => { r.style.opacity = ''; anim(r, [{ transform: 'translateX(-14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 380, delay: 200 + i * 70, easing: EASE.out }); });
  await wait(calm() ? 0 : 700); go.style.opacity = ''; fadeIn(go, { y: 16 });
  await tap(go); sfx.pop(); buzz(10);
  go.disabled = true; rows.forEach((r) => (r.disabled = true)); fadeOut(go, { dur: 260 });
  let on = rows.filter((r) => r.classList.contains('on'));
  const say = (t) => { note.textContent = t; anim(note, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 300 }); };
  if (!on.length) {
    S.denial = true; say('Denial detected 🙈 Adding all of them.'); snd.glitch();
    for (const r of rows) { await wait(calm() ? 0 : 170); tick(r, true, true); snd.beep(1568, 0, 0.04); }
    on = rows;
  } else say(`${on.length} symptom${on.length === 1 ? '' : 's'} logged.`);
  S.picked = on.map((r) => SYMPTOMS[rows.indexOf(r)][2]);
  // into the lab's records: a light runs across each one
  if (!calm()) on.forEach((r, i) => anim(r.querySelector('.ks-sweep'), [{ transform: 'translateX(-110%)', opacity: 1 }, { transform: 'translateX(110%)', opacity: 1 }], { duration: 620, delay: i * 90, easing: EASE.io }));
  snd.scan(0.7);
  await wait(1500);
}

// ── 3 · The thumb scan ────────────────────────────────────────────────────────────────────────────────────────────────
async function scan(S) {
  const { stage, fx } = S;
  const s = stage.scene('ks-scan');
  const q = words('Hold your thumb here', 'h2', 'ks-q'), sub = h('p.ks-sub', { text: 'Don’t let go until the scan is done' });
  const head = h('div.ks-head', {}, h('p.ks-step', { text: 'Step 2 · Thumb scan' }), q, sub);
  const frame = h('i.ks-frame', { html: '<svg viewBox="0 0 100 120" preserveAspectRatio="none" aria-hidden="true"><rect x="2" y="2" width="96" height="116" rx="16" pathLength="1"/></svg>' });
  const lit = h('i.ks-fp.on', { html: PRINT }), bar = h('i.ks-bar'), ok = h('b.ks-ok', { text: '✓', 'aria-hidden': 'true' });
  const pad = h('button.ks-pad', { type: 'button', 'aria-label': 'Press and hold to scan your thumb' }, h('i.ks-glow'), h('i.ks-fp', { html: PRINT }), lit, bar, frame, ok);
  const strip = h('i.ks-strip', { html: ECG }), num = h('b', { text: '72' }), heart = h('i', { text: '♥', 'aria-hidden': 'true' });
  const mon = h('div.ks-mon', {}, h('div.ks-ecg', { 'aria-hidden': 'true' }, strip), h('p.ks-bpm', {}, heart, num, h('small', { text: 'BPM' })));
  s.append(head, pad, mon);
  [head, pad, mon].forEach((x) => (x.style.opacity = 0));
  await cut(stage, s, { out: [{ opacity: 1 }, { opacity: 0 }], inn: [{ opacity: 0 }, { opacity: 1 }], dur: 500 });
  head.style.opacity = ''; fit(q); rise(q, { stagger: 60 });
  await wait(250); pad.style.opacity = ''; fadeIn(pad, { y: 0, scale: 0.9, dur: 700 }); mon.style.opacity = ''; fadeIn(mon, { y: 14, delay: 200 });
  const ms = 2400;
  const trace = calm() ? null : strip.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-50%)' }], { duration: 2600, iterations: Infinity });
  const meters = [lit.animate([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: ms, fill: 'both' }),
    frame.querySelector('rect').animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: ms, fill: 'both' })];
  // the heart rate follows the scan: up while held, back down when let go; a beep on every beat while the thumb is there
  let held = false, done = false, raf = 0, last = 0, sweep = null;
  const tick = (t) => {
    const p = Math.max(0, Math.min(1, (meters[0].currentTime || 0) / ms)), v = Math.round(72 + p * 76);
    num.textContent = String(v); if (trace) trace.playbackRate = v / 72;
    if (held && t - last > 60000 / v) { last = t; snd.beep(700 + p * 900, 0, 0.03); if (!calm()) anim(heart, [{ transform: 'scale(1.45)' }, { transform: 'none' }], { duration: 260, easing: EASE.out }); }
    raf = !done && (held || (meters[0].playbackRate < 0 && p > 0)) ? requestAnimationFrame(tick) : 0;
  };
  const loop = () => { if (!raf && !done) raf = requestAnimationFrame(tick); };
  S.tries = await holdOn(pad, meters, ms, {
    onDown: () => {
      held = true; pad.classList.add('held'); buzz(8); sfx.loop('scan', { f0: 820, q: 8, vol: 0.018 });
      if (!calm()) sweep = bar.animate([{ transform: 'translateY(-8%)' }, { transform: 'translateY(92%)' }], { duration: 900, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
      loop();
    },
    onUp: (n) => {
      held = false; pad.classList.remove('held'); sfx.stop('scan'); if (sweep) { sweep.cancel(); sweep = null; }
      sub.textContent = SLIPS[(n - 1) % SLIPS.length]; snd.beep(330, 0, 0.06); buzz(20);
      if (!calm()) anim(sub, [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 320 });
      loop();
    },
  });
  done = true; held = false; cancelAnimationFrame(raf); sfx.stop('scan'); if (sweep) sweep.cancel();
  num.textContent = '148'; if (trace) trace.playbackRate = 148 / 72;
  pad.classList.remove('held'); pad.classList.add('done'); pad.disabled = true;
  snd.rise(); sfx.chime(); buzz([16, 40, 16]);
  anim(ok, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.15)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 460, easing: EASE.out });
  const [x, y] = centre(pad, stage); burst(fx, x, y, { kind: 'spark', n: 26, colors: CYAN, power: 0.7 });
  sub.textContent = 'Scan complete ✓';
  await wait(1600);
}

// ── 4 · The readings ──────────────────────────────────────────────────────────────────────────────────────────────────
/** Butterflies across the readings: each flies its own path once and leaves; their wings beat by themselves (CSS). */
function butterflies(layer) {
  if (calm()) return;
  const W = layer.clientWidth, H = layer.clientHeight;
  for (let i = 0, n = thin() ? 3 : 6; i < n; i++) {
    const b = h('i.ks-bfly', { style: { '--c': i % 2 ? '#ff4fd8' : '#38e8ff' } }, h('i.w.l'), h('i.w.r')); layer.append(b);
    const y0 = rnd(0.25, 0.8) * H, from = i % 2 ? -0.1 * W : 1.1 * W, to = i % 2 ? 1.1 * W : -0.1 * W, frames = [];
    for (let k = 0; k <= 8; k++) { const t = k / 8; frames.push({ transform: `translate(${(from + (to - from) * t).toFixed(0)}px, ${(y0 + Math.sin(t * Math.PI * 2 + i) * H * 0.08 - t * H * 0.12).toFixed(0)}px) rotate(${(Math.cos(t * Math.PI * 2 + i) * 14).toFixed(0)}deg)` }); }
    b.animate(frames, { duration: rnd(4200, 6200), delay: i * 420, easing: 'linear', fill: 'both' }).finished.then(() => b.remove(), () => b.remove());
  }
}

async function analysis(S) {
  const { stage, fx } = S;
  const s = stage.scene('ks-ana');
  let q = words('Analyzing…', 'h2', 'ks-q');
  const head = h('div.ks-head', {}, h('p.ks-step', { text: 'Step 3 · Results' }), q);
  const tile = (label, unit, extra = null) => { const b = h('b', { text: '0' }); return [h('div.ks-tile', {}, h('small', { text: label }), h('p.ks-val', {}, b, h('span', { text: unit })), extra), b]; };
  const blush = h('i.ks-blush', {}, h('b'));
  const [t1, b1] = tile('Heart rate', 'bpm'), [t2, b2] = tile('Butterflies', '/min'), [t3, b3] = tile('Smile index', '%'), [t4, b4] = tile('Blush', '', blush);
  b4.textContent = '…';
  const needle = h('i.ks-needle', {}, h('b')), pct = h('b', { text: '0' });
  const gauge = h('div.ks-gauge', {}, h('i.ks-arc'), h('i.ks-marks'), needle, h('i.ks-hub'), h('p.ks-pct', {}, pct, h('span', { text: '%' })), h('p.ks-glabel', { text: 'Kilig level' }));
  const alarm = h('p.ks-alarm', { text: '⚠ KILIG OVERLOAD ⚠' }), red = h('i.ks-red', { 'aria-hidden': 'true' }), flies = h('div.ks-flies', { 'aria-hidden': 'true' });
  const go = h('button.pl-btn.ks-go', { type: 'button' }, h('span', { text: 'Find the cause' }), h('i', { text: '🔍', 'aria-hidden': 'true' }));
  s.append(red, flies, head, h('div.ks-tiles', {}, t1, t2, t3, t4), gauge, alarm, go);
  [head, t1, t2, t3, t4, gauge, alarm, go].forEach((x) => (x.style.opacity = 0));
  await cut(stage, s, { out: [{ opacity: 1 }, { opacity: 0 }], inn: [{ opacity: 0 }, { opacity: 1 }], dur: 500 });
  head.style.opacity = ''; fit(q); rise(q, { stagger: 60 });
  await wait(300); snd.scan(0.6);
  [t1, t2, t3, t4].forEach((t, i) => { t.style.opacity = ''; anim(t, [{ transform: 'translateY(12px) scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 460, delay: i * 120, easing: EASE.out }); });
  await wait(calm() ? 0 : 520);
  butterflies(flies);
  await Promise.all([countTo(b1, 148, { from: 72, dur: 1300, tick: true }), countTo(b2, 1204, { dur: 1600, fmt: (v) => v.toLocaleString('en-US') }), countTo(b3, 99, { dur: 1400 }),
    anim(blush.firstChild, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(.92)' }], { duration: calm() ? 1 : 1400, easing: EASE.out }).then(() => { b4.textContent = 'Pink'; })]);
  const q2 = words('Results are in.', 'h2', 'ks-q'); q.replaceWith(q2); q = q2; fit(q); rise(q, { stagger: 60 });
  await wait(350);
  gauge.style.opacity = ''; await fadeIn(gauge, { y: 16, dur: 500 });
  // the needle swings past and settles on 97…
  const deg = (v) => -90 + v * 1.8;
  anim(needle, [{ transform: `rotate(${deg(0)}deg)` }, { transform: `rotate(${deg(99)}deg)`, offset: 0.55 }, { transform: `rotate(${deg(93)}deg)`, offset: 0.75 }, { transform: `rotate(${deg(97)}deg)` }], { duration: calm() ? 1 : 1700, easing: EASE.out });
  await countTo(pct, 97, { dur: 1600, tick: true });
  await wait(calm() ? 0 : 700);
  // …then the lab recalibrates: it was never 97
  gauge.classList.add('glitch'); snd.glitch(); buzz(14);
  for (let i = 0; i < 8 && !calm(); i++) { pct.textContent = String(Math.floor(rnd(10, 99))); await wait(55); }
  gauge.classList.remove('glitch'); gauge.classList.add('max'); pct.textContent = '100';
  anim(needle, [{ transform: `rotate(${deg(97)}deg)` }, { transform: `rotate(${deg(100) + 7}deg)`, offset: 0.4 }, { transform: `rotate(${deg(100) + 2}deg)`, offset: 0.6 }, { transform: `rotate(${deg(100) + 6}deg)`, offset: 0.8 }, { transform: `rotate(${deg(100) + 4}deg)` }], { duration: calm() ? 1 : 700 });
  alarm.style.opacity = ''; anim(alarm, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0.2 }, { opacity: 1 }, { opacity: 0.2 }, { opacity: 1 }], { duration: calm() ? 1 : 1200 });
  if (!calm()) anim(red, [{ opacity: 0 }, { opacity: 0.55, offset: 0.15 }, { opacity: 0, offset: 0.4 }, { opacity: 0.55, offset: 0.55 }, { opacity: 0, offset: 0.8 }, { opacity: 0 }], { duration: 1400 });
  for (let i = 0; i < 3; i++) { snd.beep(1760, i * 0.32, 0.07); snd.beep(1318, i * 0.32 + 0.16, 0.07); }
  buzz([30, 60, 30, 60, 30]);
  const [x, y] = centre(gauge, stage); burst(fx, x, y, { kind: 'spark', n: 30, colors: MAG, power: 0.8 });
  await wait(1300);
  go.style.opacity = ''; fadeIn(go, { y: 16 });
  await tap(go); sfx.pop(); buzz(10);
}

// ── 5 · The cause ─────────────────────────────────────────────────────────────────────────────────────────────────────
async function cause(S) {
  const { ctx, stage, fx } = S;
  const s = stage.scene('ks-cause');
  let q = words('Searching for the cause…', 'h2', 'ks-q');
  const head = h('div.ks-head', {}, h('p.ks-step', { text: 'Step 4 · Cause' }), q);
  const N = 16, recs = Array.from({ length: N }, (_, i) => h('p.ks-rec', {}, h('i', { text: `#${1000 + ((i * 7919) % 9000)}` }), h('b', { style: { width: `${34 + ((i * 37) % 30)}%` } }), h('small', { text: i === N - 2 ? 'match' : 'no match' })));
  const inner = h('div.ks-roll-in', {}, ...recs), roll = h('div.ks-roll', { 'aria-hidden': 'true' }, inner, h('i.ks-roll-hit'));
  const name = h('span.ks-red', { text: '█'.repeat(Math.max(6, Math.min(12, Array.from(String(ctx.from)).length))) });
  const holo = h('div.ks-holo', {}, photo(ctx.fromPics[0], 'ks-face', `Photo of ${ctx.from}`), h('i.ks-holo-lines'), h('i.ks-xray', { html: XRAY }));
  const card = h('div.ks-card', {}, holo, h('p.ks-found', { text: 'Cause identified' }), h('p.ks-name', {}, name), h('p.ks-match', {}, 'Match ', h('b', { text: '100%' })));
  const go = h('button.pl-btn.ks-go', { type: 'button' }, h('span', { text: 'See the prescription' }), h('i', { text: '💊', 'aria-hidden': 'true' }));
  s.append(head, roll, card, go);
  [head, roll, card, go].forEach((x) => (x.style.opacity = 0));
  await cut(stage, s, { out: [{ opacity: 1 }, { opacity: 0 }], inn: [{ opacity: 0 }, { opacity: 1 }], dur: 500 });
  head.style.opacity = ''; fit(q); rise(q, { stagger: 50 });
  roll.style.opacity = ''; fadeIn(roll, { y: 10 });
  // the records fly past, slow down and stop on one
  (async () => { for (let k = 0; k < 16 && !calm(); k++) { sfx.tick(); await wait(40 + k * k * 1.3); } })();
  await anim(inner, [{ transform: 'translateY(0)' }, { transform: `translateY(${((-(N - 3) / N) * 100).toFixed(3)}%)` }], { duration: calm() ? 1 : 2200, easing: 'cubic-bezier(.12,.6,.18,1)' });
  roll.classList.add('hit'); snd.beep(1760, 0, 0.08); snd.beep(2093, 0.12, 0.08); buzz(14);
  await wait(calm() ? 0 : 900);
  const q2 = words('Found it.', 'h2', 'ks-q'); q.replaceWith(q2); q = q2; fit(q); rise(q, { stagger: 60 });
  fadeOut(roll, { dur: 280 });
  // the record opens as a hologram: a line, then the picture
  card.style.opacity = ''; snd.scan(0.5);
  await anim(card, [{ transform: 'scale(.6, .02)', opacity: 1 }, { transform: 'scale(1, .02)', opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 620, easing: EASE.out });
  await wait(calm() ? 0 : 500);
  snd.glitch(); await decode(name, ctx.from); name.classList.add('on'); sfx.chime(); buzz([12, 30, 12]);
  const [x, y] = centre(holo, stage); burst(fx, x, y, { kind: 'heart', n: 18, colors: MAG, power: 0.6 });
  await wait(1300);
  go.style.opacity = ''; fadeIn(go, { y: 16 });
  await tap(go); sfx.pop(); buzz(10);
}

// ── 6 · The prescription ──────────────────────────────────────────────────────────────────────────────────────────────
async function rx(S) {
  const { ctx, stage } = S;
  const s = stage.scene('ks-rx');
  const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const lines = ctx.text('message').split(/\n+/).map((t) => t.trim()).filter(Boolean);
  const hand = (tag, text) => h(tag, {}, h('span', { text }));
  const hi = hand('p.ks-hi', ctx.text('line1')), items = lines.map((t) => hand('li', t)), sig = hand('p.ks-sig', `Dr. ${ctx.from}`);
  const effects = ctx.text('line2');
  const agreed = h('p.ks-agreed', { text: 'Confirmed by every doctor ✓' });
  const sheet = h('article.ks-sheet', {},
    h('header.ks-sh-top', {}, h('b', { text: 'LOVE LAB' }), h('span', { text: 'Rx · Prescription' })),
    h('p.ks-meta', {}, h('span', { text: `Patient: ${ctx.to}` }), h('span', { text: today })),
    hi, h('div.ks-rxbody', {}, h('i.ks-rxsym', { text: '℞', 'aria-hidden': 'true' }), h('ol.ks-items', {}, ...items)),
    effects ? h('p.ks-fx', {}, h('b', { text: 'Side effects: ' }), h('span', { text: effects })) : null,
    h('footer.ks-foot', {}, sig, h('small', { text: 'Attending physician · Love Lab' })), agreed);
  const daily = h('button.pl-btn.ks-take', { type: 'button' }, h('span', { text: 'Take it daily' }), h('i', { text: '💊', 'aria-hidden': 'true' }));
  const twice = h('button.pl-btn.ks-take.two', { type: 'button' }, h('span', { text: 'Double dose' }), h('i', { text: '💊💊', 'aria-hidden': 'true' }));
  const second = h('button.pl-btn.ghost.ks-second', { type: 'button' }, h('span', { text: 'Second opinion?' }), h('i', { text: '🩺', 'aria-hidden': 'true' }));
  const row = h('div.ks-choose', {}, h('div.ks-two', {}, daily, twice), second);
  const ico = h('i.ks-cico'), c1 = h('p.ks-c1'), c2 = h('p.ks-c2');
  const consult = h('div.ks-consult', { 'aria-live': 'polite' }, h('i.ks-spin'), ico, c1, c2);
  s.append(sheet, consult, row);
  sheet.style.opacity = 0; row.style.opacity = 0; consult.hidden = true; agreed.hidden = true;
  const writes = [hi, ...items, sig].map((x) => x.firstChild);
  if (!calm()) writes.forEach((w) => (w.style.clipPath = 'inset(0 100% 0 0)'));
  await cut(stage, s, { out: [{ opacity: 1 }, { opacity: 0 }], inn: [{ opacity: 0 }, { opacity: 1 }], dur: 500 });
  sheet.style.opacity = ''; snd.flip();
  await anim(sheet, [{ transform: 'translateY(60%) rotate(4deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 800, easing: EASE.out });
  // the doctor writes it out, line by line
  for (const w of writes) {
    if (calm()) break;
    const n = w.textContent.length; scribble(n);
    await anim(w, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' }], { duration: Math.min(1400, 240 + n * 36), easing: 'linear' });
  }
  row.style.opacity = ''; fadeIn(row, { y: 16 });
  const all = [daily, twice, second];
  for (;;) {
    const ac = new AbortController();
    const btn = await new Promise((res) => all.forEach((b) => b.addEventListener('click', () => res(b), { signal: ac.signal })));
    ac.abort();
    if (btn !== second) { S.dose = btn === twice ? 'Double' : 'Daily'; break; }
    // a second opinion: somebody else is asked, and they say the same name
    S.opinions++; const [e, ask, agree] = OPINIONS[S.opinions - 1];
    all.forEach((b) => (b.disabled = true)); sfx.pop();
    ico.textContent = e; c1.textContent = ''; c2.textContent = ''; consult.hidden = false;
    anim(sheet, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.94)', opacity: 0.25 }], { duration: 300 });
    await fadeIn(consult, { y: 10, dur: 300 });
    snd.scan(1.1); await typeOut(c1, ask, { cps: 46 }); await wait(calm() ? 0 : 900);
    c2.textContent = `${agree} It’s ${ctx.from}.`; snd.beep(1568, 0, 0.07); snd.beep(2093, 0.1, 0.07); buzz(12);
    anim(c2, [{ transform: 'scale(.8)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: EASE.out });
    await wait(1600);
    await fadeOut(consult, { dur: 260 }); consult.hidden = true;
    anim(sheet, [{ transform: 'scale(.94)', opacity: 0.25 }, { transform: 'none', opacity: 1 }], { duration: 300 });
    all.forEach((b) => (b.disabled = false));
    if (S.opinions >= OPINIONS.length) {
      second.disabled = true; await anim(second, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.6)' }], { duration: 300 }); second.hidden = true;
      agreed.hidden = false; anim(agreed, [{ transform: 'scale(1.6) rotate(-8deg)', opacity: 0 }, { transform: 'rotate(-3deg)', opacity: 1 }], { duration: calm() ? 1 : 380, easing: EASE.out }); snd.stamp();
    }
  }
  all.forEach((b) => (b.disabled = true));
  ctx.send({ symptoms: S.denial ? 'denial (all of them)' : S.picked.join(', '), tries: S.tries, opinions: S.opinions, dose: S.dose });
  sfx.pop(); buzz(12); fadeOut(row, { dur: 300 });
  anim(sheet, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(30%) scale(.9)', opacity: 0 }], { duration: calm() ? 1 : 600, easing: EASE.in });
  await capsule(S, s, S.dose === 'Double' ? 2 : 1);
}

/** The capsule (or two) drops in, lands, and breaks open into hearts. */
async function capsule(S, s, n) {
  const { stage, fx } = S;
  const H = stage.el.clientHeight;
  const pills = Array.from({ length: n }, (_, i) => h('div.ks-pill', { style: { '--x': n === 1 ? '0' : i ? '1' : '-1' } }, h('i.a'), h('i.b')));
  const said = words(n === 2 ? 'Double dose. Bold. 💗' : 'Treatment started 💗', 'h2', 'ks-big');
  const box = h('div.ks-said', {}, said);
  s.append(...pills, box); said.style.opacity = 0;
  await Promise.all(pills.map((p, i) => anim(p, [{ transform: `translateY(${(-H * 0.7).toFixed(0)}px) rotate(-50deg)` }, { transform: 'translateY(0) rotate(14deg)', offset: 0.68 }, { transform: 'translateY(-6%) rotate(-6deg)', offset: 0.84 }, { transform: 'none' }],
    { duration: calm() ? 1 : 900, delay: i * 170, easing: 'cubic-bezier(.5,0,.7,1)' }).then(() => { snd.clink(); buzz(10); })));
  await wait(calm() ? 0 : 450);
  sfx.pop(); sfx.kiss(); buzz([20, 40, 20]);
  for (const p of pills) {
    anim(p.querySelector('.a'), [{ transform: 'none', opacity: 1 }, { transform: 'translate(-70%, -40%) rotate(-38deg)', opacity: 0 }], { duration: calm() ? 1 : 700, easing: EASE.out });
    anim(p.querySelector('.b'), [{ transform: 'none', opacity: 1 }, { transform: 'translate(70%, 35%) rotate(34deg)', opacity: 0 }], { duration: calm() ? 1 : 700, easing: EASE.out });
    const [x, y] = centre(p, stage); burst(fx, x, y, { kind: 'heart', n: 26, colors: PILL, power: 1 });
  }
  sfx.sparkle();
  said.style.opacity = ''; fit(said); await rise(said, { stagger: 70 });
  await wait(1700);
}

// ── 7 · Case files, then the match ────────────────────────────────────────────────────────────────────────────────────
async function moments(S) {
  const { ctx, stage } = S;
  if (!ctx.reel) return; // the reel is a Premium extra the creator turns on (kit.js context)
  const items = [];
  for (let i = 0; i < 3; i++) { if (ctx.videos[i]) items.push(ctx.videos[i]); if (ctx.pics.you[i]) items.push({ type: 'image', ...ctx.pics.you[i], alt: ctx.you }); if (ctx.pics.me[i]) items.push({ type: 'image', ...ctx.pics.me[i], alt: ctx.me }); }
  if (!items.length) return;
  const s = stage.scene('ks-moments'), st = stories(items, { cls: 'ks-st', label: 'Case files' });
  s.append(st, h('p.ks-mtitle', {}, h('b', { text: 'Case files' }), h('span', { text: `${ctx.you} & ${ctx.me}` })));
  // it opens like the monitor did: from a line across the middle
  await cut(stage, s, { inn: [{ clipPath: 'inset(49.5% 0 49.5% 0)' }, { clipPath: 'inset(0 0 0 0)' }], dur: 700 });
  await st.play(); st.stop();
}

async function theEnd(S, finale) {
  const { ctx, stage } = S;
  const s = stage.scene('ks-end');
  const link = h('i.ks-link', { html: LINK });
  const pair = h('div.ks-duo', {}, photo(ctx.pics.you[0], 'p1', ctx.you), link, photo(ctx.pics.me[0], 'p2', ctx.me), h('b.ks-100', { text: 'MATCH 100%' }));
  const head = words('Diagnosis: in love.', 'h2', 'ks-e1');
  const sub = h('p.ks-e2', { text: 'Prognosis: forever. No cure needed.' });
  const sign = h('p.ks-sign', { text: `— Dr. ${ctx.from}` });
  const box = h('div.ks-ebox', {}, head, sub, sign);
  s.append(pair, box);
  [pair, head, sub, sign].forEach((x) => (x.style.opacity = 0));
  await cut(stage, s, { inn: [{ opacity: 0, transform: 'scale(1.04)' }, { opacity: 1, transform: 'none' }], dur: 900 });
  pair.style.opacity = ''; fadeIn(pair, { y: 20, scale: 0.94 });
  link.querySelector('path').animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: calm() ? 1 : 1100, delay: calm() ? 0 : 350, fill: 'both', easing: 'ease-in-out' });
  snd.beep(1318, 0.35, 0.05); snd.beep(1318, 0.8, 0.05); snd.heartbeat(0.5);
  await wait(900); head.style.opacity = ''; fit(head); await rise(head, { stagger: 70 });
  sub.style.opacity = ''; await fadeIn(sub, { y: 8 });
  sign.style.opacity = ''; await fadeIn(sign, { y: 6 });
  finale(s);
  clearPanel(s, pair, box);
}
