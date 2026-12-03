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

  /* Fresh data without a login: ask GitHub for the feed branch's newest commit (one tiny API call),
     then read that exact commit's files from raw.githubusercontent.com, which never serves a stale copy
     of a commit. GitHub allows 60 of those calls an hour per network, shared by every tab and app on
     this site, so the pace follows the schedule: every minute or two while games are on (lined up just
     after the moments updates land), every 10 minutes otherwise. If the hour's calls run out, it reads
     the branch copy instead, which can be up to 5 minutes behind, until GitHub resets the count. */
  var API = 'https://api.github.com/repos/' + OWNER + '/' + REPO + '/commits/' + BR;
  var RAW = 'https://raw.githubusercontent.com/' + OWNER + '/' + REPO + '/';
  var RK = 'gh-rate', sha = part.sha || null, busy = false, starts = null, timer = 0;
  function rate() { try { return JSON.parse(localStorage.getItem(RK) || 'null'); } catch (e) { return null; } }
  function outOfCalls() { var r = rate(); return r && r.rem <= 2 && Date.now() < r.reset * 1000; }
  function getSha() {
    if (outOfCalls()) return Promise.resolve(null);
    return fetch(API, { headers: { Accept: 'application/vnd.github.sha' }, cache: 'no-store' }).then(function (r) {
      var rem = r.headers.get('x-ratelimit-remaining'), reset = r.headers.get('x-ratelimit-reset');
      if (rem !== null && reset) try { localStorage.setItem(RK, JSON.stringify({ rem: +rem, reset: +reset })); } catch (e) {}
      if (!r.ok) {
        if ((r.status === 403 || r.status === 429) && reset) try { localStorage.setItem(RK, JSON.stringify({ rem: 0, reset: +reset })); } catch (e) {}
        return null;
      }
      return r.text().then(function (t) { t = t.trim(); return /^[0-9a-f]{40}$/.test(t) ? t : null; });
    }, function () { return null; });
  }
  function getJ(ref, f) {
    return fetch(RAW + ref + '/' + f, { cache: ref === BR ? 'no-store' : 'default' }).then(function (r) {
      if (!r.ok) throw new Error(r.status); return r.json();
    });
  }
  function poll() {
    if (busy) return; busy = true;
    getSha().then(function (s) {
      if (s && s === sha && part.main) return;
      var ref = s || BR;
      return getJ(ref, 'live.json').then(function (L) {
        if (part.live && L.at && part.live.at && L.at < part.live.at) return;
        var needMain = !part.main || !L.mainv || L.mainv !== part.main.v;
        return (needMain ? getJ(ref, 'main.json') : Promise.resolve(null)).then(function (M) {
          if (M && !(part.main && M.at && part.main.at && M.at < part.main.at)) { part.main = M; cols = M.cols || cols; }
          part.live = L;
          if (s) { sha = s; part.sha = s; }
          if (part.main) {
            ready = true;
            try { localStorage.setItem(KEY, JSON.stringify(part)); } catch (e) {}
            subs.forEach(fire);
          }
        });
      });
    }).then(function () { busy = false; }, function () { busy = false; });
  }
  fetch('./static/schedule.json').then(function (r) { return r.json(); }).then(function (rows) {
    starts = rows.map(function (r) { return Date.parse(r[1]); }).filter(function (x) { return x; });
  }).catch(function () {});
  function gameWindow(t) {
    if (!starts) return true;
    for (var i = 0; i < starts.length; i++) if (starts[i] - 6e5 <= t && t <= starts[i] + 5.5 * 36e5) return true;
    return false;
  }
  function plan() {
    clearTimeout(timer);
    var t = Date.now(), wait;
    if (!gameWindow(t)) wait = 6e5;
    else {
      var r = rate(), left = r ? Math.max(1, (r.reset * 1000 - t) / 6e4) : 60, rem = r ? r.rem : 60;
      var step = (!r || t > r.reset * 1000 || rem - 4 >= left) ? 1 : 2;
      if (outOfCalls()) step = 1;
      var m = 6e4 * step, next = Math.floor(t / m) * m + m + 12000;
      if (next - t > m) next -= m;
      wait = next - t;
    }
    timer = setTimeout(function () { if (document.visibilityState !== 'hidden') poll(); plan(); }, wait);
  }
  poll(); plan();
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { poll(); plan(); } });
  addEventListener('online', function () { poll(); plan(); });
})();
