// Scoring and the end-of-case review.
import { code, fullName } from './airway.js';
import { SOURCES } from './sources.js';
import { pict, splits } from './route.js';
import { yieldFor, relName } from './phase-scan.js';
import { rng, clamp } from './vec.js';
import { h, mmss } from './ui.js';
import { L, count } from './i18n.js';

/** Join bilingual parts with commas and a full stop. */
const list = (...p) => { const q = p.filter(Boolean); return L(q.map((x) => x.en).join(', ') + '.', q.map((x) => x.id).join(', ') + '.'); };
const contactsText = (n) => count(n, 'wall contact', 'wall contacts', 'kali menyentuh dinding');
export function score(run) {
  const p = run.patient, sim = run.sim, rel = run.res.rel, rows = []; const add = (k, got, max, why) => rows.push({ k, got: Math.round(clamp(got, 0, max)), max, why });
  add(L('Pre-procedure check', 'Pemeriksaan pratindakan'), run.checkOk ? 5 : 0, 5, run.checkOk ? L('Correct decision before the procedure.', 'Keputusan sebelum tindakan sudah tepat.') : L('Review the pre-procedure question.', 'Tinjau lagi pertanyaan pratindakan.'));
  const e = run.traceErrors; add(L('Reading the CT', 'Membaca CT'), 25 * run.traceHit - e * 3, 25, e ? L(`${e} wrong ${e === 1 ? 'branch' : 'branches'} picked on the way.`, `${e} cabang salah dipilih di jalan.`) : L('Every split read correctly.', 'Semua percabangan dibaca dengan benar.'));
  add(L('Turning the CT', 'Memutar CT'), run.turnOk ? 5 : 0, 5, run.turnOk ? L('Matched to the scope view.', 'Sesuai dengan tampilan bronkoskop.') : L('See the rule below.', 'Lihat aturannya di bawah.'));
  const off = run.offroute || 0, hn = run.hints || 0, con = Math.max(0, sim.contacts - 2), slow = run.driveT > 240 ? 3 : run.driveT > 150 ? 1 : 0, t = mmss(run.driveT); add(L('Navigation', 'Navigasi'), 25 - off * 5 - con * 1.5 - hn * 2 - Math.min(4, sim.redout * 0.5) - slow, 25, list(L(t, t), off ? count(off, 'wrong turn', 'wrong turns', 'kali salah jalur') : L('no wrong turns', 'tidak salah jalur'), contactsText(sim.contacts), hn ? count(hn, 'hint', 'hints', 'petunjuk') : null));
  add(L('Probe position', 'Posisi probe'), { within: 18, adjacent: 10, invisible: 2 }[rel] - (run.force || 0) * 3 + (run.relOk ? 2 : 0), 20, list(relName(rel), run.force ? L('too much force on the sheath', 'selubung didorong terlalu kuat') : null));
  add(L('Reading the pattern', 'Membaca pola'), run.patOk ? 5 : 0, 5, run.patDone ? (run.patOk ? L('Named correctly.', 'Dikenali dengan benar.') : L('Review the ultrasound picture.', 'Tinjau lagi gambar ultrasonografinya.')) : L('No lesion on screen to read.', 'Tidak ada lesi di layar untuk dibaca.'));
  add(L('Sampling and safety', 'Sampel dan keselamatan'), (run.n >= 5 ? 6 : run.n) + (run.bleedOk || run.n < 3 ? 4 : 0) + (run.holdOk ? 3 : 0) + (p.over || p.missed ? 0 : 2), 15, list(L(`${run.n} forceps ${run.n === 1 ? 'biopsy' : 'biopsies'}${run.brush ? ' and a brush' : ''}`, `${run.n} biopsi forsep${run.brush ? ' dan sikatan' : ''}`), p.over ? L('lidocaine went past 8 mg/kg', 'lidokain melewati 8 mg/kg') : null, p.missed ? L('low saturation left without oxygen', 'saturasi rendah dibiarkan tanpa oksigen') : null));
  return { rows, total: rows.reduce((a, r) => a + r.got, 0), chance: yieldFor(rel, run.n) };
}
const HOW = { 'full text': L('Read in full.', 'Dibaca lengkap.'), abstract: L('Read as an abstract.', 'Dibaca abstraknya.'), 'page extract': L('Read as a page extract.', 'Dibaca dari kutipan halaman.'), 'read at source': L('Read at source.', 'Dibaca di sumbernya.') };
export function sourceList(ids) { return h('ul.src', {}, ids.map((k) => { const s = SOURCES[k]; return h('li', {}, h('a', { href: s.u, target: '_blank', rel: 'noopener' }, s.t), h('span', {}, `${s.w}. `, s.for, '. ', HOW[s.how])); })); }

export function debrief(run, { again, next, home }) {
  const c = run.case, S = score(run), roll = rng(Math.floor(run.seed * 1e6))(), hit = roll < S.chance, pct = Math.round(S.chance * 100), n = run.n, sp = `${n} ${n === 1 ? 'specimen' : 'specimens'}`; run.total = S.total; run.hit = hit;
  const compare = splits(c.truth).filter((q) => c.truth.indexOf(q.parent.id) >= c.truth.indexOf(c.start)), mine = new Set(run.route), route = fullName(c.branch);
  return h('article.debrief', {}, h('header', {}, h('p.total', {}, h('b', {}, String(S.total)), h('span', {}, L('out of 100', 'dari 100'))), h('div', {}, h('h1', {}, hit ? c.path : L('Non-diagnostic. Scant bronchial cells only.', 'Tidak diagnostik. Hanya sedikit sel bronkus.')), h('p', {}, hit ? L(`Your position and ${sp} gave about a ${pct}% chance, and the sample was diagnostic.`, `Posisi Anda dan ${n} spesimen memberi peluang sekitar ${pct}%, dan sampelnya diagnostik.`) : L(`Your position and ${sp} gave about a ${pct}% chance. ${S.chance > 0.6 ? 'The technique was good but the sample was still non-diagnostic, which also happens in practice. Your score does not depend on this result.' : 'A better probe position or more specimens would raise it.'}`, `Posisi Anda dan ${n} spesimen memberi peluang sekitar ${pct}%. ${S.chance > 0.6 ? 'Tekniknya baik, tetapi sampel tetap tidak diagnostik, dan ini juga terjadi dalam praktik. Nilai Anda tidak bergantung pada hasil ini.' : 'Posisi probe yang lebih baik atau spesimen yang lebih banyak akan menaikkannya.'}`)))),
    h('footer.acts', {}, next && h('button.go', { type: 'button', onclick: next }, L('Next case', 'Kasus berikutnya')), h('button.ghost', { type: 'button', onclick: again }, L('Play this case again', 'Ulangi kasus ini')), h('button.ghost', { type: 'button', onclick: home }, L('All cases', 'Semua kasus'))),
    h('section', {}, h('h2', {}, L('Score breakdown', 'Rincian nilai')), h('div.bars', {}, S.rows.map((r) => h('div.barrow', {}, h('span', {}, r.k), h('div.track', {}, h('i', { style: { width: `${(r.got / r.max) * 100}%` } })), h('b', {}, `${r.got}/${r.max}`), h('small', {}, r.why))))),
    h('section', {}, h('h2', {}, L(`The route: ${route.en}`, `Rutenya: ${route.id}`)), h('ol.route.wrap', {}, compare.map((q) => h(`li${mine.has(q.child.id) ? '' : '.miss'}`, {}, pict(q.parent, q.child, { size: 124 }), h('span.nm', {}, code(q.child)), !mine.has(q.child.id) && h('small', {}, L('You took a different route', 'Anda mengambil rute lain')))))),
    h('section.learn', {}, h('h2', {}, L('Key points', 'Poin penting')), c.learn.map((t) => h('p', {}, t)), sourceList([...new Set([...c.src, ...c.check.src, 'tian2024', 'yamada2007', 'hayama2015'])])));
}
