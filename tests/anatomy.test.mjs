import test from 'node:test';
import assert from 'node:assert/strict';
import { branches, byId, SEGMENTS, generation, mouthFrame, clockOf, CT_TURN, lobeOf, pathTo, at, family, branchDist, code } from '../src/js/airway.js';
import { SUBSEG } from '../tools/airway-source.mjs';

test('18 segments: 10 right, 8 left, no left B7', () => {
  assert.equal(SEGMENTS.length, 18); assert.equal(SEGMENTS.filter((s) => s[0] === 'R').length, 10); assert.ok(!byId.has('LB7')); for (const s of SEGMENTS) assert.ok(byId.get(s), s);
});
test('42 subsegments, each inside its own segment', () => {
  assert.equal(branches.filter((b) => generation(b) === 4).length, 42); for (const [seg, l] of SUBSEG) assert.ok(pathTo(byId.get(seg + l)).includes(byId.get(seg)));
  assert.equal(code(byId.get('LB12c')).en, 'Left B1+2c'); assert.equal(code(byId.get('LB12c')).id, 'B1+2c kiri');
});
const hours = (a, b) => { const d = Math.abs(a - b) % 12; return Math.min(d, 12 - d); };
test('segmental orifices sit where Zhong 2022 puts them (within 2 clock hours)', () => {
  // Left B7/B8 are left out: that table appears to swap them. Lingula depends on scope roll, so it gets 2.5 h.
  const key = { RUL: { RB1: 12, RB2: 3, RB3: 8 }, RML: { RB4: 3, RB5: 9 }, RBT: { RB7: 9 }, RBS: { RB8: 12 }, RB910: { RB9: 3, RB10: 6 }, LUD: { LB3: 3 }, LB910: { LB9: 9, LB10: 6 }, LLB: { LB4: 9, LB5: 3 } };
  for (const [p, kids] of Object.entries(key)) for (const [k, h] of Object.entries(kids)) { const c = clockOf(mouthFrame(byId.get(p), byId.get(k)), byId.get(k)); assert.ok(hours(c, h) <= (p === 'LLB' ? 2.5 : 2), `${k}: model ${c.toFixed(1)}, published ${h}`); }
  const lb12 = clockOf(mouthFrame(byId.get('LUD'), byId.get('LB12')), byId.get('LB12')); assert.ok(hours(lb12, 9) <= 1.5, `LB1+2 between 8 and 10, model ${lb12.toFixed(1)}`);
});
test("Kurimoto's CT turns follow from the scope's own geometry", () => {
  // Axial CT: screen right = patient left (+x), screen up = anterior (-y), viewed from the feet.
  const turned = { ccw: { up: [1, 0, 0], right: [0, 1, 0] }, cw: { up: [-1, 0, 0], right: [0, -1, 0] }, mirror: { up: [0, -1, 0], right: [-1, 0, 0] } }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  for (const id of ['RB1', 'LB12', 'RBS', 'RB910', 'LBT', 'LB910', 'BI']) { const b = byId.get(id), f = mouthFrame(b, b.children[0]), how = CT_TURN[lobeOf(b) || 'RLL'], t = turned[how]; assert.ok(dot(f.up, t.up) > 0.55, `${id} up`); assert.ok(dot(f.right, t.right) > 0.55, `${id} right`); assert.equal(f.f[2] > 0, how !== 'mirror', `${id} looks ${f.f[2] > 0 ? 'to the head' : 'to the feet'}`); }
});
test('unrelated airways never open into each other', () => {
  for (const b of branches) { const fam = new Set(family(b)); for (let s = b.length * 0.3; s <= b.length; s += 2) { const p = at(b, s).p; for (const o of branches) { if (fam.has(o) || o.max[0] < p[0] - 14 || o.min[0] > p[0] + 14 || o.max[2] < p[2] - 14 || o.min[2] > p[2] + 14) continue; assert.ok(branchDist(o, ...p).d > 0, `${b.id} centre lies inside ${o.id}`); } } }
});
