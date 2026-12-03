/* GitHub copy of the app: this stands in for the artifact's shared database.
   It reads the league's live feed (branch feed-<league> of this repo: live.json and main.json),
   which only ever holds games already played, and hands the page the same documents the
   artifact gets. Cached on the device so the app opens with the last scores when offline. */
(function () {
  if (window.claude && window.claude.use) return;
  var LG = document.documentElement.getAttribute('data-league');
  var OWNER = 'mastersavage314', REPO = 'apps', BR = 'feed-' + LG, KEY = 'gh-feed-' + LG;
  var part = { live: null, main: null }, txt = {}, cols = null, subs = [], rawUntil = 0, ready = false;
  try {
    var c = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (c && c.main) { part = c; cols = c.main.cols || null; ready = true; }
  } catch (e) {}
  function all() {
    var o = {}, k;
    if (part.main) for (k in part.main.docs) o[k] = part.main.docs[k];
    if (part.live) for (k in part.live.docs) o[k] = part.live.docs[k];
    return o;
  }
  function copy(d) { return d == null ? d : JSON.parse(JSON.stringify(d)); }
  function snapColl(name, where) {
    var o = all(), arr = [];
    Object.keys(o).sort().forEach(function (k) {
      var i = k.indexOf('/');
      if (k.slice(0, i) !== name) return;
      var d = o[k];
      if (where && !(d && d[where[0]] === where[2])) return;
      arr.push({ id: k.slice(i + 1), exists: true, data: function () { return copy(d); } });
    });
    return { docs: arr, size: arr.length, empty: !arr.length, forEach: function (f) { arr.forEach(f); } };
  }
  function snapDoc(path) {
    var d = all()[path];
    return { id: path.split('/').pop(), exists: d !== undefined, data: function () { return copy(d); } };
  }
  function fire(s) {
    if (!ready) return;
    if (s.coll && cols && cols.indexOf(s.coll) < 0) { if (s.err && !s.errd) { s.errd = true; try { s.err(new Error('no access')); } catch (e) {} } return; }
    try { s.cb(s.coll ? snapColl(s.coll, s.where) : snapDoc(s.doc)); } catch (e) { console.error(e); }
  }
  function sub(s) { subs.push(s); setTimeout(function () { fire(s); }, 0); return function () { subs = subs.filter(function (x) { return x !== s; }); }; }
  function coll(name, where) {
    return {
      onSnapshot: function (cb, err) { return sub({ coll: name, where: where, cb: cb, err: err }); },
      where: function (f, op, v) { return coll(name, [f, op, v]); }
    };
  }
  var db = {
    collection: function (name) { return coll(name); },
    doc: function (path) { return { onSnapshot: function (cb, err) { return sub({ doc: path, cb: cb, err: err }); } }; }
  };
  window.claude = { use: function (cap) { return cap === 'db' ? Promise.resolve(db) : Promise.reject(new Error('Not available here')); } };

  function apiUrl(f) { return 'https://api.github.com/repos/' + OWNER + '/' + REPO + '/contents/' + f + '?ref=' + BR; }
  function rawUrl(f) { return 'https://raw.githubusercontent.com/' + OWNER + '/' + REPO + '/' + BR + '/' + f + '?t=' + Date.now(); }
  function get(f) {
    function raw() { return fetch(rawUrl(f), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }); }
    if (Date.now() < rawUntil) return raw();
    return fetch(apiUrl(f), { headers: { Accept: 'application/vnd.github.raw+json' }, cache: 'no-cache' }).then(function (r) {
      var rem = r.headers.get('x-ratelimit-remaining'), reset = +r.headers.get('x-ratelimit-reset') || 0;
      if (r.ok) { if (rem !== null && +rem < 3) rawUntil = reset ? reset * 1000 : Date.now() + 6e5; return r.text(); }
      if (r.status === 403 || r.status === 429) rawUntil = reset ? reset * 1000 : Date.now() + 6e5;
      return raw();
    }, raw);
  }
  var busy = {};
  function poll(f) {
    if (busy[f]) return; busy[f] = true;
    get(f + '.json').then(function (t) {
      busy[f] = false;
      if (t === txt[f]) return;
      txt[f] = t;
      var j = JSON.parse(t);
      if (part[f] && part[f].at && j.at && j.at < part[f].at) return;
      part[f] = j;
      if (f === 'main') cols = j.cols || cols;
      if (part.main) {
        ready = true;
        try { localStorage.setItem(KEY, JSON.stringify(part)); } catch (e) {}
        subs.forEach(fire);
      }
    }, function () { busy[f] = false; });
  }
  function tick() { poll('main'); poll('live'); }
  tick();
  var n = 0;
  setInterval(function () {
    n++;
    var hidden = document.visibilityState === 'hidden';
    if (hidden && n % 8) return;
    poll('live');
    if (n % 2 === 0) poll('main');
  }, 15000);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') tick(); });
  addEventListener('online', tick);
})();
