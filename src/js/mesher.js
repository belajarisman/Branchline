// Turns the lumen distance field of one branch into a triangle mesh (surface nets), lazily.
import { family, lumenD, branchDist, at } from './airway.js';
import { sub, mad, dot, norm, cross, clamp, smooth } from './vec.js';

export const STRIDE = 14; // pos3 normal3 tangent3 ringPhase membranous ringAmp radius, distance past our own patch of wall
export function meshBranch(b) {
  const fam = family(b), P = b.pts, A = P[0], ax = norm(sub(P[P.length - 1], A));
  const u = norm(cross(ax, Math.abs(ax[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0])), v = cross(ax, u);
  let lat = 0; for (const p of P) { const d = sub(p, A), a = dot(d, ax); lat = Math.max(lat, Math.hypot(...sub(d, [ax[0] * a, ax[1] * a, ax[2] * a]))); }
  const r = Math.max(b.r0, b.r1), h = clamp(r / 5.2, 0.22, 1.5), R = r * 1.3 + lat + h, L = dot(sub(P[P.length - 1], A), ax);
  const lo = -r * 1.1, hi = L + b.r1 * 1.25 + (b.children.length ? 0 : h), nu = Math.ceil((2 * R) / h) + 1, na = Math.ceil((hi - lo) / h) + 1;
  const F = new Float32Array(nu * nu * na), idx = (i, j, k) => i + nu * (j + nu * k);
  const pos = (i, j, k) => { const a = lo + k * h, x = -R + i * h, y = -R + j * h; return [A[0] + ax[0] * a + u[0] * x + v[0] * y, A[1] + ax[1] * a + u[1] * x + v[1] * y, A[2] + ax[2] * a + u[2] * x + v[2] * y]; };
  for (let k = 0; k < na; k++) for (let j = 0; j < nu; j++) for (let i = 0; i < nu; i++) { const p = pos(i, j, k); F[idx(i, j, k)] = lumenD(fam, p[0], p[1], p[2]); }
  const cell = new Int32Array(nu * nu * na).fill(-1), V = [], out = [];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < na - 1; k++) for (let j = 0; j < nu - 1; j++) for (let i = 0; i < nu - 1; i++) {
    const c = [0, 0, 0, 0, 0, 0, 0, 0]; let m = 0;
    for (let q = 0; q < 8; q++) { c[q] = F[idx(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; if (c[q] < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, e] of E) { if (((m >> a) & 1) === ((m >> e) & 1)) continue; const t = c[a] / (c[a] - c[e]);
      sx += (a & 1) + ((e & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((e >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((e >> 2) - (a >> 2)) * t; n++; }
    let p = pos(i + sx / n, j + sy / n, k + sz / n);
    // gradient once: used to snap to the surface and as the normal
    const e = 0.06, d0 = lumenD(fam, ...p);
    const g = norm([lumenD(fam, p[0] + e, p[1], p[2]) - d0, lumenD(fam, p[0], p[1] + e, p[2]) - d0, lumenD(fam, p[0], p[1], p[2] + e) - d0]);
    p = mad(p, g, -clamp(d0, -h, h));
    // which branch owns this bit of wall, and how close is the runner-up?
    let n1 = null, d1 = 1e9, s1 = 0, d2 = 1e9, own = 1e9, oth = 1e9;
    for (const f of fam) { const q = branchDist(f, p[0], p[1], p[2]); if (f === b) own = q.d; else if (q.d < oth) oth = q.d; if (q.d < d1) { d2 = d1; d1 = q.d; n1 = f; s1 = q.s; } else if (q.d < d2) d2 = q.d; }
    if (own - d1 > b.r0 * 0.30 + h * 0.8) continue;            // that wall belongs to a neighbour's mesh
    const c1 = at(n1, s1), rad = norm(sub(p, c1.p)), gap = smooth(0.25, 1.3, (d2 - d1) / n1.r0);
    const spacing = n1.depth < 2 ? 5.2 : clamp(n1.r0 * 0.95, 1.7, 4.4);
    const back = n1.depth < 2 ? smooth(0.42, 0.8, rad[1]) : 0;
    const amp = gap * (n1.depth < 2 ? 1 : clamp(0.8 - n1.depth * 0.055, 0.22, 0.6)) * (1 - back);
    cell[idx(i, j, k)] = V.length / STRIDE;
    V.push(p[0], p[1], p[2], -g[0], -g[1], -g[2], c1.t[0], c1.t[1], c1.t[2], s1 / spacing, back * gap, amp, n1.r0, own - oth);
  }
  for (let k = 1; k < na - 1; k++) for (let j = 1; j < nu - 1; j++) for (let i = 1; i < nu - 1; i++) {
    const a = F[idx(i, j, k)] < 0;
    const quad = (n, q0, q1, q2, q3) => {
      if ((F[n] < 0) === a) return; const w = [cell[q0], cell[q1], cell[q2], cell[q3]];
      if (w[0] < 0 || w[1] < 0 || w[2] < 0 || w[3] < 0) return;
      if (a) out.push(w[0], w[1], w[2], w[0], w[2], w[3]); else out.push(w[0], w[2], w[1], w[0], w[3], w[2]);
    };
    quad(idx(i + 1, j, k), idx(i, j - 1, k - 1), idx(i, j, k - 1), idx(i, j, k), idx(i, j - 1, k));
    quad(idx(i, j + 1, k), idx(i - 1, j, k - 1), idx(i - 1, j, k), idx(i, j, k), idx(i, j, k - 1));
    quad(idx(i, j, k + 1), idx(i - 1, j - 1, k), idx(i, j - 1, k), idx(i, j, k), idx(i - 1, j, k));
  }
  return { v: new Float32Array(V), i: new Uint32Array(out) };
}
