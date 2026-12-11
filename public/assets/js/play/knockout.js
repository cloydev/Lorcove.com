// Kilig Knockout: her corner against his. Whoever opened the link fights whoever sent it, best of three rounds of
// thirty seconds: tap to punch, tap DODGE when a move is coming (the pinch, the tickle, the puppy eyes, the bear hug),
// dodge and counter, fill the kilig meter for a kiss attack. The loser pays up (the creator's words), then the
// highlights, a rematch if they want one, and the last word.
import { h } from '../lib/dom.js';
import { anim, words, rise, fadeIn, wait, burst, buzz, sfx, stories, photo, EASE, calm, rnd, pick, clamp, tap, centre } from './kit.js';

const TINT = { you: ['#ff3d6e', '#ff8fae', 'rgba(255, 61, 110, .55)'], me: ['#2f7bff', '#8fb8ff', 'rgba(47, 123, 255, .55)'] }; // the corners: "you" opened it, "me" sent it
const CORNER = { you: 'Red corner', me: 'Blue corner' };
const MOVES = [
  { name: 'Pinch', icon: '🤏', dmg: [9, 13], hit: 'Ouch! Pinched.' },
  { name: 'Tickle attack', icon: '🪶', dmg: [8, 12], hit: 'Hahaha—stop!' },
  { name: 'Puppy eyes', icon: '🥺', dmg: [5, 7], stun: 1700, hit: 'Too cute to punch 🥺' },
  { name: 'Bear hug', icon: '🫂', dmg: [10, 14], hit: 'Squeezed!' },
];
const POW = ['POW!', 'BAM!', 'WHAM!', 'BOOP!', 'SMACK!'];
const ROUND_MS = 30000;
const STAR = 'polygon(' + Array.from({ length: 24 }, (_, k) => { const a = (k / 24) * Math.PI * 2, r = k % 2 ? 34 : 50; return `${(50 + r * Math.cos(a)).toFixed(1)}% ${(50 + r * Math.sin(a)).toFixed(1)}%`; }).join(',') + ')';
const tint = (side) => ({ '--tint': TINT[side][0], '--tint2': TINT[side][1], '--glow': TINT[side][2] });
const paint = (el, side) => Object.entries(tint(side)).forEach(([k, v]) => el.style.setProperty(k, v));

/** A boxing glove seen from behind, right hand (the thumb on the inside); the left one is mirrored in CSS. */
const gloveSvg = (id) => {
  const fist = 'M36 100C22 78 18 36 46 17 70 1 104 10 111 42c4 22-3 44-13 58l-3 6H40z';
  const thumb = 'M41 106c-17 0-26-16-23-33 2-12 13-17 20-10 9 9 12 30 3 43z';
  const cuff = 'M39 104h56l-2 46c-17 5-35 5-52 0z';
  return `<svg viewBox="0 0 120 160" aria-hidden="true"><defs><radialGradient id="kg${id}" cx=".36" cy=".2" r=".72"><stop offset="0" stop-color="#fff" stop-opacity=".58"/><stop offset=".46" stop-color="#fff" stop-opacity="0"/></radialGradient>`
    + `<linearGradient id="ks${id}" x1="0" x2="0" y1="0" y2="1"><stop offset=".42" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></linearGradient>`
    + `<linearGradient id="kc${id}" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".3"/><stop offset=".5" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></linearGradient></defs>`
    + `<path class="kg-body" d="${cuff}"/><path d="${cuff}" fill="url(#kc${id})"/>`
    + `<path class="kg-body" d="${fist}"/><path d="${fist}" fill="url(#ks${id})"/><path d="${fist}" fill="url(#kg${id})"/>`
    + `<path class="kg-body" d="${thumb}"/><path d="${thumb}" fill="url(#ks${id})"/>`
    + '<path d="M38 64c9 9 12 30 3 42" fill="none" stroke="rgba(0,0,0,.3)" stroke-width="2"/><path d="M47 24c18-13 47-9 58 18" fill="none" stroke="rgba(255,255,255,.42)" stroke-width="1.6" stroke-dasharray="3 3"/>'
    + '<path d="M45 72c20-7 42-7 61 0" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="2.4" stroke-linecap="round"/><path d="M56 22c9-6 22-7 32-3" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="4" stroke-linecap="round"/>'
    + '<rect class="kg-strap" x="36" y="116" width="62" height="20" rx="5"/><path class="kg-body" d="M67 121.6c-2-2.6-6.4-1.5-6.4 1.7 0 2.7 3.6 4.8 6.4 6.9 2.8-2.1 6.4-4.2 6.4-6.9 0-3.2-4.4-4.3-6.4-1.7z"/>'
    + '<path d="M41 150c17 5 35 5 52 0" fill="none" stroke="#f6f1e7" stroke-width="3" stroke-linecap="round"/></svg>';
};
export async function play(ctx, stage, fx, { finale }) {
  const me = 'you', foe = 'me'; // sides: the one who opened it fights in the red corner, the sender in the blue
  const S = { ctx, stage, fx, me, foe, name: { [me]: ctx.to, [foe]: ctx.from }, pic: { you: ctx.pics.you[0], me: ctx.pics.me[0] }, prize: ctx.text('prize') };
  await walkout(S);
  let res;
  for (;;) {
    res = await fight(S);
    ctx.send({ winner: res.winner, score: res.score, hits: res.hits, specials: res.specials, dodges: res.dodges, rounds: res.rounds });
    if (!(await result(S, res))) break; // false: go on; true: rematch
  }
  await highlights(S, res);
  await theEnd(S, finale);
}

// ── The walk-out: both corners, VS, what is at stake ────────────────────────────────────────────────────────────────
async function walkout(S) {
  const { ctx, stage, me } = S;
  const s = stage.scene('ko-intro');
  const fighter = (side) => h(`div.ko-fc.${side}`, { style: tint(side) }, photo(S.pic[side], '', ctx[side]), h('p', {}, h('small', { text: CORNER[side] }), h('b', { text: ctx[side] })));
  const red = fighter('you'), blue = fighter('me');
  const vs = h('p.ko-vs', { 'aria-hidden': 'true', text: 'VS' });
  const stakes = h('p.ko-stakes', {}, h('small', { text: 'The loser has to' }), h('b', { text: S.prize }));
  const rules = h('ul.ko-rules', {}, ...[['👊', 'Tap anywhere to punch'], ['⚠️', 'Tap DODGE when a move is coming'], ['💋', 'Fill the kilig meter for a kiss attack']].map(([i, t]) => h('li', {}, h('i', { text: i, 'aria-hidden': 'true' }), h('span', { text: t }))));
  const go = h('button.pl-btn.ko-go', { type: 'button' }, h('span', { text: `Fight as ${S.name[me]}` }), h('i', { text: '🥊', 'aria-hidden': 'true' }));
  const next = tap(go);
  const eye = h('p.ko-eyebrow', { text: 'Tonight’s main event' });
  s.append(h('img.ko-bg', { src: ctx.art('ring--portrait--720.webp'), alt: '', decoding: 'async' }), h('i.ko-lights'), eye, h('div.ko-duo', {}, red, blue, vs), stakes, rules, go);
  [eye, red, blue, vs, stakes, rules, go].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'flash' });
  sfx.loop('crowd', { f0: 650, q: 0.5, vol: 0.05, trem: 0.7 });
  eye.style.opacity = ''; fadeIn(eye, { y: -10 });
  for (const [el, dir] of [[red, -1], [blue, 1]]) {
    el.style.opacity = ''; sfx.whoosh();
    await anim(el, [{ transform: `translateX(${dir * 120}%) rotate(${dir * 14}deg)`, opacity: 0 }, { transform: `rotate(${dir * 3}deg)`, opacity: 1 }], { duration: calm() ? 300 : 700, easing: EASE.out });
    sfx.thud(); buzz(10);
  }
  vs.style.opacity = '';
  await anim(vs, [{ transform: 'scale(3.2) rotate(-12deg)', opacity: 0 }, { transform: 'scale(1) rotate(-6deg)', opacity: 1 }], { duration: 320, easing: EASE.snap });
  sfx.punch(true); sfx.bell(1); buzz([20, 30, 20]);
  const c = centre(vs, stage); burst(S.fx, c[0], c[1], { kind: 'spark', n: 22, colors: ['#ffd166', '#ffffff', '#ff3d6e', '#2f7bff'], power: 1.1, up: 0 });
  if (!calm()) anim(s, [{ transform: 'translate(0, 0)' }, { transform: 'translate(-1.5%, 1%)' }, { transform: 'translate(1.2%, -1%)' }, { transform: 'translate(0, 0)' }], { duration: 260, fill: 'none' });
  await wait(400); stakes.style.opacity = ''; fadeIn(stakes, { y: 14 });
  await wait(300); rules.style.opacity = ''; fadeIn(rules, { y: 14 });
  await wait(300); go.style.opacity = ''; fadeIn(go, { y: 16 });
  await next;
  sfx.bell(1);
}

// ── The fight ───────────────────────────────────────────────────────────────────────────────────────────────────────
function fight(S) {
  const { ctx, stage, fx, me, foe } = S;
  const G = { hp: { [me]: 100, [foe]: 100 }, wins: { [me]: 0, [foe]: 0 }, round: 0, hits: 0, specials: 0, dodges: 0, combo: 0, lastHit: 0, lastPunch: 0, left: true,
    meter: 0, recent: [], tired: false, locked: true, live: false, guard: false, attack: null, windup: null, counterUntil: 0, stunUntil: 0, timers: new Set(), endAt: 0, clock: 0, done: null };
  const later = (fn, ms) => { const t = setTimeout(() => { G.timers.delete(t); fn(); }, ms); G.timers.add(t); return t; };
  const stopAll = () => { G.timers.forEach(clearTimeout); G.timers.clear(); clearInterval(G.clock); };

  const s = stage.scene('ko-fight');
  // the scoreboard
  const side = (who, cls) => {
    const fill = h('i.fill'), el = h(`div.ko-side.${cls}`, { style: tint(who) },
      photo(S.pic[who], 'ko-av', ''), h('p.ko-id', {}, h('b', { text: S.name[who] }), who === me ? h('em', { text: 'you' }) : null, h('span.ko-pips', { 'aria-hidden': 'true' }, h('i'), h('i'))),
      h('div.ko-hp', { role: 'meter', 'aria-label': `${S.name[who]}’s health`, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '100' }, h('i.trail'), fill));
    return el;
  };
  const sides = { [me]: side(me, 'me'), [foe]: side(foe, 'foe') };
  const clock = h('div.ko-clock', {}, h('small', { text: 'Round 1' }), h('b', { text: '0:30' }));
  const hud = h('header.ko-hud', {}, sides[me], clock, sides[foe]);
  // the opponent
  const lips = h('i.ko-lips'), flash = h('i.ko-flash'), blush = h('i.ko-blush'), out = h('i.ko-out'), dizzy = h('i.ko-dizzy', { hidden: true }, h('b', { text: '✦' }), h('b', { text: '✦' }), h('b', { text: '✦' }));
  const card = h('div.ko-card', { style: tint(foe) }, photo(S.pic[foe], 'ko-face', S.name[foe]), flash, blush, lips, h('i.ko-guardup', { html: gloveSvg('ga') + gloveSvg('gb') }), out, dizzy,
    h('p.ko-tag', {}, h('small', { text: CORNER[foe] }), h('b', { text: S.name[foe] })));
  const warn = h('p.ko-warn', { 'aria-live': 'assertive' });
  const combo = h('p.ko-combo', { 'aria-hidden': 'true' });
  const foeEl = h('div.ko-foe', {}, h('div.ko-bob', {}, card), warn, combo);
  // my gloves and buttons
  const gloves = [h('i.ko-glove.l', { html: gloveSvg('l'), style: { '--glove': TINT[me][0] } }), h('i.ko-glove.r', { html: gloveSvg('r'), style: { '--glove': TINT[me][0] } })];
  const meterFill = h('i'), meter = h('div.ko-meter', { role: 'meter', 'aria-label': 'Kilig meter', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' }, h('span', { text: '♥ Kilig meter' }), h('b', {}, meterFill));
  const kiss = h('button.pl-btn.ko-kiss', { type: 'button', hidden: true }, h('span', { text: 'Kiss attack' }), h('i', { text: '💋', 'aria-hidden': 'true' }));
  const ring = h('i.ko-ring', { html: '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" pathLength="1"/></svg>' });
  const dodge = h('button.ko-dodge', { type: 'button', 'aria-label': 'Dodge' }, ring, h('span', { text: 'Dodge' }));
  const say = h('p.ko-say', { 'aria-live': 'polite' });
  const call = h('p.ko-call', { 'aria-live': 'assertive' });
  const hurt = h('i.ko-hurt');
  s.append(h('img.ko-bg', { src: ctx.art('ring--portrait--720.webp'), alt: '', decoding: 'async' }), h('i.ko-lights'), foeEl, ...gloves, hud, meter, kiss, dodge, say, hurt, call);

  // ── what happens on screen
  const setHp = (who) => {
    const v = clamp(G.hp[who] / 100), el = sides[who], hp = el.querySelector('.ko-hp');
    el.querySelector('.fill').style.transform = `scaleX(${v})`; el.querySelector('.trail').style.transform = `scaleX(${v})`;
    hp.setAttribute('aria-valuenow', String(Math.round(G.hp[who]))); hp.classList.toggle('low', v > 0 && v < 0.25);
  };
  const setPips = () => [me, foe].forEach((who) => sides[who].querySelectorAll('.ko-pips i').forEach((p, i) => p.classList.toggle('won', i < G.wins[who])));
  const setMeter = () => {
    meterFill.style.transform = `scaleX(${G.meter / 100})`; meter.setAttribute('aria-valuenow', String(Math.round(G.meter)));
    const full = G.meter >= 100;
    if (full && kiss.hidden) { kiss.hidden = false; meter.hidden = true; anim(kiss, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: EASE.spring }); sfx.sparkle(); buzz([10, 20, 10]); }
    if (!full && !kiss.hidden) { kiss.hidden = true; meter.hidden = false; }
  };
  const addMeter = (n) => { G.meter = Math.min(100, G.meter + n); setMeter(); };
  const shout = (text, cls = '', ms = 900) => {
    call.className = 'ko-call' + (cls ? ' ' + cls : ''); call.textContent = text;
    return anim(call, [{ transform: 'scale(2.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.22 }, { transform: 'scale(1.04)', opacity: 1, offset: 0.78 }, { transform: 'scale(.9)', opacity: 0 }], { duration: ms, easing: 'ease-out' });
  };
  let sayT = 0;
  const tell = (text) => { say.textContent = text; clearTimeout(sayT); anim(say, [{ transform: 'translateY(8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260 }); sayT = setTimeout(() => anim(say, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }), 1400); };
  const floatText = (x, y, text, cls = '') => {
    const el = h(`b.ko-dmg${cls ? '.' + cls : ''}`, { text }); el.style.left = x + 'px'; el.style.top = y + 'px'; fx.append(el);
    anim(el, [{ transform: 'translate(-50%, -50%) scale(.5)', opacity: 0 }, { transform: 'translate(-50%, -110%) scale(1.15)', opacity: 1, offset: 0.25 }, { transform: 'translate(-50%, -260%) scale(1)', opacity: 0 }], { duration: 900, easing: 'ease-out' }).then(() => el.remove());
  };
  const pow = (x, y, word) => {
    const el = h('b.ko-pow', {}, h('i', { style: { clipPath: STAR } }), h('span', { text: word })); el.style.left = x + 'px'; el.style.top = y + 'px'; fx.append(el);
    anim(el, [{ transform: `translate(-50%, -50%) scale(.3) rotate(${rnd(-20, 20)}deg)`, opacity: 0 }, { transform: `translate(-50%, -50%) scale(1.1) rotate(${rnd(-12, 12)}deg)`, opacity: 1, offset: 0.3 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%, -50%) scale(.9)', opacity: 0 }], { duration: 650, easing: 'ease-out' }).then(() => el.remove());
  };
  const shake = (k = 1) => { if (!calm()) anim(s, [{ transform: 'translate(0, 0)' }, { transform: `translate(${-1.4 * k}%, ${0.8 * k}%)` }, { transform: `translate(${1.2 * k}%, ${-0.9 * k}%)` }, { transform: `translate(${-0.6 * k}%, ${0.4 * k}%)` }, { transform: 'translate(0, 0)' }], { duration: 300, fill: 'none' }); };
  const hitCard = (big) => {
    if (!calm()) anim(card, [{ transform: 'none' }, { transform: `translateX(${rnd(-5, 5)}%) rotate(${rnd(-6, 6)}deg) scale(${big ? 0.9 : 0.95})` }, { transform: 'translateX(2%) rotate(1deg)' }, { transform: 'none' }], { duration: big ? 380 : 240, easing: 'ease-out', fill: 'none' });
    anim(flash, [{ opacity: big ? 0.75 : 0.45 }, { opacity: 0 }], { duration: big ? 320 : 180, fill: 'none' });
  };

  // ── me: punches, dodges, the kiss attack
  const punch = (px, py) => {
    if (G.locked || !G.live) return;
    const now = performance.now(); if (now - G.lastPunch < 120) return; G.lastPunch = now;
    const r = s.getBoundingClientRect(), cr = card.getBoundingClientRect();
    const left = px == null ? (G.left = !G.left) : px - r.left < r.width / 2;
    const x = clamp(px ?? cr.left + cr.width / 2, cr.left + cr.width * 0.22, cr.right - cr.width * 0.22) - r.left, y = clamp(py ?? cr.top + cr.height * 0.45, cr.top + cr.height * 0.18, cr.bottom - cr.height * 0.3) - r.top;
    const g = gloves[left ? 0 : 1].firstElementChild, gr = g.getBoundingClientRect(), dx = x + r.left - (gr.left + gr.width / 2), dy = y + r.top - (gr.top + gr.height * 0.3);
    const base = left ? 'scaleX(-1) rotate(-14deg)' : 'rotate(-14deg)', reach = `translate(${dx.toFixed(0)}px, ${dy.toFixed(0)}px) ${left ? 'scaleX(-1) ' : ''}rotate(-4deg) scale(.62)`;
    anim(g, [{ transform: base }, { transform: reach, offset: 0.42 }, { transform: base }], { duration: 250, easing: 'cubic-bezier(.2,.85,.25,1)', fill: 'none' });
    later(() => strike(x, y), 95);
  };
  const strike = (x, y) => {
    if (!G.live) return;
    const now = performance.now();
    if (G.guard) { G.combo = 0; floatText(x, y, 'Blocked', 'blk'); sfx.thud(); hitCard(false); hit(1); return; }
    G.recent = G.recent.filter((t) => now - t < 1000); G.recent.push(now);
    const arms = clamp(1.4 - 0.14 * G.recent.length, 0.35, 1); // past about four a second the arms tire: aim, don’t spam
    if (arms < 0.6 && !G.tired) { G.tired = true; tell('Arms getting tired 😮‍💨 Aim, don’t spam'); }
    G.combo = now - G.lastHit < 700 ? G.combo + 1 : 1; G.lastHit = now; G.hits++;
    let dmg = rnd(1.3, 1.9) * arms + Math.min(0.8, Math.floor(G.combo / 6) * 0.2), word = G.combo > 1 && G.combo % 5 === 0 ? pick(POW) : null, cls = '';
    const counter = now < G.counterUntil, crit = !counter && Math.random() < 0.1, stunned = now < G.stunUntil;
    if (counter) { dmg *= 1.8; word = 'COUNTER!'; cls = 'big'; } else if (crit) { dmg *= 1.8; word = 'CRITICAL!'; cls = 'big'; }
    if (stunned) { dmg *= 0.5; word = null; tell('Too cute to punch hard 🥺'); }
    sfx.punch(!!cls); buzz(cls ? 18 : 8); hitCard(!!cls);
    burst(fx, x, y, { kind: 'spark', n: cls ? 14 : 6, colors: ['#ffffff', '#ffd166', TINT[me][0]], power: cls ? 0.9 : 0.55, up: 0, size: 0.8 });
    floatText(x, y, `−${Math.max(1, Math.round(dmg))}`, cls); if (word) pow(x + rnd(-40, 40), y - 40, word);
    if (G.combo >= 3) { combo.textContent = `${G.combo} hit combo`; anim(combo, [{ transform: 'scale(1.35)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: EASE.spring }); }
    addMeter(cls ? 4 : 1.5 * arms);
    hit(dmg);
  };
  const hit = (dmg) => { G.hp[foe] = Math.max(0, G.hp[foe] - dmg); setHp(foe); if (G.hp[foe] <= 0) endRound(me, 'ko'); };
  const doDodge = () => {
    if (G.locked || !G.live) return;
    const dir = Math.random() < 0.5 ? -1 : 1;
    gloves.forEach((g) => anim(g, [{ transform: 'translateX(0)' }, { transform: `translateX(${dir * 14}%)` }, { transform: 'translateX(0)' }], { duration: 360, easing: EASE.io, fill: 'none', composite: 'add' }));
    if (!G.attack) { sfx.whiff(); return; }
    clearTimeout(G.attack.t); G.timers.delete(G.attack.t); G.attack = null; G.dodges++; telegraphOff();
    sfx.whiff(); buzz(10); shout('Dodged!', 'good', 700); tell('Counter now: extra damage!');
    G.counterUntil = performance.now() + 1200; card.classList.add('open'); later(() => card.classList.remove('open'), 1200);
    addMeter(12); think();
  };
  const kissAttack = async () => {
    if (G.locked || !G.live || G.meter < 100) return;
    G.locked = true; G.meter = 0; G.specials++; setMeter(); telegraphOff(); if (G.attack) { clearTimeout(G.attack.t); G.attack = null; }
    sfx.kiss(); buzz([20, 40, 20]);
    const c = centre(card, stage);
    anim(card, [{ transform: 'none' }, { transform: 'scale(1.08) rotate(-2deg)' }, { transform: 'none' }], { duration: 900, easing: EASE.io, fill: 'none' });
    anim(lips, [{ transform: 'translate(-50%, -50%) scale(2.6) rotate(-30deg)', opacity: 0 }, { transform: 'translate(-50%, -50%) scale(1) rotate(-12deg)', opacity: 0.95 }], { duration: 360, easing: EASE.snap });
    anim(blush, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
    burst(fx, c[0], c[1], { kind: 'heart', n: 34, colors: ['#ff2e63', '#ff8fa3', '#ffffff'], power: 1.2 });
    await wait(420); shout('Kilig!', 'kilig', 1100); sfx.sparkle();
    await wait(380); if (!G.live) return;
    const dmg = Math.round(rnd(16, 20)); sfx.punch(true); shake(1.4); hitCard(true); floatText(c[0], c[1] - 30, `−${dmg}`, 'big');
    hit(dmg);
    later(() => { anim(lips, [{ opacity: 0.95 }, { opacity: 0 }], { duration: 700 }); anim(blush, [{ opacity: 1 }, { opacity: 0 }], { duration: 900 }); }, 1600);
    if (G.live) { G.locked = false; think(); }
  };

  // ── them: guard up, or a move you have to dodge
  const telegraphOff = () => { warn.classList.remove('on'); dodge.classList.remove('ready'); ring.querySelector('circle').getAnimations().forEach((a) => a.cancel()); if (G.windup) { G.windup.cancel(); G.windup = null; } };
  const think = () => {
    if (!G.live) return;
    later(() => {
      if (!G.live) return;
      if (G.locked || G.attack || G.guard) return think();
      if (Math.random() < 0.28) guardUp(); else telegraph();
    }, rnd(1500, 3000) - (G.round - 1) * 260);
  };
  const guardUp = () => { G.guard = true; card.classList.add('guard'); later(() => { G.guard = false; card.classList.remove('guard'); think(); }, rnd(700, 1300)); };
  const telegraph = () => {
    const mv = pick(MOVES), win = [1050, 900, 760][G.round - 1] + (calm() ? 400 : 0);
    warn.replaceChildren(h('i', { text: '⚠', 'aria-hidden': 'true' }), ` ${mv.name} `, h('span', { text: mv.icon, 'aria-hidden': 'true' }));
    warn.classList.add('on'); dodge.classList.add('ready'); sfx.whistle(); buzz(6);
    anim(ring.querySelector('circle'), [{ strokeDashoffset: 0 }, { strokeDashoffset: 1 }], { duration: win, easing: 'linear' });
    if (!calm()) G.windup = card.animate([{ transform: 'none' }, { transform: `scale(.9) rotate(${pick([-7, 7])}deg) translateY(-4%)` }], { duration: win * 0.8, easing: EASE.out, fill: 'forwards' });
    G.attack = { mv, t: later(() => land(mv), win) };
  };
  const land = (mv) => {
    if (!G.attack || G.attack.mv !== mv || !G.live) return;
    G.attack = null; telegraphOff();
    anim(card, [{ transform: 'scale(.9)' }, { transform: 'scale(1.16) translateY(6%)', offset: 0.35 }, { transform: 'none' }], { duration: 420, easing: 'ease-out', fill: 'none' });
    const dmg = Math.round(rnd(...mv.dmg) * (1 + 0.12 * (G.round - 1)));
    G.hp[me] = Math.max(0, G.hp[me] - dmg); setHp(me); G.combo = 0; combo.textContent = '';
    sfx.punch(true); buzz([30, 30, 30]); shake(1); anim(hurt, [{ opacity: 0.9 }, { opacity: 0 }], { duration: 520, fill: 'none' });
    tell(`${mv.icon} ${mv.hit}`);
    if (mv.stun) G.stunUntil = performance.now() + mv.stun;
    if (G.hp[me] <= 0) return endRound(foe, 'ko');
    think();
  };

  // ── rounds
  const tick = () => {
    const left = Math.max(0, G.endAt - performance.now()), sec = Math.ceil(left / 1000), b = clock.lastChild, txt = `0:${String(sec).padStart(2, '0')}`;
    if (b.textContent !== txt) { b.textContent = txt; if (sec <= 5 && sec > 0) { clock.classList.add('hurry'); sfx.tick(); } }
    if (left <= 0) endRound(G.hp[me] >= G.hp[foe] ? me : foe, 'time');
  };
  const endRound = async (winner, how) => {
    if (!G.live) return; G.live = false; G.locked = true; stopAll(); telegraphOff(); G.attack = null; G.guard = false; card.classList.remove('guard', 'open');
    G.wins[winner]++; setPips();
    if (how === 'ko') {
      sfx.bell(3); sfx.cheer(); buzz([40, 40, 80]);
      if (winner === me) { anim(out, [{ opacity: 0 }, { opacity: 1 }], { duration: 500 }); anim(card, [{ transform: 'none' }, { transform: 'rotate(10deg) translateY(10%) scale(.94)' }], { duration: 900, easing: EASE.out }); anim(card.querySelector('.ko-face'), [{ filter: 'none' }, { filter: 'grayscale(1) brightness(.72)' }], { duration: 700 }); seeStars(); }
      else anim(hurt, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0.5 }], { duration: 1200 });
      const c = centre(card, stage); burst(fx, c[0], c[1], { kind: 'confetti', n: 40, colors: ['#ffd166', '#ffffff', TINT[winner][0]], power: 1.3 });
      await shout('K.O.!', 'ko', 1500);
    } else {
      sfx.bell(2); await shout('Time!', '', 900);
    }
    await shout(`${S.name[winner]} takes round ${G.round}`, 'small', 1500);
    G.done(winner);
  };
  const seeStars = () => {
    dizzy.hidden = false; const w = card.offsetWidth * 0.2, hgt = card.offsetWidth * 0.06;
    const path = Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * Math.PI * 2, front = (Math.sin(a) + 1) / 2; return { transform: `translate(${(Math.cos(a) * w).toFixed(1)}px, ${(Math.sin(a) * hgt).toFixed(1)}px) scale(${(0.55 + front * 0.6).toFixed(2)})`, opacity: +(0.35 + front * 0.65).toFixed(2) }; });
    [...dizzy.children].forEach((b, i) => b.animate(path, { duration: calm() ? 2600 : 1300, iterations: Infinity, iterationStart: i / 3 }));
  };
  const runRound = async (n) => {
    G.round = n; G.recent = []; G.tired = false; dizzy.hidden = true; G.hp[me] = G.hp[foe] = 100; setHp(me); setHp(foe); G.combo = 0; G.guard = false; G.attack = null; G.stunUntil = G.counterUntil = 0; combo.textContent = '';
    card.getAnimations({ subtree: true }).forEach((a) => { if (!(a instanceof CSSTransition)) a.cancel(); });
    clock.firstChild.textContent = `Round ${n}`; clock.lastChild.textContent = '0:30'; clock.classList.remove('hurry');
    await shout(`Round ${n}`, 'round', 1100); sfx.bell(1);
    await shout('Fight!', 'fight', 800);
    G.locked = false; G.live = true; G.endAt = performance.now() + ROUND_MS + (calm() ? 10000 : 0); G.clock = setInterval(tick, 200);
    think();
    return new Promise((r) => (G.done = r));
  };

  // ── input: a tap anywhere is a punch; D dodges, K kisses
  s.addEventListener('pointerdown', (e) => { if (e.button > 0 || e.target.closest('button')) return; e.preventDefault(); punch(e.clientX, e.clientY); });
  dodge.addEventListener('click', doDodge); kiss.addEventListener('click', kissAttack);
  const keys = (e) => {
    if (!G.live || e.target.closest('input, textarea')) return;
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'j' || e.key === 'f') { if (e.target.closest('button')) return; e.preventDefault(); punch(); }
    else if (e.key === 'd' || e.key === 'ArrowDown' || e.key === 'Shift') { e.preventDefault(); doDodge(); }
    else if (e.key === 'k') { e.preventDefault(); kissAttack(); }
  };

  return (async () => {
    setMeter(); setPips();
    await stage.show(s, { how: 'zoom' });
    document.addEventListener('keydown', keys);
    sfx.loop('crowd', { f0: 650, q: 0.5, vol: 0.05, trem: 0.7 });
    let rounds = 0;
    try {
      for (let n = 1; n <= 3 && G.wins[me] < 2 && G.wins[foe] < 2; n++) { await runRound(n); rounds = n; }
    } finally { document.removeEventListener('keydown', keys); stopAll(); sfx.stop('crowd'); }
    const winner = G.wins[me] > G.wins[foe] ? me : foe, loser = winner === me ? foe : me;
    return { winner, loser, score: `${G.wins[winner]}–${G.wins[loser]}`, hits: G.hits, specials: G.specials, dodges: G.dodges, rounds };
  })();
}

// ── The result: the champion, and who pays ───────────────────────────────────────────────────────────────────────────
async function result(S, res) {
  const { stage, fx, me } = S;
  const s = stage.scene('ko-result'); paint(s, res.winner);
  const champ = h('figure.ko-champ', {}, photo(S.pic[res.winner], '', S.name[res.winner]), h('figcaption.ko-ribbon', { text: 'Champion' }));
  const title = words(`${S.name[res.winner]} wins!`, 'h2', 'ko-win');
  const score = h('p.ko-score', { text: `${res.score} · ${res.winner === me ? 'you won the belt' : 'better luck next time'}` });
  const stats = h('ul.ko-stats', {}, ...[[res.hits, 'punches'], [res.specials, 'kiss attacks'], [res.dodges, 'dodges']].map(([n, t]) => h('li', {}, h('b', { text: String(n) }), h('span', { text: t }))));
  const pay = h('div.ko-pay', {}, photo(S.pic[res.loser], '', S.name[res.loser]), h('p', {}, `${S.name[res.loser]} has to`, h('b', { text: S.prize })));
  const again = h('button.pl-btn.ghost.ko-again', { type: 'button' }, h('span', { text: 'Rematch' }), h('i', { text: '🥊', 'aria-hidden': 'true' }));
  const go = h('button.pl-btn.ko-next', { type: 'button' }, h('span', { text: S.ctx.reel ? 'Highlights' : 'The last word' }), h('i', { text: '→', 'aria-hidden': 'true' }));
  const choice = Promise.race([tap(again).then(() => true), tap(go).then(() => false)]);
  const row = h('div.ko-row', {}, again, go);
  s.append(h('i.ko-rays', { 'aria-hidden': 'true' }), champ, title, score, stats, pay, row);
  [champ, title, score, stats, pay, row].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'flash' });
  sfx.cheer(); sfx.bell(2);
  champ.style.opacity = ''; await anim(champ, [{ transform: 'translateY(-20%) scale(.7) rotate(-8deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 800, easing: EASE.spring });
  const c = centre(champ, stage); burst(fx, c[0], c[1], { kind: 'confetti', n: 60, colors: ['#ffd166', '#ffffff', TINT[res.winner][0], TINT[res.winner][1]], power: 1.4 });
  title.style.opacity = ''; await rise(title, { stagger: 80 });
  score.style.opacity = ''; fadeIn(score, { y: 8 });
  await wait(250); stats.style.opacity = ''; fadeIn(stats, { y: 12 });
  await wait(250); pay.style.opacity = ''; fadeIn(pay, { y: 12 }); sfx.ding();
  await wait(300); row.style.opacity = ''; fadeIn(row, { y: 14 });
  return choice;
}

// ── The highlights, broadcast style ──────────────────────────────────────────────────────────────────────────────────
async function highlights(S, res) {
  const { ctx, stage } = S;
  if (!ctx.reel) return; // the reel is a Premium extra the creator turns on (kit.js context)
  const items = [{ type: 'title', text: 'Highlights', sub: `${ctx.you} vs ${ctx.me}` }];
  for (let i = 0; i < 3; i++) {
    if (ctx.videos[i]) items.push(ctx.videos[i]);
    if (ctx.pics.you[i]) items.push({ type: 'image', ...ctx.pics.you[i], alt: ctx.you });
    if (ctx.pics.me[i]) items.push({ type: 'image', ...ctx.pics.me[i], alt: ctx.me });
  }
  if (items.length < 3) return;
  items.push({ type: 'title', text: `${S.name[res.winner]}`, sub: `Champion · ${res.score}` });
  const s = stage.scene('ko-replay'), st = stories(items, { cls: 'ko-st', label: 'Highlights', titleMs: 2000 });
  s.append(st, h('p.ko-bug', {}, h('i', { 'aria-hidden': 'true' }), 'Replay'),
    h('p.ko-lower', { 'aria-hidden': 'true' }, h('b', { text: ctx.you }), h('span', { text: res.score }), h('em', { text: ctx.me })));
  await stage.show(s, { how: 'wipe' });
  await st.play(); st.stop();
}

// ── The last word ────────────────────────────────────────────────────────────────────────────────────────────────────
async function theEnd(S, finale) {
  const { ctx, stage } = S;
  const s = stage.scene('ko-end');
  const faces = h('div.ko-faces', {}, h('div.ko-face2.you', { style: tint('you') }, photo(S.pic.you, '', ctx.you)), h('i.ko-heart', { text: '♥', 'aria-hidden': 'true' }), h('div.ko-face2.me', { style: tint('me') }, photo(S.pic.me, '', ctx.me)));
  const head = words('Good fight.', 'h2', 'ko-e1');
  const msg = ctx.text('message').split(/\n+/).filter(Boolean).map((t) => words(t, 'p', 'ko-e2'));
  const sign = h('p.ko-sign', { text: `— ${ctx.from}` });
  s.append(h('img.ko-bg.dim', { src: ctx.art('ring--portrait--720.webp'), alt: '', decoding: 'async' }), h('i.ko-lights'), faces, h('div.ko-ebox', {}, head, ...msg, sign));
  [faces, head, sign, ...msg].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'fade', dur: 900 });
  faces.style.opacity = ''; fadeIn(faces, { y: 20, scale: 0.9 }); sfx.chime();
  await wait(350); head.style.opacity = ''; await rise(head, { stagger: 80 });
  for (const m of msg) { m.style.opacity = ''; await rise(m, { stagger: 40, dur: 600 }); }
  sign.style.opacity = ''; await fadeIn(sign, { y: 6 });
  finale(s);
}
