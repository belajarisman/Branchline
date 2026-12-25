import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CASES } from '../src/js/cases.js';
import { SOURCES } from '../src/js/sources.js';
import { branches, fullName, code } from '../src/js/airway.js';
import { Str } from '../src/js/i18n.js';

const nums = (s) => (s.replace(/(\d)[.,](?=\d{3}\b)/g, '$1').replace(/(\d),(\d)/g, '$1.$2').match(/\d+(\.\d+)?/g) || []).sort();
const pairs = []; const walk = (x, at) => { if (x instanceof Str) pairs.push([at, x]); else if (Array.isArray(x)) x.forEach((y, i) => walk(y, `${at}[${i}]`)); else if (x && typeof x === 'object' && !['branch', 'lesion'].includes(at.split('.').pop())) for (const k in x) walk(x[k], `${at}.${k}`); };
CASES.forEach((c) => walk(c, c.id)); walk(SOURCES, 'src');
test('every case and source text exists in both languages with the same numbers', () => {
  assert.ok(pairs.length > 90, `${pairs.length} pairs`); for (const [at, s] of pairs) { assert.ok(s.en && s.id, at); assert.deepEqual(nums(s.id), nums(s.en), `${at}\n${s.en}\n${s.id}`); }
});
test('every branch has an Indonesian name', () => { for (const b of branches) { assert.ok(fullName(b).id, b.id); assert.doesNotMatch(fullName(b).id, /\b(bronchus|bronchi|Right|Left|undefined|null)\b/, fullName(b).id); assert.ok(String(code(b).id ?? code(b))); } });
