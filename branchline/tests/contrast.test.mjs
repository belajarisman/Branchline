import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SEG_COLOR } from '../src/js/airway.js';

const css = readFileSync(new URL('../src/css/style.css', import.meta.url), 'utf8');
const block = (sel) => { const i = css.indexOf(`\n${sel} {`); assert.ok(i >= 0, sel); return Object.fromEntries([...css.slice(i, css.indexOf('}', i)).matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]])); };
const light = block(':root'), dark = { ...light, ...block('html[data-mode=dark]') }, band = block('.cases');
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// [foreground, background, minimum]: 4.5 for text, 3 for control outlines, focus rings and state fills
const PAIRS = [
  ...['bg', 'surface', 'sunk', 'hero', 'hero-deep', 'line'].map((b) => ['text', b, 4.5]), ...['bg', 'surface', 'sunk'].map((b) => ['muted', b, 4.5]), ...['bg', 'surface', 'sunk'].map((b) => ['warn', b, 4.5]),
  ['on-accent', 'accent', 4.5], ['on-accent', 'accent-hover', 4.5], ['on-state', 'good', 4.5], ['on-state', 'bad', 4.5], ['accent', 'bg', 4.5],
  ...['bg', 'surface', 'hero'].map((b) => ['accent', b, 3]), ...['bg', 'surface', 'sunk'].map((b) => ['edge', b, 3]), ...['bg', 'surface', 'hero'].map((b) => ['focus', b, 3]),
];
for (const [name, t] of [['light', light], ['dark', dark]]) test(`${name} mode: text, controls and focus rings are readable`, () => { for (const [f, b, min] of PAIRS) { const r = ratio(t[f], t[b]); assert.ok(r >= min, `${f} on ${b}: ${r.toFixed(2)} < ${min}`); } });
for (const [name, t] of [['light', light], ['dark', dark]]) test(`cases band in ${name} mode is readable`, () => { const q = { ...t, ...band }; for (const [f, b, min] of [['text', 'band', 4.5], ['muted', 'band', 4.5], ['text', 'surface', 4.5], ['muted', 'surface', 4.5], ['text', 'sunk', 4.5], ['on-accent', 'accent', 4.5], ['accent', 'band', 3], ['focus', 'band', 3]]) { const r = ratio(q[f], q[b]); assert.ok(r >= min, `${f} on ${b}: ${r.toFixed(2)} < ${min}`); } });
test('a segment number is readable on its resin colour', () => { for (const c of Object.values(SEG_COLOR)) assert.ok(Math.max(ratio('#ffffff', c), ratio('#000000', c)) >= 4.5, c); });
