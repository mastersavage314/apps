/* Summitbrook Teams: offline support. Network first, cache as fallback. */
const CACHE = 'sb-teams-01d9c85f2e';
const CORE = ["./", "./index.html", "./data.json", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/apple-touch-icon.png", "./static/ncl/fin.txt", "./static/ncl/base.txt", "./static/ncl/teams.json", "./static/ncl/logos.json", "./static/ncl/live.txt", "./static/acl/fin.txt", "./static/acl/base.txt", "./static/acl/teams.json", "./static/acl/logos.json", "./static/acl/live.txt", "./static/eccl/fin.txt", "./static/eccl/base.txt", "./static/eccl/teams.json", "./static/eccl/logos.json", "./static/eccl/live.txt", "./static/pwcl/fin.txt", "./static/pwcl/base.txt", "./static/pwcl/teams.json", "./static/pwcl/logos.json", "./static/pwcl/live.txt", "./ull.js", "./static/ull/teams.json", "./static/ull/games.txt", "./static/ull/crests.json", "./static/mlh/moraine.txt", "./clubs.json", "./logos/aurora.png", "./logos/base-camp-men.png", "./logos/base-camp-women.png", "./logos/blizzard.png", "./logos/bora.png", "./logos/cirque.png", "./logos/cornice.png", "./logos/couloir.png", "./logos/crevasse.png", "./logos/firn.png", "./logos/glaciers.png", "./logos/headwall.png", "./logos/hoarfrost.png", "./logos/icefall.png", "./logos/katabatic.png", "./logos/meridian.png", "./logos/moraine.png", "./logos/nunatak.png", "./logos/pallor-wraith.png", "./logos/peaks.png", "./logos/phantom-wraiths.png", "./logos/ridgehawks.png", "./logos/rime.png", "./logos/sastrugi.png", "./logos/seracs.png", "./logos/silent-wraith.png", "./logos/snowhuskies.png", "./logos/spindrift.png", "./logos/squall.png", "./logos/tempest.png", "./logos/verglas.png", "./logos/whiteout.png", "./logos/zenith.png"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('sb-teams-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const key = req.mode === 'navigate' ? './index.html' : req;
  e.respondWith(fetch(req.mode === 'navigate' ? req.url : req, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(key, cp)); } return r;
  }).catch(() => caches.match(key).then(r => r || caches.match('./index.html'))));
});
