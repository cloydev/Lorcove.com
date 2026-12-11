// The Know-Me Show: a TV game show about the sender, and the one who opens it is tonight's contestant. Five questions the
// sender answered in the editor (fields q1…q5), fifteen seconds each, two lifelines (cut two, the crowd), points for speed
// and a streak. Then the results with a rank and a prize, every answer gone over, their moments, and a certificate.
import { h } from '../lib/dom.js';
import { anim, words, rise, fadeIn, fadeOut, wait, burst, buzz, sfx, stories, photo, EASE, calm, rnd, pick, tap, centre } from './kit.js';

/** How the host asks each question (the fields' own labels speak to the creator). */
const ASK = { q1: 'What’s my comfort food?', q2: 'When I’m sad, what do I do?', q3: 'What’s my love language?', q4: 'What’s my dream date?', q5: 'Who fell first?' };
const SECONDS = 15, LETTERS = ['A', 'B', 'C', 'D'];
const RIGHT = ['Yesss! 😍', 'You know me so well 🥹', 'Correct! Kiss later 😘', 'Ding ding ding! 💖', 'Okay, you studied 😳'];
const WRONG = ['Huh?! 😤', 'We need to talk 😅', 'Ouch. That hurt 💔', 'Seriously?! 🙄', 'Wrong… but I still love you 😌'];
const LATE = ['Time’s up! ⏰', 'Too slow, babe 🐢'];
const RANKS = [[5, 'Soulmate, certified 💍'], [4, 'Basically my other half 💞'], [3, 'Getting there 😊'], [2, 'We need more dates 😅'], [0, 'Who are you?! 😂']];
const CONFETTI = ['#ff7a2f', '#ff3d8b', '#ffcf4a', '#19d3b5', '#8f6bff', '#ffffff'];

const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

// ── Sounds of a studio, made on the spot ─────────────────────────────────────────────────────────────────────────────
const S = {
  sting() { [[392, 0], [523, 0.09], [659, 0.18], [784, 0.27]].forEach(([f, at]) => { sfx.tone('sawtooth', f, f, 0.22, 0.05, at); sfx.tone('square', f * 2, f * 2, 0.12, 0.025, at); }); sfx.tone('sawtooth', 1046, 1046, 0.6, 0.06, 0.38); },
  lock() { sfx.tone('square', 330, 330, 0.08, 0.06); sfx.tone('square', 440, 440, 0.18, 0.06, 0.08); },
  roll(sec = 1.1) { for (let i = 0; i < sec * 22; i++) sfx.noise(0.03, { f0: 1800, q: 0.8, vol: 0.05 + 0.1 * (i / (sec * 22)), at: i / 22 }); },
  right() { sfx.ding(); [523, 659, 784].forEach((f, i) => sfx.tone('triangle', f, f, 0.28, 0.08, 0.05 + i * 0.06)); },
  wrong() { sfx.tone('sawtooth', 140, 120, 0.55, 0.09); sfx.tone('square', 147, 125, 0.55, 0.05); },
  cut() { sfx.zip(); sfx.tone('triangle', 900, 300, 0.2, 0.08, 0.1); },
  crowd() { sfx.noise(1.2, { f0: 700, f1: 1100, q: 0.5, vol: 0.09, attack: 0.15 }); },
  flap() { sfx.noise(0.015, { f0: 3200, q: 2, vol: 0.12 }); },
};

export async function play(ctx, stage, fx, { finale, alive }) {
  const G = { picks: [], right: 0, points: 0, streak: 0, best: 0, used: { cut: false, crowd: false }, log: [] };
  const qs = questions(ctx);
  await opening(ctx, stage, fx);
  await rounds(ctx, stage, fx, qs, G, alive);
  if (!alive()) return;
  ctx.send({ picks: G.picks.join(','), score: G.right, points: G.points, lifelines: (G.used.cut ? 1 : 0) + (G.used.crowd ? 1 : 0) });
  await results(ctx, stage, fx, G);
  await review(ctx, stage, qs, G);
  await moments(ctx, stage);
  await certificate(ctx, stage, fx, G, finale);
}

/** The five questions as the page plays them: the right answer from the draft, the choices in a new order each time. */
function questions(ctx) {
  return Object.keys(ASK).map((id) => {
    const f = ctx.T.fields.find((x) => x.id === id) || { choices: [] };
    const right = String(ctx.D.fields[id] || f.default || (f.choices[0] || {}).id || '');
    const choices = f.choices.map((c) => {
      const m = /^(\S+)\s+(.+)$/u.exec(c.label) || [null, '•', c.label];
      const text = id === 'q5' && c.id === 'me' ? ctx.from : id === 'q5' && c.id === 'you' ? ctx.to : m[2];
      return { id: c.id, icon: m[1], text };
    });
    return { id, ask: ASK[id], right, choices: shuffle(choices) };
  });
}

// ── The studio: backdrop, lights and the logo ────────────────────────────────────────────────────────────────────────
const set = () => h('div.qz-set', { 'aria-hidden': 'true' }, h('i.qz-burst'), h('i.qz-arch', {}, ...Array.from({ length: 21 }, (_, i) => h('b', { style: { '--a': `${(i * 9).toFixed(1)}deg`, '--i': String(i) } }))), h('i.qz-floor'), h('i.qz-beam.l'), h('i.qz-beam.r'));
export const logo = (cls = '') => h(`div.qz-logo${cls ? '.' + cls : ''}`, { role: 'img', 'aria-label': 'The Know-Me Show' }, h('span.t', { text: 'The' }), h('span.k', { text: 'Know-Me' }), h('span.s', {}, h('b', { text: 'Show' })));

// ── 1 · On air ───────────────────────────────────────────────────────────────────────────────────────────────────────
async function opening(ctx, stage, fx) {
  const s = stage.scene('qz-open');
  const onair = h('p.qz-onair', {}, h('i'), h('span', { text: 'On air' }));
  const lg = logo();
  const host = h('div.qz-host', {}, h('div.qz-av', {}, photo(ctx.fromPics[0], 'qz-face', ctx.from)), h('p.qz-plate', {}, h('small', { text: 'Your host' }), h('b', { text: ctx.from })));
  const bubble = h('p.qz-bubble', {}, words(ctx.text('line1'), 'span', 'qz-line'));
  const who = h('p.qz-who', {}, h('small', { text: 'Tonight’s contestant' }), h('b', { text: ctx.to }));
  const rules = h('ul.qz-rules', {}, ...[['5', 'questions about me'], ['15', 'seconds each'], ['2', 'lifelines']].map(([n, t]) => h('li', {}, h('b', { text: n }), h('span', { text: t }))));
  const go = h('button.pl-btn.qz-go', { type: 'button' }, h('span', { text: 'Let’s play!' }), h('i', { text: '🎤', 'aria-hidden': 'true' }));
  s.append(set(), onair, lg, host, bubble, who, rules, go);
  [onair, lg, host, bubble, who, rules, go].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'flash', dur: 900 });
  onair.style.opacity = ''; fadeIn(onair, { y: -10 }); S.sting(); sfx.cheer();
  lg.style.opacity = ''; await anim(lg, [{ transform: 'scale(2.4) rotate(-8deg)', opacity: 0 }, { transform: 'scale(.94) rotate(1deg)', opacity: 1, offset: 0.62 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 300 : 900, easing: EASE.out });
  const c = centre(lg, stage); burst(fx, c[0], c[1], { kind: 'confetti', n: 46, colors: CONFETTI, power: 1.2 }); buzz([12, 40, 12]);
  host.style.opacity = ''; anim(host, [{ transform: 'translateX(-120%) rotate(-10deg)' }, { transform: 'none' }], { duration: calm() ? 200 : 800, easing: EASE.spring });
  await wait(420); bubble.style.opacity = ''; fadeIn(bubble, { y: 10, scale: 0.9 }); await rise(bubble.firstChild, { stagger: 60 });
  who.style.opacity = ''; fadeIn(who, { y: 12 });
  await wait(300); rules.style.opacity = ''; fadeIn(rules, { y: 14 });
  await wait(350); go.style.opacity = ''; fadeIn(go, { y: 14 }); if (!calm()) go.prepend(h('b.halo', { 'aria-hidden': 'true' }));
  await tap(go); sfx.clap();
}

// ── 2 · Five questions ───────────────────────────────────────────────────────────────────────────────────────────────
async function rounds(ctx, stage, fx, qs, G, alive) {
  const s = stage.scene('qz-play');
  const dots = h('span.qz-dots', { 'aria-hidden': 'true' }, ...qs.map(() => h('i')));
  const qn = h('p.qz-qn', {}, h('span', { text: 'Question 1 of 5' }), dots);
  const pts = h('p.qz-pts', {}, h('small', { text: 'Points' }), h('b', { text: '0' }));
  const ring = h('i.qz-ring', { html: '<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="bg" cx="50" cy="50" r="46"/><circle class="fg" cx="50" cy="50" r="46" pathLength="100"/></svg>' });
  const secs = h('b.qz-secs', { text: String(SECONDS), 'aria-hidden': 'true' });
  const av = h('div.qz-av.sm', {}, photo(ctx.fromPics[0], 'qz-face', ctx.from), ring, secs);
  const ask = h('h2.qz-ask.kw');
  const say = h('div.qz-say', {}, h('small', { text: ctx.from }), ask);
  const answers = h('div.qz-ans', { role: 'group', 'aria-label': 'Answers' });
  const cutBtn = h('button.qz-life', { type: 'button', 'aria-label': 'Cut two: takes away two wrong answers' }, h('i', { text: '✂️', 'aria-hidden': 'true' }), h('span', { text: 'Cut two' }));
  const crowdBtn = h('button.qz-life', { type: 'button', 'aria-label': 'Crowd vote: see what the studio thinks' }, h('i', { text: '📣', 'aria-hidden': 'true' }), h('span', { text: 'Crowd vote' }));
  const hint = h('p.qz-hint', { 'aria-live': 'polite', text: 'Tap your answer' });
  const streak = h('p.qz-streak', { 'aria-hidden': 'true' });
  s.append(set(), h('header.qz-top', {}, qn, pts), h('div.qz-hostrow', {}, av, say), answers, h('footer.qz-lifes', {}, cutBtn, crowdBtn), hint, streak);
  await stage.show(s, { how: 'up' });

  const ptsB = pts.querySelector('b');
  let shown = 0;
  const countTo = (to) => { const from = shown; shown = to; const t0 = performance.now(), d = 700; const step = (t) => { const k = Math.min(1, (t - t0) / d); ptsB.textContent = String(Math.round(from + (to - from) * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); };
  const host = (t) => { ask.replaceChildren(...words(t, 'span').childNodes); rise(ask, { stagger: 40, dur: 600 }); };

  for (let i = 0; i < qs.length; i++) {
    if (!alive()) return;
    const q = qs[i];
    qn.firstChild.textContent = `Question ${i + 1} of ${qs.length}`; dots.children[i].classList.add('now');
    s.classList.remove('low');
    hint.textContent = 'Tap your answer';
    const tiles = q.choices.map((c, k) => h('button.qz-a', { type: 'button', 'data-id': c.id, 'aria-label': `${LETTERS[k]}: ${c.text}` },
      h('i.qz-bar', { 'aria-hidden': 'true' }), h('span.qz-l', { text: LETTERS[k], 'aria-hidden': 'true' }), h('i.qz-ic', { text: c.icon, 'aria-hidden': 'true' }), h('span.qz-t', { text: c.text }), h('b.qz-pct', { 'aria-hidden': 'true' }), h('i.qz-mark', { 'aria-hidden': 'true' })));
    answers.replaceChildren(...tiles);
    host(q.ask); sfx.whoosh();
    // fill 'backwards' only: once in, the cards' own CSS rules again (dim, the press, the glow of the lock)
    tiles.forEach((t, k) => anim(t, [{ opacity: 0, transform: `translateY(${calm() ? 0 : 26}px)` }, { opacity: 1, transform: 'none' }], { duration: 520, delay: 160 + k * 90, fill: 'backwards' }));
    cutBtn.disabled = G.used.cut; crowdBtn.disabled = G.used.crowd;
    await wait(calm() ? 100 : 700);

    // the clock: a ring around the host, the last five seconds tick
    const fg = ring.querySelector('.fg');
    anim(fg, [{ strokeDashoffset: 0, stroke: '#19d3b5' }, { strokeDashoffset: 66, stroke: '#ffcf4a', offset: 0.66 }, { strokeDashoffset: 100, stroke: '#ff3d5c' }], { duration: SECONDS * 1000, easing: 'linear' });
    const t0 = performance.now();
    let left = SECONDS; secs.textContent = String(left);
    const clock = setInterval(() => {
      if (!alive()) { clearInterval(clock); return; }
      left = Math.max(0, SECONDS - Math.floor((performance.now() - t0) / 1000)); secs.textContent = String(left);
      if (left <= 5 && left > 0) { s.classList.add('low'); sfx.tick(); }
    }, 250);
    const lifeline = (e) => {
      const b = e.currentTarget, open = tiles.filter((t) => !t.disabled);
      if (b === cutBtn && !G.used.cut) {
        G.used.cut = true; cutBtn.disabled = true; S.cut();
        shuffle(open.filter((t) => t.dataset.id !== q.right)).slice(0, 2).forEach((t) => { t.disabled = true; t.classList.add('gone'); anim(t, [{ opacity: 1, transform: 'none' }, { opacity: 0.18, transform: 'scale(.94)' }], { duration: 420, easing: EASE.in }); });
        hint.textContent = 'Two wrong answers gone ✂️';
      }
      if (b === crowdBtn && !G.used.crowd) {
        G.used.crowd = true; crowdBtn.disabled = true; S.crowd();
        const right = open.find((t) => t.dataset.id === q.right), others = open.filter((t) => t !== right);
        const vote = Math.round(rnd(open.length > 2 ? 46 : 62, open.length > 2 ? 72 : 84)); // the crowd leans the right way, not always by much
        let spare = 100 - vote;
        others.forEach((t, k) => { const p = k === others.length - 1 ? spare : Math.round(spare * rnd(0.25, 0.6)); spare -= p; t.style.setProperty('--p', p + '%'); t.querySelector('.qz-pct').textContent = p + '%'; });
        if (right) { right.style.setProperty('--p', vote + '%'); right.querySelector('.qz-pct').textContent = vote + '%'; }
        answers.classList.add('crowd'); hint.textContent = 'The studio has spoken 📣';
      }
    };
    cutBtn.onclick = lifeline; crowdBtn.onclick = lifeline;
    let out = 0;
    const chosen = await new Promise((resolve) => {
      tiles.forEach((t) => t.addEventListener('click', () => resolve(t), { once: true }));
      out = setInterval(() => { if (!alive() || left <= 0) resolve(null); }, 100);
    });
    clearInterval(out); clearInterval(clock); fg.getAnimations().forEach((a) => a.pause());
    cutBtn.onclick = crowdBtn.onclick = null; cutBtn.disabled = crowdBtn.disabled = true;
    if (!alive()) return;
    tiles.forEach((t) => (t.disabled = true));
    const timeLeft = Math.max(0, SECONDS - (performance.now() - t0) / 1000);
    const pickedId = chosen ? chosen.dataset.id : '';
    G.picks.push(pickedId);
    const ok = pickedId !== '' && pickedId === q.right;
    const rightTile = tiles.find((t) => t.dataset.id === q.right);

    // locked in… the drumroll… the reveal
    if (chosen) {
      chosen.classList.add('lock'); S.lock(); buzz(10);
      tiles.forEach((t) => { if (t !== chosen) t.classList.add('dim'); });
      hint.textContent = 'Locked in… 🥁'; S.roll(calm() ? 0.3 : 1.1);
      await wait(calm() ? 300 : 1150);
    } else { hint.textContent = pick(LATE); S.wrong(); buzz([30, 40, 30]); }
    if (!alive()) return;
    if (rightTile) { rightTile.classList.remove('dim', 'gone'); rightTile.classList.add('right'); }
    if (ok) {
      G.right++; G.streak++; G.best = Math.max(G.best, G.streak);
      const gain = 100 + Math.round((timeLeft / SECONDS) * 75) + (G.streak > 1 ? 10 * (G.streak - 1) : 0);
      G.points += gain; S.right(); buzz([10, 30, 10]);
      const at = centre(chosen, stage); burst(fx, at[0], at[1], { kind: 'confetti', n: 30, colors: CONFETTI, power: 0.9 });
      const plus = h('b.qz-plus', { text: `+${gain}` }); chosen.append(plus);
      anim(plus, [{ transform: 'translate(-50%, 0) scale(.6)', opacity: 0 }, { transform: 'translate(-50%, -120%) scale(1.1)', opacity: 1, offset: 0.4 }, { transform: 'translate(-50%, -220%) scale(1)', opacity: 0 }], { duration: 1200, easing: EASE.out }).then(() => plus.remove());
      countTo(G.points);
      host(pick(RIGHT)); dots.children[i].classList.add('ok');
      if (G.streak > 1) { streak.textContent = `🔥 ${G.streak} in a row`; anim(streak, [{ opacity: 0, transform: 'translate(-50%, 20%) scale(.8)' }, { opacity: 1, transform: 'translate(-50%, 0) scale(1.05)', offset: 0.3 }, { opacity: 1, transform: 'translate(-50%, 0)', offset: 0.8 }, { opacity: 0, transform: 'translate(-50%, -30%)' }], { duration: 1600, fill: 'none' }); }
      hint.textContent = chosen ? 'Correct!' : '';
    } else {
      G.streak = 0;
      if (chosen) { chosen.classList.remove('lock'); chosen.classList.add('wrong'); S.wrong(); buzz([30, 40, 30]); anim(chosen, [{ transform: 'translateX(0)' }, { transform: 'translateX(-3%)' }, { transform: 'translateX(3%)' }, { transform: 'translateX(-2%)' }, { transform: 'translateX(0)' }], { duration: 420, fill: 'none' }); }
      host(chosen ? pick(WRONG) : pick(LATE)); dots.children[i].classList.add('no');
      hint.textContent = rightTile ? `It was ${rightTile.querySelector('.qz-t').textContent}` : '';
    }
    G.log.push({ q, picked: pickedId, ok });
    await wait(calm() ? 900 : 2100);
    fg.getAnimations().forEach((a) => a.cancel()); answers.classList.remove('crowd');
    await Promise.all(tiles.map((t, k) => anim(t, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(-30%)' }], { duration: 320, delay: k * 50, easing: EASE.in })));
  }
}

// ── 3 · The results ──────────────────────────────────────────────────────────────────────────────────────────────────
async function results(ctx, stage, fx, G) {
  const s = stage.scene('qz-result');
  const t1 = h('p.qz-r1', { text: 'And the results are in…' });
  const flap = (ch) => h('span.qz-flap', {}, h('b', { text: ch }));
  const board = h('div.qz-board', { role: 'img', 'aria-label': `${G.right} out of 5` }, flap('0'), h('span.qz-of', { text: '/5' }));
  const rank = h('p.qz-rank', { text: RANKS.find(([n]) => G.right >= n)[1] });
  const pts = h('p.qz-total', {}, h('b', { text: '0' }), h('span', { text: ' points' }), G.best > 1 ? h('em', { text: ` · best streak ${G.best} 🔥` }) : null);
  const note = G.right === 5 ? 'A perfect score. It’s all yours 🏆' : G.right >= 3 ? 'Close enough, it’s still yours 😌' : 'Yours anyway. Study date soon 😤';
  const prize = h('div.qz-prize', {}, h('small', { text: 'Your prize' }), h('p', { text: ctx.text('prize') }), h('em', { text: note }));
  const next = h('button.pl-btn.qz-next', { type: 'button' }, h('span', { text: 'See your answers' }), h('i', { text: '→', 'aria-hidden': 'true' }));
  s.append(set(), t1, board, rank, pts, prize, next);
  [t1, board, rank, pts, prize, next].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'iris' });
  t1.style.opacity = ''; await fadeIn(t1, { y: 10 }); S.roll(calm() ? 0.3 : 1.4);
  board.style.opacity = ''; fadeIn(board, { scale: 0.9 });
  const digit = board.querySelector('.qz-flap b');
  for (let n = 0; n <= G.right; n++) { digit.textContent = String(n); S.flap(); anim(digit, [{ transform: 'rotateX(-90deg)' }, { transform: 'none' }], { duration: 180, easing: EASE.out }); await wait(calm() ? 60 : 260); }
  if (G.right >= 3) { const c = centre(board, stage); burst(fx, c[0], c[1], { kind: 'confetti', n: 60, colors: CONFETTI, power: 1.4 }); sfx.cheer(); S.sting(); } else sfx.sad();
  buzz([16, 40, 16]);
  rank.style.opacity = ''; await anim(rank, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 200 : 700, easing: EASE.spring });
  pts.style.opacity = ''; fadeIn(pts, { y: 8 });
  const b = pts.querySelector('b'), t0 = performance.now();
  await new Promise((r) => { const step = (t) => { const k = Math.min(1, (t - t0) / 1100); b.textContent = String(Math.round(G.points * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(step); else r(); }; requestAnimationFrame(step); });
  prize.style.opacity = ''; await anim(prize, [{ transform: 'perspective(600px) rotateX(70deg) translateY(20%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 200 : 800, easing: EASE.out });
  sfx.chime();
  next.style.opacity = ''; fadeIn(next, { y: 12 });
  await tap(next);
}

// ── 4 · Every answer, gone over ──────────────────────────────────────────────────────────────────────────────────────
async function review(ctx, stage, qs, G) {
  const s = stage.scene('qz-review');
  const head = h('h2.qz-rv-h', {}, 'The ', h('em', { text: 'answers' }));
  const list = h('ol.qz-rv', {}, ...G.log.map(({ q, picked, ok }, i) => {
    const r = q.choices.find((c) => c.id === q.right) || { icon: '', text: '' }, p = q.choices.find((c) => c.id === picked);
    return h(`li.${ok ? 'ok' : 'no'}`, {}, h('span.qz-rv-n', { text: String(i + 1) }), h('div', {}, h('p.qz-rv-q', { text: q.ask }),
      h('p.qz-rv-a', {}, h('b', { text: `${r.icon} ${r.text}` }), ok ? null : h('small', { text: p ? `You said ${p.icon} ${p.text}` : 'No answer in time' }))), h('i.qz-rv-m', { text: ok ? '✓' : '✗', 'aria-label': ok ? 'right' : 'wrong' }));
  }));
  const next = h('button.pl-btn.qz-next', { type: 'button' }, h('span', { text: 'Continue' }), h('i', { text: '→', 'aria-hidden': 'true' }));
  s.append(set(), head, list, next);
  [head, list, next].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'up' });
  head.style.opacity = ''; fadeIn(head, { y: 12 });
  list.style.opacity = ''; [...list.children].forEach((li, i) => fadeIn(li, { y: 16, delay: 120 + i * 110 }));
  await wait(700); next.style.opacity = ''; fadeIn(next, { y: 12 });
  await tap(next);
}

// ── 5 · Behind the scenes ────────────────────────────────────────────────────────────────────────────────────────────
async function moments(ctx, stage) {
  if (!ctx.reel) return; // the reel is a Premium extra the creator turns on (kit.js context)
  const items = [];
  for (let i = 0; i < 3; i++) { if (ctx.videos[i]) items.push(ctx.videos[i]); if (ctx.pics.me[i]) items.push({ type: 'image', ...ctx.pics.me[i], alt: ctx.me }); if (ctx.pics.you[i]) items.push({ type: 'image', ...ctx.pics.you[i], alt: ctx.you }); }
  if (items.length < 2) return;
  const s = stage.scene('qz-moments'), st = stories(items, { cls: 'qz-st', label: 'Behind the scenes' });
  s.append(st, h('p.qz-mtitle', {}, h('b', { text: 'Behind the scenes' }), h('span', { text: `${ctx.me} & ${ctx.you}` })));
  await stage.show(s, { how: 'zoom' }); await st.play(); st.stop();
}

// ── 6 · The certificate and the last word ────────────────────────────────────────────────────────────────────────────
async function certificate(ctx, stage, fx, G, finale) {
  const s = stage.scene('qz-end');
  const lines = ctx.text('message').split(/\n+/).filter(Boolean).map((t) => words(t, 'p', 'qz-e2'));
  const cert = h('article.qz-cert', {},
    h('p.qz-c-eyebrow', { text: 'The Know-Me Show · official' }),
    h('p.qz-c-this', { text: 'This certifies that' }),
    h('h2.qz-c-name', { text: ctx.to }),
    h('p.qz-c-knows', {}, 'knows ', h('b', { text: ctx.from }), ` ${G.right} out of 5`),
    h('i.qz-seal', { 'aria-hidden': 'true' }, h('b', { text: `${G.right}/5` })),
    h('div.qz-c-msg', {}, ...lines),
    h('p.qz-c-sign', {}, h('span', { text: ctx.from }), h('small', { text: 'Host' })));
  s.append(set(), cert);
  cert.style.opacity = 0; lines.forEach((l) => (l.style.opacity = 0));
  await stage.show(s, { how: 'fade', dur: 900 });
  cert.style.opacity = ''; await anim(cert, [{ transform: 'translateY(40%) rotate(-6deg) scale(.9)', opacity: 0 }, { transform: 'translateY(-2%) rotate(1deg)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 300 : 1100, easing: EASE.out });
  const seal = cert.querySelector('.qz-seal'); anim(seal, [{ transform: 'scale(2.4) rotate(-40deg)', opacity: 0 }, { transform: 'scale(1) rotate(-12deg)', opacity: 1 }], { duration: 420, easing: EASE.snap }).then(() => { sfx.stamp(); buzz(14); const c = centre(seal, stage); burst(fx, c[0], c[1], { kind: 'star', n: 18, colors: ['#ffcf4a', '#ffffff'], power: 0.7 }); });
  for (const l of lines) { l.style.opacity = ''; await rise(l, { stagger: 40, dur: 600 }); }
  finale(s);
  // a long last word can make the certificate taller than the room above the end panel (half a guest's phone): it shrinks to fit
  const panel = s.querySelector('.pl-end'), room = panel ? panel.offsetTop - 14 - cert.offsetTop : 0;
  if (panel && room < cert.offsetHeight) anim(cert, [{ scale: '1' }, { scale: String(Math.max(0.7, room / cert.offsetHeight).toFixed(3)) }], { duration: calm() ? 300 : 900, delay: 250, easing: EASE.io });
}
