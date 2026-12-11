// Huli Ka!: a pang-asar prank in telenovela weather. The sky darkens over the guest, rain and thunder roll in, the
// barangay group chat buzzes ("nakita ko si Bea sa mall… may kasama!"), and Exhibit A arrives: a blurry CCTV still of
// the guest with a hooded mystery someone. The guest protests, then taps ENHANCE three times, and the hood comes off:
// the mystery someone is the sender, in a fake moustache. The storm breaks into a rainbow: not guilty (only of being
// cute). The someone is always the one who sent it: there is no field for anybody else's photo.
import { h, on } from '../lib/dom.js';
import { anim, wait, words, rise, fadeIn, EASE, calm, burst, buzz, sfx, photo, stories, fit, centre } from './kit.js';

// what the guest can say to the evidence, and what the chat says back
const REPLY = {
  sino: ['Sino ’yan?! 😡', 'Ay, galit agad. Hinga muna, beh. 😬'],
  hindi: ['Hindi ako ’yan 😭', 'Uy, naiiyak na. Pero may picture, beh. 📸'],
  edited: ['Edited ’yan 🤨', 'Hala, nag-imbestiga. Sige nga, i-zoom natin. 🔍'],
};
const AFTER = ['Medyo malabo pa…', 'Ayan, lumilinaw na… 👀'];

export async function play(ctx, stage, fx, { finale, alive }) {
  const S = { ctx, stage, fx, alive, reaction: '', enhanced: 0 };
  // one sky over every scene: it stays put while the scenes change under it
  S.sky = weather();
  stage.el.prepend(S.sky.el);
  await gloom(S);
  await chismis(S);
  await evidence(S);
  ctx.send({ reaction: S.reaction, enhanced: S.enhanced, forgave: true });
  await reel(S);
  await theEnd(S, finale);
}

/** Clouds, two sheets of rain, the lightning's flash, and (later) the sun and a rainbow. */
function weather() {
  const el = h('div.hk-sky', { 'aria-hidden': 'true' },
    h('i.hk-day'), h('div.hk-sun', {}, h('i.hk-rainbow'), h('i.hk-sunball')),
    h('i.hk-cloud.c1'), h('i.hk-cloud.c2'), h('i.hk-cloud.c3'),
    h('div.hk-rainbox', {}, h('i.hk-rain.r1'), h('i.hk-rain.r2')), h('i.hk-flash'));
  return {
    el,
    rain(yes) { el.classList.toggle('raining', yes); },
    clear() { el.classList.remove('raining'); el.classList.add('clearing'); },
    async thunder(close = false) {
      sfx.thud(); buzz(close ? [30, 60, 40] : 12);
      sfx.noise(close ? 1.6 : 2.2, { type: 'lowpass', f0: close ? 180 : 120, f1: 50, q: 0.6, vol: close ? 0.5 : 0.28, attack: close ? 0.01 : 0.12 });
      if (calm()) return;
      const f = el.querySelector('.hk-flash');
      await anim(f, [{ opacity: 0 }, { opacity: close ? 0.85 : 0.45, offset: 0.08 }, { opacity: 0.1, offset: 0.2 }, { opacity: close ? 0.6 : 0.3, offset: 0.3 }, { opacity: 0 }], { duration: 900, fill: 'none' });
    },
  };
}

// ── The sky darkens ───────────────────────────────────────────────────────────────────────────────────────────
async function gloom(S) {
  const { ctx, stage, sky } = S;
  const s = stage.scene('hk-gloom');
  const pic = h('div.hk-pol', {}, photo(ctx.pics.you[0], '', ctx.you), h('p', { text: ctx.you }));
  const t1 = words('Uh-oh… may paparating na bagyo. ⛈️', 'h2', 'hk-t1');
  const t2 = h('p.hk-t2', { text: `${ctx.you}, may balita ako sa’yo.` });
  const go = h('button.pl-btn.hk-go', { type: 'button' }, h('span', { text: 'Anong balita? 😳' }));
  s.append(pic, t1, t2, go);
  [pic, t1, t2, go].forEach((x) => (x.style.opacity = 0));
  const next = new Promise((r) => on(go, 'click', r, { once: true }));
  await stage.show(s, { how: 'fade' });
  pic.style.opacity = ''; anim(pic, [{ transform: 'translateY(4cqh) rotate(-9deg)', opacity: 0 }, { transform: 'rotate(-3deg)', opacity: 1 }], { duration: calm() ? 1 : 900, easing: EASE.spring });
  await wait(500); sky.rain(true); await sky.thunder();
  t1.style.opacity = ''; fit(t1); await rise(t1, { stagger: 80 });
  await wait(300); t2.style.opacity = ''; await fadeIn(t2, { y: 8 });
  await wait(400); go.style.opacity = ''; fadeIn(go, { y: 10 });
  await next; sfx.pop();
}

// ── The group chat ───────────────────────────────────────────────────────────────────────────────────────────
async function chismis(S) {
  const { ctx, stage, sky } = S;
  const s = stage.scene('hk-gc');
  const place = ctx.text('place') || 'sa mall';
  const head = h('header.hk-gc-head', {}, h('i', { text: '🏘️', 'aria-hidden': 'true' }), h('p', {}, h('b', { text: 'Marites ng Barangay' }), h('small', { text: '24 members · 23 online' })));
  const list = h('ol.hk-gc-list', { 'aria-live': 'polite' });
  const go = h('button.pl-btn.hk-go', { type: 'button', hidden: true }, h('span', { text: 'Patingin ng ebidensya 🔍' }));
  s.append(h('div.hk-phone', {}, head, list), go);
  const next = new Promise((r) => on(go, 'click', r, { once: true }));
  await stage.show(s, { how: 'up' });
  const msgs = [
    ['Aling Marites', 'a', `Beh, nakita ko si ${ctx.you} ${place} kanina…`],
    ['Tita Baby', 'b', 'May kasama! 👀'],
    ['Kapitbahay', 'c', 'Ang sweet pa nila 😳😳'],
    ['Aling Marites', 'a', 'Picture or it didn’t happen? Meron ako. 📸'],
  ];
  for (const [who, tone, text] of msgs) {
    if (!S.alive()) return;
    const typing = h('li.hk-typing', { 'data-who': tone }, h('small', { text: who }), h('p', { 'aria-label': `${who} is typing` }, h('i'), h('i'), h('i')));
    list.append(typing); sfx.tick();
    await wait(calm() ? 350 : 950);
    const msg = h('li', { 'data-who': tone }, h('small', { text: who }), h('p', { text }));
    typing.replaceWith(msg);
    if (!calm()) anim(msg, [{ transform: 'translateY(1cqh) scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: EASE.out });
    sfx.pop(); buzz(6);
    await wait(550);
  }
  await sky.thunder();
  go.hidden = false; fadeIn(go, { y: 10 });
  await next; sfx.pop();
}

// ── Exhibit A: a defense, ENHANCE ×3, the hood comes off ─────────────────────────────────────────────────────
async function evidence(S) {
  const { ctx, stage, fx, sky } = S;
  const s = stage.scene('hk-ev');
  const mine = h('div.hk-right', {}, photo(ctx.pics.me[0], 'hk-me', ctx.me),
    h('div.hk-disguise', { 'aria-hidden': 'true' }, h('i.hat', { text: '🎩' }), h('i.stache', { text: '🥸' })),
    h('div.hk-hood', { 'aria-hidden': 'true' }, h('i.hk-hood-shape'), h('b', { text: '?' })));
  const frame = h('figure.hk-frame', {},
    h('div.hk-pair', {}, h('div.hk-left', {}, photo(ctx.pics.you[0], 'hk-you', ctx.you)), mine),
    h('i.hk-pix', { 'aria-hidden': 'true' }), h('i.hk-scanline', { 'aria-hidden': 'true' }),
    h('p.hk-cam', { 'aria-hidden': 'true' }, h('i'), h('span', { text: 'REC · CAM 02' })),
    h('figcaption', {}, h('b', { text: 'EXHIBIT A' }), h('span', { text: 'Spotted · 4:47 PM' })));
  const say = h('p.hk-say', { 'aria-live': 'polite', text: 'Ano masasabi mo?' });
  const picks = h('div.hk-picks', { role: 'group', 'aria-label': 'Your defense' }, ...Object.entries(REPLY).map(([id, [label]]) => h('button.hk-pick', { type: 'button', 'data-pick': id, text: label })));
  const enh = h('button.pl-btn.hk-enh', { type: 'button', hidden: true }, h('span', { text: 'ENHANCE 🔍' }));
  const meter = h('p.hk-meter', { hidden: true, 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
  const box = h('div.hk-evbox', {}, say, picks, enh, meter);
  s.append(frame, box);
  s.dataset.blur = '3';
  // listen before anything shows
  const picked = new Promise((r) => on(picks, 'click', '[data-pick]', (e, b) => {
    if (S.reaction) return;
    S.reaction = b.dataset.pick; sfx.pop(); buzz(8);
    picks.querySelectorAll('button').forEach((x) => { x.disabled = true; x.classList.toggle('on', x === b); });
    say.textContent = REPLY[S.reaction][1]; r();
  }));
  const enhanced = new Promise((r) => on(enh, 'click', async () => {
    if (S.enhanced >= 3 || enh.disabled) return;
    enh.disabled = true; S.enhanced++;
    sfx.beep(); buzz(10);
    meter.children[S.enhanced - 1].classList.add('on');
    if (!calm()) { const ph = frame.querySelector('.hk-pair').offsetHeight; await anim(frame.querySelector('.hk-scanline'), [{ transform: 'translateY(0)', opacity: 1 }, { transform: `translateY(${ph}px)`, opacity: 1 }], { duration: 600, easing: 'linear', fill: 'none' }); }
    s.dataset.blur = String(3 - S.enhanced);
    if (S.enhanced < 3) { say.textContent = AFTER[S.enhanced - 1]; enh.disabled = false; return; }
    r();
  }));
  await stage.show(s, { how: 'zoom' });
  await sky.thunder(true);
  await picked;
  await wait(1500);
  picks.hidden = true; enh.hidden = false; meter.hidden = false; say.textContent = 'I-zoom natin. Tatlong tap. 🔍';
  fadeIn(enh, { y: 10 });
  await enhanced;
  if (!S.alive()) return;
  // the hood comes off: it was the sender all along
  enh.hidden = true; meter.hidden = true; say.textContent = '';
  const hood = mine.querySelector('.hk-hood');
  await anim(hood, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-26%) scale(1.08)' }], { duration: calm() ? 300 : 800, easing: EASE.in });
  hood.hidden = true;
  s.classList.add('caught'); sfx.ding(); buzz([20, 40, 20]);
  if (!calm()) { const [cx, cy] = centre(mine, stage); burst(fx, cx, cy, { kind: 'confetti', n: 36, colors: ['#ffd60a', '#7ad7ff', '#ffffff', '#ff7aa8'], power: 1.1 }); }
  const reveal = words(ctx.text('line1') || 'Ako lang pala ’yon! 🥸', 'h2', 'hk-reveal');
  box.append(reveal); fit(reveal); await rise(reveal, { stagger: 70 });
  await wait(900);
  // the moustache falls off too
  const dis = mine.querySelector('.hk-disguise');
  await anim(dis, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(60%) rotate(24deg)', opacity: 0 }], { duration: calm() ? 300 : 700, easing: EASE.in });
  dis.hidden = true; sfx.whiff();
  await wait(300);
  // the storm breaks
  sky.clear(); sfx.chime();
  const line2 = words(ctx.text('line2') || 'Walang iba. Ikaw lang. 🌈', 'p', 'hk-line2');
  const stamp = h('p.hk-stamp', {}, h('b', { text: 'NOT GUILTY' }), h('small', { text: '…pero guilty sa pagiging cute 😌' }));
  const fine = h('button.pl-btn.hk-go', { type: 'button' }, h('span', { text: 'Ikaw talaga 🙄❤️' }));
  box.append(line2, stamp, fine); [line2, stamp, fine].forEach((x) => (x.style.opacity = 0));
  const done = new Promise((r) => on(fine, 'click', r, { once: true }));
  await wait(calm() ? 200 : 900);
  line2.style.opacity = ''; await rise(line2, { stagger: 60, dur: 700 });
  await wait(300); stamp.style.opacity = ''; sfx.stamp(); buzz(18);
  await anim(stamp, [{ transform: 'rotate(-14deg) scale(2.2)', opacity: 0 }, { transform: 'rotate(-6deg) scale(.95)', opacity: 1, offset: 0.7 }, { transform: 'rotate(-6deg)', opacity: 1 }], { duration: calm() ? 300 : 520, easing: EASE.in });
  await wait(500); fine.style.opacity = ''; fadeIn(fine, { y: 10 });
  await done; sfx.kiss();
}

// ── The Premium reel ─────────────────────────────────────────────────────────────────────────────────────────
async function reel(S) {
  const { ctx, stage } = S;
  if (!ctx.reel) return;
  const items = [{ type: 'title', text: 'The real evidence', sub: `${ctx.me} & ${ctx.you}` }];
  for (let i = 0; i < 3; i++) {
    if (ctx.videos[i]) items.push(ctx.videos[i]);
    if (ctx.pics.you[i]) items.push({ type: 'image', ...ctx.pics.you[i], alt: ctx.you });
    if (ctx.pics.me[i]) items.push({ type: 'image', ...ctx.pics.me[i], alt: ctx.me });
  }
  if (items.length < 3) return;
  const s = stage.scene('hk-reel'), st = stories(items, { cls: 'hk-st', label: 'The real evidence', titleMs: 2000 });
  s.append(st);
  await stage.show(s, { how: 'fade' });
  await st.play(); st.stop();
}

// ── The last word, under a clear sky ───────────────────────────────────────────────────────────────────────────
async function theEnd(S, finale) {
  const { ctx, stage } = S;
  const s = stage.scene('hk-end');
  const two = h('div.hk-two', {}, photo(ctx.pics.you[0], 'p1', ctx.you), h('i.hk-heart', { text: '♥', 'aria-hidden': 'true' }), photo(ctx.pics.me[0], 'p2', ctx.me));
  const head = words('Ikaw lang ang nahuli ko. 💘', 'h2', 'hk-e1');
  const msg = ctx.text('message').split(/\n+/).filter(Boolean).map((t) => words(t, 'p', 'hk-e2'));
  const sign = h('p.hk-sign', { text: `— ${ctx.from}` });
  const box = h('div.hk-ebox', {}, head, ...msg, sign);
  const wrap = h('div.hk-wrap', {}, two, box);
  s.append(wrap);
  [two, head, sign, ...msg].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'fade' });
  two.style.opacity = ''; anim(two, [{ transform: 'translateY(2cqh) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 900, easing: EASE.spring });
  await wait(500); head.style.opacity = ''; fit(head); await rise(head, { stagger: 80 });
  for (const m of msg) { m.style.opacity = ''; await rise(m, { stagger: 40, dur: 600 }); }
  sign.style.opacity = ''; await fadeIn(sign, { y: 6 });
  finale(s);
  // a Free guest link's end panel covers the lower part: move everything up above it, smaller if it must be
  const end = s.querySelector('.pl-end');
  if (end) {
    await wait(400);
    const r = wrap.getBoundingClientRect(), top = stage.el.getBoundingClientRect().top + 10, floor = end.getBoundingClientRect().top - 12;
    if (r.bottom > floor) {
      const k = Math.min(1, Math.max(0.5, (floor - top) / r.height));
      s.classList.add('lifted');
      anim(wrap, [{ transform: 'none' }, { transform: `translateY(${(top - r.top).toFixed(1)}px) scale(${k.toFixed(3)})` }], { duration: 600, easing: EASE.out });
    }
  }
}
