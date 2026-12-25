// Review page of an interventional case.
import { h, mmss } from './ui.js';
import { sourceList } from './debrief.js';
import { L } from './i18n.js';

export function procReview(c, m, { again, next, home }) {
  const bad = m.quiz.filter((q) => !q.right), uniq = [...new Map(m.faults.map((f) => [String(f.t), f])).values()];
  return h('article.debrief', {}, h('header', {}, h('p.total', {}, h('b', {}, String(m.total)), h('span', {}, L('out of 100', 'dari 100'))), h('div', {}, h('h1', {}, c.outcome), h('p', {}, L(`Time with the scope: ${mmss(m.t)}.`, `Waktu menggunakan bronkoskop: ${mmss(m.t)}.`), ' ', c.compress || L('Procedure time is compressed: seconds here represent minutes at the bedside.', 'Waktu tindakan dipadatkan: detik di sini mewakili menit di sisi pasien.')))),
    h('footer.acts', {}, next && h('button.go', { type: 'button', onclick: next }, L('Next case', 'Kasus berikutnya')), h('button.ghost', { type: 'button', onclick: again }, L('Play this case again', 'Ulangi kasus ini')), h('button.ghost', { type: 'button', onclick: home }, L('All cases', 'Semua kasus'))),
    h('section', {}, h('h2', {}, L('Score breakdown', 'Rincian nilai')), h('div.bars', {}, m.rows.map((r) => h('div.barrow', {}, h('span', {}, r.k), h('div.track', {}, h('i', { style: { width: `${(r.got / (r.max || 1)) * 100}%` } })), h('b', {}, `${r.got}/${r.max}`), h('small', {}, r.why))))),
    (bad.length || uniq.length) ? h('section.learn', {}, h('h2', {}, L('Points to review', 'Perlu ditinjau ulang')), h('ul.again', {}, uniq.map((f) => h('li', {}, f.t)), bad.map((q) => h('li', {}, h('b', {}, q.q), ' ', q.best, '. ', q.why)))) : null,
    h('section.learn', {}, h('h2', {}, L('Key points', 'Poin penting')), c.learn.map((t) => h('p', {}, t)), c.notice && h('p.notice', {}, c.notice), h('p', {}, L('For learning only. Your hospital\u2019s protocol, equipment manuals and team come first.', 'Hanya untuk belajar. Protokol rumah sakit, buku petunjuk alat, dan tim Anda tetap yang utama.')), sourceList(c.src)));
}
