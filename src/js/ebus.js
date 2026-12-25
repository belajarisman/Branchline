// Radial EBUS: a 20 MHz probe pushed beyond the scope, and the picture it would give.
import { at, startDir } from './airway.js';
import { sub, mad, dot, cross, norm, perp, dist, clamp, rng, add, mul } from './vec.js';

/** Follows the airways beyond the scope tip. At each split it takes the straightest branch unless redirected. */
export class Probe {
  constructor(sim) {
    this.b0 = sim.b; this.s0 = sim.s; this.ext = 0; this.dir0 = sim.F; this.choice = new Map(); this.up = sim.U; this.jam = 0; this.min = 1.05;
  }
  pick(b, inDir) { if (!b.children.length) return null; const c = this.choice.get(b.id); if (c != null) return b.children[c % b.children.length];
    let best = 0, bd = -2; b.children.forEach((k, i) => { const d = dot(startDir(k), inDir); if (d > bd) { bd = d; best = i; } }); this.choice.set(b.id, best); return b.children[best]; }
  locate(ext = this.ext) {
    let b = this.b0, s = this.s0 + ext, dir = this.dir0; const path = [b];
    while (s > b.length) { if (b !== this.b0) dir = at(b, b.length).t; const n = this.pick(b, dir); if (!n) return { b, s: b.length, path, end: true, over: s - b.length }; s -= b.length; b = n; path.push(n); }
    const r = at(b, s).r; return { b, s, path, end: false, narrow: r < this.min };
  }
  get max() { let e = 0; for (; e < 90; e += 0.5) { const l = this.locate(e); if (l.end || l.narrow) break; } return Math.max(0, e - 0.5); }
  move(mm) { const m = this.max, e = this.ext + mm; this.ext = clamp(e, 0, m); this.jam = e > m ? Math.min(1, this.jam + (e - m) * 0.25) : Math.max(0, this.jam - 0.05); return e > m; }
  /** Curette: swing the sheath into the next branch at the split just behind (or ahead of) the tip. */
  redirect() { const l = this.locate(); let b = l.b.parent && l.b !== this.b0 ? l.b.parent : l.b; if (!b.children.length) return null; this.pick(b, at(b, b.length).t); this.choice.set(b.id, (this.choice.get(b.id) + 1) % b.children.length);
    for (const k of [...this.choice.keys()]) if (k !== b.id && k.startsWith(b.id)) this.choice.delete(k);
    let e = -this.s0, c = this.b0; for (const n of l.path) { e += n.length; if (n === b) break; } const next = b.children[this.choice.get(b.id)]; this.ext = Math.min(this.max, Math.max(0, e) + Math.min(6, next.length * 0.6)); return next; }
  pose() { const l = this.locate(), h = at(l.b, l.s); return { ...l, p: h.p, t: h.t, up: perp(this.up, h.t) }; }
  /** Centreline from the scope tip to the probe tip, for drawing. */
  line() { const pts = []; for (let e = 0; e <= this.ext + 0.01; e += 1.5) { const l = this.locate(e); pts.push(at(l.b, l.s).p); } const e = this.pose(); pts.push(e.p); return pts; }
}

/** Kurimoto's three positions. */
export function relation(lesion, p) { const d = dist(lesion.c, p) - lesion.r; return d < -1 ? 'within' : d < 2.2 ? 'adjacent' : 'invisible'; }

const NA = 300, NR = 110, RANGE = 20; // angles, radii, mm
export class Ebus {
  constructor(lesion, size = 420) { this.l = lesion; this.n = size; const map = (this.map = new Int32Array(size * size)), w = (this.wa = new Float32Array(size * size)); const c = size / 2;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const x = (i + 0.5 - c) / c, y = (c - j - 0.5) / c, r = Math.hypot(x, y); let a = Math.atan2(x, y) / (2 * Math.PI); if (a < 0) a += 1; const fa = a * NA; map[j * size + i] = r < 0.985 ? Math.min(NR - 1, (r * NR) | 0) * NA + ((fa | 0) % NA) : -1; w[j * size + i] = fa - (fa | 0); }
    this.img = new ImageData(size, size); this.pol = new Float32Array(NA * NR); const R = rng(9); this.sp = Float32Array.from({ length: 8192 }, () => R());
    this.dots = Array.from({ length: 70 }, () => { const d = norm([R() - 0.5, R() - 0.5, R() - 0.5]), q = Math.cbrt(R()) * 0.9; return { p: mul(d, q), s: 0.25 + R() * 0.45, a: R() }; });
    this.dirs = Array.from({ length: 9 }, () => ({ d: norm([R() - 0.5, R() - 0.5, R() - 0.5]), a: R() })); }
  noise(x, y, z) { const f = (v) => { v = Math.sin(v) * 43758.5453; return v - Math.floor(v); }; const h = (i, j, k) => f(i * 12.9898 + j * 78.233 + k * 37.719); const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k, L = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t);
    return L(L(L(h(i, j, k), h(i + 1, j, k), u), L(h(i, j + 1, k), h(i + 1, j + 1, k), u), v), L(L(h(i, j, k + 1), h(i + 1, j, k + 1), u), L(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w); }
  render(pose, time, { live = true } = {}) {
    const l = this.l, { p, t, up } = pose, rt = cross(t, up), P = this.pol, sp = this.sp, seed = live ? ((time * 9) | 0) * 131 : 0, dr = RANGE / NR, type = l.ebus, ggo = l.kind === 'ggo' || l.kind === 'part';
    const near = this.dots.map((d) => ({ q: add(l.c, mul(d.p, l.r)), s: d.s, a: d.a })).map((d) => { const v = sub(d.q, p), z = dot(v, t); return { x: dot(v, rt), y: dot(v, up), z, s: d.s, a: d.a }; }).filter((d) => Math.abs(d.z) < 1.1);
    for (let a = 0; a < NA; a++) {
      const th = (a / NA) * Math.PI * 2, sx = Math.sin(th), sy = Math.cos(th), D = add(mul(rt, sx), mul(up, sy)); let air = 0, inside = false;
      for (let r = 0; r < NR; r++) {
        const m = (r + 0.5) * dr, q = mad(p, D, m), v = sub(q, l.c), R = Math.hypot(v[0], v[1], v[2]); let k = 1; for (const w of this.dirs) { const c = (v[0] * w.d[0] + v[1] * w.d[1] + v[2] * w.d[2]) / (R + 1e-6); if (c > 0) k += (l.rough || 0.1) * 0.6 * (w.a - 0.4) * c * c; }
        const d = R - l.r * k, s = sp[(a * 7 + r * 311 + seed + ((a * r) >> 2)) & 8191], s2 = sp[((a >> 1) * 97 + (r >> 1) * 53 + (seed >> 2)) & 8191]; let g;
        if (m < 0.75) g = 0.02; else if (m < 1.5) g = 0.75 * Math.exp(-Math.pow((m - 1.05) / 0.2, 2)) + 0.06;
        else if (d < 0 && air < 2.4) {
          inside = true; const n = this.noise(q[0] * 0.55, q[1] * 0.55, q[2] * 0.55);
          if (ggo) { g = 0.62 + 0.3 * s - m * 0.012; if (l.kind === 'part' && R < l.r * 0.58) g = 0.26 + 0.2 * s2 + 0.28 * (n > 0.55 ? 1 : 0) * s; }
          else if (type[0] === 'I' && type[1] !== 'I') g = 0.25 + 0.11 * s + 0.05 * s2;                       // I: homogeneous
          else if (type.startsWith('III')) g = 0.09 + 0.40 * Math.pow(n, 1.6) + 0.13 * s + 0.07 * s2;       // III: patchy
          else g = 0.21 + 0.13 * s + 0.05 * n;                                                             // II
          g *= 1 - 0.38 * (m / RANGE); if (d > -0.55) g = Math.max(g, 0.78 + 0.2 * s);
        } else { air += dr; const f = inside ? 0.62 : 0.9; g = f * Math.exp(-air / (inside ? 5.5 : 7)) * (0.45 + 0.75 * s * s2 + 0.25 * s) + 0.03; if (air < 0.7 && inside) g = Math.max(g, 0.8 * (0.7 + 0.3 * s)); }
        P[r * NA + a] = g;
      }
    }
    // dots, arcs and vessels
    const put = (x, y, rad, val, mode) => { const r0 = Math.hypot(x, y); for (let dy = -rad - 0.3; dy <= rad + 0.3; dy += 0.09) for (let dx = -rad - 0.3; dx <= rad + 0.3; dx += 0.09) { const X = x + dx, Y = y + dy, m = Math.hypot(X, Y); if (m < 1.6 || m >= RANGE) continue; const e = Math.hypot(dx, dy); if (e > rad) continue; let a = Math.atan2(X, Y) / (2 * Math.PI); if (a < 0) a += 1; const i = Math.min(NR - 1, (m / dr) | 0) * NA + ((a * NA) | 0) % NA; if (mode === 'dark') P[i] *= e < rad * 0.8 ? 0.25 : 1.5; else P[i] = Math.max(P[i], val * (1 - (e / rad) * 0.5)); } };
    if (dist(l.c, p) < l.r + 14) for (const d of near) { const bright = type.startsWith('II') && type !== 'IIIb', want = type === 'IIa' || type === 'IIb' ? 1 : type === 'IIIa' ? 0.5 : l.kind === 'part' ? 0.45 : 0; if (bright || l.kind === 'part') { if (d.a < want) put(d.x, d.y, d.s * 0.75, 0.95); } if ((type === 'Ia' || type === 'IIb') && d.a > 0.86) put(d.x, d.y, d.s + 0.5, 0, 'dark'); }
    const I = this.img.data, M = this.map, W = this.wa; for (let i = 0; i < M.length; i++) { const k = M[i], o = i * 4; if (k < 0) { I[o + 3] = 0; continue; } const r = k - (k % NA), a = k - r, g = P[k] * (1 - W[i]) + P[r + ((a + 1) % NA)] * W[i], c = clamp(g, 0, 1); I[o] = c * 246; I[o + 1] = c * 250; I[o + 2] = c * 255; I[o + 3] = 255; }
    return this.img;
  }
}
export const EBUS_RANGE = RANGE;
