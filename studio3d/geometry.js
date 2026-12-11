// Lorcove 3D films: shapes made from code, and the tree that lets a ray find them quickly.
// One unit is one metre. X is right, Z is up, and the camera looks along +Y: smaller Y is nearer to the viewer.
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]), lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  unit: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};
const rad = (d) => d * Math.PI / 180;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeOut = (a, b, x, p = 3) => 1 - (1 - clamp01((x - a) / (b - a))) ** p;
/** A released pendulum: amp at the start, then a damped swing around zero. */
const pendulum = (t, start, amp, freq, damp) => { const u = t - start; return u <= 0 ? amp : amp * Math.exp(-damp * u) * Math.cos(2 * Math.PI * freq * u); };

/** Same numbers on every run, so every frame and every look has the same lantern. */
function dice(seed) { let s = seed >>> 0; return (a = 0, b = 1) => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return a + (b - a) * (((t ^ (t >>> 14)) >>> 0) / 4294967296); }; }
function noise3(x, y, z) { // smooth value noise, -1…1
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * t * (t * (t * 6 - 15) + 10), u = f(x - X), v = f(y - Y), w = f(z - Z);
  const h = (i, j, k) => { let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1; };
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h(X, Y, Z), h(X + 1, Y, Z), u), L(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), u), v), L(L(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), u), L(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), u), v), w);
}

/* ── placing things: 3×4 matrices, rows first ── */
const M = {
  id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0],
  mul: (a, b) => { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o.push(a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0)); return o; },
  move: (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z],
  /** Degrees about X, then Y, then Z. */
  turn: (x, y, z) => {
    const [a, b, c] = [x, y, z].map(rad), [sa, ca, sb, cb, sc, cc] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b), Math.sin(c), Math.cos(c)];
    return [cb * cc, sa * sb * cc - ca * sc, ca * sb * cc + sa * sc, 0, cb * sc, sa * sb * sc + ca * cc, ca * sb * sc - sa * cc, 0, -sb, sa * cb, ca * cb, 0];
  },
  at: (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]],
  dir: (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[4] * p[0] + m[5] * p[1] + m[6] * p[2], m[8] * p[0] + m[9] * p[1] + m[10] * p[2]],
  inv: (m) => { const t = [m[3], m[7], m[11]], k = 1 / (m[0] ** 2 + m[4] ** 2 + m[8] ** 2), r = [[m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]]].map((v) => V.mul(v, k)); return r.flatMap((v) => [...v, -V.dot(v, t)]); }, // turn, move and an even scale
};

/* ── shapes ── */
class Shape {
  constructor() { this.t = []; } // per triangle: 9 position, 9 normal, 6 uv, material, id
  tri(a, b, c, na, nb, nc, ua, ub, uc, mat, id = 0) { this.t.push([...a, ...b, ...c, ...na, ...nb, ...nc, ...ua, ...ub, ...uc, mat, id]); }

  /** A flat piece with straight edges. */
  flat(pts, mat, id = 0) {
    const n = V.unit(V.cross(V.sub(pts[1], pts[0]), V.sub(pts[2], pts[0])));
    for (let i = 1; i + 1 < pts.length; i++) this.tri(pts[0], pts[i], pts[i + 1], n, n, n, [0, 0], [1, 0], [0, 1], mat, id);
  }

  /** A curved sheet from a function of (u, v), both 0…1. */
  sheet(fn, nu, nv, mat, { loopU = false, loopV = false, id = 0, flip = false } = {}) {
    const P = [], N = [], iu = (i) => (loopU ? (i + nu) % nu : Math.max(0, Math.min(nu, i))), iv = (j) => (loopV ? (j + nv) % nv : Math.max(0, Math.min(nv, j)));
    for (let i = 0; i <= nu; i++) { P.push([]); for (let j = 0; j <= nv; j++) P[i].push(fn(i / nu, j / nv)); }
    for (let i = 0; i <= nu; i++) { N.push([]); for (let j = 0; j <= nv; j++) {
      const n = V.unit(V.cross(V.sub(P[iu(i + 1)][j], P[iu(i - 1)][j]), V.sub(P[i][iv(j + 1)], P[i][iv(j - 1)]))); N[i].push(flip ? V.mul(n, -1) : n);
    } }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], p = c.map(([a, b]) => P[a][b]), n = c.map(([a, b]) => N[a][b]), u = c.map(([a, b]) => [a / nu, b / nv]);
      this.tri(p[0], p[1], p[2], n[0], n[1], n[2], u[0], u[1], u[2], mat, id); this.tri(p[0], p[2], p[3], n[0], n[2], n[3], u[0], u[2], u[3], mat, id);
    }
  }

  /** Round wire along a list of points. radius may be a function of the position along it (0…1). */
  wire(pts, radius, mat, { sides = 8, loop = false, id = 0, caps = true } = {}) {
    const n = pts.length, R = typeof radius === 'function' ? radius : () => radius, segs = loop ? n : n - 1;
    const dirAt = (i) => V.unit(V.sub(pts[loop ? (i + 1) % n : Math.min(n - 1, i + 1)], pts[loop ? (i - 1 + n) % n : Math.max(0, i - 1)]));
    const rings = []; let d = dirAt(0), x = V.unit(V.cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]));
    for (let i = 0; i < n; i++) { d = dirAt(i); x = V.unit(V.sub(x, V.mul(d, V.dot(x, d)))); rings.push([pts[i], x, V.cross(d, x), R(i / (n - 1 || 1)), d]); }
    const at = (i, k) => { const [p, a, b, r] = rings[i % n], w = 2 * Math.PI * k / sides, m = V.add(V.mul(a, Math.cos(w)), V.mul(b, Math.sin(w))); return [V.add(p, V.mul(m, r)), m]; };
    for (let i = 0; i < segs; i++) for (let k = 0; k < sides; k++) {
      const [a, b, c, e] = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)], u = [[i / segs, k / sides], [(i + 1) / segs, k / sides], [(i + 1) / segs, (k + 1) / sides], [i / segs, (k + 1) / sides]];
      this.tri(a[0], b[0], c[0], a[1], b[1], c[1], u[0], u[1], u[2], mat, id); this.tri(a[0], c[0], e[0], a[1], c[1], e[1], u[0], u[2], u[3], mat, id);
    }
    if (caps && !loop) for (const i of [0, n - 1]) { const [p, , , , q] = rings[i], m = i ? q : V.mul(q, -1); for (let k = 0; k < sides; k++) this.tri(p, at(i, k)[0], at(i, k + 1)[0], m, m, m, [0, 0], [1, 0], [0, 1], mat, id); }
  }

  ball(c, r, mat, { seg = 14, id = 0, squash = [1, 1, 1] } = {}) {
    const q = Math.max(6, seg >> 1), p = (i, j) => { const a = 2 * Math.PI * i / seg, b = Math.PI * j / q, d = [Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b)]; return [[c[0] + r * d[0] * squash[0], c[1] + r * d[1] * squash[1], c[2] + r * d[2] * squash[2]], V.unit([d[0] / squash[0], d[1] / squash[1], d[2] / squash[2]]), [i / seg, j / q]]; };
    for (let i = 0; i < seg; i++) for (let j = 0; j < q; j++) {
      const [a, b, d, e] = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)];
      if (j > 0) this.tri(a[0], b[0], d[0], a[1], b[1], d[1], a[2], b[2], d[2], mat, id);
      if (j < q - 1) this.tri(a[0], d[0], e[0], a[1], d[1], e[1], a[2], d[2], e[2], mat, id);
    }
  }

  /** Moves everything made so far (since triangle number `from`). */
  place(m, from = 0) {
    for (let i = from; i < this.t.length; i++) { const t = this.t[i]; for (let k = 0; k < 3; k++) { const p = M.at(m, t.slice(k * 3, k * 3 + 3)), n = M.dir(m, t.slice(9 + k * 3, 12 + k * 3)); for (let j = 0; j < 3; j++) { t[k * 3 + j] = p[j]; t[9 + k * 3 + j] = n[j]; } } }
  }
}

/** Surface-area tree over several shapes; each keeps its own root, so each can move as a whole. The bases let a second tree sit behind a first. */
function buildTree(shapes, nodeBase = 0, triBase = 0) {
  const nodes = [], order = [], roots = [];
  for (const s of shapes) {
    if (!s.t.length) { roots.push(-999999); continue; }
    const n = s.t.length, base = order.length + triBase, idx = Array.from({ length: n }, (_, i) => i);
    const lo = s.t.map((t) => [0, 1, 2].map((k) => Math.min(t[k], t[k + 3], t[k + 6]))), hi = s.t.map((t) => [0, 1, 2].map((k) => Math.max(t[k], t[k + 3], t[k + 6]))), mid = lo.map((l, i) => [0, 1, 2].map((k) => (l[k] + hi[i][k]) / 2));
    const area = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2]; return x < 0 ? 0 : x * y + y * z + z * x; };
    const box = (from, to) => { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = from; i < to; i++) for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], lo[idx[i]][k]); b[k] = Math.max(b[k], hi[idx[i]][k]); } return [a, b]; };
    const leaf = (from, to) => -((base + from) * 8 + (to - from)) - 1;
    const build = (from, to, force) => {
      const count = to - from; if (count <= 2 && !force) return leaf(from, to);
      const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = from; i < to; i++) for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], mid[idx[i]][k]); b[k] = Math.max(b[k], mid[idx[i]][k]); }
      let best = [1e18, -1, 0]; const B = 16;
      for (let k = 0; k < 3; k++) {
        const w = b[k] - a[k]; if (w < 1e-9) continue;
        const bins = Array.from({ length: B }, () => [0, [1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]);
        for (let i = from; i < to; i++) { const q = idx[i], g = bins[Math.min(B - 1, Math.floor((mid[q][k] - a[k]) / w * B))]; g[0]++; for (let j = 0; j < 3; j++) { g[1][j] = Math.min(g[1][j], lo[q][j]); g[2][j] = Math.max(g[2][j], hi[q][j]); } }
        const right = []; let c = 0, l = [1e9, 1e9, 1e9], h = [-1e9, -1e9, -1e9];
        for (let i = B - 1; i > 0; i--) { c += bins[i][0]; l = l.map((v, j) => Math.min(v, bins[i][1][j])); h = h.map((v, j) => Math.max(v, bins[i][2][j])); right[i] = [c, area(l, h)]; }
        c = 0; l = [1e9, 1e9, 1e9]; h = [-1e9, -1e9, -1e9];
        for (let i = 0; i < B - 1; i++) { c += bins[i][0]; l = l.map((v, j) => Math.min(v, bins[i][1][j])); h = h.map((v, j) => Math.max(v, bins[i][2][j])); if (c && right[i + 1][0]) { const cost = c * area(l, h) + right[i + 1][0] * right[i + 1][1]; if (cost < best[0]) best = [cost, k, a[k] + w * (i + 1) / B]; } }
      }
      const [bl, bh] = box(from, to); if (!force && count <= 6 && best[0] + area(bl, bh) * 1.2 >= count * area(bl, bh)) return leaf(from, to);
      let m = from;
      if (best[1] >= 0) { for (let i = from; i < to; i++) if (mid[idx[i]][best[1]] < best[2]) { const x = idx[i]; idx[i] = idx[m]; idx[m++] = x; } }
      if (m === from || m === to) m = (from + to) >> 1;
      const me = nodes.length / 16; for (let i = 0; i < 16; i++) nodes.push(0);
      const L = box(from, m), R = box(m, to), l = build(from, m), r = build(m, to);
      [...L[0], l, ...L[1], 0, ...R[0], r, ...R[1], 0].forEach((v, i) => { nodes[me * 16 + i] = v; });
      return me + nodeBase;
    };
    roots.push(build(0, n, true));
    for (const i of idx) order.push(s.t[i]);
  }
  return { nodes, tris: order, roots };
}
