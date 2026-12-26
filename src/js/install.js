// Installing the game as an app, playing without a connection, and full screen.
import { h, icon } from './ui.js';
import { L } from './i18n.js';

const nav = navigator, top = (() => { try { return self === self.top; } catch { return false; } })(), web = /^https?:$/.test(location.protocol) && top && self.isSecureContext;
const subs = new Set(), tell = () => subs.forEach((f) => f()); let prompt = null, done = false, ready = false;
/** Calls f whenever the answers below may have changed. Returns a function that stops it. */
export const onApp = (f) => { subs.add(f); return () => subs.delete(f); };
export const installed = () => done || nav.standalone === true || (!document.fullscreenElement && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches);
export const canInstall = () => web && !installed();
export const offline = () => ready;

const ios = /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1), mac = !ios && /Mac/.test(nav.platform || '') && /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(nav.userAgent), droid = /Android/.test(nav.userAgent);
const HOW = ios ? [L('Tap the Share button. On newer iPhones it is behind the \u2026 button beside the address bar.', 'Ketuk tombol Bagikan. Di iPhone terbaru, tombol ini ada di balik tombol \u2026 di samping bilah alamat.'), L('Choose \u201cAdd to Home Screen\u201d.', 'Pilih \u201cTambah ke Layar Utama\u201d.'), L('Leave \u201cOpen as Web App\u201d on, then tap Add.', 'Bila ada pilihan aplikasi web (\u201cOpen as Web App\u201d), biarkan menyala, lalu ketuk Tambah.')]
  : mac ? [L('In the menu bar choose File, then \u201cAdd to Dock\u201d.', 'Di bilah menu pilih File, lalu \u201cAdd to Dock\u201d.'), L('Select Add. Branchline opens from the Dock.', 'Pilih Add. Branchline terbuka dari Dock.')]
  : droid ? [L('Open the browser menu, at the top or bottom right.', 'Buka menu peramban di kanan atas atau kanan bawah.'), L('Choose \u201cAdd to Home screen\u201d or \u201cInstall\u201d.', 'Pilih \u201cTambahkan ke Layar utama\u201d atau \u201cInstal\u201d.')]
  : [L('Open this page in Chrome or Edge.', 'Buka halaman ini di Chrome atau Edge.'), L('Select the install icon at the right end of the address bar, or \u201cInstall page as app\u201d in the browser menu.', 'Pilih ikon instal di ujung kanan bilah alamat, atau \u201cInstal halaman sebagai aplikasi\u201d di menu peramban.')];
function guide() {
  const d = h('dialog', { 'aria-label': L('Install Branchline', 'Instal Branchline') }, h('div.dhead', {}, h('h2', {}, L('Install Branchline', 'Instal Branchline')), h('button.icon', { type: 'button', 'aria-label': L('Close', 'Tutup'), onclick: () => d.close() }, icon('cross'))),
    h('p', {}, L('The game then opens in its own window, without the address bar, and works without a connection.', 'Gim lalu terbuka di jendelanya sendiri tanpa bilah alamat, dan tetap jalan tanpa internet.')), h('ol.todo', {}, HOW.map((t) => h('li', {}, h('span', {}, t)))));
  d.addEventListener('close', () => d.remove()); d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); document.body.append(d); d.showModal();
}
/** The browser's own install window where it has one, otherwise the steps for this device. */
export async function install() { if (!prompt) return guide(); const p = prompt; prompt = null; p.prompt(); const r = await p.userChoice.catch(() => null); if (r?.outcome === 'accepted') done = true; tell(); }

addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; tell(); });
addEventListener('appinstalled', () => { done = true; prompt = null; tell(); });
matchMedia('(display-mode: standalone)').addEventListener?.('change', tell);

/** Keep a copy for play without a connection. Skipped inside another page (previews) and when opened as a file. */
export function keepOffline() {
  if (!web || !nav.serviceWorker) return; const had = !!nav.serviceWorker.controller;
  nav.serviceWorker.register('sw.js', { scope: './' }).then(() => nav.serviceWorker.ready).then(() => { ready = true; tell(); if (had) nav.storage?.persist?.().catch(() => {}); }).catch(() => { /* sw.js was not uploaded with the page: the game still plays online */ });
}

// ---- full screen: hides the browser's own bars, so the picture gets that room too. iPhones allow it only through installing.
const root = document.documentElement;
export const canFull = () => !!(document.fullscreenEnabled && root.requestFullscreen);
export const isFull = () => !!document.fullscreenElement;
export const setFull = (v) => { const p = v ? root.requestFullscreen({ navigationUI: 'hide' }) : document.exitFullscreen(); p?.catch?.(() => {}); };
document.addEventListener('fullscreenchange', tell);
