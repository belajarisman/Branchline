// Scope input. Keyboard: WASD under the left hand, arrows under the right. Touch: a see-through
// bronchoscope, with the control head under the left thumb and the insertion tube under the right.
import { clamp } from './vec.js';
import { L, put } from './i18n.js';
import { inverted, buzz, onChange } from './prefs.js';
import { h, s, hold, icon, refocus, suctionSound } from './ui.js';

const KEYS = { KeyW: ['ins', 1], KeyS: ['ins', -1], KeyA: ['roll', -1], KeyD: ['roll', 1], ArrowUp: ['flex', 1], ArrowDown: ['flex', -1], ArrowLeft: ['roll', -1], ArrowRight: ['roll', 1] };
const curve = (v) => { const a = Math.abs(v); return a < 0.12 ? 0 : Math.sign(v) * Math.pow((a - 0.12) / 0.88, 1.5); };

/** A thumb zone that reports -1..1 on each axis while held and springs back to zero. */
export function thumb(el, range, cb, { x = true } = {}) {
  let id = null, o = null; const end = () => { if (id == null) return; id = null; el.classList.remove('on'); cb(0, 0); };
  el.addEventListener('pointerdown', (e) => { if (id != null) return; id = e.pointerId; o = [e.clientX, e.clientY]; try { el.setPointerCapture(id); } catch { /* synthetic pointer */ } el.classList.add('on'); buzz(8); e.preventDefault(); });
  el.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const f = (v) => clamp(v / range, -1, 1); cb(x ? f(e.clientX - o[0]) : 0, f(o[1] - e.clientY)); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, (e) => { if (e.pointerId === id) end(); }); el.addEventListener('contextmenu', (e) => e.preventDefault()); return end;
}

/** Control head: thumb lever moves up and down, the whole head turns with the wrist. */
function head(cb) {
  const body = s('g', { class: 'body' }), lever = s('g', { class: 'lev' }), arm = s('path', { class: 'arm', d: 'M80 50L80 88' });
  body.append(s('path', { class: 'glass', d: 'M92 22C104 14 124 12 146 20' }), s('path', { class: 'fill', d: 'M65 30q0-15 15-15t15 15l3 60q1 14-6 26l-7 28q-5 6-10 0l-7-28q-7-12-6-26z' }), s('path', { class: 'glass', d: 'M65 104L46 92M43 97l6-10' }), s('circle', { class: 'fill', cx: 102, cy: 46, r: 8 }), s('path', { class: 'glass', d: 'M110 44l14-6' }), s('circle', { class: 'fill', cx: 80, cy: 50, r: 6 }));
  lever.append(s('circle', { class: 'knob', cx: 80, cy: 88, r: 27 }), s('path', { class: 'grip', d: 'M69 81h22M69 88h22M69 95h22' }));
  let turn = 0; const el = h('div.shead', { role: 'group', 'aria-label': L('Control head: slide up or down to bend the tip, left or right to turn', 'Gagang kendali: geser naik turun untuk menekuk ujung, kiri kanan untuk memutar') }, s('svg', { viewBox: '0 0 160 160', 'aria-hidden': 'true' }, s('circle', { class: 'rim', cx: 80, cy: 88, r: 66 }), s('path', { class: 'mark', d: 'M80 30l-6 8h12zM80 146l-6-8h12zM22 88l8-6v12zM138 88l-8-6v12z' }), body, arm, lever), h('span.zl', {}, L('Lever and turn', 'Tuas dan putar')));
  const draw = (x, y) => { body.setAttribute('transform', `rotate(${turn} 80 88)`); lever.setAttribute('transform', `translate(${x * 34} ${-y * 34})`); arm.setAttribute('d', `M${80 + x * 13} ${50 + Math.abs(x) * 2}L${80 + x * 34} ${88 - y * 34}`); };
  const end = thumb(el, 46, (x, y) => { X = x; Y = y; draw(x, y); cb(x, y); }); let X = 0, Y = 0; return { el, end, turn(deg) { deg = Math.round(deg); if (deg !== turn) { turn = deg; draw(X, Y); } } };
}
/** Insertion tube: push up to go in, pull down to come out. The depth marks run past the mouthpiece. */
export function tubePad(cb, label) {
  const marks = s('g'); for (let i = -14; i < 15; i++) marks.append(s('path', { class: 'glass thin', d: `M${i % 5 ? 37 : 32} ${100 + i * 12}h${i % 5 ? 10 : 20}` })); const grip = s('g'), txt = s('text', { class: 'num', x: 42, y: 105, 'text-anchor': 'middle' }, '0');
  grip.append(s('rect', { class: 'knob', x: 8, y: 76, width: 68, height: 48, rx: 20 }), txt); const clip = `c${Math.random().toString(36).slice(2, 7)}`;
  const el = h('div.tube', { role: 'group', 'aria-label': label.aria }, s('svg', { viewBox: '0 0 84 200', 'aria-hidden': 'true' }, s('clipPath', { id: clip }, s('rect', { x: 28, y: 20, width: 28, height: 176, rx: 12 })), s('rect', { class: 'fill', x: 28, y: 20, width: 28, height: 176, rx: 12 }), s('g', { 'clip-path': `url(#${clip})` }, marks), s('path', { class: 'fill', d: 'M14 14q0-8 8-8h40q8 0 8 8v8q0 8-8 8H22q-8 0-8-8z' }), s('path', { class: 'mark', d: 'M42 40l-7 10h14zM42 186l-7-10h14z' }), grip), h('span.zl', {}, label.text));
  const end = thumb(el, 52, (_, y) => { grip.setAttribute('transform', `translate(0 ${-y * 42})`); cb(y); }, { x: false }); let last = -1;
  return { el, end, update(mm) { const r = Math.round(mm * 2) / 2; if (r === last) return; last = r; marks.setAttribute('transform', `translate(0 ${-(r * 3) % 60})`); txt.textContent = Math.round(mm); } };
}
/** Round see-through button. hold: fn(true|false); otherwise a tap. */
export function round(ic, label, fn, { hold: held = false, cls = '' } = {}) {
  const inner = [icon(ic), h('span', {}, label)]; if (held) { const b = hold(inner, fn, { 'aria-label': label }); b.className = `rb hold ${cls}`; return b; } return h(`button.rb${cls ? '.' + cls : ''}`, { type: 'button', 'aria-label': label, onclick: (e) => { buzz(); fn(e); refocus(e); } }, inner);
}
/** On-screen key: pressable, and lights up with the real one. */
const cap = (code, letter, label, fn) => { const b = hold([h('kbd', {}, letter), h('span', {}, label)], fn); b.classList.add('cap'); b.dataset.code = code; return b; };
export const cluster = (...keys) => h('div.cluster', {}, keys.map(([code, letter, label, fn], i) => { const b = cap(code, letter, label, fn); b.style.gridArea = ['1/2', '2/1', '2/2', '2/3'][i]; return b; }));

export class Controls {
  /** taps: { KeyL: fn, ... } run once per press. primary: button that Enter presses. */
  constructor(room, sim, { taps = {}, primary = null, actor = null, buttons = [] } = {}) {
    this.sim = sim; this.room = room; this.in = { ins: 0, flex: 0, roll: 0 }; this.pad = { ins: 0, flex: 0, roll: 0 }; this.held = new Set(); this.used = {}; this.off = []; this.suck = 0; this.primary = primary; this.actor = actor; const fire = (v) => { if (v ? this.locked || !actor.on : false) return; actor.press?.(v); }; if (actor) { this.aL = [h('span'), h('span')]; this.aB = [hold([this.aL[0], h('kbd', {}, 'Enter')], fire), hold([this.aL[1]], fire)]; this.aB[0].className = 'hold go act'; this.aB[1].className = 'hold go act tgo'; }
    const on = (t, e, f, o) => { t.addEventListener(e, f, o); this.off.push(() => t.removeEventListener(e, f, o)); }, press = (code) => (v) => { if (v && !this.locked) this.held.add(code); else this.held.delete(code); }, suck = (v) => { this.suck = v && !this.locked ? 1 : 0; };
    on(window, 'keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || this.locked || document.querySelector('dialog[open]')) return; const btn = e.target.closest?.('button,a,input,summary');
      if (KEYS[e.code]) { e.preventDefault(); this.held.add(e.code); this.light(e.code, true); } else if (e.code === 'Space' && !btn) { e.preventDefault(); if (!e.repeat) suck(true); this.light('Space', true); } else if (e.code === 'Enter' && !btn && actor) { e.preventDefault(); if (!e.repeat) { fire(true); this.aB[0].classList.add('on'); } } else if (e.code === 'Enter' && !btn) { e.preventDefault(); if (!e.repeat && primary && !primary.disabled) primary.click(); } else if (taps[e.code] && !e.repeat) { e.preventDefault(); taps[e.code](); } });
    on(window, 'keyup', (e) => { this.held.delete(e.code); this.light(e.code, false); if (e.code === 'Space') suck(false); if (e.code === 'Enter' && actor) { fire(false); this.aB[0].classList.remove('on'); } }); on(window, 'blur', () => { this.held.clear(); suck(false); });
    // the picture itself can be dragged and scrolled too
    const c = room.canvas; let p = null; on(c, 'pointerdown', (e) => { if (this.locked || this.grab) return; p = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); }); on(c, 'pointermove', (e) => { if (!p || this.locked) return; const f = 560 / Math.max(280, c.clientWidth), dx = (e.clientX - p[0]) * f, dy = (e.clientY - p[1]) * f; p = [e.clientX, e.clientY]; if (dx) { this.sim.torque(dx * 0.0062); this.use('roll', dx * 0.006); } if (dy) { this.sim.bend(-dy * 0.0056); this.use('flex', dy * 0.0056); } });
    for (const t of ['pointerup', 'pointercancel']) on(c, t, () => (p = null)); on(c, 'wheel', (e) => { e.preventDefault(); if (!this.locked && !this.grab) this.wheel = clamp((this.wheel || 0) - e.deltaY * 0.05, -14, 14); }, { passive: false });
    const turnL = L('Turn', 'Putar');
    this.keys = h('div.keys', {}, cluster(['KeyW', 'W', L('Advance', 'Maju'), press('KeyW')], ['KeyA', 'A', turnL, press('KeyA')], ['KeyS', 'S', L('Pull back', 'Tarik'), press('KeyS')], ['KeyD', 'D', turnL, press('KeyD')]),
      h('div.midkeys', {}, (this.space = cap('Space', L('Space', 'Spasi'), L('Suction', 'Isap'), suck)), primary || (actor && this.aB[0])), cluster(['ArrowUp', '\u2191', '', press('ArrowUp')], ['ArrowLeft', '\u2190', turnL, press('ArrowLeft')], ['ArrowDown', '\u2193', '', press('ArrowDown')], ['ArrowRight', '\u2192', turnL, press('ArrowRight')]));
    const tips = () => { const up = L('Tip up', 'Ujung naik'), dn = L('Tip down', 'Ujung turun'), i = inverted(); put(this.keys.querySelector('[data-code=ArrowUp] span'), i ? dn : up); put(this.keys.querySelector('[data-code=ArrowDown] span'), i ? up : dn); }; tips(); this.off.push(onChange((k) => k === 'invert' && tips()));
    this.hd = head((x, y) => { this.pad.roll = curve(x); this.pad.flex = curve(y); }); this.tb = tubePad((y) => { this.pad.ins = curve(y); }, { text: L('Push and pull', 'Dorong dan tarik'), aria: L('Insertion tube: push up to advance, pull down to withdraw', 'Selang insersi: dorong ke atas untuk maju, tarik ke bawah untuk mundur') });
    this.touch = h('div.gamepad', {}, this.hd.el, h('div.btns', {}, (this.tgo = primary && h('button.go.tgo', { type: 'button', onclick: () => primary.click() }, primary.label)) || (actor && this.aB[1]), round('suction', L('Suction', 'Isap'), suck, { hold: true, cls: 'valve' }), buttons), this.tb.el);
    this.el = h('div.ctl', {}, this.keys, this.touch);
  }
  /** Rename the controls while they move a tool instead of the scope; null puts the usual names back. */
  names(m) { if (!this.own) { this.own = new Map(); for (const b of this.keys.querySelectorAll('[data-code]')) this.own.set(b.dataset.code, b.querySelector('span')); this.own.set('head', this.hd.el.querySelector('.zl')); this.own.set('tube', this.tb.el.querySelector('.zl')); this.plain = { KeyW: L('Advance', 'Maju'), KeyS: L('Pull back', 'Tarik'), KeyA: L('Turn', 'Putar'), KeyD: L('Turn', 'Putar'), ArrowLeft: L('Turn', 'Putar'), ArrowRight: L('Turn', 'Putar'), head: L('Lever and turn', 'Tuas dan putar'), tube: L('Push and pull', 'Dorong dan tarik') }; } for (const k in this.plain) put(this.own.get(k), m?.[k] ?? this.plain[k]); for (const [k, e] of this.own) if (/^(Key|Arrow)/.test(k)) e.parentNode.classList.toggle('idle', !!m && !m[k]); this.hd.el.classList.toggle('idle', !!m && !m.head); this.tb.el.classList.toggle('idle', !!m && !m.tube); }
  light(code, v) { this.keys.querySelector(`[data-code="${code}"]`)?.classList.toggle('on', v); }
  use(k, v) { this.used[k] = (this.used[k] || 0) + Math.abs(v); }
  set locked(v) { this._l = v; if (v) { this.held.clear(); this.suck = 0; this.actor?.press?.(false); this.hd?.end(); this.tb?.end(); suctionSound(false); } } get locked() { return this._l; }
  tick(dt) {
    const m = this.sim, v = { ...this.pad }; for (const c of this.held) { const [a, d] = KEYS[c]; v[a] += d; } if (inverted()) v.flex = -v.flex;
    for (const k of ['ins', 'flex', 'roll']) { this.in[k] += (clamp(v[k], -1, 1) - this.in[k]) * (1 - Math.exp(-dt * 12)); if (Math.abs(this.in[k]) < 0.01) this.in[k] = 0; }
    if (this.grab) { this.wheel = 0; this.grab(this.in, dt); } else { const sp = clamp(4 + m.b.r0 * 2.1, 7, 23) * (this.in.ins < 0 ? 1.5 : 1); let mm = this.in.ins * sp * dt; if (this.wheel) { const d = this.wheel * Math.min(1, dt * 9); this.wheel -= d; mm += d; if (Math.abs(this.wheel) < 0.05) this.wheel = 0; }
    if (this.in.roll) { m.torque(this.in.roll * 1.7 * dt); this.use('roll', this.in.roll * dt * 1.7); } if (this.in.flex) { m.bend(this.in.flex * 1.35 * dt); this.use('flex', this.in.flex * dt * 1.3); } if (mm) { const d = m.insert(mm); this.use(mm > 0 ? 'fwd' : 'back', d); } }
    if (this.suck) { this.room.suction(dt); this.use('suck', dt); } suctionSound(!!this.suck); this.tb.update(m.depth); this.hd.turn(m.roll * 57.2958); if (this.tgo) this.tgo.disabled = this.primary.disabled; if (this.actor) for (const i of [0, 1]) { put(this.aL[i], this.actor.label); if (this.aB[i].disabled === !!this.actor.on) this.aB[i].disabled = !this.actor.on; }
  }
  dispose() { this.off.forEach((f) => f()); suctionSound(false); }
}
