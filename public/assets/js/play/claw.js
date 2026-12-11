// Love Claw: a claw machine the sender filled with love coupons, and one grand prize, a plush heart with their face on
// it. Three tokens, fifteen seconds each: tap the glass (or push the stick) to aim, then DROP. The claw is rigged for
// love: the first grab always slips, later grabs hold, and nobody leaves without a coupon and the plush. Then the
// capsules are opened one by one, a coupon is redeemed (the creator hears which one), their moments, and the last word.
import { h } from '../lib/dom.js';
import { anim, words, rise, fadeIn, fadeOut, wait, burst, buzz, sfx, stories, EASE, calm, rnd, pick, clamp, tap, centre } from './kit.js';

/** Every coupon in the machine (the same ids as Play::COUPONS on the server). */
export const COUPONS = [
  { id: 'hug', icon: '🤗', title: 'One free hug', fine: 'Any time, any place. No questions asked.' },
  { id: 'date', icon: '🍽️', title: 'Date on me', fine: 'You pick the place. I pay.' },
  { id: 'movie', icon: '🎬', title: 'You pick the movie', fine: 'No complaints, even if it’s a sad one.' },
  { id: 'massage', icon: '💆', title: 'A back massage', fine: 'Ten whole minutes. Fifteen if you smile.' },
  { id: 'milktea', icon: '🧋', title: 'Milk tea delivery', fine: 'Large, extra pearls, to your door.' },
  { id: 'kisses', icon: '😘', title: 'Unlimited kisses', fine: 'Never expires. Never runs out.' },
  { id: 'breakfast', icon: '🥞', title: 'Breakfast in bed', fine: 'Pancakes included. Coffee too.' },
  { id: 'argue', icon: '🏳️', title: 'You win the next argument', fine: 'One-time use. Use it wisely.' },
];
const CAPS = ['#ff4f9a', '#ffcc2e', '#35d9b8', '#a77bff', '#3fa9ff', '#ff7a3d'];
/** The pile: [x, y] of each capsule's centre as shares of the glass (y from the floor), and its turn. Front row first. */
const PILE = [[0.33, 0.075, -12], [0.47, 0.07, 8], [0.61, 0.075, -4], [0.75, 0.07, 14], [0.89, 0.075, -9],
  [0.4, 0.18, 6], [0.54, 0.175, -14], [0.82, 0.18, -6], [0.47, 0.29, -8], [0.89, 0.285, 12]];
const PLUSH = [0.68, 0.3];
const HOME = 0.3, MIN_X = 0.27, MAX_X = 0.91, CHUTE = 0.125, TOKENS = 3, SECONDS = 15;
const SLIP = ['Ayyy! So close 😩', 'Nooo, it slipped! 😭'];
const WHIFF = ['Whiff! Aim right above a capsule 🎯', 'Just air! Tap the glass above one 👆'];
const PINK = ['#ff4f9a', '#ffd36b', '#44f1ff', '#ffffff', '#a77bff'];
let uid = 0;

const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const coupon = (id) => COUPONS.find((c) => c.id === id) || COUPONS[0];

// ── Sounds of an arcade, made on the spot ─────────────────────────────────────────────────────────────────────────────
const S = {
  coin() { sfx.tone('square', 988, 988, 0.07, 0.07); sfx.tone('square', 1319, 1319, 0.32, 0.07, 0.075); },
  press() { sfx.tone('square', 220, 150, 0.06, 0.08); sfx.noise(0.04, { f0: 900, vol: 0.12 }); },
  clank() { sfx.tone('triangle', 520, 300, 0.05, 0.12); sfx.noise(0.05, { type: 'highpass', f0: 2600, vol: 0.2 }); },
  jingle() { [523, 659, 784, 1047, 1319].forEach((f, i) => sfx.tone('square', f, f, i === 4 ? 0.4 : 0.1, 0.06, i * 0.08)); },
  siren() { for (let i = 0; i < 6; i++) sfx.tone('square', i % 2 ? 660 : 990, i % 2 ? 660 : 990, 0.16, 0.06, i * 0.17); },
  drop() { sfx.tone('sine', 300, 120, 0.25, 0.25); sfx.noise(0.18, { type: 'lowpass', f0: 700, vol: 0.2, at: 0.05 }); },
  motor(on) { if (on) sfx.loop('claw-motor', { f0: 170, q: 1.6, vol: 0.045, trem: 24 }); else sfx.stop('claw-motor'); },
};

// ── The pieces ────────────────────────────────────────────────────────────────────────────────────────────────────────
/** One prong of the claw, chrome with a rubber tip. Drawn for the right side (its tip points left); the left is mirrored. */
function prong() {
  const id = `cwp${++uid}`;
  return `<svg viewBox="0 0 40 100" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="#4b525c"/><stop offset=".3" stop-color="#f4f6f9"/><stop offset=".55" stop-color="#8e96a1"/><stop offset=".78" stop-color="#e3e7ec"/><stop offset="1" stop-color="#454b54"/></linearGradient></defs>`
    + `<path d="M25 6C32 30 36 52 32 70 29 82 22 92 10 97L7 91C18 85 23 76 25 66 27 52 23 32 15 8Z" fill="url(#${id})" stroke="rgba(0,0,0,.4)" stroke-width=".8"/>`
    + '<path d="M10 97L7 91 3 93 6 99Z" fill="#26222c"/><rect x="14" y="0" width="12" height="11" rx="3" fill="#2d3038"/><circle cx="20" cy="5.5" r="2.4" fill="#9aa3ae"/></svg>';
}
/** The whole claw: a chrome head with a light, three prongs, and the place a prize is held. */
export function clawEl() {
  return h('div.cw-claw', {}, h('i.cw-head', { 'aria-hidden': 'true' }, h('b')), h('i.cw-p.m', { html: prong() }), h('i.cw-p.l', { html: prong() }), h('i.cw-p.r', { html: prong() }), h('div.cw-hold'));
}
/** A two-tone capsule with a coupon rolled up inside. */
function capsuleEl(color, c, cls = '') {
  return h(`div.cw-cap${cls ? '.' + cls : ''}`, { style: { '--c': color }, 'data-coupon': c.id }, h('i.cb'), h('i.cr', {}, h('b', { text: c.icon })), h('i.ct'), h('i.cg'));
}
/** The grand prize: a plush heart with the sender's photo stitched in. */
export function plushEl(p, cls = '') {
  const img = p ? h('img', { src: p.src, srcset: p.srcset || null, sizes: '40vw', alt: '', decoding: 'async', draggable: 'false', style: { objectPosition: `${(p.focal[0] * 100).toFixed(1)}% ${(p.focal[1] * 100).toFixed(1)}%` } }) : null;
  return h(`div.cw-plush${cls ? '.' + cls : ''}`, {}, h('i.pb'), h('div.pp', {}, img), h('i.ps', { html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.2s-6.8-4.2-9.1-8.5C1.6 8.7 3.2 5.2 6.7 4.8c2.1-.2 3.7.9 5.3 2.7 1.6-1.8 3.2-2.9 5.3-2.7 3.5.4 5.1 3.9 3.8 6.9-2.3 4.3-9.1 8.5-9.1 8.5z"/></svg>' }),
    h('span.ptag', { text: 'Grand prize' }));
}
const couponCard = (c, n, from) => h('article.cw-coupon', {},
  h('header', {}, h('span', { text: 'Love Claw · coupon' }), h('span', { text: `No. ${String(n).padStart(4, '0')}` })),
  h('i.cw-cp-ic', { text: c.icon, 'aria-hidden': 'true' }), h('h3', { text: c.title }), h('p', { text: c.fine }),
  h('footer', {}, h('span', { text: 'Valid forever' }), h('em', { text: `— ${from}` })));

export async function play(ctx, stage, fx, { finale, alive }) {
  const G = { won: [], plush: false, grabs: 0, tries: 0, serial: 214 + Math.floor(rnd(0, 700)) };
  await machine(ctx, stage, fx, G, alive);
  await openPrizes(ctx, stage, fx, G);
  await redeem(ctx, stage, fx, G);
  await moments(ctx, stage);
  await theEnd(ctx, stage, G, finale);
}

// ── 1 · The machine ──────────────────────────────────────────────────────────────────────────────────────────────────
async function machine(ctx, stage, fx, G, alive) {
  const s = stage.scene('cw-play');
  const deal = shuffle(COUPONS);
  const caps = PILE.map(([x, y, r], i) => { const el = capsuleEl(CAPS[i % CAPS.length], deal[i % deal.length]); el.style.left = x * 100 + '%'; el.style.bottom = y * 100 + '%'; el.style.setProperty('--r', r + 'deg'); el.style.zIndex = String(9 - Math.round(y * 10)); return { el, x, y, r, kind: 'cap', id: el.dataset.coupon }; });
  const plushItem = { el: plushEl(ctx.fromPics[0]), x: PLUSH[0], y: PLUSH[1], r: -6, kind: 'plush' };
  Object.assign(plushItem.el.style, { left: PLUSH[0] * 100 + '%', bottom: PLUSH[1] * 100 + '%', zIndex: '4' }); plushItem.el.style.setProperty('--r', '-6deg');
  const items = [...caps, plushItem];

  const neon = h('p.cw-neon', { 'aria-label': 'Love Claw' }, h('span.l', { text: 'Love' }), h('span.c', { text: 'Claw' }));
  const bulbs = h('i.cw-bulbs', { 'aria-hidden': 'true' }, ...Array.from({ length: 16 }, () => h('b')));
  const marquee = h('header.cw-marquee', {}, bulbs, neon, h('p.cw-by', {}, 'free play for ', h('b', { text: ctx.to })));
  const claw = clawEl(), hold = claw.querySelector('.cw-hold'), arm = h('div.cw-arm', {}, h('i.cw-cable', { 'aria-hidden': 'true' }), claw);
  const car = h('div.cw-car', {}, h('i.cw-trolley', { 'aria-hidden': 'true' }), arm);
  const pile = h('div.cw-pile', {}, ...items.map((it) => it.el));
  const chute = h('div.cw-chute', { 'aria-hidden': 'true' }, h('i.cw-chute-glass'), h('span', { text: 'Prize' }));
  const toast = h('p.cw-toast', { 'aria-hidden': 'true' });
  const glass = h('div.cw-glass', { tabindex: '0', 'aria-label': 'The claw machine. Tap above a prize, or use the arrow keys, to move the claw. Then press Drop.' },
    h('i.cw-back', { 'aria-hidden': 'true' }, h('span', { text: 'win me ♥' })), h('i.cw-rail', { 'aria-hidden': 'true' }), pile, chute, car, toast, h('i.cw-shine', { 'aria-hidden': 'true' }));
  const coins = Array.from({ length: TOKENS }, () => h('i.cw-coin'));
  const time = h('b', { text: String(SECONDS) });
  const lcd = h('div.cw-lcd', { 'aria-hidden': 'true' }, h('p', {}, h('small', { text: 'Tokens' }), h('span.cw-coins', {}, ...coins)), h('p', {}, h('small', { text: 'Time' }), time));
  const ball = h('i.cw-ball'), shaft = h('i.cw-shaft', {}, ball);
  const stick = h('div.cw-stick', { role: 'slider', tabindex: '0', 'aria-label': 'Joystick: moves the claw', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '30' }, h('i.cw-plate'), shaft);
  const dropBtn = h('button.cw-dropbtn', { type: 'button', disabled: true }, h('span', { text: 'Drop' }));
  const door = h('div.cw-door', {}, h('i.cw-flap', { 'aria-hidden': 'true' }), h('div.cw-won', { 'aria-label': 'Your prizes' }));
  const hint = h('p.cw-hint', { 'aria-live': 'polite', text: 'Tap the glass to aim · then DROP' });
  const deck = h('div.cw-deck', {}, lcd, stick, dropBtn, door, hint);
  const intro = h('div.cw-intro', {}, h('p.cw-in1', { text: ctx.text('line1') }), h('p.cw-in2', {}, h('b', { text: `${TOKENS} free tokens` }), ` for ${ctx.to}`),
    h('ul.cw-rules', {}, ...[['👆', 'Tap the glass above a prize'], ['🔴', 'Press DROP'], ['🧸', 'The plush is the grand prize']].map(([i, t]) => h('li', {}, h('i', { text: i, 'aria-hidden': 'true' }), h('span', { text: t })))),
    h('button.pl-btn.cw-start', { type: 'button' }, h('span', { text: 'Insert coins' }), h('i', { text: '🪙', 'aria-hidden': 'true' })));
  const cab = h('div.cw-cab', {}, marquee, glass, deck);
  s.append(h('i.cw-room', { 'aria-hidden': 'true' }), cab, intro);

  let X = HOME, stickV = 0, target = null, raf = 0, last = 0, aiming = false, left = TOKENS, clock = 0, secs = SECONDS, resolveDrop = null, moving = false;
  const setX = (x) => { X = clamp(x, MIN_X, MAX_X); car.style.transform = `translateX(${(X * 100).toFixed(2)}%)`; stick.setAttribute('aria-valuenow', String(Math.round(X * 100))); };
  const motor = (on) => { if (on !== moving) { moving = on; S.motor(on); } };
  const tick = (t) => {
    raf = 0; if (!aiming || !alive()) { motor(false); return; }
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    let v = stickV * 0.7;
    if (!v && target !== null) { const d = target - X; if (Math.abs(d) < 0.003) target = null; else v = Math.sign(d) * Math.min(0.75, Math.abs(d) * 7 + 0.08); }
    if (v) { setX(X + v * dt); motor(true); raf = requestAnimationFrame(tick); } else { motor(false); last = 0; }
  };
  const go = () => { if (!raf && aiming) { last = 0; raf = requestAnimationFrame(tick); } };
  setX(HOME);
  const say = (t) => { hint.textContent = t; anim(hint, [{ opacity: 0.2, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 300 }); };
  const shout = (t, cls = '') => { toast.textContent = t; toast.className = 'cw-toast' + (cls ? ' ' + cls : ''); anim(toast, [{ opacity: 0, transform: 'translate(-50%, -50%) scale(.6)' }, { opacity: 1, transform: 'translate(-50%, -50%) scale(1.06)', offset: 0.25 }, { opacity: 1, transform: 'translate(-50%, -50%) scale(1)', offset: 0.8 }, { opacity: 0, transform: 'translate(-50%, -60%) scale(1)' }], { duration: 1900, easing: 'ease-out', fill: 'none' }); };
  const prongs = (a, dur = 380) => Promise.all([anim(claw.querySelector('.cw-p.l'), [{ transform: `scaleX(-1) rotate(${a}deg)` }], { duration: dur, easing: EASE.io, composite: 'replace' }), anim(claw.querySelector('.cw-p.r'), [{ transform: `rotate(${a}deg)` }], { duration: dur, easing: EASE.io })]);

  // aiming: tap the glass, push the stick, or the arrow keys
  glass.addEventListener('pointerdown', (e) => { if (!aiming) return; const r = glass.getBoundingClientRect(); target = clamp((e.clientX - r.left) / r.width, MIN_X, MAX_X); stickV = 0; go(); });
  glass.addEventListener('keydown', (e) => { if (!aiming) return; if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); target = clamp(X + (e.key === 'ArrowLeft' ? -0.06 : 0.06), MIN_X, MAX_X); go(); } if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dropBtn.click(); } });
  stick.addEventListener('keydown', (e) => { if (!aiming) return; if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); target = clamp(X + (e.key === 'ArrowLeft' ? -0.06 : 0.06), MIN_X, MAX_X); go(); } });
  let grab = null;
  const lean = (v) => { stickV = v; shaft.style.transform = `rotate(${(v * 26).toFixed(1)}deg)`; };
  stick.addEventListener('pointerdown', (e) => { if (!aiming) return; e.preventDefault(); stick.setPointerCapture(e.pointerId); grab = stick.getBoundingClientRect(); target = null; const v = clamp((e.clientX - (grab.left + grab.width / 2)) / (grab.width * 0.35), -1, 1); lean(v); go(); });
  stick.addEventListener('pointermove', (e) => { if (!grab || !aiming) return; lean(clamp((e.clientX - (grab.left + grab.width / 2)) / (grab.width * 0.35), -1, 1)); go(); });
  const letGo = () => { if (!grab) return; grab = null; lean(0); anim(shaft, [{ transform: shaft.style.transform || 'none' }, { transform: 'rotate(0deg)' }], { duration: 420, easing: EASE.spring, fill: 'none' }); };
  stick.addEventListener('pointerup', letGo); stick.addEventListener('pointercancel', letGo);

  const startClock = () => {
    secs = SECONDS; time.textContent = String(secs); time.classList.remove('low');
    clock = setInterval(() => {
      if (!alive()) { clearInterval(clock); return; }
      secs--; time.textContent = String(Math.max(0, secs));
      if (secs <= 5 && secs > 0) { time.classList.add('low'); sfx.beep(); }
      if (secs <= 0) { clearInterval(clock); if (aiming) dropBtn.click(); }
    }, 1000);
  };
  dropBtn.addEventListener('click', () => { if (!aiming) return; aiming = false; clearInterval(clock); dropBtn.disabled = true; if (resolveDrop) resolveDrop(); });

  // the intro: coins go in
  [intro].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'zoom', dur: 800 });
  if (!calm()) neon.classList.add('on');
  intro.style.opacity = ''; fadeIn(intro, { y: 20, scale: 0.94 });
  const startBtn = intro.querySelector('.cw-start'); if (!calm()) startBtn.prepend(h('b.halo', { 'aria-hidden': 'true' }));
  await tap(startBtn);
  for (let i = 0; i < TOKENS; i++) { setTimeout(() => { S.coin(); coins[i].classList.add('in'); buzz(6); }, i * 190); }
  await fadeOut(intro, { dur: 420 }); intro.remove();
  await wait(TOKENS * 190);

  // three tokens
  for (let t = 1; t <= TOKENS; t++) {
    if (!alive()) return;
    say(t === TOKENS ? 'Last token! Make it count 🤞' : t === 1 ? 'Tap the glass to aim · then DROP' : 'Again! Aim right above one 🎯');
    aiming = true; dropBtn.disabled = false; startClock(); glass.focus({ preventScroll: true });
    await new Promise((r) => { resolveDrop = r; });
    resolveDrop = null; target = null; lean(0); motor(false);
    G.tries = t; left--; coins[left].classList.remove('in'); coins[left].classList.add('used');
    S.press(); buzz(10);
    await dropOnce(t);
    if (!alive()) return;
  }
  // nobody leaves empty-handed
  if (!G.won.length) {
    say('The machine felt sorry for you 🥹'); await wait(500);
    const c = caps.find((it) => it.el.isConnected) || caps[0]; S.jingle(); await intoDoor(c, true); G.won.push(c.id);
  }
  if (!G.plush) {
    cab.classList.add('jackpot'); S.siren(); buzz([20, 60, 20, 60, 20]); shout('JACKPOT!', 'big'); say('The machine couldn’t say no to you 💘');
    const c = centre(glass, stage); burst(fx, c[0], c[1], { kind: 'confetti', n: 50, colors: PINK, power: 1.3 });
    await wait(900); await jump(plushItem); await intoDoor(plushItem, false); G.plush = true;
    await wait(700); cab.classList.remove('jackpot');
  }
  const openBtn = h('button.pl-btn.cw-open', { type: 'button' }, h('span', { text: G.won.length > 1 ? 'Open your prizes' : 'Open your prize' }), h('i', { text: '🎁', 'aria-hidden': 'true' }));
  deck.append(openBtn); deck.classList.add('done'); fadeIn(openBtn, { y: 12, scale: 0.9 }); if (!calm()) openBtn.prepend(h('b.halo', { 'aria-hidden': 'true' }));
  say(`You won ${G.won.length + 1} prizes!`);
  await tap(openBtn);

  // one drop: down, close, up (the first slips), across to the chute, let go
  async function dropOnce(t) {
    const g = glass.getBoundingClientRect(), cr = claw.getBoundingClientRect();
    const hit = items.filter((it) => it.el.isConnected && Math.abs(it.x - X) < (it.kind === 'plush' ? 0.11 : 0.07)).sort((a, b) => b.y - a.y)[0] || null;
    const tr = hit ? hit.el.getBoundingClientRect() : null;
    const depth = Math.max(10, hit ? tr.top - cr.bottom + tr.height * 0.48 : g.bottom - cr.bottom - g.height * 0.07);
    const down = calm() ? 400 : 900 + depth * 1.6;
    prongs(-34, 500); S.motor(true);
    await anim(arm, [{ transform: 'translateY(0)' }, { transform: `translateY(${depth.toFixed(1)}px)` }], { duration: down, easing: 'cubic-bezier(.4,0,.6,1)' });
    S.motor(false); await wait(140);
    await prongs(hit ? (hit.kind === 'plush' ? -12 : -5) : 6, 420); S.clank(); buzz(8);
    if (hit) { G.grabs++; attach(hit); }
    await wait(260);
    S.motor(true);
    const up = calm() ? 400 : 1000 + depth * 1.4;
    const lifting = anim(arm, [{ transform: `translateY(${depth.toFixed(1)}px)` }, { transform: 'translateY(0)' }], { duration: up, easing: 'cubic-bezier(.4,0,.6,1)' });
    let held = hit;
    if (hit && t === 1) { await wait(up * 0.55); held = null; await slip(hit); say(pick(SLIP)); shout('So close!'); sfx.sad(); }
    await lifting; S.motor(false);
    if (!hit) { say(pick(WHIFF)); shout('Whiff!'); sfx.whiff(); }
    if (held) {
      S.motor(true);
      await anim(car, [{ transform: `translateX(${(X * 100).toFixed(2)}%)` }, { transform: `translateX(${(CHUTE * 100).toFixed(2)}%)` }], { duration: calm() ? 300 : 260 + (X - CHUTE) * 1500, easing: EASE.io, fill: 'none' });
      setX(CHUTE); X = CHUTE; car.style.transform = `translateX(${(CHUTE * 100).toFixed(2)}%)`; S.motor(false);
      await prongs(-34, 300);
      await release(held);
      await intoDoor(held, held.kind === 'cap');
      if (held.kind === 'plush') { G.plush = true; shout('GRAND PRIZE!', 'big'); S.jingle(); const c = centre(door, stage); burst(fx, c[0], c[1], { kind: 'heart', n: 24, colors: ['#ff4f9a', '#ffd36b', '#ffffff'], power: 1 }); }
      else { G.won.push(held.id); shout('You got one!'); S.jingle(); const c = centre(door, stage); burst(fx, c[0], c[1], { kind: 'confetti', n: 26, colors: PINK, power: 0.9 }); }
      say(held.kind === 'plush' ? `You won ${ctx.from} 🧸` : `A capsule! ${coupon(held.id).icon} What’s inside…`);
    }
    await prongs(-6, 400);
    // back home
    S.motor(true);
    await anim(car, [{ transform: `translateX(${(X * 100).toFixed(2)}%)` }, { transform: `translateX(${(HOME * 100).toFixed(2)}%)` }], { duration: calm() ? 200 : 260 + Math.abs(HOME - X) * 1500, easing: EASE.io, fill: 'none' });
    S.motor(false); setX(HOME);
    await wait(350);
  }
  /** The prize moves from the pile into the claw without a jump. */
  function attach(it) {
    const a = it.el.getBoundingClientRect(), b = hold.getBoundingClientRect(), dx = a.left + a.width / 2 - b.left, dy = a.top + a.height / 2 - b.top;
    it.home = { left: it.el.style.left, bottom: it.el.style.bottom }; hold.append(it.el); Object.assign(it.el.style, { left: '0px', bottom: 'auto', top: '0px' });
    anim(it.el, [{ transform: `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px)) rotate(${it.r}deg)` }, { transform: `translate(-50%, -50%) rotate(${(it.r / 2).toFixed(1)}deg)` }], { duration: 260, easing: EASE.out });
  }
  /** It slips out of the claw and falls back where it was, with a bounce. */
  async function slip(it) {
    const a = it.el.getBoundingClientRect(); it.el.getAnimations().forEach((x) => x.cancel());
    pile.append(it.el); Object.assign(it.el.style, { left: it.home.left, bottom: it.home.bottom, top: '' });
    const b = it.el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
    prongs(-20, 160); sfx.whoosh();
    await anim(it.el, [{ transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${it.r / 2}deg)` }, { transform: `translate(0, 0) rotate(${it.r + 20}deg)`, offset: 0.72, easing: 'ease-out' }, { transform: `translate(0, -4%) rotate(${it.r + 8}deg)`, offset: 0.86 }, { transform: `translate(0, 0) rotate(${it.r}deg)` }], { duration: calm() ? 300 : 620, easing: 'cubic-bezier(.5,0,1,.5)', fill: 'none' });
    sfx.thud(); buzz(14);
    anim(it.el, [{ transform: `rotate(${it.r}deg)` }, { transform: `rotate(${it.r - 6}deg)` }, { transform: `rotate(${it.r}deg)` }], { duration: 300, fill: 'none' });
  }
  /** Over the chute the claw opens and the prize falls in. */
  async function release(it) {
    const a = it.el.getBoundingClientRect(), g = glass.getBoundingClientRect(); it.el.getAnimations().forEach((x) => x.cancel());
    glass.insertBefore(it.el, chute.nextSibling); it.el.classList.add('falling');
    Object.assign(it.el.style, { left: `${a.left - g.left + a.width / 2}px`, top: `${a.top - g.top + a.height / 2}px`, bottom: 'auto' });
    S.drop();
    await anim(it.el, [{ transform: `translate(-50%, -50%) rotate(${it.r / 2}deg)`, opacity: 1 }, { transform: `translate(-50%, ${(g.height * 0.62).toFixed(0)}px) rotate(${it.r + 40}deg)`, opacity: 1, offset: 0.8 }, { transform: `translate(-50%, ${(g.height * 0.72).toFixed(0)}px) rotate(${it.r + 50}deg)`, opacity: 0 }], { duration: calm() ? 300 : 700, easing: 'cubic-bezier(.55,0,1,.45)' });
    it.el.remove();
  }
  /** The prize door flaps and the prize sits in the tray. */
  async function intoDoor(it, isCap) {
    if (it.el.isConnected && !it.el.classList.contains('falling')) it.el.remove();
    const flap = door.querySelector('.cw-flap'); anim(flap, [{ transform: 'rotateX(0)' }, { transform: 'rotateX(-70deg)', offset: 0.3 }, { transform: 'rotateX(0)' }], { duration: 700, easing: EASE.out, fill: 'none' });
    S.clank();
    const mini = isCap ? capsuleEl(it.el.style.getPropertyValue('--c') || CAPS[0], coupon(it.id), 'mini') : plushEl(ctx.fromPics[0], 'mini');
    door.querySelector('.cw-won').append(mini);
    await anim(mini, [{ transform: 'translateY(-90%) scale(.6)', opacity: 0 }, { transform: 'translateY(8%) scale(1.06)', opacity: 1, offset: 0.65 }, { transform: 'none', opacity: 1 }], { duration: 560, easing: EASE.out });
    buzz(12);
  }
  /** Jackpot: the plush hops out of the pile into the chute by itself. */
  async function jump(it) {
    const a = it.el.getBoundingClientRect(), g = glass.getBoundingClientRect(), cx = g.left + g.width * CHUTE;
    const dx = cx - (a.left + a.width / 2), dy = (g.top + g.height * 0.62) - (a.top + a.height / 2);
    S.motor(false); sfx.whoosh();
    await anim(it.el, [{ transform: `translate(0, 0) rotate(${it.r}deg)` }, { transform: `translate(${(dx * 0.5).toFixed(0)}px, ${(-g.height * 0.32).toFixed(0)}px) rotate(-200deg) scale(1.1)`, offset: 0.45 }, { transform: `translate(${dx.toFixed(0)}px, ${dy.toFixed(0)}px) rotate(-360deg) scale(.7)`, opacity: 1, offset: 0.85 }, { transform: `translate(${dx.toFixed(0)}px, ${(dy + g.height * 0.1).toFixed(0)}px) rotate(-380deg) scale(.6)`, opacity: 0 }], { duration: calm() ? 400 : 1300, easing: 'cubic-bezier(.3,0,.7,1)' });
    it.el.remove();
  }
}

// ── 2 · The prizes, opened one by one ────────────────────────────────────────────────────────────────────────────────
async function openPrizes(ctx, stage, fx, G) {
  let n = 0;
  for (const id of G.won) {
    const c = coupon(id), s = stage.scene('cw-reveal');
    const cap = capsuleEl(CAPS[n % CAPS.length], c, 'big');
    const capBtn = h('button.cw-capbtn', { type: 'button', 'aria-label': 'Open the capsule' }, cap);
    const card = couponCard(c, G.serial + n, ctx.from);
    const head = h('p.cw-rv-h', { text: G.won.length > 1 ? `Capsule ${n + 1} of ${G.won.length}` : 'Your capsule' });
    const hint = h('p.cw-rv-hint', { text: 'Tap to twist it open' });
    const next = h('button.pl-btn.cw-next', { type: 'button' }, h('span', { text: n + 1 < G.won.length ? 'Next capsule' : 'And the grand prize…' }), h('i', { text: '→', 'aria-hidden': 'true' }));
    s.append(h('i.cw-room', { 'aria-hidden': 'true' }), h('i.cw-spot', { 'aria-hidden': 'true' }), h('i.cw-ped', { 'aria-hidden': 'true' }), head, capBtn, card, hint, next);
    [card, next].forEach((x) => (x.style.opacity = 0)); card.style.visibility = 'hidden';
    await stage.show(s, { how: n ? 'wipe' : 'zoom' });
    if (!calm()) anim(cap, [{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(-4%) rotate(-4deg)' }, { transform: 'translateY(0) rotate(3deg)' }, { transform: 'translateY(0) rotate(0)' }], { duration: 1400, iterations: Infinity, easing: 'ease-in-out', fill: 'none' });
    await tap(capBtn);
    cap.getAnimations().forEach((a) => a.cancel());
    capBtn.disabled = true; fadeOut(hint, { dur: 250 }); sfx.pop(); buzz([10, 30, 10]);
    anim(cap.querySelector('.ct'), [{ transform: 'none' }, { transform: 'translate(-8%, -70%) rotate(-38deg)', opacity: 1, offset: 0.6 }, { transform: 'translate(-14%, -120%) rotate(-60deg)', opacity: 0 }], { duration: calm() ? 200 : 800, easing: EASE.out });
    anim(cap.querySelector('.cg'), [{ opacity: 1 }, { opacity: 0 }], { duration: 300 });
    anim(cap.querySelector('.cb'), [{ transform: 'none' }, { transform: 'translateY(30%) rotate(10deg)', opacity: 0 }], { duration: calm() ? 200 : 900, delay: 150, easing: EASE.in });
    const roll = cap.querySelector('.cr'); anim(roll, [{ transform: 'none' }, { transform: 'translateY(-60%) scale(1.3)', opacity: 0 }], { duration: 500, delay: 120, easing: EASE.out });
    await wait(calm() ? 100 : 380);
    card.style.visibility = ''; card.style.opacity = '';
    const at = centre(capBtn, stage); burst(fx, at[0], at[1], { kind: 'confetti', n: 36, colors: PINK, power: 1.1 }); sfx.chime();
    await anim(card, [{ transform: 'translate(-50%, -50%) scaleY(.06) scaleX(.5)', opacity: 0 }, { transform: 'translate(-50%, -50%) scaleY(.06) scaleX(1)', opacity: 1, offset: 0.3 }, { transform: 'translate(-50%, -50%) scaleY(1.04) scaleX(1)', offset: 0.8 }, { transform: 'translate(-50%, -50%)', opacity: 1 }], { duration: calm() ? 300 : 900, easing: EASE.out });
    capBtn.style.visibility = 'hidden';
    next.style.opacity = ''; fadeIn(next, { y: 14 });
    await tap(next); n++;
  }
  // the grand prize
  const s = stage.scene('cw-grand');
  const plush = plushEl(ctx.fromPics[0], 'big');
  const t1 = h('p.cw-gr-1', { text: 'and the grand prize is…' });
  const t2 = words(ctx.text('grand'), 'h2', 'cw-gr-2');
  const t3 = h('p.cw-gr-3', {}, h('b', { text: ctx.from }), h('span', { text: 'Non-refundable. Hugs included.' }));
  const next = h('button.pl-btn.cw-next', { type: 'button' }, h('span', { text: 'Use a coupon' }), h('i', { text: '🎟️', 'aria-hidden': 'true' }));
  s.append(h('i.cw-room', { 'aria-hidden': 'true' }), h('i.cw-rays', { 'aria-hidden': 'true' }), t1, plush, t2, t3, next);
  [t1, plush, t2, t3, next].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'flash' });
  t1.style.opacity = ''; await fadeIn(t1, { y: 8 }); sfx.tick(); await wait(500); sfx.tick(0.1);
  plush.style.opacity = ''; S.jingle(); buzz([16, 40, 16]);
  await anim(plush, [{ transform: 'translateY(30%) scale(.3) rotate(-30deg)', opacity: 0 }, { transform: 'translateY(-4%) scale(1.08) rotate(6deg)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 300 : 1000, easing: EASE.spring });
  const at = centre(plush, stage); burst(fx, at[0], at[1], { kind: 'heart', n: 34, colors: ['#ff4f9a', '#ff8fbf', '#ffd36b', '#ffffff'], power: 1.2 });
  t2.style.opacity = ''; await rise(t2, { stagger: 70 });
  t3.style.opacity = ''; fadeIn(t3, { y: 8 });
  await wait(400); next.style.opacity = ''; fadeIn(next, { y: 14 });
  await tap(next);
}

// ── 3 · Redeem one now (the creator hears which) ─────────────────────────────────────────────────────────────────────
async function redeem(ctx, stage, fx, G) {
  const s = stage.scene('cw-redeem');
  const head = h('h2.cw-rd-h', {}, 'Use one ', h('em', { text: 'now?' }));
  const sub = h('p.cw-rd-sub', { text: `Pick the coupon you want first. ${ctx.from} will be told, so get ready.` });
  const list = h('div.cw-rd-list', {}, ...G.won.map((id, i) => { const c = coupon(id); return h('button.cw-rd', { type: 'button', 'data-id': id }, h('i.cw-rd-ic', { text: c.icon, 'aria-hidden': 'true' }), h('span', {}, h('b', { text: c.title }), h('small', { text: c.fine })), h('em', { text: `No. ${String(G.serial + i).padStart(4, '0')}` })); }));
  const later = h('button.cw-later', { type: 'button', text: 'Save them for later' });
  const done = h('p.cw-rd-done', { 'aria-live': 'polite' });
  const next = h('button.pl-btn.cw-next', { type: 'button', hidden: true }, h('span', { text: 'Continue' }), h('i', { text: '→', 'aria-hidden': 'true' }));
  s.append(h('i.cw-room', { 'aria-hidden': 'true' }), head, sub, list, later, done, next);
  [head, sub, list, later].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'up' });
  head.style.opacity = ''; fadeIn(head, { y: 16 }); sub.style.opacity = ''; fadeIn(sub, { y: 12, delay: 120 }); list.style.opacity = ''; fadeIn(list, { y: 20, delay: 220 }); later.style.opacity = ''; fadeIn(later, { delay: 400 });
  const chosen = await new Promise((resolve) => { list.addEventListener('click', (e) => { const b = e.target.closest('.cw-rd'); if (b) resolve(b); }); later.addEventListener('click', () => resolve(null), { once: true }); });
  [...list.children].forEach((b) => (b.disabled = true)); later.hidden = true;
  const first = chosen ? chosen.dataset.id : '';
  ctx.send({ won: G.won.join(','), first, tries: G.tries, grabs: G.grabs, plush: G.plush });
  if (chosen) {
    chosen.classList.add('picked');
    const stamp = h('i.cw-stamp', { text: 'Redeemed', 'aria-hidden': 'true' }); chosen.append(stamp);
    await anim(stamp, [{ transform: 'translate(-50%, -50%) scale(2.6) rotate(-30deg)', opacity: 0 }, { transform: 'translate(-50%, -50%) scale(1) rotate(-12deg)', opacity: 0.92 }], { duration: 380, easing: EASE.snap });
    sfx.stamp(); buzz([20, 30, 10]);
    const at = centre(chosen, stage); burst(fx, at[0], at[1], { kind: 'heart', n: 18, colors: ['#ff4f9a', '#ffd36b'], power: 0.8 });
    done.textContent = `Sent to ${ctx.from}: “${coupon(first).title}”. No take-backs 😌`;
  } else done.textContent = `They’re all yours, no expiry. ${ctx.from} is waiting 😌`;
  fadeIn(done, { y: 8 });
  next.hidden = false; fadeIn(next, { y: 12, delay: 300 });
  await tap(next);
}

// ── 4 · Their moments ────────────────────────────────────────────────────────────────────────────────────────────────
async function moments(ctx, stage) {
  if (!ctx.reel) return; // the reel is a Premium extra the creator turns on (kit.js context)
  const items = [];
  for (let i = 0; i < 3; i++) { if (ctx.videos[i]) items.push(ctx.videos[i]); if (ctx.pics.me[i]) items.push({ type: 'image', ...ctx.pics.me[i], alt: ctx.me }); if (ctx.pics.you[i]) items.push({ type: 'image', ...ctx.pics.you[i], alt: ctx.you }); }
  if (items.length < 2) return;
  const s = stage.scene('cw-moments'), st = stories(items, { cls: 'cw-st', label: 'Our moments' });
  s.append(st, h('p.cw-mtitle', {}, h('b', { text: 'Bonus round' }), h('span', { text: `${ctx.me} & ${ctx.you}` })));
  await stage.show(s, { how: 'zoom' }); await st.play(); st.stop();
}

// ── 5 · The last word ────────────────────────────────────────────────────────────────────────────────────────────────
async function theEnd(ctx, stage, G, finale) {
  const s = stage.scene('cw-end');
  const plush = plushEl(ctx.fromPics[1] || ctx.fromPics[0], 'end');
  const hang = h('div.cw-hang', { 'aria-hidden': 'true' }, h('div.cw-arm', {}, h('i.cw-cable'), clawEl()), plush);
  const lines = ctx.text('message').split(/\n+/).filter(Boolean).map((t) => words(t, 'p', 'cw-e2'));
  const head = words(`For ${ctx.to}`, 'h2', 'cw-e1');
  const sign = h('p.cw-sign', { text: `— ${ctx.from}` });
  const box = h('div.cw-ebox', {}, head, ...lines, sign);
  s.append(h('i.cw-room', { 'aria-hidden': 'true' }), hang, box);
  [hang, head, sign, ...lines].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'fade', dur: 900 });
  hang.style.opacity = ''; anim(hang, [{ translate: '0 -60cqh' }, { translate: '0 2cqh', offset: 0.75 }, { translate: '0 0' }], { duration: calm() ? 300 : 1300, easing: EASE.out }); S.motor(true); setTimeout(() => S.motor(false), 900); sfx.chime();
  await wait(300); head.style.opacity = ''; await rise(head, { stagger: 80 });
  for (const l of lines) { l.style.opacity = ''; await rise(l, { stagger: 40, dur: 600 }); }
  sign.style.opacity = ''; await fadeIn(sign, { y: 6 });
  finale(s);
  // On a guest's phone the end panel (play again, share, make your own) takes half the screen: the claw lifts the heart
  // and the words with it, so the last words stay above the panel.
  // The words close the gap under the heart first; the heart rises only by what is left.
  const panel = s.querySelector('.pl-end'), over = panel ? box.offsetTop + box.offsetHeight + 16 - panel.offsetTop : 0;
  if (over > 0) {
    const gap = box.getBoundingClientRect().top - plush.getBoundingClientRect().bottom, lift = Math.max(0, over - Math.max(0, gap - 22));
    const move = (el, px) => px > 0 && anim(el, [{ translate: '0 0' }, { translate: `0 ${-px}px` }], { duration: calm() ? 300 : 1000, delay: 250, easing: EASE.io });
    move(box, over); move(hang, lift);
  }
}
