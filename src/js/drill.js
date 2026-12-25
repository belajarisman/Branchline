// Orifice drill: ten random splits, random scope roll, name the marked opening.
import { skin } from './theme.js';
import { byId, branches, code, kind, fullName, generation } from './airway.js';
import { ScopeSim } from './scope-sim.js';
import { h, sound, arrows, icon } from './ui.js';
import { L, put, low } from './i18n.js';
import { buzz } from './prefs.js';

const POOL = () => { const o = []; for (const b of branches) if (b.children.length > 1) for (const c of b.children) { const g = generation(c); if ((g === 2 || (g === 3 && c.id === c.seg) || g === 4) && c.id !== 'RBS') o.push(c); } return o; };
export class DrillPhase {
  constructor(run, stage, room) {
    this.run = run; this.room = room; this.sim = new ScopeSim({ scope: 'ultrathin' }); this.t = 0; this.q = 0; this.right = 0; this.miss = []; const pool = POOL(), R = Math.random; this.set = []; for (const g of [2, 2, 3, 3, 3, 3, 3, 4, 4, 4]) { const p = pool.filter((c) => generation(c) === g && !this.set.includes(c)); this.set.push(p[Math.floor(R() * p.length)]); }
    this.say = h('p.say', { role: 'status' }); this.opts = arrows(h('div.opts.quick')); this.side = h('div.panel', {}, h('h2', {}, L('Name the opening', 'Sebutkan nama muara')), h('p.how2', {}, L('The scope is rotated by a random angle, so use the directions around the rim. The ring marks the opening to name.', 'Bronkoskop diputar dengan sudut acak, jadi gunakan arah di tepi gambar. Cincin menandai muara yang harus disebutkan.')), (this.cnt = h('p.big')), this.opts); stage.set('drill', { view: room.box, controls: h('div'), left: this.side, right: [], say: this.say }); this.next();
  }
  tally() { put(this.cnt, L(`${this.right} right, ${this.q} of 10 done`, `${this.right} benar, ${this.q} dari 10 selesai`)); }
  next() {
    if (this.q >= 10) return this.done?.({ right: this.right, t: this.t, miss: this.miss }); const c = (this.c = this.set[this.q]); this.sim.place(c.parent, (Math.random() - 0.5) * 5.4, 1.25); this.sim.tick(0); this.room.view.gain = 0; this.room.view.ensure(c.parent, 220); this.ans = false; this.tally();
    const sib = c.parent.children.filter((x) => x !== c), g = generation(c), others = branches.filter((x) => generation(x) === g && x !== c && !sib.includes(x) && x.side === c.side && !/(ab|bc)$/.test(x.id) && x.id !== 'RBS').sort(() => Math.random() - 0.5), list = [c, ...sib.filter((x) => !/(ab|bc)$/.test(x.id)), ...others].slice(0, 4).sort((a, b) => a.i - b.i), p = fullName(c.parent), n = fullName(c);
    put(this.say, L(`You are at the end of the ${low(p.en).replace(/^(right|left) B/, '$1 B')}.`, `Anda di ujung ${low(p.id)}.`));
    this.opts.replaceChildren(...list.map((x, i) => h('button.opt', { type: 'button', onclick: (e) => { if (this.ans) return; this.ans = true; const ok = x === c; sound(ok ? 'good' : 'bad'); buzz(ok ? 12 : 40); if (ok) this.right++; else this.miss.push(c.id); this.q++; const me = e.currentTarget; [...this.opts.children].forEach((b, k) => { b.disabled = true; if (list[k] === c) { b.classList.add('good'); b.append(icon('check')); } else if (b === me) { b.classList.add('bad'); b.append(icon('cross')); } }); this.tally(); put(this.say, ok ? L(`Correct: ${n.en}.`, `Benar: ${n.id}.`) : L(`It was: ${n.en}.`, `Yang benar: ${n.id}.`)); clearTimeout(this.to); this.to = setTimeout(() => this.next(), ok ? 900 : 2400); } }, h('span.lab', {}, h('b', {}, `${i + 1}. `, code(x)), h('small', {}, kind(x))))));
  }
  frame(dt) { if (!this.ans) this.t += dt; this.room.draw(this.sim, { budget: 14 }); this.room.overlay(this.sim, { names: this.ans, marks: this.ans ? [] : [{ b: this.c, c: skin.goal }] }); }
  dispose() { clearTimeout(this.to); }
}
