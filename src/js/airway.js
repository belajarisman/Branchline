// The airway tree: lookup, names, lumen distance field and centreline queries.
import { AIRWAY } from './airway-data.js';
import { L } from './i18n.js';
import { skin } from './theme.js';
import { sub, mad, dot, len, norm, lerp3, clamp, transport, cross, dist } from './vec.js';


const N2 = (a, b, c, d) => [L(a, c), L(b, d)]; // full and short name, English then Indonesian
const NAMES = {
  T: N2('Trachea', 'Trachea', 'Trakea', 'Trakea'), RMB: N2('Right main bronchus', 'Right main', 'Bronkus utama kanan', 'Utama kanan'), LMB: N2('Left main bronchus', 'Left main', 'Bronkus utama kiri', 'Utama kiri'),
  RUL: N2('Right upper lobe bronchus', 'RUL', 'Bronkus lobus atas kanan', 'Lobus atas kanan'), BI: N2('Bronchus intermedius', 'Intermedius', 'Bronkus intermedius', 'Intermedius'), RML: N2('Middle lobe bronchus', 'RML', 'Bronkus lobus medius', 'Lobus medius'),
  RBT: N2('Right lower lobe bronchus', 'RLL', 'Bronkus lobus bawah kanan', 'Lobus bawah kanan'), RBS: N2('Right basal trunk', 'Basal trunk', 'Trunkus basal kanan', 'Trunkus basal'), RB910: N2('Right B9+10 stem', 'B9+10', 'Batang B9+10 kanan', 'B9+10'),
  LUL: N2('Left upper lobe bronchus', 'LUL', 'Bronkus lobus atas kiri', 'Lobus atas kiri'), LUD: N2('Left upper division bronchus', 'Upper division', 'Bronkus divisi atas kiri', 'Divisi atas'), LLB: N2('Lingular bronchus', 'Lingula', 'Bronkus lingula', 'Lingula'),
  LLL: N2('Left lower lobe bronchus', 'LLL', 'Bronkus lobus bawah kiri', 'Lobus bawah kiri'), LBT: N2('Left basal trunk', 'Basal trunk', 'Trunkus basal kiri', 'Trunkus basal'), LB910: N2('Left B9+10 stem', 'B9+10', 'Batang B9+10 kiri', 'B9+10'),
};
const ID = { apical: 'apikal', posterior: 'posterior', anterior: 'anterior', lateral: 'lateral', medial: 'medial', superior: 'superior', inferior: 'inferior', horizontal: 'horizontal', basal: 'basal', 'medial basal': 'basal medial', 'anterior basal': 'basal anterior', 'lateral basal': 'basal lateral', 'posterior basal': 'basal posterior', apicoposterior: 'apikoposterior', 'superior lingular': 'lingula superior', 'inferior lingular': 'lingula inferior', 'anteromedial basal': 'basal anteromedial' };
const SEG_NAME = {
  RB1: 'apical', RB2: 'posterior', RB3: 'anterior', RB4: 'lateral', RB5: 'medial', RB6: 'superior', RB7: 'medial basal',
  RB8: 'anterior basal', RB9: 'lateral basal', RB10: 'posterior basal', LB12: 'apicoposterior', LB3: 'anterior',
  LB4: 'superior lingular', LB5: 'inferior lingular', LB6: 'superior', LB8: 'anteromedial basal', LB9: 'lateral basal', LB10: 'posterior basal',
};
export const SEGMENTS = Object.keys(SEG_NAME);
const SUB_NAME = {
  RB1a: 'apical', RB1b: 'anterior', RB2a: 'posterior', RB2b: 'horizontal', RB3a: 'lateral', RB3b: 'medial', RB4a: 'lateral', RB4b: 'medial',
  RB5a: 'superior', RB5b: 'inferior', RB6a: 'superior', RB6b: 'lateral', RB6c: 'medial', RB7a: 'anterior', RB7b: 'posterior', RB8a: 'lateral',
  RB8b: 'basal', RB9a: 'lateral', RB9b: 'basal', RB10a: 'posterior', RB10b: 'lateral', RB10c: 'medial', LB12a: 'apical', LB12b: 'posterior',
  LB12c: 'horizontal', LB3a: 'lateral', LB3b: 'medial', LB3c: 'superior', LB4a: 'lateral', LB4b: 'medial', LB5a: 'superior', LB5b: 'inferior',
  LB6a: 'superior', LB6b: 'lateral', LB6c: 'medial', LB8a: 'lateral', LB8b: 'basal', LB9a: 'lateral', LB9b: 'basal', LB10a: 'posterior',
  LB10b: 'lateral', LB10c: 'medial',
};

export const branches = AIRWAY.map((r, i) => {
  const [id, parent, seg, r0, r1, pts] = r, cum = [0];
  for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + dist(pts[k], pts[k - 1]));
  let min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (const p of pts) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
  return { i, id, parentId: parent, seg: seg || (SEG_NAME[id] ? id : ''), r0, r1, pts, cum, length: cum[cum.length - 1], min, max, children: [] };
});
export const byId = new Map(branches.map((b) => [b.id, b]));
for (const b of branches) {
  b.parent = b.parentId ? byId.get(b.parentId) : null;
  b.depth = b.parent ? b.parent.depth + 1 : 0;
  if (b.parent) b.parent.children.push(b);
  if (!b.seg) { const m = b.id.match(/^([RL]B\d+?)(ab|bc)$/); if (m && SEG_NAME[m[1]]) b.seg = m[1]; }
  b.side = b.id === 'T' ? '' : b.id[0] === 'L' ? 'L' : 'R';
  if (['RMB', 'RUL', 'BI', 'RML'].includes(b.id)) b.side = 'R';
  if (b.id === 'BI') b.side = 'R';
}
const segNo = (seg) => { const m = seg.match(/^[RL]B(\d+)/); return m ? (seg === 'LB12' ? 1 : +m[1]) : 0; };
/** Colour of a branch in the current look: one hue per lobe, one shade per segment. colorVar is the same for the page. */
export const colorOf = (b) => skin.seg[segNo(b.seg)];
export const colorVar = (b) => `var(--s${segNo(b.seg)})`, colorText = (b) => `var(--t${segNo(b.seg)})`;

/** Generation as used in the game: trachea 0, main 1, lobar 2, segmental 3, subsegmental 4, i/ii 5 ... */
export function generation(b) {
  if (b.id === 'T') return 0;
  if (b.id === 'RMB' || b.id === 'LMB') return 1;
  if (!b.seg) return 2;
  if (b.id === b.seg || /^[RL]B\d+(ab|bc)$/.test(b.id)) return 3;
  let r = b.id.slice(b.seg.length), g = 3;
  for (const t of [/^[abc]/, /^i{1,2}/, /^[αβ]/, /^[xy]/]) { const m = r.match(t); if (m) { g++; r = r.slice(m[0].length); } }
  return g;
}
/** Code as printed: LB12c becomes "Left B1+2c" or "B1+2c kiri". */
export function code(b, side = true) {
  if (!b.seg) return NAMES[b.id][1];
  const s = b.id.slice(1).replace(/^B12/, 'B1+2').replace(/ab$/, 'a+b').replace(/bc$/, 'b+c'), r = b.side === 'R';
  return side ? L(`${r ? 'Right' : 'Left'} ${s}`, `${s} ${r ? 'kanan' : 'kiri'}`) : s;
}
/** The name as it reads inside a sentence: "the right main bronchus", "right B3". */
export const inText = (b) => { const n = b.seg ? code(b) : fullName(b), d = (s) => s.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()); return L(b.seg ? d(n.en) : `the ${d(n.en)}`, d(n.id)); };
export const segCode = (seg) => seg.replace(/^([RL])B12$/, '$1B1+2');
/** What kind of branch it is, without the code: "apical segmental bronchus". */
export function kind(b) {
  if (NAMES[b.id]) return L('', '');
  if (b.id === b.seg) return L(`${SEG_NAME[b.seg]} segmental bronchus`, `bronkus segmental ${ID[SEG_NAME[b.seg]]}`);
  if (SUB_NAME[b.id]) return L(`${SUB_NAME[b.id]} subsegmental bronchus`, `bronkus subsegmental ${ID[SUB_NAME[b.id]]}`);
  if (/(ab|bc)$/.test(b.id)) return L(`common stem in the ${SEG_NAME[b.seg]} segment`, `batang bersama di segmen ${ID[SEG_NAME[b.seg]]}`);
  const s = b.id.match(/^([RL]B\d+[abc])/)[1], c = code(byId.get(s), false); return L(`beyond ${c} (${SUB_NAME[s]})`, `lanjutan ${c} (${ID[SUB_NAME[s]]})`);
}
export function fullName(b) { if (NAMES[b.id]) return NAMES[b.id][0]; const c = code(b), k = kind(b); return L(`${c.en}, ${k.en}`, `${c.id}, ${k.id}`); }
export const segName = (seg) => L(SEG_NAME[seg], ID[SEG_NAME[seg]]);

export const pathTo = (b) => { const p = []; while (b) { p.unshift(b); b = b.parent; } return p; };
export const isAncestor = (a, b) => { while (b) { if (a === b) return true; b = b.parent; } return false; };

// ---- geometry ---------------------------------------------------------------------------
/** Point, tangent and radius at arc length s along branch b. */
export function at(b, s) {
  s = clamp(s, 0, b.length); let k = 1; while (k < b.pts.length - 1 && b.cum[k] < s) k++;
  const L = b.cum[k] - b.cum[k - 1], t = (s - b.cum[k - 1]) / L;
  return { p: lerp3(b.pts[k - 1], b.pts[k], t), t: norm(sub(b.pts[k], b.pts[k - 1])), r: b.r0 + (b.r1 - b.r0) * (s / b.length) };
}
export const startDir = (b) => at(b, b.length * 0.7).t;

/** Distance from p to branch b's lumen surface (negative inside), plus arc length s. */
const hit = { d: 0, s: 0, q: 0 };
export function branchDist(b, x, y, z) {
  let best = 1e9, bs = 0, bq = 0; const P = b.pts, C = b.cum, dr = (b.r1 - b.r0) / b.length;
  for (let k = 1; k < P.length; k++) {
    const a = P[k - 1], c = P[k], ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], l2 = ux * ux + uy * uy + uz * uz;
    let t = ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = x - a[0] - ux * t, dy = y - a[1] - uy * t, dz = z - a[2] - uz * t, q = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const s = C[k - 1] + (C[k] - C[k - 1]) * t, d = q - (b.r0 + dr * s);
    if (d < best) { best = d; bs = s; bq = q; }
  }
  // Horseshoe cross-section: the back wall of trachea and main bronchi is flat and membranous.
  if (b.depth < 2 && best > -b.r0) {
    const h = at(b, bs), v = y - h.p[1], f = clamp((v / (bq + 1e-6) - 0.45) / 0.55, 0, 1);
    best += f * f * (3 - 2 * f) * b.r0 * 0.26 * clamp(bq / b.r0, 0, 1);
  }
  hit.d = best; hit.s = bs; hit.q = bq; return hit;
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

/** Branches close enough in the tree to share a lumen with b. */
export function family(b) {
  if (b.family) return b.family;
  const s = new Set([b]);
  const up = b.parent, gp = up && up.parent;
  for (const c of b.children) { s.add(c); for (const g of c.children) s.add(g); }
  if (up) { s.add(up); for (const c of up.children) { s.add(c); } }
  if (gp) { s.add(gp); for (const c of gp.children) s.add(c); if (gp.parent) s.add(gp.parent); }
  return (b.family = [...s].sort((x, y) => x.i - y.i));
}
export const related = (a, b) => a.parent === b || b.parent === a || (a.parent && a.parent === b.parent);
/** Smoothly blended lumen distance over a list of branches. Negative inside the airway. */
export function lumen(list, x, y, z) {
  let d = 1e9, near = null, s = 0;
  for (let i = 0; i < list.length; i++) {
    const b = list[i], h = branchDist(b, x, y, z);
    if (h.d < (near ? near.d : 1e9)) near = { b, d: h.d, s: h.s, q: h.q };
    d = i ? smin(d, h.d, Math.min(1.6, b.r0 * 0.42)) : h.d;
  }
  return { d, near };
}
export function lumenD(list, x, y, z) {
  let d = 1e9;
  for (let i = 0; i < list.length; i++) { const b = list[i], v = branchDist(b, x, y, z).d; d = i ? smin(d, v, Math.min(1.6, b.r0 * 0.42)) : v; }
  return d;
}
export function lumenGrad(list, x, y, z, e = 0.05) {
  return norm([lumenD(list, x + e, y, z) - lumenD(list, x - e, y, z), lumenD(list, x, y + e, z) - lumenD(list, x, y - e, z), lumenD(list, x, y, z + e) - lumenD(list, x, y, z - e)]);
}
/** Nearest branch to a point in the whole tree. */
export function nearest(p, filter) {
  let best = null, bd = 1e9;
  for (const b of branches) {
    if (filter && !filter(b)) continue;
    const m = Math.max(b.min[0] - p[0], p[0] - b.max[0], b.min[1] - p[1], p[1] - b.max[1], b.min[2] - p[2], p[2] - b.max[2]) - b.r0;
    if (m > bd) continue;
    const h = branchDist(b, p[0], p[1], p[2]); if (h.d < bd) { bd = h.d; best = { b, d: h.d, s: h.s }; }
  }
  return best;
}

// ---- reference orientation ----------------------------------------------------------------
// Screen-up for a branch's mouth, following how the scope arrives there: neutral roll with
// anterior at 12 o'clock for middle lobe, lingula and lower lobes; a quarter turn toward the
// side for the upper lobes. This is what makes Kurimoto's CT turns come out right.
export const lobeOf = (b) => {
  for (const [id, l] of [['RUL', 'RUL'], ['RML', 'RML'], ['RBT', 'RLL'], ['RB6', 'RLL'], ['LUD', 'LUL'], ['LLB', 'Lingula'], ['LLL', 'LLL']]) if (isAncestor(byId.get(id), b)) return l;
  return '';
};
export const CT_TURN = { RUL: 'ccw', LUL: 'cw', RML: 'mirror', Lingula: 'mirror', RLL: 'mirror', LLL: 'mirror' };
export function mouthFrame(parent, target) {
  // Frame for looking at the split at the distal end of `parent`.
  const lobe = lobeOf(target || parent), path = pathTo(parent);
  let t = at(path[0], path[0].length).t, up = [0, -1, 0];
  const seed = lobe === 'RUL' ? [-1, 0, 0] : lobe === 'LUL' ? [1, 0, 0] : [0, -1, 0];
  up = transport(seed, [0, 0, -1], t);
  for (const b of path.slice(1)) { const n = at(b, b.length).t; up = transport(up, t, n); t = n; }
  return { f: t, up, right: cross(t, up) };
}
/** Clock hour (1-12, float) at which child c's lumen appears in a given frame. */
export function clockOf(frame, c) {
  const d = sub(at(c, Math.min(c.length, c.r0 * 3 + 3)).p, c.pts[0]);
  const x = dot(d, frame.right), y = dot(d, frame.up), a = Math.atan2(x, y);
  let h = (a / (2 * Math.PI)) * 12; if (h <= 0) h += 12; return h;
}
export const clockText = (h) => { const r = Math.round(h) % 12 || 12; return `${r} o'clock`; };
