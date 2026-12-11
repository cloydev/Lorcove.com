// Ruby Season's own scene: a small theatre on a holiday evening. Footlights glow, the velvet curtains gather to the sides, and
// the stage behind them is bright. What plays there (a photo or a moving picture) and the words on the gold shield over the
// stage and on its front are live.
const STAGE_LOOKS = { ruby: { velvet: [.335, .0055, .0165], deep: [.120, .0040, .0095], wall: [.082, .0042, .0088], gold: [1, .760, .395, .20], cream: [.93, .84, .68], back: [1, .80, .52] } };

function theatre({ look = 'ruby', aspect = 'portrait' } = {}) {
  const portrait = aspect === 'portrait', L = STAGE_LOOKS[look] || STAGE_LOOKS.ruby, r = dice(61), N = 99, FPS = 30;
  const X1 = portrait ? .900 : 1.760, Z0 = portrait ? -1.36 : -1.06, Z1 = portrait ? 1.44 : 1.04, COL = portrait ? .165 : .24, EDGE = X1 + COL, WIDE = portrait ? 2.0 : 4.4;
  const house = new Shape(), gold = new Shape(), swags = new Shape(), seats = new Shape(), green = new Shape(), G = MAT.STEEL, VEL = MAT.VELVET;
  // inks: 0 velvet, 1 dark velvet, 2 wall, 3 gold, 4 cream, 5 unused, 6 stage back, 7 red balls, 8 small lights, 9 dark
  const inks = [[...L.velvet, 0], [...L.deep, 0], [...L.wall, .45], L.gold, [...L.cream, 2], [1, 1, 1, 0], [...L.back, .60], [.62, .010, .022, .04], [1, .70, .30, 4.2], [.016, .008, .008, .4]];

  /* ── the hall, the stage, its floor and its front ── */
  house.sheet((u, v) => [(u - .5) * 12, 1.55, (v - .5) * 9], 2, 2, MAT.MATTE, { id: 6 });
  for (let i = 0, n = portrait ? 17 : 35; i < n; i++) { const w = .150, x = (i + .5 - n / 2) * w; brick(house, [x, .40, Z0 - .030], [w / 2 - .002, 1.15, .030], .003, MAT.WOOD, i * 3); } // planks that run to the back
  const FY = -.760, fz = Z0 - .20; brick(house, [0, FY + .03, Z0 - .035], [WIDE, .045, .045], .026, G, 3); brick(house, [0, FY + .085, fz - .065], [WIDE, .055, .195], .020, MAT.MATTE, 2); brick(house, [0, FY + .05, fz - .290], [WIDE, .055, .036], .020, G, 3);
  for (const s of [-1, 1]) { brick(house, [s * (EDGE + 2), .10, .0], [2, .09, 5], .02, MAT.MATTE, 2); const f = house.t.length; house.sheet((u, v) => { const a = -.2 + u * (Math.PI + .4), q = COL / 2 * .80 * (1 + .060 * Math.cos(a * 18)); return [s * (X1 + COL / 2) - q * Math.cos(a), -.085 - q * Math.sin(a), Z0 + .10 + v * (Z1 - Z0 - .20)]; }, 130, 4, MAT.MATTE, { id: 4 }); void f; for (const [z, h, q] of [[Z0 + .045, .050, 1.0], [Z0 + .105, .016, .94], [Z1 - .045, .050, 1.05], [Z1 - .105, .016, .94]]) brick(house, [s * (X1 + COL / 2), -.105, z], [COL / 2 * q, .115, h], .014, G, 3); }
  brick(house, [0, .05, Z1 + .95], [WIDE, .09, .95], .02, MAT.MATTE, 2); brick(house, [0, -.085, Z1 + .050], [WIDE, .15, .050], .024, G, 3); brick(house, [0, -.130, Z1 + .118], [WIDE, .19, .018], .010, G, 3); for (let i = 0, n = portrait ? 26 : 56; i < n; i++) brick(house, [(i + .5 - n / 2) * .086, -.140, Z1 + .165], [.026, .16, .026], .006, MAT.MATTE, 4); brick(house, [0, -.160, Z1 + .212], [WIDE, .22, .020], .012, G, 3);

  /* ── the gold shield with the words, scrolls at its sides, a star over it; a plate on the front of the stage ── */
  const SZ = Z1 + (portrait ? .500 : .395), SW = portrait ? 1.50 : 1.90, SH = portrait ? .400 : .330; { const f = gold.t.length; plate(gold, SW, SH, .10, .060, .028, G, 3); plate(gold, SW - .10, SH - .10, .060, .080, .012, MAT.PAPER, 4); gold.place(M.move(0, -.20, SZ), f); }
  const scroll = (cx, cz, s, k, up = 1) => gold.wire(Array.from({ length: 70 }, (_, i) => { const u = i / 69, a = u * 4.2 * Math.PI, q = .105 * k * (1 - u * .86); return [cx + s * (q * Math.cos(a) - .105 * k), -.215 - .02 * Math.sin(u * 3), cz + up * q * Math.sin(a)]; }), (u) => .0185 * k * (1.05 - .55 * u), G, { id: 3, sides: 14 });
  for (const s of [-1, 1]) { scroll(s * (SW / 2 + .150), SZ + .02, s, 1.0); scroll(s * (SW / 2 + .085), SZ - .10, s, .70, -1); const lf = (x, z, a, l, w) => { const c = Math.cos(a), q = Math.sin(a); gold.sheet((u, v) => { const k = v - .5, b = Math.sin(Math.PI * u ** .8) * w * k, p = u * l; return [x + p * c - b * q, -.225 - .045 * (1 - Math.abs(k) * 2) * Math.sin(Math.PI * Math.min(1, u + .02)), z + p * q + b * c]; }, 14, 8, G, { id: 3 }); }; for (let i = 0; i < 5; i++) lf(s * (SW * .16 + i * .10), SZ + SH / 2 + .005, Math.PI / 2 - s * (.25 + i * .22), .20 - i * .022, .085 - i * .006); }
  gold.ball([0, -.235, SZ + SH / 2 + .030], .062, G, { seg: 32, id: 3 }); gold.ball([0, -.235, SZ + SH / 2 + .115], .034, G, { seg: 24, id: 3 });
  { const f = gold.t.length; plate(gold, portrait ? 1.16 : 1.60, .215, .045, .030, .012, G, 3); plate(gold, portrait ? 1.09 : 1.53, .150, .026, .042, .006, MAT.PAPER, 4); gold.place(M.move(0, FY + .022, fz - .065), f); }

  /* ── footlights ── */
  const FL = portrait ? [-.80, -.40, 0, .40, .80] : [-1.60, -.96, -.32, .32, .96, 1.60]; for (const x of FL) { gold.sheet((u, v) => { const a = Math.PI * u, b = Math.PI / 2 * v; return [x + .100 * Math.cos(a) * Math.cos(b * .96), FY - .010 - .050 * Math.sin(b), Z0 + .004 + .105 * Math.sin(a) * Math.cos(b * .96) * 1.0]; }, 30, 12, G, { id: 3 }); for (let k = 1; k < 7; k++) { const a = Math.PI * k / 7; gold.wire([[x + .012 * Math.cos(a), FY - .064, Z0 + .016], [x + .098 * Math.cos(a), FY - .020, Z0 + .100 * Math.sin(a)]], .0048, G, { id: 3, sides: 6 }); } }

  /* ── short drapes under the arch, with a gold fringe ── */
  const nS = portrait ? 3 : 5, sw = 2 * (X1 + .02) / nS; for (let i = 0; i < nS; i++) { const x0 = -X1 - .02 + i * sw, sg = (u, v) => { const b = Math.sin(Math.PI * u) ** .85, drop = .02 + v * (portrait ? .115 + .245 * b : .070 + .165 * b), fold = .034 * Math.sin(v * 23 + 3 * b) * b ** .6; return [x0 + u * sw + .012 * Math.sin(v * 9) * (1 - b), -.235 - .045 * b - fold, Z1 + .02 - drop + .010 * Math.sin(v * 23 + 1.2) * b]; }; swags.sheet(sg, 54, 56, VEL, { id: 0 }); swags.wire(Array.from({ length: 50 }, (_, j) => { const p = sg(j / 49, 1); return [p[0], p[1] - .006, p[2]]; }), .0105, G, { id: 3, sides: 10 }); for (let j = 0; j < 46; j++) { const p = sg((j + .5) / 46, 1), l = .078 + r(-.006, .006); swags.wire([[p[0], p[1], p[2]], [p[0] + r(-.004, .004), p[1] - .004, p[2] - l]], .0058, G, { id: 3, sides: 5 }); } }
  for (let i = 0; i <= nS; i++) { const x = -X1 - .02 + i * sw; swags.sheet((u, v) => { const a = u * 2 * Math.PI, w = .070 + .030 * v, l = (portrait ? .42 : .27) + .04 * Math.cos(a); return [x + w * Math.sin(a) * .9 + .010 * Math.sin(a * 3), -.285 - .045 * Math.cos(a) - .016 * Math.cos(a * 4) * v, Z1 + .02 - v * l]; }, 60, 14, VEL, { loopU: true, id: 0 }); swags.ball([x, -.335, Z1 - .015], .030, G, { seg: 18, id: 3 }); }

  /* ── the backs of the front seats, out of focus; pine, balls and small lights over the arch ── */
  for (let i = 0, n = portrait ? 4 : 8; i < n; i++) { const x = (i + .5 - n / 2) * .64; seats.sheet((u, v) => { const a = Math.PI * u, b = v * Math.PI / 2, R = .265, z = Math.sin(a) ** .62 * R * 1.15, X = -Math.cos(a) * R, k = Math.cos(b) ** .5; return [x + X * (.80 + .20 * k), -2.55 - .085 * Math.sin(b), (portrait ? -1.94 : -1.46) - .30 + (z + .20) * (.86 + .14 * k)]; }, 34, 10, VEL, { id: 1 }); brick(seats, [x, -2.5, (portrait ? -1.94 : -1.46) - .50], [.255, .07, .34], .05, VEL, 1); seats.wire(Array.from({ length: 30 }, (_, j) => { const a = Math.PI * j / 29; return [x - Math.cos(a) * .268, -2.50, (portrait ? -1.94 : -1.46) - .30 + Math.sin(a) ** .62 * .308 + .20]; }), .016, G, { id: 3, sides: 8 }); }
  const GX = portrait ? 1.25 : 3.0, gz = Z1 + .235, skip = SW / 2 + .20; for (let i = 0, n = portrait ? 18 : 50; i < n; i++) { const x = (i / (n - 1) - .5) * 2 * GX; if (Math.abs(x) < skip - .22) continue; pineTwig(green, x, -.36 - r(0, .08), gz + r(0, .05), (x < 0 ? 180 : 0) + (x < 0 ? 1 : -1) * r(-30, 34), r(.28, .42), r, 28); } for (let i = 0, n = portrait ? 12 : 34; i < n; i++) { const x = (i / (n - 1) - .5) * 2 * GX * .98; if (Math.abs(x) < skip) continue; green.ball([x, -.50 - r(0, .05), gz + r(-.05, .07)], r(.040, .068), i % 2 ? G : MAT.GLOSS, { seg: 26, id: i % 2 ? 3 : 7 }); green.ball([x + .07, -.52, gz + r(-.04, .09)], .0140, MAT.EMIT, { seg: 10, id: 8 }); }

  /* ── the curtains: the cloth keeps its length, so the folds get deeper as they gather ── */
  const K = portrait ? 8 : 13, W0 = X1 + .045, W1 = portrait ? .150 : .30, full = 2.05 * W0 / K, TOP = Z1 + .03, BOT = Z0 + .016, ease = (x) => { const k = clamp01(x); return k * k * k * (k * (k * 6 - 15) + 10); };
  const curtain = (side) => (t) => {
    const g = new Shape(), at = (u, v) => { // u from the wall to the middle, v from the rail to the hem
      const o = ease((t - .52 - .20 * v - .05 * (1 - u) * v) / 1.50), w = W0 + (W1 - W0) * o, p = w / K, A = Math.min(.150, p / (2 * Math.PI) * Math.sqrt(2 * Math.max(0, (full / p) ** 2 - 1)) * .84), go = Math.exp(-(((t - 1.34) / .46) ** 2)), q = u * K * 2 * Math.PI + .55 * Math.sin(v * 2.4 + u * 5) * v + side, sway = .030 * v * v * go * Math.sin(u * 3 + t * 5);
      return [side * (X1 + .020 - u * w + sway), .035 - A * (Math.sin(q) + .20 * Math.sin(2 * q + .6)) - .020 * v * go * Math.sin(u * 9 + t * 6), TOP + (BOT - TOP) * v - .006 * Math.cos(q) * v]; };
    g.sheet(at, K * 13, 22, VEL, { id: 0, flip: side < 0 }); g.sheet((u, v) => { const p = at(u, .955 + v * .045); return [p[0], p[1] - .0055 - .003 * Math.abs(Math.sin(u * K * 60)), p[2]]; }, K * 13, 2, G, { id: 3, flip: side < 0 }); g.wire(Array.from({ length: 22 }, (_, i) => { const p = at(1, i / 21); return [p[0], p[1] - .004, p[2]]; }), .0115, G, { id: 3, sides: 8 }); return g;
  };

  const boxes = [softBox([-3.6, -7.0, 4.6], [0, 0, 0], 1.6, 1.6, 420, [1, .86, .68]), softBox([5.0, -5.4, 1.0], [0, 0, 0], 1.2, 5, 70, [1, .50, .42]), softBox([0, -12, 2.4], [0, 0, 0], 8, 4, 105, [1, .84, .66])];
  const dist = 9, tan = (portrait ? 4.62 : 3.36) / 2 / dist;
  const pose = (t) => {
    const push = easeOut(0, 3.2, t, 2.2), near = dist * (1.085 - .085 * push), o = ease((t - .56) / 1.5), up = smooth(.05, .55, t), f = 1 + .02 * Math.sin(t * 17), spot = 1 - smooth(.5, 1.3, t), sx = .22 * Math.sin(t * 1.9 + .4) * spot;
    return {
      place: [M.id(), M.id(), M.id(), M.id(), M.id(), M.id(), M.id()], on: [true, true, true, true, true, true, true], cam: { p: [0, -near, portrait ? .04 : .02], tan, focus: near - .05, lens: .075 }, bulbs: [], sparks: [],
      quads: [...boxes, softBox([sx - .2, -5.2, 3.6], [sx, 0, -.1], .20, .20, 520 * spot + .01, [1, .90, .72], 30)],
      lamps: [...FL.filter((_, i) => portrait ? i % 2 === 0 : i % 2 === 1 || i === 0 || i === 4).slice(0, 3).map((x) => ({ at: [x, FY + .045, Z0 + .050], r: .030, rgb: [1, .62, .28], watt: 15 * up * f })), { at: [-.62 * X1, .95, Z1 + .42], r: .14, rgb: [1, .74, .42], watt: 150 * (.25 + .75 * o) }, { at: [.62 * X1, .95, Z1 + .42], r: .14, rgb: [1, .74, .42], watt: 150 * (.25 + .75 * o) }],
    };
  };
  const VX = X1 - W1 - .012;
  return {
    fps: FPS, frames: N, shutter: .46 / FPS, bounces: 6, pearl: 0, shapes: [house, gold, swags, seats, green, new Shape(), new Shape()], live: [{ obj: 5, make: curtain(-1) }, { obj: 6, make: curtain(1) }], copies: 4, room: 48000, pose,
    print: { label: [1, [-SW / 2 + .085, SZ + SH / 2 - .065, SW / 2 - .085, SZ - SH / 2 + .065, -.2415], 1, () => true], settled: [0, [-VX, Z1 - (portrait ? .43 : .28), VX, Z0 + .030, .26], 1, (t) => t > 1.78], caption: [1, [portrait ? -.52 : -.74, fz - .065 + .068, portrait ? .52 : .74, fz - .065 - .068, FY + .0005], 1, () => true] },
    look: { inks, ribbon: [.95, .70, .30] }, bulb: { rgb: [1, 1, 1], gain: 0, r: .01 },
    sky: { zenith: [.050, .024, .022], horizon: [.050, .026, .024], ground: [.030, .012, .012] }, back: { at: [0, 0], width: 30, far: 14, blur: .4, gain: .05, lift: 1, tint: [1, .5, .4], bokeh: 1 },
    grade: { exposure: 1.16, contrast: 1.12, saturation: 1.08, vignette: .30, bloom: .095, spread: .6, warm: [1.01, 1, .99], keep: 9 },
  };
}
theatre.pictures = { paper: 'grain' };
SCENES.theatre = theatre;
