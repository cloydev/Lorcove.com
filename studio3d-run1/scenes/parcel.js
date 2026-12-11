// Birthday Parcel: the lid of a gift pops, confetti flies and slows down in the air, and a card rises out of the box and
// turns to you. The photo and the words are the sender's own, printed on the card by the page.
const PARCEL_LOOKS = { // box, ribbon, balloons (three colours), backdrop
  coral: [[.90, .78, .62], [.60, .040, .030], [[.80, .060, .040], [.96, .88, .74], [.92, .30, .085]], [.80, .270, .120]],
  peach: [[.93, .86, .76], [.84, .34, .20], [[.90, .42, .26], [.96, .90, .80], [.94, .62, .34]], [.82, .47, .33]],
  pistachio: [[.92, .88, .74], [.25, .40, .15], [[.28, .46, .17], [.95, .90, .74], [.88, .60, .20]], [.42, .52, .27]],
  cherry: [[.93, .82, .76], [.36, .006, .018], [[.46, .010, .026], [.95, .84, .78], [.84, .20, .22]], [.74, .26, .25]],
};

function parcel({ look = 'coral', aspect = 'portrait' } = {}) {
  const portrait = aspect === 'portrait', r = dice(23), [boxInk, satin, air, wall] = PARCEL_LOOKS[look], FZ = -2.06;
  const set = new Shape(), box = new Shape(), lid = new Shape(), tissue = new Shape(), card = new Shape(), N = 100, FPS = 30;

  /* ── a seamless paper backdrop ── */
  set.sheet((u, v) => { const x = (u - .5) * 26, a = v * 15; if (a < 9.4) return [x, -7.2 + a, FZ]; const b = a - 9.4, R = 1.7, q = b / R; return q < Math.PI / 2 ? [x, 2.2 + R * Math.sin(q), FZ + R * (1 - Math.cos(q))] : [x, 2.2 + R, FZ + R + (b - R * Math.PI / 2) * 2.6]; }, 4, 60, MAT.PAPER, { id: 8 });

  /* ── the box ── */
  const W = 1.46, D = 1.30, H = .95, T = .013, stock = (g, c, h) => brick(g, c, h, .0085, MAT.PAPER, 1);
  for (const s of [-1, 1]) { stock(box, [0, s * (D / 2 - T), H / 2], [W / 2, T, H / 2]); stock(box, [s * (W / 2 - T), 0, H / 2], [T, D / 2 - 2 * T, H / 2]); } stock(box, [0, 0, .013], [W / 2 - .02, D / 2 - .02, .012]);
  const LW = W + .052, LD = D + .052, LH = .25; stock(lid, [0, 0, LH - T], [LW / 2, LD / 2, T]); for (const s of [-1, 1]) { stock(lid, [0, s * (LD / 2 - T), LH / 2 - T], [LW / 2, T, LH / 2]); stock(lid, [s * (LW / 2 - T), 0, LH / 2 - T], [T, LD / 2 - 2 * T, LH / 2]); }
  const band = (g, across, half, z0, z1, wide) => { // satin glued over the top and down both sides
    const up = z1 - z0, len = 2 * half + 2 * up, rr = .022, p = (u) => { const a = u * len; let y, z; if (a < up) { y = -half; z = z0 + a; } else if (a < up + 2 * half) { y = -half + a - up; z = z1; } else { y = half; z = z1 - (a - up - 2 * half); } const ex = half - Math.abs(y), ez = z1 - z; if (ex < rr && ez < rr) { const k = Math.hypot(rr - ex, rr - ez); if (k > rr) { y = Math.sign(y) * (half - rr + (rr - ex) * rr / k); z = z1 - rr + (rr - ez) * rr / k; } } return [y, z]; };
    g.sheet((u, v) => { const [y, z] = p(u), w = (v - .5) * wide, puff = .0045 + .0025 * Math.sin(u * 31 + w * 9), oy = Math.abs(Math.abs(y) - half) < rr ? Math.sign(y) * puff : 0, oz = z1 - z < rr ? puff : 0; return across ? [y + oy, w, z + oz] : [w, y + oy, z + oz]; }, 90, 10, MAT.SATIN);
  };
  band(lid, false, LD / 2, -T, LH, .215); band(lid, true, LW / 2, -T, LH + .003, .215);
  for (const s of [-1, 1]) { box.sheet((u, v) => [(v - .5) * .215, s * (D / 2 + .0045 + .002 * Math.sin(u * 14 + v * 6)), u * H], 14, 10, MAT.SATIN); box.sheet((u, v) => [s * (W / 2 + .0045 + .002 * Math.sin(u * 14 + v * 6)), (v - .5) * .215, u * H], 14, 10, MAT.SATIN); }
  let from = lid.t.length; satinBow(lid, .50, .225, .46, { spread: .30 }); lid.place(M.mul(M.move(0, -.02, LH + .035), M.mul(M.turn(0, 0, 20), M.turn(-56, 0, 0))), from);
  from = lid.t.length; satinBow(lid, .36, .205, .3, { tails: false }); lid.place(M.mul(M.move(.01, .05, LH + .035), M.mul(M.turn(0, 0, 112), M.turn(-62, 0, 0))), from);

  /* ── tissue paper inside ── */
  for (let k = 0; k < 3; k++) tissue.sheet((u, v) => { const a = 2 * Math.PI * v, sq = (c) => Math.sign(c) * Math.abs(c) ** .42, hx = (W / 2 - .05 - .06 * k) * sq(Math.cos(a)), hy = (D / 2 - .05 - .06 * k) * sq(Math.sin(a)), n = noise3(Math.cos(a) * 3.1 + k * 7, Math.sin(a) * 3.1, u * 1.6), m = noise3(Math.cos(a) * 9 + k * 5, Math.sin(a) * 9, u * 4), o = u * (.06 + .16 * n) + .035 * m * u; return [hx * (1 + o * .9), hy * (1 + o * .9), H - .34 + u * (.33 + .20 * n + .10 * m - .035 * k)]; }, 18, 170, MAT.PETAL, { loopV: true, id: 30 + k });

  /* ── the card ── */
  const CW = 1.28, CH = 1.62, bend = (x, z) => .012 * (2 * x / CW) ** 2 - .006 * (2 * (z + CH / 2) / CH) ** 2, front = (x, z) => bend(x, z) - .0078, back = (x, z) => bend(x, z) + .0078;
  roundCard(card, CW, CH, .085, .013, MAT.PAPER, 0, bend, { nx: 60, nz: 76 });
  const line = (inset, w, mat, id, y) => inlay(card, roundRect(CW - 2 * inset, CH - 2 * inset, .085 - inset * .55, -inset), w, y, mat, id); line(.040, .0070, MAT.PAPER, 3, front); line(.058, .0026, MAT.FOIL, 0, front); line(.040, .0070, MAT.PAPER, 3, back); line(.058, .0026, MAT.FOIL, 0, back);
  const dot = (x, z, rr, mat, id, y) => { const p = (a) => [x + rr * Math.cos(a), y(x, z) + (y === front ? -1 : 1) * .0006, z + rr * Math.sin(a)], n = [0, y === front ? -1 : 1, 0]; for (let i = 0; i < 18; i++) card.tri([x, p(0)[1], z], p(i * Math.PI / 9), p((i + 1) * Math.PI / 9), n, n, n, [0, 0], [1, 0], [0, 1], mat, id); };
  for (let i = 0; i < 150; i++) { // printed confetti falling from the top corners, and all over the back
    const x = r(-.56, .56), z = r(-1.55, -.06), rr = r(.005, .013), kind = [[MAT.FOIL, 0], [MAT.PAPER, 3], [MAT.PAPER, 4], [MAT.FOIL, 0], [MAT.PAPER, 6]][Math.floor(r(0, 5))]; dot(x, z, rr * 1.5, ...kind, back);
  }
  card.place(M.move(0, 0, CH / 2));

  /* ── balloons, tied behind the box ── */
  const bal = (portrait ? [[-.66, 1.5, .42, .40, 6], [.30, 2.3, .98, .46, 7], [.80, 1.5, .30, .37, 9], [-.16, 1.2, .06, .34, 9], [-.98, 2.5, 1.16, .43, 7]] : [[-.66, 1.5, .10, .40, 6], [.36, 2.2, .52, .46, 7], [.86, 1.5, -.10, .37, 9], [-.16, 1.2, -.20, .34, 9], [-1.15, 2.4, .62, .43, 7]]).map(([x, y, z, s, id], i) => { const g = new Shape(); balloon(g, s, id, { string: z + 1.75 - s * .04, lean: -x * .55 }); return { g, x, y, z, s, i }; });

  /* ── confetti: thrown up, then time slows until it hangs in the air ── */
  const bits = [], t0 = .56, K = 3.1, clock = (t) => { const u = Math.max(0, t - t0), a = .62, b = 2.35; return u < a ? u : a + (b - a) * .42 * (1 - (1 - clamp01((u - a) / (b - a))) ** 2.6); }, end = clock((N - 1) / FPS);
  const wherePut = (q, tau) => { const e = (1 - Math.exp(-K * tau)) / K; return [q.p[0] + q.v[0] * e, q.p[1] + q.v[1] * e, q.p[2] + (q.v[2] + .62) * e - .62 * tau]; };
  while (bits.length < (portrait ? 340 : 620)) { // each piece is thrown so that it ends where the last picture wants it
    const y = r(0, 1) ** 1.3 * -5.6 + 1.5, k = (9 + y) / 9, half = portrait ? 1.35 : 3.8, sx = r(-half, half), sz = portrait ? -1.5 + 3.7 * r(0, 1) ** .62 : -2.0 + 3.7 * r(0, 1) ** .7, zc = portrait ? -.34 : -.52, mid = portrait ? .44 : .16, e = [sx * k, y, zc + (sz - zc) * k], p = [r(-.45, .45), .25 + r(-.4, .4), FZ + .95]; if (e[2] < FZ + .25) continue;
    if (y < -1.9 && Math.abs(sx) < .98 && Math.abs(sz - mid) < 1.22) continue; // nothing hangs in front of the words
    const f = (1 - Math.exp(-K * end)) / K; bits.push({ p, v: [(e[0] - p[0]) / f, (e[1] - p[1]) / f, (e[2] - p[2] + .62 * end) / f - .62], w: [r(-13, 13), r(-13, 13), r(-9, 9)], a: [r(0, 360), r(0, 360), r(0, 360)], kind: Math.floor(r(0, 3)), s: r(.75, 1.25), ink: [-1, -1, -1, 3, 4, 6, 1][Math.floor(r(0, 7))] });
  }
  const confetti = (t) => {
    const g = new Shape(); if (t < t0) return g; const tau = clock(t), rot = tau; for (const q of bits) {
      const at = M.mul(M.move(...wherePut(q, tau)), M.turn(q.a[0] + q.w[0] * rot * 57, q.a[1] + q.w[1] * rot * 57, q.a[2] + q.w[2] * rot * 57)), s = q.s, mat = q.ink < 0 ? MAT.FOIL : MAT.PAPER, id = Math.max(0, q.ink), put = (x, y, z) => M.at(at, [x * s, y * s, z * s]), n = M.dir(at, [0, 1, 0]);
      if (q.kind === 0) { const c = put(0, 0, 0); for (let i = 0; i < 9; i++) { const a = i * 2 * Math.PI / 9, b = (i + 1) * 2 * Math.PI / 9; g.tri(c, put(.030 * Math.cos(a), 0, .030 * Math.sin(a)), put(.030 * Math.cos(b), 0, .030 * Math.sin(b)), n, n, n, [0, 0], [1, 0], [0, 1], mat, id); } }
      else { const [a, b] = q.kind === 1 ? [.016, .044] : [.024, .024], cv = (z) => .010 * Math.sin(z * 40); for (let i = 0; i < 4; i++) { const z0 = -b + i * b / 2, z1 = z0 + b / 2, p = [put(-a, cv(z0), z0), put(a, cv(z0), z0), put(a, cv(z1), z1), put(-a, cv(z1), z1)]; g.tri(p[0], p[1], p[2], n, n, n, [0, 0], [1, 0], [1, 1], mat, id); g.tri(p[0], p[2], p[3], n, n, n, [0, 0], [1, 1], [0, 1], mat, id); } }
    }
    return g;
  };

  const boxes = [softBox([-4.4, -6.6, 5.4], [0, 0, -.5], 2.0, 2.0, 1500, [1, .93, .82]), softBox([6.0, -6.0, .6], [0, 0, -.5], 3, 5, 170, [1, .80, .66]), softBox([1.6, 3.0, 5.6], [0, 0, -1], 3, 1.6, 360, [1, .95, .88]), softBox([0, -12, 4], [0, 0, 0], 12, 5, 150, [1, .95, .90])];

  /* ── the motion ── */
  const dist = 9, tan = (portrait ? 4.62 : 4.05) / 2 / dist, Y1 = -2.2, TILT = 9, YAW = -27;
  const pose = (t) => {
    const calm = 1 - smooth(2.5, 3.2, t), push = easeOut(.1, 3.2, t, 2.2), zc0 = portrait ? -.86 : -.88, zc1 = portrait ? -.34 : -.52, zc = zc0 + (zc1 - zc0) * smooth(.5, 2.0, t), near = dist * (1.05 - .05 * push);
    const G = M.mul(M.move(0, 0, FZ), M.mul(M.turn(TILT, 0, 0), M.move(0, 0, -FZ))), jolt = t < t0 ? Math.sin(clamp01((t - .10) / (t0 - .10)) * Math.PI * 5) * .9 * smooth(.10, .40, t) : 0, B = M.mul(G, M.mul(M.move(0, .25, FZ), M.turn(0, jolt * .5, YAW + jolt)));
    const L = clamp01((t - (t0 - .02)) / 1.35), hop = Math.sin(Math.PI * Math.min(1, L * 1.06) ** .62), drop = smooth(.30, 1, L), lidEnd = [-1.02, .62, .56], lidAt = M.mul(M.move(lidEnd[0] * drop, lidEnd[1] * drop + .25 * hop, .732 + 1.12 * hop * (1 - drop * .5) + (lidEnd[2] - .732) * drop), M.turn(16 * hop * (1 - drop), -74 * smooth(.08, .95, L), 12 * drop));
    const up = smooth(.62, 1.62, t), fwd = smooth(1.02, 2.12, t), turn = 1 - smooth(.98, 2.18, t), zEnd = zc1 + ((portrait ? .44 : .16) - zc1) * (dist + Y1) / dist, rock = calm * Math.sin(Math.max(0, t - 1.9) * 5.2) * Math.exp(-Math.max(0, t - 1.9) * 2.2);
    const cardAt = M.mul(M.move(0, .25 + (Y1 - .25) * fwd, FZ + .01 + (zEnd - FZ - .01) * up), M.turn(-9 * Math.sin(Math.PI * up) + 1.5 * rock, 1.6 * rock, (180 + YAW) * turn - 5 * rock * turn));
    return {
      place: [G, B, M.mul(B, lidAt), M.mul(B, M.move(0, 0, -.145 * (1 - smooth(t0, t0 + .30, t)))), cardAt, M.id(), ...bal.map((b) => { const k = smooth(.5, 2.6, t), side = Math.sign(b.x || 1), w = t * (1.1 + .23 * b.i) + b.i * 1.9; return M.mul(M.move(b.x * (1 + (portrait ? .22 : .55) * k) + side * .10 * k + .022 * Math.sin(w) * calm, b.y + .3 * k, b.z + (portrait ? .26 : .30) * k + .026 * Math.sin(w * 1.3) * calm), M.turn(2.5 * Math.sin(w) * calm, 4 * Math.sin(w * .8 + 1) * calm + b.x * 5, 30 * b.i)); })],
      on: [true, true, true, true, t > .5, t >= t0, ...bal.map(() => true)], cam: { p: [0, -near, zc], tan, focus: near - .62 + (Y1 + .58) * smooth(1.05, 2.0, t), lens: .135 }, lamps: [], quads: boxes, bulbs: [], sparks: [],
    };
  };

  return {
    fps: FPS, frames: N, shutter: .46 / FPS, bounces: 6, pearl: 0, shapes: [set, box, lid, tissue, card, new Shape(), ...bal.map((b) => b.g)], live: [{ obj: 5, make: confetti }], copies: 6, room: 7400, pose,
    print: { settled: [4, [-CW / 2 + .085, CH / 2 - .085, CW / 2 - .085, -CH / 2 + .085, -.009], 1] },
    look: { inks: [[.985, .950, .890, 0], [...boxInk, 2], [.93, .72, .20, 2], [.80, .10, .065, 2], [.22, .52, .40, 2], [1, 1, 1, 0], [...air[0], .55], [...air[1], .55], [...wall, 2], [...air[2], .55]], ribbon: satin }, bulb: { rgb: [1, 1, 1], gain: 0, r: .01 },
    sky: { zenith: [.30, .26, .25], horizon: [.40, .28, .22], ground: [.22, .12, .08] }, back: { at: [0, 0], width: 30, far: 14, blur: .4, gain: .2, lift: 1, tint: [1, 1, 1], bokeh: 1 },
    grade: { exposure: 1, contrast: 1.16, saturation: 1.16, vignette: .28, bloom: .04, spread: .5, warm: [1, 1, 1], keep: 9 },
  };
}
parcel.pictures = { paper: 'grain' };
SCENES.parcel = parcel;
