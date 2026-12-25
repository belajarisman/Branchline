// Bronchoscope kinematics. The operator has three controls, as on a real flexible scope:
// insertion, torque (rotation about the shaft) and a lever that bends the tip up or down.
import { byId, family, at, lumenD, lumenGrad, branchDist, isAncestor, startDir } from './airway.js';
import { add, sub, mul, mad, dot, cross, norm, len, clamp, rotate, perp, transport, dist, lerp3 } from './vec.js';

import { L } from './i18n.js';

export const SCOPES = {
  thin: { id: 'thin', name: L('Thin scope', 'Bronkoskop tipis'), od: 4.2, channel: 2.0, note: L('4.2 mm tip, 2.0 mm working channel', 'Ujung 4,2 mm, saluran kerja 2,0 mm') },
  ultrathin: { id: 'ultrathin', name: L('Ultrathin scope', 'Bronkoskop ultratipis'), od: 3.0, channel: 1.7, note: L('3.0 mm tip, 1.7 mm working channel', 'Ujung 3,0 mm, saluran kerja 1,7 mm') },
};
// Limits of a current slim bronchoscope: tip 210 degrees up and 130 down, insertion tube 120 degrees each way.
const DEG = Math.PI / 180, STEP = 0.4;
export const MAX_UP = 210 * DEG, MAX_DOWN = 130 * DEG, MAX_ROLL = 120 * DEG;

export class ScopeSim {
  constructor({ scope = 'thin', assist = 0.6 } = {}) { this.scope = typeof scope === 'string' ? SCOPES[scope] : scope; this.rs = this.scope.od / 2; this.assist = assist; this.reset(); }
  reset(branchId = 'T', s = 14) {
    const b = byId.get(branchId), h = at(b, s);
    this.p = h.p; this.S = h.t; this.F = h.t; this.U = perp([0, -1, 0.0001], h.t); this.b = b; this.s = s;
    this.trail = [{ p: this.p, S: this.S }]; this.acc = 0; this.depth = s;
    this.contacts = 0; this.redout = 0; this.wedged = false; this.touch = 0; this.cool = 0; this.ahead = 40; this.travel = 0; this.roll = 0; this.stop = 0; this.over = false;
    this.locate();
  }
  /** Place the tip at the end of a branch, looking at its split (used by the drill). */
  place(b, roll = 0, back = 1.4) {
    const s = Math.max(0, b.length - b.r1 * back), h = at(b, s); this.p = h.p; this.S = h.t; this.F = h.t; this.b = b; this.s = s;
    const path = []; for (let c = b; c; c = c.parent) path.unshift(c);
    let up = [0, -1, 0], t = [0, 0, -1]; for (const c of path) { const n = at(c, c.length).t; up = transport(up, t, n); t = n; }
    this.U = rotate(perp(up, h.t), h.t, roll); this.roll = clamp(roll, -MAX_ROLL, MAX_ROLL); this.over = false; this.trail = [{ p: this.p, S: this.S }]; this.locate();
  }
  /** Tip angle from the shaft, + is up. Past 180 degrees the plain angle folds back, so remember the side. */
  get flex() { const a = Math.acos(clamp(dot(this.S, this.F), -1, 1)), f = dot(this.S, this.U) < 0 ? a : -a; if (this.over) { if (f < 0) return f + 2 * Math.PI; this.over = false; } return f; }
  bend(a) { // lever: + is tip up
    const f = this.flex, n = clamp(f + a, -MAX_DOWN, MAX_UP); a = n - f; if (Math.abs(a) < 1e-6) return; this.over = n > Math.PI;
    const R = cross(this.F, this.U); this.F = norm(rotate(this.F, R, a)); this.U = perp(rotate(this.U, R, a), this.F);
  }
  torque(a) { const n = clamp(this.roll + a, -MAX_ROLL, MAX_ROLL); this.stop = n !== this.roll + a ? Math.sign(a) : 0; a = n - this.roll; if (!a) return; this.roll = n; this.F = norm(rotate(this.F, this.S, a)); this.U = perp(rotate(this.U, this.S, a), this.F); }

  /** Best continuation of the lumen in the direction of view. */
  heading() {
    const b = this.b, opts = []; const look = Math.max(this.rs * 1.6, b.r0 * 1.15);
    if (this.s + look < b.length + b.r1 * 0.4 || !b.children.length) opts.push(at(b, Math.min(b.length, this.s + look)).p);
    else for (const c of b.children) opts.push(at(c, clamp(this.s + look - b.length, c.r0 * 1.1, c.length)).p);
    if (this.s < b.r0 * 1.2 && b.parent) for (const c of b.parent.children) if (c !== b) opts.push(at(c, c.r0 * 1.4).p);
    let best = null, bd = -2; for (const o of opts) { const d = norm(sub(o, this.p)), k = dot(d, this.F); if (k > bd) { bd = k; best = d; } }
    return { dir: best || this.F, align: bd };
  }
  locate() {
    const fam = family(this.b); let best = this.b, bd = branchDist(this.b, ...this.p).d - 0.25;
    for (const f of fam) { const d = branchDist(f, ...this.p).d; if (d < bd) { bd = d; best = f; } }
    const changed = best !== this.b; this.b = best; this.s = branchDist(best, ...this.p).s; return changed;
  }
  /** Move the insertion tube. mm > 0 advances. Returns how far the tip actually moved. */
  insert(mm) { let moved = 0; const sg = Math.sign(mm); let left = Math.abs(mm); while (left > 1e-4) { const d = Math.min(STEP, left); const m = sg > 0 ? this.fwd(d) : this.back(d); moved += m; if (m < d * 0.05) break; left -= d; } return moved; }
  fwd(ds) {
    const h = this.heading(), k = h.align > 0.35 ? this.assist * clamp((h.align - 0.35) / 0.45, 0, 1) : 0;
    let v = norm(add(mul(this.F, 1 - k), mul(h.dir, k))), q = mad(this.p, v, ds); const fam = family(this.b);
    // Too narrow ahead: the scope wedges.
    const own = this.nextRadius(q); this.wedged = own < this.rs * 1.02 && dot(v, at(this.b, this.s).t) > 0.2;
    if (this.wedged) return 0;
    if (this.block?.(q, v)) { this.bump(1); return 0; }
    const room = Math.min(this.rs, own * 0.96); let d = lumenD(fam, ...q), push = 0;
    for (let i = 0; i < 3 && d > -room; i++) { const g = lumenGrad(fam, ...q), m = d + room + 0.01; q = mad(q, g, -m); push += m; d = lumenD(fam, ...q); }
    const moved = sub(q, this.p), adv = dot(moved, v);
    if (push > ds * 0.5 && own > this.rs * 1.22) this.bump(push / ds);
    if (d > -room * 0.9 || adv < ds * 0.12) { const b = this.b; if (this.s > b.length - this.rs * 2.2 && b.children.every((c) => c.r0 < this.rs * 1.04)) this.wedged = true; return 0; }
    this.p = q; const dir = norm(moved), S0 = this.S; this.S = norm(lerp3(this.S, dir, clamp(ds / (this.rs * 2 + 2.5), 0, 0.5)));
    const F0 = this.F; this.F = norm(lerp3(this.F, v, k * clamp(ds / 7, 0, 1))); this.U = transport(this.U, F0, this.F);
    this.travel += ds; this.depth += ds; this.acc += ds;
    if (this.acc >= STEP) { this.acc = 0; this.trail.push({ p: this.p, S: this.S }); }
    this.locate(); return ds;
  }
  nextRadius(q) { let m = 0; for (const f of [this.b, ...this.b.children]) { const h = branchDist(f, ...q); if (h.d < 0.6) m = Math.max(m, f.r0 + (f.r1 - f.r0) * (h.s / f.length)); } return m || this.b.r1; }
  back(ds) {
    this.wedged = false; if (this.trail.length < 2) return 0;
    let left = ds; const S0 = this.S;
    while (left > 1e-4 && this.trail.length > 1) { const t = this.trail[this.trail.length - 1], d = dist(this.p, t.p);
      if (d > left) { this.p = lerp3(this.p, t.p, left / d); left = 0; } else { this.p = t.p; this.S = t.S; left -= d; if (d < 1e-3 || left > 0) this.trail.pop(); } }
    if (this.S !== S0) { const F0 = this.F, ax = cross(S0, this.S), sn = len(ax); if (sn > 1e-6) { this.F = norm(rotate(this.F, mul(ax, 1 / sn), Math.asin(clamp(sn, 0, 1)))); this.U = transport(this.U, F0, this.F); } }
    const F1 = this.F; this.F = norm(lerp3(this.F, this.S, clamp(ds / 16, 0, 0.3))); this.U = transport(this.U, F1, this.F);
    this.travel += ds; this.depth = Math.max(0, this.depth - ds); this.locate(); return ds;
  }
  bump(k) { this.touch = Math.min(1, this.touch + 0.25 * Math.min(k, 2)); if (this.cool <= 0) { this.contacts++; this.cool = 0.8; } }
  /** Housekeeping per frame. */
  tick(dt) {
    this.cool -= dt; this.touch = Math.max(0, this.touch - dt * 1.6);
    const fam = family(this.b); let t = 0, q = this.p; for (let i = 0; i < 24 && t < 60; i++) { const d = -lumenD(fam, ...mad(this.p, this.F, t)); if (d < 0.12) break; t += Math.max(d * 0.9, 0.12); }
    this.ahead = t; if (t < this.rs * 1.15) this.redout += dt;
  }
  /** Turn and bend toward a point the way a hand would: roll about the shaft until it lies above or below, then flex. */
  steer(aim, dt) {
    const d = norm(sub(aim, this.p)), R = cross(this.F, this.U), u = cross(R, this.S), off = Math.acos(clamp(dot(d, this.F), -1, 1)), ang = Math.acos(clamp(dot(d, this.S), -1, 1)), m = 2.6 * dt;
    if (off < 0.04) return off; const r1 = Math.atan2(dot(d, R), dot(d, u)), r2 = r1 - (Math.sign(r1) || 1) * Math.PI, cost = (r, side) => Math.abs(r) + (Math.abs(this.roll + r) <= MAX_ROLL ? 0 : 9) + (this.way === side ? 0 : 0.9);
    const up = cost(r1, 1) <= cost(r2, -1), a = ang < 0.05 ? 0 : up ? r1 : r2; this.way = up ? 1 : -1; this.torque(clamp(a, -m, m)); const want = (up ? 1 : -1) * ang * Math.max(0, Math.cos(a)); this.bend(clamp(want - this.flex, -m, m)); return off;
  }
  /** Drive toward a branch with ordinary control movements. Used for hints and by the tests. */
  auto(target, dt, speed = 14) {
    if (this.b !== target && !isAncestor(this.b, target)) { this.insert(-speed * 1.4 * dt); this.redo = 4 + this.b.r0; return false; }
    if (this.redo > 0) { const d = Math.min(this.redo, speed * dt); this.redo -= d; this.insert(-d); this.tight = 1; return false; }
    let next = this.b, s = this.s + Math.max(5, this.b.r0 * 1.3), aim;
    if (this.b !== target && s > this.b.length) { let c = target; while (c.parent !== this.b) c = c.parent; aim = at(c, clamp(s - this.b.length, c.r0 * 1.6, c.length)).p; }
    else aim = at(this.b, Math.min(this.b.length, s)).p;
    const off = this.steer(aim, dt);
    if (this.tight && s < this.b.length) this.tight = 0; if (off < (this.tight ? 0.12 : 0.5)) this.insert(speed * dt * clamp(1.2 - off * 1.6, 0.2, 1));
    return this.b === target;
  }
}
