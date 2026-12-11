// Meme Tayo: a meme dump about the two of you, "posted" by the sender. Five memes made on the spot from the couple's own
// photos: an image macro, a "nobody:" post, expectation vs reality, a tier list and a partner rating. Each one has a
// twist to tap, then the guest reacts (😂 💀 😍) and the laugh meter fills. The formats are the internet's own (no one
// else's artwork or recording), the pictures are the couple's, and every sound is made in the browser.
import { h } from '../lib/dom.js';
import { anim, words, rise, fadeIn, fadeOut, wait, burst, buzz, sfx, stories, photo, EASE, calm, thin, rnd, centre, tap } from './kit.js';
import { cut, clearPanel, countTo, fling } from './moves.js';

const POP = ['#ffd400', '#ff4fa3', '#29d3ff', '#8bea4a', '#ffffff'];
const RX = [{ id: 'laughs', e: '😂', label: 'HAHA' }, { id: 'skulls', e: '💀', label: 'DEAD' }, { id: 'hearts', e: '😍', label: 'AWW' }];
const TIERS = [['S', ['Food 🍕', 'Sleep 😴']], ['A', ['Payday 💸']], ['B', ['Rainy days ☔']], ['C', ['Mondays 😩']], ['D', ['Slow wifi 🐢']]];
const VERDICT = { laughs: 'Certified funny couple 😂', skulls: 'Dead from the cringe, still in love 💀', hearts: 'Kilig overload 😍' };
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z"/></svg>';

export async function play(ctx, stage, fx, { finale, alive = () => true }) {
  const S = { ctx, stage, fx, alive, you: ctx.to, them: ctx.from, tally: { laughs: 0, skulls: 0, hearts: 0 }, stars: 0, tier: '' };
  stage.el.prepend(backdrop());
  await intro(S); if (!alive()) return;
  if (!(await feed(S)) || !alive()) return;
  await moments(S); if (!alive()) return;
  await ending(S, finale);
}
const answers = (S) => ({ ...S.tally, stars: S.stars, tier: S.tier });

// ── Sounds, made on the spot ───────────────────────────────────────────────────────────────────────────────────────
/** The deep boom that lands a punchline. */
const boom = () => { sfx.tone('sine', 96, 36, 1.1, 0.85); sfx.tone('triangle', 190, 55, 0.45, 0.22); sfx.noise(0.3, { type: 'lowpass', f0: 380, f1: 120, vol: 0.45, attack: 0.005 }); };
const scratch = () => { sfx.noise(0.22, { f0: 2600, f1: 500, q: 2.2, vol: 0.32, attack: 0.01 }); sfx.tone('sawtooth', 900, 180, 0.2, 0.05); };
const buzzer = () => { sfx.tone('square', 148, 146, 0.42, 0.1); sfx.tone('square', 157, 155, 0.42, 0.07); };
const haha = () => { for (let i = 0; i < 4; i++) sfx.tone('triangle', rnd(520, 640), rnd(380, 460), 0.09, 0.06, i * 0.12); };
const bonk = () => { sfx.tone('sine', 420, 140, 0.18, 0.3); sfx.noise(0.05, { f0: 1800, vol: 0.12 }); };

// ── Motion helpers ─────────────────────────────────────────────────────────────────────────────────────────────────
/** A short rattle (one animation, so it never fights another transform on the same element for long). */
function shake(el, px = 8, ms = 320) {
  if (calm() || !el) return;
  anim(el, [0, 1, 2, 3, 4, 5].map((k) => ({ transform: k === 5 ? 'none' : `translate(${rnd(-px, px).toFixed(1)}px, ${rnd(-px, px).toFixed(1)}px)` })), { duration: ms, easing: 'linear', fill: 'none' });
}
/** A punchline lands: it slams in, the card around it zooms a little and rattles, the room booms. */
function punch(el, card = null) {
  boom(); buzz([10, 30, 10]);
  if (calm()) return;
  if (el) anim(el, [{ transform: 'scale(2.2) rotate(-6deg)', opacity: 0 }, { transform: 'scale(.94) rotate(1deg)', opacity: 1, offset: 0.55 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: EASE.out });
  if (card) anim(card, [{ transform: 'none' }, { transform: 'scale(1.05) translate(-5px, 3px)', offset: 0.22 }, { transform: 'scale(1.04) translate(5px, -3px)', offset: 0.4 }, { transform: 'scale(1.02) translate(-3px, 2px)', offset: 0.62 }, { transform: 'none' }], { duration: 560, easing: 'ease-out', fill: 'none' });
}
/** The first tap on el (or Enter/Space while it has focus): a meme waiting for its punchline. */
function tapOn(el) {
  el.tabIndex = 0; el.setAttribute('role', 'button');
  return new Promise((res) => {
    const go = (e) => {
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      if (e.type === 'keydown') e.preventDefault();
      el.removeEventListener('click', go); el.removeEventListener('keydown', go); el.removeAttribute('role'); el.removeAttribute('tabindex'); el.classList.remove('waiting');
      res();
    };
    el.classList.add('waiting'); el.addEventListener('click', go); el.addEventListener('keydown', go);
  });
}
/** The first click on any of `els` (one listener on their parent): the index of the one tapped. */
function pickOne(parent, els) {
  return new Promise((res) => {
    const on = (e) => { const b = e.target.closest && e.target.closest('button'); const k = els.indexOf(b); if (k < 0 || b.disabled) return; parent.removeEventListener('click', on); res(k); };
    parent.addEventListener('click', on);
  });
}

// ── The paper: cream with a halftone grid, stickers slapped on the edges ───────────────────────────────────────────
function backdrop() {
  const st = [['LOL', 'lol'], ['😂', 'cry'], ['W', 'w'], ['💀', 'dead'], ['?!', 'q'], ['✨', 'sp']];
  return h('div.mm-bg', { 'aria-hidden': 'true' }, h('i.mm-dots'), ...st.map(([t, c]) => h(`b.mm-sk.${c}`, { text: t })));
}

// ── The intro: the logo lands in two hits ──────────────────────────────────────────────────────────────────────────
async function intro(S) {
  const { ctx, stage } = S;
  const s = stage.scene('mm-intro');
  const logo = h('h2.mm-logo', { 'aria-label': 'Meme Tayo' }, h('b.mm-l1', { text: 'MEME', 'aria-hidden': 'true' }), h('b.mm-l2', { text: 'TAYO', 'aria-hidden': 'true' }));
  const by = h('p.mm-by', {}, 'a meme dump by ', h('b', { text: S.them }));
  const star = h('div.mm-starring', {}, photo(ctx.toPics[0], 'mm-av', S.you), h('p', {}, h('small', { text: 'Starring' }), h('b', { text: S.you })));
  const rules = h('p.mm-rules', { text: '5 memes. React honestly. 😂 💀 😍' });
  const go = h('button.pl-btn.mm-go', { type: 'button' }, h('span', { text: 'Start scrolling' }), h('i', { text: '👇', 'aria-hidden': 'true' }));
  const started = tap(go);
  s.append(logo, by, star, rules);
  [...logo.children, by, star, rules].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'fade', dur: 400 });
  for (const [k, b] of [...logo.children].entries()) {
    b.style.opacity = '';
    const tilt = k ? 3 : -4;
    anim(b, [{ transform: `scale(2.6) rotate(${tilt * 2}deg)`, opacity: 0 }, { transform: `scale(.92) rotate(${tilt}deg)`, opacity: 1, offset: 0.55 }, { transform: `rotate(${tilt}deg)`, opacity: 1 }], { duration: calm() ? 1 : 420, easing: EASE.out });
    await wait(calm() ? 40 : 230); boom(); shake(s, 9); buzz(16);
    await wait(calm() ? 80 : 420);
  }
  by.style.opacity = ''; fadeIn(by, { y: 14 }); await wait(calm() ? 80 : 280);
  star.style.opacity = ''; anim(star, [{ transform: 'translateY(30%) scale(.7) rotate(-8deg)', opacity: 0 }, { transform: 'rotate(-2deg)', opacity: 1 }], { duration: calm() ? 1 : 560, easing: EASE.spring });
  sfx.pop(); await wait(calm() ? 80 : 460);
  rules.style.opacity = ''; fadeIn(rules, { y: 10 });
  s.append(go); await fadeIn(go, { y: 16, delay: 200 });
  await started; sfx.pop(); buzz(10);
}

// ── The feed: five memes, one at a time ────────────────────────────────────────────────────────────────────────────
async function feed(S) {
  const { ctx, stage, fx, alive } = S;
  const s = stage.scene('mm-feed');
  const head = h('header.mm-head', {}, photo(ctx.fromPics[0], 'mm-hav', S.them), h('p', {}, h('b', { text: S.them }), h('small', { text: `posted 5 memes about ${S.you}` })));
  const meter = h('div.mm-meter', { role: 'img', 'aria-label': 'Laugh meter: 0%' }, h('i.mm-me', { text: '😂', 'aria-hidden': 'true' }), h('span.mm-bar', { 'aria-hidden': 'true' }, h('i')), h('b.mm-pct', { text: '0%', 'aria-hidden': 'true' }));
  const area = h('div.mm-area');
  const btns = RX.map((r) => h(`button.mm-rx.${r.id}`, { type: 'button', disabled: true }, h('i', { text: r.e, 'aria-hidden': 'true' }), h('small', { text: r.label })));
  const bar = h('div.mm-react', { role: 'group', 'aria-label': 'Your reaction' }, ...btns);
  s.append(head, meter, area, bar);
  stage.el.classList.add('mm-feeding'); // two stickers step aside for the header and the reactions
  await cut(stage, s, { out: [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-10%)' }], inn: [{ opacity: 0, transform: 'translateY(14%)' }, { opacity: 1, transform: 'none' }], dur: 620 });
  const memes = [macro, nobody, expect, tiers, rate];
  for (const [k, make] of memes.entries()) {
    if (!alive()) return false;
    const body = h('div.mm-body');
    const card = h('article.mm-card', { 'aria-label': `Meme ${k + 1} of ${memes.length}` }, h('p.mm-tag', {}, h('b', { text: `Meme #${k + 1}` }), h('span', { text: `${k + 1}/${memes.length}` })), body);
    const twist = make(S, body, card);
    area.append(card);
    sfx.whoosh();
    await anim(card, [{ transform: 'translateY(115%) rotate(4deg)' }, { transform: 'translateY(-3%) rotate(-1deg)', offset: 0.75 }, { transform: 'none' }], { duration: calm() ? 1 : 620, easing: EASE.out });
    await twist();
    if (!alive()) return false;
    // react: any of the three, and the meme scrolls away
    await wait(calm() ? 100 : 500);
    btns.forEach((b) => (b.disabled = false)); bar.classList.add('ready');
    const r = await pickOne(bar, btns);
    btns.forEach((b) => (b.disabled = true)); bar.classList.remove('ready');
    S.tally[RX[r].id]++;
    react(S, btns[r], RX[r]);
    setMeter(meter, Math.round(((k + 1) / memes.length) * 100));
    if (k === 0) ctx.send(answers(S));
    await wait(calm() ? 120 : 520);
    sfx.whoosh();
    await anim(card, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-120%) rotate(-5deg)', opacity: 0.5 }], { duration: calm() ? 1 : 460, easing: EASE.in });
    card.remove();
  }
  // the verdict
  const most = Object.entries(S.tally).sort((a, b) => b[1] - a[1])[0][0];
  const done = h('article.mm-card.mm-done', {}, h('p.mm-tag', {}, h('b', { text: 'Meme dump complete' }), h('span', { text: '✅' })),
    h('div.mm-body', {}, h('p.mm-big', { text: 'Laugh meter: 100%' }),
      h('p.mm-counts', {}, ...RX.map((x) => h('span', {}, h('i', { text: x.e, 'aria-hidden': 'true' }), h('b', { text: `×${S.tally[x.id]}` })))),
      h('p.mm-verdict', {}, h('small', { text: 'The verdict' }), h('b', { text: VERDICT[most] }))));
  area.append(done);
  fadeOut(bar, { dur: 300, y: 20 });
  sfx.whoosh();
  await anim(done, [{ transform: 'translateY(115%) rotate(4deg)' }, { transform: 'none' }], { duration: calm() ? 1 : 560, easing: EASE.out });
  punch(done.querySelector('.mm-verdict b'), done); sfx.cheer();
  const [x, y] = centre(done, stage); burst(fx, x, y, { kind: 'confetti', n: thin() ? 24 : 56, colors: POP, power: 1.3 });
  ctx.send(answers(S));
  await wait(calm() ? 900 : 2800);
  return alive();
}

/** A reaction: the button pops, its emoji sprays out, a sound to match. */
function react(S, btn, rx) {
  if (rx.id === 'laughs') haha(); else if (rx.id === 'skulls') bonk(); else { sfx.kiss(); sfx.sparkle(); }
  buzz(12);
  if (calm()) return;
  anim(btn, [{ transform: 'scale(1)' }, { transform: 'scale(1.25) rotate(-6deg)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 420, easing: EASE.spring, fill: 'none' });
  const [x, y] = centre(btn, S.stage);
  fling(S.fx, x, y - 10, () => h('b.mm-fly', { text: rx.e }), { n: 12, power: 0.95, gravity: 0.7, spin: 160, life: [0.9, 1.4] });
}

function setMeter(meter, pct) {
  const fill = meter.querySelector('.mm-bar i'), num = meter.querySelector('.mm-pct'), was = +(meter.dataset.p || 0);
  meter.dataset.p = pct; meter.setAttribute('aria-label', `Laugh meter: ${pct}%`);
  fill.style.transform = `scaleX(${pct / 100})`;
  if (!calm()) anim(fill, [{ transform: `scaleX(${was / 100})` }, { transform: `scaleX(${pct / 100})` }], { duration: 700, easing: EASE.spring, fill: 'none' });
  countTo(num, pct, { from: was, dur: calm() ? 1 : 700, fmt: (v) => `${Math.round(v)}%` });
  if (pct >= 100) meter.classList.add('full');
}

// ── 1. The image macro: top text, then the bottom text ─────────────────────────────────────────────────────────────
function macro(S, body, card) {
  const { ctx } = S;
  body.classList.add('mm-macro');
  const top = h('p.mm-cap.mm-up', { text: `${S.them}'s gallery be like:` }); // not .top or .bottom: the site uses .top for its header bar
  const bottom = h('p.mm-cap.mm-dn', { text: `99% ${S.you}. 1% food.` });
  const hint = h('p.mm-hint', { text: 'Tap the meme 👆' });
  body.append(photo(ctx.toPics[0], 'mm-mph', S.you), top, bottom, hint);
  bottom.style.opacity = 0; hint.style.opacity = 0;
  return async () => {
    fadeIn(hint, { y: 8 });
    await tapOn(body);
    fadeOut(hint, { dur: 200 });
    bottom.style.opacity = ''; punch(bottom, card);
    await wait(calm() ? 200 : 900);
  };
}

// ── 2. Nobody: / Absolutely nobody: / the sender every 5 minutes: ──────────────────────────────────────────────────
function nobody(S, body, card) {
  const { ctx } = S;
  body.classList.add('mm-text');
  const answer = h('p.mm-punch', { text: ctx.text('line1') });
  const pic = photo(ctx.fromPics[0], 'mm-rph', S.them);
  const hint = h('p.mm-hint', { text: `Tap to see what ${S.them} says 👆` });
  body.append(h('p.mm-l', { text: 'Nobody:' }), h('p.mm-l', { text: 'Absolutely nobody:' }), h('p.mm-l', {}, h('b', { text: S.them }), ' every 5 minutes:'), answer, pic, hint);
  [answer, pic, hint].forEach((x) => (x.style.opacity = 0));
  return async () => {
    fadeIn(hint, { y: 8 });
    await tapOn(body);
    fadeOut(hint, { dur: 200 });
    scratch(); await wait(calm() ? 40 : 240);
    answer.style.opacity = ''; punch(answer, card);
    pic.style.opacity = '';
    if (!calm()) anim(pic, [{ transform: 'scale(.4) rotate(-14deg)', opacity: 0 }, { transform: 'rotate(-3deg)', opacity: 1 }], { duration: 560, delay: 140, easing: EASE.spring });
    await wait(calm() ? 200 : 1000);
  };
}

// ── 3. Expectation vs reality: the same photo, deep-fried ──────────────────────────────────────────────────────────
function expect(S, body, card) {
  const { ctx } = S;
  body.classList.add('mm-exp');
  const p = ctx.fromPics[1] || ctx.fromPics[0];
  const cover = h('button.mm-veil', { type: 'button' }, h('b', { text: 'Tap to see' }), h('small', { text: 'reality 👀' }));
  const said = h('p', { text: `Kinikilig sa chat ni ${S.you} 😳` });
  const rph = photo(p, 'mm-eph', S.them); rph.append(h('i.mm-fry', { 'aria-hidden': 'true' })); // flares and burn, over the picture only
  const real = h('figure.mm-half.reality', {}, h('figcaption', { text: 'Reality' }), rph, said, cover);
  body.append(h('figure.mm-half', {}, h('figcaption', { text: 'Expectation' }), photo(p, 'mm-eph', S.them), h('p', { text: 'Cool. Calm. Mysterious. 😎' })), real);
  said.style.opacity = 0;
  return async () => {
    await tap(cover);
    cover.disabled = true; scratch();
    fadeOut(cover, { dur: 160 }).then(() => cover.remove());
    real.classList.add('fried'); // the deep-fried look is in the stylesheet: filters on a still picture, set once
    said.style.opacity = ''; punch(said, card);
    if (!calm()) { const [x, y] = centre(real, S.stage); burst(S.fx, x, y, { kind: 'spark', n: thin() ? 8 : 18, colors: ['#ffd400', '#ff5a1f', '#ffffff'], power: 0.8 }); }
    await wait(calm() ? 200 : 1000);
  };
}

// ── 4. The tier list: wherever the guest puts them, they get a tier of their own ───────────────────────────────────
function tiers(S, body) {
  const { ctx } = S;
  body.classList.add('mm-tiers');
  const crownChips = h('span.mm-chips');
  const crown = h('div.mm-row.crown', {}, h('b.mm-tl', { text: '👑' }), crownChips);
  const rows = TIERS.map(([t, chips]) => h('button.mm-row', { type: 'button', 'data-t': t, 'aria-label': `${t} tier` }, h('b.mm-tl', { text: t }), h('span.mm-chips', {}, ...chips.map((c) => h('span.mm-chip', { text: c })))));
  const list = h('div.mm-rows', {}, crown, ...rows);
  const chip = h('span.mm-pchip', {}, photo(ctx.toPics[1] || ctx.toPics[0], 'mm-cph', S.you));
  const ask = h('p', { text: `Where does ${S.you} go? Tap a tier.` });
  body.append(h('p.mm-title', { text: 'Things I love: a tier list' }), h('div.mm-win', {}, list), h('div.mm-tray', {}, chip, ask));
  return async () => {
    const k = await pickOne(list, rows);
    const row = rows[k]; S.tier = row.dataset.t;
    rows.forEach((r) => (r.disabled = true));
    // nope
    const nope = h('b.mm-nope', { text: 'NOPE' }); row.append(nope);
    buzzer(); buzz([20, 40, 20]); shake(row, 6);
    if (!calm()) anim(nope, [{ transform: 'scale(2.4) rotate(-14deg)', opacity: 0 }, { transform: 'rotate(-8deg)', opacity: 1 }], { duration: 300, easing: EASE.out });
    await wait(calm() ? 200 : 800);
    // a new row on top pushes the list down: D tier falls off the end
    const off = rows[0].getBoundingClientRect().top - crown.getBoundingClientRect().top;
    list.classList.add('open'); sfx.whoosh();
    if (!calm()) await anim(list, [{ transform: `translateY(${-off.toFixed(1)}px)` }, { transform: 'none' }], { duration: 760, easing: EASE.spring });
    // the photo flies up into it: a stand-in flies over everything (the list clips whatever is outside it)
    const a = chip.getBoundingClientRect();
    crownChips.append(chip, h('span.mm-chip.gold', { text: `${S.you} tier` }));
    const b = chip.getBoundingClientRect(), st = S.stage.el.getBoundingClientRect();
    if (!calm() && b.width) {
      const ghost = chip.cloneNode(true); ghost.classList.add('mm-ghost');
      Object.assign(ghost.style, { left: `${(b.left - st.left).toFixed(1)}px`, top: `${(b.top - st.top).toFixed(1)}px`, width: `${b.width.toFixed(1)}px`, height: `${b.height.toFixed(1)}px` });
      S.fx.append(ghost); chip.style.opacity = 0;
      await anim(ghost, [{ transform: `translate(${(a.left - b.left).toFixed(1)}px, ${(a.top - b.top).toFixed(1)}px) scale(${(a.width / b.width).toFixed(3)})` }, { transform: 'none' }], { duration: 640, easing: EASE.spring });
      chip.style.opacity = ''; ghost.remove();
    }
    ask.textContent = `${S.you} gets a tier of their own. 👑`; ask.classList.add('done');
    sfx.ding(); sfx.sparkle(); buzz(10);
    if (!calm()) { const [x, y] = centre(crown, S.stage); burst(S.fx, x, y, { kind: 'star', n: thin() ? 8 : 16, colors: ['#ffd400', '#ffffff', '#ff4fa3'], power: 0.7 }); }
    await wait(calm() ? 200 : 900);
  };
}

// ── 5. Rate your partner: anything below five is sent back ─────────────────────────────────────────────────────────
function rate(S, body, card) {
  const { ctx } = S;
  body.classList.add('mm-rate');
  const p = ctx.fromPics[2] || ctx.fromPics[0];
  const stars = [1, 2, 3, 4, 5].map((n) => h('button.mm-star', { type: 'button', 'aria-label': `${n} star${n > 1 ? 's' : ''}`, html: STAR }));
  const group = h('div.mm-stars', { role: 'group', 'aria-label': 'Your rating' }, ...stars);
  const note = h('p.mm-note', { text: 'Tap a star. Be honest. 🙂' });
  body.append(h('p.mm-title', { text: 'Rate your partner' }), h('div.mm-prod', {}, photo(p, 'mm-pph', S.them), h('p', {}, h('b', { text: S.them }), h('small', { text: 'Partner · Verified ✅' }), h('span', { text: 'Only 1 left · no returns' }))), group, note);
  const fill = async (from, to) => {
    for (let n = from; n < to; n++) {
      stars[n].classList.add('on'); sfx.tick(); if (!calm()) anim(stars[n], [{ transform: 'scale(.4)' }, { transform: 'scale(1.3)', offset: 0.6 }, { transform: 'none' }], { duration: 320, easing: EASE.out, fill: 'none' });
      await wait(calm() ? 20 : 110);
    }
  };
  return async () => {
    const n = (await pickOne(group, stars)) + 1;
    S.stars = n; stars.forEach((b) => (b.disabled = true));
    await fill(0, n);
    if (n < 5) {
      await wait(calm() ? 100 : 350);
      buzzer(); shake(group, 8); buzz([20, 40, 20]);
      note.textContent = 'Ratings below 5 are not accepted 😤'; note.classList.add('err'); punch(note, null);
      await wait(calm() ? 300 : 1200);
      await fill(n, 5);
      note.textContent = 'Rating updated to 5 stars by management ✅'; note.classList.remove('err'); note.classList.add('ok');
      sfx.ding();
    } else {
      sfx.ding(); sfx.sparkle();
      note.textContent = 'Correct answer ✅'; note.classList.add('ok'); punch(note, card);
    }
    await wait(calm() ? 200 : 900);
  };
}

// ── The reel: Premium, turned on by the creator ───────────────────────────────────────────────────────────────────
async function moments(S) {
  const { ctx, stage } = S;
  if (!ctx.reel) return; // the reel is a Premium extra the creator turns on (kit.js context)
  const items = [{ type: 'title', text: 'Behind the memes', sub: `${ctx.from} & ${ctx.to}` }];
  for (let i = 0; i < 3; i++) { if (ctx.videos[i]) items.push(ctx.videos[i]); if (ctx.pics.you[i]) items.push({ type: 'image', ...ctx.pics.you[i], alt: ctx.you }); if (ctx.pics.me[i]) items.push({ type: 'image', ...ctx.pics.me[i], alt: ctx.me }); }
  if (items.length < 3) return;
  const s = stage.scene('mm-moments'), st = stories(items, { cls: 'mm-st', label: 'Behind the memes', titleMs: 2000 });
  s.append(st);
  await cut(stage, s, { inn: [{ opacity: 0, transform: 'scale(1.06)' }, { opacity: 1, transform: 'none' }], dur: 700 });
  await st.play(); st.stop();
}

// ── The end: the couple meme of the year ───────────────────────────────────────────────────────────────────────────
async function ending(S, finale) {
  const { ctx, stage, fx } = S;
  const s = stage.scene('mm-end');
  stage.el.classList.remove('mm-feeding');
  const eye = h('p.mm-eye', { text: 'Couple meme of the year 🏆' });
  const card = h('div.mm-ecard', {}, h('p.mm-ecap', { text: ctx.text('line2') }), h('div.mm-pair', {}, photo(ctx.fromPics[0], 'mm-pp', S.them), photo(ctx.toPics[0], 'mm-pp', S.you)), h('p.mm-names', { text: `${S.them} & ${S.you}` }));
  const msg = ctx.text('message').split(/\n+/).filter(Boolean).map((t) => words(t, 'p', 'mm-e2'));
  const sign = h('p.mm-sign', { text: `— ${S.them} 😘` });
  const box = h('div.mm-ebox', {}, ...msg, sign);
  s.append(eye, card, box);
  [eye, card, sign, ...msg].forEach((x) => (x.style.opacity = 0));
  await cut(stage, s, { out: [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.94)' }], inn: [{ opacity: 0 }, { opacity: 1 }], dur: 600 });
  eye.style.opacity = ''; fadeIn(eye, { y: -10, dur: 500 });
  await wait(calm() ? 60 : 300);
  card.style.opacity = '';
  if (!calm()) anim(card, [{ transform: 'scale(2) rotate(-8deg)', opacity: 0 }, { transform: 'scale(.95) rotate(-1deg)', opacity: 1, offset: 0.6 }, { transform: 'rotate(-1.5deg)', opacity: 1 }], { duration: 520, easing: EASE.out });
  await wait(calm() ? 40 : 260); boom(); shake(s, 8); buzz([12, 40, 12]);
  const [x, y] = centre(card, stage); burst(fx, x, y, { kind: 'confetti', n: thin() ? 24 : 54, colors: POP, power: 1.25 });
  if (!calm()) fling(fx, x, y, (i) => h('b.mm-fly', { text: RX[i % 3].e }), { n: 10, power: 0.9, gravity: 0.6, spin: 120 });
  await wait(calm() ? 100 : 700);
  for (const m of msg) { m.style.opacity = ''; await rise(m, { stagger: 40, dur: 650 }); }
  sign.style.opacity = ''; await fadeIn(sign, { y: 6 });
  finale(s);
  clearPanel(s, card, box);
}
