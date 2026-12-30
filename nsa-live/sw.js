/* NSA Live: offline support. Newest copy when online, the saved copy when not. web.py gives CACHE a new name on
   every change, so installed copies load the new version by themselves. */
const CACHE = 'nsa-live-918fffa699', FONTS = 'nsa-fonts-1';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('nsa-live-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
function fresh(req, ms) {
  return new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error('slow')), ms);
    fetch(req.mode === 'navigate' ? req.url : req, { cache: 'no-cache' }).then(r => { clearTimeout(t); ok(r); }, err => { clearTimeout(t); no(err); });
  });
}
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url), host = url.hostname;
  if (req.method !== 'GET') return;
  if (host === 'fonts.googleapis.com' || host === 'fonts.gstatic.com') {   // fonts: saved after the first load, so it looks the same offline
    e.respondWith(caches.open(FONTS).then(c => c.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }))));
    return;
  }
  if (url.origin !== self.location.origin || url.pathname.endsWith('/data.txt')) return;   // data.txt is for the native app
  const key = req.mode === 'navigate' ? './index.html' : req;
  e.respondWith(fresh(req, 4000).then(res => {
    if (res && res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(key, c)); }
    return res;
  }).catch(() => caches.match(key).then(hit => hit || (req.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
