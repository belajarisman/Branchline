// Lets Branchline be installed and played without a connection. With a connection the newest version always comes first.
const CACHE = 'branchline-1', PAGE = './', EXTRA = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const get = (u) => fetch(new Request(u, { cache: 'no-cache' }));
const keep = async (key, r) => { if (r.ok && !r.redirected) await (await caches.open(CACHE)).put(key, r.clone()); return r; };

self.addEventListener('install', (e) => e.waitUntil((async () => { const r = await get(PAGE); if (!r.ok) throw new Error('page not found'); await keep(PAGE, r); await Promise.allSettled(EXTRA.map(async (u) => keep(u, await get(u)))); await self.skipWaiting(); })()));
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('branchline-') && k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));

/** The page: from the network, or from the kept copy when that fails or takes longer than four seconds. */
async function page(e) {
  const old = await caches.match(PAGE, { cacheName: CACHE }), net = get(PAGE).then((r) => keep(PAGE, r)); e.waitUntil(net.catch(() => {})); if (!old) return net;
  return Promise.race([net.then((r) => (r.ok ? r : old), () => old), new Promise((f) => setTimeout(f, 4000, old))]);
}
self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url), here = new URL(self.registration.scope); if (q.method !== 'GET' || u.origin !== here.origin || !u.pathname.startsWith(here.pathname)) return;
  const rest = u.pathname.slice(here.pathname.length); if (q.mode === 'navigate' && (rest === '' || rest === 'index.html')) e.respondWith(page(e));
  else if (EXTRA.includes(rest)) e.respondWith((async () => { try { return await keep(rest, await get(rest)); } catch { return (await caches.match(rest, { cacheName: CACHE })) || Response.error(); } })());
});
