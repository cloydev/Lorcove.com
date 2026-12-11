// Asaran Arena: the owner's own arcade punch battle (reference/), made a Lorcove Fun page. A bright arena: the one who
// opened the link (red corner, "You") and the one who sent it (blue corner) trade playful punches for three rounds.
// Jab, Dodge the counters they wind up, Special once the combo reaches x3, Asar (a tease) to fluster them. Arcade
// scoring: damage times the combo, random criticals, confetti after every round. The announcer calls it, the fight log
// keeps it, the stats sum it up; a rematch if they want one, then a truce and the creator's last words.
import { h } from '../lib/dom.js';
import { anim, words, rise, fadeIn, fadeOut, wait, burst, buzz, sfx, stories, photo, EASE, calm, thin, rnd, pick, tap, centre, fit } from './kit.js';
import { cut, clearPanel, countTo, snd } from './moves.js';

const RED = '#ef476f', BLUE = '#2563eb', GOLD = '#f5b942', GREEN = '#22a06b', INK = '#111827';
const CONFETTI = [RED, BLUE, GOLD, GREEN, INK];
const ROUNDS = 3;
const PACE = [[1900, 2700], [1500, 2200], [1150, 1750]]; // ms between their counters, per round
const WIND = [720, 620, 540]; // how long they wind up: the time to dodge
const LINES = ['Clean hit. The crowd definitely noticed.', 'A quick strike lands with arcade-perfect timing.', 'That was dramatic enough for a replay.',
  'The gloves are flying, but the vibes are still friendly.', 'A stylish strike. Ten points for presentation.', 'Grabe, walang awa. The crowd loves it.'];
const FINISH = ['Round secured. That one had main-event energy.', 'Knockout moment. Confetti committee, please report.', 'That final hit looked expensive.'];
const COUNTERS = ['Fast, stylish, and a little too confident.', 'Sneaky. Somebody has been practicing.', 'Ouch. That one felt personal.'];
const TAUNTS = ['Trash talk deployed. The other corner is blushing.', 'Bold. Very bold. The crowd is screaming.', 'Asar mode on. Their focus: gone.'];
const MODES = [['⚡', 'Combo Rush', 'Active'], ['🎲', 'Random Crits', 'On'], ['🎉', 'Victory Confetti', 'On']];
const fmt = (n) => Math.round(n).toLocaleString('en-US');

/** A boxing glove from the side: the mitt, a shade, the thumb, the cuff and its white band, a highlight. Tinted in CSS. */
const GLOVE = '<svg viewBox="0 0 100 100" aria-hidden="true">'
  + '<path class="m" d="M20 60C11 40 19 16 43 10c21-5 43 4 46 27 2 15-3 27-13 35l-4 4H29z"/>'
  + '<path class="s" d="M21 61c9 9 32 13 55 11l-4 4H29z"/>'
  + '<path class="t" d="M31 64c-12 2-21-6-19-16 1-8 9-12 15-7 7 6 9 17 4 23z"/>'
  + '<path class="c" d="M28 74h45l-3 21H31z"/><path class="b" d="M28.6 79h43.8l-.7 5H29.3z"/>'
  + '<path class="hl" d="M42 19c11-4 25-1 31 9"/></svg>';
const HEART = '<svg viewBox="0 0 100 90" aria-hidden="true"><path d="M50 86C24 68 4 52 4 30 4 14 16 4 30 4c9 0 16 5 20 13 4-8 11-13 20-13 14 0 26 10 26 26 0 22-20 38-46 56z"/></svg>';

export async function play(ctx, stage, fx, { finale, alive = () => true }) {
  const S = { ctx, stage, fx, alive, arena: arena(), me: ctx.toPics[0], foe: ctx.fromPics[0], you: ctx.to, them: ctx.from, rematches: 0, first: true };
  stage.el.prepend(S.arena);
  for (;;) {
    const r = await match(S);
    if (!r) return;
    S.first = false;
    ctx.send({ won: r.won, score: r.me, foe: r.foe, combo: r.best, hits: r.hits, crits: r.crits, dodges: r.dodges, taunts: r.taunts, rematches: S.rematches });
    if (!(await results(S, r))) break;
    S.rematches++;
  }
  await moments(S);
  await truce(S, finale);
}

// ── The arena: a bright studio, red and blue glows, a grid that fades out, two spotlights, the ring's mat ──────────
function arena() {
  return h('div.ar-arena', { 'aria-hidden': 'true' }, h('i.ar-bg'), h('i.ar-grid'), h('i.ar-spot.l'), h('i.ar-spot.r'), h('i.ar-floor'));
}

function fighter(side, p, name, tag) {
  return h(`div.ar-f.${side}`, {},
    h('div.ar-pw', {}, h('i.ar-aura'), photo(p, 'ar-ph', name), h('i.ar-hurt'), h('i.ar-glove', { html: GLOVE }), h('b.ar-bub', { 'aria-hidden': 'true' })),
    h('p.ar-plate', {}, h('b', { text: name }), h('small', { text: tag })));
}

/** Everything of one match: the top bar, the score strip, the announcer, the ring, the fight log, the four buttons. */
function build(S) {
  const stat = (side, name) => h(`div.ar-stat.${side}`, { style: { '--hp': 1 } }, h('p.ar-sn', {}, h('b', { text: name }), h('span.ar-hpn', { text: '100 HP' })), h('div.ar-meter', {}, h('i.ar-trail'), h('i.ar-fill')));
  const U = {};
  U.top = h('div.ar-top', {}, h('p.ar-brand', {}, h('i.ar-mark', { html: GLOVE }), h('span', {}, h('b', { text: 'Asaran Arena' }), h('small', { text: 'Playful punch battle · arcade scoring' }))));
  U.me = stat('me', 'You'); U.foe = stat('foe', S.them);
  U.roundNo = h('b', { text: `1 / ${ROUNDS}` });
  U.hud = h('header.ar-hud', {}, U.me, h('div.ar-round', {}, h('small', { text: 'Round' }), U.roundNo), U.foe);
  U.at = h('b.ar-at'); U.ax = h('span.ar-ax');
  U.ann = h('div.ar-ann', { role: 'status' }, h('i.ar-mic', { 'aria-hidden': 'true', text: '🎙️' }), h('p', {}, U.at, U.ax));
  U.fm = fighter('me', S.me, S.you, 'Power punches and comeback energy');
  U.ff = fighter('foe', S.foe, S.them, 'Fast counters and dramatic dodges');
  U.combo = h('p.ar-combo', { text: 'Combo x1' });
  U.vs = h('div.ar-vs', {}, h('b.ar-medal', { text: 'VS' }), U.combo);
  U.impact = h('p.ar-impact', { 'aria-hidden': 'true' });
  U.banner = h('p.ar-banner', { 'aria-hidden': 'true' });
  U.modes = h('ul.ar-modes', {}, h('li.ar-mh', { text: 'Entertainment modes' }), ...MODES.map(([i, n, v]) => h('li', {}, h('i', { text: i, 'aria-hidden': 'true' }), h('span', { text: n }), h('small', { text: v }))));
  U.ring = h('div.ar-ring', {}, h('i.ar-mat'), U.fm, U.vs, U.ff, U.impact, U.banner, U.modes);
  U.log = h('ol.ar-log', { 'aria-label': 'Fight log' });
  const btn = (cls, label, keys, icon) => h(`button.ar-btn.${cls}`, { type: 'button', 'aria-keyshortcuts': keys }, h('span', { text: label }), h('i', { text: icon, 'aria-hidden': 'true' }));
  U.jab = btn('red', 'Jab', 'A', '👊'); U.dodge = btn('blue', 'Dodge', 'D', '💨'); U.sp = btn('gold', 'Special', 'Space', '⚡'); U.asar = btn('dark', 'Asar', 'T', '😜');
  U.jab.append(h('i.halo', { 'aria-hidden': 'true' })); U.sp.append(h('i.ar-sheen', { 'aria-hidden': 'true' })); U.asar.append(h('i.ar-cool', { 'aria-hidden': 'true' }));
  U.pad = h('div.ar-pad', {}, U.jab, U.dodge, U.sp, U.asar);
  return U;
}

// ── One match: the walk-out, three rounds, the numbers ─────────────────────────────────────────────────────────────
async function match(S) {
  const { ctx, stage, fx, them } = S;
  const st = { hp: { me: 100, foe: 100 }, score: { me: 0, foe: 0 }, round: 1, combo: 1, best: 1, hits: 0, crits: 0, dodges: 0, taunts: 0, specials: 0, won: { me: 0, foe: 0 },
    locked: true, counter: false, flustered: false, attack: null, next: 0, cool: 0, dcool: 0, tcool: 0, end: null };
  const U = build(S);
  const s = stage.scene('ar-fight');
  s.append(U.top, U.hud, U.ann, U.ring, U.log, U.pad);
  const timers = new Set();
  const live = () => S.alive() && s.isConnected;
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (live()) fn(); }, ms); timers.add(t); return t; };
  const stop = () => { timers.forEach(clearTimeout); timers.clear(); st.attack = null; st.next = 0; U.ff.classList.remove('wind'); U.dodge.classList.remove('now'); };
  const now = () => performance.now();

  // what the screen says
  const announce = (title, text) => { U.at.textContent = title; U.ax.textContent = text; anim(U.ann.lastChild, [{ transform: 'translateY(30%)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: EASE.out, fill: 'none' }); };
  const log = (text, cls = '') => {
    const li = h('li' + (cls ? '.' + cls : ''), { text }); U.log.prepend(li);
    while (U.log.children.length > 8) U.log.lastChild.remove();
    anim(li, [{ transform: 'translateY(-90%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: EASE.out, fill: 'none' });
  };
  const pop = (text, cls = '') => {
    U.impact.textContent = text; U.impact.className = 'ar-impact' + (cls ? ' ' + cls : '');
    anim(U.impact, [{ opacity: 0, transform: 'translate(-50%, -50%) scale(.4) rotate(-10deg)' }, { opacity: 1, transform: 'translate(-50%, -50%) scale(1.14) rotate(3deg)', offset: 0.22 },
      { opacity: 1, transform: 'translate(-50%, -50%) scale(1) rotate(0deg)', offset: 0.7 }, { opacity: 0, transform: 'translate(-50%, -70%) scale(.96)' }], { duration: calm() ? 900 : 700, easing: 'ease-out', fill: 'none' });
  };
  const float = (f, text, cls) => {
    const [x, y] = centre(f.querySelector('.ar-pw'), stage), b = h(`b.ar-num.${cls}`, { text, style: { left: `${(x + rnd(-18, 18)).toFixed(0)}px`, top: `${(y - 24).toFixed(0)}px` } });
    fx.append(b);
    anim(b, [{ transform: 'translate(-50%, 0) scale(.5)', opacity: 0 }, { transform: 'translate(-50%, -55%) scale(1.18)', opacity: 1, offset: 0.22 }, { transform: 'translate(-50%, -210%) scale(1)', opacity: 0 }],
      { duration: 950, easing: 'ease-out', fill: 'none' }).then(() => b.remove());
  };
  const bub = (f, t, ms = 1150) => {
    const b = f.querySelector('.ar-bub'); b.textContent = t;
    anim(b, [{ transform: 'translate(-50%, 40%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%, 0) scale(1.15)', opacity: 1, offset: 0.18 }, { transform: 'translate(-50%, 0) scale(1)', opacity: 1, offset: 0.82 },
      { transform: 'translate(-50%, -25%) scale(.9)', opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'none' });
  };
  const shake = (px = 5) => { if (!calm()) anim(U.ring, [{ transform: 'none' }, { transform: `translate(${px}px, ${-px * 0.6}px)` }, { transform: `translate(${-px * 0.8}px, ${px * 0.5}px)` }, { transform: `translate(${px * 0.4}px, 0)` }, { transform: 'none' }], { duration: 280, easing: 'linear', fill: 'none' }); };
  const confetti = (n, at = U.vs) => { const [x, y] = centre(at, stage); burst(fx, x, y, { kind: 'confetti', n: thin() ? Math.ceil(n / 2) : n, colors: CONFETTI, power: 1.25 }); };
  const render = () => {
    for (const side of ['me', 'foe']) {
      const el = U[side]; el.style.setProperty('--hp', (st.hp[side] / 100).toFixed(3));
      el.querySelector('.ar-hpn').textContent = `${st.hp[side]} HP`; el.classList.toggle('low', st.hp[side] > 0 && st.hp[side] <= 30);
    }
    const was = U.combo.textContent; U.combo.textContent = `Combo x${st.combo}`;
    if (was !== U.combo.textContent && st.combo > 1) anim(U.combo, [{ transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 300, easing: EASE.spring, fill: 'none' });
    U.combo.classList.toggle('hot', st.combo >= 3); U.sp.classList.toggle('ready', st.combo >= 3);
  };
  /** who swings: 'me' or 'foe'. The puncher lunges and the glove flies; the other one rocks back and flashes. */
  const swing = (who, big = false, miss = false) => {
    const a = who === 'me' ? U.fm : U.ff, t = who === 'me' ? U.ff : U.fm, dir = who === 'me' ? 1 : -1;
    if (calm()) { if (!miss) anim(t.querySelector('.ar-hurt'), [{ opacity: 0 }, { opacity: 0.5 }, { opacity: 0 }], { duration: 360, fill: 'none' }); return; }
    anim(a.querySelector('.ar-pw'), [{ transform: 'none' }, { transform: `translateX(${dir * (big ? 20 : 11)}%) rotate(${dir * (big ? 6 : 3)}deg)`, offset: 0.34 }, { transform: 'none' }], { duration: big ? 520 : 360, easing: EASE.out, fill: 'none' });
    anim(a.querySelector('.ar-glove'), [{ transform: 'none' }, { transform: `translate(${dir * (big ? 135 : 82)}%, -14%) scale(${big ? 1.55 : 1.22}) rotate(${dir * -8}deg)`, offset: 0.3 }, { transform: 'none' }], { duration: big ? 560 : 380, easing: EASE.out, fill: 'none' });
    if (miss) return;
    anim(t.querySelector('.ar-pw'), [{ transform: 'none' }, { transform: `translateX(${dir * 8}%) rotate(${dir * 4}deg)`, offset: 0.22 }, { transform: `translateX(${dir * -4}%) rotate(${dir * -2}deg)`, offset: 0.52 },
      { transform: `translateX(${dir * 2}%)`, offset: 0.78 }, { transform: 'none' }], { duration: big ? 520 : 360, delay: 100, easing: 'ease-out', fill: 'none' });
    anim(t.querySelector('.ar-hurt'), [{ opacity: 0 }, { opacity: big ? 0.8 : 0.55, offset: 0.2 }, { opacity: 0 }], { duration: 440, delay: 90, fill: 'none' });
  };
  const sidestep = (f, dir) => { if (!calm()) anim(f.querySelector('.ar-pw'), [{ transform: 'none' }, { transform: `translateX(${dir * 18}%) rotate(${dir * 8}deg) scale(.96)`, offset: 0.35 }, { transform: 'none' }], { duration: 440, easing: EASE.out, fill: 'none' }); };

  // their counters: a wind-up (the "!" and the glove pulled back), then the punch, unless it is dodged
  const plan = (extra = 0) => {
    clearTimeout(st.next); timers.delete(st.next);
    const [a, b] = PACE[st.round - 1];
    st.next = later(windUp, rnd(a, b) + extra + (st.flustered ? 1300 : 0));
  };
  const windUp = () => {
    if (st.locked) return;
    U.ff.classList.add('wind'); U.dodge.classList.add('now'); bub(U.ff, '❗', WIND[st.round - 1] + 200);
    sfx.tone('triangle', 440, 920, 0.16, 0.05); buzz(6);
    st.attack = { t: later(strike, WIND[st.round - 1] + (calm() ? 350 : 0)) };
  };
  const strike = () => {
    U.ff.classList.remove('wind'); U.dodge.classList.remove('now'); st.attack = null;
    if (st.locked) return;
    if (Math.random() > 0.9) { // the reference's lucky dodge
      sidestep(U.fm, -1); swing('foe', false, true); sfx.whiff(); pop('Dodge!', 'dodge'); st.dodges++;
      announce('Lucky dodge!', 'That footwork deserves its own highlight reel.'); log(`You slipped ${them}'s punch.`, 'good'); return plan();
    }
    const dmg = Math.max(4, Math.round((10 + Math.floor(Math.random() * 12)) * (st.flustered ? 0.6 : 1)));
    st.flustered = false;
    st.hp.me = Math.max(0, st.hp.me - dmg); st.score.foe += dmg * 2; st.combo = 1; st.counter = false; U.jab.classList.remove('counter');
    swing('foe'); pop(pick(['Bam!', 'Bam!', 'Boop!', 'Wham!']), 'bam'); float(U.fm, `−${dmg}`, 'hurt'); shake(4);
    sfx.punch(true); buzz([18, 30, 12]);
    announce(`${them} counters.`, pick(COUNTERS)); log(`${them} hit you for ${dmg} damage.`, 'bad');
    render();
    if (!check()) plan();
  };

  // the guest's four buttons
  const jab = (power = 9, special = false) => {
    if (st.locked || (!special && now() < st.cool)) return;
    st.cool = now() + 400; U.pad.classList.add('used'); // the first jab: the hint ring around the button has done its job
    if (!special && !st.counter && Math.random() > 0.93) { // their dramatic dodge
      sidestep(U.ff, 1); swing('me', false, true); sfx.whiff(); pop('Miss!', 'miss'); bub(U.ff, '😏', 900);
      announce(`${them} dodged it.`, 'Dramatic. Unnecessary. Very them.'); log(`${them} dodged your jab.`); return;
    }
    const crit = st.counter || Math.random() > 0.78, counter = st.counter;
    const dmg = power + Math.floor(Math.random() * (special ? 8 : 7)) + (crit ? (special ? 9 : 8) : 0), pts = dmg * st.combo;
    st.hp.foe = Math.max(0, st.hp.foe - dmg); st.score.me += pts; st.combo++; st.best = Math.max(st.best, st.combo); st.hits++; if (crit) st.crits++;
    st.counter = false; U.jab.classList.remove('counter');
    swing('me', crit || special); float(U.ff, `−${dmg}`, crit ? 'crit' : 'hit'); float(U.fm, `+${fmt(pts)}`, 'pts');
    pop(special ? 'Special!' : counter ? 'Counter!' : crit ? 'Critical!' : pick(['Pow!', 'Pow!', 'Wham!', 'Boop!']), special || crit ? 'crit' : '');
    sfx.punch(crit || special); if (crit) sfx.tone('sine', 2093, 2093, 0.22, 0.05, 0.03); buzz(crit ? [10, 20, 14] : 10); if (crit || special) shake(special ? 8 : 5);
    announce(special ? 'Special move!' : counter ? 'Perfect counter.' : crit ? 'Critical punch landed.' : 'You landed a hit.', pick(LINES));
    log(`You hit ${them} for ${dmg} damage. +${fmt(pts)} score.`, crit ? 'crit' : '');
    render(); check();
  };
  const dodge = () => {
    if (st.locked || now() < st.dcool) return;
    st.dcool = now() + 420;
    sidestep(U.fm, -1); sfx.whiff();
    if (!st.attack) { st.cool = now() + 260; return; } // nothing was coming: a hop, and a beat before the next jab
    clearTimeout(st.attack.t); timers.delete(st.attack.t); st.attack = null;
    U.ff.classList.remove('wind'); U.dodge.classList.remove('now');
    swing('foe', false, true); st.dodges++; st.counter = true; U.jab.classList.add('counter');
    pop('Dodge!', 'dodge'); buzz(8); announce(`You dodged ${them}.`, 'Counter ready: your next jab is a critical.'); log(`You dodged ${them}'s counter.`, 'good');
    plan(300);
  };
  const special = () => {
    if (st.locked) return;
    if (st.combo < 3) { announce('Special not ready.', 'Build combo x3 first, then unleash the cinematic punch.'); pop('Charge!', 'charge'); sfx.tone('square', 220, 170, 0.14, 0.035); return; }
    if (st.attack) { clearTimeout(st.attack.t); timers.delete(st.attack.t); st.attack = null; U.ff.classList.remove('wind'); U.dodge.classList.remove('now'); plan(400); } // it stops their wind-up
    st.specials++; sfx.whoosh();
    if (!calm()) anim(U.ring, [{ transform: 'none' }, { transform: 'scale(1.05)', offset: 0.4 }, { transform: 'none' }], { duration: 620, easing: EASE.out, fill: 'none' });
    jab(24, true);
    st.combo = 1; confetti(12, U.ff); sfx.cheer();
    log('Special move used. The arena lights approved.', 'crit'); render();
  };
  const taunt = () => {
    if (st.locked || now() < st.tcool) return;
    st.tcool = now() + 4000; st.taunts++; st.flustered = true;
    const pts = 30 * st.combo; st.score.me += pts;
    const cool = U.asar.querySelector('.ar-cool'); U.asar.classList.add('cooling');
    anim(cool, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: 4000, easing: 'linear', fill: 'none' }).then(() => U.asar.classList.remove('cooling'));
    bub(U.fm, '😜'); bub(U.ff, '😳', 1500); U.ff.classList.add('blush'); later(() => U.ff.classList.remove('blush'), 1600);
    if (!calm()) anim(U.fm.querySelector('.ar-pw'), [{ transform: 'none' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(5deg)' }, { transform: 'rotate(-3deg)' }, { transform: 'none' }], { duration: 620, fill: 'none' });
    for (let i = 0; i < 7; i++) sfx.tone('sawtooth', 150 + rnd(-24, 24), 104, 0.05, 0.05, i * 0.045); // a raspberry
    snd.boing(); float(U.fm, `+${fmt(pts)}`, 'pts');
    const [x, y] = centre(U.ff.querySelector('.ar-pw'), stage); burst(fx, x, y - 20, { kind: 'heart', n: thin() ? 5 : 9, colors: ['#ff8fa6', RED, '#ffd1dc'], power: 0.5, gravity: 0.3 });
    pop('Asar!', 'asar'); announce(`${S.you} is trash-talking.`, pick(TAUNTS)); log(`You teased ${them}. +${fmt(pts)} style points.`, 'good');
    if (!st.attack) plan(); // a punch not yet wound up comes later; one already coming lands softer (flustered)
    render();
  };

  /** Someone at 0 HP ends the round: the call, confetti, a breath, and the promise of the round resolves. */
  const check = () => {
    if (st.hp.me > 0 && st.hp.foe > 0) return false;
    st.locked = true; stop();
    const youWon = st.hp.foe <= 0; st.won[youWon ? 'me' : 'foe']++;
    const title = youWon ? 'You win the round.' : `${them} wins the round.`;
    announce(title, pick(FINISH)); pop(youWon ? 'Round win!' : 'Round lost!', youWon ? 'win' : 'lost');
    confetti(youWon ? 28 : 12); log(title + (st.round < ROUNDS ? ' Moving to the next round.' : ''), youWon ? 'good' : 'bad');
    sfx.bell(3); if (youWon) sfx.cheer(); else sfx.sad();
    (youWon ? U.ff : U.fm).classList.add('down'); bub(youWon ? U.fm : U.ff, youWon ? '😎' : '😝', 1400);
    wait(1500).then(() => { if (st.end) st.end(youWon); });
    return true;
  };

  const press = (btn, fn) => {
    btn.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); fn(); });
    btn.addEventListener('click', (e) => { if (e.detail === 0) fn(); }); // keyboard, and the walk scripts
  };
  press(U.jab, () => jab()); press(U.dodge, dodge); press(U.sp, special); press(U.asar, taunt);
  const keys = (e) => {
    if (!live()) { document.removeEventListener('keydown', keys); return; }
    if (st.locked || e.metaKey || e.ctrlKey || e.altKey || (e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable]'))) return;
    const k = e.key.toLowerCase();
    if (k === 'a' || k === 'j') jab(); else if (k === 'd' || k === 'l') dodge(); else if (k === 't') taunt(); else if (k === ' ' || k === 's') { e.preventDefault(); special(); }
  };
  if (ctx.mode !== 'editor') document.addEventListener('keydown', keys);

  await walkOut(S, U, s);
  for (st.round = 1; st.round <= ROUNDS; st.round++) {
    if (!live()) return null;
    if (st.round > 1) { // fresh health bars, same friendly chaos
      st.hp.me = 100; st.hp.foe = 100; st.combo = 1; st.counter = false; st.flustered = false; U.jab.classList.remove('counter');
      U.fm.classList.remove('down'); U.ff.classList.remove('down'); render();
      announce(`Round ${st.round} begins.`, st.round === ROUNDS ? `${them} is getting serious. Watch for the wind-up.` : 'Fresh health bars, same friendly chaos.');
    }
    await roundCall(S, U, st.round);
    if (!live()) return null;
    await new Promise((res) => { st.end = res; st.locked = false; plan(st.round === 1 ? 600 : 0); });
  }
  document.removeEventListener('keydown', keys);
  stop();
  const won = st.score.me >= st.score.foe;
  log(`Match finished. ${won ? 'You take the match.' : `${them} takes the match.`}`);
  await wait(300);
  return { won, me: st.score.me, foe: st.score.foe, best: st.best, hits: st.hits, crits: st.crits, dodges: st.dodges, taunts: st.taunts, specials: st.specials, rounds: st.won };
}

/** The walk-out: the logotype punched in (first match only), both corners slide in, VS, their trash talk, the modes. */
async function walkOut(S, U, s) {
  const { ctx, stage } = S;
  const mat = U.ring.querySelector(".ar-mat"); // the floor and its ropes: built in as the fighters walk out
  [U.top, U.hud, U.ann, U.log, U.pad, U.fm, U.ff, U.vs, mat].forEach((x) => (x.style.opacity = 0));
  const title = S.first ? h('h2.ar-title', {}, h('i.ar-mark', { html: GLOVE }), h('span', { text: 'Asaran' }), h('span', { text: 'Arena' })) : null;
  if (title) U.ring.append(title);
  await stage.show(s, { how: S.first ? 'zoom' : 'flash', dur: 700 });
  if (title) {
    await anim(title, [{ transform: 'scale(2.2) rotate(-6deg)', opacity: 0 }, { transform: 'scale(.94) rotate(1deg)', opacity: 1, offset: 0.62 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 640, easing: EASE.out });
    sfx.punch(true); buzz(14);
    if (!calm()) anim(U.ring, [{ transform: 'none' }, { transform: 'translate(5px, -3px)' }, { transform: 'translate(-4px, 3px)' }, { transform: 'none' }], { duration: 260, fill: 'none' });
    await wait(calm() ? 500 : 900);
    U.top.style.opacity = ''; fadeIn(U.top, { y: -12 });
    await anim(title, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-70%) scale(.45)', opacity: 0 }], { duration: calm() ? 1 : 460, easing: EASE.in });
    title.remove();
  } else { U.top.style.opacity = ''; }
  mat.style.opacity = "";
  if (!calm()) anim(mat, [{ transform: "translateY(18%) scaleX(.9)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 520, easing: EASE.out, fill: "none" });
  await wait(calm() ? 0 : 160);
  for (const [el, dir] of [[U.fm, -1], [U.ff, 1]]) {
    el.style.opacity = '';
    if (!calm()) anim(el, [{ transform: `translateX(${dir * 135}%) rotate(${dir * 9}deg)` }, { transform: `translateX(${dir * -5}%) rotate(${dir * -2}deg)`, offset: 0.74 }, { transform: 'none' }], { duration: 780, easing: EASE.out });
    sfx.whoosh(); await wait(calm() ? 80 : 240);
  }
  await wait(calm() ? 100 : 480);
  U.vs.style.opacity = '';
  anim(U.vs.firstChild, [{ transform: 'scale(2.6) rotate(-24deg)', opacity: 0 }, { transform: 'scale(.9) rotate(3deg)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 520, easing: EASE.out });
  await wait(calm() ? 0 : 320); sfx.stamp(); buzz(12);
  if (!calm()) anim(U.ring, [{ transform: 'none' }, { transform: 'translate(4px, -2px)' }, { transform: 'translate(-3px, 2px)' }, { transform: 'none' }], { duration: 240, fill: 'none' });
  if (S.first) {
    // their trash talk, in a speech bubble over the blue corner
    const talk = ctx.text('line1'), say = h('p.ar-say', { text: talk });
    U.ff.querySelector('.ar-pw').append(say);
    await anim(say, [{ transform: 'translateY(30%) scale(.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: EASE.spring });
    snd.beep(980); await wait(calm() ? 1400 : 1500 + talk.length * 22);
    await fadeOut(say, { dur: 300 }); say.remove();
    // the modes, ticked one by one
    U.modes.classList.add('on'); await fadeIn(U.modes, { y: 14, dur: 420 });
    let k = 0;
    for (const li of U.modes.querySelectorAll('li:not(.ar-mh)')) { await wait(calm() ? 120 : 300); li.classList.add('ok'); snd.beep(1175 + k++ * 220, 0, 0.07); }
    await wait(calm() ? 500 : 900); await fadeOut(U.modes, { dur: 320 }); U.modes.classList.remove('on');
  }
  for (const el of [U.hud, U.ann]) { el.style.opacity = ''; fadeIn(el, { y: -18, dur: 600 }); }
  U.at.textContent = 'Ready in the arena.'; U.ax.textContent = S.first ? 'Jab to punch. Dodge when they wind up. Special at combo x3.' : 'Rematch! Fresh gloves, same friendly chaos.';
  U.log.style.opacity = ''; U.pad.style.opacity = '';
  [...U.pad.children].forEach((b, i) => fadeIn(b, { y: 26, delay: i * 70, dur: 560 }));
  await wait(calm() ? 200 : 700);
}

/** "Round 2" swoops across with the bell; "Fight!" stamps down. */
async function roundCall(S, U, n) {
  U.roundNo.textContent = `${n} / ${ROUNDS}`;
  anim(U.roundNo.parentElement, [{ transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 420, easing: EASE.spring, fill: 'none' });
  U.banner.textContent = n === ROUNDS ? 'Final round' : `Round ${n}`;
  sfx.bell(2); buzz([10, 40, 10]);
  await anim(U.banner, calm() ? [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
    : [{ transform: 'translate(-50%, -50%) translateX(-130%) skewX(-12deg)', opacity: 0 }, { transform: 'translate(-50%, -50%) skewX(-12deg)', opacity: 1, offset: 0.28 },
      { transform: 'translate(-50%, -50%) translateX(4%) skewX(-12deg)', opacity: 1, offset: 0.72 }, { transform: 'translate(-50%, -50%) translateX(130%) skewX(-12deg)', opacity: 0 }], { duration: 1250, easing: EASE.io, fill: 'none' });
  U.impact.textContent = 'Fight!'; U.impact.className = 'ar-impact fight';
  anim(U.impact, [{ opacity: 0, transform: 'translate(-50%, -50%) scale(2.4)' }, { opacity: 1, transform: 'translate(-50%, -50%) scale(.95)', offset: 0.3 }, { opacity: 1, transform: 'translate(-50%, -50%) scale(1)', offset: 0.75 },
    { opacity: 0, transform: 'translate(-50%, -50%) scale(1.1)' }], { duration: 760, easing: 'ease-out', fill: 'none' });
  await wait(160); sfx.punch(true); buzz(16);
  await wait(300);
}

// ── The result: the champion, the final score, the stats; a rematch or on ─────────────────────────────────────────
async function results(S, r) {
  const { ctx, stage, fx, them } = S;
  const s = stage.scene('ar-result');
  const champ = h('div.ar-champ' + (r.won ? '' : '.foe'), {}, h('i.ar-rays', { 'aria-hidden': 'true' }), photo(r.won ? S.me : S.foe, 'ar-ph', r.won ? S.you : them), h('b.ar-belt', { text: 'Champion' }));
  const title = words(r.won ? 'You take the match.' : `${them} takes the match.`, 'h2', 'ar-rt');
  const mine = h('b', { text: '0' }), theirs = h('b', { text: '0' });
  const final = h('p.ar-final', {}, 'Final score: You ', mine, ` – ${them} `, theirs);
  const rounds = h('p.ar-rounds', { text: `Rounds ${r.rounds.me}–${r.rounds.foe}${r.taunts ? ` · ${r.taunts} ${r.taunts === 1 ? 'tease' : 'teases'}` : ''}` });
  const stats = h('div.ar-stats', {}, ...[['Your score', fmt(r.me)], [`${them}’s score`, fmt(r.foe)], ['Best combo', 'x' + r.best], ['Hits landed', r.hits], ['Criticals', r.crits], ['Dodges', r.dodges]]
    .map(([k, v]) => h('div.ar-mini', {}, h('span', { text: k }), h('strong', { text: String(v) }))));
  const again = h('button.pl-btn.ghost.ar-again', { type: 'button' }, h('span', { text: 'Rematch' }), h('i', { text: '🥊', 'aria-hidden': 'true' }));
  const go = h('button.pl-btn.ar-next', { type: 'button' }, h('span', { text: ctx.reel ? 'Highlight reel' : 'Continue' }), h('i', { text: '→', 'aria-hidden': 'true' }));
  const choice = Promise.race([tap(again).then(() => true), tap(go).then(() => false)]);
  const row = h('div.ar-row', {}, again, go);
  s.append(champ, title, final, rounds, stats, row);
  [champ, final, rounds, stats, row].forEach((x) => (x.style.opacity = 0));
  await stage.show(s, { how: 'flash' });
  champ.style.opacity = '';
  await anim(champ, [{ transform: 'translateY(-30%) scale(.6) rotate(-10deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm() ? 1 : 820, easing: EASE.spring });
  const [x, y] = centre(champ, stage); burst(fx, x, y, { kind: 'confetti', n: thin() ? 22 : 44, colors: CONFETTI, power: 1.4 });
  sfx.cheer(); sfx.bell(3); buzz([12, 30, 12]);
  fit(title); await rise(title, { stagger: 70 });
  final.style.opacity = ''; fadeIn(final, { y: 8 });
  countTo(mine, r.me, { fmt, dur: 1100, tick: true }); await countTo(theirs, r.foe, { fmt, dur: 1100 });
  rounds.style.opacity = ''; fadeIn(rounds, { y: 6 });
  stats.style.opacity = ''; [...stats.children].forEach((m, i) => fadeIn(m, { y: 14, delay: i * 70, dur: 520 }));
  await wait(calm() ? 100 : 650); row.style.opacity = ''; fadeIn(row, { y: 16 });
  return choice;
}

// ── The highlight reel (Premium: the creator turns it on) ─────────────────────────────────────────────────────────
async function moments(S) {
  const { ctx, stage } = S;
  if (!ctx.reel) return; // the reel is a Premium extra the creator turns on (kit.js context)
  const items = [{ type: 'title', text: 'Highlight reel', sub: `${ctx.to} vs ${ctx.from}` }];
  for (let i = 0; i < 3; i++) { if (ctx.videos[i]) items.push(ctx.videos[i]); if (ctx.pics.you[i]) items.push({ type: 'image', ...ctx.pics.you[i], alt: ctx.you }); if (ctx.pics.me[i]) items.push({ type: 'image', ...ctx.pics.me[i], alt: ctx.me }); }
  if (items.length < 3) return;
  const s = stage.scene('ar-moments'), st = stories(items, { cls: 'ar-st', label: 'Highlight reel', titleMs: 2000 });
  s.append(st, h('p.ar-mtag', {}, h('i', { 'aria-hidden': 'true' }), 'Replay'));
  await cut(stage, s, { inn: [{ clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0)' }], dur: 700 });
  await st.play(); st.stop();
}

// ── The truce: the gloves come off, the two of them lean in, a heart, the creator's last words ────────────────────
async function truce(S, finale) {
  const { ctx, stage, fx } = S;
  const s = stage.scene('ar-end');
  const side = (cls, p, name) => h(`div.ar-tf.${cls}`, {}, photo(p, 'ar-ph', name), h('i.ar-glove', { html: GLOVE }));
  const me = side('me', S.me, S.you), foe = side('foe', S.foe, S.them), heart = h('i.ar-heart', { html: HEART });
  const pair = h('div.ar-pair', {}, me, foe, heart);
  const head = words(ctx.text('line2'), 'h2', 'ar-e1');
  const msg = ctx.text('message').split(/\n+/).filter(Boolean).map((t) => words(t, 'p', 'ar-e2'));
  const sign = h('p.ar-sign', { text: `— ${ctx.from}` });
  const box = h('div.ar-ebox', {}, head, ...msg, sign);
  s.append(pair, box);
  [head, sign, ...msg].forEach((x) => (x.style.opacity = 0)); heart.style.opacity = 0;
  await cut(stage, s, { inn: [{ opacity: 0, transform: 'scale(1.06)' }, { opacity: 1, transform: 'none' }], dur: 800 });
  await wait(calm() ? 100 : 500);
  // gloves off: they drop and roll out of the picture
  for (const [f, dir] of [[me, -1], [foe, 1]]) {
    const g = f.querySelector('.ar-glove');
    anim(g, [{ transform: 'none', opacity: 1 }, { transform: `translate(${dir * 40}%, -30%) rotate(${dir * -30}deg)`, opacity: 1, offset: 0.25 }, { transform: `translate(${dir * 120}%, 260%) rotate(${dir * 160}deg)`, opacity: 0 }],
      { duration: calm() ? 1 : 1100, easing: 'cubic-bezier(.3,0,.7,1)' });
  }
  sfx.whoosh(); await wait(calm() ? 50 : 650); snd.boing();
  // they lean in, and a heart pops between them
  if (!calm()) { anim(me, [{ transform: 'rotate(-6deg)' }, { transform: 'translateX(9%) rotate(5deg)' }], { duration: 700, easing: EASE.spring }); anim(foe, [{ transform: 'rotate(6deg)' }, { transform: 'translateX(-9%) rotate(-5deg)' }], { duration: 700, easing: EASE.spring }); }
  await wait(calm() ? 50 : 420);
  heart.style.opacity = '';
  anim(heart, [{ transform: 'translate(-50%, -50%) scale(0) rotate(-20deg)' }, { transform: 'translate(-50%, -50%) scale(1.25) rotate(6deg)', offset: 0.6 }, { transform: 'translate(-50%, -50%) scale(1)' }], { duration: calm() ? 1 : 620, easing: EASE.out });
  const [x, y] = centre(heart, stage); burst(fx, x, y, { kind: 'heart', n: thin() ? 10 : 22, colors: [RED, '#ff8fa6', '#ffd1dc', GOLD], power: 0.9 });
  sfx.kiss(); sfx.sparkle(); buzz([10, 40, 10]);
  head.style.opacity = ''; fit(head); await rise(head, { stagger: 80 });
  for (const m of msg) { m.style.opacity = ''; await rise(m, { stagger: 40, dur: 650 }); }
  sign.style.opacity = ''; await fadeIn(sign, { y: 6 });
  finale(s);
  clearPanel(s, pair, box);
}
