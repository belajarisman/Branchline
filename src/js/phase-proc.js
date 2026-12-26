// Interventional cases: the same scope and patient, with tools, instruments and a scripted order of work.
import { skin } from './theme.js';
import { byId, at, fullName, inText, isAncestor, pathTo } from './airway.js';
import { ScopeSim } from './scope-sim.js';
import { ScopePhase, Patient } from './phase-scope.js';
import { dist, clamp, rng } from './vec.js';
import { h, ask, sound, icon, refocus } from './ui.js';
import { L, put, Str } from './i18n.js';
import { isTouch, buzz, uiScale } from './prefs.js';

/** Ventilated or sedated patient. load is how many saturation points the problem costs right now. */
export class ProcPatient extends Patient {
  constructor({ weight = 65, vent = true, fio2 = 0.4, base = 97, hr = 84 } = {}) { super(weight); Object.assign(this, { vent, fio2, base, hr0: hr, hr, spo2: base, load: 0, low: 0, lowT: 0, min: base, lido: 0 }); }
  moreO2() { if (this.vent) this.fio2 = this.fio2 >= 0.99 ? (this.lowest || 0.4) : Math.min(1, this.fio2 + 0.2); else super.moreO2(); this.onO2?.(); }
  tick(dt, sim) {
    this.t += dt; const push = sim ? sim.touch : 0; if (!this.vent) { this.numb = Math.max(0, this.numb - dt / 200); this.irr = clamp(this.irr + dt * (0.004 + push * 0.22) * (1.5 - this.numb) - dt * 0.006 * this.numb, 0, 1.2); if (this.cough > 0) this.cough -= dt; else if (this.irr > 0.9) { this.cough = 1.5; this.irr = 0.4; this.coughs++; sound('cough'); } }
    const help = this.vent ? (this.fio2 - 0.4) * 11 : this.o2 * 1.4, target = clamp(this.base - this.load + help - (this.cough > 0 ? 3 : 0) - this.blood * 3, 55, 100); this.spo2 += (target - this.spo2) * (1 - Math.exp(-dt / 5)); this.min = Math.min(this.min, this.spo2);
    this.hr += (this.hr0 + Math.max(0, 95 - this.spo2) * 2.2 + (this.cough > 0 ? 18 : 0) + this.blood * 10 - this.hr) * dt * 0.5; this.alarm = this.spo2 < 90; if (this.alarm) this.lowT += dt;
  }
}
const res = (x) => (typeof x === 'function' ? x() : x);
/** Keys listed on the step card. A step that moves a tool instead of the scope passes its own list. */
const SCOPE_KEYS = [[['W', 'S'], L('Advance, pull back', 'Maju, mundur')], [['A', 'D'], L('Rotate the scope', 'Putar bronkoskop')], [['\u2191', '\u2193'], L('Bend the tip', 'Tekuk ujung')], [[L('Space', 'Spasi')], L('Suction', 'Isap')], [['Enter'], L('Main button', 'Tombol utama')]];

export class ProcPhase extends ScopePhase {
  constructor(run, stage, room, spec) {
    super(); this.spec = spec; this.sim = run.sim = new ScopeSim({ scope: spec.scope, assist: run.guided ? 0.62 : 0.48 }); if (spec.start) this.sim.reset(...spec.start); this.p = run.patient = spec.patient(); this.t = 0; this.showT = 0; this.waits = []; this.jobs = new Set(); this.props = []; this.pools = []; this.tone = [1, 1, 1]; this.quiz = []; this.rows = []; this.faults = []; this.hint = ''; this.goal = null; this.flashT = 0; this.tools = () => null; room.smear = 0; room.fx.fluid = 'clear';
    this.act = { label: L('Follow the instruction above', 'Ikuti petunjuk di atas'), on: false, press: null }; const hint = () => { run.hints = (run.hints || 0) + 1; this.showT = 5; if (this.goal?.help) this.say3(this.goal.help, 5); };
    this.setup(run, stage, room, { actor: this.act, taps: { KeyH: hint, KeyG: () => this.showBrief(), ...Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`Digit${n}`, () => this.belt?.[n - 1]?.click()])) }, hint }); this.coach = 9;
    this.box = h('div.panel.toolbox', { hidden: true }); this.inst = h('div.panel.inst', { hidden: true }); this.steps = spec.steps; this.card = h('div.panel.stepsbox'); this.gb = h('button.ghost', { type: 'button', disabled: true, onclick: () => this.showBrief() }, L('Step guide', 'Panduan langkah'), h('kbd', {}, 'G')); this.gt = h('button.icon.touchonly', { type: 'button', disabled: true, 'aria-label': L('Step guide', 'Panduan langkah'), onclick: () => this.showBrief() }, icon('book'));
    stage.set('proc', { view: room.box, controls: this.ctl.el, tools: [this.gt, this.bulb, this.eye], left: [this.card, this.box, h('div.panel.castbox', {}, this.mini.canvas, this.where)], right: [this.inst, h('div.panel.vitbox', {}, this.vit.el), h('div.panel.acts', {}, this.gb, h('button.ghost', { type: 'button', onclick: (e) => { hint(); refocus(e); } }, L('Hint', 'Petunjuk'), h('kbd', {}, 'H')), this.nameB)], say: this.say }); this.paintCard(); this.mini.v.paint(null); room.canvas.focus({ preventScroll: true });
  }
  // ---- what scripts use -------------------------------------------------------------------------
  step(k) { this.k = k; this.stage.mark(k); this.br = null; this.paintCard(); }
  stepNo() { const i = this.steps.findIndex((x) => x[0] === this.k); const o = this.run.case.target ? 1 : 0, n = this.steps.length + o; return i < 0 ? '' : L(`Step ${i + 1 + o} of ${n}`, `Langkah ${i + 1 + o} dari ${n}`); }
  /** Side panel: where we are, what to do, and the patient. */
  paintCard() { const b = this.br, c = this.run.case, s = this.steps.find((x) => x[0] === this.k); this.gb.disabled = this.gt.disabled = !b; this.card.replaceChildren(...[s && h('p.no', {}, this.stepNo()), h('h2', {}, b ? b.title : s ? s[1] : c.title), b && h('ol.todo', {}, b.todo.map((t) => h('li', {}, h('span', {}, t)))), h('details', { open: !b }, h('summary', {}, L('Patient', 'Pasien')), h('p', {}, c.who), h('p', {}, c.finding))].filter(Boolean)); }
  /** Explain a hands-on part before it starts: { title, see, todo: [...], keys }. Opens by itself when guided. */
  async brief(b) { if (this.dead) return new Promise(() => {}); this.br = b; this.paintCard(); if (this.run.guided) await this.showBrief(); }
  showBrief() { const b = this.br; if (!b || this.locked) return Promise.resolve(); return new Promise((res) => { const go = h('button.go', { type: 'button', onclick: () => { this.stage.modal(false); this.room.canvas.focus({ preventScroll: true }); res(); } }, L('Start this step', 'Mulai langkah ini'));
    ask.mount(h('div.brief', { role: 'dialog', 'aria-label': b.title }, h('p.no', {}, this.stepNo()), h('h2', {}, b.title), h('p.see', {}, b.see), h('ol.todo', {}, b.todo.map((t) => h('li', {}, h('span', {}, t)))), h('ul.keylist', {}, (b.keys || SCOPE_KEYS).map(([k, t]) => h('li', {}, k.map((x) => h('kbd', {}, x)), h('span', {}, t)))), go)); this.stage.modal(true); go.focus({ preventScroll: true }); }); }
  until(cond) { return new Promise((r) => this.waits.push({ cond, r })); }
  sleep(s) { const e = this.t + s; return this.until(() => this.t >= e); }
  every(fn) { this.jobs.add(fn); return () => this.jobs.delete(fn); }
  add(p) { this.props.push(p); return p; }
  remove(p) { const i = this.props.indexOf(p); if (i >= 0) { this.room.view.drop(p); this.props.splice(i, 1); } }
  say3(t, s = 3, bad = false) { this.flash = t; this.flashT = s; this.flashBad = bad; }
  fault(id, t, pts = 3) { this.faults.push({ id, t, pts }); this.say3(t, 4, true); sound('bad'); buzz(50); }
  skill(k, got, max, why) { this.rows.push({ k, got: Math.round(clamp(got, 0, max)), max, why }); }
  /** One decision. Its points count toward the decision score. */
  async ask(o) { if (this.dead) return new Promise(() => {}); const n = o.a.length, R = rng(Math.floor((this.run.seed + this.quiz.length * 0.137) * 1e6)), ix = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0 && !o.keep; i--) { const j = Math.floor(R() * (i + 1)); [ix[i], ix[j]] = [ix[j], ix[i]]; } o = { ...o, a: ix.map((i) => o.a[i]), ok: ix.indexOf(o.ok ?? 0) }; this.stage.modal(true); window.__ask = o; const r = await ask({ ...o, onpick: (ok) => { this.quiz.push({ q: o.q, right: ok, why: o.why, best: o.a[o.ok] }); } }); window.__ask = null; this.stage.modal(false); return r; }
  /** Show tools as numbered chips. list: [{ id, icon, label, fn, on }] */
  toolbelt(list, title = L('Tools', 'Alat')) { this.belt = null; if (!list) { this.box.hidden = true; this.box.replaceChildren(); return; } this.belt = list.map((t, i) => { const b = h('button.chip', { type: 'button', 'aria-pressed': !!t.on, onclick: (e) => { if (this.locked) return; buzz(); t.fn(b); refocus(e); } }, icon(t.icon), h('span', {}, t.label), h('kbd', {}, String(i + 1))); b.tool = t; return b; }); this.box.hidden = false; this.box.replaceChildren(h('h2', {}, title), h('div.chips', {}, this.belt)); }
  pick(i) { this.belt?.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); }
  /** Instrument panel. draw(g, w, h) runs about 15 times a second. */
  panel(title, draw, { ratio = 1.35, read = null, big = false, fill = false } = {}) { this.drawI = null; if (this.big && !big) { this.big = false; this.stage.view(this.room.box); this.inst.classList.remove('swap'); } if (!title) { this.inst.hidden = true; this.inst.replaceChildren(); return; } const c = h('canvas.dial', { role: 'img', 'aria-label': title }); if (!fill) { c.style.aspectRatio = ratio; c.style.setProperty('--ar', ratio); } this.ic = c; this.ig = c.getContext('2d'); this.drawI = draw; this.readF = read; this.rd = h('p.readout'); this.inst.hidden = false; if (big) { this.big = true; c.classList.add('bigdial'); c.classList.toggle('filldial', fill); this.stage.view(c); this.inst.classList.add('swap'); this.inst.replaceChildren(h('h2', {}, L('Scope view', 'Tampilan bronkoskop')), this.room.box, read ? this.rd : ''); } else this.inst.replaceChildren(h('h2', {}, title), c, read ? this.rd : ''); }
  /** Set the action button. */
  action(label, press, { on = true } = {}) { Object.assign(this.act, { label, press, on }); }
  noAction(label = L('Follow the instruction above', 'Ikuti petunjuk di atas')) { Object.assign(this.act, { label, press: null, on: false }); }
  /** Wait for one press of the action button while cond() holds. */
  press(label, cond = () => true) { return new Promise((r) => { const off = this.every(() => { this.act.on = !!cond(); }); this.action(label, (v) => { if (!v) return; off(); this.noAction(); sound('pick'); r(); }, { on: !!cond() }); }); }
  /** Guide the scope to a branch (or place in it); resolves on arrival. */
  async goto(id, { s = 2, near = null, text = null, done = null } = {}) { const b = byId.get(id), g = (this.goal = { b, s, text }); await this.until(() => (done ? done() : this.sim.b === b && this.sim.s >= s && (!near || dist(this.sim.p, near) < 7))); if (this.goal === g) this.goal = null; sound('good'); }
  /** What to do next to reach the current goal. */
  guide() { const { b, s, text } = this.goal, cur = this.sim.b; if (cur === b) { if (this.sim.s < s) return text || L(`You are in ${inText(b).en}. Advance a little further.`, `Anda berada di ${inText(b).id}. Maju sedikit lagi.`); return text || ''; }
    if (!isAncestor(cur, b)) { let a = cur; while (a && a !== b && !isAncestor(a, b)) a = a.parent; const x = inText(cur), y = inText(a); return cur.id !== a.id ? L(`You are in ${x.en}. Pull back to ${y.en}.`, `Anda berada di ${x.id}. Tarik mundur ke ${y.id}.`) : L('Pull back a little.', 'Tarik mundur sedikit.'); }
    const p = pathTo(b), n = inText(p[p.indexOf(cur) + 1]), t = inText(b); return n.en === t.en ? L(`Move into ${t.en}. It is the next opening.`, `Masuk ke ${t.id}. Itu muara berikutnya.`) : L(`Destination: ${t.en.replace(/^the /, '')}. The next opening is ${n.en}.`, `Tujuan: ${t.id}. Muara berikutnya adalah ${n.id}.`); }
  // ---- frame --------------------------------------------------------------------------------------
  frame(dt) {
    if (this.locked) dt = 0; const busy = this.shared(dt), { sim, run } = this; run.driveT = this.t; for (const f of [...this.jobs]) f(dt); for (const w of [...this.waits]) if (w.cond()) { this.waits.splice(this.waits.indexOf(w), 1); w.r(); }
    this.veil = this.props.some((p) => p.block); this.say.className = this.flashT > 0 ? `say ${this.flashBad ? 'wrong' : 'news'}` : 'say'; if (this.flashT > 0) { this.flashT -= dt; this.text(res(this.flash)); } else if (!busy) { const g = this.goal, t = res(this.hint); this.text(g && (this.sim.b !== g.b || !t) ? this.guide() : t); }
    put(this.where, this.names ? fullName(sim.b) : L(`${Math.round(sim.depth)} mm in`, `Kedalaman ${Math.round(sim.depth)} mm`)); if (this.showT > 0) this.showT -= dt;
    const marks = [], g = this.goal; if (g && this.showT > 0 && isAncestor(sim.b, g.b) && sim.b !== g.b) { const p = pathTo(g.b); marks.push({ b: p[p.indexOf(sim.b) + 1], c: skin.goal, dash: 1 }); }
    this.show(marks, this.target || null, dt); if (this.after) { const w = this.room.canvas.clientWidth; if (w) this.after(this.room.ox, w, this.room.view); }
    if (this.drawI && (this.fi = (this.fi || 0) + dt) > 0.06) { this.fi = 0; const c = this.ic, w = c.clientWidth, hh = c.clientHeight; if (w) { const k = Math.min(devicePixelRatio || 1, 2); if (c.width !== Math.round(w * k) || c.height !== Math.round(hh * k)) { c.width = Math.round(w * k); c.height = Math.round(hh * k); } const u = uiScale(); this.ig.setTransform(k * u, 0, 0, k * u, 0, 0); this.ig.clearRect(0, 0, w / u, hh / u); this.drawI(this.ig, w / u, hh / u); } if (this.readF) put(this.rd, res(this.readF)); }
  }
  extras() { return { props: this.props, pools: this.pools, tone: this.tone, tools: this.tools() }; }
  /** Points: decisions 40, technique 40, safety and handling 20. */
  summary() { const q = this.quiz, right = q.filter((x) => x.right).length, m = this.sim, c = Math.max(0, m.contacts - 3), hn = this.run.hints || 0, f = this.faults, lost = f.reduce((a, x) => a + x.pts, 0) + (this.p.lowT > 45 ? 5 : this.p.lowT > 20 ? 3 : this.p.lowT > 8 ? 1 : 0) + Math.min(4, c * 0.5) + Math.min(4, hn) + (this.p.over ? 4 : 0), max = this.rows.reduce((a, r) => a + r.max, 0) || 1, k = 40 / max;
    const rows = [{ k: L('Decisions', 'Keputusan'), got: Math.round((40 * right) / (q.length || 1)), max: 40, why: L(`${right} of ${q.length} correct at the first attempt.`, `${right} dari ${q.length} benar pada jawaban pertama.`) }, ...this.rows.map((r) => ({ ...r, got: Math.round(r.got * k), max: Math.round(r.max * k) })), { k: L('Safety and handling', 'Keselamatan dan kendali'), got: Math.round(clamp(20 - lost, 0, 20)), max: 20, why: L(`Lowest SpO\u2082 ${Math.round(this.p.min)}%, ${m.contacts} wall ${m.contacts === 1 ? 'contact' : 'contacts'}${hn ? `, ${hn} ${hn === 1 ? 'hint' : 'hints'}` : ''}.`, `SpO\u2082 terendah ${Math.round(this.p.min)}%, ${m.contacts} kali menyentuh dinding${hn ? `, ${hn} petunjuk` : ''}.`) }];
    return { rows, total: rows.reduce((a, r) => a + r.got, 0), quiz: q, faults: f, t: this.t }; }
  dispose() { this.dead = true; if (this.big) this.panel(null); super.dispose(); for (const p of this.props) this.room.view.drop(p); this.jobs.clear(); this.waits.length = 0; }
}
export { at, dist, isTouch, Str };
