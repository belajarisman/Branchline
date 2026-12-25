// Moving fluid in the scope picture: lidocaine sprayed down the channel, saline, blood, and suction.
import { lumenD, family } from './airway.js';
import { add, sub, mul, mad, norm, cross, dist, clamp, lerp3 } from './vec.js';
import { channel } from './props.js';
import { calm } from './ui.js';

const TINT = { lido: [226, 247, 255], saline: [240, 250, 255], blood: [150, 10, 18], mucus: [236, 220, 164], clear: [250, 226, 214] };
export class Fx {
  constructor() { this.p = []; this.film = []; this.jet = null; this.suck = 0; this.fluid = 'clear'; this.t = 0; }
  /** Push fluid down the working channel for a moment. */
  spray(kind = 'lido', time = 0.75) { this.jet = { kind, left: time, time }; }
  tick(dt, sim, sucking) {
    this.t += dt; if (!dt) return; const C = channel(sim), R = cross(sim.F, sim.U), few = calm() ? 0.35 : 1, fam = family(sim.b), rnd = () => Math.random() - 0.5;
    if (this.jet) { const j = this.jet; j.left -= dt; this.acc = (this.acc || 0) + dt * 170 * few; const o = C(1.45, -1.6, 1.2), aim = norm(sub(C(0, 0, 13), o));
      while (this.acc > 1) { this.acc--; const v = norm(add(aim, add(mul(R, rnd() * 0.5), mul(sim.U, rnd() * 0.5)))); this.p.push({ k: j.kind, p: mad(o, v, Math.random() * 1.2), v: mul(v, 34 + Math.random() * 22), r: 0.05 + Math.random() * 0.13, life: 1.4 }); } if (j.left <= 0) this.jet = null; }
    this.suck += ((sucking ? 1 : 0) - this.suck) * (1 - Math.exp(-dt * 9)); if (this.suck < 0.01) this.suck = 0;
    if (sucking) { this.sac = (this.sac || 0) + dt * 34 * few; while (this.sac > 1) { this.sac--; const a = Math.random() * 6.283, z = 5 + Math.random() * 11, r = sim.b.r0 * (0.7 + Math.random() * 0.4), q = add(mad(sim.p, sim.F, z), add(mul(R, Math.cos(a) * r), mul(sim.U, Math.sin(a) * r))); q[1] += r * 0.5; this.p.push({ k: this.fluid, p: q, v: [0, 0, 0], r: 0.1 + Math.random() * 0.2, life: 2, in: 1, w: rnd() * 5 }); } }
    const mouth = C(1.5, -1.7, 0.7);
    for (const d of this.p) { d.life -= dt; const old = d.p; if (d.in) { const to = sub(mouth, d.p), l = Math.hypot(...to); if (l < 0.9 || !sucking) { d.life -= sucking ? 9 : dt * 3; } const n = mul(to, 1 / (l + 1e-6)), sw = cross(n, sim.F); d.v = add(mul(d.v, 0.9), add(mul(n, 5 + 34 / (l + 1)), mul(sw, d.w * 0.3))); }
      else d.v[1] += 42 * dt; d.q = old; d.p = mad(d.p, d.v, dt); if (!d.in && lumenD(fam, ...d.p) > -0.12) { d.life = 0; if (this.film.length < 46) this.film.push({ p: old, r: d.r * 3.2, k: d.k, life: 2.6, t: 2.6 }); } }
    this.p = this.p.filter((d) => d.life > 0); for (const f of this.film) { f.life -= dt * (sucking ? 2.4 : 1); f.r += dt * 0.12; f.p = [f.p[0], f.p[1] + dt * 0.5, f.p[2]]; } this.film = this.film.filter((f) => f.life > 0);
  }
  draw(g, w, view, sim) {
    const S = (p) => { const v = view.project(p); return v && v.z > 0.5 ? [v.x * w, v.y * w, v.z] : null; }, px = (r, z) => clamp((r / z / view.cam.tan) * w * 0.5, 0.7, w * 0.06), C = (k, a) => `rgba(${TINT[k]},${a})`; g.save(); g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, 7); g.clip(); g.lineCap = 'round';
    for (const f of this.film) { const s = S(f.p); if (!s) continue; const a = clamp(f.life / f.t, 0, 1), r = px(f.r, s[2]); g.fillStyle = C(f.k, 0.2 * a); g.beginPath(); g.ellipse(s[0], s[1], r * 1.3, r * 0.85, 0.3, 0, 7); g.fill(); g.fillStyle = `rgba(255,255,255,${0.62 * a})`; g.beginPath(); g.ellipse(s[0] - r * 0.4, s[1] - r * 0.3, r * 0.34, r * 0.16, 0.3, 0, 7); g.fill(); }
    if (this.jet) { const e = S(channel(sim)(1.45, -1.6, 1.9)), a = S(channel(sim)(0, 0, 13)); if (e && a) { const k = clamp(this.jet.left / this.jet.time * 3, 0, 1), dx = a[0] - e[0], dy = a[1] - e[1], n = Math.hypot(dx, dy) || 1, nx = -dy / n, ny = dx / n, q = g.createLinearGradient(e[0], e[1], a[0], a[1]); q.addColorStop(0, C(this.jet.kind, 0.5 * k)); q.addColorStop(1, C(this.jet.kind, 0)); g.fillStyle = q; g.beginPath(); g.moveTo(e[0] - nx * w * 0.06, e[1] - ny * w * 0.06); g.lineTo(a[0] - nx * w * 0.13, a[1] - ny * w * 0.13); g.lineTo(a[0] + nx * w * 0.13, a[1] + ny * w * 0.13); g.lineTo(e[0] + nx * w * 0.06, e[1] + ny * w * 0.06); g.fill(); } }
    for (const d of this.p) { const s = S(d.p), q = d.q && S(d.q); if (!s) continue; if (d.in && s[2] < 1.4) continue; const r = Math.min(px(d.r, s[2]), w * (d.in ? 0.0105 : 0.018)), a = clamp(d.life * 2, 0, 1); if (q) { let tx = (q[0] - s[0]) * 2.2, ty = (q[1] - s[1]) * 2.2; const tl = Math.hypot(tx, ty), mx = w * 0.13; if (tl > mx) { tx *= mx / tl; ty *= mx / tl; } g.strokeStyle = C(d.k, (d.in ? 0.72 : 0.5) * a); g.lineWidth = r * (d.in ? 1.7 : 1.1); g.beginPath(); g.moveTo(s[0] + tx, s[1] + ty); g.lineTo(s[0], s[1]); g.stroke(); } g.fillStyle = C(d.k, 0.85 * a); g.beginPath(); g.arc(s[0], s[1], r, 0, 7); g.fill(); g.fillStyle = `rgba(255,255,255,${0.7 * a})`; g.beginPath(); g.arc(s[0] - r * 0.3, s[1] - r * 0.3, r * 0.3, 0, 7); g.fill(); }
    if (this.suck) { // the channel mouth at the picture edge, with fluid spiralling in
      const x = w * 0.835, y = w * 0.845, r = w * 0.052, k = this.suck; g.globalAlpha = k; const q = g.createRadialGradient(x, y, r * 0.4, x, y, r * 4.4); q.addColorStop(0, C(this.fluid, 0.5)); q.addColorStop(1, C(this.fluid, 0)); g.fillStyle = q; g.beginPath(); g.arc(x, y, r * 4.4, 0, 7); g.fill();
      g.strokeStyle = C(this.fluid, 0.62); for (let i = 0; i < 7; i++) { const a = i * 0.9 - this.t * 7, f = (i * 0.37 + this.t * 1.5) % 1, R = r * (1 + (1 - f) * 2.7); g.lineWidth = r * 0.17 * f; g.beginPath(); g.arc(x, y, R, a, a + 0.9); g.stroke(); }
      g.fillStyle = '#05080c'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#c9ced4'; g.lineWidth = r * 0.24; g.stroke(); g.fillStyle = C(this.fluid, 0.75); g.beginPath(); g.ellipse(x, y, r * 0.62, r * (0.3 + 0.18 * Math.sin(this.t * 19)), this.t * 5, 0, 7); g.fill(); g.globalAlpha = 1; }
    g.restore();
  }
}
