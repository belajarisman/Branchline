// The three looks. Page colours live in style.css under html[data-mode=...]; this file holds what the canvases and the
// 3D views draw with. `skin` is one object that is refilled when the look changes, so drawings read it every frame.
//   washi   Washi Blueprint, light, the default
//   aizome  Aizome Night-Scope, dark indigo
//   sumi    Sumi & Neon Jade, charcoal hybrid
// Rules shared by all three: green = correct path or safe, gold = target, violet = warning. Red is left to blood and tissue.
// The view through the bronchoscope is not part of a look: mucosa, blood, mucus, tumour and instruments keep their real colours
// (scope-view.js, fx.js), and so do CT, X-ray and ultrasound pictures.
import { L } from './i18n.js';
export const NAMES = { washi: L('Washi Blueprint', 'Washi Blueprint'), aizome: L('Aizome Night-Scope', 'Aizome Night-Scope'), sumi: L('Sumi & Neon Jade', 'Sumi & Neon Jade') };
export const KIND = { washi: L('Light', 'Terang'), aizome: L('Dark', 'Gelap'), sumi: L('Hybrid', 'Hibrida') };
export const MODES = Object.keys(NAMES);

// The bronchial wall in cut-away drawings has the colour of mucosa in every look, as it does in the scope view
const TISSUE = { wall: '#c9776a' };
const DARK = { ...TISSUE, line: 0, deep: '#0b1622', discInk: '#0b1622', steel: '#dbe7f2', hole: '#050b12', organ: '#a63d33', organLight: '#ffd9d2', organInk: '#ffc3b8' };
export const SKINS = {
  washi: { ...TISSUE,
    dark: false, page: '#f6f4ec',
    // instrument panels: paper, grid, sumi ink. The *Ink colours are the same hues, dark enough for small text.
    screen: '#f6f4ec', grid: '#e5e1d4', ink: '#1c1c1e', dim: '#4f4d47', track: '#d8d3c3', zone: '#5b8a3c', line: 1.5, sel: '#e2ecf0', cell: '#ece8db',
    good: '#5b8a3c', goodInk: '#3b6423', aim: '#e5a93c', aimInk: '#764f00', bad: '#6e56a3', badInk: '#5b3a8c', cursor: '#0ea5e9', cursorInk: '#0b5f8a', deep: '#1c1c1e',
    disc: '#ffffff', discInk: '#1c1c1e', skip: '#6b6a70', tick: '#ffffff', balloon: '#dcebf2', water: '#7cc4e6', glass: '#164e63', steel: '#164e63', hole: '#ffffff', organ: '#a63d33', organLight: '#ffd9d2', organInk: '#8a2a20',
    // on top of images and the scope view
    plate: 'rgba(16,42,56,.9)', plateSolid: '#102a38', plateInk: '#f8f7f2', plateDim: '#dbe5ea', route: '#a8d582', goal: '#f0bd5a', mark: '#5cc3f2', stop: '#c9b6f2', imgBad: '#c9b6f2',
    cand: ['#5cc3f2', '#f0bd5a', '#c9b6f2'],
    tree: { style: 1, ghost: '#cfd8d6', hi: null, rim: '#0d2f3f', trunk: '#165e83', lobar: '#0ea5e9' },
    seg: { 0: '#0ea5e9', 1: '#e5a93c', 2: '#c4851a', 3: '#f2c66d', 4: '#5b8a3c', 5: '#8db36c', 6: '#6e56a3', 7: '#9a86c6', 8: '#533d85', 9: '#b3a2d9', 10: '#8466b8' }, tip: '#1c1c1e', lesion: '#e5a93c',
  },
  aizome: { ...DARK,
    dark: true, page: '#0b1622', screen: '#0f1d2e', grid: '#16293f', ink: '#f8f7f2', dim: '#b9c8d8', track: '#2a4b6e', zone: '#1d8f86', sel: '#1e3a5f', cell: '#132338',
    good: '#2dd4bf', goodInk: '#2dd4bf', aim: '#f59e0b', aimInk: '#f59e0b', bad: '#a78bfa', badInk: '#b49cfb', cursor: '#6ee7b7', cursorInk: '#6ee7b7',
    disc: '#f8f7f2', skip: '#5b6f86', balloon: '#1e3a5f', water: '#00a3af', glass: '#dbe7f2',
    plate: 'rgba(11,22,34,.9)', plateSolid: '#0b1622', plateInk: '#f8f7f2', plateDim: '#dbe5ef', route: '#2dd4bf', goal: '#f59e0b', mark: '#6ee7b7', stop: '#a78bfa', imgBad: '#b49cfb',
    cand: ['#2dd4bf', '#f59e0b', '#a78bfa'],
    tree: { style: 2, ghost: '#16304d', hi: '#2dd4bf', rim: '#00a3af', trunk: '#1e3a5f', lobar: '#1e3a5f', far: '#2a6187' },
    seg: { 0: '#5cc9d1', 1: '#6ee7b7', 2: '#34b98f', 3: '#a7f3d0', 4: '#22b8c7', 5: '#7fd8e4', 6: '#7fb2f0', 7: '#a9ccf7', 8: '#5a8fd6', 9: '#c6dcfa', 10: '#6aa5c9' }, tip: '#f8f7f2', lesion: '#f59e0b',
  },
  sumi: { ...DARK,
    dark: true, page: '#12151a', deep: '#12151a', discInk: '#12151a', hole: '#07090c', screen: '#171c24', grid: '#1e2530', ink: '#f8fafc', dim: '#b9c4d2', track: '#334155', zone: '#1b8a6c', sel: '#134e4a', cell: '#1e293b',
    good: '#34e5a9', goodInk: '#34e5a9', aim: '#facc15', aimInk: '#facc15', bad: '#c084fc', badInk: '#cb9bfd', cursor: '#06b6d4', cursorInk: '#5fd9ec',
    disc: '#f8fafc', skip: '#64748b', balloon: '#134e4a', water: '#06b6d4', glass: '#e2e8f0',
    plate: 'rgba(18,21,26,.9)', plateSolid: '#12151a', plateInk: '#f8fafc', plateDim: '#dde4ec', route: '#34e5a9', goal: '#facc15', mark: '#22cce6', stop: '#c084fc', imgBad: '#cb9bfd',
    cand: ['#22cce6', '#facc15', '#c084fc'],
    tree: { style: 2, ghost: '#232d3a', hi: '#34e5a9', rim: '#06b6d4', trunk: '#2a3950', lobar: '#1f4350', far: '#1a6a62' },
    seg: { 0: '#4cc3d6', 1: '#34e5a9', 2: '#1fae7f', 3: '#8ff2cf', 4: '#06b6d4', 5: '#6fd6e6', 6: '#8aa8d8', 7: '#b4c8ea', 8: '#6a8ac2', 9: '#cfdcf2', 10: '#5fa3b8' }, tip: '#f8fafc', lesion: '#facc15',
  },
};
export const skin = { name: 'washi', ...SKINS.washi };
const lin = (h) => [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
/** Colour as linear light, for the shaders. */
export const linear = lin;
export const contrast = (a, b) => { const [x, y] = [a, b].map((h) => { const [r, g, c] = lin(h); return 0.2126 * r + 0.7152 * g + 0.0722 * c; }).sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** Dark or light text, whichever reads better on a fill. */
export const onColor = (c) => (contrast('#ffffff', c) >= contrast('#000000', c) ? '#ffffff' : '#000000');
/** Refill the skin and hand the segment colours to the stylesheet as --s1 ... --s10, with their text colours --t1 ... */
export function wear(name, root) { Object.assign(skin, SKINS[name], { name }); if (root) for (const k in skin.seg) { root.style.setProperty(`--s${k}`, skin.seg[k]); root.style.setProperty(`--t${k}`, onColor(skin.seg[k])); } if (root) skin.cand.forEach((c, i) => root.style.setProperty(`--k${i}`, c)); }
