import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
// the case modules reach for a few browser globals when they load
const stub = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : stub()), apply: () => stub(), construct: () => stub() });
Object.assign(globalThis, { window: globalThis, document: { documentElement: { dataset: {} }, querySelector: () => null, createElement: () => ({ getContext: () => stub(), style: {} }) }, matchMedia: () => ({ matches: false, addEventListener() {} }), MutationObserver: class { observe() {} }, addEventListener() {}, localStorage: { getItem() {}, setItem() {} }, ImageData: class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } } });
const { PROCS } = await import('../src/js/procs.js'), { SOURCES } = await import('../src/js/sources.js'), { byId, at } = await import('../src/js/airway.js'), { ScopeSim } = await import('../src/js/scope-sim.js'), { ConvexUS } = await import('../src/js/kit.js'), { NODES, VESSELS } = await import('../src/js/proc-ebus.js'), { lungDepth, wallDepth } = await import('../src/js/thorax.js'), { dist, dot, sub } = await import('../src/js/vec.js');

test('eight procedures, each complete, in both languages, with listed sources', () => {
  assert.equal(PROCS.length, 8); for (const c of PROCS) { for (const k of ['title', 'who', 'finding', 'level', 'outcome']) assert.ok(c[k].en && c[k].id, `${c.id} ${k}`); assert.ok(c.learn.length > 1 && c.spec.steps.length > 3 && typeof c.script === 'function'); assert.ok(c.src.length > 3); for (const k of [...c.src, ...(c.check?.src || [])]) assert.ok(SOURCES[k], `${c.id} cites ${k}`); }
});
test('denervation is always shown as investigational', () => { const c = PROCS.find((x) => x.id === 'p7'); assert.match(c.notice.en, /Investigational/); assert.match(c.notice.id, /uji klinis/); assert.match(c.level.en, /Investigational/); });

/** Every L('…', '…') in a source file, with template holes blanked. */
function pairsIn(src) { const out = [], str = (i) => { const q = src[i]; let j = i + 1, s = ''; for (; src[j] !== q; j++) { if (src[j] === '\\') { s += src[j] + src[++j]; continue; } if (q === '`' && src[j] === '$' && src[j + 1] === '{') { let d = 1; j += 2; for (; d; j++) { if (src[j] === '{') d++; else if (src[j] === '}') d--; } j--; s += '\u25a1'; continue; } s += src[j]; } return [s.replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\'/g, "'"), j + 1]; };
  for (const m of src.matchAll(/\bL\((?=['`])/g)) { const [en, j] = str(m.index + 2); let k = j; while (/[\s,]/.test(src[k])) k++; if (!/['`]/.test(src[k])) continue; const [id] = str(k); out.push([en, id]); } return out; }
const nums = (s) => (s.replace(/VEP|FEV/g, '').replace(/(\d)[.,](?=\d{3}\b)/g, '$1').replace(/(\d),(\d)/g, '$1.$2').match(/\d+(\.\d+)?/g) || []).sort();
test('procedure texts carry the same numbers in both languages', () => { let n = 0; for (const f of readdirSync(new URL('../src/js/', import.meta.url)).filter((x) => /^(proc-|phase-proc|kit|briefs)/.test(x))) for (const [en, id] of pairsIn(readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8'))) { n++; assert.ok(id.length, en); assert.deepEqual(nums(id), nums(en), `${f}\n${en}\n${id}`); } assert.ok(n > 500, `${n} pairs`); });
test('Indonesian follows the house style', () => { for (const f of readdirSync(new URL('../src/js/', import.meta.url)).filter((x) => /^(proc-|phase-proc|kit|briefs)/.test(x))) for (const [, id] of pairsIn(readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8'))) assert.doesNotMatch(id, /\b(adanya|dimana|signifikan|sekret|manajemen|resiko|analisa|praktek|suction|stent)\b/i, id); });

test('every node station can be reached, seen and needled within the rotation stop', () => {
  for (const n of NODES) { const s = new ScopeSim({ scope: { od: 6.9, channel: 2.2 } }), b = byId.get(n.b), U = new ConvexUS({ sim: s }, NODES, VESSELS); for (let i = 0; i < 4000 && !(s.b === b && s.s >= n.s); i++) s.auto(b, 1 / 30, 9); assert.equal(s.b, b, n.id); while (s.flex > 0.02) s.bend(-0.02);
    let seen = false; for (let a = -2; a <= 2 && !seen; a += 0.05) { s.torque(a - s.roll); while (s.flex < 0.45) s.bend(0.03); if (U.inView() === n) { seen = true; U.aim = n.c; let inside = 0, vessel = false; for (let l = 0; l < 30; l += 0.25) { const t = U.tip(l); if (U.node(t)?.[0] === n) inside += 0.25; else if (!inside && U.vessel(t)) vessel = true; } assert.ok(inside > 3, `${n.id} needle path ${inside} mm`); assert.ok(!vessel, `${n.id} vessel in the way`); } while (s.flex > 0.02) s.bend(-0.02); } assert.ok(seen, `${n.id} never on screen`); }
});
test('the cone beam nodule hides behind its neighbour from the front only', () => {
  const c = PROCS.find((x) => x.target), l = c.lesion, o = c.branch.parent.children.find((x) => x !== c.branch), p = at(o, o.length * c.at).p, d = sub(p, l.c), off = (a) => Math.hypot(d[0] * Math.cos(a) + d[1] * Math.sin(a), d[2]); assert.ok(off(0) < l.r * 0.6, 'overlaps from the front'); assert.ok(Math.max(off(0.75), off(-0.75)) > l.r, 'separates at an oblique angle'); assert.ok(dist(p, l.c) > l.r + 1.6, 'the neighbour is outside'); assert.ok(lungDepth(...l.c) > l.r && wallDepth(...l.c) < 40); assert.equal(+c.who.en.match(/(\d+) mm/)[1], l.r * 2);
});

test('every hands-on part has a step card: what you see, what to do, which keys', async () => {
  const { BRIEF } = await import('../src/js/briefs.js'), src = readdirSync(new URL('../src/js/', import.meta.url)).filter((x) => x.startsWith('proc-')).map((f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8')).join('');
  for (const [k, b] of Object.entries(BRIEF)) { assert.ok(src.includes(`BRIEF.${k}`), `${k} is not used`); assert.ok(b.title.id && b.see.id && b.todo.length > 1 && b.todo.length < 5 && b.keys.length, k); for (const t of [b.title, b.see, ...b.todo]) assert.ok(t.en !== t.id && t.en.length < 260 && t.id.length < 260, `${k}: ${t.en}`); }
  for (const m of src.matchAll(/BRIEF\.(\w+)/g)) assert.ok(BRIEF[m[1]], m[1]);
});
