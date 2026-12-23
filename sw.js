// EDT Giro Easy · service worker: il gioco funziona anche offline dopo la prima apertura.
const CACHE = 'giro-easy-66920c85';   // v109.3 · all'installazione solo il necessario: voci dei piloti, foto e sfida dal vivo si salvano quando servono
const FILES = ['./', './index.html', './style.css', './game.js', './physics.js', './scene3d.js', './progress.js', './audio.js', './radio.js', './icons.js', './mudfx.js', './voci.js', './classifica.js', './push.js', './sfida.js', 
  './three.module.min.js', './three.core.min.js', './RoundedBoxGeometry.js', './anton.woff2', './barlow-condensed-latin-600-normal.woff2', './barlow-condensed-latin-700-normal.woff2',
  './barlow-condensed-latin-800-italic.woff2', './edt-logo-small.jpg', './edt-logo.png', './img/edt-shield.webp', './img/ice-scrofy.webp', './img/angelo-suuuka.webp', './img/san-miti.webp', './img/i-want-you.webp', './img/san-braulio.webp', './img/anti-gev.webp', './img/gusta-ranch.webp', './img/track-0.webp', './img/track-1.webp', './img/track-3.webp', './img/track-4.webp', './img/track-5.webp', './img/track-6.webp', './img/track-7.webp', './img/track-8.webp', './img/track-10.webp', './img/track-11.webp', './img/track-12.webp', './icon-v186-192.png', './icon-v186-512.png', './manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && !k.startsWith('edt-nav')).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// v190 · tre modi:
// - pagine e versione.txt: rete prima (cosi' gli aggiornamenti arrivano subito), cache se offline
// - file con l'impronta nel nome (?v=8 cifre esadecimali, messa da tools/versiona.py): cache prima, tanto se cambiano cambia l'impronta
// - figure, modelli, suoni: subito dalla cache se ci sono e intanto si aggiornano in sottofondo per la volta dopo
const put = (req, r) => { if (r && r.ok && r.type === 'basic') { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return r; };
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/radio-edt/')) return; // la classifica online non passa dalla cache
  const page = req.mode === 'navigate' || /\.html?$|\/$|versione\.txt$/.test(u.pathname) || /[?&](t|r)=\d{10,}/.test(u.search);
  if (page) {   // v192 · se la rete non risponde entro 4 s si apre la copia salvata (prima l'app installata poteva restare ferma sul cinghiale)
    const net = fetch(req, { cache: 'no-cache' }).then(r => put(req, r));
    e.respondWith(new Promise(res => {
      let done = false; const ok = r => { if (!done && r) { done = true; res(r); } };
      const t = setTimeout(() => caches.match(req, { ignoreSearch: true }).then(c => c ? ok(c) : null), 4000);
      net.then(r => { clearTimeout(t); ok(r); }).catch(() => { clearTimeout(t); caches.match(req, { ignoreSearch: true }).then(c => { if (c) ok(c); else if (!done) { done = true; res(Response.error()); } }); });
      e.waitUntil(net.catch(() => {}));
    }));
    return;
  }
  if (/[?&]v=[0-9a-f]{8}(&|$)/.test(u.search)) { e.respondWith(caches.match(req).then(c => c || fetch(req).then(r => put(req, r)).catch(() => caches.match(req, { ignoreSearch: true })))); return; }
  e.respondWith(caches.match(req).then(c => { const net = fetch(req, { cache: 'no-cache' }).then(r => put(req, r)).catch(() => c || caches.match(req, { ignoreSearch: true })); if (c) { e.waitUntil(net.catch(() => {})); return c; } return net; }));
});

// v154 · notifiche push (Firebase Cloud Messaging, messaggi "data"): "X ti ha superato"
self.addEventListener('push', e => {
  let d = {}; try { const j = e.data ? e.data.json() : {}; d = j.data || j; } catch {}
  const title = d.title || 'Giro Easy', url = d.url || './';
  e.waitUntil(self.registration.showNotification(title, { body: d.body || '', icon: 'icon-v186-192.png', badge: 'icon-v186-192.png', tag: d.tag || 'giro-easy', renotify: true, data: { url } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const w = list.find(c => c.url.startsWith(self.registration.scope));
    if (w) { w.focus(); return w.navigate ? w.navigate(url).catch(() => {}) : null; }
    return self.clients.openWindow(url);
  }));
});
