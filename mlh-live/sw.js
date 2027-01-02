/* MLH Live: the page and its icons are saved on the first visit.
   A later visit with no connection is served from this cache. */
const CACHE = 'mlh-live-cd4471b022';
const CORE = ['./', './index.html', './app.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png',
  './icons/apple-touch-icon.png', './icons/favicon-32.png', './icons/maskable-192.png', './icons/maskable-512.png', '../push/notify.js', './static/season.txt'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('mlh-live-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
function fresh(req, ms) {
  return new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error('slow')), ms);
    fetch(req.mode === 'navigate' ? req.url : req, { cache: 'no-cache' }).then(r => { clearTimeout(t); ok(r); }, err => { clearTimeout(t); no(err); });
  });
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const key = req.mode === 'navigate' ? './index.html' : req;
  // Newest copy when online, saved copy when not.
  e.respondWith(fresh(req, 4000).then(res => {
    if (res && res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(key, c)); }
    return res;
  }).catch(() => caches.match(key).then(hit => hit || caches.match('./'))));
});
self.addEventListener('push', event => {
  let data = {};
  try { if (event.data) data = event.data.json(); } catch (err) {}
  event.waitUntil(self.registration.showNotification(data.title || 'MLH Live', {
    body: data.body || '',
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    tag: data.tag || undefined,
    data: { url: data.url || './' }
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || './', self.location).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async list => {
    for (const client of list) {
      if (client.url.startsWith(self.registration.scope)) {
        if ('navigate' in client) { try { await client.navigate(url); } catch (err) {} }
        return client.focus();
      }
    }
    if (self.clients.openWindow) return self.clients.openWindow(url);
  }));
});
