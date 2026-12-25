// Phase 1: scroll the thin-section CT and follow the bronchus to the lesion.
import { skin } from './theme.js';
import { byId, at, code, fullName, isAncestor, generation, nearest, lobeOf, CT_TURN, colorOf, branchDist } from './airway.js';
import { CT, lesionDist } from './ct.js';
import { clamp, lerp } from './vec.js';
import { h, ask, sound, legend } from './ui.js';
import { RouteCard } from './route.js';
import { L, put, low, live } from './i18n.js';
import { buzz } from './prefs.js';

const N = 440;
export class CtPhase {
  constructor(run, stage) {
    this.run = run; this.ct = new CT(run.case.lesion); const c = run.case, g = run.guided, st = byId.get(c.start), e = st.pts[st.pts.length - 1], T = c.lesion.c; this.held = new Set(); this.sel = -1; this.cross2 = null;
    this.trace = run.route?.length ? run.route : [c.start]; this.home = { cx: (e[0] + T[0]) / 2, cy: (e[1] + T[1]) / 2, fov: Math.max(104, Math.hypot(e[0] - T[0], e[1] - T[1]) * 1.55 + 36) }; this.view = { ...this.home };
    this.z = this.zt = Math.round(e[2]); this.zmin = Math.round(Math.min(e[2], T[2]) - 34); this.zmax = Math.round(Math.max(e[2], T[2]) + 34);
    this.cv = h('canvas.ct', { width: N, height: N, tabindex: 0, role: 'application', 'aria-label': L('Axial CT slice. W and S change slice.', 'Irisan CT aksial. W dan S untuk pindah irisan.') }); this.ov = h('canvas.over', { width: N * 2, height: N * 2 }); this.ctx = this.cv.getContext('2d'); this.ox = this.ov.getContext('2d');
    this.rail = h('input.rail', { type: 'range', id: 'slice', min: this.zmin, max: this.zmax, step: 1, value: this.z, 'aria-label': L('Slice position', 'Posisi irisan'), oninput: () => { this.zt = this.z = +this.rail.value; } }); this.ticks = h('div.ticks');
    this.msg = h('p.say', { role: 'status' }); this.card = new RouteCard(this.trace, { from: 0, live: false }); this.where = h('p.now'); this.lock = h('button.go', { type: 'button', onclick: () => this.finish() }, L('Confirm this route', 'Tetapkan rute ini')); this.undo = h('button.ghost', { type: 'button', onclick: () => this.back() }, L('Go back', 'Mundur'));
    this.wide = h('button.ghost', { type: 'button', onclick: () => this.zoom() }, L('Whole chest', 'Seluruh toraks'));
    const nudge = (d, t, aria) => { const b = h('button.nudge', { type: 'button', 'aria-label': aria, onclick: () => this.go(this.zt + d) }, t); return b; };
    stage.set('ct', { view: h('div.sq.film', {}, this.cv, this.ov, h('span.rl', {}, 'R'), h('span.ll', {}, 'L')), controls: h('div.ctbar', {}, h('div.slicebar', {}, nudge(-1, L('Feet', 'Kaki'), L('One slice toward the feet', 'Satu irisan ke arah kaki')), h('div.railbox', {}, this.ticks, this.rail), nudge(1, L('Head', 'Kepala'), L('One slice toward the head', 'Satu irisan ke arah kepala'))),
      g ? legend([[['W', 'S'], L('Slices', 'Irisan')], [['A', 'D'], L('Highlight an opening', 'Sorot muara')], [['Enter'], L('Choose', 'Pilih')], [['Backspace'], L('Go back', 'Mundur')], [['Z'], L('Whole chest', 'Seluruh toraks')]]) : legend([[['W', 'S'], L('Slices', 'Irisan')], [['\u2190\u2191\u2193\u2192'], L('Move the crosshair', 'Geser penunjuk')], [['Enter'], L('Choose', 'Pilih')], [['Backspace'], L('Go back', 'Mundur')], [['Z'], L('Whole chest', 'Seluruh toraks')]])),
      left: [h('div.panel.casebox', {}, h('h2', {}, c.title), h('p', {}, c.who, '.'), h('p', {}, c.finding), this.where), h('div.panel.ctacts', {}, h('div.row', {}, this.undo, this.wide), this.lock)], right: h('div.panel.grow.routebox', {}, h('h2', {}, L('Your route map', 'Peta rute Anda')), this.card.el), say: this.msg });
    this.cv.addEventListener('wheel', (e) => { e.preventDefault(); this.acc = (this.acc || 0) - e.deltaY; const n = Math.trunc(this.acc / 40); if (n) { this.acc -= n * 40; this.go(this.zt + clamp(n, -4, 4)); } }, { passive: false });
    let dn = null; this.cv.addEventListener('pointerdown', (e) => { dn = { x: e.clientX, y: e.clientY, z: this.zt, m: 0 }; this.cross2 = null; this.cv.setPointerCapture(e.pointerId); }); this.cv.addEventListener('pointermove', (e) => { if (!dn) return; const d = dn.y - e.clientY; dn.m = Math.max(dn.m, Math.hypot(e.clientX - dn.x, d)); if (dn.m > 8) this.go(dn.z + Math.round(d / 5)); }); this.cv.addEventListener('pointerup', (e) => { if (dn && dn.m <= 8) { const r = this.cv.getBoundingClientRect(); this.tap((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); } dn = null; }); this.cv.addEventListener('pointercancel', () => (dn = null));
    this.key = (e) => this.press(e); this.up = (e) => this.held.delete(e.code); addEventListener('keydown', this.key); addEventListener('keyup', this.up);
    this.wrong = run.traceErrors || 0; this.note(); this.t = 0;
  }
  get tip() { return byId.get(this.trace[this.trace.length - 1]); }
  zoom() { this.big = !this.big; put(this.wide, this.big ? L('Zoom in', 'Perbesar') : L('Whole chest', 'Seluruh toraks')); }
  /** W and S (and the up and down arrows in guided play) scroll; A and D highlight an opening; Enter takes it. */
  press(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || this.locked || document.querySelector('dialog[open]')) return; const g = this.run.guided, c = e.code, btn = e.target.closest?.('button,a,summary'), arrow = c.startsWith('Arrow'), dir = { KeyW: 1, KeyS: -1, ArrowUp: g ? 1 : 0, ArrowDown: g ? -1 : 0 }[c];
    if (dir) { e.preventDefault(); if (!e.repeat) { this.go(this.zt + dir); this.held.add(c); this.wait = 0.26; } return; }
    if (arrow && !g) { e.preventDefault(); this.cross2 ??= [0.5, 0.5]; this.held.add(c); return; }
    const side = { KeyA: -1, ArrowLeft: -1, KeyD: 1, ArrowRight: 1 }[c]; if (side && g) { e.preventDefault(); const k = this.tip.children; if (k.length) { this.sel = this.sel < 0 ? (side > 0 ? 0 : k.length - 1) : (this.sel + side + k.length) % k.length; const b = k[this.sel]; if (!this.cross(b, this.zt)) this.go(at(b, b.r0 * 1.2 + 1.5).p[2]); sound('pick'); } return; }
    const n = /^Digit([123])$/.exec(c); if (n && g) { const b = this.tip.children[n[1] - 1]; if (b) this.choose(b); return; }
    if (c === 'Enter' && !btn) { e.preventDefault(); if (e.repeat) return; if (g && this.sel >= 0) this.choose(this.tip.children[this.sel]); else if (!g && this.cross2) this.tap(...this.cross2); else if (!this.lock.disabled) this.finish(); } else if (c === 'Backspace') { e.preventDefault(); this.back(); } else if (c === 'KeyZ') this.zoom();
  }
  go(z) { this.zt = clamp(Math.round(z), this.zmin, this.zmax); }
  say(t) { put(this.msg, t); }
  note() {
    const t = this.tip, g = this.run.guided, f = fullName(t), k = code(t); this.sel = -1; this.card.set(this.trace); this.where.replaceChildren(live(L('You are following ', 'Anda mengikuti ')), h('b', {}, f), '.'); this.undo.disabled = this.trace.length < 2; const deep = generation(t) >= 5; this.lock.disabled = !deep;
    const dir = t.children.length ? at(t, t.length).p[2] - at(t, 0).p[2] : 0, to = Math.abs(dir) < 4 ? L('in this slice', 'di irisan ini') : dir > 0 ? L('toward the head', 'ke arah kepala') : L('toward the feet', 'ke arah kaki'), n = t.children.length;
    this.say(!n ? L('This branch ends here. Confirm the route, or go back.', 'Cabang ini berakhir di sini. Tetapkan rute, atau mundur.') : this.trace.length === 1 ? (g ? L(`Scroll through the slices. Coloured rings mark the ${n} openings of ${low(f.en)}. Select the one that leads to the nodule.`, `Gulir irisannya. Cincin berwarna menandai ${n} muara ${low(f.id)}. Pilih yang menuju nodul.`) : L('Follow the lumen from slice to slice and pick each branch you take.', 'Ikuti lumen dari irisan ke irisan, lalu pilih setiap cabang yang Anda ambil.')) : L(`Now follow ${low(k.en)} ${to.en}.`, `Sekarang ikuti ${low(k.id)} ${to.id}.`));
    this.ticks.replaceChildren(...(g ? t.children.map((c, i) => { const z = at(c, c.r0 * 1.2 + 1.5).p[2]; return h('i', { style: { left: `${((z - this.zmin) / (this.zmax - this.zmin)) * 100}%`, background: `var(--k${i})` } }); }) : []));
  }
  /** Where a branch meets the current slice. */
  cross(b, z) { let best = null, bd = 1e9; for (let s = Math.min(b.r0 * 1.45, b.length * 0.4); s <= b.length; s += 0.6) { const q = at(b, s), dz = Math.abs(q.p[2] - z), k = dz - 0.12 * Math.min(s, b.length * 0.65); if (k < bd && dz < q.r * 0.75 + 0.6) { bd = k; best = q; } } return best; }
  /** u, v: position on the picture, 0 to 1. */
  tap(u, w) {
    const v = this.view, p = [v.cx + (u - 0.5) * v.fov, v.cy + (w - 0.5) * v.fov, this.z], c = this.tip.children.map((b) => ({ b, d: branchDist(b, ...p).d })).sort((a, b) => a.d - b.d);
    if (c.length && c[0].d < (this.run.guided ? 3.5 : 1.8)) { if (c[1] && c[1].d < 0 && c[1].d - c[0].d < 0.45) { this.say(L('These openings still overlap here. Move a slice or two until they separate.', 'Muaranya masih bertumpuk di sini. Pindah satu atau dua irisan sampai terpisah.')); return; } return this.choose(c[0].b); }
    const n = nearest(p), k = code(this.tip); if (n && n.d < 1.5) { this.say(this.trace.includes(n.b.id) ? L('You are already on that bronchus. Keep scrolling to where it splits.', 'Anda sudah berada di bronkus itu. Gulir terus sampai ke percabangannya.') : L(`That lumen is not a direct branch of ${low(k.en)}. Look for the next branching point.`, `Lumen itu bukan cabang langsung dari ${low(k.id)}. Cari percabangan berikutnya.`)); sound('bad'); } else this.say(L('There is no airway at that point. A bronchus appears as a dark hole with a white rim; the solid white dot beside it is its artery.', 'Tidak ada saluran napas di titik itu. Bronkus tampak sebagai lubang gelap berdinding putih; titik putih padat di sampingnya adalah arterinya.'));
  }
  choose(b) { sound('pick'); buzz(); this.cross2 = null; if (!isAncestor(b, this.run.case.branch)) this.wrong++; this.trace.push(b.id); this.note(); const q = b.children.length ? at(b.children[0], b.children[0].r0 * 1.4 + 1) : at(b, b.length * 0.6); this.go(q.p[2]); }
  back() { if (this.trace.length > 1) { this.trace.pop(); this.note(); this.go(at(this.tip, this.tip.length).p[2]); } }
  async finish() {
    const c = this.run.case, t = this.tip, k = code(t); let d = 1e9; for (let s = 0; s <= t.length; s += 0.5) d = Math.min(d, lesionDist(c.lesion, at(t, s).p));
    if (this.run.guided && d > 1.5) { const mm = Math.max(2, Math.round(d)), m = t.children.length; this.say(L(`${k.en} passes ${mm} mm from the edge of the nodule. Go back and review the last branching point${m ? ', or follow it further' : ''}.`, `${k.id} lewat ${mm} mm dari tepi nodul. Mundur dan baca lagi percabangan terakhir${m ? ', atau ikuti lebih jauh' : ''}.`)); sound('bad'); return; }
    this.run.route = [...this.trace]; this.run.traceErrors = this.wrong; let ok = 0; for (const id of c.truth) if (this.trace.includes(id)) ok++; const need = c.truth.length - c.truth.indexOf(c.start) - 1; this.run.traceHit = clamp(ok - 1, 0, need) / need; this.run.traceMiss = d; this.done?.();
  }
  frame(dt) {
    for (const c of this.held) { const g = this.run.guided, d = c === 'KeyW' || (g && c === 'ArrowUp') ? 1 : c === 'KeyS' || (g && c === 'ArrowDown') ? -1 : 0; if (d) { if ((this.wait -= dt) <= 0) { this.go(this.zt + d); this.wait = 0.07; } } else if (this.cross2) { const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[c]; if (m) this.cross2 = this.cross2.map((q, i) => clamp(q + m[i] * dt * 0.34, 0.02, 0.98)); } }
    const k = 1 - Math.exp(-dt * 9); this.z = Math.abs(this.zt - this.z) < 0.6 ? this.zt : this.z + Math.sign(this.zt - this.z) * Math.max(0.5, Math.abs(this.zt - this.z) * k); const zz = Math.round(this.z * 2) / 2; if (document.activeElement !== this.rail) this.rail.value = zz;
    const tv = this.big ? { cx: 0, cy: 0, fov: 350 } : this.home; for (const q of ['cx', 'cy', 'fov']) this.view[q] = Math.abs(this.view[q] - tv[q]) < 0.5 ? tv[q] : lerp(this.view[q], tv[q], k); const key = [zz, this.view.fov, this.view.cx].join();
    if (key !== this.drawn) { this.drawn = key; this.ctx.putImageData(this.ct.slice(zz, this.view, N), 0, 0); } this.t += dt; this.overlay(zz);
  }
  overlay(z) {
    const g = this.ox, S = N * 2, k = S / this.view.fov, X = (p) => (p[0] - this.view.cx) * k + S / 2, Y = (p) => (p[1] - this.view.cy) * k + S / 2, T = this.run.case.lesion; g.clearRect(0, 0, S, S); g.lineWidth = 3; g.font = '700 26px Atkinson, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const dz = Math.abs(z - T.c[2]); if (dz < T.r * 1.2) { const x = X(T.c), y = Y(T.c), R = (T.r * 1.55 + 2) * k; g.strokeStyle = 'rgba(255,255,255,.8)'; g.setLineDash([7, 9]); g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke(); g.setLineDash([]); const t = String(L('nodule', 'nodul')), tw = g.measureText(t).width; g.fillStyle = skin.plate; g.beginPath(); g.roundRect(x - tw / 2 - 12, y - R - 36, tw + 24, 38, 19); g.fill(); g.fillStyle = '#fff'; g.fillText(t, x, y - R - 16); }
    const own = this.cross(this.tip, z); if (own) { g.fillStyle = colorOf(this.tip); g.strokeStyle = '#fff'; g.beginPath(); g.arc(X(own.p), Y(own.p), 7, 0, 7); g.fill(); g.stroke(); }
    if (this.run.guided) this.tip.children.forEach((c, i) => { const q = this.cross(c, z); if (!q) return; const x = X(q.p), y = Y(q.p), R = Math.max(q.r * k + 9, 17); g.strokeStyle = skin.cand[i]; g.lineWidth = i === this.sel ? 9 : 4; g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke(); const lx = x + R + 17, ly = y - R - 4; g.fillStyle = skin.cand[i]; g.beginPath(); g.arc(lx, ly, 17, 0, 7); g.fill(); g.fillStyle = skin.plateSolid; g.fillText(String(i + 1), lx, ly + 2); });
    if (this.cross2) { const x = this.cross2[0] * S, y = this.cross2[1] * S; g.strokeStyle = skin.mark; g.lineWidth = 4; g.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + a * 14, y + b * 14); g.lineTo(x + a * 40, y + b * 40); } g.stroke(); }
  }
  dispose() { removeEventListener('keydown', this.key); removeEventListener('keyup', this.up); }
}

/** The orientation step: which turn makes the CT match the scope? */
export const TURNS = { mirror: L('Mirror it left to right', 'Cerminkan kiri ke kanan'), ccw: L('Turn it 90\u00b0 counter-clockwise', 'Putar 90\u00b0 berlawanan arah jarum jam'), cw: L('Turn it 90\u00b0 clockwise', 'Putar 90\u00b0 searah jarum jam'), none: L('Leave it as it is', 'Biarkan apa adanya') };
const LOBE = { RUL: L('right upper lobe', 'lobus atas kanan'), LUL: L('left upper division', 'divisi atas kiri'), RML: L('middle lobe', 'lobus medius'), Lingula: L('lingula', 'lingula'), RLL: L('right lower lobe', 'lobus bawah kanan'), LLL: L('left lower lobe', 'lobus bawah kiri') };
export function turnCanvas(src, how, n = 200) { const c = h('canvas', { width: n, height: n }), g = c.getContext('2d'); g.translate(n / 2, n / 2); if (how === 'mirror') g.scale(-1, 1); if (how === 'ccw') g.rotate(-Math.PI / 2); if (how === 'cw') g.rotate(Math.PI / 2); g.drawImage(src, -n / 2, -n / 2, n, n); return c; }
export async function turnStep(run, stage) {
  const c = run.case, lobe = lobeOf(c.branch), right = CT_TURN[lobe], ct = new CT(c.lesion), seg = byId.get(c.truth[c.truth.indexOf(c.branch.seg)]), q = at(seg, seg.length * 0.55).p, src = h('canvas', { width: 300, height: 300 }); src.getContext('2d').putImageData(ct.slice(q[2], { cx: q[0], cy: q[1], fov: 74 }, 300), 0, 0);
  const N = LOBE[lobe], b6 = c.branch.seg.includes('B6'), keys = ['mirror', 'ccw', 'cw', 'none'];
  stage.modal(true); const r = await ask({ q: L(`You will navigate into the ${N.en}. How must the CT be turned to match the scope view?`, `Anda akan masuk ke ${N.id}. Bagaimana CT harus diputar agar sesuai dengan tampilan bronkoskop?`), note: L('This is the slice through your segment, shown the four ways.', 'Ini irisan yang melewati segmen Anda, ditampilkan dengan empat cara.'), a: keys.map((k) => h('span.turn', {}, turnCanvas(src, k), h('span', {}, TURNS[k]))), ok: keys.indexOf(right), next: L('Start bronchoscopy', 'Mulai bronkoskopi'),
    why: right === 'mirror' ? L(`Below the hilum you look toward the feet, but a CT is viewed from the feet. Left and right swap, so mirror it.${b6 ? ' B6 is an exception: flexing down into it also inverts head and feet, so let the map turn with your scope.' : ''}`, `Di bawah hilus Anda melihat ke arah kaki, sedangkan CT dilihat dari arah kaki. Kiri dan kanan tertukar, jadi gambarnya dicerminkan.${b6 ? ' B6 adalah pengecualian: menekuk ke bawah untuk masuk juga membalik arah kepala dan kaki, jadi biarkan peta berputar mengikuti bronkoskop.' : ''}`)
      : L(`To enter this lobe the scope rotates a quarter turn and then flexes to look toward the head, the same way the CT is viewed. So there is no mirroring, only a 90 degree turn${right === 'ccw' ? ' counter-clockwise on the right' : ' clockwise on the left'}.`, `Untuk masuk ke lobus ini, bronkoskop berputar seperempat putaran, lalu menekuk ke arah kepala, searah dengan cara CT dibaca. Jadi tidak perlu dicerminkan, cukup diputar 90 derajat${right === 'ccw' ? ' berlawanan arah jarum jam di sisi kanan' : ' searah jarum jam di sisi kiri'}.`),
    onpick: (ok) => (run.turnOk = ok) }); stage.modal(false); return r;
}
