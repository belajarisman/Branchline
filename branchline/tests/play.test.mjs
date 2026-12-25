import test from 'node:test';
import assert from 'node:assert/strict';
import { byId, SEGMENTS, branches, generation } from '../src/js/airway.js';
import { ScopeSim } from '../src/js/scope-sim.js';
import { Probe, relation } from '../src/js/ebus.js';
import { CASES, PATTERNS } from '../src/js/cases.js';
import { SOURCES } from '../src/js/sources.js';
import { lungDepth } from '../src/js/thorax.js';

const drive = (scope, id, limit = 90) => { const s = new ScopeSim({ scope }), t = byId.get(id); for (let i = 0; i < limit * 30 && !(s.b === t && s.s > t.r0) && !s.wedged; i++) { s.auto(t, 1 / 30); s.tick(1 / 30); } return s; };
test('the thin scope can enter every segment and subsegment', () => { for (const b of branches.filter((x) => (generation(x) === 3 && x.id === x.seg) || generation(x) === 4)) assert.equal(drive('thin', b.id).b.id, b.id); });
test('the ultrathin scope goes deeper than the thin one', () => { for (const c of CASES) assert.ok(generation(drive('ultrathin', c.target).b) > generation(drive('thin', c.target).b), c.id); });
test('pulling back returns the scope along its own path', () => { const s = drive('thin', 'RB1a'); for (let i = 0; i < 800 && s.b.id !== 'T'; i++) s.insert(-1); assert.equal(s.b.id, 'T'); });
test('withdrawn scope can go to the other lung', () => { const s = drive('thin', 'RB10a'), t = byId.get('LB12a'); for (let i = 0; i < 6000 && s.b !== t; i++) s.auto(t, 1 / 30); assert.equal(s.b, t); });
test('every lesion can be brought within the probe, with either scope', () => {
  for (const c of CASES) for (const scope of ['thin', 'ultrathin']) { const s = drive(scope, c.target), best = new Set(); for (let tries = 0; tries < 7; tries++) { const p = new Probe(s); let q = p; for (let k = 0; k < tries; k++) { q.ext = k < 3 ? 2 : q.max; q.redirect(); } for (let e = 0; e <= q.max; e += 0.5) { q.ext = e; best.add(relation(c.lesion, q.pose().p)); } }
    // the direct route through the target branch must work too
    const d = new Probe(s); for (let b = byId.get(c.target); b && b !== s.b; b = b.parent) if (b.parent) d.choice.set(b.parent.id, b.parent.children.indexOf(b)); for (let e = 0; e <= d.max; e += 0.5) { d.ext = e; best.add(relation(c.lesion, d.pose().p)); } assert.ok(best.has('within'), `${c.id} ${scope}: ${[...best]}`); } });
test('lesions sit in lung, sizes match the text, and every citation exists', () => {
  for (const c of CASES) { assert.ok(lungDepth(...c.lesion.c) > 5, c.id); assert.equal(+c.finding.en.match(/(\d+) mm/)[1], c.r * 2, `${c.id} size`); assert.ok(PATTERNS[c.pattern]); for (const k of [...c.src, ...c.check.src]) assert.ok(SOURCES[k], k); assert.ok(c.check.ok < c.check.a.length); }
  for (const [k, s] of Object.entries(SOURCES)) assert.match(s.u, /^https:\/\//, k);
});
test('segments listed for inspection run in ascending order', () => { const n = SEGMENTS.map((s) => (s[0] === 'L' ? 100 : 0) + (s === 'LB12' ? 1 : +s.slice(2))); assert.deepEqual(n, [...n].sort((a, b) => a - b)); });
