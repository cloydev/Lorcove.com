// Basahan Kita: a fortune teller's tent. Velvet curtains part on a crystal ball, which greets the guest with the
// creator's words and asks to read their love life (a skeptic is read anyway). A tap shuffles the deck and it fans out;
// the guest picks three: the past, the present and the future, and the future has the sender's face. Reshuffle all you
// like: the same three come back, a little more insistent each time. Accept, and the three melt into a 22nd card that
// is in no other deck: the two of them. Then visions (their moments), and the ball speaks the creator's last words.
import { h } from '../lib/dom.js';
import { anim, words, rise, fadeIn, fadeOut, wait, burst, drift, buzz, sfx, stories, photo, EASE, calm, thin, rnd, fit, tap, centre } from './kit.js';
import { cut, clearPanel, snd } from './moves.js';

const GOLD = ['#f6d98b', '#e9c46a', '#fff6d8', '#d9a8ff'];
const STAR = (x, y, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-9L2.2-2.2 9 0 2.2 2.2 0 9-2.2 2.2-9 0-2.2-2.2Z"/>`;
const DOTS = (pts) => `<g fill="currentColor" opacity=".7">${pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;
const BF = 'M0 0C-4-9-13-10-12-3-11 2-5 3 0 0ZM0 0C4-9 13-10 12-3 11 2 5 3 0 0ZM0 0C-3 4-7 9-4 10-1 11 0 5 0 0ZM0 0C3 4 7 9 4 10 1 11 0 5 0 0Z';
/** The back of every card (the cover draws the same): a frame, a sun, a crescent, stars. */
const BACK = '<svg viewBox="0 0 100 160" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.3"><rect x="6" y="6" width="88" height="148" rx="6"/><rect x="10" y="10" width="80" height="140" rx="4" stroke-width=".6" opacity=".7"/>'
  + '<circle cx="50" cy="80" r="16"/><circle cx="50" cy="80" r="10" opacity=".6"/><path d="M50 56V44M50 116v-12M26 80H14M86 80H74M33 63l-8-8M67 63l8-8M33 97l-8 8M67 97l8 8" stroke-linecap="round"/></g>'
  + `<g fill="currentColor"><path d="M56 22a10 10 0 1 0 0 16 8 8 0 1 1 0-16z"/>${STAR(50, 136, 0.8)}${STAR(22, 26, 0.5)}${STAR(78, 26, 0.5)}${STAR(22, 134, 0.5)}${STAR(78, 134, 0.5)}<circle cx="50" cy="80" r="4"/></g></svg>`;
const MEETING = '<svg viewBox="0 0 100 110" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M10 108C22 82 40 88 45 64S50 40 50 34"/><path d="M90 108C78 82 60 88 55 64S50 40 50 34"/>'
  + '<path d="M2 98h96" opacity=".3"/><circle cx="50" cy="22" r="16" opacity=".3"/></g>' + `<g fill="currentColor">${STAR(50, 22, 1.25)}${STAR(18, 30, 0.4)}${STAR(84, 44, 0.45)}</g>`
  + DOTS([[30, 14, 1.2], [70, 10, 1], [78, 62, 1], [22, 60, 1.1], [88, 82, 1.2], [12, 84, 1]]) + '</svg>';
const FLUTTER = '<svg viewBox="0 0 100 110" aria-hidden="true"><path d="M50 100C32 87 16 75 16 57c0-11 8-19 18-19 7 0 13 4 16 10 3-6 9-10 16-10 10 0 18 8 18 19 0 18-16 30-34 43z" fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width="1.6"/>'
  + `<g fill="currentColor"><path transform="translate(28 22) rotate(-16)" d="${BF}"/><path transform="translate(73 17) rotate(14) scale(.8)" d="${BF}"/><path transform="translate(82 46) rotate(26) scale(.6)" d="${BF}"/><path transform="translate(50 70) scale(.8)" d="${BF}"/></g>`
  + DOTS([[14, 12, 1], [90, 30, 1.1], [10, 44, 1], [60, 36, 0.9]]) + '</svg>';
const SUN = '<svg viewBox="0 0 100 40" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M50 24V6M39 26l-6-12M61 26l6-12M29 32l-12-6M71 32l12-6"/></g><circle cx="50" cy="38" r="9" fill="currentColor"/></svg>';

/** A tarot card: a back and (when given) a face; it flips by turning its inside. */
function card(face = null, cls = '') {
  return h(`div.bk-card${cls}`, {}, h('div.bk-in', {}, h('div.bk-back', { html: BACK }), face ? h('div.bk-face', {}, ...face) : null));
}
const faceOf = (num, art, name) => [h('small.bk-num', { text: num }), art, h('b.bk-name', { text: name })];
const art = (svg) => h('div.bk-art', { html: svg });
const flip = (c, { back = false, delay = 0, dur = 760 } = {}) => anim(c.querySelector('.bk-in'), back
  ? [{ transform: 'rotateY(180deg)' }, { transform: 'translateZ(20px) rotateY(90deg)', offset: 0.5 }, { transform: 'rotateY(0deg)' }]
  : [{ transform: 'rotateY(0deg)' }, { transform: 'translateZ(40px) rotateY(90deg)', offset: 0.5 }, { transform: 'rotateY(180deg)' }], { duration: calm() ? 1 : dur, delay, easing: EASE.io });
/** Resolves with whichever of the buttons is clicked first, and forgets the others. */
const oneOf = (btns) => new Promise((res) => { const ac = new AbortController(); btns.forEach((b) => b.addEventListener('click', () => { ac.abort(); res(b); }, { signal: ac.signal })); });

export async function play(ctx, stage, fx, { finale }) {
  const S = { ctx, stage, fx, tent: tent(ctx.fromPics[0]), skeptic: 0, reshuffles: 0 };
  stage.el.prepend(S.tent);
  await hello(S);
  await reading(S);
  await the22nd(S);
  await moments(S);
  await theEnd(S, finale);
}

// ── The tent ──────────────────────────────────────────────────────────────────────────────────────────────────────────
function ball(p = null) {
  return h('div.bk-ball', { 'aria-hidden': 'true' }, h('i.bk-halo'), h('i.bk-stand'), h('i.bk-orb', {}, p ? photo(p, 'bk-seer') : null, h('i.bk-mist'), h('i.bk-mist.m2')), h('i.bk-shine'));
}
/** Velvet, a scalloped valance, stars on the ceiling, a table with a crystal ball and two candles. Stays under every scene. */
function tent(p = null) {
  const stars = h('div.bk-stars', {}, ...Array.from({ length: thin() ? 8 : 16 }, () => h('b', { style: { left: `${rnd(18, 82).toFixed(1)}%`, top: `${rnd(8, 44).toFixed(1)}%`, animationDelay: `${(-rnd(0, 3)).toFixed(2)}s`, '--s': rnd(0.6, 1.4).toFixed(2) } })));
  return h('div.bk-tent', { 'aria-hidden': 'true', dataset: { at: 'ball' } }, h('i.bk-bg'), stars, h('i.bk-glow'),
    h('div.bk-table', {}, h('i.bk-cloth'), ball(p), h('i.bk-candle.l', {}, h('b'), h('i')), h('i.bk-candle.r', {}, h('b'), h('i'))),
    h('i.bk-drape.l', {}, h('b')), h('i.bk-drape.r', {}, h('b')), h('i.bk-valance'));
}

// ── 1 · The curtains part ─────────────────────────────────────────────────────────────────────────────────────────────
async function hello(S) {
  const { ctx, stage } = S;
  const s = stage.scene('bk-hello');
  const l1 = words(ctx.text('line1') || 'Come in, my dear.', 'h2', 'bk-l1'), l2 = words(ctx.text('line2') || 'Shall I read your love life?', 'p', 'bk-l2');
  const quip = h('p.bk-quip', { 'aria-live': 'polite' });
  const yes = h('button.pl-btn.bk-yes', { type: 'button' }, h('span', { text: 'Read me' }), h('i', { text: '🔮', 'aria-hidden': 'true' }));
  const no = h('button.pl-btn.ghost.bk-no', { type: 'button' }, h('span', { text: 'I don’t believe in this' }), h('i', { text: '🙄', 'aria-hidden': 'true' }));
  const doors = h('div.bk-doors', { 'aria-hidden': 'true' }, h('i.l'), h('i.r'));
  s.append(h('div.bk-say', {}, l1, l2, quip), h('div.bk-choose.mid', {}, yes, no), doors);
  [l1, l2, yes, no].forEach((x) => (x.style.opacity = 0));
  await cut(stage, s, { inn: [{ opacity: 0 }, { opacity: 1 }], dur: 300 });
  await wait(calm() ? 0 : 450); sfx.whoosh(); snd.mystic();
  await Promise.all([anim(doors.firstChild, [{ transform: 'none' }, { transform: 'translateX(-104%) skewX(-5deg)' }], { duration: calm() ? 1 : 1500, easing: EASE.io }),
    anim(doors.lastChild, [{ transform: 'none' }, { transform: 'translateX(104%) skewX(5deg)' }], { duration: calm() ? 1 : 1500, easing: EASE.io })]);
  doors.remove(); S.tent.classList.add('awake'); sfx.sparkle();
  l1.style.opacity = ''; fit(l1); await rise(l1, { stagger: 90 });
  l2.style.opacity = ''; fit(l2); await rise(l2, { stagger: 50 });
  [yes, no].forEach((b) => { b.style.opacity = ''; fadeIn(b, { y: 14 }); });
  // a skeptic gets read anyway
  for (;;) {
    const b = await oneOf([yes, no]);
    if (b === yes || S.skeptic) break;
    S.skeptic = 1; sfx.pop(); buzz(10); snd.mystic();
    quip.textContent = 'The cards already knew you’d say that 😌';
    anim(quip, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 400 });
    if (!calm()) S.tent.querySelector('.bk-orb').animate([{ transform: 'none' }, { transform: 'scale(1.08)' }, { transform: 'none' }], { duration: 700, easing: 'ease-in-out' });
    no.querySelector('span').textContent = '…Fine'; no.querySelector('i').textContent = '🔮';
  }
  [yes, no].forEach((b) => (b.disabled = true)); sfx.pop(); buzz(10);
}

// ── 2 · Shuffle, spread, pick three, read them ────────────────────────────────────────────────────────────────────────
/** A riffle: the deck splits in two and the halves fall back into each other. */
async function riffle(deck) {
  if (calm()) return;
  const cs = [...deck.querySelectorAll('.bk-card')];
  snd.riffle();
  await Promise.all(cs.map((c, i) => {
    const left = i % 2 === 0, k = Math.floor(i / 2), side = `translate(${left ? -62 : 62}%, ${-k * 2}%) rotate(${left ? -9 : 9}deg)`;
    return c.animate([{ transform: 'none' }, { transform: side, offset: 0.42 }, { transform: side, offset: 0.52 }, { transform: 'none' }], { duration: 1100, delay: (left ? 0 : 35) + (cs.length - i) * 16, easing: EASE.io }).finished;
  }));
}

/** Face down, the three trade places like a shell game; the backs are all alike, so they quietly go home at the end. */
async function shell(cards) {
  if (calm()) return;
  const pitch = cards[1].getBoundingClientRect().left - cards[0].getBoundingClientRect().left, at = [0, 1, 2];
  for (const [a, b] of [[0, 2], [1, 0], [2, 1], [0, 1]]) {
    const ca = cards[at.indexOf(a)], cb = cards[at.indexOf(b)], ia = at.indexOf(a), ib = at.indexOf(b);
    const go = (c, from, to, up) => c.animate([{ transform: `translateX(${(from - c.home) * pitch}px)` }, { transform: `translate(${(((from + to) / 2) - c.home) * pitch}px, ${up ? -14 : 14}%)` }, { transform: `translateX(${(to - c.home) * pitch}px)` }], { duration: 420, easing: EASE.io, fill: 'forwards' }).finished;
    sfx.whoosh();
    await Promise.all([go(ca, a, b, true), go(cb, b, a, false)]);
    at[ia] = b; at[ib] = a;
  }
  cards.forEach((c) => c.getAnimations().forEach((x) => x.cancel()));
}

async function reading(S) {
  const { ctx, stage, fx } = S;
  S.tent.dataset.at = 'cards';
  const s = stage.scene('bk-read');
  let q = words('Shuffle the deck', 'h2', 'bk-q');
  const sub = h('p.bk-sub', { text: 'Tap it, and think of someone.' }), head = h('div.bk-head', {}, q, sub);
  const deck = h('button.bk-deck', { type: 'button', 'aria-label': 'Shuffle the deck' }, ...Array.from({ length: 8 }, (_, i) => { const c = card(); c.style.setProperty('--i', i); return c; }));
  const faces = [faceOf('I', art(MEETING), 'The Meeting'), faceOf('II', art(FLUTTER), 'The Butterflies'),
    faceOf('∞', h('div.bk-art.arch', {}, h('i.bk-rays'), photo(ctx.fromPics[0], 'bk-ph', `Photo of ${ctx.from}`)), 'The Forever')];
  const READ = [['Your past', 'Two paths crossed. One of them was already looking for the other.'], ['Your present', 'Butterflies. Don’t deny it, the cards can see them.'], ['Your future', `${ctx.from}. In every future the cards can see.`]];
  const INSIST = ['Same cards. The deck has decided.', 'Again? The cards are getting annoyed 😤', `The deck refuses. It’s ${ctx.from}. 😌`];
  const slots = ['Past', 'Present', 'Future'].map((l) => h('div.bk-slot', {}, h('i.bk-dash'), h('small', { text: l })));
  const picked = faces.map((f, i) => { const c = card(f, '.pick'); c.home = i; c.style.visibility = 'hidden'; slots[i].append(c); return c; });
  const N = 11, fan = h('div.bk-fan', {}, ...Array.from({ length: N }, (_, i) => h('button.bk-fc', { type: 'button', 'aria-label': `Card ${i + 1} of ${N}`, dataset: { a: String((i - (N - 1) / 2) * 5) } }, card())));
  const rt = h('p.bk-rt'), rp = h('p.bk-rp'), read = h('div.bk-reading', { 'aria-live': 'polite' }, rt, rp);
  const accept = h('button.pl-btn.bk-accept', { type: 'button' }, h('span', { text: 'I accept my destiny' }), h('i', { text: '✨', 'aria-hidden': 'true' }));
  const again = h('button.pl-btn.ghost.bk-again', { type: 'button' }, h('span', { text: 'Reshuffle' }), h('i', { text: '🔄', 'aria-hidden': 'true' }));
  const choose = h('div.bk-choose', {}, accept, again);
  s.append(head, h('div.bk-slots', {}, ...slots), fan, deck, read, choose);
  [head, deck, choose].forEach((x) => (x.style.opacity = 0)); fan.hidden = true; slots.forEach((x) => (x.style.opacity = 0));
  await cut(stage, s, { out: [{ opacity: 1 }, { opacity: 0 }], inn: [{ opacity: 0 }, { opacity: 1 }], dur: 700 });
  head.style.opacity = ''; fit(q); rise(q, { stagger: 70 });
  deck.style.opacity = ''; await fadeIn(deck, { y: 0, scale: 0.8, dur: 700 });
  if (!calm()) deck.animate([{ transform: 'none' }, { transform: 'translateY(-4%)' }, { transform: 'none' }], { duration: 1600, iterations: 3, easing: 'ease-in-out' });
  await tap(deck); deck.disabled = true; deck.getAnimations().forEach((a) => a.cancel()); buzz(10);
  await riffle(deck);
  // the spread: the deck becomes a fan, from the middle out
  const q2 = words('Pick three cards', 'h2', 'bk-q'); q.replaceWith(q2); q = q2; fit(q); rise(q, { stagger: 70 }); sub.textContent = 'Your past, your present, your future';
  deck.remove(); fan.hidden = false; sfx.whoosh(); snd.flip();
  slots.forEach((x, i) => { x.style.opacity = ''; fadeIn(x, { y: 10, delay: i * 90 }); });
  [...fan.children].forEach((b, i) => { b.style.transform = `rotate(${b.dataset.a}deg)`; anim(b, [{ transform: 'rotate(0deg)' }, { transform: `rotate(${b.dataset.a}deg)` }], { duration: calm() ? 1 : 700, delay: Math.abs(i - (N - 1) / 2) * 35, easing: EASE.out }); });
  // three picks, each flies to its place
  for (let k = 0; k < 3; k++) {
    const fc = await oneOf([...fan.querySelectorAll('.bk-fc:not(.gone)')]);
    fc.classList.add('gone'); fc.disabled = true; sfx.pop(); snd.flip(); buzz(8);
    const a = +fc.dataset.a, f = fc.getBoundingClientRect(), t = picked[k].getBoundingClientRect(), k0 = fc.offsetWidth / picked[k].offsetWidth;
    fc.style.visibility = 'hidden'; picked[k].style.visibility = '';
    await anim(picked[k], [{ transform: `translate(${(f.left + f.width / 2 - t.left - t.width / 2).toFixed(1)}px, ${(f.top + f.height / 2 - t.top - t.height / 2).toFixed(1)}px) rotate(${a}deg) scale(${k0.toFixed(3)})` }, { transform: 'none' }], { duration: calm() ? 1 : 640, easing: EASE.out });
    slots[k].classList.add('full'); sfx.chime();
  }
  await anim(fan, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(30%)' }], { duration: calm() ? 1 : 500, easing: EASE.in }); fan.hidden = true;
  // the reading
  const q3 = words('Your reading', 'h2', 'bk-q'); q.replaceWith(q3); q = q3; fit(q); rise(q, { stagger: 70 }); sub.textContent = '';
  const say = (title, text) => { rt.textContent = title; rp.textContent = text; anim(read, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 500 }); };
  const reveal = async (k) => {
    await flip(picked[k]); picked[k].classList.add('lit'); sfx.sparkle();
    const [x, y] = centre(picked[k], stage); burst(fx, x, y, { kind: 'star', n: k === 2 ? 26 : 14, colors: GOLD, power: k === 2 ? 0.8 : 0.5 });
  };
  for (let k = 0; k < 3; k++) {
    await wait(k ? 300 : 600);
    await reveal(k); if (k === 2) { snd.mystic(); buzz([10, 30, 10]); }
    say(READ[k][0], READ[k][1]);
    await wait(calm() ? 900 : 1700 + READ[k][1].length * 28);
  }
  say('The cards have spoken', 'Do you accept your destiny?');
  choose.style.opacity = ''; fadeIn(choose, { y: 16 });
  // reshuffle as often as you like: the same three come back
  while ((await oneOf(S.reshuffles >= INSIST.length ? [accept] : [accept, again])) === again) {
    S.reshuffles++; accept.disabled = again.disabled = true; sfx.pop(); buzz(8);
    await Promise.all(picked.map((c, i) => { c.classList.remove('lit'); return flip(c, { back: true, delay: i * 90, dur: 560 }); }));
    await shell(picked);
    for (let k = 0; k < 3; k++) await reveal(k);
    snd.mystic(); say('The cards insist', INSIST[S.reshuffles - 1]);
    if (S.reshuffles >= INSIST.length) { again.disabled = true; await anim(again, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.6)' }], { duration: 300 }); again.hidden = true; }
    accept.disabled = again.disabled = false;
  }
  accept.disabled = again.disabled = true;
  ctx.send({ skeptic: S.skeptic, reshuffles: S.reshuffles, destiny: 'accepted' });
  sfx.chime(); buzz([16, 40, 16]);
  fadeOut(choose, { dur: 300 }); fadeOut(read, { dur: 300 }); fadeOut(head, { dur: 300 });
  // the three melt into one point of light
  const box = stage.el.getBoundingClientRect(), cx = box.left + box.width / 2, cy = box.top + box.height * 0.42;
  await Promise.all(picked.map((c, i) => { const r = c.getBoundingClientRect(); return anim(c, [{ transform: 'none', opacity: 1 }, { transform: `translate(${(cx - r.left - r.width / 2).toFixed(1)}px, ${(cy - r.top - r.height / 2).toFixed(1)}px) rotate(${(i - 1) * 25}deg) scale(.18)`, opacity: 0 }], { duration: calm() ? 1 : 900, delay: i * 60, easing: EASE.in }); }));
}

// ── 3 · The 22nd card ─────────────────────────────────────────────────────────────────────────────────────────────────
async function the22nd(S) {
  const { ctx, stage, fx } = S;
  const s = stage.scene('bk-xxii');
  const big = card(faceOf('XXII', h('div.bk-art.two', {}, h('i.bk-sun', { html: SUN }), photo(ctx.pics.you[0], 'bk-ph.p1', ctx.you), photo(ctx.pics.me[0], 'bk-ph.p2', ctx.me)), 'Us'), '.big');
  const q = words('The 22nd card', 'h2', 'bk-q'), sub = h('p.bk-sub', { text: 'It isn’t in any other deck. Only this one.' });
  const cap = h('div.bk-cap', {}, q, sub);
  const go = h('button.pl-btn.bk-go', { type: 'button' }, h('span', { text: ctx.reel ? 'See the visions' : 'Hear your fortune' }), h('i', { text: '🔮', 'aria-hidden': 'true' }));
  const flash = h('i.bk-flash', { 'aria-hidden': 'true' });
  s.append(big, cap, go, flash);
  [big, q, sub, go].forEach((x) => (x.style.opacity = 0));
  snd.harp([392, 493.88, 587.33, 739.99, 880, 1174.66]);
  await cut(stage, s, { inn: [{ opacity: 0 }, { opacity: 1 }], dur: 300 });
  anim(flash, [{ opacity: 1 }, { opacity: 0 }], { duration: calm() ? 1 : 1100, easing: 'ease-out' });
  const [x, y] = centre(big, stage); burst(fx, x, y, { kind: 'star', n: 30, colors: GOLD, power: 0.9 });
  big.style.opacity = '';
  await anim(big, [{ transform: 'scale(.2) rotate(-40deg)', opacity: 0 }, { transform: 'scale(1.05) rotate(4deg)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 1000, easing: EASE.out });
  await wait(calm() ? 0 : 500);
  await flip(big, { dur: 900 }); big.classList.add('lit'); snd.mystic(); sfx.sparkle(); buzz([12, 30, 12]);
  q.style.opacity = ''; fit(q); await rise(q, { stagger: 70 });
  sub.style.opacity = ''; fadeIn(sub, { y: 8 });
  await wait(900); go.style.opacity = ''; fadeIn(go, { y: 16 });
  await tap(go); sfx.pop(); buzz(10);
}

// ── 4 · Visions, then the ball's last words ───────────────────────────────────────────────────────────────────────────
async function moments(S) {
  const { ctx, stage } = S;
  if (!ctx.reel) return; // the reel is a Premium extra the creator turns on (kit.js context)
  const items = [];
  for (let i = 0; i < 3; i++) { if (ctx.pics.you[i]) items.push({ type: 'image', ...ctx.pics.you[i], alt: ctx.you }); if (ctx.videos[i]) items.push(ctx.videos[i]); if (ctx.pics.me[i]) items.push({ type: 'image', ...ctx.pics.me[i], alt: ctx.me }); }
  if (!items.length) return;
  const s = stage.scene('bk-moments'), st = stories(items, { cls: 'bk-st', label: 'Visions' });
  s.append(st, h('p.bk-mtitle', {}, h('b', { text: 'Visions' }), h('span', { text: `${ctx.you} & ${ctx.me}` })));
  // as if seen in the crystal ball: a circle of light that opens
  await cut(stage, s, { inn: [{ clipPath: 'circle(0% at 50% 45%)' }, { clipPath: 'circle(80% at 50% 45%)' }], dur: 1000 });
  await st.play(); st.stop();
}

async function theEnd(S, finale) {
  const { ctx, stage } = S;
  S.tent.dataset.at = 'end';
  const s = stage.scene('bk-end');
  const orb = h('div.bk-eball', {}, ball(ctx.fromPics[0]));
  const head = words('Your fortune', 'h2', 'bk-e1');
  const msg = ctx.text('message').split(/\n+/).filter(Boolean).map((t) => words(t, 'p', 'bk-e2'));
  const sign = h('p.bk-sign', { text: `— ${ctx.from}` });
  const box = h('div.bk-ebox', {}, head, ...msg, sign);
  s.append(orb, box);
  [orb, head, sign, ...msg].forEach((x) => (x.style.opacity = 0));
  await cut(stage, s, { inn: [{ opacity: 0, transform: 'scale(1.04)' }, { opacity: 1, transform: 'none' }], dur: 900 });
  drift(s, { kind: 'star', n: 12, colors: GOLD, speed: 0.6 });
  orb.style.opacity = ''; fadeIn(orb, { y: -16, scale: 0.9, dur: 900 }); snd.mystic();
  await wait(700); head.style.opacity = ''; fit(head); await rise(head, { stagger: 80 });
  for (const m of msg) { m.style.opacity = ''; await rise(m, { stagger: 40, dur: 650 }); }
  sign.style.opacity = ''; await fadeIn(sign, { y: 6 });
  finale(s);
  clearPanel(s, orb, box);
}
