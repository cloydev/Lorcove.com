// Midnight Glow's own scene: a gold pocket watch on night-blue velvet. Its lid springs open, the hands race to midnight, and
// in the lid, like in a locket, is a picture: live (a photo or a moving picture), as are the words engraved on the lid and
// the line on the dial.
const WATCH_LOOKS = { midnight: { velvet: [.0075, .0125, .070], gold: [1, .765, .400, .145], dial: [.955, .945, .915, .10], ink: [.014, .018, .050, .30], hand: [.10, .20, .62, .16], ribbon: [.95, .70, .30] } };

function watch({ look = 'midnight', aspect = 'portrait' } = {}) {
  const portrait = aspect === 'portrait', L = WATCH_LOOKS[look] || WATCH_LOOKS.midnight, r = dice(53), N = 99, FPS = 30, S = portrait ? 1.0 : 1.14;
  const cloth = new Shape(), body = new Shape(), lid = new Shape(), hour = new Shape(), minute = new Shape(), around = new Shape(), chain = new Shape();
  // inks: 0 paper in the lid, 1 gold, 2 dial, 3 numerals, 4 hands, 5 unused, 6 velvet, 7 pearl, 8 worn gold of the engraving
  const inks = [[.93, .925, .91, 2], L.gold, L.dial, L.ink, L.hand, [1, 1, 1, 0], [...L.velvet, 0], [.93, .93, 1, 0], [.80, .56, .26, .30]], G = MAT.STEEL;

  /* ── where things lie: the dial above (or right), the open lid below (or left) ── */
  const D = portrait ? [0, 0, 1.045] : [1.195 * S, 0, 0], O = portrait ? [0, 0, -1.045] : [-1.195 * S, 0, 0];
  const fold = (x, z) => { const d = Math.min(Math.hypot(x - D[0], z - D[2]), Math.hypot(x - O[0], z - O[2])), out = smooth(1.02 * S, 1.65 * S, d), a = x * .55 + z * .84 + .40 * noise3(x * .6, z * .6, 4), b = -x * .86 + z * .46 + .35 * noise3(x * .8, z * .6, 8), ridge = (q, s) => Math.exp(-(((q % 1.5 + 1.5) % 1.5 - .75) ** 2) / s); return -(ridge(a + .3, .040) * .26 + ridge(b * .9 + .6, .060) * .18 + ridge(a * 1.7 + b, .030) * .07) * out - .035 * noise3(x * 1.9, z * 1.9, 2) * out; };
  const LX = portrait ? 2.2 : 5.0, LZ = portrait ? 3.5 : 3.0; cloth.sheet((u, v) => { const x = (u - .5) * 2 * LX, z = (v - .5) * 2 * LZ; return [x, .25 + fold(x, z), z]; }, portrait ? 150 : 300, portrait ? 240 : 190, MAT.VELVET, { id: 6 });

  /* ── the case and the dial, its middle at 0, radius 1 ── */
  const arc = (R, a0, a1, n, y) => Array.from({ length: n }, (_, i) => { const a = a0 + (a1 - a0) * i / (n - 1); return [R * Math.sin(a), y, R * Math.cos(a)]; });
  lathe(body, soften([[.86, .24], [.99, .17], [1.035, .05], [1.020, -.055], [.965, -.110], [.905, -.100], [.885, -.060]], .035), G, 1, { seg: 120 }); lathe(body, [[.892, -.060], [0, -.060]], MAT.MATTE, 2, { seg: 96 });
  for (let i = 0; i < 110; i++) { const a = i / 110 * 2 * Math.PI; body.wire([[1.036 * Math.cos(a), .085, 1.036 * Math.sin(a)], [1.041 * Math.cos(a), .020, 1.041 * Math.sin(a)]], .0095, G, { id: 1, sides: 6 }); } // a milled edge
  const Y = -.0612; for (const [R, w] of [[.845, .0034], [.800, .0034], [.515, .0016]]) inlay(body, arc(R, 0, 2 * Math.PI, 121, 0).slice(0, -1).map((p) => [p[0], p[2]]), w, Y, MAT.MATTE, 3);
  for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30; inlay(body, [[.800 * Math.sin(a), .800 * Math.cos(a)], [.845 * Math.sin(a), .845 * Math.cos(a)]], i % 5 ? .0022 : .0075, Y, MAT.MATTE, 3, false); }
  const NUM = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'], WID = { I: .058, V: .104, X: .104 }, HN = .176; NUM.forEach((s, i) => { // Roman figures, their feet towards the middle
    const a = i * Math.PI / 6, w = [...s].reduce((q, c) => q + WID[c], 0); let x = -w / 2; const put = (pts, q) => inlay(body, pts.map(([u, v]) => { const R = .655 + v; return [R * Math.sin(a) + u * Math.cos(a), R * Math.cos(a) - u * Math.sin(a)]; }), q, Y, MAT.MATTE, 3, false), h = HN / 2;
    for (const c of s) { const m = x + WID[c] / 2; if (c === 'I') put([[m, h], [m, -h]], .0115); else if (c === 'V') { put([[m - .042, h], [m, -h]], .0125); put([[m + .042, h], [m, -h]], .0042); } else { put([[m - .042, h], [m + .042, -h]], .0125); put([[m + .042, h], [m - .042, -h]], .0042); } x += WID[c]; } put([[-w / 2 + .006, h], [w / 2 - .006, h]], .0032); put([[-w / 2 + .006, -h], [w / 2 - .006, -h]], .0032); });
  const hand = (g, len, wide, y) => { const p = [[0, -.11], [.016, -.10], [.012, 0], [.014, len * .56], [.014 + wide, len * .66], [.010 + wide * .55, len * .76], [.006, len * .84], [.002, len]], o = [...p, ...p.slice(1).reverse().map(([x, z]) => [-x, z])]; for (const s of [0, 1]) g.t.push(); const n = o.length, c = [0, y, len * .3]; for (let i = 0; i < n; i++) { const a = o[i], b = o[(i + 1) % n]; const N1 = V.unit([a[0] * 9, -1, 0]), N2 = V.unit([b[0] * 9, -1, 0]); g.tri([0, y - .010, a[1]], [a[0], y, a[1]], [b[0], y, b[1]], [0, -1, 0], N1, N2, [0, 0], [1, 0], [0, 1], G, 4); g.tri([0, y - .010, a[1]], [b[0], y, b[1]], [0, y - .010, b[1]], [0, -1, 0], N2, [0, -1, 0], [0, 0], [1, 0], [0, 1], G, 4); } void c; lathe(g, [[.034, y], [.034, y - .014], [.016, y - .020], [0, y - .020]], G, 1, { seg: 32 }); };
  hand(hour, .44, .046, -.078); hand(minute, .70, .030, -.100);
  // the stem, the crown and the bow at the top; the chain leaves the picture
  spindle(body, [0, .03, .98], [[0, .105], [.05, .112], [.10, .082], [.15, .070], [.17, .092], [.20, .112], [.28, .116], [.33, .104], [.36, .060], [.372, 0]], G, 1, 40); for (let i = 0; i < 30; i++) { const a = i / 30 * 2 * Math.PI; body.wire([[.1155 * Math.cos(a), .03 + .1155 * Math.sin(a), 1.19], [.1175 * Math.cos(a), .03 + .1175 * Math.sin(a), 1.27]], .0085, G, { id: 1, sides: 6 }); }
  body.wire(Array.from({ length: 54 }, (_, i) => { const a = rad(-142 + i / 53 * 284); return [.235 * Math.sin(a), .02, 1.335 + .215 * Math.cos(a)]; }), (u) => .030 - .010 * Math.cos(u * 2 * Math.PI) * 0, G, { id: 1, sides: 16 });
  const way = spline([[.02, .0, 1.54], [.10, -.02, 1.76], [.34, .02, 1.96], [.66, .06, 2.02], [1.02, .04, 2.22], [1.5, .06, 2.7]], 40), links = []; let acc = 0; for (let i = 1; i < way.length; i++) { acc += V.len(V.sub(way[i], way[i - 1])); if (acc > .088) { links.push([way[i], V.unit(V.sub(way[i], way[i - 1]))]); acc = 0; } }
  links.forEach(([p, d], i) => { const a = Math.atan2(d[2], d[0]), q = i % 2, f = chain.t.length; chain.wire(Array.from({ length: 26 }, (_, k) => { const w = k / 26 * 2 * Math.PI; return q ? [.066 * Math.cos(w), .040 * Math.sin(w), 0] : [.066 * Math.cos(w), 0, .040 * Math.sin(w)]; }), .0125, G, { id: 1, sides: 10, loop: true }); chain.place(M.mul(M.move(...p), M.turn(0, -a * 180 / Math.PI, 0)), f); });

  /* ── the lid, closed over the dial; its outside is engraved, its inside holds the picture ── */
  const dome = (q) => -.152 - .060 * (1 - q * q) ** .9; lid.sheet((u, v) => { const q = u * .985, a = 2 * Math.PI * v, g = smooth(.58, .62, q) * (1 - smooth(.90, .94, q)); return [q * Math.cos(a), dome(q) - g * .0026 * Math.sin(a * 72 + Math.sin(q * 46) * 2.2), q * Math.sin(a)]; }, 120, 360, G, { loopV: true, id: 1 });
  lathe(lid, soften([[.955, dome(.985) + .02], [.985, dome(.985)], [1.025, dome(.985) + .014], [1.030, dome(.985) + .052], [.985, dome(.985) + .066], [.900, dome(.985) + .060]], .016), G, 1, { seg: 120 });
  const ring = (R, w) => lid.wire(Array.from({ length: 150 }, (_, i) => { const a = i / 150 * 2 * Math.PI; return [R * Math.cos(a), dome(R) - .002, R * Math.sin(a)]; }), w, G, { id: 1, loop: true, sides: 8 }); ring(.600, .0075); ring(.930, .0075); ring(.575, .0030);
  const raised = (x, z, a, len, wid) => { const c = Math.cos(a), s = Math.sin(a); lid.sheet((u, v) => { const w = v - .5, q = Math.sin(Math.PI * u ** .8) * wid * w, p = u * len, X = x + p * c - q * s, Z = z + p * s + q * c, R = Math.min(.985, Math.hypot(X, Z)); return [X, dome(R) - .003 - .016 * (1 - Math.abs(w) * 2) * Math.sin(Math.PI * Math.min(1, u + .02)), Z]; }, 12, 6, G, { id: 8 }); };
  for (let i = 0; i < 36; i++) { const a = i / 36 * 2 * Math.PI, x = .765 * Math.cos(a), z = .765 * Math.sin(a); raised(x, z, a + Math.PI / 2 + .75, .145, .058); raised(x, z, a + Math.PI / 2 - .75, .145, .058); if (i % 3 === 0) lid.ball([.765 * Math.cos(a + .087), dome(.765) - .010, .765 * Math.sin(a + .087)], .0165, G, { seg: 14, id: 1 }); }
  const IN = dome(.985) + .060; lathe(lid, [[.905, IN], [.870, IN - .020], [.855, IN - .032]], G, 1, { seg: 120, flip: true }); lathe(lid, [[.858, IN - .030], [.838, IN - .012], [.818, IN - .006]], G, 1, { seg: 120, flip: true }); lathe(lid, [[.822, IN - .010], [0, IN - .010]], MAT.PAPER, 0, { seg: 96, flip: true });
  lid.wire(portrait ? [[-.16, -.02, -1.0], [.16, -.02, -1.0]].map(([x, , z]) => [x, -.075, z - .022]) : [[0, 0, -.16], [0, 0, .16]].map(([, , z]) => [-1.022, -.075, z]), .030, G, { id: 1, sides: 16 }); // the hinge

  /* ── stars, pearls and a curl of gold ribbon on the velvet ── */
  const bits = portrait ? [[-.98, 2.06, .110, 0], [-.66, 2.16, .060, 1], [.96, .02, .085, 1], [-1.02, -.06, .075, 0], [.92, -2.06, .120, 0], [.66, -2.20, .060, 1], [-.96, -2.06, .085, 1], [1.04, 1.96, .060, 0]] : [[-2.62, 1.22, .130, 0], [-2.26, 1.42, .070, 1], [2.72, -1.16, .130, 0], [2.36, -1.40, .070, 1], [0, 1.34, .085, 1], [.06, -1.36, .100, 0], [-2.72, -1.22, .080, 1], [2.80, .30, .060, 1]];
  bits.forEach(([x, z, q, m]) => sparkle(around, lay(x, .25 + fold(x, z) - q * .30, z, r(0, 90), r(-16, 16), r(-16, 16)), q * 1.3, m ? MAT.PEARL : MAT.BRASS, 7, .20)); for (let i = 0; i < (portrait ? 26 : 50); i++) { const a = r(0, 6.28), d = r(1.14, portrait ? 1.5 : 1.9) * S, c = i % 2 ? D : O, x = c[0] + d * Math.cos(a), z = c[2] + d * Math.sin(a), q = r(.010, .024); around.ball([x, .25 + fold(x, z) - q, z], q, i % 3 ? MAT.BRASS : MAT.PEARL, { seg: 16, id: 7 }); }
  const curl = (x0, z0, len, turn, k) => around.sheet((u, v) => { const a = u * k * 2 * Math.PI, x = x0 + Math.cos(turn) * u * len, z = z0 + Math.sin(turn) * u * len, w = (v - .5) * .085; return [x + .080 * Math.cos(a) * Math.sin(turn) + w * Math.cos(turn), .25 + fold(x, z) - .085 - .075 * Math.sin(a), z + .080 * Math.cos(a) * -Math.cos(turn) + w * Math.sin(turn)]; }, 170, 5, MAT.SATIN); if (portrait) { curl(-1.12, 1.56, .62, 1.2, 3.2); curl(1.10, -1.52, .66, -1.9, 3.4); } else { curl(-2.9, -.60, .9, 1.5, 4); curl(2.86, 1.30, .8, -1.5, 3.6); }

  const boxes = [softBox([-3.8, -6.2, 5.4], [0, 0, 0], 1.5, 2.6, 1500, [1, .90, .76]), softBox([5.2, -5.4, 2.6], [0, 0, 0], 1.0, 5.0, 520, [.48, .62, 1]), softBox([-5.4, -4.0, -2.4], [0, 0, 0], .8, 4.4, 300, [.72, .56, 1]), softBox([.4, -9.5, -5.6], [0, 0, 0], 5, 1.2, 260, [1, .84, .62]), softBox([0, -13.5, .6], [0, 0, 0], 10, 9.4, 350, [1, .86, .66])];
  const dist = 9, tan = (portrait ? 4.62 : 3.36) / 2 / dist, jump = (t) => { const k = clamp01((t - .46) / .92), e = 1 - (1 - k) ** 2.6; return 178 * e - (t > 1.16 ? 10 * Math.exp(-(t - 1.16) * 5) * Math.abs(Math.sin((t - 1.16) * 11)) : 0); };
  const pose = (t) => {
    const a = Math.max(0, jump(t)), k = smooth(.40, 1.75, t), end = easeOut(1.0, 3.2, t, 2), near = dist * (portrait ? .905 + .095 * k - .012 * (1 - end) : .80 + .20 * k), cz = portrait ? D[2] * (1 - k) : 0, cx = portrait ? 0 : D[0] * (1 - k), run = easeOut(.86, 2.42, t, 2.5), m = -(1 - run) * 1.55 * 360 + (t > 2.3 ? 3.0 * Math.exp(-(t - 2.3) * 7) * Math.sin((t - 2.3) * 26) : 0), press = .030 * smooth(.30, .40, t) * (1 - smooth(.50, .60, t));
    const B = M.mul(M.move(...D), [S, 0, 0, 0, 0, S, 0, 0, 0, 0, S, 0]), H = portrait ? [0, -.075, -1.022] : [-1.022, -.075, 0], T = M.mul(M.move(...H), M.mul(portrait ? M.turn(a, 0, 0) : M.turn(0, 0, -a), M.move(...V.mul(H, -1)))), strike = Math.exp(-(((t - 2.46) / .16) ** 2));
    return {
      place: [M.id(), B, M.mul(B, T), M.mul(B, M.turn(0, m / 12, 0)), M.mul(B, M.turn(0, m, 0)), M.id(), M.mul(B, M.move(0, 0, -press))], on: [true, true, true, a > 12, a > 12, true, true],
      cam: { p: [cx, -near, cz], tan, focus: near - .12, lens: .060 }, quads: boxes, bulbs: [], sparks: [], lamps: strike > .02 ? [{ at: [D[0] * .5, -1.5, D[2] * .5], r: .30, rgb: [1, .76, .40], watt: 190 * strike }] : [],
    };
  };
  const R = .800;
  return {
    fps: FPS, frames: N, shutter: .46 / FPS, bounces: 6, pearl: 1, shapes: [cloth, body, lid, hour, minute, around, chain], copies: 4, room: 10, pose,
    print: { closed: [2, [-.50, .34, .50, -.34, dome(.2) - .004], 1, (t) => jump(t) < 62], settled: [2, portrait ? [R, -R, -R, R, IN - .010] : [-R, R, R, -R, IN - .010], -1, (t) => jump(t) > 118], caption: [1, [-.40, -.185, .40, -.500, Y - .001], 1, (t) => jump(t) > 70] },
    look: { inks, ribbon: L.ribbon }, bulb: { rgb: [1, 1, 1], gain: 0, r: .01 },
    sky: { zenith: [.12, .13, .24], horizon: [.10, .09, .17], ground: [.055, .045, .085] }, back: { at: [0, 0], width: 30, far: 14, blur: .4, gain: .1, lift: 1, tint: [1, 1, 1], bokeh: 1 },
    grade: { exposure: 1.02, contrast: 1.14, saturation: 1.12, vignette: .30, bloom: .085, spread: .6, warm: [1.01, 1, 1], keep: 9 },
  };
}
watch.pictures = { paper: 'grain' };
SCENES.watch = watch;
