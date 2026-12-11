// Sampaguita Vow: a handmade gatefold on linen, tied in satin with a sprig of sampaguita. The bow comes undone, the
// ribbon slips away, and the two halves open on a cotton card. The names are live text, printed on it by the page.
const VOW_LOOKS = { // the gatefold paper, its torn edge, the satin
  seagreen: [[.0125, .0640, .0465], [.085, .190, .150], [.66, .49, .31]],
  burgundy: [[.0880, .0070, .0150], [.260, .095, .110], [.74, .50, .44]],
  navy: [[.0075, .0185, .0640], [.090, .125, .230], [.66, .52, .36]],
  dustyblue: [[.135, .235, .335], [.46, .55, .62], [.80, .74, .64]],
  blush: [[.60, .33, .29], [.82, .64, .58], [.33, .050, .080]],
};

function vow({ look = 'seagreen', aspect = 'portrait' } = {}) {
  const portrait = aspect === 'portrait', r = dice(11), [paper, torn, satin] = VOW_LOOKS[look], W = 1.70, H = 2.36, ZC = portrait ? .12 : 0;
  const cloth = new Shape(), base = new Shape(), gate = [new Shape(), new Shape()], sprig = new Shape(), around = new Shape(), gobo = new Shape();

  /* ── linen, pulled into a few soft folds away from the invitation ── */
  const LX = portrait ? 1.9 : 5.0, LZ = portrait ? 3.1 : 2.9, fold = (x, z) => {
    const under = smooth(ZC - H / 2 + .25, ZC - H / 2 - .05, z) * smooth(1.05, .55, Math.abs(x - .06)), out = smooth(0, .42, Math.hypot(Math.max(0, Math.abs(x) - W / 2), Math.max(0, Math.abs(z - ZC) - H / 2))) * (1 - .86 * under), a = x * .62 + z * .80 + .34 * noise3(x * .7, z * .7, 4), b = -x * .85 + z * .50 + .30 * noise3(x * .8, z * .6, 8), ridge = (q, s) => Math.exp(-(((q % 1.7 + 1.7) % 1.7 - .85) ** 2) / s);
    return -(ridge(a + .35, .030) * .150 + ridge(b * .8 + .9, .050) * .085 + ridge(a * 1.9 + b * .4, .022) * .035) * out - .022 * noise3(x * 2.3, z * 2.3, 2) * out - .005 * noise3(x * 6, z * 6, 5);
  };
  cloth.sheet((u, v) => { const x = (u - .5) * 2 * LX, z = ZC + (v - .5) * 2 * LZ; return [x, fold(x, z) + .004, z]; }, portrait ? 150 : 330, portrait ? 250 : 200, MAT.LINEN);

  /* ── handmade paper: torn edges that thin out and show the paler pulp ── */
  const sheet = (g, w, h, y, thick, ink, edge, seed, { nx = 120, nz = 160, rough = 1, sides = [1, 1, 1, 1], place = null } = {}) => { // sides: left, right, top, bottom are torn
    const from = g.t.length, sp = (u) => .5 * (.5 - .5 * Math.cos(Math.PI * u)) + .5 * u, at = (s) => (u, v) => {
      let x = sp(u) * w, z = -sp(v) * h; const d = [x, w - x, -z, h + z].map((q, i) => (sides[i] ? q : 9)), wob = (p, q) => rough * (.010 * noise3(p * 6, q * 6, seed) + .0070 * noise3(p * 19, q * 19, seed + 3) + .0050 * noise3(p * 52, q * 52, seed + 6) + .0022 * noise3(p * 130, q * 130, seed + 9));
      const k = d.map((q) => Math.exp(-q / .016)), e = Math.min(...d), n = wob(x, z); x += (k[1] - k[0]) * n; z += (k[2] - k[3]) * n; const th = thick * (e < 1e-6 ? 0 : .22 + .78 * smooth(0, .026, e));
      return [x, y + s * th / 2 - rough * .0030 * noise3(x * 3, z * 3, seed + 12) - rough * .0012 * noise3(x * 15, z * 15, seed + 15), z];
    };
    for (const s of [-1, 1]) g.sheet(at(s), nx, nz, MAT.PAPER, { id: ink });
    for (let i = from; i < g.t.length; i++) { const t = g.t[i], x = (t[0] + t[3] + t[6]) / 3, z = (t[2] + t[5] + t[8]) / 3, e = Math.min(...[x, w - x, -z, h + z].map((q, j) => (sides[j] ? q : 9))); if (e < .010 + .010 * noise3(x * 24, z * 24, seed + 20)) t[25] = t[25] === undefined ? edge : edge; }
    if (place) g.place(place, from);
  };
  const top = ZC + H / 2;
  sheet(base, W + .02, H + .02, -.034, .018, 1, 2, 3, { place: M.move(-W / 2 - .01, 0, top + .01) });
  const IW = W - .13, IH = H - .13; sheet(base, IW, IH, -.052, .012, 0, 0, 31, { rough: .75, nx: 110, nz: 150, place: M.move(-IW / 2, 0, top - .065) });
  const lineOn = (X, Z, w) => { const c = [[-X, Z], [X, Z], [X, -Z], [-X, -Z]], y = -.0605, q = (p) => [p[0], y, ZC + p[1]], n = [0, -1, 0]; c.forEach((p, i) => { const b = c[(i + 1) % 4], d = V.unit([b[0] - p[0], 0, b[1] - p[1]]), m = [d[2], -d[0]], A = [p[0] + (d[0] - m[0]) * -w, p[1] + (d[2] - m[1]) * -w], s = (pt, k) => [pt[0] + m[0] * k * w, pt[1] + m[1] * k * w]; void A; const S = 24; for (let j = 0; j < S; j++) { const u0 = j / S, u1 = (j + 1) / S, P = (u) => [p[0] + (b[0] - p[0]) * u, p[1] + (b[1] - p[1]) * u], a0 = P(u0), a1 = P(u1); base.tri(q(s(a0, -1)), q(s(a1, -1)), q(s(a1, 1)), n, n, n, [0, 0], [1, 0], [1, 1], MAT.FOIL); base.tri(q(s(a0, -1)), q(s(a1, 1)), q(s(a0, 1)), n, n, n, [0, 0], [1, 1], [0, 1], MAT.FOIL); } }); };
  lineOn(IW / 2 - .070, IH / 2 - .070, .0046); lineOn(IW / 2 - .094, IH / 2 - .094, .0020);
  const GW = W / 2 - .003; // each half is hinged on the outer edge
  sheet(gate[0], GW, H, 0, .015, 1, 2, 47, { sides: [0, 1, 1, 1], nx: 90, nz: 170, place: M.move(0, 0, H / 2) }); sheet(gate[1], GW, H, 0, .015, 1, 2, 61, { sides: [1, 0, 1, 1], nx: 90, nz: 170, place: M.move(-GW, 0, H / 2) });

  /* ── satin ribbon: a band, two loops, two tails and the knot, for any moment of coming undone ── */
  const ZR = -.16, RW = .30; // where it is tied, and how wide it is
  const ribbon = (t) => {
    const g = new Shape(), p = clamp01((t - .12) / .66) ** 1.7, gone = clamp01((t - .74) / .62), slip = gone ** 1.9, E = .70 * (1 - p), knot = 1 - smooth(.86, 1, p), strip = (fn, nu, nv) => g.sheet((u, v) => fn(u, v - .5), nu, nv, MAT.SATIN);
    for (const s of [-1, 1]) {
      const from = g.t.length;
      strip((u, w) => { const c = smooth(.50, 1, u) * (.35 + .65 * knot), wd = RW * (1 - .62 * c), x = s * (W / 2 + .012) * (1 - u) + s * .012 * u; return [x, -.0935 - .045 * smooth(.62, 1, u) * knot - .016 * Math.cos(w * 21 + s) * c + .0035 * Math.sin(u * 9 + w * 5), w * wd + .010 * Math.sin(u * 4 + s) * (1 - c)]; }, 46, 18); // across the front
      strip((u, w) => [s * (W / 2 + .012 + .010 * Math.sin(Math.PI * u)), -.0935 + .0935 * u, w * RW], 6, 6); // over the edge
      if (E > .03) strip((u, w) => { // loop
        // a round loop of ribbon, tipped so that you look down into it
        const q = 2 * Math.PI * u, out = (1 - Math.cos(q)) / 2, front = Math.sin(q), k = E / .70, wd = RW * (.34 + .66 * out ** .7), f = (1 - out) ** .6, puff = .185 * (.26 + .74 * out ** .75) * (.4 + .6 * k), tip = .66 * smooth(0, .40, out);
        const y0 = -puff * front - (.020 * Math.cos(w * 17 + .6) + .011 * Math.sin(w * 31 + 2 + s)) * f * Math.min(1, out * 6 + .2), zw = w * wd * (1 + .06 * front) + .012 * Math.sin(q * 2 + s) * out;
        return [s * (.030 + E * out ** .84 - .030 * (2 * w) ** 2 * out), -.112 - puff * .98 * smooth(0, .3, out) - .05 * out + y0 * Math.cos(tip) - zw * Math.sin(tip), y0 * Math.sin(tip) + zw * Math.cos(tip) + .135 * out * k - .020 * out];
      }, 110, 28);
      const L = 1.04 + .95 * p; strip((u, w) => { // tail, longer as its loop is pulled out
        const wd = RW * (.36 + .64 * smooth(0, .30, u)), cut = .11 * (w * s + .5) * smooth(.86, 1, u), d = u * L, sway = .055 * Math.sin(d * 4.4 + s * 1.2) * smooth(.05, .35, u);
        return [s * (.020 + .30 * u ** 1.25 * (1 + .3 * p)) + w * wd * .97 + sway * .5, -.104 - .040 * (1 - smooth(0, .25, u)) * knot - .034 * Math.sin(d * 5.2 + s) ** 2 * smooth(.08, .4, u) - .022 * Math.cos(w * 4 + d * 3) * smooth(.1, .5, u) - .012 * Math.cos(w * 21) * (1 - smooth(0, .3, u)), -.030 - d - cut + s * w * .10 * u - w * s * .16];
      }, 80, 20);
      if (gone > 0) g.place(M.mul(M.move(s * (W / 2 + (portrait ? 2.7 : 5.4) * slip), -.24 * smooth(0, .35, gone), -.30 * slip), M.mul(M.turn(0, s * 46 * slip, 0), M.move(-s * W / 2, 0, 0))), from); // each end is drawn off its own side
    }
    if (knot > .02) strip((u, w) => { const q = 2 * Math.PI * u, k = .5 + .5 * knot, crease = .0085 * Math.sin(w * 26 + Math.sin(q) * 1.5) + .005 * Math.sin(w * 47 + q * 2), rr = .066 * (1 - .35 * (2 * w) ** 4) * k + crease; return [.070 * Math.cos(q + .25 * w) * (1 - .16 * (1 - (2 * w) ** 2)) * k + .010 * w, -.140 - rr * Math.sin(q), (w * .205 + .022 * Math.sin(q + .5) * w + .010 * Math.cos(q)) * k]; }, 60, 34);
    g.place(M.move(0, 0, ZC + ZR)); return g;
  };

  /* ── the sprig: in its own frame, its stem starts at 0 and grows up and to the right ── */
  const bough = (u) => [.04 + .62 * u + .05 * Math.sin(u * 4), -.018 - .055 * Math.sin(u * 2.6), .02 + .80 * u - .10 * u * u];
  sprig.wire(Array.from({ length: 22 }, (_, i) => bough(i / 21 * .96 - .16)), (k) => .0105 - .005 * k, MAT.STEM, { sides: 8 });
  const twig = (u0, dx, dy, dz) => { const a = bough(u0); sprig.wire([a, [a[0] + dx * .5, a[1] + dy * .6, a[2] + dz * .42], [a[0] + dx, a[1] + dy, a[2] + dz]], (k) => .0062 - .002 * k, MAT.STEM, { sides: 7 }); return [a[0] + dx, a[1] + dy, a[2] + dz]; };
  const put = (p, spin, tx, tz) => M.mul(M.move(...p), M.mul(M.turn(0, -spin, 0), M.turn(tx, 0, tz)));
  for (const [u, dx, dy, dz, s, sp, tx, tz] of [[.36, -.10, -.075, .12, 1.02, 10, 12, -16], [.50, .16, -.085, -.02, 1.10, 40, -10, 20], [.74, -.05, -.080, .16, .96, 75, 18, 6]]) sampaguita(sprig, put(twig(u, dx, dy, dz), sp, tx, tz), s, r, { id: 20 * s });
  for (const [u, dx, dy, dz, sp, s] of [[.84, .13, -.04, .03, 18, 1.05], [.94, .10, -.04, .10, 42, 1], [.97, -.02, -.03, .13, 84, .95], [.62, -.15, -.03, .10, 132, .9], [.90, .03, -.05, .06, 62, .8]]) bud(sprig, put(twig(u, dx, dy, dz), sp, 0, r(-12, 12)), s, r);
  for (const [u, sp, len, w, b, tip] of [[.10, 118, .46, .235, .16, 14], [.22, 12, .42, .215, .14, -14], [.44, 128, .34, .17, .18, 10], [.60, -6, .36, .18, .16, -12], [.80, 112, .22, .11, .2, 8]]) { const a = bough(u); leaf(sprig, put([a[0], a[1] + .012, a[2]], sp, tip, 0), len, w, b, Math.floor(r(0, 50))); }

  /* ── on the linen around it ── */
  const free = portrait ? [[-.80, 1.84, 24, 1.14], [-.38, 2.08, 80, 1.0]] : [[-2.28, 1.02, 24, 1.16], [-1.84, 1.40, 80, 1.0], [-2.50, -1.28, 190, 1.05], [2.62, 1.30, 130, 1.0]];
  for (const [x, z, sp, s] of free) sampaguita(around, lay(x, fold(x, z) - .030, z, sp, r(-14, 14), r(-14, 14)), s, r, { id: Math.floor(r(0, 80)) });
  const leaves = portrait ? [[-.95, 1.70, 205, .50, .25], [-.52, 2.12, 62, .46, .22], [-.92, 2.06, 120, .42, .21], [-.98, -1.92, 35, .46, .23]] : [[-2.46, .86, 205, .52, .26], [-1.98, 1.56, 62, .48, .23], [-2.42, 1.22, 128, .46, .22], [-2.66, -1.42, 215, .50, .25], [-2.36, -1.16, 40, .46, .23], [2.78, 1.16, 320, .50, .25], [2.46, 1.44, 140, .46, .23]];
  for (const [x, z, sp, l, w] of leaves) leaf(around, lay(x, topOf(fold, x, z, sp, l) - .012, z, sp, r(-6, 6), 0), l, w, r(.08, .18), Math.floor(r(0, 50)));
  for (const [x, z, sp] of portrait ? [[-.26, 1.72, 140], [-.42, -1.86, 20], [.95, 1.66, 60], [-.74, -1.50, 300]] : [[-1.42, 1.42, 140], [1.50, -1.46, 20], [2.16, 1.06, 60], [-2.02, -1.30, 300], [2.9, .5, 210]]) { const f = around.t.length; around.sheet(petal(.16, .052, .10, .7, .05), 12, 10, MAT.PETAL, { id: 7 }); around.place(lay(x, fold(x, z) - .010, z, sp, 4, 0), f); }
  for (const [x, z, sp] of portrait ? [[-.08, 1.96, 30], [-.84, -2.10, 200]] : [[-1.62, 1.16, 30], [1.92, -1.36, 200]]) bud(around, lay(x, fold(x, z) - .030, z, sp), 1.05, r);

  /* ── a branch outside the window: never seen, only its shadow ── */
  for (let i = 0; i < 40; i++) { const a = r(-1.35, 1.35), b = r(-1.0, 1.0); leaf(gobo, M.mul(M.move(a, r(-.5, .5), b), M.turn(r(-50, 50), r(0, 360), r(-50, 50))), r(.42, .70), r(.16, .28), .1, 3); }
  for (let i = 0; i < 5; i++) gobo.wire([[-1.6, r(-.3, .3), r(-1, 1)], [0, 0, r(-.6, .6)], [1.6, r(-.3, .3), r(-1, 1)]], .016, MAT.STEM, { sides: 5 });

  const sun = [-2.7, -6.2, 7.4], aim = [0, 0, ZC], way = V.unit(V.sub(sun, aim)), boxes = [{ ...softBox(sun, aim, .30, .30, 2250, [1, .83, .60]), small: true }, softBox([4.5, -8, 2.5], [0, 0, 0], 6, 6, 330, [.80, .88, 1]), softBox([-5.5, -5, -2.0], [0, 0, 0], 3, 5, 70, [1, .90, .76])];

  /* ── the motion ── */
  const N = 96, dist = 9, tan = (portrait ? 4.62 : 3.30) / 2 / dist;
  const pose = (t) => {
    const push = easeOut(.1, 3.05, t, 2.4), tip = 8 * (1 - easeOut(.15, 2.95, t, 2.2)), near = dist * (1.07 - .07 * push), whole = M.mul(M.move(0, 0, ZC), M.mul(M.turn(-tip, 0, 0), M.move(0, 0, -ZC)));
    const swing = (t0, top) => { const k = clamp01((t - t0) / 1.80); return top * (1 - (1 - k) ** 2.5) * smooth(0, .34, k); }, left = swing(1.02, 169), right = swing(1.15, 166), drop = clamp01((t - .62) / .88), fall = drop * drop * (3 - 2 * drop), sx = portrait ? .06 : 2.02, sz = portrait ? -1.62 : -.62;
    const start = [.02, -.110, ZC + ZR + .02], end = [sx, -.060 + fold(sx, sz) * .5, sz], sp = [0, 1, 2].map((i) => start[i] + (end[i] - start[i]) * fall); sp[1] -= .34 * Math.sin(Math.PI * fall);
    return {
      place: [M.id(), M.id(), M.mul(M.move(-W / 2, -.072, ZC), M.turn(0, 0, -left)), M.mul(M.move(W / 2, -.072, ZC), M.turn(0, 0, right)), M.mul(M.move(...sp), M.turn(22 * Math.sin(Math.PI * fall), (portrait ? 66 : 34) * fall, 0)), M.id(), M.id()].map((m) => M.mul(whole, m)).concat([M.mul(M.move(...V.add(aim, V.mul(way, 4.75))), M.turn(2.2 * Math.sin(t * 1.3), 1.5 * Math.sin(t * 1.7 + 1), 1.8 * Math.sin(t * 1.1 + 2)))]),
      on: [true, true, true, true, true, true, t < 1.42, true], cam: { p: [0, -near, ZC + (portrait ? -.02 : 0)], tan, focus: near - .07, lens: .062 }, lamps: [], quads: boxes, bulbs: [], sparks: [],
    };
  };

  return {
    fps: 30, frames: N, shutter: .46 / 30, bounces: 5, pearl: 0, shapes: [cloth, base, gate[0], gate[1], sprig, around, new Shape(), gobo], live: [{ obj: 6, make: (t) => (t < 1.44 ? ribbon(t) : new Shape()) }], copies: 4, room: 34000, pose,
    print: { settled: [1, [-IW / 2 + .135, ZC + IH / 2 - .150, IW / 2 - .135, ZC - IH / 2 + .150, -.060], 1, (t) => t > 1.62] },
    look: { inks: [[.985, .960, .905, 0], [...paper, 1], [...torn, 1], [1, 1, 1, 0], [1, 1, 1, 0], [.98, .93, .85, 0]], ribbon: satin }, bulb: { rgb: [1, 1, 1], gain: 0, r: .01 },
    sky: { zenith: [.40, .46, .56], horizon: [.46, .44, .40], ground: [.22, .19, .16] }, back: { at: [0, 0], width: 30, far: 14, blur: .4, gain: .2, lift: 1, tint: [1, 1, 1], bokeh: 1 },
    grade: { exposure: 1, contrast: 1.10, saturation: 1.10, vignette: .30, bloom: .035, spread: .5, warm: [1.02, 1, .97], keep: 9 },
  };
}
vow.pictures = { paper: 'grain', linen: 'linen' };
SCENES.vow = vow;
