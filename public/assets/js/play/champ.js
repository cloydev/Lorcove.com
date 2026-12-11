// Countdown Champ: New Year's Eve on a city rooftop. Champ, a boxing coach (an original cartoon: a tarsier with very
// big gloves and the new year on his headband), trains the guest for the last fight of the year: every tap is a punch on
// the heavy bag, ten to one, until the old year is knocked off the roof. Then the sky is theirs: every tap launches a
// firework. The finale is a fight poster with the two of them in the same corner. The music is Auld Lang Syne
// (traditional, public domain) as a stadium march; every sound effect is made here.
import { h } from '../lib/dom.js';
import { anim, words, rise, fadeIn, fadeOut, wait, burst, buzz, sfx, stories, photo, EASE, calm, thin, rnd, pick, fit, tap } from './kit.js';
import { cut, clearPanel, hop, typeOut } from './moves.js';

const GOLD = ['#ffc93c', '#fff3c4', '#ff9f1c'];
const SHOW = [['#ff4d6d', '#ffd6e0', '#ffffff'], ['#4cc9f0', '#caf0f8', '#ffffff'], ['#ffc93c', '#fff3c4', '#ff9f1c'], ['#f72585', '#ffd6ff', '#b5179e'], ['#80ed99', '#c7f9cc', '#ffffff']];
const POW = ['POW!', 'BAM!', 'WHAM!', 'BOOM!', 'KAPOW!'];
const BULBS = ['#ffd98a', '#ff8fab', '#8ecae6', '#ffd98a', '#b9fbc0'];
/** The year being welcomed: from July on, the next one. */
const newYear = () => { const d = new Date(); return d.getMonth() >= 6 ? d.getFullYear() + 1 : d.getFullYear(); };
/** A boxing glove, fingers up (the guard), thumb on the left. Colours in CSS (.g1 leather, .g2 cuff). */
const GLOVE = '<svg viewBox="0 0 100 100" aria-hidden="true"><path class="g1" d="M20 60C11 40 19 16 43 10c21-5 43 4 46 27 2 15-3 27-13 35l-4 4H29z"/><path fill="rgba(0,0,0,.18)" d="M21 61c9 9 32 13 55 11l-4 4H29z"/>'
  + '<path class="g1" d="M31 64c-12 2-21-6-19-16 1-8 9-12 15-7 7 6 9 17 4 23z"/><path class="g2" d="M28 74h45l-3 21H31z"/><path fill="#fff" d="M28.6 79h43.8l-.7 5H29.3z"/>'
  + '<path d="M42 19c11-4 25-1 31 9" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="5" stroke-linecap="round"/></svg>';
/** Champ, front on: big round ears, a round head, enormous amber eyes, trunks and a gold belt, the year on his headband
 * (its knot and tails on the right). The cover (views/guest/covers/champ.php) draws the same figure. */
const tarsier = (yr) => '<svg viewBox="0 0 160 200" aria-hidden="true">'
  + '<ellipse class="fur" cx="33" cy="42" rx="21" ry="26" transform="rotate(-22 33 42)"/><ellipse class="ear" cx="34" cy="44" rx="12" ry="16" transform="rotate(-22 34 44)"/>'
  + '<ellipse class="fur" cx="127" cy="42" rx="21" ry="26" transform="rotate(22 127 42)"/><ellipse class="ear" cx="126" cy="44" rx="12" ry="16" transform="rotate(22 126 44)"/>'
  + '<path class="fur" d="M54 120c0-14 11-24 26-24s26 10 26 24v32c0 13-11 21-26 21s-26-8-26-21z"/><ellipse class="face" cx="80" cy="134" rx="15" ry="18"/>'
  + '<path class="fur" d="M62 170l-5 17h-13c-5 0-5 7 1 7h25l3-23z"/><path class="fur" d="M98 170l5 17h13c5 0 5 7-1 7h-25l-3-23z"/>'
  + '<path class="trunks" d="M52 148h56l5 27c-10 4-22 4-30 1l-3-11-3 11c-8 3-20 3-30-1z"/><rect class="belt" x="51" y="144" width="58" height="9" rx="3"/><rect x="73" y="142.5" width="14" height="12" rx="2.5" fill="#fff3c4"/>'
  + '<circle class="fur" cx="80" cy="64" r="42"/><ellipse class="face" cx="80" cy="76" rx="33" ry="27"/>'
  + '<path class="band" d="M115 41l17-7-4 9 5 6-18-1z"/><path class="band" d="M42 40c22-11 54-11 76 0l-1 10c-22-10-52-10-74 0z"/>'
  + `<text x="80" y="41.5" text-anchor="middle" font-size="9.5" font-weight="900" fill="#fff" style="font-family:'Lorcove Punch','Google Sans Flex',sans-serif;letter-spacing:.6px">${yr}</text>`
  + '<circle cx="61" cy="69" r="17.5" fill="#2a1a0c"/><circle cx="99" cy="69" r="17.5" fill="#2a1a0c"/><circle class="iris" cx="61" cy="69" r="14.5"/><circle class="iris" cx="99" cy="69" r="14.5"/>'
  + '<circle cx="61" cy="70" r="8.5" fill="#120a04"/><circle cx="99" cy="70" r="8.5" fill="#120a04"/>'
  + '<circle cx="56.5" cy="64" r="3.8" fill="#fff"/><circle cx="94.5" cy="64" r="3.8" fill="#fff"/><circle cx="65" cy="74" r="1.6" fill="#fff"/><circle cx="103" cy="74" r="1.6" fill="#fff"/>'
  + '<path d="M76.5 87h7l-3.5 3.6z" fill="#4a2a18"/><path d="M70 94q10 8 20 0" fill="none" stroke="#4a2a18" stroke-width="3" stroke-linecap="round"/></svg>';

export async function play(ctx, stage, fx, { finale, alive = () => true }) {
  const NEW = newYear();
  const S = { ctx, stage, fx, alive, you: ctx.to, them: ctx.from, NEW, OLD: NEW - 1 };
  stage.el.prepend(city(S));
  const s = stage.scene('ch-gym'), U = build(S, s);
  await open(S, U, s); if (!alive()) return;
  await greet(S, U, s); if (!alive()) return;
  const r = await countdown(S, U, s); if (!r || !alive()) return;
  ctx.send({ secs: r.secs, fireworks: 0, year: String(NEW) });
  const n = await fireworks(S, U, s); if (!alive()) return;
  ctx.send({ secs: r.secs, fireworks: n, year: String(NEW) });
  await say(U, n > 0 ? 'That’s my champ! 🏆' : 'Champ of the year! 🏆', { ms: 700 });
  if (!alive()) return;
  await moments(S); if (!alive()) return;
  await ending(S, finale);
}

// ── Sounds, made on the spot ───────────────────────────────────────────────────────────────────────────────────────
const chirp = () => { for (let i = 0; i < 3; i++) sfx.tone('sine', rnd(1700, 2300), rnd(2300, 2900), 0.05, 0.04, i * 0.075); }; // Champ talks
const fuse = () => sfx.tone('sine', 520, 1600, 0.55, 0.03);
const bang = () => { sfx.thud(); sfx.noise(0.6, { type: 'lowpass', f0: 1600, f1: 300, vol: 0.22 }); for (let i = 0; i < 7; i++) sfx.noise(0.03, { f0: rnd(2600, 6000), q: 3, vol: 0.09, at: 0.18 + i * rnd(0.03, 0.08) }); };
const boom = () => { sfx.tone('sine', 90, 34, 1, 0.8); sfx.noise(0.35, { type: 'lowpass', f0: 420, f1: 110, vol: 0.45 }); };

function shake(el, px = 8, ms = 320) {
  if (calm() || !el) return;
  anim(el, [0, 1, 2, 3, 4, 5].map((k) => ({ transform: k === 5 ? 'none' : `translate(${rnd(-px, px).toFixed(1)}px, ${rnd(-px, px).toFixed(1)}px)` })), { duration: ms, easing: 'linear', fill: 'none' });
}

// ── The rooftop: night sky, the moon, searchlights, a skyline with lit windows and a countdown billboard, string
// lights over the roof, the steel rig the bag hangs from ──────────────────────────────────────────────────────────
function towers(n, tall, col, lit) {
  let x = -2, rects = '', wins = '';
  for (let k = 0; k < n && x < 102; k++) {
    const w = rnd(6, 11), hh = rnd(12, 38 * tall);
    rects += `<rect x="${x.toFixed(1)}" y="${(40 - hh).toFixed(1)}" width="${w.toFixed(1)}" height="${(hh + 1).toFixed(1)}"/>`;
    for (let wy = 40 - hh + 2; wy < 38.5; wy += 2.7) for (let wx = x + 1.1; wx < x + w - 1.4; wx += 1.9) if (Math.random() < lit) wins += `<rect x="${wx.toFixed(1)}" y="${wy.toFixed(1)}" width=".9" height="1.25"/>`;
    x += w + rnd(0.3, 1.6);
  }
  return `<svg viewBox="0 0 100 40" preserveAspectRatio="none"><g fill="${col}">${rects}</g><g fill="#ffd98a" opacity=".75">${wins}</g></svg>`;
}
/** One wire across the roof, dipping in the middle, with eleven bulbs hanging from it (left/top in % of the box). */
function lights() {
  const at = (t) => [(1 - t) * (1 - t) * -2 + 2 * (1 - t) * t * 50 + t * t * 102, (1 - t) * (1 - t) * 8 + 2 * (1 - t) * t * 80 + t * t * 2];
  const bulbs = [];
  for (let k = 1; k < 12; k++) { const [x, y] = at(k / 12); bulbs.push(h('i.ch-bulb', { style: { left: `${x.toFixed(1)}%`, top: `${y.toFixed(1)}%`, '--c': BULBS[k % BULBS.length] } })); }
  return h('i.ch-lights', { html: '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M-2 8Q50 80 102 2"/></svg>' }, ...bulbs);
}
function city(S) {
  S.yr = h('b.ch-yr', { text: String(S.OLD) });
  const board = h('div.ch-board', {}, h('small', { text: 'Countdown' }), S.yr);
  return h('div.ch-city', { 'aria-hidden': 'true' }, h('i.ch-sky'), h('i.ch-stars'), h('i.ch-moon'), h('i.ch-spot.l'), h('i.ch-spot.r'),
    h('i.ch-skyline.back', { html: towers(20, 0.95, '#1b2257', 0.26) }), board, h('i.ch-skyline.front', { html: towers(14, 0.7, '#10153b', 0.4) }),
    h('i.ch-roof'), lights(), h('i.ch-rig'), h('i.ch-pad'));
}

function build(S, s) {
  const { ctx } = S;
  const U = {};
  U.annText = h('span', { text: '' });
  U.ann = h('p.ch-ann', {}, h('i', { text: '🎙️', 'aria-hidden': 'true' }), U.annText);
  U.hudSub = h('small', { text: `vs ${S.OLD}` });
  U.hud = h('div.ch-hud', {}, photo(ctx.toPics[0], 'ch-hph', S.you), h('p', {}, h('b', { text: S.you }), U.hudSub));
  U.gloveL = h('i.ch-glove.l', { html: GLOVE }); U.gloveR = h('i.ch-glove.r', { html: GLOVE });
  U.body = h('div.ch-cb', {}, h('i.ch-svg', { html: tarsier(S.NEW) }), U.gloveL, U.gloveR);
  U.cw = h('div.ch-cw', {}, U.body);
  U.champ = h('div.ch-champ', { 'aria-hidden': 'true' }, U.cw);
  U.num = h('b.ch-num', { text: '10' });
  U.bagBody = h('div.ch-bagb', {}, h('i.ch-band'), h('i.ch-band.b2'), U.num);
  U.bag = h('div.ch-bag', { 'aria-hidden': 'true' }, h('i.ch-chain'), U.bagBody);
  U.say = h('p.ch-say', { 'aria-live': 'polite' });
  U.hintText = h('span');
  U.hint = h('p.ch-hint', {}, U.hintText);
  s.append(U.ann, U.hud, U.bag, U.champ, U.say, U.hint);
  [U.ann, U.hud, U.bag, U.champ, U.hint].forEach((x) => (x.style.opacity = 0));
  return U;
}

/** Champ says something: the bubble pops, he chirps and bounces. */
async function say(U, text, { ms = 1400 } = {}) {
  U.say.textContent = text;
  anim(U.say, [{ opacity: 0, transform: 'translateY(16px) scale(.86)' }, { opacity: 1, transform: 'none' }], { duration: calm() ? 1 : 360, easing: EASE.spring });
  chirp();
  if (!calm()) anim(U.body, [{ transform: 'none' }, { transform: 'translateY(-4%) rotate(-3deg)', offset: 0.4 }, { transform: 'none' }], { duration: 420, easing: 'ease-out', fill: 'none' });
  await wait(calm() ? ms + 400 : ms + text.length * 28);
}
const unsay = (U) => fadeOut(U.say, { dur: 220, y: -6 });
/** The line at the bottom; its words pulse (on the span: the fade holds the line's own opacity). */
function hint(U, text, pulse = true) {
  U.hintText.textContent = text; U.hint.classList.toggle('pulse', pulse);
  U.hint.style.opacity = ''; return fadeIn(U.hint, { y: 8 });
}

// ── The announcer, tonight's challenger, the coach ─────────────────────────────────────────────────────────────────
async function open(S, U, s) {
  const { stage, ctx } = S;
  await stage.show(s, { how: 'fade', dur: 600 });
  U.ann.style.opacity = ''; fadeIn(U.ann, { y: -10, dur: 400 });
  sfx.bell(1);
  await typeOut(U.annText, 'Ladies and gentlemen…', { cps: 24, sound: false });
  await wait(calm() ? 200 : 700);
  // tonight's challenger: the guest, on a gold card
  const card = h('div.ch-card', {}, h('p.ch-corner', { text: 'The challenger' }), photo(ctx.toPics[0], 'ch-cph', S.you), h('p.ch-cname', { text: S.you }));
  s.append(card);
  U.annText.textContent = `Tonight: ${S.you} vs ${S.OLD}`;
  sfx.cheer(); boom(); buzz([10, 30, 10]);
  if (!calm()) anim(card, [{ transform: 'scale(.4) rotate(-10deg)', opacity: 0 }, { transform: 'scale(1.06) rotate(2deg)', opacity: 1, offset: 0.6 }, { transform: 'rotate(-2deg)', opacity: 1 }], { duration: 620, easing: EASE.out });
  await wait(calm() ? 600 : 2200);
  // the card shrinks into the corner badge
  const a = card.getBoundingClientRect(), b = U.hud.getBoundingClientRect();
  sfx.whoosh();
  await anim(card, [{ transform: 'rotate(-2deg)', opacity: 1 }, { transform: `translate(${(b.left + b.width / 2 - a.left - a.width / 2).toFixed(1)}px, ${(b.top + b.height / 2 - a.top - a.height / 2).toFixed(1)}px) scale(.2)`, opacity: 0 }], { duration: calm() ? 1 : 560, easing: EASE.io });
  card.remove();
  U.hud.style.opacity = ''; fadeIn(U.hud, { y: -6, dur: 320 });
  // the coach jumps in from the left
  U.annText.textContent = 'And in your corner… CHAMP!';
  U.champ.style.opacity = '';
  sfx.whoosh();
  const off = U.champ.offsetLeft + U.champ.offsetWidth + 20; // hop() lands at from + (dx, dy): start off the left edge, land at home
  await hop(U.champ, off, 0, { top: 160, dur: 760, from: [-off, 0] });
  sfx.thud(); buzz(14); sfx.cheer();
  U.cw.classList.add('idle');
  await wait(calm() ? 200 : 500);
}

async function greet(S, U, s) {
  const { ctx } = S;
  await say(U, ctx.text('line1'), { ms: 1300 });
  await say(U, `${S.them} hired me to train you for the last fight of ${S.OLD}.`, { ms: 1300 });
  await say(U, 'Ten punches. Count it down with me! 🔟', { ms: 1000 });
  const go = h('button.pl-btn.ch-go', { type: 'button' }, h('span', { text: 'Gloves on' }), h('i', { text: '🥊', 'aria-hidden': 'true' }));
  const on = tap(go);
  s.append(go); await fadeIn(go, { y: 14 });
  await on;
  sfx.bell(2); buzz(12); fadeOut(go, { dur: 200 }).then(() => go.remove());
  await unsay(U);
}

// ── The countdown: one tap, one punch, ten to one ──────────────────────────────────────────────────────────────────
function hitPoint(U, stage) {
  const b = U.bagBody.getBoundingClientRect(), a = stage.el.getBoundingClientRect();
  return [b.left - a.left + b.width * 0.14, b.top - a.top + b.height * 0.72];
}
function throwPunch(S, U, big) {
  const { stage, fx } = S;
  sfx.punch(big); buzz(big ? [20, 30, 40] : 10);
  const [x, y] = hitPoint(U, stage);
  burst(fx, x, y, { kind: 'spark', n: big ? 26 : 12, colors: GOLD, power: big ? 1 : 0.6, up: 0, gravity: 0.4 });
  if (calm()) return;
  anim(U.gloveR, [{ transform: 'none' }, { transform: `translate(${big ? 170 : 135}%, -10%) rotate(80deg) scale(${big ? 1.45 : 1.2})`, offset: 0.35 }, { transform: 'none' }], { duration: big ? 460 : 260, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'none' });
  anim(U.body, [{ transform: 'none' }, { transform: 'rotate(6deg) translateX(5%)', offset: 0.35 }, { transform: 'none' }], { duration: big ? 480 : 300, easing: 'ease-out', fill: 'none' });
  if (!big) anim(U.bag, [{ transform: 'none' }, { transform: 'rotate(-5deg)', offset: 0.22 }, { transform: 'rotate(2.5deg)', offset: 0.55 }, { transform: 'rotate(-.8deg)', offset: 0.8 }, { transform: 'none' }], { duration: 900, easing: 'ease-out', fill: 'none' });
  const w = h('b.ch-pow', { text: pick(POW), style: { left: `${x.toFixed(0)}px`, top: `${y.toFixed(0)}px`, '--r': `${rnd(-16, 10).toFixed(0)}deg` } }); fx.append(w);
  anim(w, [{ transform: 'rotate(var(--r)) scale(.3)', opacity: 0 }, { transform: 'rotate(var(--r)) scale(1.15)', opacity: 1, offset: 0.3 }, { transform: 'translateY(-40%) rotate(var(--r))', opacity: 0 }], { duration: 640, easing: 'ease-out', fill: 'none' }).then(() => w.remove());
}
function setNumber(U, n) {
  const old = U.num.cloneNode(true); old.classList.add('gone'); U.bagBody.append(old);
  U.num.textContent = String(n);
  sfx.tone('square', 600 + n * 40, 600 + n * 40, 0.05, 0.035);
  if (calm()) { old.remove(); return; }
  anim(old, [{ transform: 'none', opacity: 1 }, { transform: 'translate(-30%, -50%) scale(1.8) rotate(-18deg)', opacity: 0 }], { duration: 420, easing: 'ease-out' }).then(() => old.remove());
  anim(U.num, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: EASE.out, fill: 'none' });
}

async function countdown(S, U, s) {
  const { alive, ctx } = S;
  // the bag swings in on its chain, overshoots, settles
  U.bag.style.opacity = '';
  sfx.whoosh();
  await anim(U.bag, [{ transform: 'rotate(-80deg)' }, { transform: 'rotate(9deg)', offset: 0.55 }, { transform: 'rotate(-3deg)', offset: 0.8 }, { transform: 'none' }], { duration: calm() ? 1 : 1100, easing: 'ease-out' });
  sfx.thud();
  U.annText.textContent = `Final round · ${S.OLD}`;
  hint(U, 'Tap anywhere to punch! 🥊');
  let n = 10, t0 = 0;
  return new Promise((resolve) => {
    const press = async (e) => {
      if (!alive()) { off(); return; }
      if (e && e.target && e.target.closest && e.target.closest('button, a, .pl-sound')) return;
      if (e && e.cancelable) e.preventDefault();
      if (n <= 0) return;
      if (!t0) t0 = performance.now();
      U.hint.classList.remove('pulse');
      const last = n === 1;
      throwPunch(S, U, last);
      n--;
      if (!last) { setNumber(U, n); return; }
      off();
      const secs = Math.max(1, Math.round((performance.now() - t0) / 1000));
      await knockout(S, U, s);
      resolve(alive() ? { secs } : null);
    };
    const keys = (e) => { if (e.key === ' ' || e.key === 'Enter') { if (e.target && e.target.closest && e.target.closest('button, input, textarea')) return; e.preventDefault(); if (!e.repeat) press(null); } };
    const off = () => { s.removeEventListener('pointerdown', press); document.removeEventListener('keydown', keys); };
    s.addEventListener('pointerdown', press); if (ctx.mode !== 'editor') document.addEventListener('keydown', keys);
  });
}

async function knockout(S, U, s) {
  const { stage } = S;
  // the chain snaps and the bag, with the old year on it, flies off the roof
  U.num.textContent = String(S.OLD);
  const fly = anim(U.bag, [{ transform: 'none', opacity: 1 }, { transform: 'translate(60%, -24%) rotate(-50deg)', opacity: 1, offset: 0.4 }, { transform: 'translate(170%, 60%) rotate(-150deg)', opacity: 0 }], { duration: calm() ? 1 : 950, easing: 'cubic-bezier(.3,.6,.4,1)' });
  const ko = h('p.ch-ko', { text: 'K.O.!' }); s.append(ko);
  boom(); shake(s, 14, 420); sfx.bell(3);
  if (!calm()) anim(ko, [{ transform: 'scale(3) rotate(-12deg)', opacity: 0 }, { transform: 'scale(.9) rotate(-5deg)', opacity: 1, offset: 0.5 }, { transform: 'rotate(-5deg)', opacity: 1 }], { duration: 520, easing: EASE.out });
  fadeOut(U.hint, { dur: 250 });
  await fly; U.bag.style.visibility = 'hidden';
  await wait(calm() ? 300 : 900);
  // the billboard turns over to the new year
  U.annText.textContent = `${S.OLD}: knocked out 🏆`;
  U.hudSub.textContent = `${S.NEW} champ 🏆`;
  await flipBoard(S);
  fadeOut(ko, { dur: 300, y: -20 }).then(() => ko.remove());
  const ny = h('div.ch-ny', { role: 'img', 'aria-label': `Happy New Year ${S.NEW}` }, h('small', { text: 'Happy New Year' }), h('b', { text: String(S.NEW) }));
  s.append(ny);
  if (!calm()) anim(ny, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 640, easing: EASE.out });
  sfx.cheer(); buzz([12, 50, 12, 50, 30]);
  // Champ celebrates: gloves up
  const up = [{ transform: 'none' }, { transform: 'translate(-12%, -92%) rotate(-14deg)' }], upR = [{ transform: 'none' }, { transform: 'translate(12%, -92%) rotate(14deg)' }];
  if (!calm()) { anim(U.gloveL, up, { duration: 380, easing: EASE.spring }); anim(U.gloveR, upR, { duration: 380, easing: EASE.spring }); }
  const r = stage.el.getBoundingClientRect();
  for (let k = 0; k < 3; k++) { launch(S, r.width * rnd(0.2, 0.8), r.height * rnd(0.1, 0.3)); await wait(calm() ? 120 : 380); }
  await wait(calm() ? 300 : 900);
  if (!calm()) { anim(U.gloveL, [...up].reverse(), { duration: 420, easing: EASE.io }); anim(U.gloveR, [...upR].reverse(), { duration: 420, easing: EASE.io }); }
}
async function flipBoard(S) {
  const yr = S.yr;
  if (calm()) { yr.textContent = String(S.NEW); yr.classList.add('new'); return; }
  await anim(yr, [{ transform: 'none' }, { transform: 'scaleY(0)' }], { duration: 160, easing: EASE.in });
  yr.textContent = String(S.NEW); yr.classList.add('new'); sfx.sparkle();
  await anim(yr, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 220, easing: EASE.out });
}

// ── Fireworks: tap the sky ─────────────────────────────────────────────────────────────────────────────────────────
function launch(S, x, y) {
  const { fx, stage } = S;
  const r = stage.el.getBoundingClientRect(), from = r.height * 0.92, col = pick(SHOW);
  fuse();
  const pop = () => {
    bang();
    burst(fx, x, y, { kind: 'spark', n: thin() ? 18 : 36, colors: col, power: 1, up: 0, gravity: 0.25, size: 1.1 });
    if (calm()) return;
    const fl = h('i.ch-flash', { style: { left: `${x.toFixed(0)}px`, top: `${y.toFixed(0)}px`, '--c': col[0] } }); fx.append(fl);
    anim(fl, [{ transform: 'scale(.2)', opacity: 0.9 }, { transform: 'scale(2.2)', opacity: 0 }], { duration: 650, easing: 'ease-out', fill: 'none' }).then(() => fl.remove());
  };
  if (calm()) { pop(); return; }
  const rk = h('i.ch-rocket', { style: { left: `${x.toFixed(0)}px`, top: `${from.toFixed(0)}px` } }); fx.append(rk);
  anim(rk, [{ transform: 'translateY(0)', opacity: 1 }, { transform: `translateY(${(y - from).toFixed(0)}px)`, opacity: 1 }], { duration: 560, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'none' }).then(() => { rk.remove(); pop(); });
}

async function fireworks(S, U, s) {
  const { stage, alive, ctx } = S;
  U.annText.textContent = `Welcome, ${S.NEW}! 🎆`;
  hint(U, 'Tap the sky to launch fireworks 🎆');
  const done = h('button.pl-btn.ch-go', { type: 'button' }, h('span', { text: 'Finish' }), h('i', { text: '🥂', 'aria-hidden': 'true' }));
  const finished = tap(done);
  let count = 0, over = false, idle = 0;
  return new Promise((resolve) => {
    const end = () => {
      if (over) return; over = true; off(); clearTimeout(idle);
      fadeOut(U.hint, { dur: 250 }); if (done.isConnected) fadeOut(done, { dur: 200 }).then(() => done.remove());
      resolve(count);
    };
    const fire = (x, y) => {
      launch(S, x, y); count++; U.hint.classList.remove('pulse');
      if (count === 3) { U.hint.classList.add('up'); s.append(done); fadeIn(done, { y: 14 }); }
      clearTimeout(idle); idle = setTimeout(end, 10000);
      if (count >= 14) setTimeout(end, 900);
    };
    const press = (e) => {
      if (!alive()) { off(); return; }
      if (e.target && e.target.closest && e.target.closest('button, a, .pl-sound')) return;
      if (e.cancelable) e.preventDefault();
      const r = stage.el.getBoundingClientRect();
      fire(e.clientX - r.left, Math.max(r.height * 0.1, Math.min(e.clientY - r.top, r.height * 0.55)));
    };
    const keys = (e) => { if (e.key === ' ' || e.key === 'Enter') { if (e.target && e.target.closest && e.target.closest('button, input, textarea')) return; e.preventDefault(); if (!e.repeat) { const r = stage.el.getBoundingClientRect(); fire(r.width * rnd(0.15, 0.85), r.height * rnd(0.12, 0.45)); } } };
    const off = () => { s.removeEventListener('pointerdown', press); document.removeEventListener('keydown', keys); };
    s.addEventListener('pointerdown', press); if (ctx.mode !== 'editor') document.addEventListener('keydown', keys);
    idle = setTimeout(end, 14000); // nobody tapping: the show goes on without them
    finished.then(() => { sfx.pop(); end(); });
  });
}

// ── The reel: Premium, turned on by the creator ───────────────────────────────────────────────────────────────────
async function moments(S) {
  const { ctx, stage } = S;
  if (!ctx.reel) return; // the reel is a Premium extra the creator turns on (kit.js context)
  const items = [{ type: 'title', text: `Our ${S.OLD} highlights`, sub: `${ctx.from} & ${ctx.to}` }];
  for (let i = 0; i < 3; i++) { if (ctx.videos[i]) items.push(ctx.videos[i]); if (ctx.pics.you[i]) items.push({ type: 'image', ...ctx.pics.you[i], alt: ctx.you }); if (ctx.pics.me[i]) items.push({ type: 'image', ...ctx.pics.me[i], alt: ctx.me }); }
  if (items.length < 3) return;
  const s = stage.scene('ch-moments'), st = stories(items, { cls: 'ch-st', label: `Our ${S.OLD} highlights`, titleMs: 2000 });
  s.append(st);
  await cut(stage, s, { inn: [{ opacity: 0, transform: 'scale(1.06)' }, { opacity: 1, transform: 'none' }], dur: 700 });
  await st.play(); st.stop();
}

// ── The end: a fight poster, the two of them in the same corner ────────────────────────────────────────────────────
async function ending(S, finale) {
  const { ctx, stage } = S;
  const s = stage.scene('ch-end');
  const fighter = (name, pic, side) => h(`figure.ch-f.${side}`, {}, photo(pic, 'ch-fph', name), h('figcaption', { text: name }));
  const eye = h('p.ch-eye', { text: `Main event · ${S.NEW}` });
  const poster = h('div.ch-poster', {}, h('i.ch-rays', { 'aria-hidden': 'true' }),
    h('p.ch-team', { text: 'Same corner' }),
    h('div.ch-fighters', {}, fighter(S.them, ctx.fromPics[0], 'red'), h('b.ch-amp', { text: '&', 'aria-hidden': 'true' }), fighter(S.you, ctx.toPics[0], 'blue')),
    h('p.ch-pyr', { text: String(S.NEW) }), h('i.ch-mini', { html: tarsier(S.NEW), 'aria-hidden': 'true' }));
  const head = words(ctx.text('line2'), 'h2', 'ch-e1');
  const msg = ctx.text('message').split(/\n+/).filter(Boolean).map((t) => words(t, 'p', 'ch-e2'));
  const sign = h('p.ch-sign', { text: `— ${ctx.from} & Champ 🥊` });
  const box = h('div.ch-ebox', {}, head, ...msg, sign);
  s.append(eye, poster, box);
  [eye, head, sign, ...msg].forEach((x) => (x.style.opacity = 0));
  await cut(stage, s, { out: [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.06)' }], inn: [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], dur: 760 });
  eye.style.opacity = ''; fadeIn(eye, { y: -10, dur: 500 });
  boom(); sfx.bell(1); buzz([10, 40, 10]);
  if (!calm()) anim(poster, [{ transform: 'scale(1.25)', opacity: 0 }, { transform: 'scale(.97)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: EASE.out });
  const r = stage.el.getBoundingClientRect();
  for (let k = 0; k < 2; k++) { launch(S, r.width * (k ? 0.8 : 0.2), r.height * rnd(0.1, 0.2)); await wait(calm() ? 80 : 260); }
  await wait(calm() ? 100 : 500);
  head.style.opacity = ''; fit(head); await rise(head, { stagger: 60 });
  for (const m of msg) { m.style.opacity = ''; await rise(m, { stagger: 40, dur: 650 }); }
  sign.style.opacity = ''; await fadeIn(sign, { y: 6 });
  finale(s);
  clearPanel(s, poster, box);
}
