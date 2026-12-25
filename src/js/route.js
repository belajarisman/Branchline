// The hand-drawn route map: one circle per split, orifices placed where the scope will see them.
import { byId, at, mouthFrame, colorVar, code, pathTo } from './airway.js';
import { sub, dot, mad } from './vec.js';
import { h, s } from './ui.js';
import { L } from './i18n.js';

const DIR = { anterior: L('anterior', 'anterior'), posterior: L('posterior', 'posterior'), medial: L('medial', 'medial'), lateral: L('lateral', 'lateral'), cranial: L('cranial', 'kranial'), caudal: L('caudal', 'kaudal'), left: L('left', 'kiri'), right: L('right', 'kanan') };
const AB = { anterior: 'ant', posterior: 'post', medial: 'med', lateral: 'lat', cranial: L('cran', 'kran'), caudal: L('caud', 'kaud'), left: L('left', 'kiri'), right: L('right', 'kanan') };

/** Anatomical directions visible round the rim for a camera frame. side: 'R' | 'L' | '' */
export function rimLabels(frame, side) {
  const ax = [[[1, 0, 0], side === 'R' ? 'medial' : side === 'L' ? 'lateral' : 'left'], [[-1, 0, 0], side === 'R' ? 'lateral' : side === 'L' ? 'medial' : 'right'], [[0, -1, 0], 'anterior'], [[0, 1, 0], 'posterior'], [[0, 0, 1], 'cranial'], [[0, 0, -1], 'caudal']];
  const out = ax.map(([v, t]) => { const x = dot(v, frame.right), y = dot(v, frame.up); return { t, x, y, m: Math.hypot(x, y) }; }).sort((a, b) => b.m - a.m).slice(0, 4);
  return out.filter((o) => o.m > 0.6).map((o) => ({ k: o.t, t: DIR[o.t], a: Math.atan2(o.x, o.y) }));
}
/** Screen positions of the child orifices at the end of `parent`, in units of the parent lumen. */
export function orifices(parent, target) {
  const f = mouthFrame(parent, target), e = parent.pts[parent.pts.length - 1];
  const o = parent.children.map((c) => { const d = sub(at(c, Math.min(c.length, c.r0 * 1.7 + 1.5)).p, e), z = Math.max(0.6, dot(d, f.f) + parent.r1 * 1.1); return { c, x: (dot(d, f.right) / z) * 0.72, y: (dot(d, f.up) / z) * 0.72, r: Math.min(0.42, (c.r0 / parent.r1) * 0.40) }; });
  for (const q of o) { const m = Math.hypot(q.x, q.y), lim = 0.93 - q.r; if (m > lim) { q.x *= lim / m; q.y *= lim / m; } }
  for (let n = 0; n < 24; n++) for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) { const a = o[i], b = o[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, want = (a.r + b.r) * 1.08; if (d < want) { const k = (want - d) / 2 / d; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; } }
  return { list: o, frame: f };
}
export function pict(parent, chosen, { size = 120, rim = true, names = false } = {}) {
  const { list, frame } = orifices(parent, chosen || parent.children[0]), g = s('g', { class: 'spin' });
  g.append(s('circle', { r: 50, class: 'lum' }), s('path', { d: 'M0-50v7', class: 'tick' }));
  for (const o of list) { const on = o.c === chosen, x = o.x * 50, y = -o.y * 50, r = Math.max(9, o.r * 50); g.append(s('circle', { cx: x, cy: y, r, class: on ? 'ori on' : 'ori', style: on ? `--c:${colorVar(o.c)}` : null })); if (on) g.append(s('circle', { cx: x, cy: y, r: r * 0.34, class: 'dot' })); }
  const lab = s('g', { class: 'labs' }); if (rim) for (const l of rimLabels(frame, (chosen || parent).side)) lab.append(s('text', { class: 'rim', 'data-a': l.a, x: Math.sin(l.a) * 67, y: -Math.cos(l.a) * 59 + 4.6, 'text-anchor': 'middle' }, AB[l.k]));
  const v = s('svg', { viewBox: rim ? '-81 -70 162 140' : '-54 -54 108 108', width: size, class: 'pict', role: 'img', 'aria-label': (() => { const p = code(parent), c = chosen && code(chosen); return L(`Split at ${p.en}${c ? ', take ' + c.en : ''}`, `Percabangan ${p.id}${c ? ', ambil ' + c.id : ''}`); })() }, g, lab); v.frame = frame;
  /** Turn the drawing so it matches the live camera. */
  v.turn = (U, F) => { const ux = dot(frame.up, mad(U, F, 0)), rx = dot(frame.up, [F[1] * U[2] - F[2] * U[1], F[2] * U[0] - F[0] * U[2], F[0] * U[1] - F[1] * U[0]]), a = Math.atan2(rx, ux); g.setAttribute('transform', `rotate(${(a * 180) / Math.PI})`); for (const t of lab.children) { const q = +t.dataset.a + a; t.setAttribute('x', Math.sin(q) * 67); t.setAttribute('y', -Math.cos(q) * 59 + 4.6); } };
  return v;
}
/** Ordered splits along a path of branch ids: [{parent, child}] */
export const splits = (ids) => { const p = pathTo(byId.get(ids[ids.length - 1])), o = []; for (let i = 1; i < p.length; i++) if (p[i - 1].children.length > 1) o.push({ parent: p[i - 1], child: p[i] }); return o; };
export class RouteCard {
  constructor(ids, { from = 0, live = true } = {}) { this.live = live; this.from = from; this.el = h('ol.route'); this.set(ids); }
  set(ids) { this.steps = splits(ids).slice(this.from); this.el.replaceChildren(...this.steps.map((q) => { const p = pict(q.parent, q.child, { size: 132 }); q.svg = p; return (q.el = h('li', {}, p, h('span.nm', {}, h('i', { style: { background: colorVar(q.child) } }), code(q.child)))); })); this.cur = -1; if (!this.live) requestAnimationFrame(() => { this.el.scrollTop = this.el.scrollLeft = 1e6; }); }
  update(sim) { // highlight the split coming up and spin its drawing with the scope
    const on = this.steps.findIndex((q) => q.parent === sim.b); let i = on; if (i < 0) { const k = this.steps.findIndex((q) => q.child === sim.b); i = k >= 0 ? k + (k + 1 < this.steps.length ? 1 : 0) : -1; }
    if (i !== this.cur) { this.steps.forEach((q, k) => { q.el.classList.toggle('now', k === i); q.el.classList.toggle('done', i >= 0 && k < i); }); this.cur = i; if (i >= 0) { const e = this.steps[i].el, p = this.el; p.scrollTo({ left: e.offsetLeft - p.offsetLeft - (p.clientWidth - e.clientWidth) / 2, top: e.offsetTop - p.offsetTop - 8, behavior: 'smooth' }); } }
    if (this.live && i >= 0) this.steps[i].svg.turn(sim.U, sim.F); return i;
  }
}
