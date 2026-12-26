// Player settings: language, colour mode, input, lever direction. Kept in this browser only.
import { setLang, getLang } from './i18n.js';
import { save, saved } from './store.js';
import { MODES, skin, wear } from './theme.js';
export const VERSION = '1.5.0';
const root = document.documentElement, subs = new Set();
export const onChange = (f) => { subs.add(f); return () => subs.delete(f); };
const tell = (k) => subs.forEach((f) => f(k));

// ---- look: Washi (light) unless the player picks another. 'dark' is what older versions saved for the dark mode.
export const mode = () => { const m = saved().mode; return MODES.includes(m) ? m : m === 'dark' ? 'aizome' : 'washi'; };
function paint() { const m = mode(); if (root.dataset.mode === m && skin.worn) return; root.dataset.mode = m; wear(m, root); skin.worn = true; const t = document.querySelector('meta[name=theme-color]'); if (t) t.content = skin.page; tell('mode'); }
export function setMode(m) { save((d) => { d.mode = m; }); paint(); }

export function chooseLang(l) { save((d) => { d.lang = l; }); setLang(l); tell('lang'); }
export { getLang };

// ---- input: follow whatever the player last used, unless they fixed it
const coarse = matchMedia('(hover: none) and (pointer: coarse)'); let input = coarse.matches ? 'touch' : 'keys';
export const inputMode = () => input;
export const isTouch = () => input === 'touch';
function use(m) { const w = saved().input || m; if (w === input && root.dataset.input === w) return; input = w; root.dataset.input = w; tell('input'); }
export function setInput(m) { save((d) => { d.input = m; }); use(m || (coarse.matches ? 'touch' : 'keys')); }
addEventListener('pointerdown', (e) => use(e.pointerType === 'mouse' ? 'keys' : 'touch'), true);
addEventListener('keydown', (e) => { if (/^(Key[WASD]|Arrow)/.test(e.code)) use('keys'); }, true);

/** Lever as on a real scope, down bends the tip up. On unless the player turns it off. */
export const inverted = () => saved().invert !== false;
export const setInverted = (v) => { save((d) => { d.invert = v; }); tell('invert'); };
export function start() { setLang(saved().lang || 'en'); paint(); use(input); }
/** How much larger than normal the interface is on this screen; drawn panels scale their text by it. */
let scale = 0; const rescale = () => (scale = 0); addEventListener('resize', rescale); onChange(rescale);
export const uiScale = () => (scale ||= Math.max(1, parseFloat(getComputedStyle(root).fontSize) / 16 || 1));
export const buzz = (ms = 12) => { if (isTouch()) try { navigator.vibrate?.(ms); } catch { /* not supported */ } };
