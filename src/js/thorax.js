// Shape of the synthetic chest around the airway tree. Shared by the CT renderer and by
// the script that grows the peripheral airways, so bronchi always stay inside lung.
import { clamp } from './vec.js';

const APEX = 98;
/** Inner chest wall half-width / half-depth at height z. */
export function wall(z) {
  const g = z > 0 ? Math.pow(Math.max(0, 1 - Math.pow(z / APEX, 2.6)), 0.5) : 1;
  return { a: 46 + 88 * g, b: 20 + 74 * g, g };
}
export const diaphragm = (x, y) => {
  const dx = Math.abs(x) - 62, dy = y + 8;
  return -(x < 0 ? 108 : 114) - 0.010 * (dx * dx + dy * dy);
};
/** >0 inside the inner chest wall, roughly in mm. */
export function wallDepth(x, y, z) {
  const w = wall(z), u = Math.abs(x) / w.a, v = Math.abs(y + 2) / w.b;
  const q = Math.pow(Math.pow(u, 2.3) + Math.pow(v, 2.3), 1 / 2.3);
  return (1 - q) * Math.min(w.a, w.b);
}
const ell = (x, y, z, c, r) => {
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2];
  return (Math.sqrt(a * a + b * b + d * d) - 1) * Math.min(r[0], r[1], r[2]);
};
/** <0 inside the mediastinum / heart / spine (without the hila). */
export function mediastinum(x, y, z) {
  const hw = 27 - 11 * clamp((-z - 22) / 34, 0, 1), hd = 66; // narrows below the hila
  const u = x / hw, v = (y + 8) / hd;
  let d = (Math.sqrt(u * u + v * v) - 1) * hw;
  d = Math.min(d, ell(x, y, z, HEART.c, HEART.r));
  d = Math.min(d, Math.hypot(x, y - 62) - 22);           // spine and paravertebral tissue
  d = Math.min(d, Math.hypot(x - 25, y - 38) - 14);       // descending aorta
  return d;
}
export const HEART = { c: [23, -44, -78], r: [45, 38, 42] };
/** >0 inside aerated lung; approximate distance in mm to the nearest non-lung surface. */
export function lungDepth(x, y, z) {
  if (z > APEX - 3) return -1;
  return Math.min(wallDepth(x, y, z), mediastinum(x, y, z), (z - diaphragm(x, y)) * 0.8);
}
