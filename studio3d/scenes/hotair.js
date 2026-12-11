// First Light's own scene: a hot-air balloon comes down out of the morning sky. Under its basket a banner unrolls, and on it
// is the picture: live (a photo or a moving picture), as are the name on the cloud and the line under the picture.
const AIR_LOOKS = { morning: { sky: [[.22, .44, .88], [.56, .74, .98], [1, .82, .74]], light: [.74, .50, .28], gores: [[.97, .96, .95], [.40, .62, .95], [.98, .95, .88], [.98, .64, .66]], satin: [.34, .56, .92], puff: [.96, .91, .96] } };

function hotair({ look = 'morning', aspect = 'portrait' } = {}) {
  const portrait = aspect === 'portrait', L = AIR_LOOKS[look] || AIR_LOOKS.morning, r = dice(71), N = 102, FPS = 30, G = MAT.STEEL, BW = portrait ? 1.76 : 1.80, BH = portrait ? 2.12 : 1.82, ROD = -1.64, HANG = -.30;
  const ship = new Shape(), near = new Shape(), far = new Shape(), side = new Shape(), satin = new Shape();
  // inks: 0–3 the stripes, 4 far clouds, 5 unused, 6 banner, 7 leather, 8 flame, 9 near clouds, 10 gold, 11 wicker
  const inks = [...L.gores.map((c) => [...c, .34]), [...L.puff, 0], [1, 1, 1, 0], [.985, .975, .955, 2], [.24, .10, .045, .30], [1, .62, .22, 9], [1, 1, 1, 0], [1, .775, .42, .20], [.56, .34, .155, .45]];
  const fluff = (g, x, y, z, s, heads, id) => { for (const [a, b, c, q] of heads) g.ball([x + a * s, y + b * s, z + c * s], q * s, MAT.CLOUD, { seg: 38, id }); };
  const A = [[0, 0, 0, .52], [-.52, .02, -.10, .40], [.52, .02, -.08, .42], [-.95, .04, -.20, .28], [.98, .04, -.18, .29], [-.26, -.10, .24, .36], [.28, -.06, .28, .38], [.02, .10, .38, .34], [-.70, -.12, -.16, .26], [.74, -.14, -.14, .27], [-.02, -.26, -.14, .34], [-.40, -.26, -.18, .25], [.38, -.26, -.18, .26]], B = A.filter((_, i) => i !== 3 && i !== 8), C = A.filter((_, i) => i !== 4 && i !== 10);

  /* ── the balloon: 16 strips of cloth, drawn in at every seam; its middle at 0 ── */
  const prof = spline([[-1.22, .205, 0], [-1.04, .325, 0], [-.74, .555, 0], [-.36, .815, 0], [.06, .965, 0], [.44, .925, 0], [.76, .700, 0], [.965, .380, 0], [1.03, .0, 0]], 8), np = prof.length - 1, NG = 16, rim = (u, v, g) => { const [z, q] = prof[Math.round(u * np)], a = 2 * Math.PI * (g + v) / NG, k = Math.max(0, q) * (.955 + .045 * Math.sin(Math.PI * v) ** .6); return [k * Math.cos(a), k * Math.sin(a), z]; };
  for (let g = 0; g < NG; g++) ship.sheet((u, v) => rim(u, v, g), np, 10, MAT.MATTE, { id: [0, 1, 2, 3][g % 4] }); for (let g = 0; g < NG; g++) ship.wire(Array.from({ length: 40 }, (_, i) => { const p = rim(i / 39, 0, g); return [p[0] * 1.004, p[1] * 1.004, p[2]]; }), .0050, G, { id: 10, sides: 5 });
  const belt = (z0, q, w) => ship.wire(Array.from({ length: 120 }, (_, i) => { const a = i / 120 * 2 * Math.PI; return [q * Math.cos(a), q * Math.sin(a), z0]; }), w, G, { id: 10, loop: true, sides: 8 }); belt(.255, .968, .0135); belt(-1.215, .212, .0180); belt(-.985, .362, .0090);
  for (let g = 0; g < NG; g++) { const p = (k) => { const a = 2 * Math.PI * (g + k) / NG, d = .20 * Math.sin(Math.PI * k), z = .250 - d, q = .978 + .010 * Math.sin(Math.PI * k) - .05 * d; return [q * Math.cos(a), q * Math.sin(a), z]; }; ship.wire(Array.from({ length: 20 }, (_, i) => p(i / 19)), .0095, G, { id: 10, sides: 8 }); const a = 2 * Math.PI * g / NG, x = .985 * Math.cos(a), y = .985 * Math.sin(a); ship.ball([x, y, .250], .026, G, { seg: 16, id: 10 }); for (let k = 0; k < 7; k++) ship.wire([[x, y, .235], [x + .010 * Math.cos(k), y + .010 * Math.sin(k), .115]], .0045, G, { id: 10, sides: 4 }); const b = 2 * Math.PI * (g + .5) / NG; sparkle(ship, M.mul(M.move(.955 * Math.cos(b), .955 * Math.sin(b), .395), M.turn(0, 0, b * 180 / Math.PI + 90)), .070, G, 10, .22); }

  /* ── ropes, flame, the woven basket, and the rod for the banner ── */
  const BZ = -1.60, bw = .255, bh = .150; for (let i = 0; i < 8; i++) { const a = 2 * Math.PI * (i + .5) / 8; ship.wire([[.208 * Math.cos(a), .208 * Math.sin(a), -1.215], [bw * .92 * Math.sign(Math.cos(a)) * Math.min(1, Math.abs(Math.cos(a)) * 1.5), bw * .75 * Math.sign(Math.sin(a)) * Math.min(1, Math.abs(Math.sin(a)) * 1.5), BZ + bh]], .0058, MAT.CORD, { sides: 6 }); }
  ship.ball([0, 0, -1.30], .040, MAT.EMIT, { seg: 18, id: 8, squash: [1, 1, 2.3] }); brick(ship, [0, 0, -1.405], [.050, .050, .016], .008, G, 10);
  const loopAt = (q, z) => { const p = []; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let i = 0; i <= 8; i++) { const a = rad(a0 + i * 90 / 8); p.push([sx * (bw - .075) + q * Math.cos(a), sy * (bw * .80 - .075) + q * Math.sin(a), z]); } return p; };
  for (let j = 0; j < 15; j++) { const z = BZ - bh + j * (2 * bh) / 14, pts = loopAt(.075 * (1 - .10 * (1 - j / 14)), z), o = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], n = Math.max(1, Math.round(V.len(V.sub(q, p)) / .030)); for (let k = 0; k < n; k++) o.push(V.lerp(p, q, k / n)); }); ship.wire(o.map((p, i) => { const l = Math.hypot(p[0], p[1]) || 1, w = .0075 * ((i + j) % 2 ? 1 : -1); return [p[0] + p[0] / l * w, p[1] + p[1] / l * w, p[2]]; }), .0118, MAT.MATTE, { id: 11, loop: true, sides: 6 }); }
  ship.wire(loopAt(.082, BZ + bh + .008), .0215, MAT.MATTE, { id: 7, loop: true, sides: 12 }); ship.wire(loopAt(.066, BZ - bh), .0165, MAT.MATTE, { id: 7, loop: true, sides: 10 }); for (const x of [-.175, -.060, .060, .175]) { ship.ball([x, -bw * .80 - .030, BZ - .030], .034, MAT.MATTE, { seg: 18, id: 7, squash: [1, .8, 1.5] }); ship.wire([[x, -bw * .80 - .034, BZ + .015], [x, -bw * .78, BZ + bh]], .0042, MAT.CORD, { sides: 5 }); }
  const RZ = BZ - bh + HANG; ship.wire([[-BW / 2 - .10, 0, RZ], [BW / 2 + .10, 0, RZ]], .0230, G, { id: 10, sides: 16 }); for (const s of [-1, 1]) { ship.ball([s * (BW / 2 + .115), 0, RZ], .046, G, { seg: 24, id: 10 }); ship.wire([[s * bw * .70, -.02, BZ - bh + .01], [s * (BW / 2 - .10), 0, RZ]], .0075, MAT.CORD, { sides: 7 }); const f = satin.t.length; satinBow(satin, .200, .105, .34, { spread: .12 }); satin.place(M.move(s * (BW / 2 - .02), -.035, RZ + .01), f); }

  /* ── the banner, for any moment of its unrolling ── */
  const down = (t) => easeOut(1.42, 2.42, t, 2.2), banner = (t) => {
    const g = new Shape(), k = down(t), h = Math.max(.05, BH * k), rest = BH - h, calm = 1 - smooth(2.5, 3.2, t), wave = (x, z) => .040 * calm * Math.sin(z * 3.4 - t * 7 + x * 1.2) * smooth(0, .8, -z) * (k > .04 ? 1 : 0);
    g.sheet((u, v) => { const x = (u - .5) * BW, z = -v * h; return [x, -.024 + wave(x, z), z]; }, 30, 40, MAT.PAPER, { id: 6 }); const in_ = (x0, x1, z0, z1, w) => { const n = 26, p = []; for (const [a, b, c, d] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) for (let i = 0; i < n; i++) p.push([a + (c - a) * i / n, b + (d - b) * i / n]); inlay(g, p, w, (x, z) => -.0262 + wave(x, z), G, 10); };
    if (k > .97) { in_(-BW / 2 + .045, BW / 2 - .045, -.060, -h + .045, .0065); in_(-BW / 2 + .070, BW / 2 - .070, -.085, -h + .070, .0026); }
    const R = Math.sqrt(.028 ** 2 + rest * .0058); g.sheet((u, v) => { const a = 2 * Math.PI * v; return [(u - .5) * BW * 1.004, -.024 + wave(0, -h) - R + R * Math.cos(a), -h - R * Math.sin(a) * .2 + R * Math.sin(a)]; }, 4, 30, MAT.PAPER, { loopV: true, id: 6 }); for (const s of [-1, 1]) g.ball([s * (BW / 2 + .020), -.024 + wave(0, -h) - R, -h], Math.min(.040, R * 1.1), G, { seg: 18, id: 10 });
    if (k > .985) for (let i = 0; i < 70; i++) { const x = (i + .5) / 70 * BW - BW / 2, w = wave(x, -h); g.wire([[x, -.030 + w, -h - .02], [x + .004 * Math.sin(i * 7), -.032 + w, -h - .125 - .008 * Math.sin(i * 3)]], .0066, G, { id: 10, sides: 5 }); } g.place(M.move(0, 0, RZ)); return g; };

  /* ── clouds: one in front for the name, others around ── */
  if (portrait) { fluff(near, 0, -1.05, -1.74, 1.02, [...A, [-.30, -.34, .06, .40], [.32, -.34, .06, .40], [0, -.38, .10, .44]], 9); fluff(near, -1.18, -.60, -2.22, .80, B, 9); fluff(near, 1.20, -.50, -2.30, .78, C, 9); fluff(far, -1.7, 3.4, .10, .62, C, 4); fluff(far, 1.9, 4.0, 1.75, .66, B, 4); fluff(far, 1.5, 4.4, -1.4, .95, A, 4); fluff(far, -1.9, 4.6, -2.1, .95, B, 4); fluff(far, -1.5, 5.2, 2.7, .60, B, 4); }
  else { fluff(side, 0, 0, 0, 1.16, [...A, [-.34, -.30, .08, .44], [.36, -.30, .08, .44], [0, -.36, .10, .48], [-.02, -.20, .42, .40]], 9); fluff(near, 3.0, -.8, -1.72, .84, C, 9); fluff(near, .9, -1.0, -2.16, .72, A, 9); fluff(near, -2.6, -.9, -2.08, .80, B, 9); fluff(far, 3.9, 3.4, .70, .80, C, 4); fluff(far, -4.0, 3.8, 1.30, .74, B, 4); fluff(far, 2.4, 4.4, -1.2, .9, A, 4); fluff(far, -1.2, 5, -1.3, 1.0, B, 4); fluff(far, -6.0, 5, -.6, 1.1, A, 4); }

  const dist = 9, tan = (portrait ? 4.62 : 3.36) / 2 / dist, S = portrait ? .94 : .91, X = portrait ? 0 : 1.12, ZE = portrait ? 2.42 : 2.20, DEEP = 10.5;
  const pose = (t) => {
    const k = easeOut(.12, 2.30, t, 2.3), calm = 1 - smooth(2.3, 3.2, t), push = easeOut(0, 3.2, t, 2.2), near_ = dist * (1.04 - .04 * push), y = DEEP * (1 - k), f = (near_ + y) / near_, sx = (portrait ? -.36 : .30) * (1 - k) + .06 * Math.sin(k * 5) * (1 - k), sz = (portrait ? 1.06 : .66) * (1 - k), bump = t > 1.9 ? .05 * Math.exp(-(t - 1.9) * 3) * Math.sin((t - 1.9) * 7) : 0, up = easeOut(0, 2.6, t, 2);
    const T = M.mul(M.move(X + sx * f, y, ZE * k + sz * f + bump + .018 * Math.sin(t * 1.9) * calm), M.mul(M.turn(1.2 * Math.sin(t * 1.4) * calm, 2.6 * Math.sin(t * 1.5 + .6) * calm, -34 * (1 - k) + 4), [S, 0, 0, 0, 0, S, 0, 0, 0, 0, S, 0])), Q = M.mul(T, M.mul(M.move(0, 0, RZ), M.mul(M.turn(5 * Math.sin(t * 2.1) * calm * k, 0, 34 * (1 - k) - 4), M.move(0, 0, -RZ))));
    return {
      place: [T, Q, Q, M.move(0, 0, portrait ? -1.35 * smooth(.35, 1.9, t) : -.30 * up), M.move(.12 * (1 - up), 0, 0), M.mul(M.move(-1.52, -.25 , -.10 + .03 * Math.sin(t * 1.3) * calm), M.id())], on: [true, true, true, true, true, !portrait],
      cam: { p: [0, -near_, portrait ? -.02 : 0], tan, focus: near_ + Math.min(y, 9) - .05, lens: .085 }, sun: [portrait ? .16 + .10 * up : .14 + .12 * up, .34 + .86 * up], bulbs: [], sparks: [], lamps: [{ at: M.at(T, [0, 0, -1.05]), r: .06, rgb: [1, .66, .30], watt: 10 * S * (1 + .25 * Math.sin(t * 13)) }],
      quads: [softBox([-4.4, -6.6, 5.4], [0, 0, -.2], 2.2, 2.2, 1120 + 260 * up, [1, .95, .87]), softBox([3.4, 4.4, -2.2], [0, 0, 0], 3.4, 2.2, 260 * (.25 + .75 * up), [1, .70, .46]), softBox([5.6, -5, 1.0], [0, 0, -.3], 3, 5, 150, [.70, .84, 1]), softBox([0, -12, 3], [0, 0, 0], 12, 5, 150, [1, .98, .96])],
    };
  };
  const vTop = RZ - .120, vLow = RZ - BH + (portrait ? .400 : .330);
  return {
    fps: FPS, frames: N, shutter: .44 / FPS, bounces: 6, pearl: 0, shapes: [ship, satin, new Shape(), near, far, side], live: [{ obj: 2, make: banner }], copies: 4, room: 12000, pose,
    print: { closed: [3, [-.74, -1.40, .74, -2.02, -1.545], 1, (t) => portrait && t < .95], settled: [2, [-BW / 2 + .105, vTop, BW / 2 - .105, vLow, -.0270], 1, (t) => down(t) > .985], caption: [2, [-BW / 2 + .13, vLow - .035, BW / 2 - .13, RZ - BH + .090, -.0270], 1, (t) => down(t) > .985], aside: [5, [-.86, .50, .86, -.46, -.66], 1, () => !portrait] },
    look: { inks, ribbon: L.satin }, bulb: { rgb: [1, 1, 1], gain: 0, r: .01 },
    sky: { zenith: V.mul(L.sky[0], .72), horizon: V.mul(L.sky[1], .62), ground: V.mul(L.sky[2], .56) }, back: { at: [0, 0], width: 20, far: 14, blur: .4, gain: 1, lift: 1, tint: [1, 1, 1], bokeh: 1, paint: L.sky, glow: L.light, glowAt: [0, .3, portrait ? .26 : .40, portrait ? .22 : .30] },
    grade: { vivid: true, exposure: .95, contrast: 1.10, saturation: 1.08, vignette: .10, bloom: .07, spread: .60, warm: [1, 1, 1], keep: 9 },
  };
}
hotair.pictures = { paper: 'grain' };
SCENES.hotair = hotair;
