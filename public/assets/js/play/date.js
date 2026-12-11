// Date Night: a premiere starring the two of you. A film leader counts down, the titles roll, the question comes up in
// lights and "No" shrinks every time it is pressed. Then the date is planned together, one small game at a time: the
// day, and the time on a sky that turns to night; the place on swipe cards; the food on a wheel; where to meet; how
// excited they are. It all prints on a ticket that is torn to confirm (and kept as a picture), then the trailer.
import { h } from '../lib/dom.js';
import { anim, words, rise, fadeIn, fadeOut, wait, burst, buzz, sfx, stories, photo, EASE, calm, rnd, fit, clamp, tap, centre } from './kit.js';

const GOLD = ['#f3c37a', '#ffe3a3', '#fff6dc', '#d9a24f', '#c8323c'];
const NO = ['No', 'Are you sure?', 'Really sure? 🥺', 'Think again 😤', 'Pretty please?', 'Okay, yes 🙄'];
const WAITING = ['is waiting…', 'is pretending to be fine', 'is not crying 🥲', 'is writing a sad song', 'won’t give up', 'is down on one knee'];
const IDEAS = [
  { id: 'coffee', name: 'Coffee date', sub: 'Iced lattes and long talks', emoji: '☕' },
  { id: 'movie', name: 'Movie night', sub: 'Big screen, one popcorn', emoji: '🎬' },
  { id: 'picnic', name: 'Picnic', sub: 'A blanket and the sunset', emoji: '🧺' },
  { id: 'samgyup', name: 'Samgyup', sub: 'Unli, and we grill together', emoji: '🥓' },
  { id: 'arcade', name: 'Arcade', sub: 'Tokens, prizes, rivalry', emoji: '🕹️' },
  { id: 'dinner', name: 'Fancy dinner', sub: 'Candles and dressing up', emoji: '🍷' },
];
const FOOD = [['🍜', 'Ramen'], ['🍕', 'Pizza'], ['🍣', 'Sushi'], ['🥓', 'Samgyup'], ['🍔', 'Burgers'], ['🍝', 'Pasta'], ['🍗', 'Chicken'], ['🧋', 'Milk tea']];
const MEET = [
  { id: 'pickup', label: 'Pick me up at home', emoji: '🚗' },
  { id: 'there', label: 'Meet at the place', emoji: '📍' },
  { id: 'mall', label: 'At the mall entrance', emoji: '🛍️' },
  { id: 'other', label: 'Somewhere else…', emoji: '✍️' },
];
const STEPS = ['When', 'Where', 'Food', 'Meet', 'Mood'];
const EN = 'en-US';

export async function play(ctx, stage, fx, { finale }) {
  const A = { yes: false, noTries: 0 }; // what they chose, sent to the creator
  if (!calm()) await leader(stage);
  await titles(ctx, stage);
  const said = await ask(ctx, stage, A);
  await itsADate(ctx, stage, fx, said, A);
  await when(ctx, stage, A);
  await where(ctx, stage, A);
  await food(ctx, stage, A, fx);
  await meet(ctx, stage, A);
  await mood(ctx, stage, A, fx);
  await ticket(ctx, stage, A, fx);
  await trailer(ctx, stage, A);
  await theEnd(ctx, stage, A, finale);
}

// ── pieces every planning screen shares ────────────────────────────────────────────────────────────────────────────
const goBtn = (label) => h('button.pl-btn.dt-go', { type: 'button' }, h('span', { text: label }), h('i', { text: '→', 'aria-hidden': 'true' }));
const steps = (k) => h('ol.dt-steps', { 'aria-label': `Step ${k + 1} of ${STEPS.length}` }, ...STEPS.map((t, i) => h('li', { class: i < k ? 'done' : i === k ? 'on' : null, 'aria-current': i === k ? 'step' : null, text: t })));
const heading = (before, em, after = '') => h('h2.dt-h', {}, before, h('em', { text: em }), after);
/** A planning screen slides up while its parts arrive one after the other. */
async function enter(stage, s, parts) {
  parts.forEach((p) => (p.style.opacity = 0));
  const shown = stage.show(s, { how: calm() ? 'fade' : 'up', dur: 700 });
  await wait(calm() ? 0 : 160);
  parts.forEach((p, i) => { p.style.opacity = ''; fadeIn(p, { y: 26, dur: 760, delay: i * 85 }); });
  await shown;
}

// ── 0 · The film leader: 3, 2, 1 ───────────────────────────────────────────────────────────────────────────────────
async function leader(stage) {
  const s = stage.scene('dt-leader');
  const n = h('b.dt-ld-n', { text: '3' });
  const ring = h('div.dt-ld', { html: '<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="sweep" cx="50" cy="50" r="25" pathLength="1" transform="rotate(-90 50 50)"/><path class="cross" d="M50 1V99M1 50H99"/><circle class="r" cx="50" cy="50" r="47"/><circle class="r" cx="50" cy="50" r="39"/></svg>' }, n);
  s.append(h('i.dt-ld-glow', { 'aria-hidden': 'true' }), ring, h('i.dt-scratch', { 'aria-hidden': 'true' }), h('p.dt-ld-tag', { text: 'Feature presentation' }));
  await stage.show(s, { how: 'fade', dur: 420 });
  sfx.loop('projector', { f0: 1900, q: 0.7, vol: 0.03, trem: 18 });
  const sweep = ring.querySelector('.sweep');
  for (const k of ['3', '2', '1']) {
    n.textContent = k; sfx.tick(); buzz(6);
    anim(n, [{ opacity: 0.2, transform: 'scale(1.12)' }, { opacity: 1, transform: 'none' }], { duration: 260 });
    await anim(sweep, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 820, easing: 'linear' });
  }
  sfx.stop('projector'); sfx.beep();
}

// ── 1 · The titles: "{from} presents", "a night with {to}" ──────────────────────────────────────────────────────────
async function titles(ctx, stage) {
  const s = stage.scene('dt-titles');
  const c1 = h('div.dt-credit', {}, h('span', { text: ctx.from }), h('small', { text: 'presents' }));
  const name = words(ctx.to, 'span', 'dt-cr-name');
  const c2 = h('div.dt-credit', {}, h('small', { text: 'a night with' }), h('p.dt-cr-box', {}, name));
  const bars = [h('i.dt-bar.t'), h('i.dt-bar.b')];
  s.append(photo(ctx.fromPics[0], 'kb.dt-tt-ph', ''), h('i.dt-tt-shade'), c1, c2, ...bars);
  c1.style.opacity = 0; c2.style.opacity = 0;
  await stage.show(s, { how: 'fade', dur: 900 });
  if (!calm()) bars.forEach((b, i) => anim(b, [{ transform: `translateY(${i ? '' : '-'}100%)` }, { transform: 'none' }], { duration: 1000, easing: EASE.io }));
  sfx.whoosh();
  await wait(450); c1.style.opacity = ''; await fadeIn(c1, { y: 10, dur: 1000 }); await wait(1000); await fadeOut(c1, { y: -6, dur: 500 });
  c2.style.opacity = ''; fit(name, 0.4); fadeIn(c2.firstChild, { y: 8 }); await wait(300); sfx.thud(); await rise(name, { stagger: 90, dur: 1100 });
  await wait(1500);
}

// ── 2 · The question, in lights. "No" shrinks. ─────────────────────────────────────────────────────────────────────
async function ask(ctx, stage, A) {
  const s = stage.scene('dt-ask');
  const shots = (ctx.fromPics.length ? ctx.fromPics : [null]).map((p, i) => photo(p, i ? 'dt-shot' : 'dt-shot.on', ''));
  const frame = h('figure.dt-frame', { 'aria-label': `Photos of ${ctx.from}` }, h('i.dt-bulbs.t', {}, h('b'), h('b')), h('div.dt-shots', {}, ...shots), h('i.dt-bulbs.b', {}, h('b'), h('b')));
  const cap = h('p.dt-wait', {}, h('b', { text: ctx.from }), ' ', h('span', { text: WAITING[0] }));
  const q = words(ctx.text('question'), 'h2', 'dt-q');
  const yes = h('button.pl-btn.dt-yes', { type: 'button' }, h('span', { text: 'Yes!' }), h('i', { text: '🍿', 'aria-hidden': 'true' }));
  const no = h('button.pl-btn.ghost.dt-no', { type: 'button' }, h('span', { text: NO[0] }));
  const row = h('div.dt-choices', {}, yes, no);
  const choice = new Promise((resolve) => {
    yes.addEventListener('click', () => resolve(yes), { once: true });
    no.addEventListener('click', () => {
      if (A.noTries >= NO.length - 1) { resolve(no); return; } // "Okay, yes 🙄"
      const n = ++A.noTries;
      no.querySelector('span').textContent = NO[n];
      no.style.setProperty('--grow', Math.max(0.62, 1 - n * 0.08).toFixed(2));
      yes.style.setProperty('--grow', Math.min(1.24, 1 + n * 0.05).toFixed(2));
      cap.lastChild.textContent = WAITING[Math.min(n, WAITING.length - 1)];
      anim(cap, [{ transform: 'scale(.9)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: EASE.spring });
      anim(frame, [{ transform: 'none' }, { transform: 'translateX(-2.4%) rotate(-1.5deg)' }, { transform: 'translateX(2%) rotate(1.2deg)' }, { transform: 'translateX(-1%)' }, { transform: 'none' }], { duration: 460 });
      sfx.sad(); buzz(18);
      if (n === NO.length - 1) no.classList.add('tired');
    });
  });
  s.append(h('i.dt-spot', { 'aria-hidden': 'true' }), frame, cap, q, row);
  [frame, cap, q, row].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'wipe' });
  frame.style.opacity = ''; anim(frame, [{ transform: 'translateY(-4%) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 1000, easing: EASE.out }); sfx.ding();
  await wait(500); q.style.opacity = ''; await rise(q, { stagger: 70 });
  cap.style.opacity = ''; fadeIn(cap, { y: 6 }); row.style.opacity = ''; await fadeIn(row, { y: 20 });
  if (!calm()) yes.prepend(h('b.halo', { 'aria-hidden': 'true' }));
  let k = 0;
  const cycle = shots.length > 1 && !calm() ? setInterval(() => { shots[k].classList.remove('on'); k = (k + 1) % shots.length; shots[k].classList.add('on'); }, 2600) : 0;
  const said = await choice;
  clearInterval(cycle);
  A.yes = true;
  return said;
}

// ── 3 · Yes: popcorn everywhere ─────────────────────────────────────────────────────────────────────────────────────
async function itsADate(ctx, stage, fx, said, A) {
  const at = centre(said, stage);
  burst(fx, at[0], at[1], { kind: 'popcorn', n: 26, power: 1.15, gravity: 0.85 }); burst(fx, at[0], at[1], { kind: 'confetti', n: 22, colors: GOLD, power: 1.2 });
  sfx.popcorn(10); sfx.chime(); buzz([16, 40, 16]);
  ctx.send({ yes: true, noTries: A.noTries });
  const s = stage.scene('dt-yesyes');
  const t1 = words('It’s a', 'p', 'dt-y1'), t2 = words('date!', 'h2', 'dt-y2');
  const sub = h('p.dt-ysub', { text: `Popcorn’s on me, ${ctx.to}. Now let’s plan it, one tiny game at a time.` });
  const go = goBtn('Plan our date'), next = tap(go);
  s.append(h('i.dt-beam.l', { 'aria-hidden': 'true' }), h('i.dt-beam.r', { 'aria-hidden': 'true' }), h('div.dt-ybox', {}, t1, t2, sub), go);
  [t1, t2, sub, go].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'iris', at });
  sfx.cheer();
  t1.style.opacity = ''; rise(t1, { stagger: 80 }); await wait(260);
  t2.style.opacity = ''; await rise(t2, { stagger: 0, dur: 1000, from: '120%' });
  const r = stage.el.getBoundingClientRect();
  if (!calm()) for (let i = 0; i < 4; i++) setTimeout(() => { burst(fx, r.width * rnd(0.15, 0.85), r.height + 10, { kind: 'popcorn', n: 12, power: 1.45, gravity: 0.9 }); sfx.popcorn(3); }, i * 260);
  sub.style.opacity = ''; fadeIn(sub, { y: 10 }); await wait(500);
  go.style.opacity = ''; fadeIn(go, { y: 16 });
  await next;
}

// ── 4 · When: the day, then the time on a sky that turns to night ───────────────────────────────────────────────────
async function when(ctx, stage, A) {
  const s = stage.scene('dt-plan.dt-when');
  const days = nextDays(6); let day = days[0];
  const title = h('h2.dt-h');
  const say = () => title.replaceChildren('What time are you free ', h('em', { text: day.word }), '?');
  say();
  const chips = h('div.dt-days', { role: 'group', 'aria-label': 'The day' }, ...days.map((d, i) => h('button.dt-day', { type: 'button', 'aria-pressed': String(i === 0) }, h('b', { text: d.short }), h('small', { text: d.sub }))));
  chips.addEventListener('click', (e) => {
    const b = e.target.closest('.dt-day'); if (!b) return;
    const i = [...chips.children].indexOf(b); [...chips.children].forEach((c, j) => c.setAttribute('aria-pressed', String(j === i)));
    day = days[i]; say(); sfx.tick(); buzz(6);
  });
  const dial = skyDial(19 * 60);
  const go = goBtn('That works'), next = tap(go);
  s.append(steps(0), title, chips, dial.el, go);
  await enter(stage, s, [...s.children]);
  dial.intro();
  await next;
  A.day = day.text; A.dayWord = day.word; A.time = dial.text();
  sfx.ding();
}

function nextDays(n) {
  const wd = new Intl.DateTimeFormat(EN, { weekday: 'short' }), md = new Intl.DateTimeFormat(EN, { month: 'short', day: 'numeric' });
  const long = new Intl.DateTimeFormat(EN, { weekday: 'long' }), full = new Intl.DateTimeFormat(EN, { weekday: 'short', month: 'short', day: 'numeric' });
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i + 1);
    return { short: i ? wd.format(d) : 'Tomorrow', sub: md.format(d), word: i ? 'on ' + long.format(d) : 'tomorrow', text: full.format(d) };
  });
}
const clockText = (m) => { const H = Math.floor(m / 60), M = m % 60; return `${((H + 11) % 12) + 1}:${String(M).padStart(2, '0')} ${H < 12 ? 'AM' : 'PM'}`; };
const moodOf = (m) => (m < 660 ? 'a morning date ☀️' : m < 840 ? 'a lunch date' : m < 1020 ? 'an afternoon date' : m < 1140 ? 'golden hour 🌇' : m < 1260 ? 'a dinner date 🌙' : 'a late night 🌌');

/** A skyline under an arc of sky from 8 AM to 11 PM; the sun (or the moon) is the handle. */
const CITY = (() => {
  const tops = [38, 30, 42, 22, 34, 26, 14, 26, 36, 28, 40, 20, 32, 24, 36, 18, 11, 18, 34, 26, 40, 30, 22, 34, 28, 40, 32, 24];
  let x = 0, d = 'M0 60', win = '';
  tops.forEach((t, i) => {
    const w = 8 + ((i * 7) % 9); d += `V${t}H${x + w}`;
    for (let y = t + 4; y < 56; y += 6) for (let xx = x + 2; xx < x + w - 2; xx += 4) if (Math.random() < 0.4) win += `<rect x="${xx}" y="${y}" width="1.7" height="2.6"/>`;
    x += w;
  });
  return `<svg class="dt-city" viewBox="0 0 ${x} 60" preserveAspectRatio="none" aria-hidden="true"><path d="${d}V60Z"/><g class="dt-win">${win}</g></svg>`;
})();

function skyDial(start) {
  const MIN = 8 * 60, STEP = 30, N = 30; // 8:00 AM … 11:00 PM
  let v = clamp(Math.round((start - MIN) / STEP), 0, N), last = -1, cur = calm() ? v / N : 0, intro = false;
  const el = h('div.dt-dial', { html: `<i class="dt-sky day"></i><i class="dt-sky morning"></i><i class="dt-sky sunset"></i><i class="dt-sky night"></i>${CITY}<svg class="dt-arc" viewBox="0 0 200 118" aria-hidden="true"><path class="track" d="M14 104A86 86 0 0 1 186 104"/><path class="done" d="M14 104A86 86 0 0 1 186 104" pathLength="1"/></svg>` });
  const knob = h('div.dt-knob', { role: 'slider', tabindex: '0', 'aria-label': 'The time', 'aria-valuemin': '0', 'aria-valuemax': String(N) }, h('i.sun'), h('i.moon'));
  const clock = h('p.dt-clock', {}, h('b'), h('small'));
  el.append(knob, clock);
  const [, morning, sunset, night] = el.querySelectorAll('.dt-sky'), win = el.querySelector('.dt-win'), done = el.querySelector('.done');
  const draw = (t, sound = true) => {
    cur = t; const a = Math.PI * (1 - t), w = el.clientWidth, hh = el.clientHeight;
    knob.style.transform = `translate(${(((100 + 86 * Math.cos(a)) / 200) * w).toFixed(1)}px, ${(((104 - 86 * Math.sin(a)) / 118) * hh).toFixed(1)}px)`;
    done.style.strokeDashoffset = (1 - t).toFixed(4);
    const hr = (MIN + t * N * STEP) / 60, k = (a0, b0) => clamp((hr - a0) / (b0 - a0)), nt = k(18.5, 20.5);
    morning.style.opacity = (1 - k(8.5, 11)).toFixed(3); sunset.style.opacity = k(16, 18.5).toFixed(3); night.style.opacity = nt.toFixed(3);
    win.style.opacity = k(17.5, 19.5).toFixed(3); knob.firstChild.style.opacity = (1 - nt).toFixed(3); knob.lastChild.style.opacity = nt.toFixed(3);
    const vv = Math.round(t * N);
    if (vv !== last) {
      if (sound && last !== -1) sfx.tick();
      last = vv; const m = MIN + vv * STEP, txt = clockText(m);
      clock.firstChild.textContent = txt; clock.lastChild.textContent = moodOf(m);
      knob.setAttribute('aria-valuenow', String(vv)); knob.setAttribute('aria-valuetext', txt);
    }
  };
  const set = (nv) => { intro = false; nv = clamp(Math.round(nv), 0, N); if (nv !== v) buzz(4); v = nv; draw(v / N); };
  const pointAt = (e) => {
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + (104 / 118) * r.height;
    let a = Math.atan2(cy - e.clientY, e.clientX - cx); if (a < 0) a = e.clientX < cx ? Math.PI : 0;
    set((1 - a / Math.PI) * N);
  };
  let drag = false;
  el.addEventListener('pointerdown', (e) => { drag = true; try { el.setPointerCapture(e.pointerId); } catch { /* not a live pointer */ } el.classList.add('drag'); pointAt(e); });
  el.addEventListener('pointermove', (e) => { if (drag) pointAt(e); });
  const stop = () => { drag = false; el.classList.remove('drag'); };
  el.addEventListener('pointerup', stop); el.addEventListener('pointercancel', stop);
  knob.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -4, PageUp: 4 }[e.key];
    if (d) { e.preventDefault(); set(v + d); } else if (e.key === 'Home') { e.preventDefault(); set(0); } else if (e.key === 'End') { e.preventDefault(); set(N); }
  });
  new ResizeObserver(() => { if (!intro) draw(cur, false); }).observe(el);
  return {
    el, text: () => clockText(MIN + v * STEP),
    /** The sun rises and sets, and stops at the suggested time. */
    intro() {
      if (calm()) { draw(v / N, false); return; }
      intro = true; const t0 = performance.now(), D = 1700, to = v / N;
      const step = (now) => { if (!intro) return; const p = clamp((now - t0) / D); draw(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); else intro = false; };
      requestAnimationFrame(step);
    },
  };
}

// ── 5 · Where: swipe right on what sounds good ─────────────────────────────────────────────────────────────────────
async function where(ctx, stage, A) {
  const s = stage.scene('dt-plan.dt-where');
  const title = heading('Where should we ', 'go', '?'), sub = h('p.dt-sub', { text: 'Swipe right on the ones you like' });
  const cards = IDEAS.map((it) => {
    const src = (w) => ctx.art(`idea-${it.id}--${w}.webp`);
    const c = h('figure.dt-card', { 'aria-label': `${it.name}: ${it.sub}` },
      h('img', { src: src(720), srcset: `${src(360)} 360w, ${src(720)} 720w`, sizes: '(min-aspect-ratio: 4/5) 300px, 70vw', alt: '', draggable: 'false', decoding: 'async' }),
      h('figcaption', {}, h('b', { text: it.name }), h('small', { text: it.sub })), h('i.dt-stamp.like', { text: 'Yes' }), h('i.dt-stamp.nope', { text: 'Nah' }));
    c.idea = it; return c;
  });
  const deck = h('div.dt-deck', {}, ...cards.slice().reverse()); // the first card on top
  const nope = h('button.dt-round.nope', { type: 'button', 'aria-label': 'Not this one' }, h('i', { text: '✕', 'aria-hidden': 'true' }));
  const like = h('button.dt-round.like', { type: 'button', 'aria-label': 'Yes, this one' }, h('i', { text: '♥', 'aria-hidden': 'true' }));
  const picks = h('p.dt-picks', { 'aria-live': 'polite' });
  const done = goBtn('That’s our date'), next = tap(done); done.style.visibility = 'hidden';
  s.append(steps(1), title, sub, h('div.dt-deckbox', {}, deck, h('div.dt-swipes', {}, nope, like)), picks, done);
  let i = 0; const liked = [];
  const layout = () => cards.forEach((c, j) => { c.style.setProperty('--k', String(clamp(j - i, 0, 3))); c.classList.toggle('dt-top', j === i); });
  const fly = (dir) => {
    const c = cards[i]; if (!c || !dir) return; i++;
    const w = deck.clientWidth;
    c.querySelector(dir > 0 ? '.like' : '.nope').style.opacity = 1;
    c.style.transition = 'none';
    anim(c, [{ transform: getComputedStyle(c).transform }, { transform: `translate(${dir * w * 1.6}px, ${-w * 0.12}px) rotate(${dir * 26}deg)` }], { duration: calm() ? 200 : 460, easing: EASE.in }).then(() => (c.hidden = true));
    if (dir > 0) { liked.push(c.idea); picks.append(h('span', { text: `${c.idea.emoji} ${c.idea.name}` })); sfx.pop(); buzz(10); } else sfx.whiff();
    layout();
    if (liked.length && done.style.visibility) { done.style.visibility = ''; fadeIn(done, { y: 12 }); }
    if (i >= cards.length) {
      nope.disabled = like.disabled = true;
      if (!liked.length) { picks.textContent = 'Picky! 😤 Then it’s a surprise.'; done.querySelector('span').textContent = 'Surprise me then'; done.style.visibility = ''; fadeIn(done, { y: 12 }); }
    }
  };
  deck.addEventListener('pointerdown', (e) => {
    const c = cards[i]; if (!c || !c.contains(e.target)) return;
    e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch { /* not a live pointer */ }
    const x0 = e.clientX, y0 = e.clientY, t0 = performance.now(), yesMark = c.querySelector('.like'), nahMark = c.querySelector('.nope'); let dx = 0, dy = 0;
    c.style.transition = 'none';
    const move = (ev) => { dx = ev.clientX - x0; dy = ev.clientY - y0; c.style.transform = `translate(${dx}px, ${dy * 0.3}px) rotate(${dx * 0.07}deg)`; yesMark.style.opacity = clamp(dx / 90).toFixed(2); nahMark.style.opacity = clamp(-dx / 90).toFixed(2); };
    const up = () => {
      c.removeEventListener('pointermove', move); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up);
      const speed = Math.abs(dx) / Math.max(1, performance.now() - t0);
      if (Math.abs(dx) > deck.clientWidth * 0.28 || (speed > 0.55 && Math.abs(dx) > 24)) fly(Math.sign(dx));
      else { c.style.transition = ''; c.style.transform = ''; yesMark.style.opacity = nahMark.style.opacity = ''; }
    };
    c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  });
  nope.addEventListener('click', () => fly(-1)); like.addEventListener('click', () => fly(1));
  s.addEventListener('keydown', (e) => { if (e.target.closest('input')) return; if (e.key === 'ArrowLeft') fly(-1); else if (e.key === 'ArrowRight') fly(1); });
  layout();
  await enter(stage, s, [...s.children].filter((x) => x !== done));
  if (!calm()) anim(cards[0], [{ transform: 'none' }, { transform: 'translateX(-9%) rotate(-5deg)' }, { transform: 'translateX(9%) rotate(5deg)' }, { transform: 'none' }], { duration: 1200, delay: 300, easing: EASE.io, fill: 'none' });
  await next;
  A.place = liked.length ? liked.slice(0, 3).map((x) => x.name).join(' + ') + (liked.length > 3 ? ` +${liked.length - 3}` : '') : 'A surprise';
}

// ── 6 · Food: the wheel decides ─────────────────────────────────────────────────────────────────────────────────────
/** For a CSS cubic-bezier easing: at what part of the time it reaches progress p. */
function timeAt([x1, y1, x2, y2]) {
  const B = (s, a, b) => 3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s;
  return (p) => { let lo = 0, hi = 1; for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (B(m, y1, y2) < p) lo = m; else hi = m; } return B((lo + hi) / 2, x1, x2); };
}
function wheelSvg() {
  const R = 100, fill = ['#c8323c', '#f6ead6', '#f3c37a', '#2b2140'], ink = ['#fff4e2', '#3a1a0a', '#3a1a0a', '#f6ead6'];
  const pt = (deg) => { const a = ((deg - 90) * Math.PI) / 180; return `${(R * Math.cos(a)).toFixed(2)} ${(R * Math.sin(a)).toFixed(2)}`; };
  const slices = FOOD.map(([em, name], i) => `<path d="M0 0L${pt(i * 45 - 22.5)}A${R} ${R} 0 0 1 ${pt(i * 45 + 22.5)}Z" fill="${fill[i % 4]}"/><g transform="rotate(${i * 45})" fill="${ink[i % 4]}"><text class="em" y="-71">${em}</text><text class="lb" y="-47">${name}</text></g>`).join('');
  const lines = FOOD.map((_, i) => `<path d="M0 0L${pt(i * 45 + 22.5)}"/>`).join('');
  return `<svg viewBox="-100 -100 200 200" aria-hidden="true"><defs><radialGradient id="dtSheen"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></radialGradient></defs>${slices}<g stroke="rgba(0,0,0,.2)" stroke-width=".8">${lines}</g><circle r="100" fill="url(#dtSheen)"/></svg>`;
}
const bulbRing = (o) => `<svg viewBox="-112 -112 224 224" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => { const a = ((i * 2 + o) * 15 * Math.PI) / 180; return `<circle cx="${(105 * Math.cos(a)).toFixed(1)}" cy="${(105 * Math.sin(a)).toFixed(1)}" r="3.2"/>`; }).join('')}</svg>`;
const RIM = `<svg viewBox="-112 -112 224 224" aria-hidden="true"><circle r="111" fill="#1a1322"/><circle r="111" fill="none" stroke="#f3c37a" stroke-opacity=".5" stroke-width="1.2"/></svg><i class="b1">${bulbRing(0)}</i><i class="b2">${bulbRing(1)}</i>`;

async function food(ctx, stage, A, fx) {
  const s = stage.scene('dt-plan.dt-food');
  const title = heading('What are we ', 'eating', '?'), sub = h('p.dt-sub', { text: 'Spin it. No arguing with the wheel.' });
  const wheel = h('div.dt-wheel', { html: wheelSvg() });
  const pointer = h('i.dt-pointer', { html: '<svg viewBox="0 0 30 40" aria-hidden="true"><path d="M3 3h24L15 37z" fill="url(#dtPtr)" stroke="#7a4b16" stroke-width="1"/><defs><linearGradient id="dtPtr" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff3cf"/><stop offset=".6" stop-color="#f3c37a"/><stop offset="1" stop-color="#c98f3a"/></linearGradient></defs></svg>' });
  const hub = h('button.dt-hub', { type: 'button', 'aria-label': 'Spin the wheel' }, h('span', { text: 'Spin' }));
  const box = h('div.dt-wheelbox', {}, h('div.dt-rim', { html: RIM }), wheel, h('i.dt-gloss', { 'aria-hidden': 'true' }), pointer, hub);
  const result = h('p.dt-result', { 'aria-live': 'polite' });
  const again = h('button.pl-btn.ghost.dt-again', { type: 'button' }, h('span', { text: 'Spin again' }));
  const lock = goBtn('Lock it in'), next = tap(lock);
  const row = h('div.dt-row2', {}, again, lock); row.style.visibility = 'hidden';
  s.append(steps(2), title, sub, box, result, row);
  let rot = 0, busy = false, chosen = null;
  const E = [0.1, 0.7, 0.1, 1], at = timeAt(E);
  const spin = async () => {
    if (busy) return; busy = true; hub.disabled = true; again.disabled = true; result.textContent = ''; sfx.whoosh();
    const k = Math.floor(Math.random() * FOOD.length), from = rot;
    const to = from + 360 * (calm() ? 1 : 5) + ((((-k * 45 + rnd(-15, 15) - from) % 360) + 360) % 360); // slice k stops under the pointer
    rot = to;
    const dur = calm() ? 900 : 4800;
    for (let a = Math.ceil((from - 22.5) / 45) * 45 + 22.5; a < to; a += 45) { // a line between two slices passes the pointer
      const ms = at((a - from) / (to - from)) * dur; sfx.tick(ms / 1000);
      if (!calm()) setTimeout(() => anim(pointer, [{ transform: 'rotate(-24deg)' }, { transform: 'none' }], { duration: 170, easing: EASE.out }), ms);
    }
    wheel.getAnimations().forEach((x) => x.cancel());
    await anim(wheel, [{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }], { duration: dur, easing: `cubic-bezier(${E.join(',')})` });
    chosen = FOOD[k];
    result.replaceChildren(h('b', { text: chosen[1] }), ` it is! ${chosen[0]}`);
    anim(result, [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: EASE.spring });
    const p = centre(pointer, stage); burst(fx, p[0], p[1] + 24, { kind: 'confetti', n: 26, colors: GOLD, power: 0.9 }); sfx.chime(); buzz([10, 30, 10]);
    if (row.style.visibility) { row.style.visibility = ''; fadeIn(row, { y: 10 }); }
    hub.disabled = false; again.disabled = false; busy = false;
  };
  hub.addEventListener('click', spin); again.addEventListener('click', spin);
  await enter(stage, s, [...s.children].filter((x) => x !== row));
  await next;
  A.food = chosen ? chosen[1] : '';
}

// ── 7 · Meet-up ─────────────────────────────────────────────────────────────────────────────────────────────────────
async function meet(ctx, stage, A) {
  const s = stage.scene('dt-plan.dt-meet');
  const title = heading('Where do we ', 'meet up', '?'), sub = h('p.dt-sub', { text: `${ctx.from} promises to be early` });
  const tiles = h('div.dt-tiles', { role: 'group', 'aria-label': 'Where to meet' }, ...MEET.map((m) => h('button.dt-tile', { type: 'button', 'aria-pressed': 'false', 'data-id': m.id }, h('i', { text: m.emoji, 'aria-hidden': 'true' }), h('span', { text: m.label }))));
  const input = h('input', { type: 'text', maxlength: '60', placeholder: 'Type the place…', 'aria-label': 'The meet-up place', enterkeyhint: 'done', autocomplete: 'off' });
  const other = h('div.dt-other', { hidden: true }, input);
  const go = goBtn('Meet you there'), next = tap(go); go.disabled = true;
  let pickd = null;
  tiles.addEventListener('click', (e) => {
    const b = e.target.closest('.dt-tile'); if (!b) return;
    [...tiles.children].forEach((t) => t.setAttribute('aria-pressed', String(t === b)));
    pickd = MEET.find((m) => m.id === b.dataset.id); go.disabled = false; sfx.pop(); buzz(8);
    anim(b.firstChild, [{ transform: 'translateY(-30%) scale(1.3)' }, { transform: 'none' }], { duration: 520, easing: EASE.spring });
    const show = pickd.id === 'other';
    if (show && other.hidden) { other.hidden = false; fadeIn(other, { y: 8 }); input.focus({ preventScroll: true }); } else if (!show) other.hidden = true;
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go.click(); } });
  s.append(steps(3), title, sub, tiles, other, go);
  await enter(stage, s, [...s.children]);
  await next;
  A.meet = pickd.id === 'other' ? input.value.trim() || 'Somewhere else' : pickd.label;
  sfx.ding();
}

// ── 8 · How excited, and a note ─────────────────────────────────────────────────────────────────────────────────────
async function mood(ctx, stage, A, fx) {
  const s = stage.scene('dt-plan.dt-mood');
  const title = heading('How ', 'excited', ' are you?');
  const face = h('p.dt-face', { 'aria-hidden': 'true' }, h('span', { text: '😊' }));
  const level = h('p.dt-level', { 'aria-live': 'polite', text: 'Happy' });
  const range = h('input.dt-range', { type: 'range', min: '0', max: '100', step: '1', value: '40', 'aria-label': 'How excited are you?' });
  const scale = h('p.dt-scale', { 'aria-hidden': 'true' }, h('span', { text: 'chill' }), h('span', { text: 'can’t sleep' }));
  const note = h('input.dt-note', { type: 'text', maxlength: '60', placeholder: `A note for ${ctx.from} (optional)`, 'aria-label': `A note for ${ctx.from}, optional`, autocomplete: 'off', enterkeyhint: 'done' });
  const go = goBtn('Print our ticket'), next = tap(go);
  const LV = [[0, '🙂', 'Calm'], [20, '😊', 'Happy'], [45, '😍', 'Kilig'], [70, '🤩', 'Very kilig'], [92, '🥵', 'Can’t sleep tonight']];
  let lvl = null, lastV = 40, lastHeart = 0, maxed = false;
  const set = (quiet = false) => {
    const v = +range.value, L = LV.filter((l) => v >= l[0]).pop();
    range.style.setProperty('--v', v + '%'); face.style.setProperty('--k', (0.78 + v / 230).toFixed(3));
    if (L !== lvl) { lvl = L; face.firstChild.textContent = L[1]; level.textContent = L[2]; if (!quiet) { anim(face.firstChild, [{ transform: 'scale(.6) rotate(-12deg)' }, { transform: 'none' }], { duration: 420, easing: EASE.spring }); sfx.pop(); } }
    const now = performance.now();
    if (!quiet && v > lastV && now - lastHeart > 110 && !calm()) { lastHeart = now; const c = centre(face, stage); burst(fx, c[0] + rnd(-30, 30), c[1], { kind: 'heart', n: 1 + Math.round(v / 35), colors: ['#ff4d6d', '#ff8fa3', '#f3c37a'], power: 0.45, gravity: -0.25, size: 0.9 }); }
    if (v >= 100 && !maxed) { maxed = true; const c = centre(face, stage); burst(fx, c[0], c[1], { kind: 'heart', n: 28, colors: ['#ff2e63', '#ff8fa3', '#ffffff'], power: 1.1 }); sfx.sparkle(); buzz([10, 30, 10, 30]); level.textContent = 'SAME 🥹'; }
    if (v < 100) maxed = false;
    lastV = v;
  };
  range.addEventListener('input', () => set());
  note.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); note.blur(); } });
  set(true);
  s.append(steps(4), title, face, level, range, scale, note, go);
  await enter(stage, s, [...s.children]);
  await next;
  A.excitement = +range.value; A.note = note.value.trim();
}

// ── 9 · The ticket: it prints, it is torn, it is stamped ────────────────────────────────────────────────────────────
async function ticket(ctx, stage, A, fx) {
  const s = stage.scene('dt-tix');
  const rows = [['Date', A.day], ['Time', A.time], ['Place', A.place], ['Food', A.food], ['Meet', A.meet]].filter((r) => r[1]);
  if (A.note) rows.push(['Note', `“${A.note}”`]);
  const no = String(Math.floor(rnd(1, 999999))).padStart(6, '0');
  const dds = rows.map(([, v]) => h('dd', { 'data-v': v }));
  const stamp = h('i.dt-tk-ok', { 'aria-hidden': 'true' }, h('span', { text: 'Confirmed' }));
  const main = h('div.dt-tk-main', {},
    h('p.dt-tk-admit', {}, h('span', { text: 'Admit two' }), h('span', { text: 'Row L · Seats 1–2' })),
    h('h2.dt-tk-title', {}, 'Date ', h('em', { text: 'Night' })), h('p.dt-tk-star', { text: `${ctx.from} & ${ctx.to}` }),
    h('dl.dt-tk-rows', {}, ...rows.flatMap(([k], i) => [h('dt', { text: k }), dds[i]])), stamp);
  const stub = h('button.dt-tk-stub', { type: 'button', 'aria-label': 'Tear the stub to confirm the date' }, h('span.dt-tk-no', { text: `No. ${no}` }), h('i.dt-tk-code', { 'aria-hidden': 'true' }));
  const tk = h('div.dt-ticket', {}, main, stub);
  const eye = h('p.dt-tk-eye', { text: 'Printing your ticket…' });
  const hint = h('p.dt-tk-hint', {}, h('i', { text: '✂', 'aria-hidden': 'true' }), ' Tear the stub to confirm');
  const save = h('button.pl-btn.ghost.dt-save', { type: 'button' }, h('span', { text: 'Save the ticket' }));
  const next = goBtn(ctx.reel ? 'Watch the trailer' : 'See you there'), onward = tap(next);
  const row = h('div.dt-row2', {}, save, next);
  const foot = h('div.dt-tk-foot', {}, hint, row);
  hint.style.visibility = 'hidden'; row.style.visibility = 'hidden'; tk.style.opacity = 0;
  s.append(eye, tk, foot);
  await stage.show(s, { how: 'zoom' });
  tk.style.opacity = ''; sfx.loop('printer', { f0: 900, q: 1.4, vol: 0.05, trem: 24 });
  await anim(tk, [{ transform: 'translateY(30%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 300 : 1300, easing: EASE.out });
  sfx.stop('printer');
  for (const dd of dds) await typeIn(dd, dd.dataset.v);
  eye.textContent = 'One last thing';
  hint.style.visibility = ''; fadeIn(hint, { y: 8 }); if (!calm()) hint.classList.add('pulse');
  await tearable(stub);
  sfx.rip(); buzz([8, 20, 8]); hint.classList.remove('pulse'); hint.style.visibility = 'hidden';
  anim(stub, [{ transform: getComputedStyle(stub).transform }, { transform: 'translate(8%, 46%) rotate(10deg)', opacity: 0 }], { duration: calm() ? 200 : 900, easing: EASE.in }).then(() => (stub.style.visibility = 'hidden'));
  await wait(calm() ? 100 : 320);
  stamp.style.visibility = 'visible';
  await anim(stamp, [{ transform: 'rotate(-14deg) scale(2.6)', opacity: 0 }, { transform: 'rotate(-14deg) scale(1)', opacity: 0.94 }], { duration: 300, easing: EASE.snap });
  sfx.stamp(); buzz(30);
  anim(tk, [{ transform: 'none' }, { transform: 'translateY(1.2%) scale(.99)' }, { transform: 'none' }], { duration: 260 });
  const c = centre(stamp, stage); burst(fx, c[0], c[1], { kind: 'confetti', n: 36, colors: GOLD, power: 1.2 }); sfx.cheer();
  eye.textContent = 'It’s official 🎟️';
  ctx.send({ yes: true, noTries: A.noTries, day: A.day, time: A.time, place: A.place, food: A.food, meet: A.meet, note: A.note || '', excitement: A.excitement ?? 0 });
  const png = ticketPicture(ctx, rows, no);
  row.style.visibility = ''; fadeIn(row, { y: 14 });
  save.addEventListener('click', async () => { const blob = await png; if (blob) keep(blob, 'date-night-ticket.png'); });
  await onward;
}

async function typeIn(el, text) {
  const ch = Array.from(String(text));
  if (calm()) { el.textContent = text; return; }
  for (let i = 1; i <= ch.length; i++) { el.textContent = ch.slice(0, i).join(''); if (i % 2) sfx.key(); await wait(i === ch.length ? 110 : 26); }
}

/** A tap on the stub, or pulling it down, tears it off. */
function tearable(stub) {
  return new Promise((resolve) => {
    let y0 = null, done = false;
    const end = () => { if (done) return; done = true; resolve(); };
    stub.addEventListener('click', end);
    stub.addEventListener('pointerdown', (e) => { y0 = e.clientY; try { stub.setPointerCapture(e.pointerId); } catch { /* not a live pointer */ } });
    stub.addEventListener('pointermove', (e) => { if (y0 === null || done) return; const dy = clamp(e.clientY - y0, 0, 70); stub.style.transform = `translateY(${dy * 0.45}px) rotate(${dy * 0.07}deg)`; if (dy > 46) end(); });
    const up = () => { y0 = null; if (!done) stub.style.transform = ''; };
    stub.addEventListener('pointerup', up); stub.addEventListener('pointercancel', up);
  });
}

/** Shares the picture where the phone can, or downloads it. */
async function keep(blob, name) {
  const file = new File([blob], name, { type: 'image/png' });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

/** The ticket as a picture to keep (1080 × 1350). */
export async function ticketPicture(ctx, rows, no) {
  try { await Promise.all(['400 100px "Instrument Serif"', 'italic 400 100px "Instrument Serif"', '800 40px "Google Sans Flex"', '600 40px "Google Sans Flex"'].map((f) => document.fonts.load(f))); } catch { /* fallback fonts */ }
  const W = 1080, H = 1350, c = h('canvas', { width: W, height: H }), g = c.getContext('2d'), t = h('canvas', { width: W, height: H }), k = t.getContext('2d');
  if (!g || !k) return null;
  const serif = '"Instrument Serif", Georgia, serif', sans = '"Google Sans Flex", system-ui, sans-serif', ink = '#2a1606', red = '#c8323c';
  const sky = g.createRadialGradient(W / 2, -160, 60, W / 2, 320, 1300); sky.addColorStop(0, '#4a2c55'); sky.addColorStop(0.45, '#1c1328'); sky.addColorStop(1, '#0b0910');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255, 226, 160, ${rnd(0.08, 0.35).toFixed(2)})`; g.beginPath(); g.arc(rnd(0, W), rnd(0, H), rnd(1, 3), 0, Math.PI * 2); g.fill(); }
  const X = 120, Y = 130, TW = W - 240, MAIN = 820, ALL = 1030;
  const round = (x, y, w, hh, r) => { k.beginPath(); k.moveTo(x + r, y); k.arcTo(x + w, y, x + w, y + hh, r); k.arcTo(x + w, y + hh, x, y + hh, r); k.arcTo(x, y + hh, x, y, r); k.arcTo(x, y, x + w, y, r); k.closePath(); };
  const dot = (x, y, r) => { k.beginPath(); k.arc(x, y, r, 0, Math.PI * 2); k.fill(); };
  round(X, Y, TW, ALL, 38); k.fillStyle = '#f6ead6'; k.fill();
  k.save(); round(X, Y, TW, ALL, 38); k.clip(); k.fillStyle = '#ecdcbc'; k.fillRect(X, Y + MAIN, TW, ALL - MAIN); k.restore();
  k.strokeStyle = 'rgba(200, 50, 60, .5)'; k.lineWidth = 3; round(X + 26, Y + 26, TW - 52, MAIN - 52, 22); k.stroke();
  const line = (txt, font, color, x, y, align = 'left', max = 0, spacing = 0) => {
    k.font = font; k.fillStyle = color; k.textAlign = align; k.letterSpacing = spacing + 'px';
    if (max) { let size = parseFloat(font.match(/(\d+)px/)[1]); while (k.measureText(txt).width > max && size > 20) { size -= 2; k.font = font.replace(/\d+px/, size + 'px'); } }
    k.fillText(txt, x, y); k.letterSpacing = '0px';
  };
  line('ADMIT TWO', `800 28px ${sans}`, red, X + 70, Y + 100, 'left', 0, 9);
  line('ROW L · SEATS 1–2', `700 24px ${sans}`, '#9a7b58', X + TW - 70, Y + 100, 'right', 0, 4);
  k.font = `400 150px ${serif}`; const w1 = k.measureText('Date ').width; k.font = `italic 400 150px ${serif}`; const w2 = k.measureText('Night').width;
  const tx = X + (TW - w1 - w2) / 2; line('Date ', `400 150px ${serif}`, ink, tx, Y + 250); line('Night', `italic 400 150px ${serif}`, red, tx + w1, Y + 250);
  line(`${ctx.from} & ${ctx.to}`, `600 40px ${sans}`, '#6b4a2a', X + TW / 2, Y + 318, 'center', TW - 160);
  k.setLineDash([10, 10]); k.strokeStyle = 'rgba(42, 22, 6, .25)'; k.lineWidth = 2; k.beginPath(); k.moveTo(X + 70, Y + 368); k.lineTo(X + TW - 70, Y + 368); k.stroke(); k.setLineDash([]);
  const step = Math.min(84, 400 / rows.length);
  rows.forEach(([label, value], i) => {
    const y = Y + 430 + i * step;
    line(label.toUpperCase(), `800 24px ${sans}`, '#9a7b58', X + 70, y, 'left', 0, 5);
    line(value, `700 40px ${sans}`, ink, X + 250, y + 4, 'left', TW - 320);
  });
  k.save(); k.translate(X + TW - 230, Y + 600); k.rotate((-14 * Math.PI) / 180); k.globalAlpha = 0.9; k.globalCompositeOperation = "multiply"; k.strokeStyle = red; k.lineWidth = 7;
  k.font = `900 58px ${sans}`; k.letterSpacing = '6px'; const sw = k.measureText('CONFIRMED').width + 50;
  k.strokeRect(-sw / 2, -50, sw, 100); k.lineWidth = 2.5; k.strokeRect(-sw / 2 + 12, -38, sw - 24, 76); k.fillStyle = red; k.textAlign = 'center'; k.fillText('CONFIRMED', 0, 21); k.letterSpacing = '0px'; k.restore();
  k.globalCompositeOperation = 'destination-out';
  dot(X, Y + MAIN, 32); dot(X + TW, Y + MAIN, 32);
  for (let x = X + 56; x < X + TW - 40; x += 24) dot(x, Y + MAIN, 4.5);
  k.globalCompositeOperation = 'source-over';
  line(`No. ${no}`, `800 34px ${sans}`, ink, X + 70, Y + MAIN + 112, 'left', 0, 3);
  let bx = X + TW - 400; k.fillStyle = ink; while (bx < X + TW - 70) { const bw = [3, 3, 5, 8][Math.floor(Math.random() * 4)]; k.fillRect(bx, Y + MAIN + 62, bw, 92); bx += bw + [3, 4, 6][Math.floor(Math.random() * 3)]; }
  g.save(); g.shadowColor = 'rgba(0, 0, 0, .55)'; g.shadowBlur = 70; g.shadowOffsetY = 30; g.drawImage(t, 0, 0); g.restore();
  g.font = `600 26px ${sans}`; g.fillStyle = 'rgba(246, 234, 214, .55)'; g.textAlign = 'center'; g.fillText('Made with Lorcove', W / 2, H - 70);
  return new Promise((r) => c.toBlob((b) => r(b), 'image/png'));
}

// ── 10 · The trailer ────────────────────────────────────────────────────────────────────────────────────────────────
async function trailer(ctx, stage, A) {
  if (!ctx.reel) return; // the reel is a Premium extra the creator turns on (kit.js context)
  const items = [{ type: 'title', text: 'Coming soon', sub: [A.day, A.time].filter(Boolean).join(' · ') }];
  for (let i = 0; i < 3; i++) {
    if (ctx.videos[i]) items.push(ctx.videos[i]);
    if (ctx.pics.me[i]) items.push({ type: 'image', ...ctx.pics.me[i], alt: ctx.me });
    if (ctx.pics.you[i]) items.push({ type: 'image', ...ctx.pics.you[i], alt: ctx.you });
  }
  if (items.length < 3) return;
  items.push({ type: 'title', text: `${ctx.me} & ${ctx.you}`, sub: 'in Date Night' });
  const s = stage.scene('dt-trailer'), st = stories(items, { cls: 'dt-st', label: 'The trailer', titleMs: 2200 });
  s.append(st, h('p.dt-tr-tag', {}, h('i', { 'aria-hidden': 'true' }), 'Official trailer'));
  await stage.show(s, { how: 'fade', dur: 600 });
  await st.play(); st.stop();
}

// ── 11 · See you then ───────────────────────────────────────────────────────────────────────────────────────────────
async function theEnd(ctx, stage, A, finale) {
  const s = stage.scene('dt-end');
  const pair = h('div.dt-pair', {}, photo(ctx.pics.you[0], 'p1', ctx.you), photo(ctx.pics.me[0], 'p2', ctx.me));
  const l1 = words(`See you ${A.dayWord || 'soon'},`, 'p', 'dt-e1'), l2 = words(`${ctx.to}.`, 'h2', 'dt-e2');
  const msg = ctx.text('message').split(/\n+/).filter(Boolean).map((t) => words(t, 'p', 'dt-e3'));
  const sign = h('p.dt-sign', { text: `— ${ctx.from}` });
  s.append(h('i.dt-spot', { 'aria-hidden': 'true' }), pair, h('div.dt-ebox', {}, l1, l2, ...msg, sign));
  [pair, l1, l2, sign, ...msg].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'fade', dur: 900 });
  pair.style.opacity = ''; fadeIn(pair, { y: 24, scale: 0.92 });
  await wait(300); l1.style.opacity = ''; await rise(l1, { stagger: 60 });
  l2.style.opacity = ''; fit(l2, 0.5); sfx.chime(); await rise(l2, { stagger: 0, dur: 900 });
  for (const m of msg) { m.style.opacity = ''; await rise(m, { stagger: 40, dur: 600 }); }
  sign.style.opacity = ''; await fadeIn(sign, { y: 6 });
  finale(s);
}
