import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const file = (p) => readFileSync(new URL(`../${p}`, import.meta.url)), man = JSON.parse(file('src/manifest.webmanifest')), sw = String(file('src/sw.js')), html = String(file('src/index.html'));

test('the manifest has what browsers ask for before they offer to install', () => {
  assert.ok(man.name && man.short_name && man.start_url && man.display === 'standalone'); for (const n of [192, 512]) assert.ok(man.icons.some((i) => i.sizes === `${n}x${n}`)); assert.ok(man.icons.some((i) => i.purpose === 'maskable'));
  for (const k of ['start_url', 'scope', 'id']) assert.equal(man[k], './', `${k} must stay relative: the site lives in a sub-folder on GitHub Pages`);
});
test('each icon is a PNG of the size the manifest gives', () => { for (const i of man.icons) { const b = file(`src/${i.src}`); assert.equal(b.toString('latin1', 1, 4), 'PNG'); assert.equal(`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`, i.sizes); } });
test('the page points at the manifest and icon, and the worker keeps them', () => { for (const f of ['manifest.webmanifest', 'icon-192.png']) { assert.ok(html.includes(`href="${f}"`), f); assert.ok(sw.includes(`'${f}'`), f); } assert.ok(html.includes('viewport-fit=cover')); });
test('files at the project root are the ones in src', () => { for (const f of ['manifest.webmanifest', 'sw.js', 'icon-192.png', 'icon-512.png']) assert.ok(file(f).equals(file(`src/${f}`)), `${f}: run npm run build`); });
test('the worker asks the network first, so an update never hides behind an old copy', () => { assert.match(sw, /cache: 'no-cache'/); assert.ok(sw.indexOf('get(PAGE)') > 0); assert.ok(!/ignoreSearch/.test(sw)); });
