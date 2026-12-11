// Lorcove 3D films: things several scenes use.
/* ── flowers and leaves, shared by other scenes ── */
/** One petal in its own frame: grows along +X, the flower's face is -Y. */
const petal = (len, wide, lift, cup, curl) => (u, v) => {
  const w = v - .5, a = u < .52 ? .30 + .70 * smooth(0, .52, u) : Math.sqrt(Math.max(0, 1 - ((u - .52) / .48) ** 2.4)), z = w * wide * 2 * a, rr = u * len, up = rr * Math.sin(lift) - curl * len * u ** 3;
  return [rr * Math.cos(lift) + .012 * len * Math.sin(v * 9), -(up + cup * (z * z) / wide - .006 * Math.sin(u * 5 + v * 7)), z];
};
function sampaguita(g, at, size, r, { open = 1, id = 0 } = {}) {
  const from = g.t.length, rows = [[6, .182, .064, .13, .42, .10], [5, .118, .048, .62, .70, .04], [3, .066, .030, 1.12, .9, 0]];
  rows.forEach(([n, len, wide, lift, cup, curl], row) => { for (let i = 0; i < n; i++) { const f = g.t.length; g.sheet(petal(len * r(.93, 1.07), wide * r(.92, 1.1), (lift + r(-.08, .08)) * (2 - open), cup, curl * r(.7, 1.3)), 11, 9, MAT.PETAL, { id: id + row * 10 + i }); g.place(M.turn(r(-5, 5), 360 * (i + row * .5) / n + r(-7, 7), 0), f); g.place(M.move(0, -.006 * row, 0), f); } });
  g.ball([0, -.020, 0], .015, MAT.STEM, { seg: 10 }); g.place(M.mul(at, [size, 0, 0, 0, 0, size, 0, 0, 0, 0, size, 0]), from); for (let i = from; i < g.t.length; i++) for (let k = 9; k < 18; k += 3) { const n = V.unit(g.t[i].slice(k, k + 3)); for (let j = 0; j < 3; j++) g.t[i][k + j] = n[j]; }
}
function bud(g, at, size, r) { // a closed flower, longer than wide, with a green cup
  const from = g.t.length; g.sheet((u, v) => { const a = 2 * Math.PI * v, rr = .030 * Math.sin(Math.PI * Math.min(1, .10 + .90 * u)) ** .7 * (1 + .10 * Math.sin(a * 3 + u * 7)); return [.115 * u, rr * Math.sin(a), rr * Math.cos(a)]; }, 12, 14, MAT.PETAL, { loopV: true, id: Math.floor(r(0, 90)) });
  g.sheet((u, v) => { const a = 2 * Math.PI * v, rr = .013 + .010 * u; return [-.016 + .034 * u + .006 * Math.sin(a * 5), rr * Math.sin(a), rr * Math.cos(a)]; }, 4, 12, MAT.STEM, { loopV: true }); g.place(M.mul(at, [size, 0, 0, 0, 0, size, 0, 0, 0, 0, size, 0]), from);
}
function leaf(g, at, len, wide, bend, id = 0) {
  const from = g.t.length; g.sheet((u, v) => { const w = v - .5, a = Math.sin(Math.PI * Math.min(1, u * .96 + .02) ** .80) ** .85 * (1 - .25 * u); return [u * len, -(Math.sin(u * 2.2) * bend * len + Math.abs(w) * a * wide * .30 + .010 * Math.sin(u * 13 + w * 5) * a), w * wide * a]; }, 22, 10, MAT.LEAF, { id }); g.place(at, from);
}
/** The highest point of the cloth under something that starts at (x, z), so nothing sinks into a fold. */
const topOf = (fold, x, z, spin, len) => { let y = 9; for (let i = 0; i <= 10; i++) for (const s of [-.35, 0, .35]) { const c = Math.cos(rad(spin)), n = Math.sin(rad(spin)), u = len * i / 10; y = Math.min(y, fold(x + c * u - n * s * len * .5, z + n * u + c * s * len * .5)); } return y; };
/** A matrix that puts something at (x, y, z) on the table, turned in the plane of the picture, then tipped. */
const lay = (x, y, z, spin = 0, tipX = 0, tipZ = 0) => M.mul(M.move(x, y, z), M.mul(M.turn(0, -spin, 0), M.turn(tipX, 0, tipZ)));


/* ── fabric and stars ── */
/** A smooth line through points. */
const spline = (pts, per = 16) => { const o = [], P = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))]; for (let i = 0; i + 1 < pts.length; i++) for (let j = 0; j < per; j++) { const t = j / per, [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)]; o.push([0, 1, 2].map((k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3))); } o.push(P(pts.length - 1)); return o; };
/** A long piece of sheer silk along a line: it turns as it flows, and its middle hangs in soft folds. */
function silk(g, pts, width, id, { from = 0, to = 160, fold = .10, waves = 2.2, phase = 0, nv = 26 } = {}) {
  const line = spline(pts, 26), n = line.length - 1, W = typeof width === 'function' ? width : () => width;
  g.sheet((u, v) => {
    const i = Math.min(n - 1, Math.floor(u * n)), f = u * n - i, p = V.lerp(line[i], line[i + 1], f), d = V.unit(V.sub(line[Math.min(n, i + 2)], line[Math.max(0, i - 1)])), a = rad(from + (to - from) * (u + .10 * Math.sin(u * 7 + phase))), s = V.unit(V.cross(d, [0, 1, 0])), q = V.cross(s, d), w = v - .5;
    const side = V.add(V.mul(s, Math.cos(a)), V.mul(q, Math.sin(a))), out = V.cross(d, side), b = fold * (Math.cos(w * 6.283 * waves + phase + u * 5) * (.4 + .6 * (1 - 4 * w * w)) + .5 * Math.sin(w * 9 - u * 8 + phase)); return V.add(p, V.add(V.mul(side, w * W(u)), V.mul(out, b)));
  }, n, nv, MAT.SILK, { id });
}
/** A four-pointed star, cut like a stone. */
function sparkle(g, at, R, mat, id, thick = .16) { const p = (i) => { const a = i * Math.PI / 4, d = i % 2 ? R * .17 : R * (i % 4 ? .72 : 1); return [d * Math.sin(a), 0, d * Math.cos(a)]; }, from = g.t.length; for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const a = [0, s * R * thick, 0], b = p(i), c = p(i + 1), n = V.unit(V.cross(V.sub(b, a), V.sub(c, a))), m = n[1] * s < 0 ? V.mul(n, -1) : n; g.tri(a, b, c, m, m, m, [0, 0], [1, 0], [0, 1], mat, id); } g.place(at, from); }

/** One pine twig in the plane of the picture: where it starts, its angle in degrees, its length. */
function pineTwig(g, x, y, z, a, l, r, n = 44) {
  const c = Math.cos(rad(a)), s = Math.sin(rad(a)); g.wire([[x, y, z], [x + c * l * .5, y - .04, z + s * l * .5], [x + c * l, y, z + s * l - .05 * l]], (k) => .010 - .006 * k, MAT.STEM, { sides: 6 });
  for (let j = 0; j < n; j++) { const u = .06 + j / n * .94, px = x + c * l * u, pz = z + s * l * u - .05 * l * u * u, o = j % 2 ? 1 : -1, b = rad(a) + o * (.62 + r(-.16, .16)) * (1 - .45 * u), q = (.200 - .09 * u) * r(.85, 1.1), t = r(-1, .5) * .07; g.wire([[px, y - .02, pz], [px + Math.cos(b) * q, y - .02 + t, pz + Math.sin(b) * q]], (k) => .0066 * (1 - .75 * k), MAT.LEAF, { sides: 5, id: 4 + j % 9 }); }
}
/** A five-pointed star lantern, its front facing -Y: panes between thin brass edges, as deep as it looks. */
function starLantern(g, at, R, { pane = 0, deep = .34, wire = .010, tail = true } = {}) {
  const from = g.t.length, P = (i) => { const a = i * Math.PI / 5, d = i % 2 ? R * .42 : R; return [d * Math.sin(a), 0, d * Math.cos(a)]; };
  for (const s of [-1, 1]) { const top = [0, s * R * deep, 0]; for (let i = 0; i < 10; i++) { const a = P(i), b = P(i + 1); g.flat(s < 0 ? [top, b, a] : [top, a, b], MAT.PANE, pane + i % 2); if (s < 0) { g.wire([top, a], wire * .7, MAT.BRASS, { sides: 6 }); } } }
  g.wire(Array.from({ length: 10 }, (_, i) => P(i)), wire, MAT.BRASS, { sides: 8, loop: true }); for (let i = 0; i < 10; i += 2) g.ball(P(i), wire * 2, MAT.BRASS, { seg: 12 });
  if (tail) for (const i of [4, 6]) { const p = P(i); for (let k = 0; k < 9; k++) { const q = (k - 4) * .012 * R * 3; g.wire([[p[0], 0, p[2]], [p[0] + q, .01, p[2] - R * .16], [p[0] + q * 1.4, 0, p[2] - R * .52 - Math.abs(k % 3) * .02]], .0042, MAT.CORD, { sides: 4 }); } g.ball([p[0], 0, p[2] - R * .03], R * .05, MAT.BRASS, { seg: 12 }); }
  g.wire([[0, 0, R], [0, 0, R + 3]], .0045, MAT.CORD, { sides: 5 }); g.place(at, from);
}
/** Turned wood or metal standing upright: prof is a list of [height, radius]. */
function spindle(g, at, prof, mat, id = 0, seg = 28) { const from = g.t.length, l = spline(prof.map(([z, q]) => [z, q, 0]), 6), n = l.length - 1; g.sheet((u, v) => { const [z, q] = l[Math.round(u * n)], a = 2 * Math.PI * v, k = Math.max(0, q); return [k * Math.cos(a), k * Math.sin(a), z]; }, n, seg, mat, { loopV: true, id }); g.place(M.move(...at), from); }
/* ── made things ── */
/** A soft, puffed heart, its front facing -Y, R from its middle to its side. */
function puffHeart(g, at, R, mat, id = 0, thick = .44) { const from = g.t.length; g.sheet((u, v) => { const a = 2 * Math.PI * v, q = Math.PI * u, s = Math.sin(q) ** .72, x = 16 * Math.sin(a) ** 3, z = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2; return [x / 16 * R * s, -Math.cos(q) * R * thick, (z * s - 2) / 16 * R + .12 * R]; }, 26, 56, mat, { loopV: true, id, flip: true }); g.place(at, from); }
/** Turned on a lathe: prof is a list of [radius, y], turned round the line that points at the viewer. */
function lathe(g, prof, mat, id = 0, { seg = 72, flip = false, at = [0, 0, 0] } = {}) { const n = prof.length - 1; g.sheet((u, v) => { const i = Math.min(n, Math.round(u * n)), [r, y] = prof[i], a = 2 * Math.PI * v; return [at[0] + r * Math.cos(a), at[1] + y, at[2] + r * Math.sin(a)]; }, n, seg, mat, { loopV: true, id, flip }); }
/** A profile with a soft bevel at every corner, for lathe(). */
const soften = (pts, e = .02) => { const o = [pts[0]]; for (let i = 1; i + 1 < pts.length; i++) { const p = pts[i], d = (q) => { const v = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...v) || 1, k = Math.min(e, l * .45) / l; return [p[0] + v[0] * k, p[1] + v[1] * k]; }, a = d(pts[i - 1]), b = d(pts[i + 1]); for (let j = 0; j <= 4; j++) { const t = j / 4, u = 1 - t; o.push([u * u * a[0] + 2 * u * t * p[0] + t * t * b[0], u * u * a[1] + 2 * u * t * p[1] + t * t * b[1]]); } } o.push(pts[pts.length - 1]); return o; };
/** A plate with a rounded outline and softly rounded edges, centred on 0, its front facing -Y. */
function plate(g, w, h, R, t, e, mat, id) {
  const out = []; for (const [sx, sz, a0] of [[1, 1, 90], [1, -1, 0], [-1, -1, -90], [-1, 1, 180]]) for (let i = 0; i <= 10; i++) { const a = rad(a0 - i * 9); out.push([sx * (w / 2 - R), sz * (h / 2 - R), Math.cos(a), Math.sin(a)]); }
  const ring = (inset, y) => out.map(([x, z, c, s]) => [x + c * (R - inset), y, z + s * (R - inset)]), prof = []; for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; prof.push([e * (1 - Math.sin(a)), -t / 2 + e * (1 - Math.cos(a)), Math.sin(a), -Math.cos(a)]); } for (let i = 5; i >= 0; i--) { const p = prof[i]; prof.push([p[0], -p[1], p[2], -p[3]]); }
  const R3 = prof.map(([i, y]) => ring(i, y)), n = out.length; for (let k = 0; k + 1 < prof.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, N = (q, m) => V.unit([out[m][2] * prof[q][2], prof[q][3], out[m][3] * prof[q][2]]), a = R3[k][i], b = R3[k][j], c = R3[k + 1][j], d = R3[k + 1][i]; g.tri(a, b, c, N(k, i), N(k, j), N(k + 1, j), [0, 0], [1, 0], [1, 1], mat, id); g.tri(a, c, d, N(k, i), N(k + 1, j), N(k + 1, i), [0, 0], [1, 1], [0, 1], mat, id); }
  for (const [k, s] of [[0, -1], [prof.length - 1, 1]]) { const m = [0, s * t / 2, 0], nn = [0, s, 0]; for (let i = 0; i < n; i++) g.tri(m, R3[k][i], R3[k][(i + 1) % n], nn, nn, nn, [0, 0], [1, 0], [0, 1], mat, id); }
}
/** A block with softly rounded edges: centre, half sizes, edge radius. Its uv runs along the longer side first, as wood grain does. */
function brick(g, c, half, r, mat, id = 0) {
  const steps = (h) => [-h, -h + r * .12, -h + r * .42, -h + r, -h * .34, h * .34, h - r, h - r * .42, h - r * .12, h], place = (p) => { const q = p.map((v, i) => Math.max(-half[i] + r, Math.min(half[i] - r, v))), n = V.unit(V.sub(p, q)); return [V.add(c, V.add(q, V.mul(n, r))), n]; };
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
    const [u, v] = [(ax + 1) % 3, (ax + 2) % 3], U = steps(half[u]), W = steps(half[v]), at = (i, j) => { const p = [0, 0, 0]; p[ax] = s * half[ax]; p[u] = U[i]; p[v] = W[j]; return place(p); };
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const [a, b, d, e] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], uv = [[U[i], W[j]], [U[i + 1], W[j]], [U[i + 1], W[j + 1]], [U[i], W[j + 1]]].map((q) => (half[v] > half[u] ? [q[1], q[0]] : q)); g.tri(a[0], b[0], d[0], a[1], b[1], d[1], uv[0], uv[1], uv[2], mat, id); g.tri(a[0], d[0], e[0], a[1], d[1], e[1], uv[0], uv[2], uv[3], mat, id); }
  }
}
/** A card with round corners, its top edge at z = 0, its front facing -Y. bend(x, z) gives it a little life. */
function roundCard(g, w, h, r, thick, mat, id, bend = () => 0, { nx = 48, nz = 60 } = {}) {
  const X = w / 2, at = (s) => (u, v) => { // squeeze the sheet's grid into the rounded outline
    let x = (u - .5) * w, z = -v * h; const cx = Math.max(0, Math.abs(x) - (X - r)), cz = Math.max(0, r + z, -z - (h - r)); if (cx > 0 && cz > 0) { const m = Math.max(cx, cz) / Math.hypot(cx, cz); x -= Math.sign(x) * cx * (1 - m); z += (z > -h / 2 ? -1 : 1) * cz * (1 - m); }
    const e = Math.min(u, 1 - u, v, 1 - v) === 0 ? .55 : 1; return [x, bend(x, z) + s * thick / 2 * e, z];
  };
  for (const s of [-1, 1]) g.sheet(at(s), nx, nz, mat, { id });
  const f = at(-1), b = at(1), N = 2 * (nx + nz), edge = (k) => { k = ((k % N) + N) % N; return k < nx ? [k / nx, 0] : k < nx + nz ? [1, (k - nx) / nz] : k < 2 * nx + nz ? [1 - (k - nx - nz) / nx, 1] : [0, 1 - (k - 2 * nx - nz) / nz]; };
  g.sheet((u, v) => { const e = edge(Math.round(u * N)), p = f(...e), q = b(...e); return V.lerp(p, q, v); }, N, 1, mat, { loopU: true, id });
}
/** A line of foil or ink on a flat face at height y: points in (x, z), half width w, facing -Y. */
function inlay(g, pts, w, y, mat, id = 0, loop = true) {
  const n = pts.length, at = (i) => pts[loop ? (i + n) % n : Math.max(0, Math.min(n - 1, i))], Y = typeof y === 'function' ? y : () => y, rail = [], nn = [0, -1, 0];
  for (let i = 0; i < n; i++) { const a = at(i - 1), p = at(i), b = at(i + 1), d1 = V.unit([p[0] - a[0], p[1] - a[1], 0]), d2 = V.unit([b[0] - p[0], b[1] - p[1], 0]), q1 = d1[0] || d1[1] ? d1 : d2, q2 = d2[0] || d2[1] ? d2 : d1, m = [-(q1[1] + q2[1]), q1[0] + q2[0]], k = w / Math.max(.35, (m[0] * -q1[1] + m[1] * q1[0])); rail.push([-1, 1].map((s) => { const x = p[0] + s * m[0] * k, z = p[1] + s * m[1] * k; return [x, Y(x, z), z]; })); }
  for (let i = 0; i < (loop ? n : n - 1); i++) { const [a, b] = rail[i], [c, d] = rail[(i + 1) % n]; g.tri(a, b, d, nn, nn, nn, [0, 0], [0, 1], [1, 1], mat, id); g.tri(a, d, c, nn, nn, nn, [0, 0], [1, 1], [1, 0], mat, id); }
}
/** The outline of a rounded rectangle, (x, z) points, centred on x with its top at z = top. */
const roundRect = (w, h, r, top = 0, step = .05) => { const X = w / 2, p = [], corner = (cx, cz, a0) => { for (let i = 0; i <= 8; i++) { const a = rad(a0 - i * 90 / 8); p.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); } }, run = (a, b) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let i = 1; i < n; i++) p.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); }; corner(X - r, top - r, 90); run([X, top - r], [X, top - h + r]); corner(X - r, top - h + r, 0); run([X - r, top - h], [-X + r, top - h]); corner(-X + r, top - h + r, -90); run([-X, top - h + r], [-X, top - r]); corner(-X + r, top - r, 180); run([-X + r, top], [X - r, top]); return p; };
/** A tied satin bow facing -Y: reach of each loop, ribbon width, length of the tails. */
function satinBow(g, E, RW, L, { tails = true, spread = .30 } = {}) {
  const k = E / .70, strip = (fn, nu, nv) => g.sheet((u, v) => fn(u, v - .5), nu, nv, MAT.SATIN);
  for (const s of [-1, 1]) {
    strip((u, w) => { const q = 2 * Math.PI * u, out = (1 - Math.cos(q)) / 2, front = Math.sin(q), wd = RW * (.34 + .66 * out ** .7), f = (1 - out) ** .6, puff = .185 * k * (.26 + .74 * out ** .75), tip = .66 * smooth(0, .40, out), y0 = -puff * front - (.020 * Math.cos(w * 17 + .6) + .011 * Math.sin(w * 31 + 2 + s)) * k * f * Math.min(1, out * 6 + .2), zw = w * wd * (1 + .06 * front) + .012 * k * Math.sin(q * 2 + s) * out;
      return [s * (.030 * k + E * out ** .84 - .030 * k * (2 * w) ** 2 * out), -.040 * k - puff * .98 * smooth(0, .3, out) - .05 * k * out + y0 * Math.cos(tip) - zw * Math.sin(tip), y0 * Math.sin(tip) + zw * Math.cos(tip) + .135 * k * out - .020 * k * out]; }, 90, 24);
    if (tails) strip((u, w) => { const wd = RW * (.36 + .64 * smooth(0, .30, u)), cut = .11 * k * (w * s + .5) * smooth(.86, 1, u), d = u * L; return [s * (.020 * k + spread * u ** 1.25) + w * wd * .97 + .030 * k * Math.sin(d * 5 + s) * smooth(.05, .35, u), -.030 * k - .030 * k * Math.sin(d * 6 + s) ** 2 * smooth(.08, .4, u) - .014 * k * Math.cos(w * 4 + d * 3), -.030 * k - d - cut + s * w * .06 * u - w * s * .16 * k]; }, 50, 16);
  }
  strip((u, w) => { const q = 2 * Math.PI * u, crease = k * (.0085 * Math.sin(w * 26 + Math.sin(q) * 1.5) + .005 * Math.sin(w * 47 + q * 2)), rr = .066 * k * (1 - .35 * (2 * w) ** 4) + crease; return [.070 * k * Math.cos(q + .25 * w) * (1 - .16 * (1 - (2 * w) ** 2)), -.070 * k - rr * Math.sin(q), k * (w * .205 + .022 * Math.sin(q + .5) * w + .010 * Math.cos(q))]; }, 50, 26);
}
/** A latex balloon hanging from its own string point at 0: the knot is at z = 0, the balloon above it. */
function balloon(g, size, id, { string = 2.2, lean = .1 } = {}) {
  g.sheet((u, v) => { const a = 2 * Math.PI * v, t = Math.PI * u, z = size * (1.16 - 1.16 * Math.cos(t)) * .98 + .02 * size, rr = size * Math.sin(t) * (1 - .20 * Math.cos(t) * (Math.cos(t) > 0 ? 1.25 : .15)); return [rr * Math.cos(a), rr * Math.sin(a), z]; }, 40, 48, MAT.GLOSS, { loopV: true, id });
  g.sheet((u, v) => { const a = 2 * Math.PI * v, rr = size * (.030 + .060 * (1 - u) ** 2 + .008 * Math.sin(a * 5)); return [rr * Math.cos(a), rr * Math.sin(a), size * (-.055 + .085 * u)]; }, 5, 20, MAT.GLOSS, { loopV: true, id });
  if (string) g.wire(Array.from({ length: 30 }, (_, i) => { const k = i / 29; return [lean * Math.sin(k * 3.1) * k, .03 * Math.sin(k * 5), -size * .04 - string * k]; }), .0042, MAT.CORD, { sides: 5 });
}
