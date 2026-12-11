// Ways a page can open that belong to one design each: a veil is lifted, clouds part, a satin bow comes undone, candles are
// blown out … and the ways photos are put up. They are methods of Story (story.js): shut_x builds what covers the page,
// open_x moves it away and returns its animations. Only transform and opacity move.
import { h } from '../lib/dom.js';
import { sound } from './sounds.js';

const EASE = 'cubic-bezier(.45,.05,.24,1)', OUT = 'cubic-bezier(.16,1,.3,1)', DROP = 'cubic-bezier(.22,1.18,.36,1)', FALL = 'cubic-bezier(.5,0,.85,.4)';
const none = { 'aria-hidden': 'true' }, // for things that are only there to look at
  hide = (p) => { p.el.style.opacity = '0'; p.undo = () => { p.el.style.opacity = ''; }; }, both = (duration, delay = 0, easing = EASE) => ({ duration, delay, easing, fill: 'both' });
/** The card itself comes into view: from below, from far away, or unfolding from its upper edge. */
const arrive = (p, from, duration, delay) => { p.el.style.opacity = ''; return p.el.animate([{ opacity: 0, ...from }, { opacity: 1, offset: 0.35 }, { opacity: 1, transform: 'none' }], { duration, delay, easing: OUT, fill: 'backwards' }); };
const shots = (p) => [...p.el.querySelectorAll('.g-figure')];
const darken = (els) => els.map((el) => { const i = h('i.dim', none); el.append(i); return i; });
/** The same over the numbers of a countdown: beside them, because the clock writes into them every second. */
const unlit = (p) => [...p.el.querySelectorAll('.tile b')].map((b) => { const i = h('i.dim', none); Object.assign(i.style, { left: b.offsetLeft - 1 + 'px', top: b.offsetTop - 1 + 'px', width: b.offsetWidth + 2 + 'px', height: b.offsetHeight + 2 + 'px', borderRadius: getComputedStyle(b).borderRadius }); b.after(i); return i; });

/** What a guest hears when a page opens, and a second sound that comes at its own moment. */
export const HEARD = { doors: 'doors', turn: 'turn', letter: 'letter', scroll: 'turn', popup: 'turn', veil: 'turn', clouds: 'shine', sunrise: 'shine', candle: 'shine', blanket: 'turn', wings: 'wings', ribbon: 'turn', lift: 'shine', parcel: 'letter', blind: 'blind', glow: 'shine', gates: 'gate', neon: 'neon', curtain: 'curtain', spotlight: 'spot', lights: 'shine', line: 'shine', baubles: 'shine', windows: 'shine', frames: 'shine', mobile: 'shine', lid: 'letter', vellum: 'turn', lockets: 'shine', dome: 'shine', petalfall: 'turn', cameos: 'shine' }, ALSO = { cake: 'blow', pop: 'pop', ticket: 'tear', strip: 'camera', prints: 'drop', cubes: 'drop' };
/** Milliseconds until something flies out of the page, and until things grow in its corners. */
export const WHEN = { doors: [420, 780], turn: [380, 820], letter: [1150, 2150], popup: [260, 620], scroll: [500, 1100], veil: [700, 1300], clouds: [900, 1300], sunrise: [1150, 1700], candle: [1300, 2200], blanket: [1000, 1700], wings: [620, 1300], ribbon: [1150, 1750], lift: [1700, 2000], cake: [1500, 2500], pop: [780, 1300], parcel: [1500, 2100], blind: [900, 1500], glow: [1300, 1900], gates: [1000, 1500], neon: [700, 1000], ticket: [1000, 1700], curtain: [900, 1700], spotlight: [1700, 2100], lights: [700, 900], cubes: [900, 700], lid: [1050, 1500], vellum: [950, 1400], lockets: [700, 1100], dome: [1100, 1500], petalfall: [900, 1600], cameos: [700, 1100] };

export const openings = {
  /* ── a veil of tulle, lifted to both sides ── */
  shut_veil(p) { p.box = this.add(p, h('div.op.op-veil', none, ...['l', 'r'].map((s) => h('div.vl.' + s, {}, this.img('veil'))))); },
  open_veil(p) {
    const lift = (el, s) => el.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${s * 2}%,-1.5%) rotate(${s * 1.2}deg)`, opacity: 1, offset: 0.20 }, { transform: `translate(${s * 30}%,-30%) rotate(${s * 15}deg) scale(.94,.66)`, opacity: 0.95, offset: 0.68 }, { transform: `translate(${s * 54}%,-52%) rotate(${s * 26}deg) scale(.82,.42)`, opacity: 0 }], both(2400, s > 0 ? 130 : 0));
    return [lift(p.box.children[0], -1), lift(p.box.children[1], 1), p.el.animate([{ transform: 'scale(.965)' }, { transform: 'none' }], { duration: 2000, easing: OUT })];
  },

  /* ── clouds in front of the page drift apart ── */
  shut_clouds(p) { hide(p); const H = p.leaf.offsetHeight, n = Math.max(4, Math.min(8, Math.round(H / 96))); p.box = this.add(p, h('div.op.op-clouds', none, ...Array.from({ length: n }, (_, i) => { const im = this.img('cloud-' + (1 + i % 2)); im.style.top = `${(i + 0.5) / n * 100}%`; im._x = (i % 2 ? 1 : -1) * (6 + i * 7 % 16); im.style.transform = `translate(${im._x - 50}%,-50%)`; im.style.width = `${104 - i * 13 % 26}%`; return im; }))); p.glow = this.add(p, h('i.op-glow', none)); },
  open_clouds(p) { return [...[...p.box.children].map((im, i) => { const s = i % 2 ? 1 : -1; return im.animate([{ opacity: 1, transform: `translate(${im._x - 50}%,-50%)` }, { opacity: 1, offset: 0.5 }, { opacity: 0, transform: `translate(${s * 92 - 50}%,${-62 + i * 5 % 24}%) scale(1.22)` }], both(2300, 60 + i * 5 % 4 * 90)); }), p.glow.animate([{ opacity: 0, transform: 'scale(.5)' }, { opacity: 1, offset: 0.4 }, { opacity: 0, transform: 'scale(1.5)' }], both(1900, 200, 'ease-out')), arrive(p, { transform: 'scale(.93)' }, 1500, 520)]; },

  /* ── the sun comes up and takes the night away ── */
  shut_sunrise(p) { p.box = this.add(p, h('div.op.op-sunrise', none, h('i.sky'), h('i.rays'), h('i.sun'), this.img('cloud-2', 'c1'), this.img('cloud-1', 'c2'))); },
  open_sunrise(p) {
    const [sky, rays, sun, c1, c2] = p.box.children, H = p.leaf.offsetHeight; return [sun.animate([{ transform: 'translate(-50%,0)', opacity: 1 }, { transform: `translate(-50%,${-H * 0.62}px)`, opacity: 1, offset: 0.62 }, { transform: `translate(-50%,${-H * 0.72}px) scale(2.6)`, opacity: 0 }], both(2500, 100, 'cubic-bezier(.35,.1,.3,1)')), rays.animate([{ opacity: 0, transform: 'translate(-50%,0) scale(.4)' }, { opacity: 0.9, transform: `translate(-50%,${-H * 0.62}px) scale(1) rotate(14deg)`, offset: 0.62 }, { opacity: 0, transform: `translate(-50%,${-H * 0.72}px) scale(1.7) rotate(24deg)` }], both(2500, 100, 'cubic-bezier(.35,.1,.3,1)')),
      sky.animate([{ opacity: 1 }, { opacity: 0 }], both(1500, 850, 'ease-in-out')), c1.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(-70%,18%) scale(1.1)', opacity: 0 }], both(1900, 500)), c2.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(70%,24%) scale(1.1)', opacity: 0 }], both(1900, 600)), p.el.animate([{ transform: 'scale(.97)' }, { transform: 'none' }], { duration: 2000, easing: OUT })];
  },

  /* ── a candle is lit, and its light shows the words ── */
  shut_candle(p) { p.box = this.add(p, h('div.op.op-dark.dawn', none)); p.lamp = this.add(p, h('div.op-candle', none, h('i.halo'), this.img('candle'), h('span', {}, h('i.fl')))); },
  open_candle(p) {
    const [halo, stick, tip] = p.lamp.children, fl = tip.firstChild; return [fl.animate([{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1.5,1.35)', opacity: 1, offset: 0.4 }, { transform: 'scale(.85,.8)', offset: 0.65 }, { transform: 'none', opacity: 1 }], both(650, 250, 'ease-out')), fl.animate([{ transform: 'none' }, { transform: 'skewX(6deg) scale(1,1.08)' }, { transform: 'skewX(-5deg) scale(1.05,.95)' }, { transform: 'none' }], { duration: 520, iterations: 3, delay: 900, easing: 'ease-in-out' }), halo.animate([{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1)', offset: 0.5 }, { opacity: 0.9, transform: 'scale(1.35)' }], both(1500, 300, 'ease-out')), p.box.animate([{ opacity: 1 }, { opacity: 0 }], both(1500, 900, 'ease-in-out')), p.lamp.animate([{ opacity: 1, transform: 'translate(-50%,-50%)' }, { opacity: 0, transform: 'translate(-50%,-38%)' }], both(800, 2250, 'ease-in'))];
  },

  /* ── a quilt is folded down, and once more ── */
  shut_blanket(p) { p.box = this.add(p, h('div.op.op-blanket', none, h('div.low', {}, h('b.fr'), h('i.shade'), h('div.up', {}, h('b.fr'), h('b.bk'), h('i.shade'))))); },
  open_blanket(p) {
    const low = p.box.firstChild, up = low.lastChild; return [up.animate([{ transform: 'none' }, { transform: 'rotateX(-9deg)', offset: 0.14 }, { transform: 'rotateX(-177deg)' }], both(1250, 60)), up.querySelector('.shade').animate([{ opacity: 0 }, { opacity: 0.5 }], both(700, 260)), low.animate([{ transform: 'none', opacity: 1 }, { transform: 'rotateX(-54deg)', opacity: 1, offset: 0.55 }, { transform: 'rotateX(-92deg) translateY(30%)', opacity: 0 }], both(1150, 1180, 'cubic-bezier(.5,.02,.6,.9)')), p.el.animate([{ transform: 'scale(.965)' }, { transform: 'none' }], { duration: 1700, delay: 300, easing: OUT, fill: 'backwards' })];
  },

  /* ── an angel's wings open ── */
  shut_wings(p) { p.box = this.add(p, h('div.op.op-wings', none, h('div.wg.l', {}, this.img('wing')), h('div.wg.r', {}, this.img('wing')))); p.glow = this.add(p, h('i.op-glow', none)); },
  open_wings(p) {
    const [l, r] = [...p.box.children].map((w) => w.firstChild), spread = (el, wait) => el.animate([{ transform: 'none', opacity: 1 }, { transform: 'rotate(-4deg) scale(.985)', offset: 0.16 }, { transform: 'rotate(46deg) scale(1.04)', opacity: 1, offset: 0.66 }, { transform: 'translateX(-16%) rotate(72deg) scale(1.08)', opacity: 0 }], both(2300, wait, 'cubic-bezier(.45,.05,.3,1)')); return [spread(l, 0), spread(r, 90), p.glow.animate([{ opacity: 0, transform: 'scale(.3,.7)' }, { opacity: 0.9, transform: 'none', offset: 0.45 }, { opacity: 0, transform: 'scale(1.4,1.1)' }], both(2100, 150, 'ease-out')), p.el.animate([{ transform: 'scale(.93)' }, { transform: 'none' }], { duration: 1900, easing: OUT })];
  },

  /* ── wrapped in pearl paper, tied with satin ── */
  shut_ribbon(p) { const H = p.leaf.offsetHeight, v = this.img('band-lilac', 'bd v'); v.style.width = H + 40 + 'px'; p.box = this.add(p, h('div.op.op-ribbon', none, ...['l', 'r'].map((s) => h('div.wp.' + s, {}, h('b'), h('i.shade'))), v, this.img('band-lilac', 'bd h'), this.img('bow-lilac', 'bow'))); },
  open_ribbon(p) {
    const [l, r, v, b, bow] = p.box.children, fold = (d, s) => [d.animate([{ transform: 'none' }, { transform: `rotateY(${s * 124}deg)` }], both(1250, 1050)), d.querySelector('.shade').animate([{ opacity: 0 }, { opacity: 0.6 }], both(1250, 1050)), d.animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], both(1250, 1050, 'linear'))];
    return [bow.animate([{ transform: 'translate(-50%,-50%)' }, { transform: 'translate(-50%,-50%) rotate(-5deg) scale(1.03)', offset: 0.16 }, { transform: 'translate(-50%,-50%) rotate(5deg) scale(1.05)', offset: 0.34 }, { transform: 'translate(-50%,-44%) rotate(3deg) scale(1.02)', offset: 0.5, opacity: 1 }, { transform: 'translate(-34%,150%) rotate(38deg) scale(.9)', opacity: 0 }], both(1500)), b.animate([{ transform: 'translate(-50%,-50%)' }, { transform: 'translate(70%,-50%) rotate(3deg)', opacity: 0.2 }], both(800, 720, FALL)), v.animate([{ transform: 'translate(-50%,-50%) rotate(90deg)' }, { transform: 'translate(-50%,50%) rotate(86deg)', opacity: 0.2 }], both(800, 840, FALL)), ...fold(l, -1), ...fold(r, 1), p.el.animate([{ transform: 'scale(.95)' }, { transform: 'none' }], { duration: 1500, delay: 1000, easing: OUT, fill: 'backwards' })];
  },

  /* ── a bunch of balloons brings the card and flies on ── */
  shut_lift(p) { hide(p); p.fly = this.add(p, h('div.op-lift', none, this.img('bunch'))); p.fly.style.opacity = '0'; },
  open_lift(p) {
    const D = Math.min(720, Math.max(p.leaf.offsetHeight + 80, innerHeight * 0.7)), T = 2300, way = [{ transform: `translateY(${D}px) rotate(-3.5deg)` }, { transform: `translateY(${D * 0.30}px) rotate(2.4deg)`, offset: 0.46 }, { transform: 'translateY(16px) rotate(-1.4deg)', offset: 0.80 }, { transform: 'none' }], opt = { duration: T, easing: 'ease-in-out' }; p.fly.style.opacity = '';
    return [arrive(p, {}, 700, 0), p.el.animate(way.map((k) => ({ ...k, transformOrigin: '50% -190px' })), { ...opt, fill: 'backwards' }), p.fly.animate([...way.slice(0, 3), { transform: 'translateY(-6px) rotate(0)' }], { ...opt, fill: 'forwards' }), p.fly.animate([{ transform: 'translateY(-6px)', opacity: 1 }, { transform: 'translate(26px,-46vh) rotate(5deg) scale(.94)', opacity: 1, offset: 0.6 }, { transform: 'translate(-10px,-100vh) rotate(-3deg) scale(.82)', opacity: 0 }], { duration: 2300, delay: T, easing: 'cubic-bezier(.5,.02,.7,.8)', fill: 'forwards' })];
  },

  /* ── a big balloon swells and bursts ── */
  shut_pop(p) { hide(p); p.box = this.add(p, h('div.op.op-pop', none, h('div.ball', {}, this.img('big')), ...Array.from({ length: 11 }, () => h('i.sh')))); },
  open_pop(p) {
    const [ball, ...bits] = p.box.children, T = 980; setTimeout(() => this.gone || sound('pop', 0.6), T - 10); const C = 'translate(-50%,-50%)';
    return [ball.animate([{ transform: C }, { transform: C + ' scale(1.05,.95)', offset: 0.12 }, { transform: C + ' scale(1.03,1.07)', offset: 0.30 }, { transform: C + ' scale(1.10,1.05) rotate(1.5deg)', offset: 0.52 }, { transform: C + ' scale(1.11,1.15) rotate(-1.5deg)', offset: 0.74 }, { transform: C + ' scale(1.24)', opacity: 1, offset: 0.985 }, { transform: C + ' scale(1.36)', opacity: 0 }], both(T, 0, 'ease-in-out')),
      ...bits.map((el, i) => { const a = i * 0.571 + 0.3, far = 190 + i * 37 % 90; return el.animate([{ opacity: 1, transform: `translate(-50%,-50%) translate(${Math.cos(a) * 60}px,${Math.sin(a) * 60}px) rotate(${i * 40}deg) scale(1.1)` }, { opacity: 1, offset: 0.5 }, { opacity: 0, transform: `translate(-50%,-50%) translate(${Math.cos(a) * far}px,${Math.sin(a) * far * 0.8 + 130}px) rotate(${i * 40 + (i % 2 ? 260 : -240)}deg) scale(.5)` }], { duration: 900 + i * 23 % 200, delay: T, easing: 'cubic-bezier(.1,.6,.5,1)', fill: 'forwards' }); }), (() => { p.el.style.opacity = ''; return p.el.animate([{ opacity: 0, transform: 'scale(.55) rotate(-5deg)' }, { opacity: 1, offset: 0.12 }, { transform: 'scale(1.06) rotate(1.4deg)', offset: 0.5 }, { transform: 'scale(.985)', offset: 0.74 }, { opacity: 1, transform: 'none' }], { duration: 950, delay: T, easing: 'ease-out', fill: 'backwards' }); })()];
  },

  /* ── a birthday cake: the candles go out one by one, the card rises behind it ── */
  shut_cake(p) { hide(p); p.box = this.add(p, h('div.op.op-cake', none, h('p', { text: 'Make a wish' }), h('div.cake', {}, this.img('cake'), ...[[35.3, 19.3], [42.8, 18.5], [50.6, 18.0], [58.5, 18.5], [66.0, 19.3]].map(([x, y]) => h('span', { style: { left: x + '%', top: y + '%' } }, h('i.fl'), h('i.sm')))))); },
  open_cake(p) {
    const [wish, cake] = p.box.children, lit = [...cake.querySelectorAll('span')], out = (i) => 1050 + i * 85; setTimeout(() => this.gone || sound('blow'), 900);
    return [wish.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-14px)' }], both(520, 1150, 'ease')), ...lit.flatMap((s, i) => [s.children[0].animate([{ transform: 'none' }, { transform: 'skewX(5deg) scale(1,1.10)' }, { transform: 'skewX(-4deg) scale(1.05,.94)' }, { transform: 'none' }], { duration: 480, iterations: 2, delay: i * 40, easing: 'ease-in-out' }), s.children[0].animate([{ transform: 'none', opacity: 1 }, { transform: 'skewX(-34deg) scale(.9,.7)', opacity: 1, offset: 0.6 }, { transform: 'skewX(-46deg) scale(.3,.1)', opacity: 0 }], { duration: 260, delay: out(i), easing: 'ease-in', fill: 'forwards' }), s.children[1].animate([{ transform: 'translateY(0) scale(.4)', opacity: 0 }, { opacity: 0.75, offset: 0.2 }, { transform: `translate(${-14 + i * 5}px,-86px) scale(2.3)`, opacity: 0 }], both(1200, out(i) + 190, 'ease-out'))]),
      cake.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(70px) scale(.9)' }], { duration: 800, delay: 1900, easing: FALL, fill: 'forwards' }), arrive(p, { transform: 'translateY(110px) scale(.86)' }, 1250, 1850)];
  },

  /* ── brown paper and twine ── */
  shut_parcel(p) { p.box = this.add(p, h('div.op.op-parcel', none, ...['t', 'b', 'l', 'r'].map((s) => h('div.fp.' + s, {}, h('i.shade'))), h('i.tw.h'), h('i.tw.v'), this.img('twine', 'knot'))); },
  open_parcel(p) {
    const [t, b, l, r, H, V, knot] = p.box.children, flap = (el, to, delay) => [el.animate([{ transform: 'none' }, { transform: to }], both(900, delay)), el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.72 }, { opacity: 0 }], both(900, delay, 'linear')), el.firstChild.animate([{ opacity: 0 }, { opacity: 0.7 }], both(900, delay))];
    return [knot.animate([{ transform: 'translate(-50%,-50%)' }, { transform: 'translate(-50%,-52%) rotate(-7deg) scale(1.05)', offset: 0.28, opacity: 1 }, { transform: 'translate(-66%,130%) rotate(-42deg) scale(.92)', opacity: 0 }], both(1050, 80)), H.animate([{ transform: 'none' }, { transform: 'translateX(-112%) rotate(-3deg)' }], both(620, 560, FALL)), V.animate([{ transform: 'none' }, { transform: 'translateY(112%) rotate(3deg)' }], both(620, 640, FALL)), ...flap(r, 'rotateY(158deg)', 900), ...flap(l, 'rotateY(-158deg)', 1080), ...flap(t, 'rotateX(158deg)', 1380), ...flap(b, 'rotateX(-158deg)', 1540), p.el.animate([{ transform: 'scale(.96)' }, { transform: 'none' }], { duration: 1200, delay: 1250, easing: OUT, fill: 'backwards' })];
  },

  /* ── a bamboo blind is rolled up ── */
  shut_blind(p) { p.box = this.add(p, h('div.op.op-blind', none, h('div.sl'))); p.roll = this.add(p, this.img('roll', 'op-roll')); p.glow = this.add(p, h('i.op-glow.warm', none)); },
  open_blind(p) {
    const D = p.leaf.offsetHeight + 16, opt = { duration: Math.min(2500, 1400 + D * 0.8), delay: 120, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'both' }; return [p.box.animate([{ transform: 'none' }, { transform: `translateY(${-D}px)` }], opt), p.box.firstChild.animate([{ transform: 'none' }, { transform: `translateY(${D}px)` }], opt), p.roll.animate([{ transform: 'none' }, { transform: `translateY(${-D * 0.5}px) scaleY(1.22)`, offset: 0.5 }, { transform: `translateY(${-D}px) scaleY(1.5)` }], opt), p.roll.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: opt.duration + 60, fill: 'forwards' }), p.glow.animate([{ opacity: 0 }, { opacity: 0.8, offset: 0.4 }, { opacity: 0 }], both(2000, 200, 'ease-out')), p.el.animate([{ transform: 'scale(.965)' }, { transform: 'none' }], { duration: 1800, easing: OUT })];
  },

  /* ── the doors of an old lift slide apart; if there are numbers behind them, they flicker on ── */
  shut_gates(p) { p.box = this.add(p, h('div.op.op-gates', none, h('div.gt.l', {}, this.img('gate')), h('div.gt.r', {}, this.img('gate')), h('i.seam'))); p.glow = this.add(p, h('i.op-glow.warm', none)); const dims = unlit(p); p.dims = dims; p.undo = () => dims.forEach((d) => d.remove()); },
  open_gates(p) {
    const [l, r, seam] = p.box.children, go = { duration: 1500, delay: 420, easing: 'cubic-bezier(.6,.02,.2,1)', fill: 'both' }, on = [1, 0.35, 0.9, 0.2, 0.7, 0.05, 0.3, 0].map((opacity) => ({ opacity })); return [seam.animate([{ opacity: 0, transform: 'scaleX(.3)' }, { opacity: 1, transform: 'none', offset: 0.6 }, { opacity: 0, transform: 'scaleX(6)' }], both(1000, 60, 'ease-out')), l.animate([{ transform: 'none' }, { transform: 'translateX(-101%)' }], go), r.animate([{ transform: 'none' }, { transform: 'translateX(101%)' }], go), p.glow.animate([{ opacity: 0, transform: 'scale(.2,1)' }, { opacity: 0.8, transform: 'none', offset: 0.5 }, { opacity: 0, transform: 'scale(1.3,1.1)' }], both(1700, 380, 'ease-out')), ...p.dims.map((d, i) => d.animate(on, both(600, 1250 + i * 240, 'linear'))), p.box.animate([{ opacity: 1 }, { opacity: 0 }], both(420, 1820, 'ease-in')), p.el.animate([{ transform: 'scale(.95)' }, { transform: 'none' }], { duration: 1600, delay: 350, easing: OUT, fill: 'backwards' })];
  },

  /* ── a neon sign flickers on ── */
  shut_neon(p) { p.box = this.add(p, h('div.op.op-dark.off', none)); },
  open_neon(p) { return [p.box.animate([1, 0.25, 0.9, 0.9, 0.12, 0.75, 0.05, 0.55, 0.55, 0.02, 0.3, 0].map((opacity) => ({ opacity })), both(1250, 250, 'linear'))]; },

  /* ── a paper lantern lights up, floats away, and its light shows the words ── */
  shut_glow(p) { p.box = this.add(p, h('div.op.op-dark', none)); p.lamp = this.add(p, h('div.op-lamp', none, h('i.halo'), this.img('lantern', 'cold'), this.img('lantern', 'warm'))); },
  open_glow(p) {
    const [halo, , warm] = p.lamp.children, up = p.leaf.offsetHeight / 2 + 340;
    return [warm.animate([0, 0.5, 0.15, 0.8, 0.4, 1, 0.86, 1].map((opacity) => ({ opacity })), both(950, 250, 'linear')), halo.animate([{ opacity: 0, transform: 'scale(.3)' }, { opacity: 0.9, transform: 'scale(1)', offset: 0.45 }, { opacity: 1, transform: 'scale(1.25)' }], both(1500, 350, 'ease-out')), p.box.animate([{ opacity: 1 }, { opacity: 0 }], both(1500, 900, 'ease-in-out')), p.lamp.animate([{ transform: 'translate(-50%,-50%)' }, { transform: 'translate(-50%,calc(-50% - 16px))', offset: 0.14 }, { transform: `translate(calc(-50% + 34px),calc(-50% - ${up * 0.5}px)) rotate(3deg)`, offset: 0.6, opacity: 1 }, { transform: `translate(calc(-50% - 10px),calc(-50% - ${up}px)) rotate(-3deg) scale(.8)`, opacity: 0 }], both(2700, 950, 'cubic-bezier(.5,.02,.6,.9)'))];
  },

  /* ── a golden ticket: the stub is torn off, the programme unfolds ── */
  shut_ticket(p) { hide(p); p.box = this.add(p, h('div.op.op-ticket', none, h('div.tk', {}, h('div.a', {}, h('b', { text: 'Admit one' }), h('small', { text: 'and those you love' })), h('div.b', {}, h('b', { text: '★' }))))); },
  open_ticket(p) {
    const [a, b] = p.box.firstChild.children; setTimeout(() => this.gone || sound('tear'), 420);
    return [p.box.firstChild.animate([{ transform: 'rotate(-3deg)' }, { transform: 'rotate(-2deg) scale(1.05)', offset: 0.5 }, { transform: 'rotate(-3deg)' }], { duration: 560, easing: 'ease-in-out' }), b.animate([{ transform: 'none' }, { transform: 'translate(5px,3px) rotate(5deg)', offset: 0.28, opacity: 1 }, { transform: 'translate(60px,260px) rotate(58deg)', opacity: 0 }], both(1250, 430, 'cubic-bezier(.4,.1,.8,.5)')), a.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(-6px) rotate(-2deg)', offset: 0.3, opacity: 1 }, { transform: 'translate(-30px,-190px) rotate(-16deg) scale(.82)', opacity: 0 }], both(1050, 620)), arrive(p, { transform: 'perspective(1300px) rotateX(-74deg)', transformOrigin: '50% 0' }, 1300, 900)];
  },

  /* ── a small velvet curtain ── */
  shut_curtain(p) { p.box = this.add(p, h('div.op.op-curtain', none, h('div.cu.l', {}, this.img('curtain')), h('div.cu.r', {}, this.img('curtain')), this.img('pelmet', 'pm'))); },
  open_curtain(p) {
    const [l, r, top] = p.box.children, draw = (el, s) => el.animate([{ transform: 'none' }, { transform: `scaleX(.97) skewX(${s * 0.6}deg)`, offset: 0.14 }, { transform: `scaleX(.42) skewX(${s * -2.4}deg)`, offset: 0.6 }, { transform: 'scaleX(.13)' }], both(1900, 150)), off = (el, to) => el.animate([{ opacity: 1 }, { opacity: 0, transform: to }], { duration: 620, delay: 2050, easing: 'ease-in', fill: 'forwards' });
    return [draw(l, 1), draw(r, -1), off(l, 'translateX(-40px) scaleX(.10)'), off(r, 'translateX(40px) scaleX(.10)'), off(top, 'translateY(-46px)'), p.el.animate([{ transform: 'scale(.95)' }, { transform: 'none' }], { duration: 1700, easing: OUT })];
  },

  /* ── a spotlight looks for the words, finds them, and the stage is light ── */
  shut_spotlight(p) { p.box = this.add(p, h('div.op.op-spot', none, h('i.beam'), h('i.black'))); },
  open_spotlight(p) {
    const [beam, black] = p.box.children, W = p.leaf.offsetWidth, H = p.leaf.offsetHeight, R = Math.ceil(Math.hypot(W, H) * 1.2 + 260), at = (x, y, s) => `translate(${x * W}px,${y * H}px) scale(${s})`; Object.assign(beam.style, { width: 2 * R + 'px', height: 2 * R + 'px', margin: -R + 'px' }); return [black.animate([{ opacity: 1 }, { opacity: 0 }], both(160, 120, 'linear')), beam.animate([{ transform: at(-0.30, -0.26, 0.8) }, { transform: at(0.30, -0.20, 0.9), offset: 0.26 }, { transform: at(0.16, 0.22, 0.95), offset: 0.44 }, { transform: at(0, -0.04, 1), offset: 0.62 }, { transform: at(0, -0.04, 1.1), opacity: 1, offset: 0.74 }, { transform: at(0, 0, 1.7), opacity: 0 }], both(2700, 160, 'ease-in-out'))];
  },

  /* ── the numbers of a countdown light up one after the other ── */
  shut_lights(p) { hide(p); const dims = unlit(p), u = p.undo; p.dims = dims; p.undo = () => { u(); dims.forEach((d) => d.remove()); }; },
  open_lights(p) { const on = [1, 0.35, 0.9, 0.2, 0.7, 0.05, 0.3, 0].map((opacity) => ({ opacity })); return [arrive(p, { transform: 'translateY(50px)' }, 800, 0), ...p.dims.map((d, i) => d.animate(on, both(620, 560 + i * 300, 'linear')))]; },

  /* ── photos on a string of lights: each swings from its peg until it hangs still ── */
  shut_line(p) { const f = shots(p); f.forEach((x) => { x.style.opacity = '0'; }); p.undo = () => f.forEach((x) => { x.style.opacity = ''; }); },
  open_line(p) { return [...this.open_rise(p), ...shots(p).map((x, i) => { const s = i % 2 ? 1 : -1; x.style.opacity = ''; return x.animate([{ opacity: 0, transform: `translateY(-34px) rotate(${s * 24}deg)` }, { opacity: 1, transform: `rotate(${s * 15}deg)`, offset: 0.16 }, { transform: `rotate(${s * -10}deg)`, offset: 0.36 }, { transform: `rotate(${s * 6}deg)`, offset: 0.56 }, { transform: `rotate(${s * -3.4}deg)`, offset: 0.74 }, { transform: `rotate(${s * 1.5}deg)`, offset: 0.89 }, { transform: 'none' }], { duration: 2900, delay: 240 + i * 170, easing: 'ease-in-out', fill: 'backwards' }); })]; },
  shut_baubles(p) { this.shut_line(p); }, open_baubles(p) { return this.open_line(p); },

  /* ── strips come out of a photo booth ── */
  shut_strip(p) { this.shut_line(p); },
  open_strip(p) { const box = p.el.querySelector('.g-shots'), H = (box ? box.offsetHeight : 300) + 20; setTimeout(() => this.gone || sound('camera'), 300); return [...this.open_rise(p), ...shots(p).map((x, i) => { x.style.opacity = ''; return x.animate([{ transform: `translateY(${-H}px)` }, { transform: 'translateY(6px)', offset: 0.94 }, { transform: 'none' }], { duration: 2000, delay: 520 + i % 2 * 420, easing: 'cubic-bezier(.35,.1,.5,1)', fill: 'backwards' }); })]; },

  /* ── windows in the night; gold frames on a wall: the light comes on in one after the other ── */
  shut_windows(p) { const d = darken(shots(p)); p.dims = d; p.undo = () => d.forEach((x) => x.remove()); },
  open_windows(p) { const order = [1, 0, 3, 2, 5, 4], on = [1, 0.5, 0.95, 0.3, 0.6, 0].map((opacity) => ({ opacity })); return [...this.open_rise(p), ...p.dims.map((d, i) => d.animate(on, both(520, 620 + order[i % 6] * 330, 'linear')))]; },
  shut_frames(p) { this.shut_windows(p); }, open_frames(p) { return [...this.open_rise(p), ...p.dims.map((d, i) => d.animate([{ opacity: 1 }, { opacity: 0 }], both(900, 560 + i * 380, 'ease')))]; },

  /* ── toy blocks tumble into place, a photo on each ── */
  shut_cubes(p) { this.shut_line(p); },
  open_cubes(p) { return [...this.open_rise(p), ...shots(p).map((x, i) => { const s = i % 2 ? 1 : -1, wait = 220 + i * 210; x.style.opacity = ''; sound('drop', 0.5, (wait + 560) / 1000); sound('drop', 0.22, (wait + 900) / 1000); return x.animate([{ opacity: 0, transform: `translate(${s * 70}px,-240px) rotate(${s * 215}deg)`, easing: 'cubic-bezier(.4,0,.9,.6)' }, { opacity: 1, offset: 0.14, easing: 'cubic-bezier(.4,0,.9,.6)' }, { transform: `rotate(${s * 11}deg)`, offset: 0.48, easing: 'cubic-bezier(.2,.6,.5,1)' }, { transform: `translateY(-30px) rotate(${s * -6}deg)`, offset: 0.64, easing: 'cubic-bezier(.5,0,.8,.5)' }, { transform: `rotate(${s * 2}deg)`, offset: 0.80, easing: 'cubic-bezier(.2,.6,.5,1)' }, { transform: `translateY(-7px) rotate(${s * -1}deg)`, offset: 0.89, easing: 'ease-in' }, { transform: 'none' }], { duration: 1250, delay: wait, fill: 'backwards' }); })]; },

  /* ── photos on a baby's mobile: the ring comes down, they turn and come to rest ── */
  shut_mobile(p) { this.shut_line(p); },
  open_mobile(p) { const box = p.el.querySelector('.g-shots'), ring = box ? [box.animate([{ transform: 'translateY(-130px)', opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'translateY(8px)', offset: 0.7 }, { transform: 'none' }], { duration: 1500, easing: OUT, fill: 'backwards' })] : []; return [...this.open_rise(p), ...ring, ...shots(p).map((x, i) => { const s = i % 2 ? 1 : -1; x.style.opacity = ''; return x.animate([{ opacity: 0, transform: `perspective(900px) rotateY(${s * 80}deg) rotate(${s * 9}deg)` }, { opacity: 1, offset: 0.2 }, { transform: `perspective(900px) rotateY(${s * -34}deg) rotate(${s * -5}deg)`, offset: 0.45 }, { transform: `perspective(900px) rotateY(${s * 15}deg) rotate(${s * 2.6}deg)`, offset: 0.72 }, { transform: 'none' }], { duration: 3000, delay: 420 + i * 190, easing: 'ease-in-out', fill: 'backwards' }); })]; },
  /* ── Heirloom Box: a velvet lid with a gold medallion is lifted off the page, towards you, and carried away ── */
  shut_lid(p) { p.box = this.add(p, h('div.op.op-lid', none, h('i.lid-shade'), this.img('lid-velvet', 'lid-top'))); },
  open_lid(p) {
    const [shade, lid] = p.box.children, lift = 'cubic-bezier(.5,.02,.3,1)';
    return [
      lid.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-1.5%) scale(1.025) rotate(-.6deg)', offset: 0.22 }, { transform: 'translate(-16%,-30%) scale(1.15) rotate(-7deg)', opacity: 1, offset: 0.62 }, { transform: 'translate(-44%,-78%) scale(1.22) rotate(-15deg)', opacity: 0 }], both(1800, 120, lift)),
      shade.animate([{ opacity: 1, transform: 'none' }, { opacity: 0.55, transform: 'translate(2%,3%) scale(1.03)', offset: 0.4 }, { opacity: 0, transform: 'translate(-8%,-12%) scale(1.08)' }], both(1500, 120, 'ease-out')),
      p.el.animate([{ transform: 'scale(.97)' }, { transform: 'none' }], { duration: 1800, easing: OUT }),
    ];
  },

  /* ── a sheet of vellum lies on the page; the gold cord slips off and the sheet is drawn away to the side ── */
  shut_vellum(p) { p.box = this.add(p, h('div.op.op-vellum', none, h('i.vel-sheet'), h('i.vel-cord'))); },
  open_vellum(p) {
    const [sheet, cord] = p.box.children;
    return [
      cord.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(-5%)', offset: 0.25 }, { transform: 'translateX(118%)', opacity: 0 }], both(900, 80, 'cubic-bezier(.6,0,.4,1)')),
      sheet.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(2%,-1%) rotate(.6deg)', offset: 0.24 }, { transform: 'translate(62%,-3%) rotate(5deg)', opacity: 1, offset: 0.7 }, { transform: 'translate(116%,-5%) rotate(8deg)', opacity: 0 }], both(1600, 420, 'cubic-bezier(.45,.02,.25,1)')),
      p.el.animate([{ opacity: 0.7 }, { opacity: 1 }], { duration: 1400, delay: 400, easing: 'ease-out' }),
    ];
  },

  /* ── every photo in an oval gold locket: they swing in on their rings and come to rest ── */
  shut_lockets(p) { const f = shots(p); f.forEach((x) => { x.style.opacity = '0'; }); p.undo = () => f.forEach((x) => { x.style.opacity = ''; }); },
  open_lockets(p) {
    return [...this.open_rise(p), ...shots(p).map((f, i) => { f.style.opacity = ''; sound('drop', 0.2, 0.55 + i * 0.2); const o = '50% -6%'; return f.animate([{ opacity: 0, transform: 'translateY(-36px) rotate(-10deg)', transformOrigin: o }, { opacity: 1, offset: 0.32 }, { transform: 'rotate(6deg)', transformOrigin: o, offset: 0.6 }, { transform: 'rotate(-2.5deg)', transformOrigin: o, offset: 0.82 }, { transform: 'none', transformOrigin: o }], { duration: 1400, delay: 320 + i * 200, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'backwards' }); })];
  },
  /* ── Forever Rose: a glass dome over the page is lifted away; the light of the room runs over the glass ── */
  shut_dome(p) { p.box = this.add(p, h('div.op.op-dome', none, this.img('dome-glass', 'dome-top'), h('i.dome-glint'))); },
  open_dome(p) {
    const [dome, glint] = p.box.children;
    return [
      glint.animate([{ transform: 'translateX(-60%) skewX(-12deg)', opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'translateX(140%) skewX(-12deg)', opacity: 0 }], both(900, 0, 'ease-in-out')),
      dome.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-3%)', offset: 0.2 }, { transform: 'translateY(-70%) scale(1.04) rotate(-3deg)', opacity: 1, offset: 0.7 }, { transform: 'translateY(-118%) scale(1.06) rotate(-5deg)', opacity: 0 }], both(1700, 260, 'cubic-bezier(.5,.02,.3,1)')),
      p.el.animate([{ opacity: 0.78 }, { opacity: 1 }], { duration: 1500, delay: 300, easing: 'ease-out' }), // only transform and opacity move
    ];
  },

  /* ── rose petals lie over the page and fall away, turning, until it is clear ── */
  shut_petalfall(p) { hide(p); const many = Array.from({ length: 22 }, (_, i) => h('i.pf', { style: { left: (4 + ((i * 37) % 92)) + '%', top: (6 + ((i * 53) % 84)) + '%', rotate: ((i * 47) % 180) + 'deg', scale: String(0.8 + ((i * 7) % 5) / 10) } })); p.box = this.add(p, h('div.op.op-petals', none, ...many)); },
  open_petalfall(p) {
    const out = [...p.box.children].map((el, i) => { const s = i % 2 ? 1 : -1; return el.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${s * (14 + (i % 4) * 9)}px, ${60 + (i % 5) * 24}px) rotate(${s * 70}deg)`, opacity: 1, offset: 0.55 }, { transform: `translate(${s * (30 + (i % 4) * 14)}px, ${170 + (i % 5) * 40}px) rotate(${s * 160}deg)`, opacity: 0 }], both(1500, (i % 7) * 70, 'cubic-bezier(.5,0,.75,.6)')); });
    return [...out, arrive(p, { transform: 'translateY(16px)' }, 1300, 380)];
  },

  /* ── every photo in a round rose-gold cameo with a little bow: they open like flowers ── */
  shut_cameos(p) { const f = shots(p); f.forEach((x) => { x.style.opacity = '0'; }); p.undo = () => f.forEach((x) => { x.style.opacity = ''; }); },
  open_cameos(p) {
    return [...this.open_rise(p), ...shots(p).map((f, i) => { f.style.opacity = ''; return f.animate([{ opacity: 0, transform: 'scale(.62) rotate(-14deg)' }, { opacity: 1, offset: 0.4 }, { transform: 'scale(1.05) rotate(3deg)', offset: 0.72 }, { transform: 'none' }], { duration: 1100, delay: 300 + i * 170, easing: DROP, fill: 'backwards' }); })];
  },
};
