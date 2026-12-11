// The storybook: a cloth-bound book with gold on its cover lies on linen. It opens by itself, light comes out of it, its
// first leaves turn in the air, and a blank page is left. What is printed there (a photo or a moving picture, a few
// words, the names on the cover) is live: the page lays it on the paper. Birds and petals are flown over it by the page too.
const BOOK_LOOKS = { // cover cloth, paper inside the cover, the linen it lies on, the ribbon, what lies around it
  ivory: { cloth: [.78, .685, .530], end: [.20, .33, .26], table: [.70, .675, .60], ribbon: [.70, .52, .32], around: 'flowers' },
  lilac: { cloth: [.30, .195, .62], end: [.70, .62, .90], table: [.74, .70, .90], ribbon: [.80, .62, .90], around: 'flowers' },
  coral: { cloth: [.78, .130, .085], end: [.96, .62, .26], table: [.92, .80, .64], ribbon: [.98, .70, .30], around: 'stars' },
  crimson: { cloth: [.205, .0065, .012], end: [.050, .13, .072], table: [.105, .205, .140], ribbon: [.78, .56, .26], around: 'baubles' },
  midnight: { cloth: [.0075, .0135, .066], end: [.10, .13, .30], table: [.150, .165, .30], ribbon: [.76, .60, .34], around: 'stars' },
};

function book({ look = 'ivory', aspect = 'portrait' } = {}) {
  const portrait = aspect === 'portrait', L = BOOK_LOOKS[look] || BOOK_LOOKS.ivory, r = dice(23), W = 1.80, H = 2.56, T = .23, ZC = portrait ? .06 : 0, TOP = T + .040; // the page, the thickness of the paper block, where the page lies
  const cloth = new Shape(), base = new Shape(), cover = new Shape(), around = new Shape(), gobo = new Shape(), FOIL = MAT.FOIL;

  /* ── linen under it, pulled into a few soft folds away from the book ── */
  const LX = portrait ? 2.1 : 5.2, LZ = portrait ? 3.4 : 3.2, fold = (x, z) => {
    const dx = Math.max(0, portrait ? Math.abs(x) - W / 2 - .05 : Math.abs(x) - W - .12), out = smooth(0, .46, Math.hypot(dx, Math.max(0, Math.abs(z - ZC) - H / 2 - .06))), a = x * .62 + z * .80 + .34 * noise3(x * .7, z * .7, 4), b = -x * .85 + z * .50 + .30 * noise3(x * .8, z * .6, 8), ridge = (q, s) => Math.exp(-(((q % 1.7 + 1.7) % 1.7 - .85) ** 2) / s);
    return -(ridge(a + .95, .030) * .140 + ridge(b * .8 + .2, .050) * .085 + ridge(a * 1.9 + b * .4, .022) * .034) * out - .020 * noise3(x * 2.3, z * 2.3, 2) * out - .004 * noise3(x * 6, z * 6, 5);
  };
  cloth.sheet((u, v) => { const x = (u - .5) * 2 * LX, z = ZC + (v - .5) * 2 * LZ; return [x, fold(x, z) + .006, z]; }, portrait ? 160 : 340, portrait ? 260 : 210, MAT.LINEN);

  /* ── the part that lies still: back board, spine, the block of paper with gilded edges, a satin ribbon ── */
  const board = (g, x0, w, h, y, t, ink) => { const from = g.t.length; plate(g, w, h, .030, t, .010, MAT.CLOTH, ink); g.place(M.move(x0 + w / 2, y, 0), from); };
  board(base, -.02, W + .075, H + .110, -.019, .036, 2);
  base.sheet((u, v) => { const a = Math.PI * (u - .5), z = (v - .5) * (H + .110); return [-.012 - .062 * Math.cos(a) ** .8, -(TOP - .012) / 2 - (TOP - .020) / 2 * Math.sin(a), z]; }, 18, 4, MAT.CLOTH, { id: 2 }); // the rounded back
  const PW = W, out = [[0, H / 2], [PW, H / 2], [PW, -H / 2], [0, -H / 2]];
  for (let i = 0; i < 3; i++) { const [a, b] = [out[i], out[i + 1]], n = i === 1 ? 60 : 60; base.sheet((u, v) => { const x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u, y = -.037 - (TOP - .038) * v, cup = .012 * Math.sin(Math.PI * v) - .0016 * Math.abs(Math.sin(v * 58)); return i === 1 ? [x - cup, y, z] : [x, y, z + (i ? 1 : -1) * cup * .4]; }, n, 90, FOIL); } // gold on the edges of the leaves
  { const len = H + .60, cut = H + .02, hang = .17; // a satin ribbon down the fold, over the edge and onto the linen
    base.sheet((u, v) => { const s = u * len, w = (v - .5) * .088, over = Math.max(0, s - cut), k = smooth(0, hang, over), z = H / 2 + .02 - Math.min(s, cut) - over * (1 - .62 * Math.sin(Math.PI * clamp01(over / hang)) * .6), x = .128 + .016 * Math.sin(s * 2.1) + .13 * k * smooth(hang * .4, .5, over), page = -(TOP + .0062) + .105 * Math.exp(-(x + w) / .115), y = page * (1 - k) + (fold(x - W / 2, z) - .012 - .030 * Math.sin(clamp01((over - hang) / .34) * Math.PI) ** 2) * k;
      return [x + w * (1 - .10 * k) + .020 * Math.sin(over * 9), y - .0030 * Math.cos(v * 6.283), z - (u > .93 ? (u - .93) / .07 * (.030 - .075 * Math.abs(v - .5) * 2) * -1 : 0)]; }, 190, 8, MAT.SATIN); }

  /* ── the cover, hinged at its left edge: in its own frame the hinge is x = 0 and it lies on the page at y = 0 ── */
  const CT = .036, CW = W + .070, CH = H + .110, X0 = .105, YF = -CT - .0007; // thickness; the board starts after the joint
  cover.sheet((u, v) => { const x = u * (X0 + .012); return [x, -CT * smooth(0, .25, u) + .020 * Math.sin(Math.PI * clamp01((u - .12) / .88)) - CT * .02, (v - .5) * CH]; }, 22, 8, MAT.CLOTH, { id: 2 });
  board(cover, X0, CW - X0, CH, -CT / 2, CT, 2);
  cover.sheet((u, v) => [.02 + u * (CW - .055), .0012, (v - .5) * (CH - .060)], 2, 2, MAT.PAPER, { id: 1 }); // the coloured paper inside it
  const CX = X0 + (CW - X0) / 2, line = (pts, w, loop = true) => inlay(cover, pts, w, YF, FOIL, 0, loop), dot = (x, z, q) => cover.flat(Array.from({ length: 12 }, (_, i) => [x + q * Math.cos(i * Math.PI / 6), YF, z + q * Math.sin(i * Math.PI / 6)]), FOIL);
  const foilLeaf = (x, z, a, len, wid) => { const N = 12, side = (s) => Array.from({ length: N + 1 }, (_, i) => { const u = i / N; return [u * len, s * Math.sin(Math.PI * u ** .78) * wid / 2]; }), p = [...side(1), ...side(-1).reverse().slice(1, -1)], c = Math.cos(a), s = Math.sin(a); cover.flat(p.map(([q, w]) => [x + q * c - w * s, YF, z + q * s + w * c]), FOIL); };
  const frame = (ix, iz, R) => { const X = (CW - X0) / 2 - ix, Z = CH / 2 - iz, p = [], run = (a, b) => { const n = 26; for (let i = 1; i < n; i++) p.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); }; const c = [[X, Z, 180], [X, -Z, 90], [-X, -Z, 0], [-X, Z, -90]]; c.forEach(([x, z, a0], i) => { for (let j = 0; j <= 12; j++) { const a = rad(a0 + (90 - 90 * j / 12) - (i % 2 ? 0 : 0)); void a; } const s1 = Math.sign(x), s2 = Math.sign(z), st = i % 2 === 0 ? [[0, 1], [1, 0]] : [[1, 0], [0, 1]]; void st; const arc = []; for (let j = 0; j <= 12; j++) { const q = j / 12 * Math.PI / 2; arc.push(i % 2 === 0 ? [x - s1 * R * Math.cos(q), z - s2 * R * Math.sin(q)] : [x - s1 * R * Math.sin(q), z - s2 * R * Math.cos(q)]); } if (p.length) run(p[p.length - 1], arc[0]); p.push(...arc); }); const a = p[p.length - 1], b = p[0]; run(a, b); return p.map(([x, z]) => [x + CX, z]); }; // a frame whose corners bend inwards
  line(frame(.085, .085, .17), .0100); line(frame(.120, .120, .17), .0036);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = CX + sx * ((CW - X0) / 2 - .135), z = sz * (CH / 2 - .135); dot(x, z, .0150); for (const k of [-1, 0, 1]) { const b = Math.atan2(-sz, -sx) + k * .80; foilLeaf(x + .030 * Math.cos(b), z + .030 * Math.sin(b), b, k ? .118 : .150, .034); } }
  for (const s of [-1, 1]) { // two branches that meet at the bottom, round the names
    const RX = .545, RZ = .665, at = (q) => { const a = rad(-90 + s * (4 + q * 158)); return [CX + RX * Math.cos(a), RZ * Math.sin(a), Math.atan2(RZ * Math.cos(a) * s, -RX * Math.sin(a) * s)]; };
    line(Array.from({ length: 60 }, (_, i) => at(i / 59 * .97).slice(0, 2)), .0046, false);
    for (let i = 0; i < 20; i++) { const q = .045 + i / 19 * .92, [x, z, a] = at(q), k = 1 - .40 * q, o = i % 2 ? 1 : -1, b = a + o * (.80 + .08 * Math.sin(i * 2.1)); foilLeaf(x + .006 * Math.cos(b), z + .006 * Math.sin(b), b, .196 * k, .062 * k); if (i % 3 === 1) { const c = a - o * .95, d = .098 * k; line([[x, z], [x + d * Math.cos(c), z + d * Math.sin(c)]], .0026, false); dot(x + d * Math.cos(c), z + d * Math.sin(c), .0150 * k + .003); } }
    const e = at(.985); foilLeaf(e[0], e[1], e[2], .10, .034);
  }
  dot(CX, -.700, .024); for (const k of [-1, 0, 1]) foilLeaf(CX + .020 * Math.sin(k), -.730, -Math.PI / 2 + k * .74, k ? .13 : .165, .042);
  for (const q of [0, .030]) line([[X0 + .038 + q, CH / 2 - .02], [X0 + .038 + q, -CH / 2 + .02]], q ? .0022 : .0050, false);

  /* ── the leaves: every leaf is bent by the air while it turns; the page under them sinks into the fold ── */
  const LEAVES = 7, ease = (x) => { const k = clamp01(x); return k * k * k * (k * (k * 6 - 15) + 10); }, END = 187.0, HY = -(TOP + .006), cov = (t) => END * ease((t - .10) / 1.36) ** .94 - 1.1 * Math.exp(-Math.max(0, t - 1.46) * 7) * Math.sin(Math.max(0, t - 1.46) * 24), turnOf = (i, t) => ease((t - .46 - i * .120) / 1.06);
  const leaves = (t) => {
    const g = new Shape(), open = smooth(.5, 1.5, t), low = (x) => .105 * open * Math.exp(-x / .115);
    g.sheet((u, v) => { const x = u ** 1.6 * PW, z = (v - .5) * H; return [x, -(TOP + .0012) + low(x) - .004 * open * Math.sin(x * 2.1 + .4), z]; }, 60, 10, MAT.PAPER, { id: 0 }); // the page that stays
    for (let i = 0; i < LEAVES; i++) {
      const p = turnOf(i, t), y0 = -(TOP + .0030 + .0016 * (LEAVES - i)); if (p <= 0) { if (i < 1) g.sheet((u, v) => [u * PW, y0, (v - .5) * H], 2, 2, MAT.PAPER, { id: 0 }); continue; }
      const th = rad(cov(t)), lift = .0045 + .0022 * (i + 1), last = END - 1.4, down = smooth(.80, 1, p), a0 = last * p, lag = (54 - i * 2) * Math.sin(Math.PI * p) ** 1.1, NU = 34, NV = 8, rows = [];
      for (let j = 0; j <= NV; j++) { const w = j / NV - .5, tw = 13 * Math.sin(Math.PI * p) * w * (i % 2 ? 1 : -1); let x = .004, y = y0 + low(0) * (1 - Math.abs(2 * p - 1) * .3) * .5; const row = [[x, y]]; for (let k = 0; k < NU; k++) { const s = (k + .5) / NU, f = rad(Math.max(p < .5 ? .25 : 0, a0 - lag * s ** 1.25 + tw * s + 5 * Math.sin(s * 7 + t * 9 + i) * Math.sin(Math.PI * p) * s)), d = PW / NU; x += Math.cos(f) * d; y -= Math.sin(f) * d; const q = (k + 1) * d - .010, up = lift + .030 * Math.exp(-(((q - .060) / .070) ** 2)), rest = [-.015 + q * Math.cos(th) + up * Math.sin(th), HY - q * Math.sin(th) + up * Math.cos(th)]; row.push([x + (rest[0] - x) * down, y + (rest[1] - y) * down]); } rows.push(row); }
      g.sheet((u, v) => { const [x, y] = rows[Math.round(v * NV)][Math.round(u * NU)]; return [x, y, (v - .5) * H]; }, NU, NV, MAT.PAPER, { id: 4 });
    }
    return g;
  };

  /* ── a thin gold frame on the page that stays ── */
  const onPage = (x0, x1, z, w) => inlay(base, roundRect(x1 - x0, 2 * z, .012, z, .05).map(([x, q]) => [x + (x0 + x1) / 2, q]), w, (x) => -(TOP + .0012) + .105 * Math.exp(-x / .115) - .004 * Math.sin(x * 2.1 + .4) - .0011, FOIL);
  onPage(.215, PW - .085, H / 2 - .100, .0046); onPage(.240, PW - .110, H / 2 - .125, .0019);

  /* ── on the linen around it ── */
  const spots = portrait ? [[-.74, 1.74, 24, 1.10], [-.30, 2.02, 80, .98], [.80, -1.78, 150, 1.06]] : [[-2.42, 1.06, 24, 1.14], [-2.02, 1.44, 80, 1.0], [2.62, -1.14, 190, 1.08], [2.72, 1.28, 130, 1.0]];
  if (L.around === 'flowers') {
    for (const [x, z, sp, s] of spots) sampaguita(around, lay(x, fold(x, z) - .030, z, sp, r(-14, 14), r(-14, 14)), s, r, { id: Math.floor(r(0, 80)) });
    for (const [x, z, sp, l, w] of portrait ? [[-.90, 1.62, 205, .50, .25], [-.46, 2.08, 62, .46, .22], [-.96, 2.00, 120, .42, .21], [.98, -1.70, 320, .48, .24], [.62, -1.98, 250, .44, .21]] : [[-2.62, .90, 205, .52, .26], [-2.14, 1.60, 62, .48, .23], [-2.60, 1.28, 128, .46, .22], [2.84, -1.30, 320, .50, .25], [2.42, -1.34, 235, .46, .22], [2.92, 1.14, 330, .50, .25]]) leaf(around, lay(x, topOf(fold, x, z, sp, l) - .012, z, sp, r(-6, 6), 0), l, w, r(.08, .18), Math.floor(r(0, 50)));
    for (const [x, z, sp] of portrait ? [[.10, 1.72, 140], [.36, -1.62, 20], [.86, 1.60, 60], [-.78, -1.66, 300], [-.20, -1.92, 90]] : [[-1.62, 1.50, 140], [1.60, -1.54, 20], [2.2, 1.46, 60], [-2.2, -1.36, 300], [2.5, .4, 210]]) { const f = around.t.length; around.sheet(petal(.16, .052, .10, .7, .05), 12, 10, MAT.PETAL, { id: 7 }); around.place(lay(x, fold(x, z) - .010, z, sp, 4, 0), f); }
  } else {
    const gold = L.around === 'baubles', list = portrait ? [[-.78, 1.78, .15], [-.46, 2.02, .10], [-.98, 2.10, .085], [.84, -1.74, .13], [.56, -1.96, .080], [1.0, 1.72, .060], [-.86, -1.76, .065], [.30, 1.66, .050]] : [[-2.52, 1.14, .17], [-2.14, 1.46, .11], [-2.78, 1.50, .09], [2.66, -1.20, .15], [2.32, -1.48, .09], [2.86, 1.28, .10], [-2.36, -1.40, .08], [1.70, 1.54, .06]];
    list.forEach(([x, z, q], i) => { if (gold) { around.ball([x, fold(x, z) - q * .96, z], q, i % 3 === 2 ? MAT.GLOSS : MAT.BRASS, { seg: 40, id: 6 }); if (q > .08) { around.wire([[x, fold(x, z) - q * 1.9, z + q * .35], [x + q * .16, fold(x, z) - q * 2.05, z + q * .45], [x + q * .02, fold(x, z) - q * 2.12, z + q * .58], [x - q * .12, fold(x, z) - q * 2.0, z + q * .45]], .006, MAT.WIRE, { sides: 6, loop: true }); } } else sparkle(around, lay(x, fold(x, z) - q * .30, z, r(0, 90), r(-16, 16), r(-16, 16)), q * 1.35, i % 3 === 1 ? MAT.PEARL : MAT.BRASS, 7, .20); });
    if (gold) for (const [x, z, sp, l, w] of portrait ? [[-.98, 1.58, 205, .56, .20], [-.40, 2.16, 52, .52, .18], [-1.02, 2.04, 120, .46, .17], [1.0, -1.60, 320, .52, .19], [.66, -2.10, 262, .48, .18], [.42, -1.74, 200, .40, .15]] : [[-2.74, .92, 205, .58, .22], [-2.04, 1.62, 62, .54, .20], [2.88, -1.36, 320, .54, .20], [2.44, -1.30, 235, .50, .19], [2.96, 1.06, 330, .50, .19]]) leaf(around, lay(x, topOf(fold, x, z, sp, l) - .012, z, sp, r(-6, 6), 0), l, w, r(.08, .18), Math.floor(r(0, 50)));
  }

  /* ── a branch outside the window: never seen, only its shadow ── */
  for (let i = 0; i < 34; i++) { const a = r(-1.35, 1.35), b = r(-1.0, 1.0); leaf(gobo, M.mul(M.move(a, r(-.5, .5), b), M.turn(r(-50, 50), r(0, 360), r(-50, 50))), r(.42, .70), r(.16, .28), .1, 3); }
  for (let i = 0; i < 4; i++) gobo.wire([[-1.6, r(-.3, .3), r(-1, 1)], [0, 0, r(-.6, .6)], [1.6, r(-.3, .3), r(-1, 1)]], .016, MAT.STEM, { sides: 5 });
  const sun = [-2.9, -6.0, 7.2], aim = [0, 0, ZC], way = V.unit(V.sub(sun, aim)), boxes = [{ ...softBox(sun, aim, .34, .34, 2300, [1, .84, .62]), small: true }, softBox([4.5, -8, 2.5], [0, 0, 0], 6, 6, 235, [.80, .88, 1]), softBox([-5.5, -5, -2.0], [0, 0, 0], 3, 5, 80, [1, .90, .76])];

  /* ── the motion ── */
  let tick = 0; // the light along the fold is in another place in every pass, which adds up to one long soft glow
  const N = 90, dist = 9, tan = (portrait ? 4.62 : 3.36) / 2 / dist;
  const pose = (t) => {
    const push = easeOut(.1, 2.9, t, 2.4), tip = 12 + 9 * (1 - easeOut(.0, 2.7, t, 2.2)), near = dist * (1.07 - .085 * push), slide = portrait ? 0 : smooth(.15, 1.55, t), bx = -W / 2 * (1 - slide), whole = M.mul(M.move(0, 0, ZC), M.mul(M.turn(-tip, 0, 0), M.move(0, 0, -ZC))), here = M.move(bx, 0, ZC), glow = smooth(.46, 1.15, t) * (1 - smooth(1.6, 2.85, t));
    return {
      place: [M.id(), here, M.mul(M.mul(here, M.move(-.015, HY, 0)), M.turn(0, 0, -cov(t))), here, M.id()].map((m) => M.mul(whole, m)).concat([M.mul(M.move(...V.add(aim, V.mul(way, 4.75))), M.turn(2.2 * Math.sin(t * 1.3), 1.5 * Math.sin(t * 1.7 + 1), 1.8 * Math.sin(t * 1.1 + 2)))]),
      on: [true, true, true, true, true, true], cam: { p: [0, -near, ZC + (portrait ? -.03 : 0)], tan, focus: near - TOP - .02, lens: .055 },
      lamps: glow > .01 ? [0, .5].map((k) => { const a = (++tick * .6180339887 + k) % 1, b = (tick * .7548776662 + k) % 1, c = (tick * .5698402910 + k) % 1; return { at: M.at(M.mul(whole, here), [.06 + .30 * b, -(TOP + .14 + .34 * c), (a - .5) * 2.1]), r: .12, rgb: [1, .70, .36], watt: 19 * glow }; }) : [], quads: boxes, bulbs: [], sparks: [],
    };
  };
  const clearOf = (t) => Math.min(cov(t), END * turnOf(LEAVES - 1, t)) > 96; // nothing hangs over the page any more
  return {
    fps: 30, frames: N, shutter: .46 / 30, bounces: 5, pearl: 1, shapes: [cloth, base, cover, new Shape(), around, gobo], live: [{ obj: 3, make: leaves }], copies: 4, room: 9000, pose,
    print: { closed: [2, [CX - .44, .50, CX + .44, -.52, YF], 1, (t) => cov(t) < 84], settled: [1, [.265, H / 2 - .150, PW - .135, -H / 2 + .150, -(TOP + .0036)], 1, clearOf], left: [2, [.14, H / 2 - .15, CW - .20, -H / 2 + .15, .0060 + LEAVES * .0022], -1, (t) => !portrait && turnOf(LEAVES - 1, t) > .97] },
    look: { inks: [[.985, .962, .910, 0], [...L.end, 1], [...L.cloth, 1], [.95, .92, .85, 2], [.985, .962, .910, -1], [...L.table, 0], [...(L.around === 'baubles' ? [.62, .03, .045] : [1, .9, .7]), 0], [.86, .80, 1, 0]], ribbon: L.ribbon }, bulb: { rgb: [1, 1, 1], gain: 0, r: .01 },
    sky: { zenith: [.66, .68, .74], horizon: [.22, .20, .18], ground: [.14, .12, .10] }, back: { at: [0, 0], width: 30, far: 14, blur: .4, gain: .2, lift: 1, tint: [1, 1, 1], bokeh: 1 },
    grade: { exposure: 1, contrast: 1.10, saturation: 1.12, vignette: .30, bloom: .045, spread: .55, warm: [1.02, 1, .97], keep: 9 },
  };
}
book.pictures = { paper: 'grain', linen: 'linen' };
SCENES.book = book;
