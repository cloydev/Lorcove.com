// Midnight Bay: a paper lantern floats on a quiet bay under the moon. Its candle is lit, it turns from its cover side to
// the greeting, and fireworks open over the hills and in the water. Both paper sides carry live text.
const BAY_LOOKS = { // the lantern's paper, the fireworks, the tint of the night, the silk
  violet: [[1, .80, .53], [[1, .60, .16], [1, .26, .42], [.52, .42, 1], [.30, .80, 1], [1, .84, .52]], [1.02, .70, 1.42], [.42, .30, .86]],
  midnight: [[1, .80, .53], [[1, .60, .16], [1, .30, .24], [.34, .56, 1], [.36, .92, .52], [1, .84, .52]], [.86, .94, 1.12], [.22, .34, .72]],
  rose: [[1, .76, .60], [[1, .60, .16], [1, .30, .50], [1, .46, .72], [.72, .52, 1], [1, .84, .52]], [1.32, .70, 1.06], [.86, .34, .56]],
  jade: [[1, .82, .52], [[1, .60, .16], [.30, .92, .62], [.34, .74, 1], [1, .40, .30], [1, .84, .52]], [.56, 1.06, 1.06], [.14, .54, .50]],
};

function bay({ look = 'violet', aspect = 'portrait' } = {}) {
  const portrait = aspect === 'portrait', r = dice(41), [washi, glows, night, veil] = BAY_LOOKS[look], cloth = [new Shape(), new Shape()], SEA = -1.62, N = 108, FPS = 30;
  const sea = new Shape(), lamp = new Shape(), others = new Shape(), petals = new Shape();

  /* ── the water: one flat sheet, its waves are in the material ── */
  for (const [y0, y1, w0, w1] of [[-9.5, 4, 9, 14], [4, 30, 14, 50], [30, 260, 50, 420]]) { const n = [0, 0, 1], q = [[-w0, y0, SEA], [w0, y0, SEA], [w1, y1, SEA], [-w1, y1, SEA]]; sea.tri(q[0], q[1], q[2], n, n, n, [0, 0], [1, 0], [1, 1], MAT.WATER); sea.tri(q[0], q[2], q[3], n, n, n, [0, 0], [1, 1], [0, 1], MAT.WATER); }

  /* ── the lantern, its origin on the waterline in the middle ── */
  const W = 1.58, H = 1.60, P = .050, z0 = .10, plank = (c, h, id) => brick(lamp, c, h, .006, MAT.WOOD, id);
  for (const a of [-1, 1]) for (const b of [-1, 1]) plank([a * (W / 2 - P / 2), b * (W / 2 - P / 2), z0 + H / 2], [P / 2, P / 2, H / 2], 3 + a + b * 2);
  for (const s of [-1, 1]) for (const z of [z0 + P * .42, z0 + H - P * .42]) { plank([0, s * (W / 2 - P / 2), z], [W / 2 - P, P * .40, P * .42], 9 + s + z); plank([s * (W / 2 - P / 2), 0, z], [P * .40, W / 2 - P, P * .42], 14 + s + z); }
  for (const s of [-1, 1]) for (const t of [-1, 1]) plank([s * (W / 2 - P / 2), t * (W / 2 - P / 2), z0 + H + .012], [P * .62, P * .62, .012], 20 + s + t); // little caps on the posts
  for (const s of [-1, 1]) plank([0, s * .26, z0 + H + .016], [W / 2 - P, .020, .016], 50 + s); // two bars and a rope to carry it by
  lamp.wire(Array.from({ length: 34 }, (_, i) => { const a = Math.PI * i / 33; return [.30 * Math.cos(a), .012 * Math.sin(a * 6), z0 + H + .03 + .205 * Math.sin(a)]; }), .0135, MAT.CORD, { sides: 10 }); for (const s of [-1, 1]) lamp.ball([s * .30, 0, z0 + H + .03], .026, MAT.CORD);
  const B = .98; for (let i = 0; i < 5; i++) plank([0, -B + (i + .5) * B * .4, .032], [B, B * .196, .034], 30 + i); for (const s of [-1, 1]) plank([s * .62, 0, -.018], [.05, B * .97, .024], 40 + s); // the raft
  const PW = W - 2 * P, PH = H - P * 1.6, inset = W / 2 - P * .62, sheetAt = (turn) => { const f = lamp.t.length; lamp.sheet((u, v) => { const x = (u - .5) * (PW + .012), z = z0 + P * .8 + v * PH, b = .006 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) + .0025 * noise3(x * 5, z * 5, turn); return [x, -inset - b, z]; }, 26, 26, MAT.WASHI, { id: 0 }); lamp.place(M.turn(0, 0, turn), f); }; [0, 90, 180, 270].forEach(sheetAt);
  const LAT = .118, zc = z0 + P * .8 + PH / 2; // thin wooden strips make small windows along the edge of every side, and leave the middle for the words
  for (const turn of [0, 90, 180, 270]) { const f = lamp.t.length, y = -inset - .016; for (const s of [-1, 1]) { brick(lamp, [s * (PW / 2 - LAT), y, zc], [.0085, .009, PH / 2], .003, MAT.WOOD, 60 + s); brick(lamp, [0, y - .001, zc + s * (PH / 2 - LAT)], [PW / 2, .009, .0085], .003, MAT.WOOD, 64 + s); } lamp.place(M.turn(0, 0, turn), f); }
  for (const turn of [90, 270]) { // cut-paper waves and a moon on the other two sides
    const f = lamp.t.length, n = [0, -1, 0], y = -inset + .010; for (let k = 0; k < 3; k++) for (let i = 0; i < 60; i++) { const h = (u) => z0 + .16 + k * .13 + .035 * Math.sin(u * 15 + k * 2.1) + .016 * Math.sin(u * 31 + k), x = (u) => (u - .5) * PW, a = i / 60, b = (i + 1) / 60, lo = .045; lamp.tri([x(a), y, h(a) - lo], [x(b), y, h(b) - lo], [x(b), y, h(b)], n, n, n, [0, 0], [1, 0], [1, 1], MAT.PAPER, 1); lamp.tri([x(a), y, h(a) - lo], [x(b), y, h(b)], [x(a), y, h(a)], n, n, n, [0, 0], [1, 1], [0, 1], MAT.PAPER, 1); }
    lamp.place(M.turn(0, 0, turn), f);
  }
  lamp.ball([0, 0, .17], .105, MAT.PETAL, { seg: 26, squash: [1, 1, .62], id: 5 }); // the candle
  for (const [x, y, s, sp] of [[-.86, -.87, .78, 20], [-.66, -.90, .60, 70], [.88, -.86, .76, 140], [.86, .87, .8, 40], [-.86, .87, .8, 10], [.66, .90, .6, 80]]) sampaguita(petals, M.mul(M.move(x, y, .085), M.mul(M.turn(-90 + r(-16, 16), 0, 0), M.turn(0, sp, 0))), s, r, { id: 20 * s });
  for (const [x, y, sp] of [[-.74, -.88, 355], [.74, -.90, 175], [.70, .88, 5], [-.72, .88, 182]]) leaf(petals, M.mul(M.move(x, y, .078), M.mul(M.turn(0, 0, sp), M.turn(-90, 0, 0))), .30, .15, .10, 4);

  /* ── other lanterns, far across the water ── */
  const boats = (portrait ? [[-1.9, 9, .36], [2.6, 14, .34], [-4.2, 22, .36], [1.1, 26, .34], [5.4, 30, .36], [-1.2, 40, .4], [-8.5, 38, .4], [8.8, 46, .4]] : [[-4.6, 7, .36], [5.6, 10, .36], [-9.5, 16, .36], [11.5, 18, .36], [3.6, 24, .36], [-3.4, 26, .36], [-17, 30, .4], [18, 34, .4], [8.5, 44, .4], [-9, 46, .4]]);
  for (const [x, y, s] of boats) { others.sheet((u, v) => { const a = 2 * Math.PI * (v + .125), q = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); return [x + s * .5 * Math.cos(a) / q, y + s * .5 * Math.sin(a) / q, SEA + .05 + u * s]; }, 4, 24, MAT.EMIT, { loopV: true, id: 2 }); brick(others, [x, y, SEA + .02], [s * .62, s * .62, .025], .006, MAT.WOOD, 3); }

  /* ── silk in two corners ── */
  const X = portrait ? 1 : 2.5;
  const hi = portrait ? 0 : -.44; silk(cloth[0], [[-2.6 * X, 2.0, 1.66 + hi], [-1.35 * X, 1.6, 1.46 + hi], [-.55 * X, 1.7, 1.74 + hi], [.30 * X, 2.0, 2.2 + hi], [1.4 * X, 2.2, 2.7 + hi]], (u) => .50 + .26 * Math.sin(u * 5), 8, { from: 8, to: 190, fold: .10, phase: 2 });
  silk(cloth[1], [[2.5 * X, -.8, 1.15], [1.45 * X, -1.2, .30], [1.08 * X, -1.5, -.55], [1.30 * X, -1.9, -1.25], [2.1 * X, -2.2, -1.9]], (u) => .66 + .30 * Math.sin(u * 4 + 1), 8, { from: -14, to: 165, fold: .11, phase: 4 });

  /* ── city lights along the far shore ── */
  const sparks = [], HY = 150, hz = (z) => SEA + 1.2 + z; for (let i = 0; i < (portrait ? 46 : 120); i++) { const x = r(-1, 1) * (portrait ? 24 : 62), k = [[1, .50, .13], [1, .62, .26], [1, .38, .08], [.60, .76, 1], [1, .20, .09]][Math.floor(r(0, 5))]; sparks.push({ at: [x, HY * r(.82, 1), hz(r(.2, 1.6) * r(.2, 1))], r: .24 * r(.6, 1.3), rgb: k, gain: 1.5 * r(.4, 1.9), soft: .26, least: 1.5, t0: 0, d: 1 }); }

  /* ── fireworks: every burst is thrown from one point, slows down and falls a little ── */
  const K = 46 + 9, up = (x, z) => [x * K / 9, 46, -.55 + (z + .55) * K / 9]; // where something would be if it stood beside the lantern
  const bursts = (portrait ? [[.50, .92, .62, .58, 0], [-.40, 1.40, .92, .66, 1], [.70, 1.50, 1.18, .60, 2], [.02, 1.10, 1.42, .72, 4], [.86, .66, 1.62, .42, 3]] : [[1.62, .52, .62, .62, 0], [-1.62, .80, .92, .74, 1], [2.50, .96, 1.18, .68, 2], [-2.62, .40, 1.40, .60, 3], [1.46, 1.02, 1.62, .74, 4]]).map(([x, z, t0, size, c]) => ({ c: up(x, z), from: up(x * .82 + .06, -.50), t0, size: size * K / 9, rgb: glows[c], dirs: Array.from({ length: 110 }, (_, i) => { const a = Math.acos(1 - 2 * (i + .5) / 110), b = i * 2.399963; return [[Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)], r(.86, 1.04), r(0, 6.28)]; }) }));
  const firework = (t) => {
    const out = [], lights = []; for (const b of bursts) {
      const u = t - b.t0; if (u < 0 && u > -.46) { const k = 1 + u / .46; for (let j = 0; j < 9; j++) { const q = Math.max(0, k - j * .022), p = V.lerp(b.from, b.c, 1 - (1 - q) ** 1.7); out.push({ at: p, r: .10, rgb: [1, .78, .45], gain: 18 * (1 - j / 9) ** 2, on: smooth(0, .12, k) * (1 - .5 * k), soft: .10, least: 1 }); } }
      if (u < 0 || u > 1.85) { lights.push({ at: b.c, r: .1, rgb: b.rgb, watt: 0 }); continue; } const fade = (1 - smooth(.95, 1.85, u)), flash = Math.exp(-u * 13) * 1.3 + Math.exp(-u * 1.5);
      const at = (d, sp, w) => { const e = (1 - Math.exp(-3.3 * w)) / (1 - Math.exp(-3.3 * 1.6)); return V.add(b.c, [d[0] * sp * e * b.size, d[1] * sp * e * b.size * .4, d[2] * sp * e * b.size - .17 * b.size * w * w]); };
      for (const [d, sp, ph] of b.dirs) { const tw = u > .7 ? .55 + .45 * Math.sin(u * 46 + ph * 5) : 1; for (let j = 0; j < 22; j++) { const w = u - j * (.0075 + .0035 * Math.min(1.5, u)); if (w < .004) break; out.push({ at: at(d, sp, w), r: .115, rgb: j < 2 ? V.lerp(b.rgb, [1, .9, .75], .35) : b.rgb, gain: 11 * (1 - j / 22) ** 1.5, on: flash * fade * tw * .55, soft: .085, least: .95 }); } }
      lights.push({ at: b.c, r: b.size * .42, rgb: b.rgb, watt: 560 * Math.min(1.9, flash) * fade });
    }
    return [out, lights];
  };

  const boxes = [softBox([-4.5, 3.2, 5.2], [0, 0, -.8], 2.2, 2.2, 260, [.74, .70, 1]), softBox([2.4, -8, 2.2], [0, 0, -.9], 4, 4, 84, [.70, .80, 1]), softBox([-2.8, -7.5, .4], [0, 0, -.9], 2.4, 2.4, 56, [1, .82, .64])];

  /* ── the motion ── */
  const dist = 9, tan = (portrait ? 4.62 : 3.70) / 2 / dist, moon = portrait ? [-.66, .92] : [-2.02, .80];
  const slow = (t) => { const T = 2.5, E = 3.5; return t < T ? t : T + (E - T) * .45 * (1 - (1 - clamp01((t - T) / (E - T))) ** 2.2); }; // the water comes to rest for the last picture
  const pose = (t) => {
    const calm = 1 - smooth(2.5, 3.45, t), on = smooth(.14, .62, t), flick = 1 + calm * .07 * Math.sin(t * 31) * Math.sin(t * 13.7) + (t < .75 ? .35 * Math.sin(t * 70) * (1 - on) * on * 4 : 0), glow = Math.max(0, .10 + .90 * on * flick), push = easeOut(.1, 3.4, t, 2.2), near = dist * (1.07 - .07 * push), z = portrait ? -.56 : -.66;
    const u = Math.max(0, t - .42), a = 2.15, b = 2.30, turned = Math.exp(-a * u) * (Math.cos(b * u) + a / b * Math.sin(b * u)) * (1 - smooth(2.3, 3.35, t)), bob = calm * .020 * Math.sin(t * 2.6), L = M.mul(M.move(0, 0, SEA + .012 + bob), M.mul(M.turn(calm * 1.2 * Math.sin(t * 2.1 + .6), calm * 1.5 * Math.sin(t * 1.7), 0), M.turn(0, 0, 180 * turned)));
    const [fire, lights] = firework(t);
    return {
      place: [M.id(), L, M.id(), L, ...[0, 1].map((i) => M.mul(M.move(.05 * Math.sin(t * 1.1 + i * 2) * calm, 0, .05 * Math.sin(t * 1.4 + i) * calm), M.turn(0, (i ? 1 : -1) * 2 * (1 - smooth(0, 3.4, t)), 0)))], on: [true, true, true, true, true, true], cam: { p: [0, -near, z], tan, focus: near - W / 2 + .02, lens: .050 }, clock: slow(t),
      lamps: [{ at: M.at(L, [0, 0, .52]), r: .085, watt: 47 * glow, rgb: [1, .58, .22] }, { at: M.at(L, [0, 0, 1.02]), r: .12, watt: 13 * glow, rgb: [1, .62, .27] }], quads: boxes, bulbs: [],
      far: [...boats.map(([x, y, s]) => ({ at: [x, y, SEA + .25], r: s * .30, rgb: [1, .60, .25], watt: .62 })), ...lights, { at: [moon[0] * 23.2, 200, -.55 + (moon[1] + .55) * 23.2], r: 1.6, rgb: [.80, .88, 1], watt: 1500 }],
      sparks: [...sparks.map((s) => ({ ...s, on: .8 })), ...fire],
    };
  };

  return {
    fps: FPS, frames: N, shutter: .46 / FPS, bounces: 6, pearl: 0, shapes: [sea, lamp, others, petals, ...cloth], pose,
    print: { settled: [1, [-PW / 2 + LAT + .055, zc + PH / 2 - LAT - .055, PW / 2 - LAT - .055, zc - PH / 2 + LAT + .055, -inset - .008], 1], closed: [1, [-PW / 2 + LAT + .055, zc + PH / 2 - LAT - .055, PW / 2 - LAT - .055, zc - PH / 2 + LAT + .055, inset + .008], -1] },
    look: { inks: [[...washi, 0], [.012, .030, .085, 2], [1, .40, .10, 1.5], ...Array(5).fill([1, 1, 1, 0]), [...veil, .22]], ribbon: [.4, .1, .1] }, bulb: { rgb: [1, 1, 1], gain: 0, r: .01 },
    sky: { zenith: [.012 * night[0], .016 * night[1], .036 * night[2]], horizon: [.034 * night[0], .042 * night[1], .074 * night[2]], ground: [.004, .005, .012] },
    back: { at: portrait ? [15.2, 5.0] : [0, 5.6], width: portrait ? 66 : 74, far: 110, blur: .12, gain: .95, lift: 1, tint: night, bokeh: 1, mirror: .95 },
    grade: { exposure: 1, contrast: 1.12, saturation: 1.12, vignette: .34, bloom: .095, spread: .64, warm: [1, 1, 1], keep: 9 },
  };
}
bay.teaser = (s) => { const p = s.pose, t1 = 2.35; s.pose = (t) => { const a = p(t1), b = p(0); a.place[1] = b.place[1]; a.place[3] = b.place[3]; return a; }; };
bay.pictures = { paper: 'grain', back: 'water' };
SCENES.bay = bay;
