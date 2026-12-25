// Grows the full airway tree and writes src/js/airway-data.js. Deterministic.
//   node tools/build-airway.mjs
import { writeFileSync } from 'node:fs';
import { NAMED, SUBSEG } from './airway-source.mjs';
import { add, sub, mul, mad, dot, cross, len, norm, rng, rotate, perp, lerp3 } from '../src/js/vec.js';
import { lungDepth } from '../src/js/thorax.js';

const branches = [], byId = new Map();
const N = 4; // straight pieces per branch
function bezier(p0, startDir, dir, L) {
  const p2 = mad(p0, dir, L), p1 = mad(p0, startDir, L * 0.36), pts = [];
  for (let i = 0; i <= N; i++) { const t = i / N; pts.push(lerp3(lerp3(p0, p1, t), lerp3(p1, p2, t), t)); }
  return pts;
}
const endDir = (b) => norm(sub(b.pts[N], b.pts[N - 1]));
function make(id, parent, dir, L, d, d1, gen) {
  dir = norm(dir);
  const p = parent ? byId.get(parent) : null;
  const p0 = p ? p.pts[N] : [0, -11.2, 111.4];
  const start = p ? norm(add(mul(endDir(p), 0.45), dir)) : dir;
  return { id, parent, pts: bezier(p0, start, dir, L), r0: d / 2, r1: d1 / 2, gen: p ? p.gen + 1 : 0 };
}
const push = (b) => { branches.push(b); byId.set(b.id, b); return b; };

const segDist = (p1, q1, p2, q2) => { // closest distance between two segments
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2), a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  const c = dot(d1, r), b = dot(d1, d2), den = a * e - b * b; const C = (x) => Math.min(1, Math.max(0, x));
  let s = den > 1e-9 ? C((b * f - c * e) / den) : 0, t = (b * s + f) / e;
  if (t < 0) { t = 0; s = C(-c / a); } else if (t > 1) { t = 1; s = C((b - c) / a); }
  return len(sub(mad(p1, d1, s), mad(p2, d2, t)));
};
function clearance(a, b, skipA = 0) {
  let m = 1e9;
  for (let i = skipA; i < N; i++) for (let j = 0; j < N; j++) m = Math.min(m, segDist(a.pts[i], a.pts[i + 1], b.pts[j], b.pts[j + 1]));
  return m - Math.max(a.r0, a.r1) - Math.max(b.r0, b.r1);
}
const related = (a, b) => a.parent === b.id || b.parent === a.id || a.parent === b.parent;

for (const [id, parent, dir, L, d] of NAMED) push(make(id, parent, dir, L, d, id === 'T' ? d * 0.97 : d * 0.94));
for (const [seg, s, dir, stem] of SUBSEG) push({ ...make(seg + s, stem || seg, dir, 16, 4.9, 4.5), seg });

// Peripheral growth: i / ii, then x / y. Each step picks, from many candidate pairs, the pair that
// spreads out, stays in lung and keeps clear of every other airway.
const R = rng(20201);
const GEN = [
  { tags: ['i', 'ii'], L: 15, d: 3.7, d1: 3.4, ang: [0.40, 0.66] },
  { tags: ['α', 'β'], L: 14, d: 2.8, d1: 2.5, ang: [0.40, 0.70] },
  { tags: ['x', 'y'], L: 12, d: 2.1, d1: 1.7, ang: [0.40, 0.70] },
];
let frontier = SUBSEG.map(([s, l]) => byId.get(s + l));
for (const g of GEN) {
  const next = [];
  for (const p of frontier) {
    const e = endDir(p), gp = byId.get(p.parent), base = perp(cross(endDir(gp), e), e);
    let best = null;
    for (let k = 0; k < 160; k++) {
      const phi = Math.PI / 2 + (R() - 0.5) * 1.9, u = rotate(base, e, phi), pair = [];
      for (let j = 0; j < 2; j++) {
        const a = g.ang[0] + R() * (g.ang[1] - g.ang[0]);
        pair.push(make(p.id + g.tags[j], p.id, rotate(e, u, j ? -a : a), g.L * (p.id[0] === 'R' ? 1.22 : 0.98) * (0.86 + R() * 0.28), g.d, g.d1));
      }
      let score = 0;
      for (const b of pair) {
        const tip = b.pts[N], dep = lungDepth(...tip), mid = lungDepth(...b.pts[2]);
        score += Math.min(0, Math.min(dep, mid) - 7) * 3;      // stay clear of pleura and heart
        let c = 1e9;
        for (const o of branches) if (o.id !== p.id && Math.abs(o.pts[2][0] - tip[0]) < 45 && Math.abs(o.pts[2][2] - tip[2]) < 45) c = Math.min(c, clearance(b, o));
        for (const o of next) c = Math.min(c, clearance(b, o));
        score += Math.min(c, 9) + (c < 2.2 ? (c - 2.2) * 25 : 0);
      }
      const a = Math.acos(dot(endDir(pair[0]), endDir(pair[1]))); score += a * 2;
      if (!best || score > best.score) best = { score, pair };
    }
    for (const b of best.pair) { b.seg = p.seg; push(b); next.push(b); }
  }
  frontier = next;
}

// Report
let worst = [], out = [];
for (let i = 0; i < branches.length; i++) {
  const a = branches[i];
  if (a.gen > 3) for (const p of a.pts.slice(2)) if (lungDepth(...p) < 3) { out.push(a.id + ' ' + lungDepth(...p).toFixed(1)); break; }
  for (let j = i + 1; j < branches.length; j++) { const b = branches[j]; if (related(a, b)) continue; const c = clearance(a, b); if (c < 1.2) worst.push([c.toFixed(2), a.id, b.id]); }
}
console.log('branches', branches.length, 'max gen', Math.max(...branches.map((b) => b.gen)));
console.log('too close', worst.sort((x, y) => x[0] - y[0]).slice(0, 30));
console.log('outside lung', out.slice(0, 40), out.length);
const ex = [[1e9, -1e9], [1e9, -1e9], [1e9, -1e9]];
for (const b of branches) for (const p of b.pts) p.forEach((v, i) => { ex[i][0] = Math.min(ex[i][0], v); ex[i][1] = Math.max(ex[i][1], v); });
console.log('extent', ex.map((e) => e.map((v) => +v.toFixed(0))));

const f = (v) => +v.toFixed(2);
const rows = branches.map((b) => JSON.stringify([b.id, b.parent, b.seg || '', f(b.r0), f(b.r1), b.pts.map((p) => p.map(f))]));
writeFileSync(new URL('../src/js/airway-data.js', import.meta.url),
  '// Generated by tools/build-airway.mjs. Do not edit by hand.\n// [id, parent, segment, start radius, end radius, centreline points] in millimetres.\nexport const AIRWAY = [\n' + rows.join(',\n') + '\n];\n');
