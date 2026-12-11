// Treat Ko!: dinner is on the one who sent it. Their photo in a chef's hat, a menu of three courses (only one is real),
// then three silver cloches that shuffle: find the shrimp. The first lid hides a frog in a bib that leaps out and
// knocks the words off the table; the second, kibble "for my favourite puppy"; the third time every plate is shrimp.
// Then the guest orders what they really want on the waiter's pad, the kitchen prints the bill (paid by the sender), a
// shy kitten goes "ayieee", their moments, and the last word. The creator hears what was ordered.
import { h } from '../lib/dom.js';
import { anim, words, rise, fadeIn, fadeOut, wait, burst, buzz, sfx, stories, photo, EASE, calm, rnd, pick, fit, tap, centre } from './kit.js';
import { cut, wipe, letters, drop, fling, hop, clearPanel, snd } from './moves.js';

const MENU = [
  { name: 'Garlic butter shrimp', note: 'swimming in butter, the way you like it', price: 'my treat' },
  { name: 'Palaka on a stick', note: 'crispy, crunchy, very adventurous', price: 'free' },
  { name: 'Chef’s kibble special', note: 'for my favourite little puppy', price: '1 kiss' },
];
const CRAVINGS = [['Samgyup', '🥓'], ['Milk tea', '🧋'], ['Ramen', '🍜'], ['Pizza', '🍕'], ['Sushi', '🍣'], ['Fried chicken', '🍗'], ['Shrimp, for real', '🍤'],
  ['Ice cream', '🍦'], ['Lechon', '🐷'], ['Siomai', '🥟'], ['Kwek-kwek', '🥚'], ['Anything, basta ikaw', '💕']];
const GOLD = ['#ffd27a', '#fff1c9', '#ff9a5a', '#ffffff'];

export async function play(ctx, stage, fx, { finale }) {
  const S = { ctx, stage, fx, found: 0, gap: 0 };
  await seat(S);
  await shells(S);
  const ord = await order(S);
  await bill(S, ord);
  await ayie(S);
  await moments(S);
  await theEnd(S, finale);
}

// ── Drawings ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const TOQUE = '<svg viewBox="0 0 120 92" aria-hidden="true"><defs><radialGradient id="trTq" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".72" stop-color="#f2eee7"/><stop offset="1" stop-color="#d3cabb"/></radialGradient></defs>'
  + '<path d="M28 60C8 58 6 30 26 26 26 8 50 0 60 14 70 0 94 8 94 26c20 4 18 32-2 34z" fill="url(#trTq)"/><path d="M46 22c4-8 12-10 14-8M70 16c8-2 14 2 16 8" fill="none" stroke="#e4ddd0" stroke-width="2" stroke-linecap="round"/>'
  + '<path d="M30 56c16 6 44 6 60 0l-2 30c-18 4-38 4-56 0z" fill="#f8f5ef"/><path d="M44 60v26M60 61v27M76 60v26" stroke="#e2dbcf" stroke-width="1.6"/><path d="M30 56c16 6 44 6 60 0" fill="none" stroke="#d6cdbe" stroke-width="2"/></svg>';

/** A curled shrimp around (0, 0): a tapering arc with its back lit, segments, a head with feelers and a tail fan. */
function shrimp(x, y, rot, s, id) {
  const c = 15, a0 = 150, a1 = -105, n = 16, pt = (u, off) => { const a = ((a0 + (a1 - a0) * u) * Math.PI) / 180, t = 13 * (1 - 0.58 * u), r = c + off * t / 2; return [r * Math.cos(a), r * Math.sin(a)]; };
  const P = (p) => p.map((v) => v.toFixed(1)).join(' ');
  const outer = Array.from({ length: n + 1 }, (_, i) => pt(i / n, 1)), inner = Array.from({ length: n + 1 }, (_, i) => pt(1 - i / n, -1));
  const body = 'M' + [...outer, ...inner].map(P).join(' L') + 'Z';
  const segs = [0.2, 0.33, 0.46, 0.58, 0.69, 0.79].map((u) => `M${P(pt(u, -0.9))} L${P(pt(u, 0.95))}`).join('');
  const back = 'M' + Array.from({ length: 12 }, (_, i) => P(pt(0.04 + i * 0.07, 0.62))).join(' L');
  const [hx, hy] = pt(0, 0), [tx, ty] = pt(1, 0), ta = ((a1 * Math.PI) / 180) - Math.PI / 2, fan = [-0.55, 0, 0.55].map((d) => { const a = ta + d, l = 9; return `M${tx.toFixed(1)} ${ty.toFixed(1)} l${(Math.cos(a - 0.22) * l).toFixed(1)} ${(Math.sin(a - 0.22) * l).toFixed(1)} l${(Math.cos(a + 0.5) * 4).toFixed(1)} ${(Math.sin(a + 0.5) * 4).toFixed(1)}z`; }).join('');
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="${fan}" fill="#e2401c" stroke="#9c2a0c" stroke-width=".7"/><path d="${body}" fill="url(#trSh${id})" stroke="#a8340f" stroke-width=".9"/><path d="${segs}" stroke="rgba(150,40,10,.32)" stroke-width="1" fill="none"/>`
    + `<path d="${back}" stroke="#ffe1cc" stroke-width="2.2" stroke-linecap="round" fill="none" opacity=".6"/><circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="7.6" fill="url(#trSh${id})"/>`
    + `<circle cx="${(hx + 3).toFixed(1)}" cy="${(hy - 2).toFixed(1)}" r="1.5" fill="#2a1208"/><path d="M${(hx - 3).toFixed(1)} ${(hy - 5).toFixed(1)} q-10 -14 -24 -12 M${(hx - 1).toFixed(1)} ${(hy - 6).toFixed(1)} q-4 -16 -16 -22" stroke="#d4552a" stroke-width=".9" fill="none"/></g>`;
}
/** Garlic butter shrimp on its plate: a pool of butter, five shrimp, garlic, spring onion and chilli. */
function shrimpDish(id) {
  const g = `<radialGradient id="trSh${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="23"><stop offset=".3" stop-color="#c23a12"/><stop offset=".52" stop-color="#ea6631"/><stop offset=".78" stop-color="#ff9b66"/><stop offset=".95" stop-color="#ffc6a4"/></radialGradient>`;
  let bits = '';
  for (let i = 0; i < 16; i++) { const x = rnd(50, 190), y = rnd(64, 98); bits += i % 3 ? `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="2.3" fill="none" stroke="#5aa83a" stroke-width="1.5"/>` : `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="3.6" height="3" rx="1" fill="#fff1cc"/>`; }
  for (let i = 0; i < 7; i++) bits += `<rect x="${rnd(56, 184).toFixed(0)}" y="${rnd(66, 96).toFixed(0)}" width="2.6" height="1.6" rx=".6" fill="#d7261e" transform="rotate(${rnd(0, 180).toFixed(0)})"/>`;
  return `<svg class="tr-food" viewBox="0 0 240 120" aria-hidden="true"><defs>${g}<radialGradient id="trBt${id}" cx=".5" cy=".42" r=".62"><stop offset="0" stop-color="#ffe3a0"/><stop offset=".6" stop-color="#f2b44c"/><stop offset="1" stop-color="#c97a22" stop-opacity=".6"/></radialGradient></defs>`
    + `<ellipse cx="120" cy="90" rx="86" ry="21" fill="url(#trBt${id})" opacity=".9"/><ellipse cx="98" cy="84" rx="30" ry="4" fill="#fff" opacity=".28"/><ellipse cx="156" cy="98" rx="16" ry="2.6" fill="#fff" opacity=".2"/>`
    + shrimp(78, 70, -24, 1.42, id) + shrimp(162, 70, 52, 1.42, id) + shrimp(120, 58, 14, 1.5, id) + shrimp(98, 90, 170, 1.3, id) + shrimp(144, 92, 200, 1.3, id) + bits + '</svg>';
}
/** A frog in a napkin bib, sitting on the plate as if it had a reservation. tail: it ate your shrimp. */
function frog(tail = false) {
  return '<svg class="tr-frog-svg" viewBox="0 0 160 150" aria-hidden="true"><defs><radialGradient id="trFg" cx=".4" cy=".28" r=".85"><stop offset="0" stop-color="#b9ee6c"/><stop offset=".5" stop-color="#5dbb4a"/><stop offset="1" stop-color="#2b7a33"/></radialGradient>'
    + '<radialGradient id="trFb" cx=".5" cy=".3" r=".75"><stop offset="0" stop-color="#fbffe6"/><stop offset="1" stop-color="#cfe8a6"/></radialGradient><radialGradient id="trFe" cx=".36" cy=".3" r=".75"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#dfe9d6"/></radialGradient>'
    + '<linearGradient id="trFl" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#52b148"/><stop offset="1" stop-color="#2d7a31"/></linearGradient></defs>'
    + '<ellipse cx="80" cy="142" rx="52" ry="6" fill="#000" opacity=".16"/><path d="M30 128c-16-2-20-22-6-30 14-8 28 4 30 16z" fill="url(#trFl)"/><path d="M130 128c16-2 20-22 6-30-14-8-28 4-30 16z" fill="url(#trFl)"/>'
    + '<path d="M14 136c6-6 16-6 22-2 4-4 12-4 16 0-12 7-28 8-38 2z" fill="#5dbb4a"/><path d="M146 136c-6-6-16-6-22-2-4-4-12-4-16 0 12 7 28 8 38 2z" fill="#5dbb4a"/>'
    + '<ellipse cx="80" cy="104" rx="46" ry="36" fill="url(#trFg)"/><ellipse cx="80" cy="114" rx="30" ry="22" fill="url(#trFb)"/>'
    + '<path d="M56 95l24 33 24-33q-24 9-48 0z" fill="#fffdf6"/><path d="M56 95q24 9 48 0" fill="none" stroke="#e6dbc6" stroke-width="2.4"/><path d="M70 104l10 14 10-14" fill="none" stroke="#f0e6d4" stroke-width="1.4"/>'
    + '<path d="M50 118c-7 8-5 17 3 19 7 2 11-4 9-10z" fill="#5dbb4a"/><path d="M110 118c7 8 5 17-3 19-7 2-11-4-9-10z" fill="#5dbb4a"/>'
    + '<ellipse cx="80" cy="72" rx="50" ry="30" fill="url(#trFg)"/><circle cx="54" cy="48" r="19" fill="url(#trFg)"/><circle cx="106" cy="48" r="19" fill="url(#trFg)"/>'
    + '<circle cx="54" cy="46" r="13.5" fill="url(#trFe)"/><circle cx="56.5" cy="47" r="7" fill="#1d1d1d"/><circle cx="59" cy="43.6" r="2.6" fill="#fff"/>'
    + '<circle cx="106" cy="46" r="13.5" fill="url(#trFe)"/><circle cx="103.5" cy="47" r="7" fill="#1d1d1d"/><circle cx="106" cy="43.6" r="2.6" fill="#fff"/>'
    + '<path class="tr-fr-lid" d="M40.5 46a13.5 13.5 0 1 0 27 0a13.5 13.5 0 1 0-27 0zM92.5 46a13.5 13.5 0 1 0 27 0a13.5 13.5 0 1 0-27 0z" fill="#58b446"/>'
    + '<path d="M56 80q24 16 48 0" fill="none" stroke="#1f5a24" stroke-width="3.2" stroke-linecap="round"/><ellipse cx="44" cy="78" rx="8" ry="4.5" fill="#ff8a80" opacity=".5"/><ellipse cx="116" cy="78" rx="8" ry="4.5" fill="#ff8a80" opacity=".5"/>'
    + '<circle cx="72" cy="64" r="1.8" fill="#1f5a24"/><circle cx="88" cy="64" r="1.8" fill="#1f5a24"/><ellipse cx="68" cy="58" rx="17" ry="6" fill="#fff" opacity=".2"/>'
    + (tail ? '<path d="M99 83l17-9-3 9 12 1-14 7z" fill="#ff7a45"/><path d="M99 83l17-9" stroke="#c23a12" stroke-width="1"/>' : '') + '</svg>';
}
/** A dog bowl of kibble with a bone biscuit and a little flag: the chef's special. tail: a shrimp tail sticks out. */
function kibble(tail = false) {
  let pile = '';
  const bits = Array.from({ length: 46 }, () => { const a = rnd(0, Math.PI * 2), r = Math.sqrt(Math.random()), x = 110 + Math.cos(a) * r * 62, y = 70 + Math.sin(a) * r * 11 - (1 - r * r) * 16; return [x, y]; }).sort((p, q) => p[1] - q[1]);
  for (const [x, y] of bits) pile += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rnd(0, 180).toFixed(0)})"><ellipse rx="${rnd(5.6, 7.4).toFixed(1)}" ry="${rnd(4, 5.2).toFixed(1)}" fill="url(#trKb)"/><ellipse cx="-1.6" cy="-1.5" rx="2.2" ry="1.2" fill="#f3c48c" opacity=".45"/></g>`;
  return '<svg class="tr-bowl-svg" viewBox="0 0 220 140" aria-hidden="true"><defs><linearGradient id="trBw" x1="0" x2="1"><stop offset="0" stop-color="#256f68"/><stop offset=".32" stop-color="#6fd0c3"/><stop offset=".58" stop-color="#45b0a3"/><stop offset="1" stop-color="#1f625c"/></linearGradient>'
    + '<radialGradient id="trBi" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#1f5d57"/><stop offset="1" stop-color="#123c37"/></radialGradient><radialGradient id="trKb" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#c98a4b"/><stop offset=".6" stop-color="#8f5626"/><stop offset="1" stop-color="#5a3313"/></radialGradient></defs>'
    + '<ellipse cx="110" cy="128" rx="86" ry="9" fill="#000" opacity=".22"/><path d="M30 74l16 46q64 14 128 0l16-46z" fill="url(#trBw)"/><path d="M40 100q70 12 140 0" stroke="#bff3ea" stroke-width="1.4" fill="none" opacity=".5"/>'
    + '<text x="110" y="113" text-anchor="middle" font-family="Google Sans Flex, system-ui, sans-serif" font-weight="800" font-size="12" letter-spacing="3" fill="#d6fbf4" opacity=".85">BABY</text>'
    + '<ellipse cx="110" cy="74" rx="80" ry="17" fill="#86e4d6"/><ellipse cx="110" cy="75" rx="68" ry="12" fill="url(#trBi)"/>' + pile
    + (tail ? '<path d="M72 54l-15-11 4 11-11 4 15 3z" fill="#ff7a45"/>' : '')
    + '<g transform="translate(92 50) rotate(-14)"><rect x="0" y="-4.5" width="34" height="9" rx="4.5" fill="#f1d5a6"/><circle cy="-4.5" r="5.5" fill="#f1d5a6"/><circle cy="4.5" r="5.5" fill="#f1d5a6"/><circle cx="34" cy="-4.5" r="5.5" fill="#f1d5a6"/><circle cx="34" cy="4.5" r="5.5" fill="#f1d5a6"/><rect x="4" y="-2" width="26" height="2" rx="1" fill="#fff" opacity=".45"/></g>'
    + '<path d="M150 72l12-56" stroke="#c9a66b" stroke-width="2.6" stroke-linecap="round"/><path d="M161 16l44 5-5 13-41-3z" fill="#fffdf6"/><text x="181" y="29" text-anchor="middle" font-family="Google Sans Flex, system-ui, sans-serif" font-weight="700" font-size="7.6" fill="#b23a1e" transform="rotate(5 181 29)">CHEF’S SPECIAL</text></svg>';
}
/** The shy kitten: big eyes looking up, blushing, both paws over its mouth. */
const KITTEN = '<svg viewBox="0 0 220 240" aria-hidden="true"><defs><radialGradient id="trKf" cx=".45" cy=".35" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".72" stop-color="#f4f2f7"/><stop offset="1" stop-color="#d8d4e0"/></radialGradient>'
  + '<radialGradient id="trKe" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffc6d2"/><stop offset="1" stop-color="#ff9db2"/></radialGradient><radialGradient id="trKbl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff8fa6" stop-opacity=".8"/><stop offset="1" stop-color="#ff8fa6" stop-opacity="0"/></radialGradient>'
  + '<radialGradient id="trKi" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#4c3f60"/><stop offset=".7" stop-color="#221b2c"/><stop offset="1" stop-color="#120e18"/></radialGradient></defs>'
  + '<ellipse cx="110" cy="216" rx="74" ry="44" fill="url(#trKf)"/>'
  + '<g class="tr-k-ear l"><path d="M42 96C32 60 34 34 46 24c14 6 38 28 50 46z" fill="url(#trKf)"/><path d="M50 84c-4-22-2-40 2-46 10 8 24 22 32 34z" fill="url(#trKe)"/></g>'
  + '<g class="tr-k-ear r"><path d="M178 96c10-36 8-62-4-72-14 6-38 28-50 46z" fill="url(#trKf)"/><path d="M170 84c4-22 2-40-2-46-10 8-24 22-32 34z" fill="url(#trKe)"/></g>'
  + '<path d="M110 52c50 0 82 30 82 70 0 18-6 28 4 38-16 0-18 8-28 14-18 12-38 16-58 16s-40-4-58-16c-10-6-12-14-28-14 10-10 4-20 4-38 0-40 32-70 82-70z" fill="url(#trKf)"/>'
  + '<path d="M98 58l7-12 4 10 7-9 2 11" fill="url(#trKf)"/>'
  + '<ellipse cx="78" cy="116" rx="17" ry="19" fill="url(#trKi)"/><ellipse cx="142" cy="116" rx="17" ry="19" fill="url(#trKi)"/><circle cx="71.5" cy="108" r="6.6" fill="#fff"/><circle cx="135.5" cy="108" r="6.6" fill="#fff"/>'
  + '<circle cx="84" cy="124" r="2.9" fill="#fff" opacity=".85"/><circle cx="148" cy="124" r="2.9" fill="#fff" opacity=".85"/><path d="M60 98q18-12 36 0M124 98q18-12 36 0" fill="none" stroke="#e5e1ea" stroke-width="2" stroke-linecap="round"/>'
  + '<g class="tr-k-lids"><ellipse cx="78" cy="116" rx="18.5" ry="20.5" fill="#f3f1f6"/><ellipse cx="142" cy="116" rx="18.5" ry="20.5" fill="#f3f1f6"/><path d="M62 124q16 8 32 0M126 124q16 8 32 0" fill="none" stroke="#3a3044" stroke-width="2.4" stroke-linecap="round"/></g>'
  + '<ellipse cx="54" cy="146" rx="21" ry="11" fill="url(#trKbl)"/><ellipse cx="166" cy="146" rx="21" ry="11" fill="url(#trKbl)"/><path d="M104 138h12l-6 6z" fill="#ff9db2"/>'
  + '<g stroke="#cfcbd8" stroke-width="1.4" stroke-linecap="round" fill="none"><path d="M44 150L6 142"/><path d="M44 157L8 162"/><path d="M176 150l38-8"/><path d="M176 157l36 5"/></g>'
  + '<ellipse cx="94" cy="166" rx="21" ry="23" fill="url(#trKf)" stroke="#e4e0ea" stroke-width="1.5"/><ellipse cx="126" cy="166" rx="21" ry="23" fill="url(#trKf)" stroke="#e4e0ea" stroke-width="1.5"/>'
  + '<path d="M86 147q2 6 0 12M94 145q2 6 0 13M102 147q2 6 0 12M118 147q2 6 0 12M126 145q2 6 0 13M134 147q2 6 0 12" stroke="#d3cfdc" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>';

/** The room every scene sits in: warm bokeh, the walnut table, a pool of candlelight and the candle itself. */
const room = (mood = '') => h(`div.tr-room${mood ? '.' + mood : ''}`, { 'aria-hidden': 'true' }, h('i.tr-bokeh'), h('i.tr-wood'), h('i.tr-pool'), h('i.tr-candle', {}, h('b')));

// ── 1 · Seated: the chef, the hello, the menu ───────────────────────────────────────────────────────────────────────
async function seat(S) {
  const { ctx, stage } = S;
  const s = stage.scene('tr-seat');
  const chef = h('figure.tr-chef', {}, h('div.tr-cam', {}, photo(ctx.fromPics[0], 'kb', `Photo of ${ctx.from}`)), h('i.tr-toque', { html: TOQUE, 'aria-hidden': 'true' }),
    h('figcaption.tr-chef-cap', {}, h('small', { text: 'Tonight’s chef' }), h('b', { text: ctx.from })));
  const l1 = words(ctx.text('line1'), 'h2', 'tr-l1'), l2 = words(ctx.text('line2'), 'p', 'tr-l2');
  const hello = h('div.tr-hello', {}, chef, h('div.tr-words', {}, l1, l2));
  const menu = h('article.tr-menu', { 'aria-label': 'Tonight’s menu' },
    h('p.tr-m-eye', { text: 'Tonight’s menu' }), h('h3.tr-m-title', {}, h('span', { text: 'Chez ' }), h('em', { text: ctx.from })),
    h('ol.tr-m-list', {}, ...MENU.map((m, i) => h('li', {}, h('i', { text: ['I', 'II', 'III'][i] }), h('p', {}, h('b', { text: m.name }), h('span.tr-m-dots'), h('small', { text: m.price })), h('em', { text: m.note })))),
    h('p.tr-m-foot', { text: 'Only one of them is real. Find it.' }));
  const go = h('button.pl-btn.tr-go', { type: 'button' }, h('span', { text: 'Let’s eat' }), h('i', { text: '🍽️', 'aria-hidden': 'true' }));
  s.append(room(), hello, menu, go);
  [chef, l1, l2, menu, go].forEach((x) => (x.style.opacity = 0));
  await wait(calm() ? 0 : 320); // the cover is still leaving
  await wipe(stage, s, h('i.tr-napkin'), { dir: 'right', dur: 1050 });
  snd.clink(); sfx.chime();
  chef.style.opacity = ''; anim(chef, [{ transform: 'translateY(30px) scale(.7) rotate(-8deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 300 : 1000, easing: EASE.spring });
  anim(chef.querySelector('.tr-toque'), [{ transform: 'translateY(-90%) rotate(-40deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 300 : 900, delay: 380, easing: EASE.spring });
  await wait(620); l1.style.opacity = ''; fit(l1); rise(l1, { stagger: 100 });
  await wait(760); l2.style.opacity = ''; fit(l2); await rise(l2, { stagger: 55 });
  await wait(1100);
  // the menu arrives: the chef steps back, the card slides across the table
  const H = stage.el.clientHeight;
  sfx.whoosh();
  anim(hello, [{ transform: 'none' }, { transform: 'scale(.74)' }], { duration: calm() ? 1 : 900, easing: EASE.io });
  menu.style.opacity = '';
  await anim(menu, [{ transform: `translateY(${(H * 0.6).toFixed(0)}px) rotate(7deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 300 : 1000, easing: EASE.out });
  snd.clink();
  go.style.opacity = ''; fadeIn(go, { y: 20 }); if (!calm()) go.prepend(h('b.halo', { 'aria-hidden': 'true' }));
  await tap(go); sfx.pop(); buzz(10);
}

// ── 2 · Three cloches: find the shrimp ─────────────────────────────────────────────────────────────────────────────
function cloche(i) {
  const dish = h('div.tr-dish'), dome = h('div.tr-dome', {}, h('i.tr-knob'), h('i.tr-shine'), h('i.tr-rim'));
  const el = h('button.tr-cl', { type: 'button', 'aria-label': ['Left cloche', 'Middle cloche', 'Right cloche'][i], disabled: true }, h('i.tr-ring'), h('i.tr-shadow'), h('i.tr-plate'), dish, dome);
  return { el, dish, dome, slot: i, steam: null };
}
const X = (S, slot) => (slot - 1) * S.gap;
function place(S, c) { c.el.getAnimations().forEach((a) => a.cancel()); c.el.style.transform = `translate(${X(S, c.slot).toFixed(1)}px, 0)`; }
function steam(c) {
  if (c.steam || calm()) return; c.steam = h('i.tr-steam', { 'aria-hidden': 'true' }, h('b'), h('b'), h('b')); c.el.append(c.steam);
}
function unsteam(c) { if (!c.steam) return; const s = c.steam; c.steam = null; anim(s, [{ opacity: 1 }, { opacity: 0 }], { duration: 500 }).then(() => s.remove()); }
const lift = (c, { far = false, tilt = -14 } = {}) => {
  snd.lift(); c.el.classList.add('open');
  return anim(c.dome, [{ transform: 'none' }, { transform: far ? `translate(${tilt * 3}%, -420%) rotate(${tilt * 4}deg)` : `translate(${(tilt * 0.9).toFixed(0)}%, -92%) rotate(${tilt}deg)`, opacity: far ? 0 : 1 }],
    { duration: far ? 1100 : 560, easing: far ? EASE.in : EASE.out });
};
const lower = async (c) => { unsteam(c); await anim(c.dome, [{ transform: c.dome.getAnimations()[0] ? getComputedStyle(c.dome).transform : 'none' }, { transform: 'none' }], { duration: 420, easing: EASE.in }); c.el.classList.remove('open'); c.dome.getAnimations().forEach((a) => a.cancel()); snd.clink(); };

async function swap(S, a, b, dur) {
  const xa = X(S, a.slot), xb = X(S, b.slot), dip = S.gap * 0.2, lean = xb > xa ? 7 : -7;
  const path = (x0, x1, dy, sc, r) => [{ transform: `translate(${x0}px, 0)` }, { transform: `translate(${((x0 + x1) / 2).toFixed(1)}px, ${dy.toFixed(1)}px) scale(${sc}) rotate(${r}deg)`, offset: 0.5 }, { transform: `translate(${x1}px, 0)` }];
  a.el.style.zIndex = 3; b.el.style.zIndex = 1;
  if (dur < 300) sfx.whiff(); else sfx.whoosh();
  await Promise.all([anim(a.el, path(xa, xb, dip, 1.07, lean), { duration: dur, easing: EASE.io }), anim(b.el, path(xb, xa, -dip, 0.92, -lean), { duration: dur, easing: EASE.io })]);
  [a.slot, b.slot] = [b.slot, a.slot]; place(S, a); place(S, b); a.el.style.zIndex = b.el.style.zIndex = '';
}
async function shuffle(S, C, n, from, to) {
  let last = '';
  for (let i = 0; i < n; i++) {
    let p; do { p = [0, 1, 2].sort(() => Math.random() - 0.5).slice(0, 2).sort().join(''); } while (p === last); last = p;
    const [sa, sb] = p.split('').map(Number), a = C.find((c) => c.slot === sa), b = C.find((c) => c.slot === sb);
    await swap(S, a, b, calm() ? 1 : Math.round(from + (to - from) * (i / Math.max(1, n - 1))));
  }
}
/** The guest taps one cloche; resolves with it. */
async function choose(C) {
  C.forEach((c) => { c.el.disabled = false; c.el.classList.add('pick'); });
  const c = await Promise.race(C.map((x) => tap(x.el).then(() => x)));
  C.forEach((x) => { x.el.disabled = true; x.el.classList.remove('pick'); }); buzz(10);
  return c;
}
function say(S, s, text) { const b = h('p.tr-bubble', { text }); s.append(b); anim(b, [{ transform: 'translateY(10px) scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: EASE.spring }); return b; }
async function heading(head, sub, a, b) {
  await Promise.all([fadeOut(head, { dur: 260 }), fadeOut(sub, { dur: 260 })]);
  head.getAnimations().forEach((x) => x.cancel()); sub.getAnimations().forEach((x) => x.cancel());
  head.replaceChildren(words(a, 'span')); sub.textContent = b; fit(head.firstChild, 0.5);
  rise(head.firstChild, { stagger: 70 }); fadeIn(sub, { delay: 250, y: 8 });
}

async function shells(S) {
  const { ctx, stage, fx } = S;
  const s = stage.scene('tr-shells');
  const head = h('h2.tr-head'), sub = h('p.tr-sub'), row = h('div.tr-row');
  const C = [0, 1, 2].map(cloche); row.append(...C.map((c) => c.el));
  s.append(room(), h('div.tr-heads', {}, head, sub), row);
  head.append(words('Find the shrimp', 'span')); sub.textContent = 'Keep your eyes on it 👀'; [head, sub].forEach((x) => (x.style.opacity = 0));
  await cut(stage, s, { out: [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-16%) scale(1.06)', opacity: 0 }], inn: [{ transform: 'translateY(6%)', opacity: 0 }, { transform: 'none', opacity: 1 }], dur: 850 });
  S.gap = row.clientWidth * 0.32;
  C.forEach((c) => place(S, c));
  head.style.opacity = ''; fit(head.firstChild, 0.5); rise(head.firstChild, { stagger: 80 }); sub.style.opacity = ''; fadeIn(sub, { delay: 300 });
  if (!calm()) for (const c of C) { anim(c.el, [{ transform: `translate(${(X(S, c.slot) + S.gap * 3).toFixed(0)}px, -30px) rotate(12deg)`, opacity: 0 }, { transform: `translate(${X(S, c.slot).toFixed(0)}px, 0)`, opacity: 1 }], { duration: 700, easing: EASE.out }).then(() => place(S, c)); await wait(180); snd.clink(); }
  await wait(800);

  // Round 1: the frog.  Round 2: the kibble.  Round 3: all of it is shrimp.
  for (const k of [1, 2]) {
    const mid = C.find((c) => c.slot === 1);
    C.forEach((c) => { c.dish.innerHTML = c === mid ? shrimpDish(`${k}${c.slot}`) : ''; });
    await lift(mid); steam(mid); sfx.sparkle();
    await wait(calm() ? 1600 : 1300); await lower(mid);
    if (k === 2) await heading(head, sub, 'Again. Faster.', 'Don’t blink 😤');
    await shuffle(S, C, k === 1 ? 6 : 9, k === 1 ? 560 : 420, k === 1 ? 330 : 210);
    await heading(head, sub, 'Which one?', 'Tap a cloche');
    const picked = await choose(C), right = picked === mid;
    if (right) S.found++;
    picked.dish.innerHTML = k === 1 ? frog(right) : kibble(right);
    await lift(picked);
    if (k === 1) await frogLeaps(S, s, picked, head, sub, right);
    else await puppy(S, s, picked, head, sub, right);
    await lower(picked);
    C.forEach((c) => { c.dish.innerHTML = ''; });
  }
  // Round 3
  await heading(head, sub, 'Last one. Promise.', 'For real this time 🤞');
  await wait(600);
  await shuffle(S, C, 12, 240, 150);
  await heading(head, sub, 'Pick any one.', 'Any. One. 😇');
  const last = await choose(C);
  C.forEach((c) => { c.dish.innerHTML = shrimpDish(`3${c.slot}`); });
  const order3 = [last, ...C.filter((c) => c !== last)];
  order3.forEach((c, i) => setTimeout(() => { lift(c, { far: true, tilt: c.slot === 0 ? -16 : c.slot === 2 ? 16 : (i % 2 ? 10 : -10) }); steam(c); }, calm() ? 0 : i * 160));
  await wait(calm() ? 300 : 700);
  const r = stage.el.getBoundingClientRect();
  C.forEach((c) => { const b = c.el.getBoundingClientRect(); burst(fx, b.left - r.left + b.width / 2, b.top - r.top + b.height * 0.5, { kind: 'spark', n: 16, colors: GOLD, power: 0.75 }); });
  burst(fx, r.width / 2, r.height * 0.5, { kind: 'heart', n: 16, colors: ['#ff5a6e', '#ffb3a7', '#ffffff'], power: 1 });
  sfx.chime(); snd.rise(); buzz([12, 40, 18]);
  await heading(head, sub, 'Joke lang! It’s all shrimp.', 'Lahat para sa’yo. Dinner is served 🍤');
  await wait(1400);
  const next = h('button.pl-btn.tr-go', { type: 'button' }, h('span', { text: 'Now order for real' }), h('i', { text: '📝', 'aria-hidden': 'true' }));
  s.append(next); fadeIn(next, { y: 20 }); await tap(next); sfx.pop();
  C.forEach(unsteam);
}

/** Round 1: a frog in a bib was under it. It blinks, croaks, leaps onto the headline (the letters fall off) and away. */
async function frogLeaps(S, s, c, head, sub, right) {
  const { stage, fx } = S;
  const svg = c.dish.querySelector('svg'), lid = svg && svg.querySelector('.tr-fr-lid');
  if (lid && !calm()) anim(lid, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)', offset: 0.5 }, { transform: 'scaleY(0)' }], { duration: 260, delay: 300, iterations: 2, easing: 'ease-in-out' });
  await wait(250); snd.croak(); buzz(14);
  const b1 = say(S, s, right ? 'Ribbit. Your shrimp was delicious 🐸' : 'Ribbit. Table’s taken 🐸');
  await wait(1500); fadeOut(b1, { dur: 300 }).then(() => b1.remove());
  if (calm()) { await heading(head, sub, 'Charot! 🐸', right ? 'You found it… the frog found it first.' : 'The frog was faster. Again!'); await wait(1500); return; }
  // the frog leaves the plate for the top layer and jumps onto the words
  const r = stage.el.getBoundingClientRect(), fb = svg.getBoundingClientRect();
  const jumper = h('div.tr-jumper', { html: svg.outerHTML, style: { left: `${fb.left - r.left}px`, top: `${fb.top - r.top}px`, width: `${fb.width}px`, height: `${fb.height}px` } });
  fx.append(jumper); svg.style.visibility = 'hidden';
  const hb = head.getBoundingClientRect(), land = [hb.left + hb.width * 0.5 - r.left - fb.width / 2, hb.top + hb.height * 0.35 - r.top - fb.height * 0.9];
  snd.boing();
  await hop(jumper, land[0] - (fb.left - r.left), land[1] - (fb.top - r.top), { top: r.height * 0.2, dur: 820 });
  snd.splat(); buzz([20, 30, 20]);
  const chars = letters(head.firstChild || head, head.textContent);
  const fallen = drop(chars, hb.left + hb.width * 0.5, { height: r.height });
  anim(sub, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 });
  await wait(420); snd.croak();
  await hop(jumper, r.width * 0.75, r.height * 0.3, { top: r.height * 0.16, dur: 760, from: [land[0] - (fb.left - r.left), land[1] - (fb.top - r.top)], spin: 25 });
  jumper.remove(); await fallen;
  await heading(head, sub, 'Charot! 🐸', right ? 'You found it… the frog found it first.' : 'The frog was faster. Again!');
  await wait(1500);
}

/** Round 2: kibble for my favourite puppy. The bowl barks, bits fly, a bubble says so. */
async function puppy(S, s, c, head, sub, right) {
  const { stage, fx } = S;
  snd.arf(); buzz([10, 20, 10]);
  if (!calm()) {
    anim(c.dish, [{ transform: 'none' }, { transform: 'rotate(-6deg) translateY(-6%)' }, { transform: 'rotate(5deg)' }, { transform: 'rotate(-3deg)' }, { transform: 'none' }], { duration: 700, easing: EASE.out });
    const [x, y] = centre(c.dish, stage);
    fling(fx, x, y - 10, () => h('i.tr-kib', { style: { '--r': `${rnd(0, 180).toFixed(0)}deg` } }), { n: 16, power: 0.7, gravity: 1.1 });
  }
  const b1 = say(S, s, right ? 'You found it! In my bowl 🐶' : 'Arf arf! Kibble for my baby 🐶');
  await heading(head, sub, 'For my favourite puppy 🐶', right ? 'Close… very close.' : 'Okay okay. One last try.');
  await wait(2000); fadeOut(b1, { dur: 300 }).then(() => b1.remove());
}

// ── 3 · The waiter's pad: what they really want ───────────────────────────────────────────────────────────────────
async function order(S) {
  const { ctx, stage } = S;
  const s = stage.scene('tr-order');
  const chosen = [];
  const chips = CRAVINGS.map(([t, e]) => h('button.tr-chip', { type: 'button', 'aria-pressed': 'false', dataset: { t } }, h('i', { text: e, 'aria-hidden': 'true' }), h('span', { text: t })));
  const note = h('input.tr-note', { type: 'text', maxlength: '60', placeholder: 'A note for the kitchen (extra rice…)', 'aria-label': 'A note for the kitchen', enterkeyhint: 'done', autocomplete: 'off' });
  const send = h('button.pl-btn.tr-send', { type: 'button', disabled: true }, h('span', { text: 'Send to the kitchen' }), h('i', { text: '🛎️', 'aria-hidden': 'true' }));
  const sheet = h('div.tr-sheet', {}, h('p.tr-pad-top', {}, h('b', { text: 'Order' }), h('span', { text: `Table 2 · ${ctx.to}` })), h('p.tr-pad-q', { text: 'Okay, seriously. What do you want to eat?' }),
    h('p.tr-pad-hint', { text: `Pick up to three. ${ctx.from} is paying.` }), h('div.tr-chips', {}, ...chips), note);
  const pad = h('div.tr-pad', {}, h('i.tr-pad-bind', { 'aria-hidden': 'true' }), h('i.tr-pad-under', { 'aria-hidden': 'true' }), sheet);
  s.append(room('dim'), pad, send);
  chips.forEach((b) => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    if (on) { chosen.push(b); if (chosen.length > 3) { const old = chosen.shift(); old.setAttribute('aria-pressed', 'false'); } sfx.pop(); if (!calm()) anim(b, [{ transform: 'scale(.9)' }, { transform: 'scale(1.06)' }, { transform: 'none' }], { duration: 360, easing: EASE.spring }); }
    else { chosen.splice(chosen.indexOf(b), 1); sfx.tick(); }
    b.setAttribute('aria-pressed', String(on)); send.disabled = !chosen.length;
  }));
  await cut(stage, s, { inn: [{ transform: 'translateY(100%)' }, { transform: 'none' }], out: [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.96)' }], dur: 820 });
  await tap(send);
  const items = chosen.map((b) => b.dataset.t), text = note.value.trim().slice(0, 60);
  ctx.send({ found: S.found, order: items.join(' · '), note: text });
  snd.rip(); buzz(12);
  fadeOut(send, { dur: 250 });
  await anim(sheet, [{ transform: 'none' }, { transform: 'translate(8%, -14%) rotate(-5deg)', offset: 0.3 }, { transform: 'translate(30%, -130%) rotate(-28deg)', opacity: 0 }], { duration: calm() ? 1 : 760, easing: EASE.in });
  return { items, note: text };
}

// ── 4 · The bill: printed by the kitchen, paid by the chef ───────────────────────────────────────────────────────────
function barcode() {
  let x = 0, stops = []; while (x < 100) { const w = rnd(0.5, 2.4), gap = rnd(0.5, 1.8); stops.push(`#1a1410 ${x.toFixed(2)}% ${(x + w).toFixed(2)}%`, `transparent ${(x + w).toFixed(2)}% ${(x + w + gap).toFixed(2)}%`); x += w + gap; }
  return h('i.tr-barcode', { style: { backgroundImage: `linear-gradient(90deg, ${stops.join(', ')})` } });
}
async function bill(S, ord) {
  const { ctx, stage } = S;
  const s = stage.scene('tr-bill');
  const row = (a, b = '', cls = '') => h(`p.tr-r${cls ? '.' + cls : ''}`, {}, h('span', { text: a }), h('b', { text: b }));
  const when = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date());
  const paper = h('div.tr-paper', {},
    h('p.tr-r-title', { text: 'Lorcove Kitchen' }), h('p.tr-r-sub', { text: `Table 2 · ${when}` }), row(`For: ${ctx.to}`, `Chef: ${ctx.from}`, 'who'), h('i.tr-r-cut'),
    row('1  Garlic butter shrimp', '0.00'), ...ord.items.map((t) => row(`1  ${t}`, '0.00')), ord.note ? row(`   “${ord.note}”`, '', 'note') : null, h('i.tr-r-cut'),
    row(S.found ? `Shrimp spotted ×${S.found}` : 'Frog encounter', '0.00'), row('Kibble (declined)', '0.00'), row('Kilig tax', '♥'), h('i.tr-r-cut'),
    row('TOTAL', '₱0.00', 'total'), h('p.tr-r-paid', { text: `Paid by ${ctx.from} · Treat ko!` }), barcode(), h('p.tr-r-bye', { text: 'Thank you, come again 💕' }));
  const printer = h('div.tr-printer', { 'aria-hidden': 'true' }, h('i.tr-slit'), h('i.tr-led'));
  const stamp = h('p.tr-paid', { text: 'Paid', 'aria-hidden': 'true' });
  const clip = h('div.tr-paper-clip', {}, paper);
  paper.append(stamp); s.append(room('dark'), clip, printer); stamp.style.opacity = 0;
  await cut(stage, s, { inn: [{ opacity: 0 }, { opacity: 1 }], dur: 500 });
  const H = paper.offsetHeight, steps = Math.max(12, Math.round(H / 14));
  snd.print(Math.round(steps * 0.9));
  await anim(paper, [{ transform: `translateY(${H + 12}px)` }, { transform: 'none' }], { duration: calm() ? 1 : Math.min(3600, steps * 80), easing: `steps(${steps}, end)` });
  await wait(300);
  stamp.style.opacity = ''; snd.stamp(); buzz([18, 30, 12]);
  await anim(stamp, [{ transform: 'scale(2.6) rotate(-24deg)', opacity: 0 }, { transform: 'scale(1) rotate(-14deg)', opacity: 0.9 }], { duration: calm() ? 1 : 380, easing: EASE.snap });
  await wait(1300);
}

// ── 5 · Ayieee ──────────────────────────────────────────────────────────────────────────────────────────────────────
async function ayie(S) {
  const { ctx, stage, fx } = S;
  const s = stage.now;
  const art = h('div.tr-kit-art', { html: KITTEN });
  const peek = h('div.tr-kit-in', {}, art, h('p.tr-ayie', {}, h('b', { text: 'Ayieee 🙈' }), h('span', { text: 'Kinikilig ka, ’no?' })));
  const kit = h('div.tr-kitten', {}, peek); // peeks out from behind the printer
  const go = h('button.pl-btn.tr-go.tr-after', { type: 'button' }, h('span', { text: ctx.reel && (ctx.videos.length || ctx.pics.you.length) ? 'Our moments' : 'Continue' }), h('i', { text: '→', 'aria-hidden': 'true' }));
  s.append(kit, go); go.style.opacity = 0;
  const clip = s.querySelector('.tr-paper-clip');
  if (clip) anim(clip, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-10%) scale(.88)', opacity: 0 }], { duration: 600, easing: EASE.io });
  await anim(peek, [{ transform: 'translateY(102%)' }, { transform: 'translateY(-5%)', offset: 0.7 }, { transform: 'none' }], { duration: calm() ? 300 : 1100, delay: calm() ? 0 : 260, easing: EASE.out });
  snd.meow(); buzz(10);
  const lids = art.querySelector('.tr-k-lids'), ears = art.querySelectorAll('.tr-k-ear');
  if (!calm()) {
    if (lids) anim(lids, [{ opacity: 0 }, { opacity: 1, offset: 0.45 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }], { duration: 360, delay: 900, iterations: 2 });
    ears.forEach((e, i) => anim(e, [{ transform: 'none' }, { transform: `rotate(${i ? 8 : -8}deg)` }, { transform: 'none' }], { duration: 300, delay: 500 + i * 80 }));
    anim(art, [{ transform: 'rotate(0)' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(0)' }], { duration: 1600, delay: 400, easing: 'ease-in-out' });
    const [x, y] = centre(art, stage);
    for (let i = 0; i < 3; i++) setTimeout(() => burst(fx, x + rnd(-40, 40), y - 30, { kind: 'heart', n: 5, colors: ['#ff8fa6', '#ff5a7a', '#ffd1dc'], power: 0.45, gravity: 0.25 }), 300 + i * 450);
  }
  await wait(1700);
  go.style.opacity = ''; fadeIn(go, { y: 16 }); await tap(go); sfx.pop();
}

// ── 6 · Their moments, then the last word ───────────────────────────────────────────────────────────────────────────
async function moments(S) {
  const { ctx, stage } = S;
  if (!ctx.reel) return; // the reel is a Premium extra the creator turns on (kit.js context)
  const items = [];
  for (let i = 0; i < 3; i++) { if (ctx.videos[i]) items.push(ctx.videos[i]); if (ctx.pics.me[i]) items.push({ type: 'image', ...ctx.pics.me[i], alt: ctx.me }); if (ctx.pics.you[i]) items.push({ type: 'image', ...ctx.pics.you[i], alt: ctx.you }); }
  if (!items.length) return;
  const s = stage.scene('tr-moments'), st = stories(items, { cls: 'tr-st', label: 'Our moments' });
  s.append(st, h('p.tr-mtitle', {}, h('b', { text: 'our moments' }), h('span', { text: `${ctx.me} & ${ctx.you}` })));
  await cut(stage, s, { inn: [{ clipPath: 'circle(0% at 50% 55%)' }, { clipPath: 'circle(100% at 50% 55%)' }], dur: 900 });
  await st.play(); st.stop();
}

async function theEnd(S, finale) {
  const { ctx, stage } = S;
  const s = stage.scene('tr-end');
  const pair = h('div.tr-pair', {}, photo(ctx.pics.you[0], 'p1', ctx.you), h('i.tr-clink', { text: '🥂', 'aria-hidden': 'true' }), photo(ctx.pics.me[0], 'p2', ctx.me));
  const head = words('See you at dinner.', 'h2', 'tr-e1');
  const msg = ctx.text('message').split(/\n+/).filter(Boolean).map((t) => words(t, 'p', 'tr-e2'));
  const sign = h('p.tr-sign', { text: `— Chef ${ctx.from}` });
  const box = h('div.tr-ebox', {}, head, ...msg, sign);
  s.append(room(), pair, box);
  [pair, head, sign, ...msg].forEach((x) => (x.style.opacity = 0));
  await cut(stage, s, { inn: [{ opacity: 0, transform: 'scale(1.04)' }, { opacity: 1, transform: 'none' }], dur: 900 });
  pair.style.opacity = ''; fadeIn(pair, { y: 24, scale: 0.9 }); snd.clink(); snd.clink(0.12);
  await wait(400); head.style.opacity = ''; fit(head); await rise(head, { stagger: 80 });
  for (const m of msg) { m.style.opacity = ''; await rise(m, { stagger: 40, dur: 600 }); }
  sign.style.opacity = ''; await fadeIn(sign, { y: 6 });
  finale(s);
  clearPanel(s, pair, box);
}
