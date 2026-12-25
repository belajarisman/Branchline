// Synthetic thin-section chest CT, computed slice by slice from the airway tree.
import { branches, byId, branchDist, at } from './airway.js';
import { wall, wallDepth, mediastinum, diaphragm, HEART, lungDepth } from './thorax.js';
import { add, sub, mul, mad, norm, cross, dot, len, rng, clamp, smooth, perp, rotate, dist } from './vec.js';

// ---- vessels ---------------------------------------------------------------------------------
// Each peripheral bronchus gets a companion artery on the side with most room, and a vein opposite.
function buildVessels() {
  const out = [], R = rng(77), art = new Map(), vein = new Map(); const seg = (a, b, r0, r1) => out.push({ a, b, r0, r1 });
  for (const b of branches) {
    if (b.depth < 3 && !b.seg) continue;
    const m = at(b, b.length * 0.6), base = perp([0.3, 0.5, 0.81], m.t); let best = null, bd = -1;
    const near = [...(b.parent ? b.parent.children : []), ...b.children, b.parent].filter((x) => x && x !== b), ra = b.r0 * 0.92 + 0.25;
    for (let k = 0; k < 10; k++) { const o = rotate(base, m.t, (k / 10) * Math.PI * 2), q = mad(m.p, o, b.r0 * 1.3 + ra + 0.5); let d = 1e9; for (const n of near) d = Math.min(d, branchDist(n, ...q).d); if (d > bd) { bd = d; best = o; } }
    const off = b.r0 * 1.28 + ra + 0.45, P = b.pts.map((p) => mad(p, best, off)), pa = b.parent && art.get(b.parent.id);
    if (pa) seg(pa.end, P[1], pa.r, ra); for (let i = pa ? 2 : 1; i < P.length; i++) seg(P[i - 1], P[i], ra, ra * 0.96); art.set(b.id, { end: P[P.length - 1], r: ra * 0.96 });
    if (b.depth > 3) { const rv = b.r0 * 0.72 + 0.2, vo = b.r0 * 1.4 + 3.4 + rv, Q = b.pts.map((p) => mad(p, best, -vo)), pv = vein.get(b.parent.id);
      if (pv) seg(pv.end, Q[1], pv.r, rv); for (let i = pv ? 2 : 1; i < Q.length; i++) seg(Q[i - 1], Q[i], rv, rv * 0.95); vein.set(b.id, { end: Q[Q.length - 1], r: rv * 0.95 }); }
    if (!b.children.length) for (let k = 0; k < 3; k++) { const e = b.pts[b.pts.length - 1], d = norm(add(at(b, b.length).t, [R() - 0.5, R() - 0.5, R() - 0.5].map((v) => v * 1.7))), s = k ? mad(e, best, k === 1 ? off : -off) : e, q = mad(s, d, 11 + R() * 9); if (lungDepth(...q) > 1) seg(s, q, 0.62, 0.3); }
  }
  // central pulmonary arteries, veins and great vessels
  const S = (pts, r) => { for (let i = 1; i < pts.length; i++) out.push({ a: pts[i - 1], b: pts[i], r0: r, r1: r, big: 1 }); };
  S([[6, -52, -34], [14, -40, -16], [26, -24, -8]], 12); S([[26, -24, -8], [44, 2, -10], [46, 26, -30], [44, 34, -58]], 9.5); S([[14, -34, -20], [-14, -18, -24], [-34, -12, -28], [-38, 4, -48], [-34, 16, -66]], 8.5);
  S([[-20, -44, -62], [-16, -42, -10], [-6, -34, 22], [8, -8, 34], [22, 22, 26], [26, 38, 4], [25, 38, -130]], 11.5); S([[-28, -34, -60], [-27, -34, 62]], 7.5);
  S([[-14, -32, 36], [-20, -20, 88]], 5.5); S([[8, -14, 40], [12, -6, 96]], 4.2); S([[-2, 26, 100], [-1, 28, -110]], 5);
  S([[-52, -6, -58], [-24, -14, -62]], 6.5); S([[52, 4, -56], [26, -10, -60]], 6.5);
  return out;
}
export const VESSELS = buildVessels();
for (const v of VESSELS) { const r = Math.max(v.r0, v.r1) + 1; v.z0 = Math.min(v.a[2], v.b[2]) - r; v.z1 = Math.max(v.a[2], v.b[2]) + r; }

// tiling noise
const NS = 128, NT = new Float32Array(NS * NS); { const R = rng(5); for (let i = 0; i < NT.length; i++) NT[i] = R() + R() - 1; for (let p = 0; p < 1; p++) { const c = NT.slice(); for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) { let s = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) s += c[((y + j) & 127) * NS + ((x + i) & 127)]; NT[y * NS + x] = s / 4.2; } } }

/** Tissue density of everything except airways, vessels and the lesion. */
export function base(x, y, z) {
  const ax = Math.abs(x), oa = 166, ob = 110, q = Math.pow(ax / oa, 2.5) + Math.pow(Math.abs(y) / ob, 2.5); if (q > 1) return -1000;
  const skin = (1 - Math.pow(q, 0.4)) * ob; if (skin < 1.8) return 10;
  const wd = wallDepth(x, y, z);
  // spine
  const sx = x / 17, sy = (y - 66) / 13, sp = sx * sx + sy * sy; if (sp < 1) return sp > 0.78 ? 420 : 190;
  const cx = x / 9, cy = (y - 87) / 7, cc = cx * cx + cy * cy; if (cc < 1) return 15; if (cc < 1.9) return 380; if (ax < 3 && y > 94 && y < 105) return 330;
  if (wd <= 0) {
    if (z < 96) { const ph = (z + y * 0.42 + 200) / 25, f = Math.abs(ph - Math.floor(ph) - 0.5); if (wd > -9.5 && wd < -2 && f < 0.27 && !(ax < 22 && y < 0)) return f > 0.20 || wd > -3.6 || wd < -8 ? 520 : 210; if (ax < 15 && y < -88 && y > -99) return 260; }
    return skin < 9 + 7 * Math.sin(ax * 0.03) ? -105 : wd > -14 ? 48 : ax > 70 || Math.abs(y) > 70 ? (skin < 14 ? -105 : 52) : 50;
  }
  const dz = z - diaphragm(x, y); if (dz < 0) return x < 0 ? 62 : dz > -14 ? 45 : ax < 60 && y < 10 ? (Math.hypot(x - 45, y + 30) < 22 ? -700 : 30) : 52;
  const m = mediastinum(x, y, z);
  if (m < 0) { const hx = (x - HEART.c[0]) / HEART.r[0], hy = (y - HEART.c[1]) / HEART.r[1], hz = (z - HEART.c[2]) / HEART.r[2], h = hx * hx + hy * hy + hz * hz; return h < 0.94 ? 42 : h < 1 ? -60 : -78; }
  return -872 + clamp((y + 20) * 0.32, -20, 34) + (m < 1.2 || wd < 0.9 ? 130 : 0);
}

export class CT {
  /** lesion: {c:[x,y,z], r, kind:'solid'|'part'|'ggo'|'cavity', rough, sat:[[x,y,z,r]]} */
  constructor(lesion) { this.lesion = lesion; this.cache = new Map(); this.dirs = null; if (lesion) { const R = rng(Math.round(lesion.c[0] * 7 + lesion.c[1] * 3 + 999)); this.dirs = Array.from({ length: 16 }, () => ({ d: norm([R() - 0.5, R() - 0.5, R() - 0.5]), a: R() })); } }
  radius(dx, dy, dz, q) { const l = this.lesion; let k = 1; for (let i = 0; i < 16; i++) { const D = this.dirs[i], c = (dx * D.d[0] + dy * D.d[1] + dz * D.d[2]) / (q + 1e-6); if (i < 7) k += (l.rough || 0.1) * (D.a - 0.35) * Math.max(0, c) * Math.max(0, c); else if (c > 0.965) k += (l.rough || 0.1) * 5 * (c - 0.965) * 9 * D.a; } return l.r * k; }
  /** Greyscale slice at height z. view: {cx, cy, fov} in mm, n pixels square. Anterior on top, patient right on the left. */
  slice(z, view, n = 400) {
    const key = [z.toFixed(1), view.cx.toFixed(1), view.cy.toFixed(1), view.fov.toFixed(0), n].join(); let img = this.cache.get(key); if (img) return img;
    const mm = view.fov / n, x0 = view.cx - view.fov / 2, y0 = view.cy - view.fov / 2, hu = new Float32Array(n * n), st = view.fov > 180 ? 1 : 2;
    for (let j = 0; j < n; j += st) for (let i = 0; i < n; i += st) { const v = base(x0 + (i + 0.5) * mm, y0 + (j + 0.5) * mm, z); hu[j * n + i] = v; if (st === 2) { hu[j * n + i + 1] = v; if (j + 1 < n) { hu[(j + 1) * n + i] = v; hu[(j + 1) * n + i + 1] = v; } } }
    const each = (a, b, rm, fn) => { // visit pixels within rm of segment a-b in this slice
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], l2 = ux * ux + uy * uy + uz * uz;
      let t0 = 0, t1 = 1; if (Math.abs(uz) > 1e-3) { const p = (z - rm - a[2]) / uz, q = (z + rm - a[2]) / uz; t0 = clamp(Math.min(p, q), 0, 1); t1 = clamp(Math.max(p, q), 0, 1); }
      const xa = Math.min(a[0] + ux * t0, a[0] + ux * t1) - rm, xb = Math.max(a[0] + ux * t0, a[0] + ux * t1) + rm, ya = Math.min(a[1] + uy * t0, a[1] + uy * t1) - rm, yb = Math.max(a[1] + uy * t0, a[1] + uy * t1) + rm;
      const i0 = Math.max(0, Math.floor((xa - x0) / mm)), i1 = Math.min(n - 1, Math.ceil((xb - x0) / mm)), j0 = Math.max(0, Math.floor((ya - y0) / mm)), j1 = Math.min(n - 1, Math.ceil((yb - y0) / mm)), dz = z - a[2];
      for (let j = j0; j <= j1; j++) { const dy = y0 + (j + 0.5) * mm - a[1]; for (let i = i0; i <= i1; i++) { const dx = x0 + (i + 0.5) * mm - a[0]; let t = (dx * ux + dy * uy + dz * uz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = dx - ux * t, ey = dy - uy * t, ez = dz - uz * t; fn(j * n + i, Math.sqrt(ex * ex + ey * ey + ez * ez), t); } } };
    const aa = Math.max(mm, 0.45);
    for (const v of VESSELS) if (z > v.z0 && z < v.z1) each(v.a, v.b, Math.max(v.r0, v.r1) + aa, (k, d, t) => { const c = clamp((v.r0 + (v.r1 - v.r0) * t - d) / aa + 0.5, 0, 1); if (c > 0) { const w = hu[k] + (46 - hu[k]) * c; if (w > hu[k]) hu[k] = w; } });
    // airways: union of lumens first, then wall around it
    const dl = new Float32Array(n * n).fill(50), wt = new Float32Array(n * n), touched = [];
    for (const b of branches) { const R = b.r0 + 1.9 + b.r0 * 0.12; if (z < b.min[2] - R || z > b.max[2] + R) continue; touched.push(b);
      for (let p = 1; p < b.pts.length; p++) { const ra = b.r0 + (b.r1 - b.r0) * (b.cum[p - 1] / b.length), rb = b.r0 + (b.r1 - b.r0) * (b.cum[p] / b.length); each(b.pts[p - 1], b.pts[p], R, (k, d, t) => { const q = d - (ra + (rb - ra) * t); if (q < dl[k]) { dl[k] = q; wt[k] = 0.55 + b.r0 * 0.11; } }); } }
    if (this.lesion) this.paintLesion(hu, dl, z, x0, y0, mm, n, aa);
    for (let k = 0; k < dl.length; k++) if (dl[k] < 3) { const c = clamp((wt[k] - dl[k]) / aa + 0.5, 0, 1); if (hu[k] < 20) hu[k] += (20 - hu[k]) * c; hu[k] += (-985 - hu[k]) * clamp(-dl[k] / aa + 0.5, 0, 1); }
    img = new ImageData(n, n); const D = img.data, zn = Math.round(z * 2) * 37;
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const v = hu[k] + NT[((j + zn) & 127) * NS + ((i + zn * 3) & 127)] * 46, g = clamp((v + 1235) / 1370, 0, 1) * 255; D[k * 4] = D[k * 4 + 1] = D[k * 4 + 2] = g; D[k * 4 + 3] = 255; }
    if (this.cache.size > 90) this.cache.delete(this.cache.keys().next().value); this.cache.set(key, img); return img;
  }
  /** Any flat cut through point o along unit vectors u (right) and v (down). Noisier than the planning CT, like a cone beam spin. */
  plane(o, u, v, fov, n = 120, noise = 95) {
    const mm = fov / n, R = fov * 0.75, vs = VESSELS.filter((s) => segDist(o, s.a, s.b) < R + 12), bs = branches.filter((b) => b.min.every((k, i) => k - 4 < o[i] + R) && b.max.every((k, i) => k + 4 > o[i] - R)), img = new ImageData(n, n), D = img.data, l = this.lesion, rnd = rng(Math.round(o[0] * 31 + o[1] * 17 + u[2] * 7 + 500));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = (i + 0.5) * mm - fov / 2, b = (j + 0.5) * mm - fov / 2, p = [o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b]; let h = base(...p); for (const s of vs) { const d = segDist(p, s.a, s.b) - s.r0; if (d < 0.4) h = Math.max(h, 46 - Math.max(0, d) * 900); }
      if (l) { const dx = p[0] - l.c[0], dy = p[1] - l.c[1], dz = p[2] - l.c[2], q = Math.sqrt(dx * dx + dy * dy + dz * dz); if (q < l.r * 1.6) { const c = clamp((this.radius(dx, dy, dz, q) - q) / 0.9 + 0.5, 0, 1); h = Math.max(h, h + (38 - h) * c); } }
      let dl = 9; for (const q of bs) { const d = branchDist(q, ...p).d; if (d < dl) dl = d; } if (dl < 0.7 && h < 20) h += (20 - h) * clamp(0.7 - dl, 0, 1); if (dl < 0) h += (-985 - h) * clamp(-dl * 1.6, 0, 1);
      const g = clamp((h + (rnd() + rnd() - 1) * noise * 2 + 1235) / 1370, 0, 1) * 255, k = (j * n + i) * 4; D[k] = D[k + 1] = D[k + 2] = g; D[k + 3] = 255; } return img;
  }
  paintLesion(hu, dl, z, x0, y0, mm, n, aa) {
    const l = this.lesion, all = [[...l.c, l.r, 1], ...(l.sat || []).map((s) => [...s, 0])];
    for (const [cx, cy, cz, r, main] of all) { const R = r * 1.5 + 1; if (Math.abs(z - cz) > R) continue;
      const i0 = Math.max(0, Math.floor((cx - R - x0) / mm)), i1 = Math.min(n - 1, Math.ceil((cx + R - x0) / mm)), j0 = Math.max(0, Math.floor((cy - R - y0) / mm)), j1 = Math.min(n - 1, Math.ceil((cy + R - y0) / mm));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = x0 + (i + 0.5) * mm - cx, dy = y0 + (j + 0.5) * mm - cy, dz = z - cz, q = Math.sqrt(dx * dx + dy * dy + dz * dz), rr = main ? this.radius(dx, dy, dz, q) : r, c = clamp((rr - q) / (aa * 1.4) + 0.5, 0, 1), k = j * n + i; if (c <= 0) continue;
        let v = 38; if (main && l.kind === 'ggo') v = -560; if (main && l.kind === 'part') v = q < rr * 0.52 ? 30 : -540; if (main && l.kind === 'cavity') v = q < rr * 0.42 ? -960 : 34;
        const w = hu[k] + (v - hu[k]) * c; if (w > hu[k] || (main && l.kind === 'cavity' && q < rr * 0.42 && hu[k] < 60)) hu[k] = w; } }
  }
}
const segDist = (p, a, b) => { const u = sub(b, a), t = clamp(dot(sub(p, a), u) / (dot(u, u) || 1), 0, 1); return dist(p, mad(a, u, t)); };
/** Signed distance from a point to the lesion surface (sphere approximation). */
export const lesionDist = (l, p) => dist(l.c, p) - l.r;
