// Small DOM helpers, icons, questions and sound.
import { L, Str, live, liveAttr } from './i18n.js';
export { save, saved } from './store.js';

export function h(tag, props = {}, ...kids) {
  const [t, ...cls] = tag.split('.'), e = document.createElement(t || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) { if (v instanceof Str) { liveAttr(e, k, v); continue; } if (k.startsWith('aria-')) { e.setAttribute(k, String(v)); continue; } if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') for (const [a, b] of Object.entries(v)) e.style.setProperty(a, b); else if (k in e && k !== 'list' && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat(9).filter((x) => x != null && x !== false).map((x) => (x instanceof Str ? live(x) : x))); return e;
}
export function s(tag, props = {}, ...kids) { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(props)) if (v instanceof Str) liveAttr(e, k, v); else if (v != null) e.setAttribute(k, v); e.append(...kids.flat(9).filter((x) => x != null).map((x) => (x instanceof Str ? live(x) : x))); return e; }
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/** Button that repeats while held. fn(true|false) */
export function hold(label, fn, props = {}) {
  const b = h('button.hold', { type: 'button', ...props }, label); let on = false; const set = (v) => { if (v === on) return; on = v; b.classList.toggle('on', v); fn(v); };
  b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); set(true); e.preventDefault(); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(t, () => set(false));
  b.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) set(true); } }); b.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') set(false); }); b.addEventListener('contextmenu', (e) => e.preventDefault()); return b;
}
/** Arrow keys or WASD move between the buttons in a box; 1 to 9 press them. Stops when the box leaves the page. */
const STEP = { ArrowDown: 1, ArrowRight: 1, KeyS: 1, KeyD: 1, ArrowUp: -1, ArrowLeft: -1, KeyW: -1, KeyA: -1 };
export function arrows(box, { numbers = true } = {}) {
  const f = (e) => { if (!box.isConnected) return removeEventListener('keydown', f); if (e.ctrlKey || e.metaKey || e.altKey || box.closest('[inert]') || document.querySelector('dialog[open]')) return;
    const B = [...box.querySelectorAll('button:not(:disabled)')], n = /^Digit([1-9])$/.exec(e.code); if (n && numbers) { const b = [...box.querySelectorAll('button')][n[1] - 1]; if (b && !b.disabled) { e.preventDefault(); b.click(); } return; }
    const d = STEP[e.code]; if (!d || !B.length) return; e.preventDefault(); const i = B.indexOf(document.activeElement); B[i < 0 ? 0 : (i + d + B.length) % B.length].focus(); };
  addEventListener('keydown', f); return box;
}
/** One question. Resolves with the chosen index after the feedback is acknowledged. */
export function ask({ q, a, ok, why, note, next = L('Continue', 'Lanjut'), extra, onpick }) {
  return new Promise((res) => {
    const fb = h('div.fb', { role: 'status' }), list = h('div.opts'); let done = false; const good = (k) => (Array.isArray(ok) ? ok.includes(k) : k === ok);
    a.forEach((t, i) => list.append(h('button.opt', { type: 'button', onclick: () => { if (done) return; done = true; const right = good(i); onpick?.(right, i);
      [...list.children].forEach((c, k) => { c.disabled = true; if (good(k)) { c.classList.add('good'); c.append(icon('check')); } else if (k === i) { c.classList.add('bad'); c.append(icon('cross')); } });
      sound(right ? 'good' : 'bad'); const b = h('button.go', { type: 'button', onclick: () => res({ i, right }) }, next);
      fb.append(h('p', {}, h('b', {}, right ? L('Right. ', 'Benar. ') : L('Not this one. ', 'Bukan ini. ')), why), b); b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); } }, h('span.lab', {}, t))));
    ask.mount(h('div.ask', {}, h('h2', {}, q), note && h('p.note', {}, note), extra, arrows(list), fb));
  });
}
ask.mount = () => {};

// ---- sound: all synthesised, off until the player turns it on -----------------------------------
let ac = null, on = false, lastBeep = 0;
export const soundOn = () => on;
export function toggleSound() { on = !on; if (on && !ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { on = false; } if (on) ac.resume?.(); return on; }
function tone(f, t = 0.09, type = 'sine', g = 0.05, at = 0, to) { const o = ac.createOscillator(), v = ac.createGain(), n = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, n); if (to) o.frequency.exponentialRampToValueAtTime(to, n + t); v.gain.setValueAtTime(0, n); v.gain.linearRampToValueAtTime(g, n + 0.008); v.gain.exponentialRampToValueAtTime(0.0001, n + t); o.connect(v).connect(ac.destination); o.start(n); o.stop(n + t + 0.02); }
export function sound(k) { if (!on || !ac) return; if (k === 'good') { tone(523, 0.12, 'triangle'); tone(784, 0.2, 'triangle', 0.05, 0.09); } else if (k === 'bad') tone(196, 0.25, 'triangle', 0.06, 0, 140); else if (k === 'bump') tone(90, 0.12, 'sine', 0.12, 0, 55); else if (k === 'pick') tone(660, 0.06, 'triangle', 0.04); else if (k === 'bite') { tone(300, 0.04, 'square', 0.02); tone(210, 0.05, 'square', 0.02, 0.06); } else if (k === 'cough') { tone(150, 0.16, 'sawtooth', 0.05, 0, 80); tone(140, 0.2, 'sawtooth', 0.05, 0.2, 70); } }
let hiss = null;
export function suctionSound(v) { if (!on || !ac) v = false; if (v === !!hiss) return; if (v) { const n = ac.sampleRate, b = ac.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = b; src.loop = true; f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = 0.8; g.gain.value = 0.035; src.connect(f).connect(g).connect(ac.destination); src.start(); hiss = src; } else { try { hiss.stop(); } catch { /* already stopped */ } hiss = null; } }
export function pulse(now, hr, spo2) { if (!on || !ac || now - lastBeep < 60 / hr) return; lastBeep = now; tone(300 + spo2 * 5.4, 0.07, 'sine', 0.018); }

// ---- icons: one 24 px outline family, drawn for this game ------------------------------------------
const P = {
  back: 'M15 5l-7 7 7 7', check: 'M5 12.5l4.5 4.5L19 7.5', cross: 'M6 6l12 12M18 6L6 18', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4', moon: 'M19.5 14.5A8 8 0 019.5 4.5a8 8 0 1010 10z',
  sound: 'M4 9.5v5h3.5L12 18.5v-13L7.500 9.500zM15.500 9a4 4 0 010 6M18 6.500a7.500 7.500 0 010 11', mute: 'M4 9.5v5h3.5L12 18.5v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5', eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9.300a2.700 2.700 0 100 5.400 2.700 2.700 0 000-5.400z',
  suction: 'M8.500 3v5.500M15.500 3v5.500M12 17.500V7M9 10l3-3 3 3M4.500 17.500c1.500 2 3.500 2 5 .500 1.500 1.500 3.500 1.500 5 0 1.500 1.500 3.500 1.500 5-.500', drop: 'M12 3.500s6 6.700 6 11a6 6 0 01-12 0c0-4.300 6-11 6-11zM12 12v5M9.500 14.500h5', o2: 'M8.500 6a5 5 0 100 10 5 5 0 000-10zM16 14.500c.300-1 1.100-1.500 2-1.500 1.200 0 2 .800 2 1.800 0 1.700-4 2.700-4 5.200h4.200',
  hint: 'M9 18h6M10 21h4M12 3a6 6 0 00-3.800 10.600c.700.600 1.100 1.300 1.300 2.100h5c.200-.800.600-1.500 1.300-2.100A6 6 0 0012 3z', probe: 'M12 21V9M12 6.500v.010M8.500 9.500a5 5 0 010-6M15.500 9.500a5 5 0 000-6M5.500 11.500a9 9 0 010-10M18.500 11.500a9 9 0 000-10', swap: 'M12 21v-7M12 14L6 6M12 14l6-8M6 11V6h5M18 11V6h-5',
};
export const icon = (n) => s('svg', { viewBox: '0 0 24 24', class: 'ic', 'aria-hidden': 'true' }, s('path', { d: P[n] }));
/** A row of key caps with what they do; hidden while playing by touch. */
export const legend = (rows) => h('ul.legend', {}, rows.map(([k, t]) => h('li', {}, k.map((x) => h('kbd', {}, x)), h('span', {}, t))));
/** After a mouse or touch press, hand the keyboard back to the scope. */
export const refocus = (e) => { if (e.detail > 0) document.querySelector('.ct,.ebus,.scope')?.focus({ preventScroll: true }); };
