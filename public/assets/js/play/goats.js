// Mehppy Birthday: a barn, string lights, and a choir of five goats in party hats, booked to sing Happy Birthday to the
// one who opens the link. They need a conductor: each tap is the next note, bleated by the goat whose pitch it is, and
// the song goes as fast or as slow as the guest taps. Then a cake, a wish (held), three candles (tapped), and the baby
// goat eats the cake. The tune is Happy Birthday (Mildred and Patty Hill, 1893), in the public domain; every bleat is
// made on the spot in the browser.
import { h } from '../lib/dom.js';
import { anim, words, rise, fadeIn, fadeOut, wait, burst, buzz, sfx, stories, photo, EASE, calm, thin, rnd, pick, centre, fit, tap } from './kit.js';
import { cut, clearPanel, holdOn } from './moves.js';
import { music } from '../renderer/audio.js';

const PARTY = ['#ff5d8f', '#4cc9f0', '#ffd23f', '#8ac926', '#ffffff', '#ff8c42'];
const HZ = { Bb3: 233.08, D4: 293.66, F4: 349.23, G4: 392.0, A4: 440.0, Bb4: 466.16, C5: 523.25, D5: 587.33, Eb5: 622.25, F5: 698.46 };
// [note, beats, syllable]: N1 and N2 are the guest's name in two halves; a syllable ending in '-' runs into the next one (one word on screen)
const SONG = [['F4', .75, 'Hap-'], ['F4', .25, 'py'], ['G4', 1, 'birth-'], ['F4', 1, 'day'], ['Bb4', 1, 'to'], ['A4', 2, 'you'],
  ['F4', .75, 'Hap-'], ['F4', .25, 'py'], ['G4', 1, 'birth-'], ['F4', 1, 'day'], ['C5', 1, 'to'], ['Bb4', 2, 'you'],
  ['F4', .75, 'Hap-'], ['F4', .25, 'py'], ['F5', 1, 'birth-'], ['D5', 1, 'day'], ['Bb4', 1, 'dear'], ['A4', 1, 'N1'], ['G4', 1.5, 'N2'],
  ['Eb5', .75, 'Hap-'], ['Eb5', .25, 'py'], ['D5', 1, 'birth-'], ['Bb4', 1, 'day'], ['C5', 1, 'to'], ['Bb4', 3, 'you']];
const LINE_AT = [0, 6, 12, 19, SONG.length];
const VOICE = { F4: 0, G4: 1, A4: 1, Bb4: 2, C5: 2, D5: 3, Eb5: 3, F5: 4 }; // low to high, left to right
const GOATS = [{ cls: 'papa', flutter: 9, pan: -0.6 }, { cls: 'white', flutter: 11, pan: -0.3 }, { cls: 'lead', flutter: 11, pan: 0 }, { cls: 'black', flutter: 12, pan: 0.3 }, { cls: 'baby', flutter: 15, pan: 0.6 }];
const SLOW = ['Very… dramatic. The goats loved the drama.', 'A slow, emotional ballad. Two goats cried.'];
const FAST = ['Speedrun! The goats are out of breath.', 'That was fast. The baby goat is still singing.'];
const GOOD = ['Perfect tempo. The goats approve.', 'Maestro! The goats want you on tour.'];

/** A goat, front on: ears, little horns, a long soft face with sideways pupils, a muzzle and a beard. Fur in CSS. */
const GOAT = '<svg viewBox="0 0 120 140" aria-hidden="true">'
  + '<ellipse class="fur" cx="60" cy="132" rx="38" ry="26"/>'
  + '<path class="horn" d="M45 31C41 15 31 9 24 13c8 2 13 9 15 20z"/><path class="horn" d="M75 31c4-16 14-22 21-18-8 2-13 9-15 20z"/>'
  + '<ellipse class="fur2" cx="22" cy="52" rx="19" ry="8.5" transform="rotate(-22 22 52)"/><ellipse class="ear" cx="22" cy="52" rx="12" ry="4" transform="rotate(-22 22 52)"/>'
  + '<ellipse class="fur2" cx="98" cy="52" rx="19" ry="8.5" transform="rotate(22 98 52)"/><ellipse class="ear" cx="98" cy="52" rx="12" ry="4" transform="rotate(22 98 52)"/>'
  + '<path class="fur" d="M60 22c22 0 30 16 28 36-2 22-10 42-28 46-18-4-26-24-28-46-2-20 6-36 28-36z"/>'
  + '<path class="fur2" d="M52 24c3-6 13-6 16 0-3 4-13 4-16 0z"/>'
  + '<ellipse cx="47" cy="56" rx="8.5" ry="7.5" fill="#fff"/><ellipse cx="73" cy="56" rx="8.5" ry="7.5" fill="#fff"/>'
  + '<rect x="42.5" y="54.3" width="9" height="3.6" rx="1.8" fill="#1d1a1a"/><rect x="68.5" y="54.3" width="9" height="3.6" rx="1.8" fill="#1d1a1a"/>'
  + '<circle cx="50" cy="53" r="1.4" fill="#fff"/><circle cx="76" cy="53" r="1.4" fill="#fff"/>'
  + '<ellipse class="muz" cx="60" cy="88" rx="16.5" ry="13"/><ellipse cx="54" cy="84" rx="2.4" ry="1.6" fill="#6b3b33"/><ellipse cx="66" cy="84" rx="2.4" ry="1.6" fill="#6b3b33"/>'
  + '<path class="fur2" d="M54 101c2 11 5 16 7 16 1-5 3-10 5-15z"/></svg>';
const HEART = '<svg viewBox="0 0 100 90" aria-hidden="true"><path d="M50 86C24 68 4 52 4 30 4 14 16 4 30 4c9 0 16 5 20 13 4-8 11-13 20-13 14 0 26 10 26 26 0 22-20 38-46 56z"/></svg>';

export async function play(ctx, stage, fx, { finale, alive = () => true }) {
  const S = { ctx, stage, fx, alive, you: ctx.to, them: ctx.from };
  stage.el.prepend(barn());
  const s = stage.scene('gt-stage'), U = build(S, s);
  await open(S, U, s); if (!alive()) return;
  await hello(S, U); if (!alive()) return;
  const r = await conduct(S, U, s); if (!r || !alive()) return;
  ctx.send({ notes: r.notes, bpm: r.bpm });
  const c = await cake(S, U, s); if (!c || !alive()) return;
  ctx.send({ notes: r.notes, bpm: r.bpm, wished: c.wished, candles: c.candles });
  await moments(S); if (!alive()) return;
  await ending(S, U, finale);
}

/** A goat's "meh", made on the spot: a buzzy tone through a nasal "eh" that slides up into the note and flutters. */
function bleat(f, dur = 0.4, { vol = 0.2, flutter = 11, pan = 0, at = 0 } = {}) {
  if (!sfx.ok) return;
  try {
    const c = sfx.ctx, t = c.currentTime + at, end = t + dur + 0.1;
    const o = c.createOscillator(), lfo = c.createOscillator(), wob = c.createGain(), lp = c.createBiquadFilter(), f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(), trem = c.createGain(), tg = c.createGain(), g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f * 0.93, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.075); o.frequency.setValueAtTime(f, t + dur * 0.72); o.frequency.exponentialRampToValueAtTime(f * 0.945, end);
    lfo.frequency.value = flutter; wob.gain.value = f * 0.022; lfo.connect(wob); wob.connect(o.frequency);
    lp.type = 'lowpass'; lp.Q.value = 0.7; lp.frequency.setValueAtTime(650, t); lp.frequency.exponentialRampToValueAtTime(4800, t + 0.06); // the "m", then the mouth opens
    f1.type = 'peaking'; f1.frequency.value = 640; f1.Q.value = 2.4; f1.gain.value = 9;
    f2.type = 'peaking'; f2.frequency.value = 1780; f2.Q.value = 3.2; f2.gain.value = 7;
    trem.gain.value = 0.55; tg.gain.value = 0.45; lfo.connect(tg); tg.connect(trem.gain); // loud-soft-loud: the bleat
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03); g.gain.setValueAtTime(vol, t + Math.max(0.05, dur * 0.8)); g.gain.exponentialRampToValueAtTime(0.0001, end);
    o.connect(lp); lp.connect(f1); f1.connect(f2); f2.connect(trem); trem.connect(g);
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(sfx.out); } else g.connect(sfx.out);
    o.start(t); lfo.start(t); o.stop(end + 0.02); lfo.stop(end + 0.02);
  } catch { /* no sound then */ }
}
const chomp = (at = 0) => { sfx.noise(0.07, { type: 'lowpass', f0: 900, vol: 0.4, at }); sfx.tone('sine', 140, 70, 0.06, 0.25, at); };
const burp = () => bleat(118, 0.55, { vol: 0.28, flutter: 22 });

/** The guest's name in two halves for the two notes of "dear ___". */
function halves(name) {
  const parts = String(name).match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy]*$|[^aeiouy](?=[^aeiouy]))?/gi) || [];
  if (parts.length < 2 || parts.join('') !== name) return [name, '~'];
  const k = Math.ceil(parts.length / 2); return [parts.slice(0, k).join(''), parts.slice(k).join('')];
}

// ── The barn: plank walls, a warm glow, string lights, bunting, a wooden stage ─────────────────────────────────────
function barn() {
  // two wires hang in curves (quadratic, in % of the barn): the bulbs and the flags sit on them
  const q = (t, a, b, c) => (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c;
  const W1 = [-2, 3.2, 50, 15, 102, 3.2], W2 = [-2, 8, 50, 18.5, 102, 8];
  const at = (w, t) => [q(t, w[0], w[2], w[4]), q(t, w[1], w[3], w[5])];
  const bulbs = Array.from({ length: 11 }, (_, k) => { const [x, y] = at(W1, (k + 0.5) / 11); return h('i.gt-bulb', { style: { left: `${x.toFixed(2)}%`, top: `${y.toFixed(2)}%`, '--c': PARTY[k % 4] } }); });
  const flags = Array.from({ length: 9 }, (_, k) => { const t = (k + 0.5) / 9, [x, y] = at(W2, t), slope = (q(t + 0.01, W2[1], W2[3], W2[5]) - y) / (q(t + 0.01, W2[0], W2[2], W2[4]) - x); return h('i.gt-flag', { style: { left: `${x.toFixed(2)}%`, top: `${y.toFixed(2)}%`, '--c': PARTY[k % 5], '--r': `${(Math.atan(slope * 0.46) * 57.3).toFixed(1)}deg` } }); });
  const wires = h('i.gt-wires', { html: `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M${W1.slice(0, 2)} Q${W1.slice(2, 4)} ${W1.slice(4)}"/><path d="M${W2.slice(0, 2)} Q${W2.slice(2, 4)} ${W2.slice(4)}"/></svg>` });
  return h('div.gt-barn', { 'aria-hidden': 'true' }, h('i.gt-wall'), h('i.gt-glow'), h('i.gt-beam'), wires, ...bulbs, ...flags, h('i.gt-floor'));
}

function goat(g, k) {
  return h(`div.gt-goat.${g.cls}`, { style: { '--k': k } }, h('div.gt-gw', {}, h('i.gt-svg', { html: GOAT }), h('i.gt-mouth'), h('i.gt-hat'), g.cls === 'lead' ? h('i.gt-bow') : null));
}

function build(S, s) {
  const { ctx } = S;
  const U = {};
  U.star = h('div.gt-star', {}, h('i.gt-frame'), photo(ctx.toPics[0], 'gt-ph', S.you), h('p.gt-plate', {}, h('small', { text: 'Birthday star' }), h('b', { text: S.you })));
  U.goats = GOATS.map(goat);
  U.choir = h('div.gt-choir', {}, ...U.goats);
  U.bales = h('div.gt-bales', { 'aria-hidden': 'true' }, ...GOATS.map(() => h('i.gt-bale')));
  U.say = h('p.gt-say', { 'aria-live': 'polite' });
  U.lyric = h('p.gt-lyric', { 'aria-live': 'off' });
  U.hint = h('p.gt-hint');
  U.shade = h('i.gt-shade', { 'aria-hidden': 'true' }); // lights out (.gt-dark on the stage)
  U.doors = h('div.gt-doors', { 'aria-hidden': 'true' }, h('i.gt-door.l'), h('i.gt-door.r'), h('p.gt-sign', { text: 'Goat choir · tonight only' }));
  s.append(U.star, U.choir, U.bales, U.say, U.lyric, U.hint, U.shade, U.doors);
  return U;
}

/** The lead goat (or any) says something: the bubble pops, the goat opens its mouth and bleats a little. */
async function say(S, U, text, { ms = 1500, who = 2, pitch = 'C5' } = {}) {
  U.say.textContent = text; U.say.style.setProperty('--x', `${10 + who * 20}cqw`);
  anim(U.say, [{ opacity: 0, transform: 'translateY(16px) scale(.86)' }, { opacity: 1, transform: 'none' }], { duration: calm() ? 1 : 380, easing: EASE.spring });
  sing(S, U, who, HZ[pitch], 0.32, { vol: 0.13, note: false });
  await wait(calm() ? ms + 400 : ms + text.length * 26);
}
const unsay = (U) => fadeOut(U.say, { dur: 220, y: -6 });

/** One goat sings a note: it pops up, its mouth opens, a ♪ floats away. */
function sing(S, U, k, f, dur, { vol = 0.2, note = true } = {}) {
  const g = U.goats[k], w = g.firstChild, m = w.querySelector('.gt-mouth');
  bleat(f, dur, { vol, flutter: GOATS[k].flutter, pan: GOATS[k].pan });
  if (calm()) return;
  anim(w, [{ transform: 'none' }, { transform: 'translateY(-9%) scale(1.06, .97)', offset: 0.3 }, { transform: 'translateY(-4%) scale(1.02)', offset: 0.7 }, { transform: 'none' }], { duration: Math.max(320, dur * 1000 + 120), easing: 'ease-out', fill: 'none' });
  anim(m, [{ transform: 'scaleY(.18)' }, { transform: 'scaleY(1)', offset: 0.18 }, { transform: 'scaleY(.8)', offset: 0.8 }, { transform: 'scaleY(.18)' }], { duration: Math.max(260, dur * 1000), easing: 'ease-out', fill: 'none' });
  if (!note) return;
  const [x, y] = centre(m, S.stage), n = h('b.gt-n', { text: pick(['♪', '♫', '♪']), style: { left: `${x.toFixed(0)}px`, top: `${(y - 10).toFixed(0)}px`, color: pick(PARTY) } });
  S.fx.append(n);
  anim(n, [{ transform: 'translate(-50%, 0) scale(.4) rotate(-10deg)', opacity: 0 }, { transform: 'translate(-50%, -60%) scale(1.15) rotate(6deg)', opacity: 1, offset: 0.2 }, { transform: `translate(${rnd(-120, 20).toFixed(0)}%, -360%) scale(.9) rotate(${rnd(-25, 25).toFixed(0)}deg)`, opacity: 0 }],
    { duration: 1300, easing: 'ease-out', fill: 'none' }).then(() => n.remove());
}

// ── The doors open, the lights come on, the goats tune up ────────────────────────────────────────────────────────
async function open(S, U, s) {
  const { stage } = S;
  [U.star, U.choir, U.bales].forEach((x) => (x.style.opacity = 0));
  stage.el.classList.add('gt-dark');
  await stage.show(s, { how: 'fade', dur: 500 });
  await wait(calm() ? 100 : 380);
  // the doors swing open on a warm light
  const [l, r] = U.doors.querySelectorAll('.gt-door'), sign = U.doors.querySelector('.gt-sign');
  sfx.noise(0.9, { type: 'lowpass', f0: 500, f1: 260, vol: 0.12, attack: 0.1 }); // the creak of a heavy door
  sfx.tone('sawtooth', 160, 230, 0.5, 0.025); sfx.tone('sawtooth', 210, 150, 0.6, 0.02, 0.35);
  fadeOut(sign, { dur: 300, y: -20 });
  await Promise.all([anim(l, [{ transform: 'perspective(900px) rotateY(0deg)' }, { transform: 'perspective(900px) rotateY(-104deg)' }], { duration: calm() ? 1 : 1300, easing: EASE.io }),
    anim(r, [{ transform: 'perspective(900px) rotateY(0deg)' }, { transform: 'perspective(900px) rotateY(104deg)' }], { duration: calm() ? 1 : 1300, easing: EASE.io })]);
  U.doors.remove();
  stage.el.classList.remove('gt-dark');
  // the string lights, one by one
  const bulbs = [...stage.el.querySelectorAll('.gt-bulb')];
  for (const [k, b] of bulbs.entries()) { b.classList.add('on'); sfx.tick(); if (!calm()) await wait(55 + k * 4); }
  U.star.style.opacity = ''; fadeIn(U.star, { y: -20, scale: 0.92, dur: 700 });
  U.bales.style.opacity = ''; fadeIn(U.bales, { y: 30, dur: 520 });
  await wait(calm() ? 100 : 320);
  // the goats pop up from behind the hay, each with its tuning note
  U.choir.style.opacity = '';
  for (const [k, g] of U.goats.entries()) {
    if (!calm()) anim(g.firstChild, [{ transform: 'translateY(80%)' }, { transform: 'translateY(-10%)', offset: 0.6 }, { transform: 'none' }], { duration: 520, easing: EASE.out, fill: 'backwards' });
    sing(S, U, k, HZ[['F4', 'A4', 'C5', 'D5', 'F5'][k]], 0.34, { vol: 0.14, note: false });
    await wait(calm() ? 60 : 300);
  }
  U.choir.classList.add('idle');
  await wait(calm() ? 100 : 500);
}

// ── Hello: who they are, the booking, the baton ───────────────────────────────────────────────────────────────────
async function hello(S, U) {
  const { ctx, stage } = S;
  await say(S, U, ctx.text('line1'), { ms: 1300 });
  await say(S, U, `${S.them} booked us for your birthday, ${S.you}.`, { ms: 1400, pitch: 'Bb4' });
  await unsay(U);
  // the booking slip
  const slip = h('div.gt-ticket', {}, h('p.gt-tk-h', {}, h('b', { text: 'Goat Choir' }), h('small', { text: 'Booking slip' })),
    h('div.gt-tk-row', {}, photo(ctx.fromPics[0], 'gt-tk-ph', S.them), h('dl', {},
      h('dt', { text: 'For' }), h('dd', { text: S.you }), h('dt', { text: 'Booked by' }), h('dd', { text: S.them }),
      h('dt', { text: 'Songs' }), h('dd', { text: 'Happy Birthday (goat version)' }), h('dt', { text: 'Payment' }), h('dd', { text: 'One (1) cake 🎂' }))),
    h('i.gt-stamp', { text: 'Confirmed' }));
  const ok = h('button.pl-btn.gt-go', { type: 'button' }, h('span', { text: 'Okay?!' }), h('i', { text: '🐐', 'aria-hidden': 'true' }));
  const okd = tap(ok); // the button joins the page only when it fades in, and it listens from the start
  stage.now.append(slip);
  await anim(slip, [{ transform: 'translateY(-130%) rotate(-8deg)', opacity: 0 }, { transform: 'translateY(4%) rotate(2deg)', opacity: 1, offset: 0.7 }, { transform: 'rotate(-1.5deg)', opacity: 1 }], { duration: calm() ? 1 : 760, easing: EASE.out });
  const st = slip.querySelector('.gt-stamp');
  await wait(calm() ? 100 : 380);
  anim(st, [{ transform: 'rotate(-14deg) scale(2.4)', opacity: 0 }, { transform: 'rotate(-14deg) scale(.92)', opacity: 1, offset: 0.7 }, { transform: 'rotate(-14deg)', opacity: 1 }], { duration: calm() ? 1 : 360, easing: EASE.out });
  sfx.stamp(); buzz(12);
  stage.now.append(ok);
  await fadeIn(ok, { y: 14, delay: 300 });
  await okd;
  sfx.pop();
  fadeOut(ok, { dur: 200 }); await anim(slip, [{ transform: 'rotate(-1.5deg)', opacity: 1 }, { transform: 'translateY(40%) rotate(10deg) scale(.8)', opacity: 0 }], { duration: calm() ? 1 : 420, easing: EASE.in });
  slip.remove(); ok.remove();
  await say(S, U, 'One problem: our conductor ate his baton.', { ms: 1300, who: 4, pitch: 'F5' });
  await say(S, U, `So you conduct, ${S.you}. One tap, one note.`, { ms: 1400 });
  const go = h('button.pl-btn.gt-go', { type: 'button' }, h('span', { text: 'Pick up the baton' }), h('i', { text: '🎼', 'aria-hidden': 'true' }));
  const gone = tap(go);
  stage.now.append(go);
  await fadeIn(go, { y: 14 });
  await gone;
  sfx.sparkle(); fadeOut(go, { dur: 200 }).then(() => go.remove()); unsay(U);
}

// ── The song: one tap, one note ───────────────────────────────────────────────────────────────────────────────────
async function conduct(S, U, s) {
  const { ctx, stage, fx, alive } = S;
  const [n1, n2] = halves(S.you);
  const syl = SONG.map(([, , t]) => (t === 'N1' ? `${n1}-` : t === 'N2' ? n2 : t));
  let k = 0, line = -1, lastTap = 0; const gaps = [];
  const showLine = (ln) => {
    line = ln; const ws = []; let w = null;
    for (let j = LINE_AT[ln]; j < LINE_AT[ln + 1]; j++) {
      const t = syl[j], join = t.endsWith('-');
      if (!w) { w = h('span.gt-w'); ws.push(w); }
      w.append(h('span', { text: join ? t.slice(0, -1) : t, 'data-k': j }));
      if (!join) w = null;
    }
    U.lyric.replaceChildren(...ws);
    if (!calm()) anim(U.lyric, [{ opacity: 0, transform: 'translateY(40%)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: EASE.out, fill: 'none' });
  };
  const ducked = music.playing; if (ducked) music.duck(true);
  U.lyric.style.opacity = '1'; showLine(0); // its stylesheet keeps it hidden until now
  U.hint.textContent = 'Tap anywhere, one tap per note'; U.hint.classList.add('pulse'); fadeIn(U.hint, { y: 8 });
  const baton = (e) => {
    const r = stage.el.getBoundingClientRect(), x = (e && e.clientX ? e.clientX - r.left : r.width / 2), y = (e && e.clientY ? e.clientY - r.top : r.height * 0.7);
    if (!calm()) burst(fx, x, y, { kind: 'star', n: thin() ? 3 : 6, colors: PARTY, power: 0.35, gravity: 0.25, size: 0.7 });
  };
  return new Promise((resolve) => {
    let idle = 0;
    const nudge = () => { clearTimeout(idle); idle = setTimeout(() => { if (!alive() || k >= SONG.length) return; const g = Math.floor(rnd(0, 5)); sing(S, U, g, HZ.Bb4 * 0.9, 0.28, { vol: 0.07, note: false }); U.hint.classList.add('pulse'); nudge(); }, 2800); };
    const press = (e) => {
      if (!alive()) { off(); return; }
      if (e && e.target && e.target.closest && e.target.closest('button, a, .pl-sound')) return;
      if (e && e.cancelable) e.preventDefault();
      if (k >= SONG.length) return;
      const now = performance.now(); if (lastTap) gaps.push(now - lastTap); lastTap = now;
      const [n, beats] = SONG[k], per = gaps.length ? Math.min(900, Math.max(220, median(gaps.slice(-4)))) : 520;
      if (LINE_AT.includes(k) && LINE_AT.indexOf(k) !== line && k < SONG.length) showLine(LINE_AT.indexOf(k));
      const dur = Math.min(1.6, Math.max(0.2, beats * per / 1000 * 0.92));
      sing(S, U, VOICE[n], HZ[n], dur);
      const span = U.lyric.querySelector(`[data-k="${k}"]`); if (span) { span.classList.add('sung'); if (!calm()) anim(span, [{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-30%) scale(1.25)' }, { transform: 'none' }], { duration: 300, easing: EASE.spring, fill: 'none' }); }
      baton(e); buzz(6); U.hint.classList.remove('pulse');
      k++; nudge();
      if (k === SONG.length) { off(); clearTimeout(idle); finish(); }
    };
    const keys = (e) => { if (e.key === ' ' || e.key === 'Enter') { if (e.target && e.target.closest && e.target.closest('button, input, textarea')) return; e.preventDefault(); if (!e.repeat) press(null); } };
    const off = () => { s.removeEventListener('pointerdown', press); document.removeEventListener('keydown', keys); };
    s.addEventListener('pointerdown', press); if (ctx.mode !== 'editor') document.addEventListener('keydown', keys);
    nudge();
    const finish = async () => {
      // the last "you" held by the whole choir, then MEH
      await wait(calm() ? 200 : 650);
      [['Bb3', 0], ['D4', 1], ['F4', 2], ['Bb4', 3], ['D5', 4]].forEach(([n, g], j) => sing(S, U, g, HZ[n], 1.3, { vol: 0.12, note: j % 2 === 0 }));
      await wait(calm() ? 300 : 1500);
      fadeOut(U.lyric, { dur: 250 }); fadeOut(U.hint, { dur: 250 });
      const meh = h('p.gt-meh', { text: 'MEEEEH!' }); stage.now.append(meh);
      U.goats.forEach((g, j) => sing(S, U, j, [HZ.F4, HZ.Bb4, HZ.D5, HZ.F5, HZ.F5 * 1.26][j], 0.9, { vol: 0.1, note: true }));
      anim(meh, [{ transform: 'scale(.3) rotate(-8deg)', opacity: 0 }, { transform: 'scale(1.15) rotate(3deg)', opacity: 1, offset: 0.35 }, { transform: 'scale(1) rotate(-2deg)', opacity: 1, offset: 0.8 }, { transform: 'scale(1.05)', opacity: 0 }], { duration: calm() ? 1200 : 1600, easing: 'ease-out', fill: 'none' }).then(() => meh.remove());
      const [x, y] = centre(U.choir, stage); burst(fx, x, y - 40, { kind: 'confetti', n: thin() ? 24 : 54, colors: PARTY, power: 1.4 });
      sfx.cheer(); buzz([14, 40, 14]);
      await wait(calm() ? 400 : 1700);
      if (ducked) music.duck(false);
      const bpm = gaps.length ? Math.round(60000 / median(gaps)) : 0;
      await say(S, U, bpm > 170 ? pick(FAST) : bpm && bpm < 55 ? pick(SLOW) : pick(GOOD), { ms: 1200 });
      resolve(alive() ? { notes: SONG.length, bpm } : null);
    };
  });
}
const median = (a) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)] || 0; };

// ── The cake: a wish, three candles, and the baby goat ────────────────────────────────────────────────────────────
async function cake(S, U, s) {
  const { stage, fx, alive } = S;
  await say(S, U, 'And now, the payment. We mean… the cake.', { ms: 1200 });
  const candles = [0, 1, 2].map((k) => h('button.gt-candle', { type: 'button', 'aria-label': `Blow out candle ${k + 1}` }, h('i.gt-wick'), h('i.gt-flame'), h('i.gt-smoke')));
  const cakeEl = h('div.gt-cake', {}, h('div.gt-candles', {}, ...candles), h('i.gt-top'), h('i.gt-t2'), h('i.gt-drip'), h('i.gt-t1'), h('i.gt-dish'), h('i.gt-ring', { 'aria-hidden': 'true' }), h('i.gt-bites', { 'aria-hidden': 'true' }));
  s.append(cakeEl);
  sfx.whoosh();
  await anim(cakeEl, [{ transform: 'translateX(140%) rotate(8deg)' }, { transform: 'translateX(-6%) rotate(-2deg)', offset: 0.75 }, { transform: 'none' }], { duration: calm() ? 1 : 900, easing: EASE.out });
  await unsay(U);
  // the wish: hold the cake
  U.hint.textContent = 'Make a wish: press and hold the cake'; U.hint.classList.add('pulse'); U.hint.style.opacity = ''; fadeIn(U.hint, { y: 8 });
  const ring = cakeEl.querySelector('.gt-ring'), meter = ring.animate([{ transform: 'scale(.6)', opacity: 0.2 }, { transform: 'scale(1.18)', opacity: 1 }], { duration: 1800, fill: 'both' });
  cakeEl.tabIndex = 0; cakeEl.setAttribute('role', 'button'); cakeEl.setAttribute('aria-label', 'Hold to make a wish');
  stage.el.classList.add('gt-wishing-ready');
  await holdOn(cakeEl, meter, 1800, { onDown: () => { stage.el.classList.add('gt-wish'); sfx.tone('sine', 880, 1320, 1.6, 0.04); }, onUp: () => stage.el.classList.remove('gt-wish') });
  if (!alive()) return null;
  stage.el.classList.remove('gt-wish', 'gt-wishing-ready'); cakeEl.removeAttribute('role'); cakeEl.removeAttribute('tabindex');
  sfx.chime(); sfx.sparkle(); const [cx, cy] = centre(cakeEl, stage); burst(fx, cx, cy - 30, { kind: 'star', n: thin() ? 10 : 22, colors: ['#ffd23f', '#ffffff', '#ff8c42'], power: 0.8 });
  ring.remove();
  U.hint.classList.remove('pulse'); U.hint.textContent = 'Wish saved ✨ Now blow out the candles: tap each one';
  // the candles
  let out = 0;
  await new Promise((res) => candles.forEach((c) => c.addEventListener('click', () => {
    if (c.classList.contains('out')) return;
    c.classList.add('out'); c.disabled = true; out++;
    sfx.noise(0.35, { f0: 900, f1: 300, q: 0.6, vol: 0.28, attack: 0.03 }); buzz(8);
    if (!calm()) anim(c.querySelector('.gt-smoke'), [{ transform: 'translate(-50%, 0) scale(.4)', opacity: 0.8 }, { transform: 'translate(-30%, -260%) scale(1.6)', opacity: 0 }], { duration: 1200, easing: 'ease-out', fill: 'none' });
    sing(S, U, Math.floor(rnd(0, 5)), HZ.D5 * rnd(0.95, 1.05), 0.3, { vol: 0.06, note: false }); // ooh
    if (out === 3) res();
  })));
  fadeOut(U.hint, { dur: 250 });
  // lights out for a beat, then: the baby goat
  stage.el.classList.add('gt-dark'); sfx.cheer();
  await wait(calm() ? 300 : 900);
  stage.el.classList.remove('gt-dark');
  await wait(calm() ? 100 : 400);
  // the baby leaves the choir (whose layer sits under the hay) for a layer of its own over the cake, from the same spot
  const baby = U.goats[4], bw = baby.firstChild, cell = baby.getBoundingClientRect(), sr = s.getBoundingClientRect();
  const fly = h(`div.gt-goat.${GOATS[4].cls}.gt-flyer`, { 'aria-hidden': 'true', style: { left: `${(cell.left - sr.left).toFixed(1)}px`, top: `${(cell.top - sr.top).toFixed(1)}px`, width: `${cell.width.toFixed(1)}px`, height: `${cell.height.toFixed(1)}px` } });
  s.append(fly); fly.append(bw);
  const [bx, by] = centre(bw, stage), [kx, ky] = centre(cakeEl.querySelector('.gt-t2'), stage);
  const jump = { x: kx - bx, y: ky - by - bw.offsetHeight * 0.22 };
  bleat(HZ.F5, 0.3, { vol: 0.14, flutter: 16 });
  await anim(bw, [{ transform: 'none' }, { transform: `translate(${jump.x * 0.5}px, ${jump.y - 80}px) rotate(-12deg)`, offset: 0.5 }, { transform: `translate(${jump.x}px, ${jump.y}px) rotate(-4deg)` }], { duration: calm() ? 1 : 650, easing: 'cubic-bezier(.3,.6,.4,1)' });
  const bites = cakeEl.querySelector('.gt-bites');
  for (let b = 1; b <= 4; b++) {
    cakeEl.style.setProperty('--eat', b); chomp(); if (!calm()) anim(bw, [{ transform: `translate(${jump.x}px, ${jump.y}px) rotate(-4deg)` }, { transform: `translate(${jump.x}px, ${jump.y + 12}px) rotate(3deg)` }, { transform: `translate(${jump.x}px, ${jump.y}px) rotate(-4deg)` }], { duration: 260, fill: 'none' });
    burst(fx, kx, ky, { kind: 'confetti', n: thin() ? 4 : 9, colors: ['#fff3dc', '#ff9ab8', '#7a4a2a', '#ffd23f'], power: 0.45, size: 0.6 });
    bites.dataset.n = b; await wait(calm() ? 120 : 330);
  }
  cakeEl.classList.add('gone'); bw.classList.add('frosted');
  await wait(calm() ? 100 : 380);
  burp(); burst(fx, kx, ky - 40, { kind: 'confetti', n: thin() ? 14 : 30, colors: PARTY, power: 0.7 });
  if (!calm()) anim(bw, [{ transform: `translate(${jump.x}px, ${jump.y}px) rotate(-4deg)` }, { transform: `translate(${jump.x}px, ${jump.y - 10}px) rotate(-4deg) scale(1.12)` }, { transform: `translate(${jump.x}px, ${jump.y}px) rotate(-4deg)` }], { duration: 420, fill: 'none' });
  await wait(calm() ? 200 : 700);
  await say(S, U, 'Sorry. Goats. 🐐', { ms: 1100, who: 2 });
  await say(S, U, `${S.them} will get you another one.`, { ms: 1300, who: 2, pitch: 'Bb4' });
  await unsay(U);
  return { wished: true, candles: 3 };
}

// ── The reel: Premium, turned on by the creator ───────────────────────────────────────────────────────────────────
async function moments(S) {
  const { ctx, stage } = S;
  if (!ctx.reel) return; // the reel is a Premium extra the creator turns on (kit.js context)
  const items = [{ type: 'title', text: 'The encore', sub: `For ${ctx.to}, from ${ctx.from}` }];
  for (let i = 0; i < 3; i++) { if (ctx.videos[i]) items.push(ctx.videos[i]); if (ctx.pics.you[i]) items.push({ type: 'image', ...ctx.pics.you[i], alt: ctx.you }); if (ctx.pics.me[i]) items.push({ type: 'image', ...ctx.pics.me[i], alt: ctx.me }); }
  if (items.length < 3) return;
  const s = stage.scene('gt-moments'), st = stories(items, { cls: 'gt-st', label: 'The encore', titleMs: 2000 });
  s.append(st);
  await cut(stage, s, { inn: [{ opacity: 0, transform: 'scale(1.06)' }, { opacity: 1, transform: 'none' }], dur: 700 });
  await st.play(); st.stop();
}

// ── The end: the birthday star, the choir's bow, the creator's words ─────────────────────────────────────────────
async function ending(S, U, finale) {
  const { ctx, stage, fx } = S;
  const s = stage.scene('gt-end');
  const star = h('div.gt-estar', {}, h('i.gt-rays', { 'aria-hidden': 'true' }), h('i.gt-frame'), photo(ctx.toPics[0], 'gt-ph', S.you), h('i.gt-ehat', { 'aria-hidden': 'true' }), h('i.gt-heart', { html: HEART, 'aria-hidden': 'true' }));
  const row = h('div.gt-erow', { 'aria-hidden': 'true' }, ...GOATS.map((g, k) => h(`div.gt-goat.${g.cls}`, { style: { '--k': k } }, h('div.gt-gw', {}, h('i.gt-svg', { html: GOAT }), h('i.gt-mouth'), h('i.gt-hat')))));
  const head = words(ctx.text('line2'), 'h2', 'gt-e1');
  const msg = ctx.text('message').split(/\n+/).filter(Boolean).map((t) => words(t, 'p', 'gt-e2'));
  const sign = h('p.gt-sign2', { text: `— ${ctx.from} & the Goat Choir 🐐` });
  const box = h('div.gt-ebox', {}, head, ...msg, sign);
  s.append(star, row, h('i.gt-ebale', { 'aria-hidden': 'true' }), box); // the goats stand behind a bale here too
  [head, sign, ...msg].forEach((x) => (x.style.opacity = 0));
  await cut(stage, s, { inn: [{ opacity: 0, transform: 'scale(1.05)' }, { opacity: 1, transform: 'none' }], dur: 800 });
  if (!calm()) anim(star, [{ transform: 'translateY(-30%) scale(.7) rotate(-8deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 820, easing: EASE.spring });
  await wait(calm() ? 100 : 500);
  const goats = [...row.children];
  goats.forEach((g, k) => { if (!calm()) anim(g.firstChild, [{ transform: 'translateY(90%)' }, { transform: 'none' }], { duration: 520, delay: k * 90, easing: EASE.spring, fill: 'backwards' }); });
  GOATS.forEach((g, k) => bleat([HZ.F4, HZ.A4, HZ.C5, HZ.D5, HZ.F5][k], 0.5, { vol: 0.1, flutter: g.flutter, pan: g.pan, at: 0.25 + k * 0.09 }));
  const [x, y] = centre(star, stage); burst(fx, x, y, { kind: 'confetti', n: thin() ? 20 : 44, colors: PARTY, power: 1.2 });
  sfx.sparkle(); buzz([10, 40, 10]);
  await wait(calm() ? 100 : 700);
  head.style.opacity = ''; fit(head); await rise(head, { stagger: 70 });
  for (const m of msg) { m.style.opacity = ''; await rise(m, { stagger: 40, dur: 650 }); }
  sign.style.opacity = ''; await fadeIn(sign, { y: 6 });
  // the bow
  if (!calm()) goats.forEach((g, k) => anim(g.firstChild, [{ transform: 'none' }, { transform: 'rotate(-14deg) translateY(10%)', offset: 0.45 }, { transform: 'none' }], { duration: 900, delay: k * 70, easing: EASE.io, fill: 'none' }));
  finale(s);
  clearPanel(s, star, box);
}
