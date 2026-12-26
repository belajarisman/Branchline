import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SKINS, MODES, contrast as ratio, onColor } from '../src/js/theme.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'), css = read('src/css/style.css');
const block = (sel) => { const i = css.indexOf(`\n${sel} {`); assert.ok(i >= 0, sel); return Object.fromEntries([...css.slice(i, css.indexOf('}', i)).matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]])); };
const washi = block(':root'), PAGE = { washi, aizome: { ...washi, ...block('html[data-mode=aizome]') }, sumi: { ...washi, ...block('html[data-mode=sumi]') } };
const check = (t, pairs) => { for (const [f, b, min] of pairs) { const r = ratio(t[f], t[b]); assert.ok(r >= min, `${f} ${t[f]} on ${b} ${t[b]}: ${r.toFixed(2)} < ${min}`); } };
// [foreground, background, minimum]: 7 for running text (WCAG AAA), 5 for text on coloured fills and state words, 3 for outlines and focus rings
const PAIRS = [
  ...['bg', 'surface', 'sunk', 'hero', 'band', 'line', 'hero-deep'].map((b) => ['text', b, 7]), ...['bg', 'surface', 'band', 'sunk'].map((b) => ['muted', b, 7]),
  ...['warn', 'ok', 'score'].flatMap((f) => ['bg', 'surface', 'sunk', 'band'].map((b) => [f, b, 5])),
  ['on-accent', 'accent', 7], ['on-accent', 'accent-hover', 7], ['on-state', 'good', 5], ['on-state', 'bad', 5], ['on-deep', 'deep', 7], ['on-deep-go', 'deep-go', 7], ['on-deep-go', 'deep-hover', 7],
  ['screen-ink', 'screen', 7], ['plate-ink', 'plate', 7], ['lum-ink', 'lum', 4.5],
  ...['accent', 'edge', 'focus'].flatMap((f) => ['bg', 'surface', 'band'].map((b) => [f, b, 3])), ['on-deep', 'deep', 3], ['accent', 'sunk', 3], ['focus', 'hero', 3],
];
for (const m of MODES) {
  const s = SKINS[m], t = PAGE[m];
  test(`${m}: text, controls and focus rings are readable`, () => check(t, PAIRS));
  test(`${m}: instrument text is readable on its panel and on images`, () => {
    check(s, ['screen', 'cell'].flatMap((b) => [['ink', b, 7], ['dim', b, 5.5], ...['goodInk', 'aimInk', 'badInk', 'cursorInk'].map((f) => [f, b, 4.5])]));
    check(s, [['ink', 'sel', 7], ['plateInk', 'plateSolid', 7], ['plateDim', 'plateSolid', 7], ['imgBad', 'plateSolid', 5], ['route', 'plateSolid', 5], ['goal', 'plateSolid', 5], ['mark', 'plateSolid', 5], ['stop', 'plateSolid', 5], ['discInk', 'disc', 7]]);
  });
  test(`${m}: a segment number is readable on its colour`, () => { for (const [k, c] of Object.entries(s.seg)) assert.ok(ratio(onColor(c), c) >= 4.5, `${k} ${c}`); for (const c of s.cand) assert.ok(ratio(onColor(c), c) >= 4.5, c); });
}
test('no colour used for text is a mark-only colour', () => { for (const k of ['text', 'muted', 'warn', 'ok', 'score', 'accent']) assert.ok(!['#0ea5e9', '#e5a93c', '#5b8a3c'].includes(washi[k]), k); });
test('the requested palettes are in place', () => {
  const has = (m, list) => { const all = (JSON.stringify(SKINS[m]) + JSON.stringify(PAGE[m])).toLowerCase(); for (const c of list.split(' ')) assert.ok(all.includes(c), `${m} ${c}`); };
  has('washi', '#f6f4ec #e5e1d4 #164e63 #165e83 #0ea5e9 #e5a93c #5b8a3c #6e56a3 #1c1c1e');
  has('aizome', '#0b1622 #1e3a5f #00a3af #132338 #2a4b6e #2dd4bf #6ee7b7 #f59e0b #a78bfa #f8f7f2');
  has('sumi', '#12151a #1e293b #134e4a #06b6d4 #facc15 #c084fc');
});
test('the view through the bronchoscope keeps its real colours in every look', () => {
  assert.ok(!/theme\.js/.test(read('src/js/scope-view.js')), 'the wall shader must not depend on the look');
  for (const m of MODES) { assert.equal(SKINS[m].wall, '#c9776a', m); assert.equal(SKINS[m].organ, SKINS.washi.organ, m); assert.ok(!('scope' in SKINS[m]) && !('smear' in SKINS[m]), m); }
});
test('light is the default look', () => { const html = read('src/index.html'); assert.match(html, /: 'washi';<\/script>/); assert.equal(SKINS.washi.dark, false); assert.ok(html.includes(`content="${washi.bg}"`)); for (const m of MODES) assert.equal(SKINS[m].page, PAGE[m].bg, m); });
test('red is left to blood and tissue', () => { for (const m of MODES) for (const [k, c] of Object.entries({ ...PAGE[m], ...Object.fromEntries(Object.entries(SKINS[m]).filter(([k, v]) => typeof v === 'string' && v[0] === '#' && !k.startsWith('organ'))) })) { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); assert.ok(!(r > 150 && r > 2 * g && r > 1.6 * b), `${m} ${k} ${c}`); } });
test('every colour token used in the stylesheet is defined', () => { const set = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1])), inline = /^--(c|on|ar|[stk]\d+)$/; for (const [, v] of css.matchAll(/var\((--[\w-]+)/g)) assert.ok(set.has(v) || inline.test(v), v); });
test('the version in Settings matches package.json', () => { const v = JSON.parse(read('package.json')).version; assert.ok(read('src/js/prefs.js').includes(`VERSION = '${v}'`)); });
