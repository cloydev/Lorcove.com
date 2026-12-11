// Laying flat things onto paper that turns in space. A face is four corners in picture shares:
// [x, y of the top left, top right, bottom right, bottom left], 0…1, y down.

/** matrix3d that lays a w×h box onto four points (px from its own corner). */
export function quadMatrix(w, hh, [x0, y0, x1, y1, x2, y2, x3, y3]) {
  const ax = x1 - x2, bx = x3 - x2, cx = x0 - x1 + x2 - x3, ay = y1 - y2, by = y3 - y2, cy = y0 - y1 + y2 - y3, det = ax * by - bx * ay || 1e-9, g = (cx * by - bx * cy) / det, k = (ax * cy - cx * ay) / det, n = (v) => +v.toFixed(7);
  return `matrix3d(${[(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + k * x3) / hh, (y3 - y0 + k * y3) / hh, 0, k / hh, 0, 0, 1, 0, x0, y0, 0, 1].map(n).join(',')})`;
}

/** Where a point of a face (0…1 across, 0…1 down) lies in the picture. */
export function onFace([x0, y0, x1, y1, x2, y2, x3, y3]) {
  const a = x1 - x2, b = x3 - x2, c = x0 - x1 + x2 - x3, d = y1 - y2, e = y3 - y2, f = y0 - y1 + y2 - y3, det = a * e - b * d || 1e-9, g = (c * e - b * f) / det, k = (a * f - c * d) / det;
  return (u, v) => { const w = g * u + k * v + 1; return [((x1 - x0 + g * x1) * u + (x3 - x0 + k * x3) * v + x0) / w, ((y1 - y0 + g * y1) * u + (y3 - y0 + k * y3) * v + y0) / w]; };
}

/** The same face standing straight: same middle, same sides. [left, top, width, height] in px. Mirrors Templates::straight(). */
export function straight(q, W, H) {
  const x = (i) => q[i * 2] * W, y = (i) => q[i * 2 + 1] * H, w = Math.hypot(x(1) - x(0), y(1) - y(0)), hh = Math.hypot(x(3) - x(0), y(3) - y(0)), cx = (x(0) + x(1) + x(2) + x(3)) / 4, cy = (y(0) + y(1) + y(2) + y(3)) / 4;
  return [cx - w / 2, cy - hh / 2, w, hh];
}
/** Shows only what is above an edge (an envelope's mouth, from left to right), so words rise out from behind it with their card. */
export const under = (e) => `polygon(0 0, 100% 0, 100% ${e[e.length - 1] * 100}%${Array.from({ length: e.length / 2 }, (_, i) => { const k = e.length - 2 - i * 2; return `, ${(e[k] * 100).toFixed(1)}% ${(e[k + 1] * 100).toFixed(1)}%`; }).join('')}, 0 ${e[1] * 100}%)`;
export const isStraight = (q) => Math.abs(q[1] - q[3]) + Math.abs(q[0] - q[6]) < 0.002;
