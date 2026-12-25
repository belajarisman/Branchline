// Solid things that sit in the airway: tumour, clot, mucus, balloons, stents, valves and spigots.
// Each builder returns { v, i } with position, normal and colour; alpha is gloss, or 2 + gloss for living tissue.
import { tube } from './scope-view.js';
import { at, lumenD, family } from './airway.js';
import { add, sub, mul, mad, dot, cross, norm, perp, rng, clamp, rotate, lerp3, dist } from './vec.js';

const TAU = Math.PI * 2;
/** Lumpy closed surface around c. axes: three scaled direction vectors. lump: 0 smooth to 1 knobbly. */
export function blob(c, axes, col, { lump = 0.35, seed = 1, nu = 26, nv = 18, inside = null } = {}) {
  const R = rng(seed), K = Array.from({ length: 13 }, () => ({ d: norm([R() - 0.5, R() - 0.5, R() - 0.5]), a: 0.35 + R() * 0.65 })), P = [], v = new Float32Array((nu + 1) * (nv + 1) * 10), ix = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const t = (j / nv) * Math.PI, f = ((i % nu) / nu) * TAU, u = [Math.sin(t) * Math.cos(f), Math.sin(t) * Math.sin(f), Math.cos(t)]; let k = 1; for (const q of K) { const g = dot(u, q.d); if (g > 0.55) k += lump * q.a * (g - 0.55) * 1.1; } k -= lump * 0.12;
    let p = add(c, add(mul(axes[0], u[0] * k), add(mul(axes[1], u[1] * k), mul(axes[2], u[2] * k)))); if (inside) p = inside(p, c); P.push(p); }
  const id = (i, j) => j * (nu + 1) + i; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) ix.push(id(i, j), id(i, j + 1), id(i + 1, j), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1));
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = P[id((i + 1) % nu, j)], b = P[id((i + nu - 1) % nu, j)], d = P[id(i, Math.min(nv, j + 1))], e = P[id(i, Math.max(0, j - 1))], p = P[id(i, j)]; let n = norm(cross(sub(d, e), sub(a, b))); if (dot(n, sub(p, c)) < 0) n = mul(n, -1); if (j === 0 || j === nv) n = norm(sub(p, c)); v.set([...p, ...n, ...(typeof col === 'function' ? col(p) : col)], id(i, j) * 10); }
  return { v, i: new Uint32Array(ix), c };
}
/** Frame along a branch: centre, forward, a direction set by the clock hour with anterior at 12, and its right-hand partner. */
export function frameAt(b, s, hour = 12) { const q = at(b, s), up0 = perp([0, -1, 0.0001], q.t), up = rotate(up0, q.t, (hour / 12) * TAU); return { p: q.p, t: q.t, r: q.r, up, side: cross(q.t, up) }; }
/** Point on the wall of a branch. */
export function wallPoint(b, s, hour, inset = 0) { const f = frameAt(b, s, hour), fam = family(b); let q = f.p, t = 0; for (let i = 0; i < 40; i++) { const d = -lumenD(fam, ...mad(f.p, f.up, t)); if (d < 0.05) break; t += Math.max(0.08, d * 0.8); } q = mad(f.p, f.up, Math.max(0, t - inset)); return { p: q, n: mul(f.up, -1), f, r: t }; }

/** Tube wall that follows the airway: woven stent, or the solid cover of a silicone one. */
export function stentMesh(b, s0, s1, r, { open = 1, col = [0.72, 0.76, 0.82, 1], wires = 9, turns = 0.085, cover = false } = {}) {
  const parts = [], N = Math.max(10, Math.round((s1 - s0) / 1.3)); const path = (a, s, k) => { const q = along(b, s), up = perp([0, -1, 0.0001], q.t), sd = cross(q.t, up), R = r * k; return add(q.p, add(mul(up, Math.cos(a) * R), mul(sd, Math.sin(a) * R))); };
  for (const dir of [1, -1]) for (let w = 0; w < wires; w++) { const pts = []; for (let i = 0; i <= N; i++) { const s = s0 + ((s1 - s0) * i) / N, a = (w / wires) * TAU + dir * (s - s0) * TAU * turns, e = Math.min(1, 0.9 + 0.1 * Math.abs((i / N) * 2 - 1) ** 3 * 1.4); pts.push(path(a, s, open * e)); } parts.push(tube(pts, pts.map(() => 0.17), pts.map(() => col), 5)); }
  for (const s of [s0, s1]) { const pts = []; for (let i = 0; i <= 24; i++) pts.push(path((i / 24) * TAU, s + Math.cos((i / 24) * TAU * wires) * 0.5, open)); parts.push(tube(pts, pts.map(() => 0.2), pts.map(() => col), 5)); }
  if (cover) { const n = 28, v = [], ix = [], c = [0.5, 0.47, 0.42, 0.55]; for (let i = 0; i <= N; i++) for (let k = 0; k <= n; k++) { const s = s0 + ((s1 - s0) * i) / N, a = (k / n) * TAU, p = path(a, s, open * 1.035), m = along(b, s).p; v.push(...p, ...norm(sub(m, p)), ...c); if (i && k) { const q = i * (n + 1) + k; ix.push(q, q - 1, q - n - 1, q - 1, q - n - 2, q - n - 1); } } parts.push({ v: new Float32Array(v), i: new Uint32Array(ix) }); }
  return join(parts);
}
/** Point at arc length s measured from the start of b, continuing back into its parent or on into its straightest child. */
export function along(b, s) { while (s < 0 && b.parent) { b = b.parent; s += b.length; } while (s > b.length && b.children.length) { const t = at(b, b.length).t; s -= b.length; b = b.children.reduce((m, c) => (dot(at(c, c.length * 0.5).t, t) > dot(at(m, m.length * 0.5).t, t) ? c : m)); } return { ...at(b, s), b, s }; }
/** One-way valve: a dark nitinol cage and a pale duckbill that faces the scope. */
export function valveMesh(b, s, r) {
  const f = frameAt(b, s, 12), P = (a, k, z) => add(mad(f.p, f.t, z), add(mul(f.up, Math.cos(a) * k), mul(f.side, Math.sin(a) * k))), parts = [], c = [0.62, 0.66, 0.72, 1], sil = [0.86, 0.88, 0.84, 0.8];
  for (let w = 0; w < 8; w++) { const a = (w / 8) * TAU, q = [P(a, r * 0.5, -0.6), P(a + 0.18, r * 0.98, 1.2), P(a, r, 3), P(a - 0.18, r * 0.98, 5), P(a, r * 0.6, 6.4)]; parts.push(tube(q, q.map(() => 0.13), q.map(() => c), 5)); }
  parts.push(disc(f, -0.2, r * 0.97, sil, 20)); const lip = [mad(mad(f.p, f.up, -r * 0.5), f.t, -1.5), mad(f.p, f.t, -1.9), mad(mad(f.p, f.up, r * 0.5), f.t, -1.5)]; parts.push(tube(lip, [0.3, 0.42, 0.3], [sil, sil, sil], 7)); return join(parts);
}
function disc(f, z, r, col, n) { const v = [], i = [], c = mad(f.p, f.t, z), nn = mul(f.t, -1); v.push(...mad(c, f.t, -r * 0.18), ...nn, ...col); for (let k = 0; k <= n; k++) { const a = (k / n) * TAU, u = add(mul(f.up, Math.cos(a)), mul(f.side, Math.sin(a))); v.push(...mad(c, u, r), ...norm(mad(nn, u, 0.5)), ...col); if (k) i.push(0, k, k + 1); } return { v: new Float32Array(v), i: new Uint32Array(i) }; }
/** Watanabe spigot: a white silicone plug with rows of studs and a grip on the near end. */
export function spigotMesh(b, s, r) {
  const f = frameAt(b, s, 12), col = [0.93, 0.93, 0.9, 0.75], Z = [-2.2, -1.6, -1, 0, 3, 6, 6.6], K = [0.22, 0.34, 0.3, 0.95, 0.88, 0.6, 0.1], pts = Z.map((z) => mad(f.p, f.t, z)), parts = [tube(pts, K.map((k) => k * r), pts.map(() => col), 18)];
  for (let k = 0; k < 2; k++) for (let w = 0; w < 6; w++) { const a = ((w + k * 0.5) / 6) * TAU, u = add(mul(f.up, Math.cos(a)), mul(f.side, Math.sin(a))), o = mad(mad(f.p, f.t, 1.2 + k * 2.4), u, r * 0.86); parts.push(blob(o, [mul(u, r * 0.26), mul(f.t, r * 0.2), mul(cross(u, f.t), r * 0.2)], col, { lump: 0, nu: 8, nv: 6 })); }
  return join(parts);
}
/** Occlusion balloon on its catheter. fill 0..1 */
export function balloonMesh(b, s, r, fill, col = [0.62, 0.8, 0.9, 0.95]) { const f = frameAt(b, s, 12), k = 0.7 + (r - 0.7) * fill, L = 2.4 + r * 0.9; const Z = [-L, -L * 0.86, -L * 0.5, 0, L * 0.5, L * 0.86, L], K = [0.08, 0.55, 0.95, 1, 0.95, 0.55, 0.08], pts = Z.map((z) => mad(f.p, f.t, z)); return tube(pts, K.map((q) => q * k), pts.map(() => col), 22); }
export function join(parts) { let nv = 0, ni = 0; for (const p of parts) { nv += p.v.length; ni += p.i.length; } const v = new Float32Array(nv), i = new Uint32Array(ni); let a = 0, b = 0; for (const p of parts) { v.set(p.v, a); const o = a / 10; for (let k = 0; k < p.i.length; k++) i[b + k] = p.i[k] + o; a += p.v.length; b += p.i.length; } return { v, i }; }
/** Straight instrument from the working channel to a point ahead. */
export function rod(sim, to, r = 0.42, col = [0.7, 0.74, 0.78, 0.9], tip = null) { const C = channel(sim), q = [C(1.5, -1.7, 1.1), C(1.05, -1.2, 3)], e = to, m = lerp3(q[1], e, 0.5), pts = [...q, m, e]; return tube(pts, pts.map(() => r), pts.map((_, i) => (tip && i === pts.length - 1 ? tip : col)), 12); }
/** Camera-space point: x right, y up, z ahead, scaled to the scope's size. The channel opens at about 4 to 5 o'clock. */
export function channel(sim) { const R = cross(sim.F, sim.U), k = sim.rs / 2.1; return (x, y, z) => add(add(sim.p, mul(R, x * k)), add(mul(sim.U, y * k), mul(sim.F, z * k))); }
