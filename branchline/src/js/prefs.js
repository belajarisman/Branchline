// Player settings: language, colour mode, input, lever direction. Kept in this browser only.
import { setLang, getLang } from './i18n.js';
import { save, saved } from './store.js';
const root = document.documentElement, subs = new Set(), sys = matchMedia('(prefers-color-scheme: dark)');
export const onChange = (f) => { subs.add(f); return () => subs.delete(f); };
const tell = (k) => subs.forEach((f) => f(k));

// ---- colour mode: the player's choice, else the page's host, else the system
export const mode = () => saved().mode || root.dataset.theme || (sys.matches ? 'dark' : 'light');
export const isDark = () => root.dataset.mode === 'dark';
function paint() { const m = mode() === 'dark' ? 'dark' : 'light'; if (root.dataset.mode === m) return; root.dataset.mode = m; const t = document.querySelector('meta[name=theme-color]'); if (t) t.content = m === 'dark' ? '#170c10' : '#f3c3b6'; tell('mode'); }
export function setMode(m) { save((d) => { d.mode = m; }); paint(); }
sys.addEventListener('change', paint); new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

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

export const inverted = () => !!saved().invert;
export const setInverted = (v) => { save((d) => { d.invert = v; }); tell('invert'); };
export function start() { setLang(saved().lang || 'en'); paint(); use(input); }
export const buzz = (ms = 12) => { if (isTouch()) try { navigator.vibrate?.(ms); } catch { /* not supported */ } };
