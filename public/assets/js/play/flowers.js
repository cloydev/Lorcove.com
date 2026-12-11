// Flowers for You: their photo pops up with "Hi babe, flowers for you", a bouquet of gerberas blooms in front of it,
// and the guest chooses. Taking them is one tap; the other button runs away. Then the flowers change hands (a real
// clip), a note, their moments, and a kiss back.
import { h } from '../lib/dom.js';
import { anim, words, rise, fadeIn, fadeOut, wait, burst, drift, buzz, sfx, runaway, stories, photo, EASE, calm, rnd, fit } from './kit.js';

const PETALS = ['#e4472d', '#f26b3a', '#f7a072', '#ffc7b4', '#d7263d'];
const DODGE = ['Nope 🙈', 'Can’t catch me', 'Are you sure? 🥺', 'Think again 😤', 'Wrong button!', 'Last chance…'];
const QUIPS = ['Hey! 😤', 'Wait, what? 😳', 'Don’t you dare 😤', 'I’m not crying 🥲', 'Just take them 😩', 'Pretty please? 🌷'];

/** A hand-tied bunch of gerberas in kraft paper, drawn in SVG so every flower can open on its own. */
export function bouquet() {
  const F = [[200, 150, 64, '#e4472d'], [128, 178, 54, '#f26b3a'], [274, 176, 55, '#ff7f8e'], [166, 98, 47, '#f59e2e'], [243, 96, 48, '#d7263d'], [92, 116, 40, '#ffb04f'], [310, 118, 41, '#f45d48']];
  const flower = ([x, y, r, c], i) => {
    const outer = Array.from({ length: 22 }, (_, k) => `<ellipse cx="0" cy="${(-r * 0.56).toFixed(1)}" rx="${(r * 0.15).toFixed(1)}" ry="${(r * 0.46).toFixed(1)}" transform="rotate(${(k * 360 / 22).toFixed(1)})"/>`).join('');
    const inner = Array.from({ length: 16 }, (_, k) => `<ellipse cx="0" cy="${(-r * 0.36).toFixed(1)}" rx="${(r * 0.1).toFixed(1)}" ry="${(r * 0.26).toFixed(1)}" transform="rotate(${(k * 360 / 16 + 11).toFixed(1)})"/>`).join('');
    const dots = Array.from({ length: 14 }, (_, k) => { const a = k * Math.PI * 2 / 14; return `<circle cx="${(Math.cos(a) * r * 0.21).toFixed(1)}" cy="${(Math.sin(a) * r * 0.21).toFixed(1)}" r="${(r * 0.025).toFixed(1)}"/>`; }).join('');
    return `<g class="fl-flower" style="--i:${i}" transform="translate(${x} ${y})"><g class="fl-bloom"><g fill="${c}" class="fl-p1">${outer}</g><g fill="url(#flShade)" opacity=".55">${outer}</g><g fill="${c}" class="fl-p2" opacity=".96">${inner}</g>`
      + `<circle r="${(r * 0.26).toFixed(1)}" fill="url(#flHeart)"/><g fill="#ffe27a" opacity=".9">${dots}</g><circle r="${(r * 0.12).toFixed(1)}" fill="#3a2410"/></g></g>`;
  };
  const stems = F.map(([x, y]) => `<path d="M${x} ${y} Q ${(x + 200) / 2 + rnd(-8, 8)} ${(y + 380) / 2} 200 392"/>`).join('');
  return `<svg class="fl-svg" viewBox="0 0 400 520" aria-hidden="true"><defs>
    <radialGradient id="flHeart" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#7a4a16"/><stop offset=".55" stop-color="#4a2c0c"/><stop offset="1" stop-color="#2a1806"/></radialGradient>
    <radialGradient id="flShade" cx=".5" cy=".5" r=".55"><stop offset=".25" stop-color="#000" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity=".25"/></radialGradient>
    <linearGradient id="flKraft" x1="0" x2="1"><stop offset="0" stop-color="#c9a47b"/><stop offset=".45" stop-color="#e9cfae"/><stop offset="1" stop-color="#b98f63"/></linearGradient>
    <linearGradient id="flKraft2" x1="1" x2="0"><stop offset="0" stop-color="#d8b48a"/><stop offset=".6" stop-color="#f3e2c8"/><stop offset="1" stop-color="#c79f72"/></linearGradient>
    <linearGradient id="flRibbon" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ff6a4d"/><stop offset="1" stop-color="#c8281c"/></linearGradient></defs>
    <g class="fl-leaves" fill="#3f7d4a"><path d="M118 250 C 70 230 52 196 60 170 C 96 182 118 210 128 246Z"/><path d="M286 252 C 332 236 352 202 346 172 C 308 184 286 212 276 248Z" fill="#356c40"/><path d="M200 230 C 186 200 190 176 204 160 C 216 182 214 206 206 232Z" fill="#4b8f56"/></g>
    <g class="fl-stems" fill="none" stroke="#3d7a45" stroke-width="5" stroke-linecap="round">${stems}</g>
    <g class="fl-heads">${F.map(flower).join('')}</g>
    <g class="fl-gyp" fill="#fffaf2">${Array.from({ length: 26 }, () => `<circle cx="${rnd(70, 330).toFixed(0)}" cy="${rnd(60, 250).toFixed(0)}" r="${rnd(2.2, 4.6).toFixed(1)}"/>`).join('')}</g>
    <g class="fl-wrap"><path d="M64 236 L 200 470 L 214 238 Q 140 214 64 236Z" fill="url(#flKraft)"/><path d="M336 230 L 200 470 L 188 236 Q 262 208 336 230Z" fill="url(#flKraft2)"/>
      <path d="M64 236 Q 140 214 214 238" fill="none" stroke="#a37a4f" stroke-width="1.5" opacity=".6"/><path d="M200 470 L 190 300" stroke="#a37a4f" stroke-width="1" opacity=".35"/></g>
    <g class="fl-bow"><path d="M200 392 C 160 360 128 372 140 398 C 152 424 186 408 200 396Z" fill="url(#flRibbon)"/><path d="M200 392 C 240 360 272 372 260 398 C 248 424 214 408 200 396Z" fill="url(#flRibbon)"/>
      <path d="M196 398 C 186 430 176 452 166 468 L 180 470 C 190 452 198 430 202 402Z" fill="#d7362a"/><path d="M204 398 C 214 430 226 450 238 464 L 224 468 C 212 450 204 430 198 402Z" fill="#c8281c"/><ellipse cx="200" cy="396" rx="11" ry="9" fill="#e8452c"/></g></svg>`;
}

export async function play(ctx, stage, fx, { finale }) {
  const yesText = ctx.text('yes'), noText = ctx.text('no');
  // 1 · The surprise: their photo, and the words
  const s = stage.scene('fl-reveal');
  const card = h('figure.fl-card', {}, photo(ctx.fromPics[0], 'kb', `Photo of ${ctx.from}`), h('figcaption.fl-tag', {}, h('b', { text: ctx.from }), h('span', { text: 'sent you flowers' })));
  const bubble = h('p.fl-bubble', { 'aria-live': 'polite' });
  const l1 = words(ctx.text('line1'), 'h2', 'fl-l1'), l2 = words(ctx.text('line2'), 'p', 'fl-l2');
  const ul = h('span.fl-ul', { html: '<svg viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true"><path d="M4 16 C 60 6 120 22 180 12 S 270 8 296 14" pathLength="1"/></svg>' });
  l2.append(ul);
  const bq = h('div.fl-bouquet', { html: bouquet() });
  const q = words(ctx.text('question'), 'p', 'fl-q');
  const yes = h('button.pl-btn.fl-yes', { type: 'button' }, h('span', { text: yesText }), h('i', { text: '💐', 'aria-hidden': 'true' }));
  const no = h('button.pl-btn.ghost.fl-no', { type: 'button' }, h('span', { text: noText }));
  const choices = h('div.fl-choices', {}, yes, no);
  s.append(h('i.fl-sun', { 'aria-hidden': 'true' }), card, bubble, h('div.fl-words', {}, l1, l2), bq, h('div.fl-ask', {}, q, choices));
  [l1, l2, q, choices, bq, bubble].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'flash' });
  sfx.pop(); sfx.chime(); buzz(14);
  const stopDrift = drift(s, { kind: 'petal', n: 12, colors: PETALS });
  anim(card, [{ transform: 'translate(-50%, 18px) scale(.55) rotate(-14deg)', opacity: 0 }, { transform: 'translate(-50%, 0) scale(1) rotate(-3deg)', opacity: 1 }], { duration: calm() ? 300 : 1100, easing: EASE.spring });
  await wait(520); l1.style.opacity = 1; fit(l1); rise(l1, { stagger: 110 });
  await wait(720); l2.style.opacity = 1; fit(l2); rise(l2, { stagger: 80 }); anim(ul.querySelector('path'), [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 900, delay: 380, easing: EASE.io });
  await wait(1300);
  // 2 · The bouquet opens in front of the photo
  bq.style.opacity = 1; sfx.whoosh();
  anim(bq, [{ transform: 'translateY(40%) rotate(14deg) scale(.7)' }, { transform: 'translateY(0) rotate(4deg) scale(1)' }], { duration: calm() ? 1 : 1000, easing: EASE.out });
  bq.classList.add('open'); if (!calm()) for (let i = 0; i < 7; i++) setTimeout(() => sfx.pop(), 380 + i * 95);
  await wait(1100);
  q.style.opacity = 1; rise(q, { stagger: 60 });
  await wait(500); choices.style.opacity = 1; fadeIn(choices, { y: 24 }); if (!calm()) yes.prepend(h('b.halo', { 'aria-hidden': 'true' }));
  // 3 · The choice. "No" runs away; every try makes "yes" a little bigger.
  let tries = 0;
  const say = (t) => { bubble.textContent = t; bubble.style.opacity = 1; anim(bubble, [{ transform: 'translateY(8px) scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 360, easing: EASE.spring }); };
  const took = await new Promise((resolve) => {
    const r = runaway(no, s, { avoid: yes, lines: DODGE,
      onDodge: (n) => { tries = n; say(QUIPS[(n - 1) % QUIPS.length]); yes.style.setProperty('--grow', Math.min(1.26, 1 + n * 0.05).toFixed(2)); anim(card, [{ rotate: '0deg' }, { rotate: '-5deg' }, { rotate: '4deg' }, { rotate: '0deg' }], { duration: 420 }); },
      onTired: (n, btn) => { tries = n; btn.classList.add('tired'); btn.querySelector('span').textContent = 'Okay fine… 💐'; say('Knew it 😌'); btn.addEventListener('click', () => resolve(btn), { once: true }); } });
    yes.addEventListener('click', () => { r.stop(); resolve(yes); }, { once: true });
  });
  // 4 · Taken: petals from the button, then the flowers change hands
  const b = took.getBoundingClientRect(), a = stage.el.getBoundingClientRect(), at = [b.left - a.left + b.width / 2, b.top - a.top + b.height / 2];
  burst(fx, at[0], at[1], { kind: 'petal', n: 46, colors: PETALS, power: 1.1, gravity: 0.42 }); burst(fx, at[0], at[1], { kind: 'heart', n: 12, colors: ['#ff4d6d', '#ff8fa3'], power: 0.9 });
  sfx.chime(); sfx.sparkle(); buzz([14, 40, 20]);
  ctx.send({ took: true, dodges: tries });
  anim(bq, [{ transform: 'translateY(0) rotate(4deg) scale(1)' }, { transform: 'translateY(-6%) rotate(0deg) scale(1.9)', opacity: 0 }], { duration: 900, easing: EASE.in });
  await wait(650); stopDrift();
  const v = h('video.fl-film', { src: ctx.art('giving.mp4'), poster: ctx.art('giving--poster.webp'), playsinline: true, preload: 'auto', 'aria-label': 'Hands giving a bunch of red gerberas' }); v.muted = true;
  const got = words('Delivered.', 'h2', 'fl-got'), from = h('p.fl-from', { text: `with love, from ${ctx.from}` });
  const s2 = stage.scene('fl-given'); s2.append(v, h('i.fl-veil'), h('div.fl-got-box', {}, got, from)); got.style.opacity = 0; from.style.opacity = 0;
  const shown = stage.show(s2, { how: 'iris', at }); v.play().catch(() => {});
  await shown; got.style.opacity = 1; rise(got, { stagger: 0, dur: 1000 }); sfx.whoosh();
  await wait(700); from.style.opacity = 1; fadeIn(from);
  await Promise.race([new Promise((r) => v.addEventListener('ended', r, { once: true })), wait(6400)]);
  // 5 · The note
  const s3 = stage.scene('fl-note');
  const lines = ctx.text('message').split(/\n+/).filter(Boolean).map((t) => words(t, 'p'));
  const sign = h('p.fl-sign', { text: `— ${ctx.from}` });
  const pair = h('div.fl-pair', {}, photo(ctx.pics.you[0], 'p1', ctx.you), photo(ctx.pics.me[0], 'p2', ctx.me));
  const next = h('button.pl-btn.fl-next', { type: 'button' }, h('span', { text: ctx.reel && (ctx.videos.length || ctx.pics.you.length) ? 'Our moments' : 'Continue' }), h('i', { text: '→', 'aria-hidden': 'true' }));
  const paper = h('article.fl-paper', {}, h('p.fl-dear', { text: `Dear ${ctx.to},` }), ...lines, sign);
  s3.append(pair, paper, next); [sign, next, pair].forEach((x) => (x.style.opacity = 0)); lines.forEach((x) => (x.style.opacity = 0));
  await stage.show(s3, { how: 'up' });
  fadeIn(pair, { y: 30, scale: 0.9 });
  for (const ln of lines) { ln.style.opacity = 1; await rise(ln, { stagger: 55, dur: 700 }); }
  sign.style.opacity = 1; await fadeIn(sign, { y: 6 }); next.style.opacity = 1; fadeIn(next);
  await new Promise((r) => next.addEventListener('click', r, { once: true }));
  // 6 · Their moments, then a kiss back
  const items = [];
  for (let i = 0; i < 3; i++) { if (ctx.videos[i]) items.push(ctx.videos[i]); if (ctx.pics.me[i]) items.push({ type: 'image', ...ctx.pics.me[i], alt: ctx.me }); if (ctx.pics.you[i]) items.push({ type: 'image', ...ctx.pics.you[i], alt: ctx.you }); }
  if (ctx.reel && items.length) { const s4 = stage.scene('fl-moments'), st = stories(items, { cls: 'fl-st', label: 'Our moments' }); s4.append(st, h('p.fl-mtitle', {}, h('b', { text: 'our moments' }), h('span', { text: `${ctx.me} & ${ctx.you}` }))); await stage.show(s4, { how: 'zoom' }); await st.play(); st.stop(); }
  const s5 = stage.scene('fl-kiss');
  const kissBtn = h('button.fl-kissbtn', { type: 'button', 'aria-label': `Send ${ctx.from} a kiss back` }, h('i', { 'aria-hidden': 'true' }));
  const ask = words(`Send ${ctx.from} a kiss back?`, 'h2', 'fl-kq');
  s5.append(photo(ctx.fromPics[1] || ctx.fromPics[0], 'fl-kissph', ctx.from), ask, kissBtn, h('p.fl-khint', { text: 'Tap the lips' }));
  ask.style.opacity = 0;
  await stage.show(s5, { how: 'fade' }); ask.style.opacity = 1; rise(ask, { stagger: 60 }); fadeIn(kissBtn, { delay: 400, scale: 0.6 });
  kissBtn.addEventListener('click', () => {
    const kb = kissBtn.getBoundingClientRect(), r = stage.el.getBoundingClientRect(), mark = h('i.fl-mark', { 'aria-hidden': 'true' }); s5.append(mark);
    anim(mark, [{ transform: 'translate(-50%, -50%) scale(2.6) rotate(-30deg)', opacity: 0 }, { transform: 'translate(-50%, -50%) scale(1) rotate(-14deg)', opacity: 0.92 }], { duration: 380, easing: EASE.snap });
    sfx.kiss(); buzz([10, 30, 10]); burst(fx, kb.left - r.left + kb.width / 2, kb.top - r.top + kb.height / 2, { kind: 'heart', n: 26, colors: ['#ff2e63', '#ff8fa3', '#ffffff'], power: 1.1 });
    ctx.send({ took: true, dodges: tries, kiss: true });
    s5.querySelector('.fl-khint').textContent = `Kiss sent to ${ctx.from} 😘`; kissBtn.disabled = true;
  }, { once: true });
  await wait(900);
  finale(s5);
}
