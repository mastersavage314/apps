/* Stratos: offline support. The page and everything it needs are saved on first visit. Scope is this folder. */
const CACHE = 'stratos-20261221b';
const PICS = 'stratos-pics';
const SHEETS = ["e-00.62d90cc8.webp", "e-01.7941582b.webp", "e-02.3677e4e2.webp", "e-03.86908fff.webp", "e-04.81e7b1ad.webp", "e-05.935fee24.webp", "e-06.62464c2e.webp", "e-07.2a28ee9f.webp", "e-08.d2632eac.webp", "e-09.7a1ea21e.webp", "e-10.195acc4e.webp", "e-11.c4bc0d62.webp", "e-12.63e1f4b3.webp", "e-13.f0f65e98.webp", "e-14.44713830.webp", "e-15.ab5ff732.webp", "e-16.b737e106.webp", "e-17.b0120e80.webp", "g-00.b7cad3ea.webp", "g-01.7a5fc4f4.webp", "g-02.e780883a.webp", "g-03.dff602ad.webp", "g-04.11269487.webp", "g-05.bc00c329.webp", "g-06.0404b325.webp", "g-07.13702078.webp", "g-08.186843d5.webp", "g-09.8c69a22c.webp", "g-10.92f59298.webp", "g-11.9ef49295.webp", "g-12.78caaf33.webp", "g-13.2a3daff9.webp", "g-14.7ab29698.webp", "g-15.328bdcab.webp", "g-16.4c43f464.webp"];
const CORE = [
  "./",
  "./index.html",
  "./app.css",
  "./app.js",
  "./shell.js",
  "./manifest.webmanifest",
  "./vendor/three.min.js",
  "./fonts/fonts.css",
  "./fonts/syne-latin-600-normal.woff2",
  "./fonts/syne-latin-700-normal.woff2",
  "./fonts/syne-latin-800-normal.woff2",
  "./fonts/outfit-latin-300-normal.woff2",
  "./fonts/outfit-latin-400-normal.woff2",
  "./fonts/outfit-latin-500-normal.woff2",
  "./fonts/outfit-latin-600-normal.woff2",
  "./fonts/outfit-latin-700-normal.woff2",
  "./icons/icon.svg",
  "./icons/favicon-32.png",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-192.png",
  "./icons/maskable-512.png"
];

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('stratos-') === 0 && k !== CACHE && k !== PICS; }).map(function (k) { return caches.delete(k); }));
  }).then(function () {
    return caches.open(PICS).then(function (c) {
      return c.keys().then(function (reqs) {
        return Promise.all(reqs.filter(function (r) { return SHEETS.indexOf(new URL(r.url).pathname.split('/').pop()) < 0; }).map(function (r) { return c.delete(r); }));
      });
    });
  }).then(function () { return self.clients.claim(); }));
});

function fresh(request, ms) {
  return new Promise(function (resolve, reject) {
    var timer = setTimeout(function () { reject(new Error('slow')); }, ms);
    fetch(request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (res) { clearTimeout(timer); resolve(res); }, function (err) { clearTimeout(timer); reject(err); });
  });
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.includes('/stratos/')) return;
  if (req.mode === 'navigate') {
    event.respondWith(fresh(req, 15000).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put('./index.html', copy); }); }
      return res;
    }).catch(function () {
      return caches.match('./index.html').then(function (hit) { return hit || caches.match('./'); });
    }));
    return;
  }
  if (url.pathname.indexOf('manifest.webmanifest') !== -1) {
    event.respondWith(fetch(req.url, { cache: 'no-cache' }).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req.url, copy); }); }
      return res;
    }).catch(function () { return caches.match(req.url); }));
    return;
  }
  if (url.pathname.indexOf('/pics/') !== -1) {
    event.respondWith(caches.open(PICS).then(function (c) {
      return c.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) {
          if (res && res.ok) c.put(req, res.clone());
          return res;
        });
      });
    }));
    return;
  }
  event.respondWith(caches.match(req).then(function (hit) {
    return hit || fetch(req).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
      return res;
    });
  }));
});
