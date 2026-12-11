// Fly With Me: a date invitation as a night flight. The sender waits at arrivals holding a sign with the other one's
// name: "Check in" is easy, "Miss the flight" cannot be caught. Then the plan, the airport way: the departure time on
// split flaps, the place as an airport code, a seat (every one is taken but the one next to the sender) and where to
// meet, on the yellow airport signs. The boarding pass is handed over the counter, the plane takes off past the window,
// their videos play on the seat-back screen, and the passport gets a round ink stamp and the last words.
import { h } from '../lib/dom.js';
import { anim, words, rise, fadeIn, wait, burst, buzz, sfx, stories, photo, EASE, calm, rnd, centre, runaway } from './kit.js';

const EN = 'en-US', FLIGHT = 'ST 214', GATE = '14', AIRLINE = 'Sinta Air';
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
/** The date places, as destinations: [code, name, line, emoji] */
const PLACES = [
  ['CFE', 'Coffee date', 'Iced lattes and long talks', '☕'],
  ['MOV', 'Movie night', 'Big screen, one popcorn', '🎬'],
  ['SGP', 'Samgyup', 'Unli, and we grill together', '🥓'],
  ['BCH', 'Beach day', 'Sand, sunset, your hand', '🏖️'],
  ['DRV', 'Night drive', 'City lights and our playlist', '🌃'],
  ['DNR', 'Fancy dinner', 'Candles, and we dress up', '🍷'],
  ['ARC', 'Arcade', 'Tokens, prizes, a rivalry', '🕹️'],
  ['MYS', 'Surprise me', 'You trust your pilot, right?', '✨'],
];
/** Where to meet, on the airport's yellow signs: [id, words, pictogram, arrow] */
const MEET = [['pickup', 'Pick me up at home', '🚗', '→'], ['there', 'Meet me at the place', '📍', '↑'], ['mall', 'At the mall entrance', '🛍️', '←'], ['other', 'Somewhere else…', '✍️', '↓']];
const DODGE = ['Gate closed? Not for you 🙅', 'Non-refundable, sorry 😌', 'Your seat is already paid', 'Nice try, passenger ✈️', 'You’re just stalling 😂'];
const QUIPS = ['The plane won’t leave without you', 'I bought snacks for two 🥺', 'Window seat, babe. Window.', 'I’ll carry your bags 🧳', 'Last call, passenger 📣'];
const TAKEN = ['Taken. Sorry, not sorry 😌', 'Reserved for my jacket 🧥', 'Lola’s seat. Don’t. 👵', 'A crying baby lives here 👶', 'The pilot’s nap spot 😴', 'Booked since 2019 🙄', 'Occupied by my feelings 🫠'];
const STEPS = ['When', 'Where', 'Seat', 'Meet'];
const CONFETTI = ['#ffd27a', '#ff6b6f', '#eef3ff', '#8fbaff'];

// ── Sounds of an airport, made on the spot ───────────────────────────────────────────────────────────────────────────
let lastClack = 0;
const S = {
  /** one split-flap leaf; many fall at once, so at most one click every 26 ms */
  clack() { const t = performance.now(); if (t - lastClack < 26) return; lastClack = t; sfx.noise(0.016, { f0: rnd(2300, 3600), q: 1.8, vol: 0.07 }); sfx.tone('square', 190, 120, 0.012, 0.012); },
  /** the three-note announcement chime, G E C */
  chime() { [[784, 0], [659, 0.36], [523, 0.72]].forEach(([f, at]) => { sfx.tone('sine', f, f, 1.3, 0.13, at); sfx.tone('sine', f * 2, f * 2, 0.6, 0.025, at); }); },
  /** the seat-belt sign */
  ding() { sfx.tone('sine', 988, 988, 0.9, 0.12); sfx.tone('sine', 1319, 1319, 1.1, 0.1, 0.32); },
  paper() { sfx.noise(0.42, { f0: 2600, f1: 1200, q: 0.6, vol: 0.09, attack: 0.05 }); },
  nope() { sfx.tone('square', 220, 180, 0.12, 0.05); sfx.tone('square', 196, 160, 0.14, 0.05, 0.1); },
  shade() { sfx.noise(0.5, { f0: 900, f1: 2600, q: 0.7, vol: 0.12, attack: 0.04 }); },
};

/** Jet engines for one take-off: a roar and a whine that spool up, then fade out by themselves (nothing left running). */
function engines(ms) {
  if (!sfx.ok) return;
  const c = sfx.ctx, t = c.currentTime, d = ms / 1000;
  const src = c.createBufferSource(); src.buffer = sfx.noiseBuf; src.loop = true;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(240, t); lp.frequency.exponentialRampToValueAtTime(1600, t + d * 0.55); lp.frequency.exponentialRampToValueAtTime(650, t + d);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.34, t + d * 0.5); g.gain.exponentialRampToValueAtTime(0.1, t + d); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 1.6);
  const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(1180, t + d * 0.55); o.frequency.exponentialRampToValueAtTime(900, t + d);
  const ol = c.createBiquadFilter(); ol.type = 'lowpass'; ol.frequency.value = 1800;
  const og = c.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.03, t + d * 0.45); og.gain.exponentialRampToValueAtTime(0.008, t + d); og.gain.exponentialRampToValueAtTime(0.0001, t + d + 1.6);
  src.connect(lp); lp.connect(g); g.connect(sfx.out); o.connect(ol); ol.connect(og); og.connect(sfx.out);
  src.start(t); o.start(t); src.stop(t + d + 1.7); o.stop(t + d + 1.7);
}

export async function play(ctx, stage, fx, { finale, alive }) {
  const A = { yes: false, noTries: 0, day: '', time: '', place: '', code: '', meet: '', seat: '', note: '' };
  await arrivals(ctx, stage, fx, A);
  if (!alive()) return;
  ctx.send({ yes: true, noTries: A.noTries });
  await when(ctx, stage, A);
  await where(ctx, stage, A);
  await seat(ctx, stage, fx, A);
  await meet(ctx, stage, A);
  await boarding(ctx, stage, A);
  if (!alive()) return;
  ctx.send({ yes: true, noTries: A.noTries, day: A.day, time: A.time, place: A.place, meet: A.meet, seat: A.seat, note: A.note });
  await takeoff(ctx, stage, alive);
  await inflight(ctx, stage);
  await arrival(ctx, stage, fx, A, finale);
}

// ── Split flaps: each letter falls through a few others to the new one ───────────────────────────────────────────────
const FALL_TOP = [{ transform: 'rotateX(0deg)', visibility: 'visible' }, { transform: 'rotateX(-90deg)', visibility: 'visible' }];
const FALL_BOTTOM = [{ transform: 'rotateX(90deg)', visibility: 'visible' }, { transform: 'rotateX(0deg)', visibility: 'visible' }];

/** Text as the board shows it: capitals, n cells, padded. */
function cells(text, n, align = 'left') {
  let t = [...String(text).toUpperCase().replace(/[^\p{L}\p{N} &:.'’-]/gu, ' ').replace(/\s+/g, ' ').trim()];
  if (t.length > n) t = t.slice(0, n);
  const pad = n - t.length, left = align === 'center' ? Math.floor(pad / 2) : align === 'right' ? pad : 0;
  return [...Array(left).fill(' '), ...t, ...Array(pad - left).fill(' ')];
}

/** A row of n split-flap cells. set(text) flips every cell and resolves when all have landed. */
function flapRow(n, cls = '') {
  const list = Array.from({ length: n }, () => {
    const half = (c) => h(`i.${c}`, {}, h('b', { text: ' ' }));
    const el = h('span.fw-c', {}, half('t'), half('b'), half('ft'), half('fb'));
    return { el, ch: ' ', gen: 0, t: el.children[0].firstChild, b: el.children[1].firstChild, ft: el.children[2], fb: el.children[3] };
  });
  const el = h(`span.fw-flaps${cls ? '.' + cls : ''}`, { 'aria-hidden': 'true' }, ...list.map((c) => c.el));
  const set = (text, { steps = [2, 5], stagger = 22, align = 'left' } = {}) => {
    const want = cells(text, n, align);
    return Promise.all(list.map((c, i) => (calm() ? Promise.resolve() : wait(i * stagger)).then(() => flip(c, want[i], Math.round(rnd(steps[0], steps[1]))))));
  };
  return { el, set };
}

async function flip(c, to, steps) {
  const my = ++c.gen;
  const land = () => { c.ch = to; c.t.textContent = to; c.b.textContent = to; };
  if (calm()) return land();
  const seq = []; for (let i = 0; i < steps; i++) seq.push(ABC[Math.floor(Math.random() * ABC.length)]); seq.push(to);
  for (const next of seq) {
    if (next === c.ch) continue;
    c.t.textContent = next; c.ft.firstChild.textContent = c.ch; c.fb.firstChild.textContent = next;
    S.clack();
    await anim(c.ft, FALL_TOP, { duration: 70, easing: 'cubic-bezier(.55, 0, 1, .45)', fill: 'none' });
    if (c.gen !== my) return;
    await anim(c.fb, FALL_BOTTOM, { duration: 70, easing: 'cubic-bezier(0, .55, .45, 1)', fill: 'none' });
    if (c.gen !== my) return;
    c.b.textContent = next; c.ch = next;
  }
  land();
}

// ── The terminal at night: the sky, the moon, a plane on the apron behind the glass ──────────────────────────────────
const WINDOWS = Array.from({ length: 27 }, (_, i) => `<rect x="${(72 + i * 8.6).toFixed(1)}" y="49" width="3.7" height="5.2" rx="1.7"${i % 7 === 3 || i % 11 === 5 ? ' class="off"' : ''}/>`).join('');
let jets = 0;
/** The jet on the apron; each copy has its own gradient ids (a cover and a scene can both be in the page). */
const jet = (k = ++jets) => `<svg class="fw-jet" viewBox="0 0 400 110" aria-hidden="true">
<defs><linearGradient id="fw-body-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9d4e8"/><stop offset=".42" stop-color="#8797b6"/><stop offset="1" stop-color="#2c3852"/></linearGradient>
<linearGradient id="fw-fin-${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1c3366"/><stop offset="1" stop-color="#0d1a38"/></linearGradient></defs>
<path class="gear" d="M60 72v20M206 80v14M214 80v14"/><circle class="tyre" cx="60" cy="95" r="4.6"/><circle class="tyre" cx="204" cy="97" r="5.6"/><circle class="tyre" cx="216" cy="97" r="5.6"/>
<path fill="url(#fw-fin-${k})" d="M298 41 L348 5 C350 3 352 2 356 2 L373 2 C377 2 379 4 378 8 L387 33 Z"/>
<path fill="url(#fw-body-${k})" d="M8 63 C10 51 26 43 54 41 L300 39 C330 38 352 35 374 31 L394 29 L396 34 C390 45 368 57 326 65 L84 75 C44 75 14 73 8 63 Z"/>
<path class="stripe" d="M30 59 L330 55"/>
<path class="wing" d="M140 64 L262 58 C270 58 276 59 280 61 L176 71 Z"/>
<path class="wing" d="M340 51 L394 44 L398 47 L350 55 Z"/>
<path class="pylon" d="M196 69 L212 63 L226 63 L222 70 Z"/>
<path class="eng" d="M168 77 C168 71 176 69 200 69 L232 70 C240 71 242 75 240 79 C238 83 232 84 224 84 L180 84 C172 84 168 82 168 77 Z"/>
<ellipse class="intake" cx="170" cy="76.6" rx="3" ry="6.4"/>
<path class="cockpit" d="M20 50 L32 46 L45 45.4 L43 50.6 L24 52.4 Z"/>
<g class="win">${WINDOWS}</g>
<path class="heart" d="M362 26 C354 20 350 16 352 12 C354 8 360 8 362 13 C364 8 370 8 372 12 C374 16 370 20 362 26 Z"/>
</svg>`;
export const set = (cls = '') => h(`div.fw-set${cls ? '.' + cls.split(' ').join('.') : ''}`, { 'aria-hidden': 'true' },
  h('i.fw-sky'), h('i.fw-moon'), h('i.fw-city'), h('i.fw-tarmac'),
  h('div.fw-jetbox', { html: jet() }, h('b.fw-bcn'), h('b.fw-stb')),
  h('i.fw-glass'), h('i.fw-floor'));

/** A small plane, pointing up. */
const PLANE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c.8 0 1.4.9 1.4 2v5.2l7.6 4.4v2l-7.6-2.3v4.6l2.2 1.7V21L12 20l-3.6 1v-1.4l2.2-1.7v-4.6L3 15.6v-2l7.6-4.4V4c0-1.1.6-2 1.4-2z"/></svg>';

// ── Little parts every check-in screen uses ─────────────────────────────────────────────────────────────────────────
/** Fades in with fill 'backwards': afterwards the element's own CSS (pressed, picked, dimmed) is in charge again. */
const appear = (el, { delay = 0, y = 16, dur = 640 } = {}) => { el.style.opacity = ''; return anim(el, [{ opacity: 0, transform: `translateY(${calm() ? 0 : y}px)` }, { opacity: 1, transform: 'none' }], { duration: calm() ? 1 : dur, delay, easing: EASE.out, fill: 'backwards' }); };
const goBtn = (label, icon = '→') => h('button.pl-btn.fw-go', { type: 'button' }, h('span', { text: label }), h('i', { text: icon, 'aria-hidden': 'true' }));
const title = (a, em, b = '') => h('h2.fw-h', {}, a, h('em', { text: em }), b);
/** Check-in, step i of four: a dotted route with the plane on it. */
const progress = (i) => h('div.fw-prog', { role: 'img', 'aria-label': `Check-in, step ${i + 1} of ${STEPS.length}`, style: { '--k': String(i / (STEPS.length - 1)) } },
  h('span', { text: `Check-in · ${STEPS[i]}` }), h('i.fw-track', { 'aria-hidden': 'true' }, h('b', { html: PLANE })));

async function enter(stage, s, els, how = 'fade') {
  els.forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how, dur: 700 });
  els.forEach((x, i) => appear(x, { delay: calm() ? 0 : i * 110 }));
  await wait(calm() ? 0 : 200 + els.length * 110);
}

async function typeOut(el, text) {
  if (calm()) { el.textContent = text; return; }
  el.textContent = '';
  for (const ch of text) { el.textContent += ch; await wait(26); }
}

// ── 1 · Arrivals: the board, the announcement, the sign with their name ─────────────────────────────────────────────
function departures(ctx) {
  const now = new Date(), hm = (m) => { const d = new Date(now.getTime() + m * 60000); return `${String(d.getHours()).padStart(2, '0')}:${String(Math.floor(d.getMinutes() / 5) * 5).padStart(2, '0')}`; };
  const rows = [[hm(-45), 'Cebu', 'Departed'], [hm(-15), 'Tokyo', 'Delayed'], [hm(20), 'Seoul', 'On time'], ['Now', ctx.to, 'Boarding']];
  const lines = rows.map(([t, to, st], i) => {
    const a = flapRow(5), b = flapRow(8), c = flapRow(8);
    return { el: h(`div.fw-brow${i === 3 ? '.now' : ''}`, {}, a.el, b.el, c.el), set: () => Promise.all([a.set(t, { align: 'center' }), b.set(to), c.set(st)]) };
  });
  const clock = h('b.fw-bclock', { text: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` });
  const el = h('div.fw-board', {},
    h('header.fw-bhead', {}, h('p', {}, h('i', { html: PLANE }), h('b', { text: 'Departures' }), h('span', { text: 'Alis' })), clock),
    h('div.fw-bcols', { 'aria-hidden': 'true' }, h('span', { text: 'Time' }), h('span', { text: 'Destination' }), h('span', { text: 'Status' })),
    ...lines.map((l) => l.el),
    h('p.fw-sr', { text: `Departures. ${rows.map((r) => r.join(', ')).join('. ')}.` }));
  return {
    el, async flapIn() {
      const all = []; for (const l of lines) { all.push(l.set()); await wait(calm() ? 0 : 230); }
      await Promise.all(all); lines[3].el.classList.add('blink');
    },
  };
}

async function arrivals(ctx, stage, fx, A) {
  const s = stage.scene('fw-open');
  const brd = departures(ctx);
  const pa = h('p.fw-pa', { 'aria-live': 'polite' }, h('i', { text: '📢', 'aria-hidden': 'true' }), h('span'));
  const sign = h('p.fw-sign', {}, h('small', { text: 'Welcome' }), h('b', { text: ctx.to }), h('i', { 'aria-hidden': 'true' }));
  const who = h('div.fw-who', {}, h('div.fw-pic', {}, photo(ctx.fromPics[0], 'fw-face', ctx.from)), sign);
  const bubble = h('p.fw-bubble', {}, words(ctx.text('line1'), 'span', 'fw-line'));
  const yes = h('button.pl-btn.fw-yes', { type: 'button' }, h('span', { text: 'Check in' }), h('i', { text: '✈️', 'aria-hidden': 'true' }));
  const no = h('button.pl-btn.ghost.fw-no', { type: 'button' }, h('span', { text: 'Miss the flight' }));
  const row = h('div.fw-choice', {}, yes, no);
  sign.style.setProperty('--n', String(Math.max(4, [...ctx.to].length))); // the name's size follows its length (see .fw-sign b)
  s.append(set(), h('div.fw-col', {}, brd.el, pa, who, bubble, row));
  [pa, who, bubble, row].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'fade', dur: 1000 });
  await brd.flapIn();
  pa.style.opacity = ''; fadeIn(pa, { y: 8 }); S.chime(); await wait(calm() ? 0 : 700);
  await typeOut(pa.querySelector('span'), `Paging passenger ${ctx.to}. ${ctx.from} is waiting for you at Gate ${GATE}.`);
  who.style.opacity = '';
  anim(sign, [{ transform: 'translateY(46%) rotate(-16deg)' }, { transform: 'rotate(-4deg)' }], { duration: calm() ? 1 : 900, delay: 260, easing: EASE.spring, fill: 'backwards' });
  await anim(who, [{ transform: 'translateY(24%) scale(.92)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 200 : 900, easing: EASE.out });
  bubble.style.opacity = ''; fadeIn(bubble, { y: 10, scale: 0.9 }); await rise(bubble.firstChild, { stagger: 60 });
  appear(row, { y: 14 }); if (!calm()) yes.prepend(h('b.halo', { 'aria-hidden': 'true' }));
  const say = (t) => { const w = words(t, 'span', 'fw-line'); bubble.replaceChildren(w); rise(w, { stagger: 30, dur: 500 }); };
  const chosen = await new Promise((resolve) => {
    const r = runaway(no, s, {
      avoid: yes, lines: DODGE,
      onDodge: (n) => { A.noTries = n; say(QUIPS[(n - 1) % QUIPS.length]); yes.style.setProperty('--grow', Math.min(1.22, 1 + n * 0.045).toFixed(2)); },
      onTired: (n, btn) => { A.noTries = n; btn.classList.add('tired'); btn.querySelector('span').textContent = 'Fine, check me in 🧳'; say('Knew it 😌'); btn.addEventListener('click', () => resolve(btn), { once: true }); },
    });
    yes.addEventListener('click', () => { r.stop(); resolve(yes); }, { once: true });
  });
  A.yes = true;
  const c = centre(chosen, stage); burst(fx, c[0], c[1], { kind: 'confetti', n: 40, colors: CONFETTI, power: 1.1 });
  sfx.sparkle(); buzz([12, 40, 12]);
  await wait(calm() ? 200 : 700);
}

// ── 2 · When: the day and the time on the departure flaps ───────────────────────────────────────────────────────────
function nextDays(n) {
  const wd = new Intl.DateTimeFormat(EN, { weekday: 'short' }), long = new Intl.DateTimeFormat(EN, { weekday: 'long' });
  const full = new Intl.DateTimeFormat(EN, { weekday: 'short', month: 'short', day: 'numeric' }), mon = new Intl.DateTimeFormat(EN, { month: 'short' });
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i + 1);
    const dd = String(d.getDate()).padStart(2, '0');
    return { flap: i ? `${wd.format(d)} ${d.getDate()}` : 'Tomorrow', label: i ? long.format(d) : 'Tomorrow', text: full.format(d), pass: `${dd} ${mon.format(d)}`.toUpperCase(), stamp: `${dd} ${mon.format(d)} ${String(d.getFullYear()).slice(2)}`.toUpperCase() };
  });
}
const clockText = (m) => { const H = Math.floor(m / 60), M = m % 60; return `${((H + 11) % 12) + 1}:${String(M).padStart(2, '0')} ${H < 12 ? 'AM' : 'PM'}`; };
const moodOf = (m) => (m < 660 ? 'a breakfast date ☀️' : m < 840 ? 'a lunch date 🥪' : m < 1020 ? 'an afternoon date' : m < 1140 ? 'golden hour 🌇' : m < 1290 ? 'a dinner date 🌙' : 'a late-night date 🌌');

async function when(ctx, stage, A) {
  const s = stage.scene('fw-when');
  const days = nextDays(7); let di = 0, m = 19 * 60 + 30;
  const dayF = flapRow(9, 'md'), hF = flapRow(2, 'xl'), mF = flapRow(2, 'xl');
  const mood = h('p.fw-mood', { 'aria-live': 'polite' });
  const render = (steps = 1) => {
    const H = Math.floor(m / 60), M = m % 60, o = { steps: [0, steps], stagger: 26 };
    dayF.set(days[di].flap, { ...o, align: 'center', stagger: 14 }); hF.set(String(H).padStart(2, '0'), o); mF.set(String(M).padStart(2, '0'), o);
    mood.textContent = `${days[di].label} · ${clockText(m)} · ${moodOf(m)}`;
  };
  const chev = (dir, label, fn) => { const b = h(`button.fw-chev.${dir}`, { type: 'button', 'aria-label': label }); b.addEventListener('click', () => { fn(); render(); sfx.tick(); buzz(5); }); return b; };
  const H = () => Math.floor(m / 60), M = () => m % 60;
  const panel = h('div.fw-dep', {},
    h('p.fw-dep-h', {}, h('span', { text: 'Departure' }), h('span', { text: `${FLIGHT} · Gate ${GATE}` })),
    h('div.fw-dayrow', {}, chev('l', 'The day before', () => { di = (di + days.length - 1) % days.length; }), dayF.el, chev('r', 'The day after', () => { di = (di + 1) % days.length; })),
    h('div.fw-time', {},
      h('div.fw-tcol', {}, chev('u', 'An hour later', () => { m = (((H() - 6 + 1) % 18) + 6) * 60 + M(); }), hF.el, chev('d', 'An hour earlier', () => { m = (((H() - 6 + 17) % 18) + 6) * 60 + M(); })),
      h('b.fw-colon', { text: ':', 'aria-hidden': 'true' }),
      h('div.fw-tcol', {}, chev('u', 'Fifteen minutes later', () => { m = H() * 60 + ((M() + 15) % 60); }), mF.el, chev('d', 'Fifteen minutes earlier', () => { m = H() * 60 + ((M() + 45) % 60); }))),
    mood);
  const go = goBtn('That works');
  s.append(set('dim'), progress(0), title('When are you ', 'free', '?'), h('p.fw-sub', { text: 'Pick our departure. Flip the day and the time.' }), panel, go);
  await enter(stage, s, [...s.children].slice(1));
  render(4);
  await new Promise((r) => go.addEventListener('click', r, { once: true }));
  const d = days[di];
  Object.assign(A, { day: d.text, time: clockText(m), dayPass: d.pass, dayStamp: d.stamp, hhmm: `${String(H()).padStart(2, '0')}:${String(M()).padStart(2, '0')}` });
  S.ding(); buzz(8);
}

// ── 3 · Where: the destination board, one airport code at a time ────────────────────────────────────────────────────
async function where(ctx, stage, A) {
  const s = stage.scene('fw-where');
  let i = 0;
  const code = flapRow(3, 'xxl'), name = flapRow(12, 'md');
  const line = h('p.fw-pline', { 'aria-live': 'polite' }, h('i'), h('span'));
  const count = h('span');
  const dots = h('span.fw-dots', { 'aria-hidden': 'true' }, ...PLACES.map(() => h('i')));
  const render = (steps = 3) => {
    const [c, n, l, e] = PLACES[i];
    code.set(c, { steps: [1, steps], stagger: 60 }); name.set(n, { steps: [0, Math.max(1, steps - 1)], align: 'center', stagger: 16 });
    line.firstChild.textContent = e; line.lastChild.textContent = l; count.textContent = `${i + 1} / ${PLACES.length}`;
    [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
  };
  const turn = (k) => { i = (i + k + PLACES.length) % PLACES.length; render(); sfx.tick(); buzz(5); };
  const prev = h('button.fw-chev.l', { type: 'button', 'aria-label': 'The place before' }), next = h('button.fw-chev.r', { type: 'button', 'aria-label': 'The next place' });
  prev.addEventListener('click', () => turn(-1)); next.addEventListener('click', () => turn(1));
  const card = h('div.fw-dest', {}, h('p.fw-dep-h', {}, h('span', { text: 'Destination' }), count), code.el, name.el, line);
  let x0 = null; // a swipe across the board turns it too
  card.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  card.addEventListener('pointerup', (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 36) turn(e.clientX < x0 ? 1 : -1); x0 = null; });
  const go = goBtn('Book this flight');
  s.append(set('dim'), progress(1), title('Where are we ', 'flying', '?'), h('p.fw-sub', { text: 'Flip the board and pick our date.' }), card, h('div.fw-nav', {}, prev, dots, next), go);
  await enter(stage, s, [...s.children].slice(1));
  render(6);
  await new Promise((r) => go.addEventListener('click', r, { once: true }));
  [A.code, A.place] = PLACES[i];
  S.ding(); buzz(8);
}

// ── 4 · The seat: every one is taken, except the window next to the sender ───────────────────────────────────────────
async function seat(ctx, stage, fx, A) {
  const s = stage.scene('fw-seat');
  const tip = h('p.fw-tip', { role: 'status' }, h('span', { text: 'Tap a seat' }));
  const cabin = h('div.fw-cabin', { role: 'group', 'aria-label': 'Seat map' }, h('p.fw-front', { 'aria-hidden': 'true' }, h('span', { text: 'WC' }), h('span', { text: 'Galley' }), h('span', { text: 'WC' })));
  let free = null;
  for (let r = 1; r <= 5; r++) {
    const row = h(`div.fw-srow${r === 4 ? '.exit' : ''}`);
    ['A', 'B', 'C', 'D'].forEach((c, k) => {
      if (k === 2) row.append(h('b.fw-rn', { text: String(r), 'aria-hidden': 'true' }));
      const id = `${r}${c}`, kind = id === '2B' ? 'me' : id === '2A' ? 'free' : 'taken';
      const label = kind === 'me' ? `Seat ${id}: ${ctx.from}` : kind === 'free' ? `Seat ${id}, by the window: free` : `Seat ${id}: taken`;
      const b = h(`button.fw-st.${kind}`, { type: 'button', 'data-id': id, 'aria-label': label }, kind === 'me' ? photo(ctx.fromPics[0], 'fw-st-face', ctx.from) : h('span', { text: kind === 'free' ? id : '' }));
      if (kind === 'free') free = b;
      row.append(b);
    });
    cabin.append(row);
  }
  const plane = h('div.fw-fuse', {}, h('i.fw-wing.l', { 'aria-hidden': 'true' }), h('i.fw-wing.r', { 'aria-hidden': 'true' }), cabin);
  s.append(set('dim'), progress(2), title('Pick your ', 'seat'), h('p.fw-sub', { text: 'Window or aisle. Totally your choice 😌' }), plane, tip);
  await enter(stage, s, [...s.children].slice(1));
  const say = (t) => { tip.firstChild.textContent = t; if (!calm()) anim(tip.firstChild, [{ transform: 'translateY(8px) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: EASE.spring, fill: 'none' }); };
  let n = 0;
  await new Promise((resolve) => {
    cabin.addEventListener('click', (e) => {
      const b = e.target.closest('.fw-st'); if (!b || A.seat) return;
      if (b.classList.contains('taken')) {
        say(TAKEN[n++ % TAKEN.length]); S.nope(); buzz(10);
        if (!calm()) anim(b, [{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 360, fill: 'none' });
        if (n >= 2) free.classList.add('hint');
        return;
      }
      if (b.classList.contains('me')) { say(`That’s ${ctx.from}. Sit next to me? 🥺`); free.classList.add('hint'); sfx.pop(); return; }
      A.seat = b.dataset.id; resolve();
    });
  });
  free.classList.remove('hint'); free.classList.add('mine');
  if (ctx.toPics[0]) free.replaceChildren(photo(ctx.toPics[0], 'fw-st-face', ctx.to));
  say(`${A.seat} · by the window, next to ${ctx.from} 💺`);
  const c = centre(free, stage); burst(fx, c[0], c[1], { kind: 'heart', n: 16, colors: ['#ff6b6f', '#ffd27a', '#ffffff'], power: 0.7 });
  sfx.chime(); buzz([10, 30, 10]);
  await wait(calm() ? 900 : 1700);
}

// ── 5 · Where to meet: the yellow airport signs ─────────────────────────────────────────────────────────────────────
async function meet(ctx, stage, A) {
  const s = stage.scene('fw-meetup');
  const signs = MEET.map(([id, label, icon, arrow]) => h('button.fw-way', { type: 'button', 'data-id': id, 'aria-pressed': 'false' }, h('i.fw-pict', { text: icon, 'aria-hidden': 'true' }), h('span', { text: label }), h('b.fw-arr', { text: arrow, 'aria-hidden': 'true' })));
  const ways = h('div.fw-ways', { role: 'group', 'aria-label': 'Where we meet' }, h('p.fw-ways-h', {}, h('span', { text: 'Pick-up' }), h('span', { text: 'Sundo' })), ...signs);
  const input = h('input.fw-in', { type: 'text', maxlength: '40', placeholder: 'Type the place', 'aria-label': 'Where we meet', autocomplete: 'off', enterkeyhint: 'done' });
  const other = h('div.fw-other', { hidden: true }, input); ways.append(other);
  const go = goBtn('That’s the spot'); go.disabled = true;
  let pick = '';
  ways.addEventListener('click', (e) => {
    const b = e.target.closest('.fw-way'); if (!b) return;
    pick = b.dataset.id; signs.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); ways.classList.add('picked');
    other.hidden = pick !== 'other'; if (pick === 'other') input.focus({ preventScroll: true });
    go.disabled = false; sfx.tick(); buzz(6);
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); input.blur(); } });
  s.append(set('dim'), progress(3), title('Where do I ', 'pick you up', '?'), h('p.fw-sub', { text: 'Follow the signs.' }), ways, go);
  await enter(stage, s, [...s.children].slice(1));
  await new Promise((r) => go.addEventListener('click', r, { once: true }));
  A.meet = pick === 'other' ? (input.value.trim().slice(0, 40) || 'Somewhere else') : MEET.find((x) => x[0] === pick)[1];
  S.ding(); buzz(8);
}

// ── 6 · The boarding pass, handed over the counter ──────────────────────────────────────────────────────────────────
/** A stacked barcode drawn from the pass itself (the same pass gives the same bars). */
function barcode(seed) {
  let x = 0; for (const ch of seed) x = (Math.imul(x, 31) + ch.codePointAt(0)) >>> 0;
  const r = () => ((x = (Math.imul(x, 1103515245) + 12345) >>> 0) / 4294967296);
  let bars = '';
  for (let row = 0; row < 5; row++) {
    const y = row * 8; bars += `<rect x="0" y="${y}" width="3" height="7"/><rect x="5" y="${y}" width="1" height="7"/><rect x="194" y="${y}" width="1" height="7"/><rect x="197" y="${y}" width="3" height="7"/>`;
    for (let at = 9; at < 190;) { const w = 0.8 + Math.floor(r() * 3) * 0.9; if (r() > 0.45) bars += `<rect x="${at.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="7"/>`; at += w + 0.8; }
  }
  return `<svg viewBox="0 0 200 39" preserveAspectRatio="none">${bars}</svg>`;
}

function pass(ctx, A) {
  const cell = (k, v, cls = '') => h(`div${cls}`, {}, h('dt', { text: k }), h('dd', { text: v }));
  return h('article.fw-bp', { 'aria-label': `Boarding pass: ${ctx.to} with ${ctx.from}, ${A.day} at ${A.time}, to ${A.place}, seat ${A.seat}. Meet: ${A.meet}.` },
    h('header.fw-bp-top', {}, h('p.fw-airline', {}, h('i', { 'aria-hidden': 'true' }), h('span', { text: AIRLINE })), h('p.fw-bp-kind', { text: 'Boarding pass' })),
    h('div.fw-route', {},
      h('p', {}, h('b', { text: 'YOU' }), h('small', { text: 'Your place' })),
      h('i.fw-rline', { 'aria-hidden': 'true' }, h('b', { html: PLANE })),
      h('p.to', {}, h('b', { text: A.code }), h('small', { text: A.place }))),
    h('dl.fw-grid', {}, cell('Passenger', ctx.to, '.wide'), cell('With', ctx.from, '.wide'), cell('Date', A.dayPass), cell('Boards', A.hhmm), cell('Seat', A.seat), cell('Gate', GATE)),
    h('i.fw-tear', { 'aria-hidden': 'true' }),
    h('div.fw-bp-foot', {}, h('p.fw-bp-meet', {}, h('small', { text: 'Pick-up' }), h('b', { text: A.meet })), h('p.fw-bp-fl', {}, h('small', { text: 'Flight' }), h('b', { text: FLIGHT }))),
    h('div.fw-bars', { 'aria-hidden': 'true', html: barcode(`${ctx.to}|${A.code}|${A.hhmm}|${A.seat}`) }),
    h('i.fw-holo', { 'aria-hidden': 'true' }));
}

async function boarding(ctx, stage, A) {
  const s = stage.scene('fw-desk');
  const agent = h('div.fw-agent', {}, h('div.fw-av', {}, photo(ctx.fromPics[0], 'fw-face', ctx.from)), h('p', {}, h('small', { text: 'Your check-in agent' }), h('b', { text: ctx.from })));
  const say = h('p.fw-bubble.sm', {}, words(`Here’s your pass, ${ctx.to} 😘`, 'span', 'fw-line'));
  const bp = pass(ctx, A);
  const note = h('input.fw-in.fw-note', { type: 'text', maxlength: '60', placeholder: 'A note for your pilot (optional)', 'aria-label': 'A note for your pilot', autocomplete: 'off', enterkeyhint: 'done' });
  note.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); note.blur(); } });
  const go = goBtn('Board now', '✈️');
  s.append(set('dim'), h('i.fw-counter', { 'aria-hidden': 'true' }), agent, say, bp, note, go);
  [agent, say, bp, note, go].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'fade', dur: 700 });
  await appear(agent, { y: -12 });
  say.style.opacity = ''; fadeIn(say, { y: 8, scale: 0.92 }); rise(say.firstChild, { stagger: 40, dur: 600 });
  // over the counter: it slides in from the agent's side, turning, and settles in front of them
  bp.style.opacity = ''; S.paper(); buzz(6);
  await anim(bp, [{ transform: 'translate(64cqw, -10cqh) rotate(28deg) scale(.82)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'translate(-2.5cqw, .6cqh) rotate(-3.5deg) scale(1.01)', offset: 0.74 }, { transform: 'none' }],
    { duration: calm() ? 1 : 1250, easing: EASE.out, fill: 'backwards' });
  bp.classList.add('lit');
  if (!calm()) { // it tilts under the finger, and the foil catches the light
    const tilt = (e) => { const r = bp.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; bp.style.setProperty('--rx', `${(-y * 7).toFixed(2)}deg`); bp.style.setProperty('--ry', `${(x * 9).toFixed(2)}deg`); bp.style.setProperty('--hx', `${((x + 0.5) * 100).toFixed(1)}%`); };
    bp.addEventListener('pointermove', tilt); bp.addEventListener('pointerleave', () => { bp.style.setProperty('--rx', '0deg'); bp.style.setProperty('--ry', '0deg'); });
  }
  appear(note, { delay: 200 }); appear(go, { delay: 320 }); if (!calm()) go.prepend(h('b.halo', { 'aria-hidden': 'true' }));
  await new Promise((r) => go.addEventListener('click', r, { once: true }));
  A.note = note.value.trim().slice(0, 60);
  sfx.whoosh();
}

// ── 7 · Take-off, past the window ───────────────────────────────────────────────────────────────────────────────────
/** The shade slides up under the finger; a tap opens it all the way. */
function openShade(shade, panel) {
  return new Promise((resolve) => {
    let y0 = null, done = false;
    const open = () => {
      if (done) return; done = true; S.shade(); buzz(6);
      anim(panel, [{ transform: getComputedStyle(panel).transform }, { transform: 'translateY(-101%)' }], { duration: calm() ? 1 : 560, easing: EASE.out }).then(() => { shade.hidden = true; resolve(); });
    };
    shade.addEventListener('pointerdown', (e) => { y0 = e.clientY; try { shade.setPointerCapture(e.pointerId); } catch { /* fine */ } });
    shade.addEventListener('pointermove', (e) => { if (y0 === null || done) return; const k = Math.max(0, Math.min(1, (y0 - e.clientY) / shade.offsetHeight)); panel.style.transform = `translateY(${(-k * 100).toFixed(1)}%)`; if (k > 0.42) open(); });
    shade.addEventListener('pointerup', () => { y0 = null; open(); });
    shade.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  });
}

function countUp(el, from, to, ms) {
  const t0 = performance.now();
  const step = (t) => { const k = Math.min(1, (t - t0) / ms), v = from + (to - from) * (k < 0.5 ? 2 * k * k : 1 - ((-2 * k + 2) ** 2) / 2); el.textContent = Math.round(v).toLocaleString(EN); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

async function takeoff(ctx, stage, alive) {
  const s = stage.scene('fw-takeoff');
  const land = h('div.fw-land', {}, h('i.fw-l-city'), h('i.fw-l-run'));
  const sea = h('i.fw-v-sea'), fog = h('i.fw-fog');
  const view = h('div.fw-view', {}, h('i.fw-v-sky'), h('i.fw-v-stars'), h('i.fw-v-moon'), sea, land, fog);
  const panel = h('i.fw-shade-p', {}, h('b'));
  const shade = h('button.fw-shade', { type: 'button', 'aria-label': 'Open the window shade' }, panel);
  const win = h('div.fw-win', {}, view, h('i.fw-glare', { 'aria-hidden': 'true' }), shade);
  const belt = h('p.fw-belt', {}, h('i', { 'aria-hidden': 'true' }), h('span', { text: 'Fasten seat belt' }));
  const alt = h('b', { text: '0' }), spd = h('b', { text: '0' });
  const hud = h('div.fw-hud', { 'aria-hidden': 'true' }, h('p', {}, h('small', { text: 'Altitude' }), alt, h('span', { text: 'ft' })), h('p', {}, h('small', { text: 'Speed' }), spd, h('span', { text: 'km/h' })), h('p', {}, h('small', { text: 'Flight' }), h('b', { text: FLIGHT })));
  const cap = h('p.fw-cap', { 'aria-live': 'polite' }, h('span', { text: 'Slide the shade up' }));
  s.append(h('i.fw-wall', { 'aria-hidden': 'true' }), belt, h('div.fw-bezel', {}, win), hud, cap);
  await stage.show(s, { how: 'zoom', dur: 800 });
  if (!calm()) anim(panel.firstChild, [{ transform: 'translateY(0)' }, { transform: 'translateY(-10px)' }, { transform: 'translateY(0)' }], { duration: 1400, iterations: 3, easing: EASE.io, fill: 'none' });
  await openShade(shade, panel);
  if (!alive()) return;
  belt.classList.add('on'); S.ding();
  const say = (t) => { cap.firstChild.textContent = t; if (!calm()) anim(cap.firstChild, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 500, fill: 'none' }); };
  say('Cabin crew, prepare for take-off');
  if (calm()) { view.classList.add('up'); alt.textContent = '35,000'; spd.textContent = '880'; await wait(1400); say(`We’re airborne, ${ctx.to} ✈️`); belt.classList.remove('on'); await wait(2200); return; }
  engines(8200);
  // the runway: edge lights and the city slide past, faster and faster
  const run = land.querySelector('.fw-l-run'), city = land.querySelector('.fw-l-city');
  const roll = run.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-50%)' }], { duration: 1500, iterations: Infinity, easing: 'linear' });
  const pan = city.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-30%)' }], { duration: 30000, iterations: Infinity, easing: 'linear' });
  countUp(spd, 0, 290, 2600);
  for (const r of [1.4, 2.2, 3.2, 4.6, 6.4]) { roll.playbackRate = r; pan.playbackRate = r; await wait(460); }
  // rotate: the nose comes up, the ground tilts and falls away
  say('Up we go…'); buzz([20, 60, 20]);
  countUp(alt, 0, 35000, 4600); countUp(spd, 290, 880, 4600);
  anim(view, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-8deg)' }], { duration: 1600, easing: EASE.io });
  await anim(land, [{ transform: 'translateY(0)' }, { transform: 'translateY(95%)' }], { duration: 2600, easing: 'cubic-bezier(.45, 0, .7, .9)' });
  roll.cancel(); pan.cancel();
  // through the clouds, and out above them
  anim(fog, [{ opacity: 0, transform: 'translateX(45%) scale(1.3)' }, { opacity: 0.96, offset: 0.42 }, { opacity: 0.96, offset: 0.58 }, { opacity: 0, transform: 'translateX(-45%) scale(1.15)' }], { duration: 1900, easing: 'linear', fill: 'none' });
  await wait(850);
  view.classList.add('up');
  anim(sea, [{ transform: 'translateY(55%)' }, { transform: 'none' }], { duration: 2400, easing: EASE.out });
  await anim(view, [{ transform: 'rotate(-8deg)' }, { transform: 'rotate(-1.5deg)' }], { duration: 2000, easing: EASE.io });
  belt.classList.remove('on'); S.ding();
  say(`We’re airborne, ${ctx.to} ✈️`);
  await wait(2600);
}

// ── 8 · The in-flight movie: their videos and photos on the seat-back screen ───────────────────────────────────────
async function inflight(ctx, stage) {
  if (!ctx.reel) return; // the reel is a Premium extra the creator turns on (kit.js context)
  const items = [];
  for (let i = 0; i < 3; i++) { if (ctx.videos[i]) items.push(ctx.videos[i]); if (ctx.pics.you[i]) items.push({ type: 'image', ...ctx.pics.you[i], alt: ctx.you }); if (ctx.pics.me[i]) items.push({ type: 'image', ...ctx.pics.me[i], alt: ctx.me }); }
  if (items.length < 2) return;
  const s = stage.scene('fw-ife'), st = stories(items, { cls: 'fw-movie', label: 'The in-flight movie' });
  const screen = h('div.fw-screen', {}, st, h('p.fw-scr-tag', {}, h('span', { text: 'Now showing' }), h('b', { text: `${ctx.me} & ${ctx.you}` })));
  s.append(h('i.fw-seatback', { 'aria-hidden': 'true' }), h('p.fw-ife-h', {}, h('i', { 'aria-hidden': 'true' }), h('span', { text: `${AIRLINE} · In-flight movie` })), screen, h('p.fw-ife-foot', { text: 'Tap the screen to skip ahead' }), h('i.fw-tray', { 'aria-hidden': 'true' }));
  await stage.show(s, { how: 'fade', dur: 900 }); await st.play(); st.stop();
}

// ── 9 · Landed: a round ink stamp in their passport, and the last words ─────────────────────────────────────────────
function stampSvg(A, id) {
  const ring = `★ ${AIRLINE.toUpperCase()} ★ ARRIVED ★ ${A.code} `;
  return `<svg viewBox="0 0 200 200" aria-hidden="true"><defs><path id="fw-r-${id}" d="M100 100 m-72 0 a72 72 0 1 1 144 0 a72 72 0 1 1 -144 0"/>
<filter id="fw-ink-${id}"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.6" result="a"/><feComposite in="SourceGraphic" in2="a" operator="in"/></filter></defs>
<g filter="url(#fw-ink-${id})"><circle cx="100" cy="100" r="93" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="100" cy="100" r="85" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="100" cy="100" r="54" fill="none" stroke="currentColor" stroke-width="2.2"/>
<text class="ring"><textPath href="#fw-r-${id}" startOffset="1%">${ring}${ring}</textPath></text>
<text class="date" x="100" y="94" text-anchor="middle">${A.dayStamp}</text>
<path fill="currentColor" transform="translate(88 100) scale(1)" d="M12 2c.8 0 1.4.9 1.4 2v5.2l7.6 4.4v2l-7.6-2.3v4.6l2.2 1.7V21L12 20l-3.6 1v-1.4l2.2-1.7v-4.6L3 15.6v-2l7.6-4.4V4c0-1.1.6-2 1.4-2z"/>
<text class="adm" x="100" y="138" text-anchor="middle">ADMITTED</text></g></svg>`;
}

/** Their names as a passport's machine line reads them. */
const mrz = (t) => String(t).toUpperCase().normalize('NFD').replace(/[^A-Z]/g, '<').slice(0, 14);

async function arrival(ctx, stage, fx, A, finale) {
  const s = stage.scene('fw-end');
  const id = Math.random().toString(36).slice(2, 8);
  const ink = h('i.fw-stamp', { html: stampSvg(A, id) });
  const tool = h('i.fw-tool', { 'aria-hidden': 'true' }, h('b'), h('span'));
  const lines = ctx.text('message').split(/\n+/).filter(Boolean).map((t) => words(t, 'p', 'fw-e2'));
  const pp = h('article.fw-pp', { 'aria-label': `Passport: arrived at ${A.place}, ${A.day}` },
    h('header.fw-pp-h', {}, h('span', { text: 'Pasaporte · Passport' }), h('span', { text: 'Visas' })),
    h('p.fw-pp-arr', {}, h('small', { text: 'Welcome to' }), h('b', { text: A.place })),
    h('div.fw-pp-ink', { 'aria-hidden': 'true' }, h('i.fw-old.a'), h('i.fw-old.b'), ink, tool),
    h('div.fw-pp-msg', {}, ...lines),
    h('p.fw-pp-sign', {}, h('span', { text: ctx.from }), h('small', { text: `Your pilot · ${FLIGHT}` })),
    h('p.fw-mrz', { 'aria-hidden': 'true', text: `P<SNT${mrz(ctx.to)}<<${mrz(ctx.from)}`.padEnd(30, '<').slice(0, 30) }));
  s.append(set('dim'), pp);
  ink.style.opacity = 0; lines.forEach((l) => (l.style.opacity = 0));
  const sign = pp.querySelector('.fw-pp-sign'); sign.style.opacity = 0;
  pp.style.opacity = 0;
  await stage.show(s, { how: 'fade', dur: 900 });
  pp.style.opacity = '';
  await anim(pp, [{ transform: 'translateY(30%) rotate(5deg) scale(.92)', opacity: 0 }, { transform: 'translateY(-1.5%) rotate(-.6deg)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 300 : 1100, easing: EASE.out, fill: 'backwards' });
  // the stamp comes down, presses, lifts: the ink stays
  if (!calm()) await anim(tool, [{ transform: 'translateY(-150%) scale(1.25)', opacity: 0 }, { transform: 'translateY(-8%) scale(1.02)', opacity: 1, offset: 0.7 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], { duration: 520, easing: EASE.in });
  ink.style.opacity = ''; S.paper(); sfx.stamp(); buzz([18, 30, 10]);
  if (!calm()) {
    anim(pp, [{ transform: 'none' }, { transform: 'translateY(.6%) scale(.995)' }, { transform: 'none' }], { duration: 260, fill: 'none' });
    anim(ink, [{ opacity: 0.4, filter: 'blur(1.2px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 700, fill: 'none' });
    await anim(tool, [{ transform: 'translateY(0) scale(1)', opacity: 1 }, { transform: 'translateY(-170%) scale(1.2)', opacity: 0 }], { duration: 640, easing: EASE.out });
  }
  tool.remove();
  const c = centre(ink, stage); burst(fx, c[0], c[1], { kind: 'star', n: 18, colors: ['#ffd27a', '#ffffff', '#8fbaff'], power: 0.8 });
  for (const l of lines) { l.style.opacity = ''; await rise(l, { stagger: 45, dur: 650 }); }
  await appear(sign, { y: 8 });
  finale(s);
  // a long last word can make the page taller than the room above the end panel (half a guest's phone): it shrinks to fit
  const panel = s.querySelector('.pl-end'), room = panel ? panel.offsetTop - 14 - pp.offsetTop : 0;
  if (panel && room < pp.offsetHeight) anim(pp, [{ scale: '1' }, { scale: String(Math.max(0.56, room / pp.offsetHeight).toFixed(3)) }], { duration: calm() ? 300 : 900, delay: 250, easing: EASE.io });
}
