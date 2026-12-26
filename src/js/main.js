// Screens and the order of play.
import { home } from './home.js';
import { CASES } from './cases.js';
import { PROCS } from './procs.js';
import { ProcPhase } from './phase-proc.js';
import { procReview } from './proc-end.js';
import { SCOPES } from './scope-sim.js';
import { CtPhase, turnStep } from './phase-ct.js';
import { Room, DrivePhase, InspectPhase } from './phase-scope.js';
import { ScanPhase, SamplePhase, readImage } from './phase-scan.js';
import { DrillPhase } from './drill.js';
import { debrief, sourceList } from './debrief.js';
import * as A from './airway.js';
import { h, ask, save, saved, icon, mmss, arrows } from './ui.js';
import { L } from './i18n.js';
import { start } from './prefs.js';
import { langSwitch, themeButton, soundButton, gearButton, fullButton } from './settings.js';
import { keepOffline } from './install.js';

const { byId, fullName, code, SEGMENTS } = A; window.__A = A; start();
const app = document.getElementById('app'); let screen = null, phase = null, room = null, last = 0, token = 0, stage = null;
const STEPS = [['ct', L('Read the CT', 'Baca CT')], ['drive', L('Navigation', 'Navigasi')], ['scan', L('Scan', 'Pindai')], ['sample', L('Sampling', 'Ambil sampel')], ['end', L('Review', 'Ulasan')]];
const NO_GL = L('This game needs WebGL 2. Turn on hardware acceleration in your browser settings, or try another browser.', 'Gim ini butuh WebGL 2. Nyalakan akselerasi perangkat keras di pengaturan peramban, atau coba peramban lain.');

function loop(t) { requestAnimationFrame(loop); const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; if (document.hidden) return; try { (phase || screen)?.frame?.(document.querySelector('dialog[open]') ? 0 : dt); } catch (e) { fail(e); } }
function fail(e) { console.error(e); phase = screen = null; const m = String(e.message || e); app.replaceChildren(h('div.oops', {}, h('h1', {}, L('The game stopped', 'Gim berhenti')), h('p', {}, /webgl/i.test(m) ? NO_GL : m), h('button.go', { type: 'button', onclick: () => location.reload() }, L('Reload', 'Muat ulang')))); }

function makeStage(title, steps, exit) {
  const S = {}, q = (c) => (S[c] = h(`div.${c}`)), nav = h('ol.steps', {}, (steps || []).map(([k, t]) => h('li', { 'data-k': k }, t)));
  const over = h('div.modal', { hidden: true }), el = h('div.suite', {}, h('header.bar', {}, h('button.icon.leave', { type: 'button', onclick: exit }, icon('back'), h('span', {}, L('Leave', 'Keluar'))), h('b.title', {}, title), nav, q('tools'), h('div.set', {}, langSwitch(), themeButton(), soundButton(), fullButton()), gearButton()), q('sayslot'), h('div.stage', {}, q('left'), h('div.mid', {}, q('view'), q('controls')), q('right')), over);
  const mark = (name) => { const c = (steps || []).findIndex((s) => s[0] === name); if (c < 0) return; [...nav.children].forEach((li, i) => { li.classList.toggle('on', i === c); li.classList.toggle('did', i < c); if (i === c) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); }); };
  ask.mount = (n) => { over.replaceChildren(n); over.scrollTop = 0; n.querySelector('button')?.focus({ preventScroll: true }); };
  return { el,
    set(name, p) { el.dataset.phase = name; S.view.replaceChildren(p.view); S.controls.replaceChildren(p.controls); S.tools.replaceChildren(...[p.tools].flat().filter(Boolean)); S.left.replaceChildren(...[p.left].flat()); S.right.replaceChildren(...[p.right].flat()); S.sayslot.replaceChildren(p.say); if (name !== 'proc') mark(name); scrollTo(0, 0); }, mark,
    view(n) { S.view.replaceChildren(n); }, modal(on) { over.hidden = !on; if (!on) over.replaceChildren(); el.classList.toggle('dim', on); for (const k of ['view', 'left', 'right', 'controls', 'tools']) S[k].inert = on; if (phase) { phase.locked = on; if (phase.ctl) phase.ctl.locked = on; } if (!on) (S.view.querySelector('.scope,.ct,.ebus,.bigdial') || S.controls.querySelector('button'))?.focus({ preventScroll: true }); },
    page(n) { el.dataset.phase = 'end'; S.tools.replaceChildren(); el.querySelector('.stage').replaceChildren(n); S.sayslot.replaceChildren(); [...nav.children].forEach((li) => { li.classList.remove('on'); li.classList.add('did'); li.removeAttribute('aria-current'); }); mark('end'); scrollTo(0, 0); n.querySelector('footer button')?.focus({ preventScroll: true }); } };
}
function clear() { token++; phase?.dispose?.(); phase = null; screen?.dispose?.(); screen = null; room?.dispose(); room = null; stage = null; scrollTo(0, 0); return token; }
const wait = (p) => new Promise((r) => (p.done = r));
const alive = (t) => { if (t !== token) throw new Error('left'); };
const guard = (f) => (...a) => f(...a).catch((e) => { if (e.message !== 'left') fail(e); });
const show = (s) => { stage = s; app.replaceChildren(s.el); };

function goHome() { clear(); screen = home({ play: start1, inspect: guard(inspect), drill: guard(drill) }); app.replaceChildren(screen.el); }

const ALL = [...CASES, ...PROCS], after = (c) => ALL[ALL.indexOf(c) + 1], start1 = (c, g) => guard(c.script ? proc : play)(c, g);
/** An interventional case: optional CT trace, then one scripted procedure, then the review. */
async function proc(c, guided = true) {
  const t = clear(); save((d) => { d.guided = guided; }); const run = (window.__run = { case: c, guided, seed: Math.random(), scope: c.scope || 'thin', coached: saved().coached }), swap = (P) => { phase?.dispose?.(); window.__P = phase = P; return P; };
  show(makeStage(c.title, [...(c.target ? [STEPS[0]] : []), ...c.spec.steps.map(([k, t]) => [k, t]), STEPS[4]], goHome));
  if (c.target) { const ctp = swap(new CtPhase(run, stage)); stage.modal(true); run.pre = await ask({ ...c.check, next: L('Open the CT', 'Buka CT') }); alive(t); stage.modal(false); await wait(ctp); alive(t); await turnStep(run, stage); alive(t); }
  room = new Room(); const P = swap(new ProcPhase(run, stage, room, c.spec)); if (c.check) P.quiz.push({ q: c.check.q, right: run.pre.right, why: c.check.why, best: c.check.a[c.check.ok] }); await c.script(P); alive(t); run.proc = P; run.sim = P.sim; const m = P.summary(); phase.dispose(); phase = null; if (run.coached) save((q) => (q.coached = true));
  const n = after(c), page = procReview(c, m, { again: () => start1(c, guided), next: n && (() => start1(n, guided)), home: goHome }); stage.page(page); window.__end = m.total;
  save((d) => { d.cases ??= {}; const b = (d.cases[c.id] ??= { n: 0 }); b.n++; b.best = Math.max(b.best ?? 0, m.total); });
}

async function play(c, guided = true) {
  const t = clear(); save((d) => { d.guided = guided; }); const run = (window.__run = { case: c, guided, seed: Math.random(), scope: c.scope, coached: saved().coached }); show(makeStage(c.title, STEPS, goHome)); const swap = (P) => { phase?.dispose?.(); window.__P = phase = P; return P; };
  // before you start
  const ctp = swap(new CtPhase(run, stage)); stage.modal(true); const ck = await ask({ q: c.check.q, note: L(`${c.who.en}. ${c.finding.en}`, `${c.who.id}. ${c.finding.id}`), a: c.check.a, ok: c.check.ok, why: c.check.why, next: L('Open the CT', 'Buka CT') }); alive(t); run.checkOk = ck.right; stage.modal(false);
  await wait(ctp); alive(t); await turnStep(run, stage); alive(t);
  // scope choice
  stage.modal(true); const pick = await new Promise((res) => ask.mount(h('div.ask', {}, h('h2', {}, L('Which scope?', 'Bronkoskop yang mana?')), h('p.note', {}, L('The thinner scope reaches about one branching point further before it wedges.', 'Bronkoskop yang lebih tipis dapat maju kira-kira satu percabangan lebih jauh sebelum terjepit.')), arrows(h('div.opts', {}, Object.values(SCOPES).map((s) => h('button.opt', { type: 'button', onclick: () => res(s.id) }, h('span.lab', {}, h('b', {}, s.name), h('small', {}, s.note, s.id === c.scope ? L('. Suggested here', '. Disarankan di sini') : null))))))))); alive(t); run.scope = pick; stage.modal(false);
  room = new Room(); let res;
  for (;;) { const d = swap(new DrivePhase(run, stage, room)); await wait(d); alive(t); if (run.coached) save((q) => (q.coached = true)); let redo = false;
    for (;;) { const sc = swap(new ScanPhase(run, stage, room)); const r = await new Promise((k) => { sc.done = k; sc.back = () => k(null); }); alive(t); if (!r) { redo = true; break; } res = run.res = r; const a = await readImage(run, stage, r); alive(t); if (a === 'sample') break; }
    if (!redo) break; }
  const sm = swap(new SamplePhase(run, stage, room, res)); await wait(sm); alive(t); phase.dispose?.(); phase = null; const n = after(c); stage.page(debrief(run, { again: () => start1(c, guided), next: n && (() => start1(n, guided)), home: goHome })); window.__end = run.total;
  save((d) => { d.cases ??= {}; const b = (d.cases[c.id] ??= { n: 0 }); b.n++; b.best = Math.max(b.best ?? 0, run.total); });
}

async function inspect(guided = true) {
  const t = clear(); show(makeStage(L('Airway inspection', 'Inspeksi saluran napas'), null, goHome)); room = new Room(); const run = { guided, coached: saved().coached }; window.__P = phase = new InspectPhase(run, stage, room); window.__run = { sim: phase.sim }; const r = await wait(phase); alive(t); phase.dispose(); phase = null; if (run.coached) save((q) => (q.coached = true));
  save((d) => { const b = d.inspect; if (!b || r.seen.length * 100 + r.sp * 3 - r.t * 0.02 > b.seen * 100 + b.sp * 3 - b.t * 0.02) d.inspect = { seen: r.seen.length, sp: r.sp, t: r.t }; });
  const miss = SEGMENTS.filter((s) => !r.seen.includes(s)), k = miss.length, gold = !k && r.sp === 18 && r.t < 120, names = (l) => miss.slice(0, 4).map((s) => code(byId.get(s))[l]).join(', '), red = r.redout.toFixed(0);
  stage.page(h('article.debrief', {}, h('header', {}, h('p.total', {}, h('b', {}, String(r.seen.length)), h('span', {}, L('of 18 segments', 'dari 18 segmen'))), h('div', {}, h('h1', {}, k ? L(`You missed ${names('en')}${k > 4 ? ` and ${k - 4} more` : ''}.`, `Terlewat: ${names('id')}${k > 4 ? ` dan ${k - 4} lagi` : ''}.`) : gold ? L('Every segment, in order, under two minutes.', 'Semua segmen, berurutan, di bawah dua menit.') : L('You saw every segment.', 'Semua segmen terlihat.')), h('p', {}, L(`${r.sp} of 18 steps in ascending order. ${mmss(r.t)} in total. ${r.contacts} wall ${r.contacts === 1 ? 'contact' : 'contacts'}, ${red} seconds against the wall.${r.named ? ' Names were showing.' : ''}`, `${r.sp} dari 18 langkah berurutan. Total ${mmss(r.t)}. ${r.contacts} kali menyentuh dinding, ${red} detik menempel di dinding.${r.named ? ' Nama bronkus ditampilkan.' : ''}`)))),
    h('footer.acts', {}, h('button.go', { type: 'button', onclick: () => guard(inspect)(guided) }, L('Inspect again', 'Ulangi inspeksi')), h('button.ghost', { type: 'button', onclick: () => guard(inspect)(!guided) }, guided ? L('Try it unassisted', 'Coba tanpa bantuan') : L('Try it guided', 'Coba dengan panduan')), h('button.ghost', { type: 'button', onclick: goHome }, L('Back to start', 'Kembali ke awal'))),
    h('section', {}, h('h2', {}, L('Comparison with published data', 'Perbandingan dengan data terpublikasi')), h('p.prose', {}, L('On a physical phantom, experienced bronchoscopists reached a median of 11 steps in order and saw 94% of segments, and beginners 5 steps and 83%. A mastery-learning trial used 18 segments, 18 steps and under 120 seconds as its target. Keyboard and touch controls are not a phantom, so read the numbers as a rough guide.', 'Pada fantom fisik, bronkoskopis berpengalaman mencapai median 11 langkah berurutan dan melihat 94% segmen, sedangkan pemula 5 langkah dan 83%. Uji pembelajaran tuntas memakai target 18 segmen, 18 langkah, dan di bawah 120 detik. Papan ketik dan layar sentuh bukan fantom, jadi anggap angka ini panduan kasar.')), sourceList(['cold2020', 'cold2025']))));
}
async function drill() {
  const t = clear(); show(makeStage(L('Orifice drill', 'Latihan nama muara'), null, goHome)); room = new Room(); window.__P = phase = new DrillPhase({}, stage, room); const r = await wait(phase); alive(t); phase.dispose(); phase = null; save((d) => { const b = d.drill; if (!b || r.right > b.right || (r.right === b.right && r.t < b.t)) d.drill = { right: r.right, t: r.t }; });
  stage.page(h('article.debrief', {}, h('header', {}, h('p.total', {}, h('b', {}, String(r.right)), h('span', {}, L('of 10', 'dari 10'))), h('div', {}, h('h1', {}, r.miss.length ? L('Points to review', 'Perlu ditinjau ulang') : L('All ten right.', 'Kesepuluhnya benar.')), h('p', {}, L(`${mmss(r.t)} of thinking time.`, `Waktu berpikir ${mmss(r.t)}.`)), r.miss.length ? h('ul', {}, r.miss.map((m) => h('li', {}, fullName(byId.get(m))))) : null)), h('footer.acts', {}, h('button.go', { type: 'button', onclick: guard(drill) }, L('Ten more', 'Sepuluh lagi')), h('button.ghost', { type: 'button', onclick: goHome }, L('Back to start', 'Kembali ke awal')))));
}
addEventListener('error', (e) => { if (e.error) fail(e.error); });
document.fonts?.load('700 20px Atkinson').catch(() => {}); try { goHome(); requestAnimationFrame(loop); keepOffline(); } catch (e) { fail(e); }
