// Paskong Parol: at dusk a capiz lantern lights up, turns on its cord, and the card under it turns on its ribbon from
// the cover to the greeting. Both sides are blank paper: the names are live text, printed on it by the page.
const PAROL_WORLDS = { // the evening around it (top, middle, bottom), the light behind the star, the silk
  season: [[.022, .0016, .0060], [.078, .0050, .0170], [.018, .0012, .0056], [.15, .060, .018], [.46, .030, .050]],
  amber: [[.0016, .020, .023], [.0046, .066, .062], [.0014, .018, .022], [.085, .080, .022], [.022, .36, .30]],
  ruby: [[.030, .0030, .014], [.120, .010, .034], [.026, .0020, .012], [.12, .030, .018], [.52, .040, .10]],
  emerald: [[.0060, .012, .050], [.020, .040, .150], [.0050, .010, .044], [.040, .070, .050], [.10, .17, .62]],
  fiesta: [[.030, .0060, .060], [.110, .020, .170], [.022, .0040, .050], [.12, .060, .050], [.50, .12, .62]],
};
const PAROL_LOOKS = { // pale panes, heart of the star, five tips
  amber: [[1, .94, .82], [1, .61, .15], ...Array(5).fill([1, .53, .09])],
  season: [[1, .95, .86], [1, .66, .22], ...Array(5).fill([1, .90, .70])],
  ruby: [[1, .92, .84], [.96, .12, .10], ...Array(5).fill([.92, .06, .08])],
  emerald: [[1, .95, .84], [.12, .64, .32], ...Array(5).fill([.05, .54, .28])],
  fiesta: [[1, .94, .84], [1, .62, .12], [.95, .10, .30], [1, .42, .05], [.98, .78, .10], [.10, .62, .32], [.10, .38, .85]],
};

function parol({ look = 'amber', aspect = 'portrait' } = {}) {
  const portrait = aspect === 'portrait', r = dice(7), polar = (deg, d, y = 0) => [d * Math.cos(rad(deg)), y, d * Math.sin(rad(deg))];
  const body = new Shape(), tassel = [new Shape(), new Shape()], card = new Shape(), cloth = [new Shape(), new Shape(), new Shape()], gems = new Shape(), [top, mid, low, shine, veil] = PAROL_WORLDS[look];

  /* ── the lantern ── */
  const R = .872, RI = .385, D = .27, RIM = .04, HOOP = .905; let tag = 0; // tip radius, inner radius, how far the middle stands out, half the rim's depth
  const pane = (pts, colour) => { const c = pts.reduce((s, p) => V.add(s, V.mul(p, 1 / pts.length)), [0, 0, 0]); body.flat(pts.map((p) => V.lerp(c, p, .978)), MAT.PANE, (tag++) * 8 + colour); };
  for (const side of [-1, 1]) {
    const A = [0, side * (D + RIM), 0];
    for (let i = 0; i < 5; i++) {
      const T = polar(90 + 72 * i, R, side * RIM);
      for (const k of [-1, 1]) {
        const I = polar(90 + 72 * i + 36 * k, RI, side * RIM), a1 = V.lerp(A, T, .42), a2 = V.lerp(A, T, .73), b1 = V.lerp(A, I, .66);
        pane([A, a1, b1], 1); pane([a1, a2, I, b1], 0); pane([a2, T, I], 2 + i);
        body.wire([a1, b1], .0066, MAT.WIRE); body.wire([a2, I], .0066, MAT.WIRE); if (k === 1) { body.wire([A, I], .0066, MAT.WIRE); body.wire([A, T], .0066, MAT.WIRE); body.ball(a1, .0105, MAT.WIRE, { seg: 10 }); body.ball(a2, .0105, MAT.WIRE, { seg: 10 }); }
        body.ball(b1, .0095, MAT.WIRE, { seg: 10 });
        body.wire([T, I], .0145, MAT.BRASS, { sides: 10 });
      }
    }
    body.ball([0, side * (D + RIM + .004), 0], .030, MAT.BRASS, { seg: 20, squash: [1, .6, 1] });
    body.wire(Array.from({ length: 24 }, (_, i) => polar(i * 15, .036, side * (D + RIM - .012))), .006, MAT.BRASS, { loop: true });
  }
  for (let i = 0; i < 5; i++) { // the sides of the star, and its points
    const a = 90 + 72 * i, T = [polar(a, R, -RIM), polar(a, R, RIM)];
    for (const k of [-1, 1]) { const I = [polar(a + 36 * k, RI, -RIM), polar(a + 36 * k, RI, RIM)]; pane([T[0], T[1], I[1], I[0]], 0); }
    for (const [o, d] of [[0, R], [36, RI]]) body.wire([polar(a + o, d, -RIM), polar(a + o, d, RIM)], .0145, MAT.BRASS, { sides: 10 });
    body.ball(polar(a, R + .004), .030, MAT.BRASS, { seg: 16, squash: [1, 1.5, 1] }); body.wire([polar(a, R), polar(a, HOOP)], .009, MAT.BRASS);
  }
  const circle = (n, d, y = 0) => Array.from({ length: n }, (_, i) => polar(i * 360 / n, d, y)), ring = (c, rr, w, turn) => Array.from({ length: 28 }, (_, i) => { const a = i * Math.PI / 14, u = rr * Math.cos(a); return [c[0] + u * Math.cos(turn), c[1] + u * Math.sin(turn), c[2] + rr * Math.sin(a)]; });
  body.wire(circle(140, HOOP), .0185, MAT.BRASS, { loop: true, sides: 14 });
  body.wire(ring([0, 0, HOOP + .050], .034, 0, 0), .0070, MAT.BRASS, { loop: true });
  body.wire(Array.from({ length: 24 }, (_, i) => [.004 * Math.sin(i), 0, HOOP + .084 + i * .07]), .0105, MAT.CORD, { sides: 10 });
  body.ball([0, 0, HOOP + .10], .019, MAT.CORD, { squash: [1, 1, 1.2] });
  body.wire(ring([0, 0, -HOOP - .030], .026, 0, Math.PI / 2), .0058, MAT.BRASS, { loop: true }); // the card hangs from this one
  const bulbAt = []; for (let i = 0; i < 30; i++) { const a = 12 * (i + .5), p = polar(a, HOOP, -.030); bulbAt.push([p, Math.abs(((a - 270 + 540) % 360) - 180) / 180]); body.ball(p, .0150, MAT.BULB, { seg: 14, id: i }); body.ball(polar(a, HOOP, -.016), .0135, MAT.BRASS, { seg: 10 }); }

  /* ── strings of shell under the two lower points ── */
  const hook = [-1, 1].map((s) => polar(270 + s * 36, HOOP));
  hook.forEach((_, side) => {
    const g = tassel[side]; g.ball([0, 0, -.042], .029, MAT.BRASS, { seg: 18 }); g.ball([0, 0, -.080], .018, MAT.SHELL, { seg: 14, id: 900 }); g.wire([[0, 0, 0], [0, 0, -.06]], .004, MAT.BRASS);
    for (let s = 0; s < 6; s++) {
      const th = 2 * Math.PI * s / 5 + .5, rr = s === 5 ? 0 : .058, n = 5, line = [[0, 0, -.085]];
      for (let j = 0; j < n; j++) {
        const sp = rr * (1 + .30 * j / n), c = [sp * Math.cos(th) + r(-.004, .004), sp * Math.sin(th) + r(-.004, .004), -.128 - j * .0655 - (s % 2) * .016 - r(0, .006)], rd = r(.034, .041), m = M.mul(M.move(...c), M.turn(r(-9, 9), r(-9, 9), r(-65, 65))), id = 1000 + side * 200 + s * 14 + j;
        const rim = (q) => { const w = 2 * Math.PI * q / 22, d = rd * (1 + .06 * Math.sin(3 * w + s) + .035 * Math.sin(5 * w + j)); return [d * Math.cos(w), .004 * Math.sin(2 * w + j), d * Math.sin(w)]; }, up = M.dir(m, [0, 1, 0]), mid = M.at(m, [0, .006, 0]);
        for (let q = 0; q < 22; q++) { const a = rim(q), b = rim(q + 1), na = V.unit(V.add(up, V.mul(M.dir(m, [a[0], 0, a[2]]), 4))), nb = V.unit(V.add(up, V.mul(M.dir(m, [b[0], 0, b[2]]), 4))); g.tri(mid, M.at(m, a), M.at(m, b), up, na, nb, [0, 0], [a[0], a[2]], [b[0], b[2]], MAT.SHELL, id); }
        line.push([c[0], c[1], c[2] + rd * .9]);
      }
      g.wire(line, .0016, MAT.CORD, { sides: 4, caps: false });
    }
  });

  /* ── the card: the greeting faces -Y, the cover +Y ── */
  const CW = 1.88, CH = 1.30, TOP = -1.215, THICK = .012, NX = 190, NZ = 130, thin = (u) => .55 * (.5 - .5 * Math.cos(Math.PI * u)) + .45 * u;
  const bend = (x, z) => .020 * (2 * x / CW) ** 2 + .0034 * noise3(x * 2.1, z * 2.1, 1) - .010 * (z / CH) ** 2;
  const sheet = (sign) => (u, v) => { // torn by hand, not cut: the edge wanders and thins out
    let x = (thin(u) - .5) * CW, z = -thin(v) * CH; const ex = CW / 2 - Math.abs(x), ez = Math.min(-z, CH + z), e = Math.min(ex, ez), wob = .008 * noise3(x * 5, z * 5, 3) + .0055 * noise3(x * 17, z * 17, 7) + .0045 * noise3(x * 47, z * 47, 9) + .0025 * noise3(x * 120, z * 120, 5);
    const fx = Math.exp(-ex / .014), fz = Math.exp(-ez / .014), th = u === 0 || u === 1 || v === 0 || v === 1 ? 0 : THICK * (.25 + .75 * smooth(0, .020, e)); x += wob * fx * Math.sign(x || 1); z += wob * fz * (-z < CH / 2 ? 1 : -1); return [x, bend(x, z) + sign * th / 2, z];
  };
  card.sheet(sheet(-1), NX, NZ, MAT.PAPER); card.sheet(sheet(1), NX, NZ, MAT.PAPER);
  /** A line of gold foil pressed into the paper; side -1 is the greeting, 1 the cover. */
  const foil = (pts, w, side, loop = false) => {
    const n = pts.length, at = (i) => pts[loop ? (i + n) % n : Math.max(0, Math.min(n - 1, i))], up = (p) => [p[0], bend(p[0], p[1]) + side * (THICK / 2 + .0014), p[1]], rail = [];
    for (let i = 0; i < n; i++) { const a = at(i - 1), p = at(i), b = at(i + 1), d1 = [p[0] - a[0], p[1] - a[1]], d2 = [b[0] - p[0], b[1] - p[1]], l1 = Math.hypot(...d1) || 1, l2 = Math.hypot(...d2) || 1, n1 = [-d1[1] / l1, d1[0] / l1], n2 = [-d2[1] / l2, d2[0] / l2], m1 = l1 === 1 && !d1[0] && !d1[1] ? n2 : n1, m2 = l2 === 1 && !d2[0] && !d2[1] ? n1 : n2, m = [m1[0] + m2[0], m1[1] + m2[1]], k = w / Math.max(.35, (m[0] * m1[0] + m[1] * m1[1])); rail.push([up([p[0] + m[0] * k, p[1] + m[1] * k]), up([p[0] - m[0] * k, p[1] - m[1] * k])]); }
    const nn = [0, side, 0]; for (let i = 0; i < (loop ? n : n - 1); i++) { const [a, b] = rail[i], [c, d] = rail[(i + 1) % n]; card.tri(a, b, d, nn, nn, nn, [0, 0], [0, 1], [1, 1], MAT.FOIL); card.tri(a, d, c, nn, nn, nn, [0, 0], [1, 1], [1, 0], MAT.FOIL); }
  };
  const frame = (inset, w, side, notch = 0) => { const X = CW / 2 - inset, A = -inset, B = -CH + inset, k = notch, c = k ? [[-X + k, A], [X - k, A], [X - k, A - k], [X, A - k], [X, B + k], [X - k, B + k], [X - k, B], [-X + k, B], [-X + k, B + k], [-X, B + k], [-X, A - k], [-X + k, A - k]] : [[-X, A], [X, A], [X, B], [-X, B]], pts = []; c.forEach((p, i) => { const q = c[(i + 1) % c.length], s = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / .05)); for (let j = 0; j < s; j++) pts.push([p[0] + (q[0] - p[0]) * j / s, p[1] + (q[1] - p[1]) * j / s]); }); foil(pts, w, side, true); };
  frame(.070, .0058, -1); frame(.097, .0026, -1); frame(.070, .0058, 1, .052); frame(.101, .0026, 1, .052);
  { // on the cover, a small parol in gold
    const cz = -.350, q = (deg, d) => [d * Math.cos(rad(deg)), cz + d * Math.sin(rad(deg))], on = (p, lift) => [p[0], bend(p[0], p[1]) + THICK / 2 + lift, p[1]];
    for (let i = 0; i < 10; i++) { // each half of a point is pressed to its own slope, so the star catches the light like a cut stone
      const a = [0, cz], b = q(90 + 36 * i, i % 2 ? .060 : .150), c = q(126 + 36 * i, i % 2 ? .150 : .060), m = 108 + 36 * i, n = V.unit([Math.cos(rad(m)) * .34 * (i % 2 ? 1 : .35), 1, Math.sin(rad(m)) * .34 * (i % 2 ? 1 : .35) + (i % 2 ? -.10 : .16)]); card.tri(on(a, .012), on(b, .0016), on(c, .0016), n, n, n, [0, 0], [1, 0], [0, 1], MAT.FOIL);
    }
    foil(Array.from({ length: 72 }, (_, i) => q(i * 5, .184)), .0048, 1, true); foil(Array.from({ length: 72 }, (_, i) => q(i * 5, .203)), .0022, 1, true);
    for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) { const a = q(270 + s * 36, .203); foil([a, [a[0] + i * .006, a[1] - .030], [a[0] + i * .012, a[1] - .074 + Math.abs(i) * .005]], .0024, 1); }
    for (let i = 0; i < 4; i++) { const [x, z] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i], c = [x * (CW / 2 - .093), z > 0 ? -.093 : -CH + .093], p = Array.from({ length: 10 }, (_, j) => [c[0] + (j % 2 ? .0085 : .021) * Math.cos(rad(90 + 36 * j)), c[1] + (j % 2 ? .0085 : .021) * Math.sin(rad(90 + 36 * j))]); foil(p, .0036, 1, true); }
  }

  /* ── the ribbon and its bow ── */
  const strip = (fn, nu, nv) => card.sheet((u, v) => fn(u, v - .5), nu, nv, MAT.SATIN); let from = card.t.length;
  for (const s of [-1, 1]) {
    strip((u, w) => { const p = 2 * Math.PI * u, out = (1 - Math.cos(p)) / 2, wd = .132 * (.34 + .66 * out ** .75), f = (1 - out) ** .55, front = Math.sin(p); return [s * (.020 + .245 * out ** .85), -.066 * front * (.45 + .55 * out) - .014 + (.012 * Math.cos(w * 19 + .6) + .008 * Math.sin(w * 33 + 2 + s)) * f * Math.min(1, out * 6 + .2), w * wd * (1 + .10 * front) + .040 * out - .034 * front * out + w * .02 * front + .010 * Math.sin(out * 3 + s)]; }, 84, 26);
    strip((u, w) => { const wd = .102 * (.45 + .55 * Math.min(1, u * 2.2)), notch = .045 * Math.abs(w) * 2 * Math.max(0, (u - .82) / .18); return [s * (.012 + .150 * u ** 1.15) + w * wd, -.020 - .018 * Math.sin(u * 6 + s) - .022 * Math.sin(w * 3) * Math.sin(u * 4.4 + s), -.012 - .250 * u - notch + s * w * .05]; }, 52, 12);
  }
  strip((u, w) => { const p = 2 * Math.PI * u, q = .034 + .006 * Math.cos(w * Math.PI); return [.031 * Math.cos(p) * (1 + .12 * Math.cos(6 * w)), -.026 - q * Math.sin(p) * .9, w * .090 + .004 * Math.sin(3 * p)]; }, 44, 14);
  card.place(M.move(0, -.026, -.045), from);
  const LOOP = -TOP - HOOP - .062; // from the ring down to the card: two layers of ribbon, then one goes over each side
  for (const s of [-1, 1]) strip((u, w) => [w * .080 * (.50 + .50 * smooth(0, .35, u)) , s * (.0045 + .010 * smooth(.55, 1, u)) + .006 * Math.cos(w * 12) * (1 - smooth(0, .4, u)), LOOP * (1 - u) + (s > 0 ? -.072 : -.02) * u], 26, 8);
  strip((u, w) => { const a = Math.PI * u; return [w * .040, -.0045 * Math.cos(a), LOOP + .008 * Math.sin(a)]; }, 10, 8);
  card.wire(Array.from({ length: 26 }, (_, i) => { const a = i * Math.PI / 13; return [.030 * Math.cos(a), bend(0, -.085) + THICK / 2 + .003, -.085 + .030 * Math.sin(a)]; }), .0062, MAT.BRASS, { loop: true }); // a brass eyelet on the cover side
  card.wire(ring([0, 0, LOOP + .020], .024, 0, 0), .0056, MAT.BRASS, { loop: true });

  /* ── silk around it: one length behind the star, one across each far corner ── */
  const X = portrait ? 1 : 2.55;
  silk(cloth[0], [[-2.6 * X, 2.6, 1.9], [-1.3 * X, 2.2, .55], [-.2 * X, 2.5, 1.15], [1.1 * X, 2.9, 2.35], [2.6 * X, 3.0, 2.2]], (u) => .95 + .45 * Math.sin(u * 5), 8, { from: 18, to: 215, fold: .13, phase: 1 });
  silk(cloth[1], [[-2.3 * X, 1.7, 2.9], [-1.25 * X, 1.2, 1.75], [-.95 * X, 1.5, .70], [-1.9 * X, 2.0, -.2], [-3.0 * X, 2.2, -.5]], (u) => .62 + .30 * Math.sin(u * 4 + 1), 8, { from: -20, to: 150, fold: .10, phase: 3 });
  silk(cloth[2], [[2.9 * X, 1.4, -.9], [1.55 * X, 1.0, -1.75], [.35 * X, 1.1, -2.75], [-.6 * X, 1.2, -3.05], [-2.2 * X, 1.5, -3.5]], (u) => .85 + .35 * Math.sin(u * 5 + 2), 8, { from: 10, to: 185, fold: .13, phase: 5 });
  for (const [x, y, z, s] of portrait ? [[-.93, -.3, .98, .105], [.98, -.2, .52, .075], [-.99, .2, -.66, .060], [.80, .3, 1.12, .050]] : [[-1.72, -.3, .62, .115], [1.86, -.2, .28, .085], [-2.45, .2, -.92, .075], [2.60, .3, .86, .060], [1.50, .2, -1.46, .060], [-1.30, .4, -1.72, .05]]) sparkle(gems, M.mul(M.move(x, y, z), M.turn(0, r(-8, 8), r(-30, 30))), s, MAT.EMIT, 2, .20);

  if (look === 'season') for (const [x, y, z, s, m] of portrait ? [[-.98, .45, 1.12, .165, 0], [.99, .35, .86, .205, 1], [-1.02, .8, .10, .135, 1], [1.02, .9, -.30, .150, 0], [.66, 1.2, 1.42, .12, 0]] : [[-1.62, .4, .46, .22, 0], [1.70, .3, .70, .26, 1], [-2.30, .8, .86, .17, 1], [2.45, .9, .16, .19, 0], [-2.95, 1.1, .10, .21, 1], [3.10, 1.2, .96, .16, 0]]) { // glass ornaments on gold cords
    gems.ball([x, y, z], s, m ? MAT.FOIL : MAT.GLOSS, { seg: 48, id: 3 }); gems.wire([[x, y, z + s], [x, y, z + s * 1.22]], s * .24, MAT.FOIL, { sides: 18 }); gems.wire(Array.from({ length: 18 }, (_, i) => { const a = i * Math.PI / 9; return [x + s * .13 * Math.cos(a), y, z + s * 1.34 + s * .13 * Math.sin(a)]; }), s * .025, MAT.FOIL, { loop: true, sides: 6 }); gems.wire([[x, y, z + s * 1.46], [x, y, 3.4]], .0052, MAT.CORD, { sides: 6 }); if (!m) gems.wire(Array.from({ length: 40 }, (_, i) => { const a = i * Math.PI / 20; return [x + s * 1.004 * Math.cos(a), y + s * 1.004 * Math.sin(a), z]; }), s * .035, MAT.FOIL, { loop: true, sides: 8 });
  }

  /* ── little lamps far behind it ── */
  const sparks = [], kinds = [[[1, .50, .13], 13], [[1, .62, .26], 10], [[1, .42, .09], 13], [[1, .74, .42], 9]], half = portrait ? 1.9 : 5.4;
  [[3.6, 2.15, 1.35, .75, portrait ? 7 : 15], [5.4, 1.2, 2.4, .9, portrait ? 7 : 16], [7.2, 2.9, 2.2, 1, portrait ? 8 : 18], [4.6, -.75, -.35, .35, portrait ? 4 : 12], [6.4, -1.55, -1.25, .3, portrait ? 6 : 15]].forEach(([y, zl, zr, sag, n], row) => {
    const w = half * (1 + y / 9); for (let i = 0; i < n; i++) { const t = (i + r(.25, .75)) / n, k = kinds[Math.floor(r(0, 4))], s = r(.75, 1.25); sparks.push({ at: [-w + 2 * w * t, y + r(-.25, .25), zl + (zr - zl) * t - sag * 4 * t * (1 - t) + r(-.05, .05)], r: .026 * s, rgb: k[0], gain: k[1] * r(.7, 2.4), t0: .35 + .15 * row + r(0, .75), d: r(.06, .2) }); }
  });

  const boxes = [softBox([-3.2, 3.0, 2.6], [0, 0, -.3], 2.6, 2.6, 150, [.46, .58, 1]), softBox([3.0, 2.4, -.2], [0, 0, -.8], 1.6, 1.6, 58, [1, .58, .30]), softBox([-1.6, -5.5, 2.2], [0, 0, -.5], 4, 4, 80, [.66, .74, 1]),
    softBox([0, -13, 1.0], [0, 0, -.8], 16, 10, 330, [1, .85, .66]), softBox([-6.5, -2.5, .5], [0, 0, 0], 3, 6, 44, [.62, .72, 1]), softBox([6.5, -3, -.5], [0, 0, 0], 3, 6, 60, [1, .68, .38])];

  /* ── the motion ── */
  const dist = 9, tan = (portrait ? 4.62 : 4.05) / 2 / dist, nudge = (t, t0, amp, freq, damp) => (t <= t0 ? 0 : amp * Math.exp(-damp * (t - t0)) * Math.sin(2 * Math.PI * freq * (t - t0)));
  const pose = (t) => {
    const calm = 1 - smooth(2.05, 2.72, t), on = smooth(.14, .80, t), flick = 1 + (t < .72 ? .22 * Math.sin(t * 61) * Math.sin(t * 23) : 0), glow = Math.max(0, .07 + .93 * on * on * flick), push = easeOut(0, 2.75, t, 2.2), z = portrait ? -.94 : -.82, near = dist * (1.06 - .06 * push);
    const bodyAt = M.mul(M.move(0, 0, 2.1), M.mul(M.turn(nudge(t, .12, 1.3, .55, .9) * calm, nudge(t, .12, 1.1, .48, .9) * calm, -9 + pendulum(t, .12, -19, .42, 1.15) * calm), M.move(0, 0, -2.1)));
    const low = M.at(bodyAt, [0, 0, -HOOP]), u = Math.max(0, t - .34), a = 2.6, b = 2.83, turned = Math.exp(-a * u) * (Math.cos(b * u) + a / b * Math.sin(b * u)) * (1 - smooth(1.9, 2.66, t)); // a spring: starts gently, swings a little past, comes back
    return {
      place: [bodyAt, ...hook.map((h, k) => M.mul(bodyAt, M.mul(M.move(...h), M.turn(nudge(t, .16, 5, 1.05, 1.1) * calm, (k ? 1 : -1) * nudge(t, .2, 4, .9, 1) * calm, nudge(t, .1, 24, .5, .9) * calm)))), M.mul(M.move(low[0], low[1], low[2] + HOOP + TOP), M.turn(nudge(t, .34, 3.2, .95, 1.5) * calm, nudge(t, .34, -2.2, .8, 1.4) * calm, 180 * turned)),
        ...[0, 1, 2].map((i) => M.mul(M.move(.05 * Math.sin(t * 1.1 + i * 2) * calm, 0, .05 * Math.sin(t * 1.4 + i) * calm), M.turn(0, (i - 1) * 2.2 * (1 - smooth(0, 2.7, t)), 0))), M.id()],
      on: [true, true, true, true, true, true, true, true],
      cam: { p: [0, -near, z], tan, focus: near - .06 - .10 * (1 - smooth(.6, 1.4, t)), lens: .150 },
      lamps: [{ at: M.at(bodyAt, [0, 0, 0]), r: .075, watt: 48 * glow, rgb: [1, .70, .37] }, ...[0, 1, 2, 3, 4].map((i) => ({ at: M.at(bodyAt, polar(90 + 72 * i, .50)), r: .028, watt: 8 * glow, rgb: [1, .70, .37] }))],
      quads: [...boxes, softBox([1.8, -4.4, -.6], [0, -.1, -1.9], 2.2, 2.2, 190 + 150 * on, [1, .88, .70], 46), softBox([0, -1.15, -.30], [0, 0, -1.95], .9, .5, 20 * glow + 1e-4, [1, .68, .36])],
      bulbs: bulbAt.map(([p, w]) => [...M.at(bodyAt, p), smooth(.26 + .62 * w, .36 + .62 * w, t)]), sparks: sparks.map((s) => ({ ...s, on: .10 + .90 * smooth(s.t0, s.t0 + s.d, t) })),
    };
  };

  return {
    fps: 30, frames: 84, shutter: .42 / 30, bounces: 6, pearl: 1, shapes: [body, ...tassel, card, ...cloth, gems], pose,
    // where the live words are printed on the card (object 3): the greeting under the bow, the cover under the little gold parol
    print: { settled: [3, [-.760, -.365, .760, -1.180, -.010], 1], closed: [3, [-.740, -.640, .740, -1.165, .010], -1] },
    look: { panes: PAROL_LOOKS[look], ribbon: [.40, .010, .020], inks: [[.985, .945, .860, 0], [1, 1, 1, 0], [1, .80, .44, 1.5], [.40, .0060, .016, .25], ...Array(4).fill([1, 1, 1, 0]), [...veil, .22]] }, bulb: { rgb: [1, .56, .19], gain: 8.5, r: .015 },
    sky: { zenith: V.mul(top, 1.6), horizon: V.mul(mid, 1.1), ground: V.mul(low, 1.2) },
    back: { at: [0, .55], width: 20, far: 14, blur: .40, gain: 1, lift: 1, tint: [1, 1, 1], bokeh: 1, paint: [top, mid, low], glow: shine, glowAt: [0, portrait ? .70 : .68, portrait ? .20 : .36, portrait ? .20 : .36] },
    grade: { exposure: 1.04, contrast: 1.12, saturation: 1.12, vignette: .35, bloom: .07, spread: .62, warm: [1, 1, 1], keep: 9 },
  };
}
/** For link previews: everything lit, but the card still shows its cover, so no name is needed. */
parol.teaser = (s) => { const p = s.pose, closed = p(0).place[3]; s.pose = (t) => { const a = p(t); a.place[3] = closed; return a; }; };
parol.pictures = { capiz: 'capiz-texture', paper: 'grain' };
SCENES.parol = parol;
