// Pareho Tayo?: a Saturday-noon game show for two. Six this-or-that questions (adobo or sinigang? gala or tulog?):
// both answer, and every match lights a heart. On a live link (the editor's "Play it together"), each plays on their
// own phone at the same time and sees the other's pick land; alone, the guest plays against the answers the creator
// saved. Then "Hila!", a tug of war by tapping (live against the other phone, or against a stubborn copy of the
// creator), the compatibility meter, and the last words. Between the phones only picks and tap counts travel.
import { h, on } from '../lib/dom.js';
import { anim, wait, words, rise, fadeIn, EASE, calm, burst, buzz, sfx, photo, stories, fit, centre, clamp, rnd } from './kit.js';

/** Made for two: on a live link the creator's side plays too (mount.js), instead of watching. */
export const live = true;

const ROUNDS = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'];
const TUG_MS = 8000;
let runs = 0; // the first play-through on a live link is live; "Play again" is a round alone

/** A "who" answer names a person from where its chooser stands: "ako" is the chooser, "ikaw" the other one. */
const person = (side, c) => (c === 'ako' ? side : c === 'ikaw' ? (side === 'me' ? 'you' : 'me') : null);
const same = (a, sa, b, sb) => { const pa = person(sa, a), pb = person(sb, b); return pa || pb ? pa === pb : a === b; };
const name = (S, side) => (side === 'me' ? S.ctx.me : S.ctx.you);
const pic = (S, side) => S.ctx.pics[side][0];

export async function play(ctx, stage, fx, { finale, alive, live: room }) {
  runs++;
  const L = room && runs === 1 && !room.over ? room : null;
  const seat = L && ctx.seat === 'me' ? 'me' : 'you';
  const S = { ctx, stage, fx, alive, L, seat, other: seat === 'me' ? 'you' : 'me', here: false, theirs: {}, pulls: { n: 0, f: false }, ready: new Set(), picks: [], hits: [], matches: 0, tug: null };
  S.qs = questions(ctx);
  if (L) listen(S);
  stage.el.prepend(h('div.pt-studio', { 'aria-hidden': 'true' }, h('i.pt-glow'), h('i.pt-beam.l'), h('i.pt-beam.r'), h('i.pt-dots'), h('i.pt-floor')));
  await intro(S);
  for (let i = 0; i < S.qs.length; i++) { if (!alive()) return; await round(S, i); }
  if (!alive()) return;
  await tug(S);
  if (!alive()) return;
  await result(S);
  await reel(S);
  await theEnd(S, finale);
}

/** The six questions as the creator's design file has them, with the creator's own answer to each. */
function questions(ctx) {
  const fields = ctx.T.fields || [];
  return ROUNDS.map((id) => {
    const f = fields.find((x) => x.id === id);
    if (!f || !Array.isArray(f.choices) || f.choices.length < 2) return null;
    const [a, b] = f.choices.map((c) => ({ id: String(c.id), label: String(c.label || c.id) }));
    const v = ctx.text(id);
    return { id, q: String(f.label || ''), a, b, saved: v === b.id ? b.id : a.id };
  }).filter(Boolean);
}

/** The other phone's moves: a pick per question, tap counts, "I'm at the rope", and whether they are here. */
function listen(S) {
  const { L } = S;
  const ids = Object.fromEntries(S.qs.map((q) => [q.id, [q.a.id, q.b.id]]));
  L.on('pick', (d) => { const q = String(d.q || ''), c = String(d.c || ''); if (ids[q] && ids[q].includes(c)) S.theirs[q] = c; });
  L.on('pull', (d) => { const n = clamp(Math.floor(+d.n || 0), 0, 999); if (n > S.pulls.n) S.pulls.n = n; if (d.f === true) S.pulls.f = true; });
  L.on('show', (d) => { if (typeof d.s === 'string') S.ready.add(d.s); });
  L.on('presence', (here) => { S.here = !!here; if (S.onPresence) S.onPresence(); });
  S.here = !!L.here[S.other];
}

/** Resolves true once cond(ms waited) holds, checked five times a second; false if this run was replaced. */
function until(S, cond) {
  const t0 = Date.now();
  return new Promise((resolve) => {
    const tick = () => { if (!S.alive()) return resolve(false); if (cond(Date.now() - t0)) return resolve(true); setTimeout(tick, 200); };
    tick();
  });
}

function podium(S, side) {
  return h(`figure.pt-pod.${side}`, {}, photo(pic(S, side), 'pt-face', name(S, side)), h('figcaption', { text: name(S, side) }), h('i.pt-block', { 'aria-hidden': 'true' }));
}

// ── The studio, the sign, the two podiums ─────────────────────────────────────────────────────────────────────
async function intro(S) {
  const { ctx, stage, L } = S;
  const s = stage.scene('pt-intro');
  const sign = h('div.pt-sign', {}, h('i.pt-bulbs', { 'aria-hidden': 'true' }), h('h2', {}, h('span', { text: 'Pareho' }), h('b', { text: 'Tayo?' })));
  const pods = h('div.pt-pods', {}, podium(S, 'me'), h('i.pt-amp', { text: '&', 'aria-hidden': 'true' }), podium(S, 'you'));
  const line = h('p.pt-line', { text: ctx.text('line1') || 'Anim na tanong. Sabay tayong sasagot. Bawat pareho, may puso! 💞' });
  const status = h('p.pt-status', { 'aria-live': 'polite' });
  const go = h('button.pl-btn.pt-go', { type: 'button' }, h('span', { text: 'Game na! 🎮' }));
  s.append(sign, pods, line, status, go);
  const paint = () => {
    if (!L) { status.dataset.state = 'solo'; status.textContent = `Laban sa mga sagot ni ${ctx.me} 📝`; return; }
    status.dataset.state = S.here ? 'here' : 'wait';
    status.textContent = S.here ? `🔴 LIVE · Kasama mo si ${name(S, S.other)}` : `Hinihintay si ${name(S, S.other)}… ⏳ Pwede kang mauna.`;
  };
  S.onPresence = paint; paint();
  [sign, pods, line, status, go].forEach((x) => (x.style.opacity = 0));
  const next = new Promise((r) => on(go, 'click', r, { once: true }));
  await stage.show(s, { how: 'fade' });
  sign.style.opacity = ''; anim(sign, [{ transform: 'scale(.6) rotate(-6deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 900, easing: EASE.spring });
  sfx.bell(1);
  await wait(500); pods.style.opacity = ''; fadeIn(pods, { y: 20 });
  await wait(400); line.style.opacity = ''; fadeIn(line, { y: 10 });
  await wait(300); status.style.opacity = ''; fadeIn(status, { y: 6 });
  await wait(300); go.style.opacity = ''; fadeIn(go, { y: 10 });
  await next; sfx.pop(); buzz(8);
  S.onPresence = null;
}

// ── One question: both pick, both picks land, a heart or a buzzer ────────────────────────────────────────────
async function round(S, i) {
  const { ctx, stage, L, seat, other } = S;
  const q = S.qs[i];
  const s = stage.scene('pt-q');
  const hearts = h('p.pt-hearts', { 'aria-label': `${S.matches} of ${S.qs.length} the same so far` }, ...S.qs.map((_, k) => h('i', { class: k < i ? (S.hits[k] ? 'on' : 'off') : '', text: '♥' })));
  const head = h('header.pt-head', {}, h('p.pt-round', { text: `Tanong ${i + 1} / ${S.qs.length}` }), hearts);
  const qt = words(q.q, 'h2', 'pt-qt');
  const label = (c) => { const p = person(seat, c.id); return p ? `${c.label} · ${name(S, p)}` : c.label; };
  const opts = [q.a, q.b].map((c, k) => h(`button.pt-opt.${k ? 'b' : 'a'}`, { type: 'button', 'data-c': c.id }, h('span.pt-lab', { text: label(c) }), h('span.pt-chips')));
  const say = h('p.pt-say', { 'aria-live': 'polite', text: 'Pumili ka! 👇' });
  const verdict = h('p.pt-verdict', { hidden: true, 'aria-live': 'polite' });
  const skip = h('button.pl-btn.ghost.pt-skip', { type: 'button', hidden: true }, h('span', { text: 'Laktawan ⏭️' }));
  const next = h('button.pl-btn.pt-next', { type: 'button', hidden: true }, h('span', { text: i + 1 < S.qs.length ? 'Next ›' : 'Hila! 💪' }));
  s.append(head, h('div.pt-qcard', {}, qt), h('div.pt-opts', { role: 'group', 'aria-label': q.q }, ...opts), say, verdict, h('div.pt-row', {}, skip, next));
  // listen before the buttons show
  const picked = new Promise((r) => on(s, 'click', '.pt-opt', (e, b) => {
    if (S.picks[i] !== undefined) return;
    S.picks[i] = b.dataset.c; sfx.pop(); buzz(8);
    opts.forEach((o) => { o.disabled = true; o.classList.toggle('mine', o === b); });
    r(b.dataset.c);
  }));
  let skipped = false;
  on(skip, 'click', () => { skipped = true; }, { once: true });
  await stage.show(s, { how: i ? 'wipe' : 'up' });
  fit(qt); rise(qt, { stagger: 60 });
  opts.forEach((o, k) => anim(o, [{ transform: `translateX(${k ? 24 : -24}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 600, delay: 200 + k * 120, easing: EASE.out }));
  const mine = await picked;
  if (L) L.send('pick', { q: q.id, c: mine });
  land(S, opts, seat, mine);
  // their answer: the other phone's, or (alone) the one the creator saved
  let theirs = null, saved = false;
  if (L) {
    say.textContent = `Hinihintay si ${name(S, other)}… ⏳`; say.classList.add('wait'); L.pace(true);
    const ok = await until(S, (ms) => {
      if (S.theirs[q.id] !== undefined || skipped) return true;
      if (seat === 'you' && ((!S.here && ms > 6000) || ms > 30000)) return true; // the creator left: their saved answer
      if (seat === 'me' && ms > 20000 && skip.hidden) { skip.hidden = false; fadeIn(skip, { y: 6 }); }
      return false;
    });
    L.pace(false);
    if (!ok) return;
    if (S.theirs[q.id] !== undefined) theirs = S.theirs[q.id];
    else if (seat === 'you') { theirs = q.saved; saved = true; }
    skip.hidden = true; say.classList.remove('wait');
  } else {
    say.textContent = `Ano kaya sagot ni ${ctx.me}? 🥁`;
    for (let k = 0; k < 12; k++) sfx.tick(k * 0.075);
    await wait(calm() ? 300 : 1100);
    if (!S.alive()) return;
    theirs = q.saved;
  }
  const match = theirs !== null && same(mine, seat, theirs, other);
  if (theirs !== null) land(S, opts, other, theirs);
  S.hits[i] = match; if (match) S.matches++;
  say.textContent = theirs === null ? `Hindi nakasagot si ${name(S, other)} 😴` : saved ? `(ang naka-save na sagot ni ${ctx.me})` : '';
  verdict.hidden = false;
  verdict.className = `pt-verdict ${match ? 'same' : 'diff'}`;
  verdict.textContent = match ? 'PAREHO! 💞' : theirs === null ? 'Walang sagot 😶' : 'MAGKAIBA 😅';
  anim(verdict, [{ transform: 'scale(1.8) rotate(-6deg)', opacity: 0 }, { transform: 'rotate(-3deg) scale(.96)', opacity: 1, offset: 0.7 }, { transform: 'rotate(-3deg)', opacity: 1 }], { duration: calm() ? 1 : 520, easing: EASE.in });
  if (match) { sfx.chime(); buzz([12, 40, 12]); if (!calm()) { const [x, y] = centre(verdict, stage); burst(S.fx, x, y, { kind: 'heart', n: 18, colors: ['#ff2d87', '#ffd23f', '#ffffff'], power: 0.9 }); } }
  else sfx.boo();
  hearts.children[i].className = match ? 'on' : 'off';
  hearts.setAttribute('aria-label', `${S.matches} of ${S.qs.length} the same so far`);
  await wait(500);
  next.hidden = false; fadeIn(next, { y: 8 });
  await Promise.race([new Promise((r) => on(next, 'click', r, { once: true })), wait(L ? 3800 : 5200)]);
  sfx.whoosh();
}

/** A pick lands on this screen as the picker's face on the button that means the same thing here. */
function land(S, opts, side, c) {
  const p = person(side, c), id = p ? (p === S.seat ? 'ako' : 'ikaw') : c;
  const b = opts.find((o) => o.dataset.c === id); if (!b) return;
  const el = h(`span.pt-chip.${side}`, {}, photo(pic(S, side), '', name(S, side)));
  b.querySelector('.pt-chips').append(el); b.classList.add(`got-${side}`);
  anim(el, [{ transform: `translateX(${side === 'me' ? -140 : 140}%) scale(.5)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 520, easing: EASE.spring });
}

// ── Hila!: a tug of war by tapping ───────────────────────────────────────────────────────────────────────────
async function tug(S) {
  const { ctx, stage, L, seat, other } = S;
  const s = stage.scene('pt-tug');
  const side = (k) => h(`figure.pt-side.${k}`, {}, photo(pic(S, k), '', name(S, k)), h('figcaption', { text: name(S, k) }));
  const rope = h('div.pt-rope', {}, h('i.pt-cord'), h('i.pt-knot'));
  const field = h('div.pt-field', {}, h('i.pt-mid'), rope, side('me'), side('you'));
  const sub = h('p.pt-sub', { 'aria-live': 'polite', text: `Tap nang tap! ${TUG_MS / 1000} segundo.` });
  const nMe = h('b.me', { text: '0' }), nYou = h('b.you', { text: '0' });
  const count = h('p.pt-count', { 'aria-live': 'assertive' });
  const bar = h('i');
  const btn = h('button.pt-hila', { type: 'button', disabled: true }, h('span', { text: 'HILA! 💪' }));
  s.append(h('h2.pt-tt', { text: 'HILA!' }), sub, field, h('p.pt-score', {}, nMe, h('small', { text: 'taps' }), nYou), h('p.pt-timer', {}, bar), btn, count);
  let mine = 0, running = false;
  const pull = () => { if (!running) return; mine++; if (mine % 3 === 0) sfx.tick(); if (mine % 5 === 0) buzz(4); };
  on(btn, 'pointerdown', (e) => { e.preventDefault(); pull(); });
  on(btn, 'keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) pull(); } });
  await stage.show(s, { how: 'zoom' });
  // live: both at the rope before the count; alone (or if they left): a stubborn copy of the creator
  let bot = !L;
  if (L) {
    L.send('show', { s: 'tug' }); L.pace(true);
    sub.textContent = `Hinihintay si ${name(S, other)} sa lubid… ⏳`;
    const ok = await until(S, (ms) => S.ready.has('tug') || (!S.here && ms > 5000) || ms > 20000);
    if (!ok) return;
    if (!S.ready.has('tug')) { bot = true; sub.textContent = `Wala si ${name(S, other)}… kalaban mo ang kopya niya 🤖`; }
    else sub.textContent = `Tap nang tap! ${TUG_MS / 1000} segundo.`;
  }
  const rate = rnd(5.4, 6.6), botAt = (ms) => Math.max(0, Math.floor((ms / 1000) * rate + Math.sin(ms / 430) * 1.4));
  for (const t of ['3', '2', '1']) {
    if (!S.alive()) return;
    count.textContent = t; sfx.beep();
    anim(count, [{ transform: 'scale(1.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 320, easing: EASE.out });
    await wait(720);
  }
  count.textContent = 'HILA!'; sfx.whistle(); buzz(30);
  anim(count, [{ transform: 'scale(.6)', opacity: 1 }, { transform: 'scale(1.3)', opacity: 0 }], { duration: 700, easing: EASE.out }).then(() => { count.textContent = ''; });
  running = true; btn.disabled = false; btn.focus({ preventScroll: true });
  const t0 = performance.now();
  let pos = 0, sent = 0, lastSend = 0, shownMe = -1, shownYou = -1;
  await new Promise((resolve) => {
    const frame = (now) => {
      if (!S.alive()) return resolve();
      const ms = Math.min(TUG_MS, now - t0);
      const theirs = bot ? botAt(ms) : S.pulls.n;
      const me = seat === 'me' ? mine : theirs, you = seat === 'you' ? mine : theirs;
      pos += (clamp((you - me) / 22, -1, 1) - pos) * 0.2; // + : toward "you" (right)
      rope.style.transform = `translateX(${(pos * 26).toFixed(2)}cqw)`;
      if (me !== shownMe) { nMe.textContent = me; shownMe = me; }
      if (you !== shownYou) { nYou.textContent = you; shownYou = you; }
      bar.style.transform = `scaleX(${(1 - ms / TUG_MS).toFixed(3)})`;
      if (L && !bot && mine !== sent && now - lastSend > 350) { L.send('pull', { n: mine }); sent = mine; lastSend = now; }
      if (ms < TUG_MS) requestAnimationFrame(frame); else resolve();
    };
    requestAnimationFrame(frame);
  });
  running = false; btn.disabled = true;
  if (!S.alive()) return;
  sfx.whistle(); count.textContent = 'TIGIL!';
  anim(count, [{ transform: 'scale(1.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 320, easing: EASE.out });
  if (L && !bot) {
    L.send('pull', { n: mine, f: true });
    sub.textContent = `Binibilang pa ang taps ni ${name(S, other)}…`;
    if (!await until(S, (ms) => S.pulls.f || ms > 5000)) return;
  }
  L && L.pace(false);
  const theirs = bot ? botAt(TUG_MS) : S.pulls.n;
  const me = seat === 'me' ? mine : theirs, you = seat === 'you' ? mine : theirs;
  const win = me === you ? 'tie' : me > you ? 'me' : 'you';
  S.tug = { me, you, win, bot };
  nMe.textContent = me; nYou.textContent = you;
  await wait(700);
  count.textContent = '';
  rope.style.transition = calm() ? '' : 'transform .8s cubic-bezier(.34,1.56,.64,1)';
  rope.style.transform = `translateX(${win === 'tie' ? 0 : win === 'you' ? 26 : -26}cqw)`;
  sub.textContent = win === 'tie' ? 'Tabla! 🤝 Pareho kayong malakas.' : `Panalo si ${name(S, win)}! 💪`;
  if (win !== 'tie') { const f = field.querySelector(`.pt-side.${win}`); f.classList.add('won'); sfx.cheer(); if (!calm()) { const [x, y] = centre(f, stage); burst(S.fx, x, y, { kind: 'star', n: 22, colors: ['#ffd23f', '#ffffff', win === 'me' ? '#19d3ff' : '#ff2d87'] }); } }
  else sfx.ding();
  const go = h('button.pl-btn.pt-next', { type: 'button' }, h('span', { text: 'Score natin? 💞' }));
  btn.replaceWith(go); fadeIn(go, { y: 8 });
  await new Promise((r) => on(go, 'click', r, { once: true }));
  sfx.pop();
}

// ── How alike: the meter, the verdict, the tug ───────────────────────────────────────────────────────────────
async function result(S) {
  const { ctx, stage } = S;
  const n = S.qs.length, m = S.matches, pct = n ? Math.round((m / n) * 100) : 0;
  const verdict = m === n ? 'Soulmates! Iisa ang utak n’yo 🧠💞' : m >= n - 2 ? 'Bagay na bagay! 😍' : m * 2 >= n ? 'Pwede na… may pag-asa 😌' : m >= 1 ? 'Opposites attract daw 🤭' : 'Sigurado ka bang magkakilala kayo? 😂';
  const s = stage.scene('pt-res');
  const needle = h('i.pt-needle');
  const num = h('b', { text: '0' });
  const t = S.tug;
  const tugLine = !t ? '' : t.win === 'tie' ? `💪 Hila!: tabla, ${t.me}–${t.you}` : `💪 Hila!: panalo si ${name(S, t.win)}, ${Math.max(t.me, t.you)}–${Math.min(t.me, t.you)}`;
  const vt = h('p.pt-vtext', { text: verdict });
  const stats = h('p.pt-stats', {}, h('span', { text: `💞 ${m} sa ${n} ang pareho` }), tugLine ? h('span', { text: tugLine }) : null);
  const go = h('button.pl-btn.pt-next', { type: 'button' }, h('span', { text: 'Next ›' }));
  s.append(h('p.pt-round', { text: 'Compatibility' }), h('div.pt-gauge', { role: 'img', 'aria-label': `${pct}% compatible` }, needle), h('p.pt-pct', {}, num, h('small', { text: '%' })), vt, stats, go);
  [vt, stats, go].forEach((x) => (x.style.opacity = 0));
  S.ctx.send({ matches: m, rounds: n, tug: !t ? '' : t.win === 'tie' ? 'tie' : t.win === 'you' ? 'won' : 'lost', live: !!S.L, picks: S.picks.join('.') });
  const next = new Promise((r) => on(go, 'click', r, { once: true }));
  await stage.show(s, { how: 'iris' });
  const deg = -90 + (180 * pct) / 100;
  anim(needle, [{ transform: 'rotate(-90deg)' }, { transform: `rotate(${deg + 8}deg)`, offset: 0.8 }, { transform: `rotate(${deg}deg)` }], { duration: calm() ? 1 : 1800, easing: EASE.out });
  if (calm()) num.textContent = pct;
  else await new Promise((resolve) => { const t0 = performance.now(); const step = (now) => { const k = Math.min(1, (now - t0) / 1500); num.textContent = Math.round(pct * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); else resolve(); }; requestAnimationFrame(step); });
  if (!S.alive()) return;
  if (pct >= 50) { sfx.chime(); if (!calm()) { const [x, y] = centre(num, stage); burst(S.fx, x, y, { kind: 'heart', n: 26, colors: ['#ff2d87', '#ffd23f', '#ffffff'] }); } } else sfx.sad();
  vt.style.opacity = ''; await fadeIn(vt, { y: 10 });
  stats.style.opacity = ''; fadeIn(stats, { y: 6 });
  await wait(400); go.style.opacity = ''; fadeIn(go, { y: 8 });
  await next; sfx.pop();
}

// ── The Premium reel ─────────────────────────────────────────────────────────────────────────────────────────
async function reel(S) {
  const { ctx, stage } = S;
  if (!ctx.reel) return;
  const items = [{ type: 'title', text: 'Pareho tayo', sub: `${ctx.me} & ${ctx.you}` }];
  for (let i = 0; i < 3; i++) {
    if (ctx.videos[i]) items.push(ctx.videos[i]);
    if (ctx.pics.me[i]) items.push({ type: 'image', ...ctx.pics.me[i], alt: ctx.me });
    if (ctx.pics.you[i]) items.push({ type: 'image', ...ctx.pics.you[i], alt: ctx.you });
  }
  if (items.length < 3) return;
  const s = stage.scene('pt-reel'), st = stories(items, { cls: 'pt-st', label: 'Pareho tayo', titleMs: 2000 });
  s.append(st);
  await stage.show(s, { how: 'fade' });
  await st.play(); st.stop();
}

// ── The last words, on the two podiums ─────────────────────────────────────────────────────────────────────────
async function theEnd(S, finale) {
  const { ctx, stage } = S;
  const s = stage.scene('pt-fin');
  const two = h('div.pt-pods', {}, podium(S, 'me'), h('i.pt-amp', { text: '♥', 'aria-hidden': 'true' }), podium(S, 'you'));
  const head = words('Pareho tayo ng gusto: tayo. 💞', 'h2', 'pt-e1');
  const msg = ctx.text('message').split(/\n+/).filter(Boolean).map((t) => words(t, 'p', 'pt-e2'));
  const sign = h('p.pt-sign2', { text: `— ${ctx.from}` });
  const box = h('div.pt-ebox', {}, head, ...msg, sign);
  const wrap = h('div.pt-wrap', {}, two, box);
  s.append(wrap);
  [two, head, sign, ...msg].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'fade' });
  two.style.opacity = ''; anim(two, [{ transform: 'translateY(3cqh) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 900, easing: EASE.spring });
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
