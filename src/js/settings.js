// Language, colour mode, sound and controls: the header buttons and the settings window.
import { h, icon, soundOn, toggleSound, refocus } from './ui.js';
import { L, getLang } from './i18n.js';
import { chooseLang, mode, setMode, onChange, inverted, setInverted, setInput, VERSION } from './prefs.js';
import { MODES, NAMES, KIND } from './theme.js';
import { saved } from './store.js';
import { canInstall, installed, install, offline, onApp, canFull, isFull, setFull } from './install.js';

/** A row of choices where one is pressed. opts: [[value, label, extra props]] */
export function choice(label, opts, get, set) {
  const B = opts.map(([v, t, props]) => h('button', { type: 'button', ...(props || {}), onclick: (e) => { set(v); paint(); refocus(e); } }, t)), el = h('div.seg2', { role: 'group', 'aria-label': label }, B), paint = () => B.forEach((b, i) => b.setAttribute('aria-pressed', opts[i][0] === get())); el.paint = paint; paint(); return el;
}
const watch = (el, f) => { const off = onChange(() => (el.isConnected || !el.seen ? ((el.seen ||= el.isConnected), f()) : off())); f(); return el; };
export const langSwitch = (full) => { const el = choice(L('Language', 'Bahasa'), [['en', full ? 'English' : 'EN', { lang: 'en', 'aria-label': 'English' }], ['id', full ? 'Indonesia' : 'ID', { lang: 'id', 'aria-label': 'Bahasa Indonesia' }]], getLang, chooseLang); return watch(el, el.paint); };
const swatch = (m) => h(`i.sw.${m}`, { 'aria-hidden': 'true' });
/** Start page: one round swatch per look. */
export const themePicker = () => { const el = choice(L('Look', 'Tema'), MODES.map((m) => [m, swatch(m), { 'aria-label': NAMES[m], title: String(L(`${NAMES[m].en}, ${KIND[m].en.toLowerCase()}`, `${NAMES[m].id}, ${KIND[m].id.toLowerCase()}`)) }]), mode, setMode); el.classList.add('looks'); return watch(el, el.paint); };
/** In a case: a press moves on to the next look. */
export const themeButton = () => { const next = () => MODES[(MODES.indexOf(mode()) + 1) % MODES.length], b = h('button.icon', { type: 'button', onclick: (e) => { setMode(next()); refocus(e); } }); return watch(b, () => { const t = L(`Look: ${NAMES[mode()].en}. Change to ${NAMES[next()].en}`, `Tema: ${NAMES[mode()].id}. Ganti ke ${NAMES[next()].id}`); b.replaceChildren(swatch(mode())); b.setAttribute('aria-label', String(t)); b.title = String(t); }); };
const watchApp = (el, f) => { const off = onApp(() => (el.isConnected || !el.seen ? ((el.seen ||= el.isConnected), f()) : off())); f(); return el; };
/** Full screen on and off. Left out where the browser has no such thing (iPhone) and in the installed app on a phone. */
export const fullButton = () => { if (!canFull()) return null; const b = h('button.icon.fullb', { type: 'button', onclick: (e) => { setFull(!isFull()); refocus(e); } }); return watchApp(b, () => { const t = isFull() ? L('Leave full screen', 'Keluar dari layar penuh') : L('Full screen', 'Layar penuh'); b.replaceChildren(icon(isFull() ? 'unfull' : 'full')); b.setAttribute('aria-label', String(t)); b.title = String(t); b.setAttribute('aria-pressed', isFull()); }); };
export const installButton = () => { const b = h('button.ghost', { type: 'button', onclick: install }, icon('install'), L('Install', 'Instal')); return watchApp(b, () => { b.hidden = !canInstall(); }); };
const sounds = new Set();
export const soundButton = () => { const b = h('button.icon', { type: 'button', 'aria-label': L('Sound', 'Suara'), onclick: (e) => { toggleSound(); sounds.forEach((f) => f()); refocus(e); } }), f = () => { b.setAttribute('aria-pressed', soundOn()); b.replaceChildren(icon(soundOn() ? 'sound' : 'mute')); }; f(); sounds.add(f); return b; };

const KEYS = [[L('Go in, pull back', 'Maju, mundur'), 'W S'], [L('Turn the scope', 'Putar bronkoskop'), 'A D  \u2190 \u2192'], [L('Bend the tip', 'Tekuk ujung'), '\u2191 \u2193'], [L('Suction (hold)', 'Isap (tahan)'), L('Space', 'Spasi')], [L('Lidocaine, oxygen', 'Lidokain, oksigen'), 'L, O'], [L('Hint, bronchus names', 'Petunjuk, nama bronkus'), 'H, N'], [L('Procedures: step guide, tools, main button', 'Tindakan: panduan langkah, alat, tombol utama'), 'G, 1 2 3, Enter'], [L('Next step', 'Langkah berikutnya'), 'Enter'], [L('CT: slices, highlight, choose', 'CT: irisan, sorot, pilih'), 'W S, A D, Enter'], [L('CT: step back, whole chest', 'CT: mundur, seluruh toraks'), 'Backspace, Z'], [L('Answer a question', 'Jawab pertanyaan'), L('1 to 9, or arrows and Enter', '1 sampai 9, atau panah dan Enter')]];
const TOUCH = [[L('Bend the tip', 'Tekuk ujung'), L('Left thumb up or down on the lever', 'Jempol kiri naik turun di tuas')], [L('Turn the scope', 'Putar bronkoskop'), L('Left thumb sideways', 'Jempol kiri ke samping')], [L('Go in, pull back', 'Maju, mundur'), L('Right thumb up or down on the tube', 'Jempol kanan naik turun di selang')], [L('CT slices', 'Irisan CT'), L('Slide the bar, or drag up and down on the CT', 'Geser bilah, atau seret naik turun di CT')], [L('Pick a branch on CT', 'Pilih cabang di CT'), L('Tap the lumen', 'Ketuk lumennya')]];
const table = (rows) => h('table', {}, h('tbody', {}, rows.map(([a, b]) => h('tr', {}, h('th', { scope: 'row' }, a), h('td', {}, b)))));
export function settings() {
  const row = (t, el, note) => h('div.setrow', {}, h('span', {}, t, note && h('small', {}, note)), el), yes = [[true, L('On', 'Nyala')], [false, L('Off', 'Mati')]];
  const d = h('dialog.settings', { 'aria-label': L('Settings', 'Pengaturan') }, h('div.dhead', {}, h('h2', {}, L('Settings', 'Pengaturan')), h('button.icon', { type: 'button', 'aria-label': L('Close', 'Tutup'), onclick: () => d.close() }, icon('cross'))),
    row(L('Language', 'Bahasa'), langSwitch(true)),
    row(L('Look', 'Tema'), h('div.lookset', {}, choice(L('Look', 'Tema'), MODES.map((m) => [m, [swatch(m), h('span', {}, NAMES[m], h('small', {}, KIND[m]))]]), mode, setMode))),
    row(L('Sound', 'Suara'), choice(L('Sound', 'Suara'), yes, soundOn, (v) => { if (v !== soundOn()) { toggleSound(); sounds.forEach((f) => f()); } })),
    canFull() && row(L('Full screen', 'Layar penuh'), choice(L('Full screen', 'Layar penuh'), yes, isFull, setFull), L('Hides the browser bars so the picture is larger', 'Menyembunyikan bilah peramban agar gambar lebih besar')),
    canInstall() ? row(L('Install as an app', 'Instal sebagai aplikasi'), h('button.go', { type: 'button', onclick: () => { d.close(); install(); } }, icon('install'), L('Install', 'Instal')), L('Opens from your home screen or desktop and works without a connection', 'Dibuka dari layar utama atau desktop dan jalan tanpa internet')) : installed() && row(L('Installed app', 'Aplikasi terpasang'), h('span', {}, offline() ? L('Ready without a connection', 'Siap tanpa internet') : L('Open it once online to finish', 'Buka sekali saat daring'))),
    row(L('Controls', 'Kendali'), choice(L('Controls', 'Kendali'), [['', L('Auto', 'Otomatis')], ['keys', L('Keyboard', 'Papan ketik')], ['touch', L('Touch', 'Sentuh')]], () => saved().input || '', setInput)),
    row(L('Real lever direction', 'Arah tuas asli'), choice(L('Real lever direction', 'Arah tuas asli'), yes, inverted, setInverted), L('Lever or arrow down lifts the tip, as on most scopes', 'Tuas atau panah turun mengangkat ujung, seperti kebanyakan bronkoskop')),
    h('p', {}, L('The tip bends only up and down, as on a real scope: 210\u00b0 up and 130\u00b0 down. The tube turns 120\u00b0 each way, then stops. To go sideways, first turn the scope until the opening sits at the top or bottom, then bend.', 'Ujung bronkoskop hanya menekuk naik dan turun, seperti aslinya: 210\u00b0 ke atas dan 130\u00b0 ke bawah. Selangnya berputar 120\u00b0 ke tiap arah, lalu berhenti. Untuk ke samping, putar dulu sampai muara ada di atas atau bawah, lalu tekuk.')),
    h('div.legends', {}, h('section', {}, h('h3', {}, L('Keyboard', 'Papan ketik')), table(KEYS)), h('section', {}, h('h3', {}, L('Touch', 'Sentuh')), table(TOUCH))), h('p.note', {}, L(`Version ${VERSION}`, `Versi ${VERSION}`)));
  d.addEventListener('close', () => { d.remove(); refocus({ detail: 1 }); }); d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); document.body.append(d); d.showModal();
}
export const gearButton = () => h('button.icon', { type: 'button', 'aria-label': L('Settings and controls', 'Pengaturan dan kendali'), onclick: settings }, icon('gear'));
