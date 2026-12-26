// The procedure room: scope view, controls and patient. Used by cases, airway inspection and the drill.
import { byId, at, code, fullName, inText, isAncestor, generation, colorOf, colorVar, colorText, pathTo, SEGMENTS, segCode, segName } from './airway.js';
import { ScopeSim, MAX_ROLL } from './scope-sim.js';
import { Fx } from './fx.js';
import { ScopeView, tube } from './scope-view.js';
import { CastView } from './cast-view.js';
import { RouteCard, rimLabels } from './route.js';
import { clamp, add, mul, mad, sub, norm, dist, lerp3 } from './vec.js';
import { h, sound, pulse, mmss, calm, icon, refocus } from './ui.js';
import { L, put, low, count } from './i18n.js';
import { isTouch, onChange, buzz, inverted } from './prefs.js';
import { skin } from './theme.js';
import { Controls, round } from './controls.js';

export class Patient {
  constructor(weight = 65) { Object.assign(this, { weight, lido: 150, irr: 0.1, numb: 1, spo2: 97, o2: 0, hr: 82, cough: 0, coughs: 0, low: 0, missed: 0, t: 0, over: false, blood: 0 }); }
  tick(dt, sim) {
    this.t += dt; this.numb = Math.max(0, this.numb - dt / 200); const push = sim ? sim.touch : 0; this.irr = clamp(this.irr + dt * (0.004 + push * 0.22) * (1.5 - this.numb) - dt * 0.006 * this.numb, 0, 1.2);
    if (this.cough > 0) this.cough -= dt; else if (this.irr > 0.85) { this.cough = 1.5; this.irr = 0.45; this.coughs++; sound('cough'); }
    const target = clamp(97 - Math.min(4.6, this.t / 62) - (sim?.wedged ? 0.8 : 0) - this.coughs * 0.5 - (this.cough > 0 ? 3 : 0) - this.blood * 3 + this.o2 * 1.5, 78, 100); this.spo2 += (target - this.spo2) * (1 - Math.exp(-dt / 7));
    this.hr += (82 + (97 - this.spo2) * 2 + (this.cough > 0 ? 18 : 0) + this.blood * 10 - this.hr) * dt * 0.4; this.alarm = this.spo2 < 93 || this.spo2 < 90; if (this.alarm && !this.o2) { this.low += dt; if (this.low > 20 && !this.missed) this.missed = 1; } else this.low = 0;
  }
  giveLido() { this.lido += 20; this.onlido?.(); this.irr = Math.max(0, this.irr - 0.5); this.numb = 1; if (this.lido / this.weight > 8) this.over = true; }
  moreO2() { this.o2 = this.o2 >= 6 ? 0 : this.o2 + 2; }
  get mgkg() { return this.lido / this.weight; }
}

/** One WebGL scope canvas shared by every phase of a run. */
export class Room {
  constructor() { this.canvas = h('canvas.scope', { tabindex: 0, role: 'application', 'aria-label': L('Bronchoscope view. W and S move the scope in and out, A and D turn it, the up and down arrows bend the tip.', 'Tampilan bronkoskop. W dan S untuk maju mundur, A dan D untuk memutar, panah atas bawah untuk menekuk ujung.') }); this.smear = 0; this.fx = new Fx(); this.ov = h('canvas.over'); this.ox = this.ov.getContext('2d'); this.view = new ScopeView(this.canvas); this.box = h('div.sq.round', {}, this.canvas, this.ov, (this.flash = h('div.flash'))); }
  /** Drop the render scale when frames run long, raise it again when there is room. */
  pace() { const t = performance.now(), d = t - (this.pt || t); this.pt = t; if (d <= 0 || d > 400) return; this.avg = (this.avg || 16) * 0.94 + d * 0.06; if ((this.pn = (this.pn || 0) + 1) < 45) return; const v = this.view, top = Math.min(devicePixelRatio || 1, 1.5); if (this.avg > 27 && v.scale > 0.6) { v.scale = Math.max(0.6, v.scale * 0.85); this.pn = 0; } else if (this.avg < 18 && v.scale < top && !this.dropped) { v.scale = Math.min(top, v.scale * 1.08); this.pn = 0; } if (this.avg > 27) this.dropped = true; }
  /** Secretions on the lens: they build up with wall contact, cough and blood, and suction clears them. */
  soil(v) { this.smear = Math.min(1, this.smear + v); }
  suction(dt) { this.smear = Math.max(0, this.smear - dt * 0.9); }
  draw(sim, opts = {}) { this.pace(); this.view.ensure(sim.b, opts.budget || 7); this.view.draw(sim, opts); this.flash.style.opacity = sim.touch * 0.5; const f = this.smear > 0.06 ? `blur(${(this.smear * 3.4).toFixed(1)}px)` : ''; if (f !== this.lastF) this.canvas.style.filter = this.lastF = f; }
  drops(g, w) { if (this.smear < 0.06) return; for (let i = 0; i < 11; i++) { const a = i * 2.4, r = w * (0.1 + 0.3 * ((i * 0.618) % 1)), R = w * (0.03 + 0.05 * ((i * 0.37) % 1)) * Math.min(1, this.smear * 1.6), m = this.fx.suck * ((this.fx.t * 0.9 + i * 0.29) % 1), x = (w / 2 + Math.cos(a) * r) * (1 - m) + w * 0.835 * m, y = (w / 2 + Math.sin(a) * r) * (1 - m) + w * 0.845 * m, k = g.createRadialGradient(x - R * 0.3, y - R * 0.3, R * 0.1, x, y, R); k.addColorStop(0, `rgba(255,244,232,${0.34 * this.smear})`); k.addColorStop(0.75, `rgba(226,170,150,${0.26 * this.smear})`); k.addColorStop(1, `rgba(226,170,150,0)`); g.fillStyle = k; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); } }
  overlay(sim, { names = false, compass = true, ring = null, marks = [] } = {}) {
    const c = this.ov, w = this.canvas.clientWidth, k = Math.min(devicePixelRatio || 1, 2); if (!w) return; if (c.width !== Math.round(w * k)) c.width = c.height = Math.round(w * k); const g = this.ox; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, w); g.textAlign = 'center'; g.textBaseline = 'middle'; this.fx.draw(g, w, this.view, sim); this.drops(g, w); if (compass) this.dial(g, w, sim);
    if (compass) { const fs = clamp(w / 56, 12, 24), hh = fs * 1.42; g.font = `700 ${fs}px Atkinson, sans-serif`; for (const l of rimLabels({ right: this.view.cam.R, up: this.view.cam.U }, sim.b.side)) { const R = w * 0.462; g.save(); g.translate(w / 2 + Math.sin(l.a) * R, w / 2 - Math.cos(l.a) * R); g.rotate(Math.abs(l.a) > Math.PI / 2 ? l.a + Math.PI : l.a); const tx = String(l.t), tw = g.measureText(tx).width + 12; g.fillStyle = skin.plate; g.beginPath(); g.roundRect(-tw / 2, -hh / 2, tw, hh, hh / 2); g.fill(); g.fillStyle = '#ffffff'; g.fillText(tx, 0, 1); g.restore(); } }
    const tk = clamp(w / 640, 0.94, 1.8), near = [...sim.b.children]; if (sim.s < sim.b.r0 * 1.6 && sim.b.parent) near.push(...sim.b.parent.children.filter((x) => x !== sim.b)); for (const x of sim.b.children) if (x.length < 11 && sim.b.length - sim.s < 12) near.push(...x.children); const put = [];
    if (names) for (const n of near) { const q = at(n, Math.min(n.length, n.r0 * 1.5 + 0.6)).p, v = this.view.project(q); if (!v || v.z > 46) continue; const x = v.x * w, y = v.y * w; if (Math.hypot(x - w / 2, y - w / 2) > w * 0.42 || put.some((q) => Math.abs(q[0] - x) < 58 * tk && Math.abs(q[1] - y) < 25 * tk)) continue; put.push([x, y]); this.tag(g, x, y, code(n, false), colorOf(n), clamp(30 / v.z, 0.8, 1) * tk); }
    for (const m of marks) { const q = at(m.b, Math.min(m.b.length, m.b.r0 * 1.7)).p, v = this.view.project(q); if (!v) continue; const e = this.view.project(mad(q, this.view.cam.R, m.b.r0 * 1.05)); const R = Math.max(16, Math.abs((e?.x || v.x) - v.x) * w); g.beginPath(); g.arc(v.x * w, v.y * w, R, 0, 7); g.strokeStyle = skin.plate; g.lineWidth = 8; g.stroke(); g.strokeStyle = m.c; g.lineWidth = 4; g.setLineDash(m.dash ? [8, 7] : []); g.stroke(); g.setLineDash([]); if (m.t) this.tag(g, v.x * w, v.y * w, m.t, m.c, 1.1); }
  }
  /** Rotation dial round the picture: the insertion tube turns 120 degrees each way and stops. */
  dial(g, w, sim) { const R = w * 0.4935, m = MAX_ROLL, a0 = -Math.PI / 2, r = sim.roll, end = Math.abs(r) > m - 0.02; g.lineCap = 'round'; const T = Math.max(3, w * 0.0085); g.beginPath(); g.arc(w / 2, w / 2, R, a0 - m, a0 + m); g.lineWidth = T + 5; g.strokeStyle = skin.plate; g.stroke(); g.lineWidth = T; g.strokeStyle = 'rgba(255,255,255,.4)'; g.stroke(); if (Math.abs(r) > 0.01) { g.strokeStyle = end ? skin.stop : skin.mark; g.beginPath(); g.arc(w / 2, w / 2, R, a0 + Math.min(0, r), a0 + Math.max(0, r)); g.stroke(); }
    for (const q of [-m, 0, m]) { const c = Math.cos(a0 + q), s = Math.sin(a0 + q); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2 + c * R, w / 2 + s * R); g.lineTo(w / 2 + c * (R - w * 0.02), w / 2 + s * (R - w * 0.02)); g.stroke(); } g.fillStyle = end ? skin.stop : skin.mark; g.beginPath(); g.arc(w / 2 + Math.cos(a0 + r) * R, w / 2 + Math.sin(a0 + r) * R, Math.max(4, w * 0.0125), 0, 7); g.fill(); }
  tag(g, x, y, t, c, k) { t = String(t); g.font = `700 ${15 * k}px Atkinson, sans-serif`; const w = g.measureText(t).width + 16 * k, hh = 23 * k; g.fillStyle = skin.plate; g.beginPath(); g.roundRect(x - w / 2, y - hh / 2, w, hh, hh / 2); g.fill(); g.strokeStyle = c; g.lineWidth = 2; g.stroke(); g.fillStyle = '#fff'; g.fillText(t, x, y + 0.5); }
  dispose() { this.view.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

export function vitals(p) {
  const v = {}; const cell = (k, label, unit) => h(`div.vit.${k}`, {}, h('span', {}, label), (v[k] = h('b')), h('small', {}, unit));
  const lido = h('button.mini', { type: 'button', onclick: (e) => { p.giveLido(); refocus(e); } }, L('Lidocaine 1%, 2\u00a0mL', 'Lidokain 1%, 2\u00a0mL'), h('kbd', {}, 'L')), o2 = h('button.mini', { type: 'button', onclick: (e) => { p.moreO2(); refocus(e); } }, p.vent ? L('Change FiO\u2082', 'Ubah FiO\u2082') : L('Oxygen +2 L/min', 'Oksigen +2 L/mnt'), h('kbd', {}, 'O'));
  const note = h('p.alarm', { role: 'status' }), el = h('div.vitals', {}, cell('s', 'SpO\u2082', '%'), cell('h', L('Pulse', 'Nadi'), L('/min', '/mnt')), cell('l', L('Lidocaine', 'Lidokain'), 'mg/kg'), p.vent ? cell('o', 'FiO\u2082', '%') : cell('o', L('Oxygen', 'Oksigen'), L('L/min', 'L/mnt')), lido, o2, note); let last = '';
  return { el, note, update() { const a = [Math.round(p.spo2), Math.round(p.hr), p.mgkg.toFixed(1), p.o2, p.fio2, p.alarm, p.cough > 0, p.irr > 0.6].join(); if (a === last) return; last = a; v.s.textContent = Math.round(p.spo2); v.h.textContent = Math.round(p.hr); put(v.l, L(p.mgkg.toFixed(1), p.mgkg.toFixed(1).replace('.', ','))); v.o.textContent = p.vent ? Math.round(p.fio2 * 100) : p.o2; el.classList.toggle('low', p.alarm); v.l.parentNode.classList.toggle('warn', p.mgkg > 7);
    put(note, p.over ? L('The lidocaine dose is above 8 mg/kg. Stop and monitor for toxicity.', 'Dosis lidokain sudah melewati 8 mg/kg. Hentikan dan pantau tanda toksisitas.') : p.vent ? (p.alarm ? L('Saturation is below 90%. Fix the cause and give more oxygen.', 'Saturasi di bawah 90%. Atasi penyebabnya dan tambah oksigen.') : '') : p.alarm && !p.o2 ? L('Saturation has fallen by more than 4 points. Give oxygen.', 'Saturasi turun lebih dari 4 angka. Berikan oksigen.') : p.cough > 0 ? L('The patient is coughing. Hold still, then give lidocaine.', 'Pasien batuk. Tahan posisi, lalu beri lidokain.') : p.irr > 0.6 ? L('The airway is becoming irritable.', 'Saluran napas mulai teriritasi.') : ''); } };
}
/** Touch buttons shared by driving and inspection. */
const careButtons = (p) => [round('drop', L('Lidocaine', 'Lidokain'), () => p.giveLido()), round('o2', L('Oxygen', 'Oksigen'), () => p.moreO2())];

export class MiniCast {
  constructor(side) { this.canvas = h('canvas.cast', { 'aria-label': L('Airway tree from outside. Drag to turn.', 'Percabangan saluran napas dari luar. Seret untuk memutar.') }); this.v = new CastView(this.canvas, { yaw: -0.1, pitch: 0.06, dist: 520, fov: 0.55 }); this.off = onChange((k) => k === 'mode' && this.v.restyle()); this.v.scale = Math.min(devicePixelRatio || 1, 1.5); this.v.follow = true; }
  set(ids, extra = []) { this.v.paint(new Map([...ids.map((i) => [byId.get(i).i, 1]), ...extra])); }
  update(p, dt, lesion) { const m = [this.v.ball(p, 5, skin.tip)]; if (lesion) m.push(this.v.ball(lesion.c, lesion.r, skin.lesion, 0.8)); this.v.marks = m; if (this.v.follow) { const t = clamp(-p[0] * 0.004, -0.55, 0.55); this.v.yaw += (t - this.v.yaw) * dt * 0.8; } this.v.dirty = true; this.n = (this.n || 0) + 1; if (this.n % 3 === 0) this.v.draw(0); }
  dispose() { this.off(); this.v.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

/** Sheath, probe and instruments drawn as tubes in the scope view. */
export function sheath(sim, pts, { tip = 'probe', open = 0 } = {}) {
  const R = [sim.F[1] * sim.U[2] - sim.F[2] * sim.U[1], sim.F[2] * sim.U[0] - sim.F[0] * sim.U[2], sim.F[0] * sim.U[1] - sim.F[1] * sim.U[0]], k = sim.rs / 2.1, C = (x, y, z) => add(add(sim.p, mul(R, x * k)), add(mul(sim.U, y * k), mul(sim.F, z * k)));
  const first = pts.find((q) => dist(q, sim.p) > 6 * k) || pts[pts.length - 1], a = C(1.5, -1.7, 1.1), b = C(1.0, -1.15, 3.2), line = [a, b, lerp3(b, first, 0.5)]; for (const q of pts) if (dist(q, sim.p) > 6 * k) line.push(q);
  const r = 0.46 * Math.min(1, k * 1.1), body = [0.62, 0.72, 0.76, 0.7], out = [tube(line, line.map(() => r), line.map((_, i) => (i > line.length - 3 ? [0.16, 0.17, 0.2, 1] : body)), 14)];
  if (tip === 'forceps') { const e = line[line.length - 1], d = norm(sub(e, line[line.length - 2])); for (const s of [-1, 1]) { const o = add(mul(R, s * (0.3 + open)), [0, 0, 0]); out.push(tube([e, add(mad(e, d, 0.9), o), add(mad(e, d, 1.7), mul(o, 0.5))], [0.22, 0.34, 0.12], [[0.75, 0.77, 0.8, 1], [0.8, 0.82, 0.85, 1], [0.7, 0.72, 0.75, 1]], 8)); } }
  return out;
}

const COACH = [
  ['roll', 0.9, L('Turn the scope with A and D, or the left and right arrows.', 'Putar bronkoskop dengan A dan D, atau panah kiri dan kanan.'), L('Turn the scope: slide your left thumb sideways on the control head.', 'Putar bronkoskop: geser jempol kiri ke samping di gagang kendali.')],
  ['flex', 0.5, L('Bend the tip with the up and down arrows.', 'Tekuk ujungnya dengan panah atas dan bawah.'), L('Bend the tip: slide your left thumb up or down, like the lever.', 'Tekuk ujungnya: geser jempol kiri naik atau turun, seperti tuas.')],
  ['fwd', 26, L('Hold W to go forward. Aim for the dark centre.', 'Tahan W untuk maju. Arahkan ke tengah yang gelap.'), L('Go forward: push the tube up with your right thumb. Aim for the dark centre.', 'Maju: dorong selang ke atas dengan jempol kanan. Arahkan ke tengah yang gelap.')],
  ['back', 8, L('Hold S to pull back.', 'Tahan S untuk menarik mundur.'), L('Pull back: drag the tube down.', 'Mundur: tarik selang ke bawah.')],
];
const shaking = (p, t) => (p.cough > 0 ? [Math.sin(t * 38) * 0.05 * p.cough, Math.cos(t * 31) * 0.05 * p.cough] : calm() ? [0, 0] : [Math.sin(t * 1.5) * 0.004, Math.sin(t * 1.15) * 0.007]);

/** What driving and inspection have in common: scope, patient, controls, name labels, coaching. */
export class ScopePhase {
  setup(run, stage, room, { taps = {}, primary, actor, buttons = [], hint }) {
    this.run = run; this.stage = stage; this.room = room; this.vit = vitals(this.p); this.mini = new MiniCast(); this.say = h('p.say', { role: 'status' }); this.where = h('p.now'); this.names = run.guided; room.fx.p = []; room.fx.film = []; this.p.onlido = () => { room.fx.spray('lido'); sound('spray'); }; this.coach = run.guided && !run.coached ? 0 : 9; this.c0 = this.sim.contacts;
    const label = () => (this.names ? L('Hide names', 'Sembunyikan nama') : L('Show names', 'Tampilkan nama')); this.nameB = h('button.ghost', { type: 'button', onclick: (e) => { this.toggleNames(); refocus(e); } }, (this.nameT = h('span')), h('kbd', {}, 'N')); this.eye = h('button.icon.touchonly', { type: 'button', 'aria-label': L('Bronchus names', 'Nama bronkus'), onclick: (e) => { this.toggleNames(); refocus(e); } }, icon('eye')); this.bulb = h('button.icon.touchonly', { type: 'button', 'aria-label': L('Hint', 'Petunjuk'), onclick: (e) => { buzz(); hint(); refocus(e); } }, icon('hint'));
    this.paintNames = () => { put(this.nameT, label()); for (const b of [this.nameB, this.eye]) b.setAttribute('aria-pressed', this.names); }; this.paintNames();
    this.ctl = new Controls(room, this.sim, { primary, actor, buttons: [...careButtons(this.p), ...buttons], taps: { KeyL: () => this.p.giveLido(), KeyO: () => this.p.moreO2(), KeyN: () => this.toggleNames(), ...taps } });
  }
  toggleNames() { this.names = !this.names; this.paintNames(); this.onNames?.(); }
  text(t) { put(this.say, t); }
  /** Runs the shared part of a frame. Returns true while a coaching line is showing. */
  shared(dt) {
    const { sim, p, ctl, room } = this; ctl.tick(dt); sim.tick(dt); room.fx.tick(dt, sim, !!ctl.suck); const c = p.coughs; p.tick(dt, sim); if (p.coughs > c) room.soil(0.5); this.t += dt; if (sim.contacts > this.c0) { this.c0 = sim.contacts; room.soil(0.16); sound('bump'); buzz(18); } pulse(performance.now() / 1000, p.hr, p.spo2);
    if (this.coach < COACH.length && sim.wedged) { this.coach = 9; this.run.coached = true; }
    if (this.coach < COACH.length) { const k = COACH[this.coach]; const x = k[isTouch() ? 3 : 2]; this.text(k[0] === 'flex' && inverted() ? L(`${x.en} It works like a real lever: down lifts the tip.`, `${x.id} Arahnya seperti tuas asli: turun mengangkat ujung.`) : x); if ((ctl.used[k[0]] || 0) > k[1]) { this.coach++; sound('good'); buzz(); if (this.coach === COACH.length) this.run.coached = true; } return true; }
    if (sim.stop && Math.abs(ctl.in.roll) > 0.2) { if (!this.atStop) { this.atStop = true; sound('bump'); buzz(30); } this.text(L('Rotation stop: the tube turns 120\u00b0 each way. Turn back and bend the other way.', 'Batas putar: selang berputar 120\u00b0 ke tiap arah. Putar balik lalu tekuk ke arah sebaliknya.')); return true; } this.atStop = false;
    if (room.smear > 0.42) { this.text(isTouch() ? L('Secretions on the lens. Hold Suction to clear them.', 'Lensa tertutup duh. Tahan Isap untuk membersihkan.') : L('Secretions on the lens. Hold Space for suction.', 'Lensa tertutup duh. Tahan Spasi untuk mengisap.')); return true; } return false;
  }
  show(marks, lesion, dt) { const { sim, p } = this; this.room.draw(sim, { shake: shaking(p, this.t), ...this.extras?.() }); this.room.overlay(sim, { names: this.names && !this.veil, marks }); this.vit.update(); this.mini.update(sim.p, dt, lesion); }
  dispose() { this.ctl.dispose(); this.mini.dispose(); }
}
const primaryBtn = (label, fn) => { const b = h('button.go', { type: 'button', onclick: fn }, label, h('kbd', {}, 'Enter')); b.label = label; return b; };

/** Phase 3 of a case: drive to the lesion along your own map. */
export class DrivePhase extends ScopePhase {
  constructor(run, stage, room) {
    super(); this.sim = run.sim || new ScopeSim({ scope: run.scope, assist: run.guided ? 0.62 : 0.45 }); run.sim = this.sim; this.p = run.patient ??= new Patient(run.case.weight); this.path = pathTo(byId.get(run.route[run.route.length - 1])).map((b) => b.id); this.offr = run.offroute || 0; this.t = run.driveT || 0; this.showT = 0;
    this.go = primaryBtn(L('Advance the probe', 'Keluarkan probe'), () => this.done?.()); const hint = () => { run.hints = (run.hints || 0) + 1; this.showT = 4; };
    this.setup(run, stage, room, { primary: this.go, taps: { KeyH: hint }, hint }); this.onNames = () => { if (this.names && !run.guided) run.hints = (run.hints || 0) + 1; }; this.mini.set(this.path); this.card = new RouteCard(run.route);
    stage.set('drive', { view: room.box, controls: this.ctl.el, tools: [this.bulb, this.eye], left: h('div.panel.grow', {}, h('h2', {}, L('Your route map', 'Peta rute Anda')), this.card.el), right: [h('div.panel.vitbox', {}, this.vit.el), h('div.panel.acts', {}, h('button.ghost', { type: 'button', onclick: (e) => { hint(); refocus(e); } }, L('Show the next opening', 'Tunjukkan muara berikutnya'), h('kbd', {}, 'H')), this.nameB), h('div.panel.castbox', {}, this.mini.canvas, this.where)], say: this.say }); room.canvas.focus({ preventScroll: true });
  }
  frame(dt) {
    const { sim, run } = this, busy = this.shared(dt), b = sim.b; run.driveT = this.t; const on = this.path.includes(b.id), deep = b.seg && b.id !== b.seg && !/(ab|bc)$/.test(b.id);
    if (!on && sim.s > b.r0 * 1.3 && this.offAt !== b.id && !(this.offAt && isAncestor(byId.get(this.offAt), b))) { this.offAt = b.id; run.offroute = ++this.offr; sound('bad'); buzz(40); } if (on) this.offAt = null; this.card.update(sim); this.go.disabled = !deep;
    if (!busy) {
      if (!on) { let a = b; while (a && !this.path.includes(a.id)) a = a.parent; const x = inText(b), y = inText(a); this.text(L(`You are in ${x.en}, which is not on your route. Pull back to ${y.en}.`, `Anda berada di ${x.id}, di luar rute. Tarik mundur ke ${y.id}.`)); }
      else if (sim.wedged && deep) this.text(L('The scope is wedged and cannot go further. Advance the sheath and probe.', 'Bronkoskop sudah terjepit (wedge) dan tidak dapat maju lagi. Keluarkan selubung dan probe.')); else if (sim.wedged) this.text(L('The airway is too narrow here. Pull back a little and check the map.', 'Saluran napas terlalu sempit di sini. Tarik sedikit dan periksa peta.'));
      else if (b.id === this.path[this.path.length - 1]) this.text(L('You have reached the end of your route. Advance the sheath and probe.', 'Anda sudah sampai di ujung rute. Keluarkan selubung dan probe.'));
      else { const n = code(byId.get(this.path[this.path.indexOf(b.id) + 1])); this.text(b.length - sim.s > 26 && b.depth < 2 ? L('Stay in the centre and move to the next branching point.', 'Tetap di tengah dan maju ke percabangan berikutnya.') : run.guided ? L(`Next opening: ${n.en ?? n}. Match the drawing to the view, rotate until the opening is at the top or bottom, then bend toward it.`, `Muara berikutnya: ${n.id ?? n}. Cocokkan gambar dengan tampilan, putar sampai muara ada di atas atau bawah, lalu tekuk ke arahnya.`) : L('Match the drawing to what you see.', 'Cocokkan gambar dengan yang Anda lihat.')); }
    }
    put(this.where, run.guided ? fullName(b) : L(`${Math.round(sim.depth)} mm in`, `Kedalaman ${Math.round(sim.depth)} mm`)); if (this.showT > 0) this.showT -= dt;
    const i = this.path.indexOf(b.id), nx = i >= 0 && this.path[i + 1] && byId.get(this.path[i + 1]); this.show(this.showT > 0 && nx ? [{ b: nx, c: skin.route, dash: 1 }] : [], run.guided ? run.case.lesion : null, dt);
  }
}

/** Airway inspection: visit all 18 segmental bronchi, in order if you can. */
export class InspectPhase extends ScopePhase {
  constructor(run, stage, room) {
    super(); this.sim = new ScopeSim({ scope: 'thin', assist: run.guided ? 0.62 : 0.45 }); this.p = run.patient = new Patient(65); this.seen = []; this.t = 0; this.sp = 0; this.named = run.guided; const fin = primaryBtn(L('Finish inspection', 'Selesai inspeksi'), () => this.finish()); const next = () => this.point(SEGMENTS.find((x) => !this.seen.includes(x)));
    this.setup(run, stage, room, { primary: fin, taps: { KeyH: next }, hint: next }); this.onNames = () => { if (this.names) this.named = true; }; this.mini.v.paint(null); this.cells = {}; this.cnt = h('p.big');
    const grid = (side, ids) => h('div.segs', {}, h('span', {}, side), ids.map((id) => { const b = byId.get(id); return (this.cells[id] = h('button.seg', { type: 'button', style: { '--c': colorVar(b), '--on': colorText(b) }, title: fullName(b), onclick: (e) => { this.point(id); refocus(e); } }, segCode(id).slice(1))); }));
    stage.set('inspect', { view: room.box, controls: this.ctl.el, tools: [this.bulb, this.eye], left: h('div.panel', {}, h('h2', {}, L('Segments seen', 'Segmen terlihat')), this.cnt, grid(L('Right', 'Kanan'), SEGMENTS.slice(0, 10)), grid(L('Left', 'Kiri'), SEGMENTS.slice(10)), h('p.note', {}, L('Start at B1 on the right and continue in order, then do the left. Select a segment here for guidance.', 'Mulai dari B1 berurutan di kanan, lalu kiri. Pilih segmen di sini bila perlu panduan.'))), right: [h('div.panel.vitbox', {}, this.vit.el), h('div.panel.acts', {}, this.nameB), h('div.panel.castbox', {}, this.mini.canvas, this.where)], say: this.say }); this.count(); room.canvas.focus({ preventScroll: true });
  }
  point(id) { if (!id) return; this.want = id; this.wantT = 7; this.run.hints = (this.run.hints || 0) + 1; }
  count() { put(this.cnt, L(`${this.seen.length} of 18`, `${this.seen.length} dari 18`)); for (const id in this.cells) this.cells[id].classList.toggle('on', this.seen.includes(id)); const c = this.cells[SEGMENTS.find((x) => !this.seen.includes(x))]; if (c) for (const p of [c.parentNode, c.closest('.panel')]) p.scrollTo?.({ left: c.offsetLeft - p.offsetLeft - p.clientWidth / 2, top: c.offsetTop - p.offsetTop - p.clientHeight / 2 }); }
  visit(id) { const last = this.seen[this.seen.length - 1], i = SEGMENTS.indexOf(id); if (this.seen.includes(id)) return; if ((!last && i === 0) || (last && SEGMENTS.indexOf(last) === i - 1)) this.sp++; this.seen.push(id); this.count(); sound('good'); buzz(20); this.fresh = [id, 2.6]; if (this.seen.length === 18) setTimeout(() => this.finish(), 900); }
  frame(dt) {
    const { sim } = this, busy = this.shared(dt), b = sim.b; if (b.id === b.seg && sim.s > b.r0 * 0.35) this.visit(b.id); if (this.fresh && (this.fresh[1] -= dt) <= 0) this.fresh = null; if (this.wantT > 0) this.wantT -= dt;
    if (!busy) { const n = byId.get(SEGMENTS.find((x) => !this.seen.includes(x)) || 'RB1'), c = code(n), k = segName(n.id), f = this.fresh && fullName(byId.get(this.fresh[0])); this.text(f ? L(`${f.en}. Seen.`, `${f.id}. Terlihat.`) : sim.wedged ? L('This scope cannot go further. Pull back.', 'Bronkoskop ini tidak dapat maju lagi. Tarik mundur.') : L(`${mmss(this.t)}. Next in order: ${low(c.en)}, ${k.en}.`, `${mmss(this.t)}. Urutan berikutnya: ${c.id}, ${k.id}.`)); }
    put(this.where, this.names ? fullName(b) : L(`${Math.round(sim.depth)} mm in`, `Kedalaman ${Math.round(sim.depth)} mm`)); const marks = []; if (this.wantT > 0) { const t = byId.get(this.want), path = pathTo(t), i = path.indexOf(b), c = code(t); if (i >= 0 && path[i + 1]) marks.push({ b: path[i + 1], c: skin.route, dash: 1 }); else if (i < 0) this.text(L(`Pull back first. ${c.en} is not in this branch.`, `Tarik mundur dulu. ${c.id} tidak ada di jalur ini.`)); }
    this.show(marks, null, dt);
  }
  finish() { if (this.ended) return; this.ended = true; this.done?.({ seen: this.seen, sp: this.sp, t: this.t, contacts: this.sim.contacts, redout: this.sim.redout, named: this.named, hints: this.run.hints || 0 }); }
}
