/* Notify me: Web Push for the clubs saved under My Teams.
   iPhone only delivers these after the app is on the Home Screen (iOS 16.4+). */
(function () {
  var cfg = window.CLEEK_PUSH || {};
  var hint = '';
  var perm = (typeof Notification !== 'undefined' && Notification.permission) || 'default';
  var sub = null;
  var subscribed = false;
  var sentIds = '';
  var lastTeams = null;
  var fromPage = false;
  var cardArgs = null;
  var busy = false;
  var configP = null;
  var configCache = null;

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function lsGet(k) {
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }
  function ios() {
    var ua = navigator.userAgent || '';
    return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  function standalone() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }
  function pushCapable() {
    return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  }
  function loadConfig() {
    if (!configP) {
      configP = fetch('../push/config.json', { cache: 'no-store' }).then(function (r) {
        if (!r.ok) throw new Error('config');
        return r.json();
      }).then(function (c) {
        configCache = c || {};
        refresh();
        return configCache;
      }).catch(function () {
        configCache = { workerUrl: '', vapidPublicKey: '' };
        refresh();
        return configCache;
      });
    }
    return configP;
  }
  function endpoint(c, path) {
    return String((c && c.workerUrl) || '').replace(/\/$/, '') + path;
  }
  function readStored() {
    if (!cfg.favKey) return null;
    var raw = lsGet(cfg.favKey);
    if (raw == null) return null;
    try {
      var v = JSON.parse(raw);
      if (!Array.isArray(v)) return null;
      return v.filter(function (id) { return /^[A-Za-z][A-Za-z0-9-]{0,16}$/.test(id); }).map(function (id) {
        return { id: id, name: id };
      });
    } catch (e) { return null; }
  }
  function teamList() {
    if (fromPage && lastTeams) return lastTeams;
    var stored = readStored();
    if (stored) return stored;
    return (cfg.defaults || []).slice();
  }
  function namesOf(list) {
    var n = list.map(function (t) { return t.name || t.id; }).filter(Boolean);
    if (!n.length) return '';
    if (n.length === 1) return n[0];
    if (n.length === 2) return n[0] + ' and ' + n[1];
    return n.slice(0, -1).join(', ') + ', and ' + n[n.length - 1];
  }
  function iosHint() {
    return 'iPhone only delivers these alerts to the app on your Home Screen. In Safari, tap Share, then Add to Home Screen. Open ' + (cfg.app || 'the app') + ' from the icon, then tap Notify me.';
  }
  function gate() {
    if (configCache && !configCache.workerUrl) return "The alert server isn't connected on this copy of the app yet.";
    if (!pushCapable()) return 'This browser can\'t show alerts. On iPhone, use Safari, add ' + (cfg.app || 'the app') + ' to your Home Screen, and open it from the icon.';
    if (ios() && !standalone()) return iosHint();
    if (perm === 'denied') return 'Alerts are blocked. On iPhone, open Settings, tap Notifications, tap ' + (cfg.app || 'the app') + ', and allow them. Then come back and tap Notify me.';
    return '';
  }
  function cardHtml() {
    var list = (cardArgs && cardArgs.teams) || teamList();
    var who = namesOf(list);
    var listName = cfg.listName || 'My Teams';
    var lead = cfg.line || 'Strike-off, every goal with the score, period changes, and the final for ';
    var line = who
      ? lead + who + '.'
      : 'Add a club under ' + listName + '. Alerts follow only that list.';
    var buttons = subscribed
      ? '<div class="btns"><span class="chip">Alerts on</span><button type="button" data-push="off">Turn off</button></div>'
      : '<div class="btns"><button type="button" class="pri" data-push="on">Notify me</button></div>';
    var notes = [];
    if (ios() && !standalone()) notes.push(iosHint());
    else if (!pushCapable()) notes.push('This browser can\'t show alerts. On iPhone, use Safari, add ' + (cfg.app || 'the app') + ' to your Home Screen, and open it from the icon.');
    if (configCache && !configCache.workerUrl) notes.push("The alert server isn't connected on this copy of the app yet.");
    if (perm === 'denied' && !(ios() && !standalone())) notes.push('Alerts are blocked. On iPhone, open Settings, tap Notifications, tap ' + (cfg.app || 'the app') + ', and allow them. Then come back and tap Notify me.');
    if (hint && notes.indexOf(hint) < 0) notes.push(hint);
    if (cardArgs && cardArgs.fallback && who) notes.push('This is the ' + listName + ' list for a new device, until you change it.');
    var noteHtml = notes.length ? '<p class="hint">' + notes.map(esc).join(' ') + '</p>' : '';
    var kicker = cfg.kicker || 'Game alerts';
    return '<section class="alertcard" aria-label="' + esc(kicker) + '"><div><p class="kicker">' + esc(kicker) + '</p><b>' +
      esc(who || listName) + '</b><p>' + esc(line) + '</p></div>' + buttons + noteHtml + '</section>';
  }
  function paint() {
    var slot = document.getElementById('notifySlot');
    if (!slot) return;
    var mode = subscribed ? 'on' : 'off';
    if (slot.getAttribute('data-mode') === mode) return;
    slot.setAttribute('data-mode', mode);
    slot.innerHTML = subscribed
      ? '<button type="button" class="on" data-push="open">Alerts on</button>'
      : '<button type="button" class="pri" data-push="on">Notify me</button>';
  }
  function repaintCard() {
    var el = document.querySelector('.alertcard');
    if (!el) return;
    var wrap = document.createElement('div');
    wrap.innerHTML = cardHtml();
    el.replaceWith(wrap.firstElementChild);
  }
  function refresh() { paint(); repaintCard(); }
  function urlB64ToUint8(base64String) {
    var padding = '='.repeat((4 - base64String.length % 4) % 4);
    var base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    var raw = atob(base64);
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  function postSub(ids) {
    return loadConfig().then(function (c) {
      if (!c.workerUrl || !sub) throw new Error('noserver');
      return fetch(endpoint(c, '/subscribe'), {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ league: cfg.league, teams: ids, subscription: sub.toJSON() })
      }).then(function (r) {
        if (!r.ok) throw new Error('save');
      });
    });
  }
  function sync(teams) {
    if (Array.isArray(teams)) {
      lastTeams = teams;
      fromPage = true;
      if (cardArgs) cardArgs.teams = teams;
    }
    paint();
    if (!subscribed || !sub) return;
    var ids = teamList().map(function (t) { return t.id; });
    var key = ids.join(',');
    if (key === sentIds) return;
    var stamp = key;
    sentIds = stamp;
    postSub(ids).catch(function () { if (sentIds === stamp) sentIds = ''; });
  }
  function enable() {
    if (busy) return;
    loadConfig();
    if (configCache && !configCache.workerUrl) { hint = gate(); refresh(); return; }
    if (!pushCapable() || (ios() && !standalone())) {
      hint = gate();
      if (ios() && !standalone()) location.hash = cfg.openHash || '#myteams';
      refresh();
      return;
    }
    if (perm === 'denied') { hint = gate(); refresh(); return; }
    busy = true;
    hint = '';
    var asked = Notification.requestPermission();
    Promise.all([asked, loadConfig(), navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })]).then(function (res) {
      perm = res[0];
      var c = res[1];
      if (perm !== 'granted') {
        hint = perm === 'denied' ? gate() : 'You can tap Notify me again when you want alerts.';
        return;
      }
      if (!c.workerUrl || !c.vapidPublicKey) {
        hint = "The alert server isn't connected on this copy of the app yet.";
        return;
      }
      return navigator.serviceWorker.ready.then(function (reg) {
        return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8(c.vapidPublicKey) });
      }).then(function (s) {
        sub = s;
        subscribed = true;
        sentIds = '';
        return postSub(teamList().map(function (t) { return t.id; }));
      }).then(function () {
        sentIds = teamList().map(function (t) { return t.id; }).join(',');
        hint = '';
      });
    }).catch(function () {
      hint = "That didn't sign you up. Check the connection and try again.";
    }).then(function () {
      busy = false;
      refresh();
    });
  }
  function disable() {
    if (busy) return;
    busy = true;
    var done = Promise.resolve();
    if (sub) {
      var endpointUrl = sub.endpoint;
      done = sub.unsubscribe().catch(function () {}).then(function () {
        return loadConfig().then(function (c) {
          if (!c.workerUrl) return;
          return fetch(endpoint(c, '/unsubscribe'), {
            method: 'POST',
            mode: 'cors',
            credentials: 'omit',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ endpoint: endpointUrl })
          });
        });
      });
    }
    done.catch(function () {}).then(function () {
      sub = null;
      subscribed = false;
      sentIds = '';
      hint = '';
      busy = false;
      refresh();
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-push]');
    if (!b) return;
    var act = b.getAttribute('data-push');
    if (act === 'open') { location.hash = cfg.openHash || '#myteams'; return; }
    if (act === 'off') { disable(); return; }
    enable();
  });
  function boot() {
    loadConfig();
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) { paint(); return; }
    navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (existing) {
      sub = existing;
      subscribed = !!existing;
      perm = Notification.permission;
      if (subscribed) sentIds = '';
      sync();
      refresh();
    }).catch(function () { paint(); });
  }
  window.CleekNotify = {
    card: function (teams, opts) {
      cardArgs = { teams: teams || [], fallback: !!(opts && opts.fallback) };
      if (Array.isArray(teams)) { lastTeams = teams; fromPage = true; }
      return cardHtml();
    },
    sync: sync,
    paint: paint
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
