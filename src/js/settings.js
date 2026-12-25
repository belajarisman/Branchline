// Language, colour mode, sound and controls: the header buttons and the settings window.
import { h, icon, soundOn, toggleSound, refocus } from './ui.js';
import { L, getLang } from './i18n.js';
import { chooseLang, setMode, isDark, onChange, inverted, setInverted, setInput } from './prefs.js';
import { saved } from './store.js';

/** A row of choices where one is pressed. opts: [[value, label, extra props]] */
export function choice(label, opts, get, set) {
  const B = opts.map(([v, t, props]) => h('button', { type: 'button', ...(props || {}), onclick: (e) => { set(v); paint(); refocus(e); } }, t)), el = h('div.seg2', { role: 'group', 'aria-label': label }, B), paint = () => B.forEach((b, i) => b.setAttribute('aria-pressed', opts[i][0] === get())); el.paint = paint; paint(); return el;
}
const watch = (el, f) => { const off = onChange(() => (el.isConnected || !el.seen ? ((el.seen ||= el.isConnected), f()) : off())); f(); return el; };
export const langSwitch = (full) => { const el = choice(L('Language', 'Bahasa'), [['en', full ? 'English' : 'EN', { lang: 'en', 'aria-label': 'English' }], ['id', full ? 'Indonesia' : 'ID', { lang: 'id', 'aria-label': 'Bahasa Indonesia' }]], getLang, chooseLang); return watch(el, el.paint); };
export const themeButton = () => { const b = h('button.icon', { type: 'button', onclick: (e) => { setMode(isDark() ? 'light' : 'dark'); refocus(e); } }); const l = [L('Switch to dark mode', 'Ganti ke mode gelap'), L('Switch to light mode', 'Ganti ke mode terang')]; return watch(b, () => { b.replaceChildren(icon(isDark() ? 'sun' : 'moon')); b.setAttribute('aria-label', String(l[+isDark()])); b.title = String(l[+isDark()]); }); };
const sounds = new Set();
export const soundButton = () => { const b = h('button.icon', { type: 'button', 'aria-label': L('Sound', 'Suara'), onclick: (e) => { toggleSound(); sounds.forEach((f) => f()); refocus(e); } }), f = () => { b.setAttribute('aria-pressed', soundOn()); b.replaceChildren(icon(soundOn() ? 'sound' : 'mute')); }; f(); sounds.add(f); return b; };

const KEYS = [[L('Go in, pull back', 'Maju, mundur'), 'W S'], [L('Turn the scope', 'Putar bronkoskop'), 'A D  \u2190 \u2192'], [L('Bend the tip up, down', 'Tekuk ujung naik, turun'), '\u2191 \u2193'], [L('Suction (hold)', 'Isap (tahan)'), L('Space', 'Spasi')], [L('Lidocaine, oxygen', 'Lidokain, oksigen'), 'L, O'], [L('Hint, bronchus names', 'Petunjuk, nama bronkus'), 'H, N'], [L('Next step', 'Langkah berikutnya'), 'Enter'], [L('CT: slices, highlight, choose', 'CT: irisan, sorot, pilih'), 'W S, A D, Enter'], [L('CT: step back, whole chest', 'CT: mundur, seluruh toraks'), 'Backspace, Z'], [L('Answer a question', 'Jawab pertanyaan'), L('1 to 9, or arrows and Enter', '1 sampai 9, atau panah dan Enter')]];
const TOUCH = [[L('Bend the tip', 'Tekuk ujung'), L('Left thumb up or down on the lever', 'Jempol kiri naik turun di tuas')], [L('Turn the scope', 'Putar bronkoskop'), L('Left thumb sideways', 'Jempol kiri ke samping')], [L('Go in, pull back', 'Maju, mundur'), L('Right thumb up or down on the tube', 'Jempol kanan naik turun di selang')], [L('CT slices', 'Irisan CT'), L('Slide the bar, or drag up and down on the CT', 'Geser bilah, atau seret naik turun di CT')], [L('Pick a branch on CT', 'Pilih cabang di CT'), L('Tap the lumen', 'Ketuk lumennya')]];
const table = (rows) => h('table', {}, h('tbody', {}, rows.map(([a, b]) => h('tr', {}, h('th', { scope: 'row' }, a), h('td', {}, b)))));
export function settings() {
  const row = (t, el, note) => h('div.setrow', {}, h('span', {}, t, note && h('small', {}, note)), el), yes = [[true, L('On', 'Nyala')], [false, L('Off', 'Mati')]];
  const d = h('dialog.settings', { 'aria-label': L('Settings', 'Pengaturan') }, h('div.dhead', {}, h('h2', {}, L('Settings', 'Pengaturan')), h('button.icon', { type: 'button', 'aria-label': L('Close', 'Tutup'), onclick: () => d.close() }, icon('cross'))),
    row(L('Language', 'Bahasa'), langSwitch(true)),
    row(L('Colours', 'Warna'), choice(L('Colours', 'Warna'), [['light', L('Light', 'Terang')], ['dark', L('Dark', 'Gelap')], ['', L('Device', 'Perangkat')]], () => saved().mode || '', setMode)),
    row(L('Sound', 'Suara'), choice(L('Sound', 'Suara'), yes, soundOn, (v) => { if (v !== soundOn()) { toggleSound(); sounds.forEach((f) => f()); } })),
    row(L('Controls', 'Kendali'), choice(L('Controls', 'Kendali'), [['', L('Auto', 'Otomatis')], ['keys', L('Keyboard', 'Papan ketik')], ['touch', L('Touch', 'Sentuh')]], () => saved().input || '', setInput)),
    row(L('Real lever direction', 'Arah tuas asli'), choice(L('Real lever direction', 'Arah tuas asli'), yes, inverted, setInverted), L('Lever down bends the tip up, as on most scopes', 'Tuas turun membuat ujung naik, seperti kebanyakan bronkoskop')),
    h('p', {}, L('The tip bends only up and down, as on a real scope. To go sideways, first turn the scope until the opening sits at the top or bottom, then bend.', 'Ujung bronkoskop hanya menekuk naik dan turun, seperti aslinya. Untuk ke samping, putar dulu sampai muara ada di atas atau bawah, lalu tekuk.')),
    h('div.legends', {}, h('section', {}, h('h3', {}, L('Keyboard', 'Papan ketik')), table(KEYS)), h('section', {}, h('h3', {}, L('Touch', 'Sentuh')), table(TOUCH))));
  d.addEventListener('close', () => { d.remove(); refocus({ detail: 1 }); }); d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); document.body.append(d); d.showModal();
}
export const gearButton = () => h('button.icon', { type: 'button', 'aria-label': L('Settings and controls', 'Pengaturan dan kendali'), onclick: settings }, icon('gear'));
