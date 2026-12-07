/* Notify me: Web Push for the clubs saved under My Teams.
   iPhone only delivers these after the app is on the Home Screen (iOS 16.4+).
   Settings paints an on/off switch per alert. A missing choice stays on. */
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
  var prefs = null;
  var ALERTS = [
    { id: 'start', label: 'Strike-off' },
    { id: 'score', label: 'Goals', detail: 'With the score' },
    { id: 'period', label: 'Period ends' },
    { id: 'final', label: 'Final' }
  ];

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function lsGet(k) {
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }
  function prefKey() { return (cfg.favKey || 'cleek') + '-notify'; }
  function loadPrefs() {
    if (prefs) return prefs;
    prefs = { start: true, score: true, period: true, final: true, clubs: {} };
    var raw = lsGet(prefKey());
    if (!raw) return prefs;
    try {
      var v = JSON.parse(raw);
      if (!v || typeof v !== 'object' || Array.isArray(v)) return prefs;
      ['start', 'score', 'period', 'final'].forEach(function (k) {
        if (typeof v[k] === 'boolean') prefs[k] = v[k];
      });
      if (v.clubs && typeof v.clubs === 'object' && !Array.isArray(v.clubs)) {
        Object.keys(v.clubs).forEach(function (id) {
          if (/^[A-Za-z][A-Za-z0-9-]{0,16}$/.test(id) && v.clubs[id] === false) prefs.clubs[id] = false;
        });
      }
    } catch (e) {}
    return prefs;
  }
  function savePrefs() {
    try { localStorage.setItem(prefKey(), JSON.stringify(loadPrefs())); } catch (e) {}
  }
  function prefsPayload() {
    var p = loadPrefs();
    var clubs = {};
    Object.keys(p.clubs).forEach(function (id) { if (p.clubs[id] === false) clubs[id] = false; });
    return {
      start: p.start !== false,
      score: p.score !== false,
      period: p.period !== false,
      final: p.final !== false,
      clubs: clubs
    };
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
  function statusText() {
    if (subscribed) return 'On';
    if (ios() && !standalone()) return 'Needs adding to the Home Screen';
    if (perm === 'denied') return 'Blocked by the browser';
    return 'Off';
  }
  function alertRows() {
    return (Array.isArray(cfg.alerts) && cfg.alerts.length) ? cfg.alerts : ALERTS;
  }
  function sw(on, attrs, label) {
    return '<button type="button" class="ios-switch" role="switch" aria-checked="' + (on ? 'true' : 'false') +
      '" aria-label="' + esc(label) + '" ' + attrs + '><span class="knob"></span></button>';
  }
  function row(label, detail, control, detailAttr) {
    return '<div class="ios-row"><span class="ios-copy"><span class="ios-label">' + esc(label) + '</span>' +
      (detail ? '<span class="ios-detail"' + (detailAttr ? ' ' + detailAttr : '') + '>' + esc(detail) + '</span>' : '') + '</span>' + control + '</div>';
  }
  function group(head, rows, foot, footKey) {
    return '<section class="ios-sec">' +
      (head ? '<h3 class="ios-head">' + esc(head) + '</h3>' : '') +
      '<div class="ios-inset">' + rows + '</div>' +
      (foot ? '<p class="ios-foot"' + (footKey ? ' data-foot="' + footKey + '"' : '') + '>' + esc(foot) + '</p>' : '') +
      '</section>';
  }
  function settingsHtml() {
    var p = loadPrefs();
    var state = statusText();
    var master = group('Notifications', row('Allow Notifications', state, sw(subscribed, 'data-push="' + (subscribed ? 'off' : 'on') + '" data-role="allow"', 'Allow Notifications'), 'data-status="1"'), '');
    var types = alertRows().map(function (a) {
      var on = p[a.id] !== false;
      return row(a.label, a.detail || '', sw(on, 'data-alert="' + esc(a.id) + '"', a.label));
    }).join('');
    var who = namesOf(teamList());
    var listName = cfg.listName || 'My Teams';
    var lead = cfg.line || 'Strike-off, every goal with the score, period changes, and the final for ';
    var typeFoot = who ? lead + who + '.' : 'Add a club under ' + listName + '. Alerts follow only that list.';
    var extra = [];
    var g = gate();
    if (g) extra.push(g);
    if (hint && extra.indexOf(hint) < 0) extra.push(hint);
    if (extra.length) typeFoot = extra.join(' ') + ' ' + typeFoot;
    var html = master + group('Alerts', types, typeFoot, 'types');
    if (cfg.perClub) {
      var clubs = teamList();
      var clubRows = clubs.length
        ? clubs.map(function (t) {
          var on = p.clubs[t.id] !== false;
          return row(t.name || t.id, '', sw(on, 'data-club="' + esc(t.id) + '"', t.name || t.id));
        }).join('')
        : row('No clubs yet', 'Add a club under ' + listName + '.', '');
      var clubFoot = cfg.clubFoot || ('Alerts are only for the clubs under ' + listName + '.');
      html += group(listName, clubRows, clubFoot, 'clubs');
    }
    return html;
  }
  function structureKey() {
    var alerts = alertRows().map(function (a) { return a.id + '|' + a.label + '|' + (a.detail || ''); }).join(';');
    var clubs = cfg.perClub ? teamList().map(function (t) { return t.id + '|' + (t.name || ''); }).join(';') : '';
    return alerts + '#' + clubs;
  }
  function setText(el, text) {
    if (el && el.textContent !== text) el.textContent = text;
  }
  function paintSettings(slot) {
    var struct = structureKey();
    if (slot.getAttribute('data-struct') !== struct || !slot.querySelector('.ios-switch')) {
      var active = document.activeElement;
      var keep = '';
      if (active && slot.contains(active)) keep = active.getAttribute('data-role') || active.getAttribute('data-alert') || active.getAttribute('data-club') || '';
      slot.innerHTML = settingsHtml();
      slot.setAttribute('data-struct', struct);
      if (keep) {
        var next = slot.querySelector('[data-role="' + keep + '"],[data-alert="' + keep + '"],[data-club="' + keep + '"]');
        if (next) next.focus();
      }
      return;
    }
    var p = loadPrefs();
    var master = slot.querySelector('[data-role="allow"]');
    if (master) {
      master.setAttribute('aria-checked', subscribed ? 'true' : 'false');
      master.setAttribute('data-push', subscribed ? 'off' : 'on');
    }
    setText(slot.querySelector('[data-status]'), statusText());
    alertRows().forEach(function (a) {
      var b = slot.querySelector('[data-alert="' + a.id + '"]');
      if (b) b.setAttribute('aria-checked', p[a.id] !== false ? 'true' : 'false');
    });
    if (cfg.perClub) {
      teamList().forEach(function (t) {
        var b = slot.querySelector('[data-club="' + t.id + '"]');
        if (b) b.setAttribute('aria-checked', p.clubs[t.id] !== false ? 'true' : 'false');
      });
    }
    var who = namesOf(teamList());
    var listName = cfg.listName || 'My Teams';
    var lead = cfg.line || 'Strike-off, every goal with the score, period changes, and the final for ';
    var typeFoot = who ? lead + who + '.' : 'Add a club under ' + listName + '. Alerts follow only that list.';
    var extra = [];
    var g = gate();
    if (g) extra.push(g);
    if (hint && extra.indexOf(hint) < 0) extra.push(hint);
    if (extra.length) typeFoot = extra.join(' ') + ' ' + typeFoot;
    setText(slot.querySelector('[data-foot="types"]'), typeFoot);
    if (cfg.perClub) setText(slot.querySelector('[data-foot="clubs"]'), cfg.clubFoot || ('Alerts are only for the clubs under ' + listName + '.'));
  }
  function paint() {
    var slot = document.getElementById('notifySlot');
    if (!slot) return;
    if (slot.getAttribute('data-ui') === 'settings') {
      paintSettings(slot);
      return;
    }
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
        body: JSON.stringify({ league: cfg.league, teams: ids, subscription: sub.toJSON(), prefs: prefsPayload() })
      }).then(function (r) {
        if (!r.ok) throw new Error('save');
      });
    });
  }
  function pruneClubs() {
    var p = loadPrefs();
    var keep = {};
    teamList().forEach(function (t) { keep[t.id] = 1; });
    var changed = false;
    Object.keys(p.clubs).forEach(function (id) {
      if (!keep[id]) { delete p.clubs[id]; changed = true; }
    });
    if (changed) savePrefs();
  }
  function sync(teams) {
    if (Array.isArray(teams)) {
      lastTeams = teams;
      fromPage = true;
      if (cardArgs) cardArgs.teams = teams;
    }
    pruneClubs();
    paint();
    if (!subscribed || !sub) return;
    var ids = teamList().map(function (t) { return t.id; });
    var key = ids.join(',') + '|' + JSON.stringify(prefsPayload());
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
        sentIds = teamList().map(function (t) { return t.id; }).join(',') + '|' + JSON.stringify(prefsPayload());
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
    var t = e.target;
    if (!t || !t.closest) return;
    var alertBtn = t.closest('[data-alert]');
    if (alertBtn && alertBtn.closest('#notifySlot')) {
      var id = alertBtn.getAttribute('data-alert');
      var p = loadPrefs();
      if (!Object.prototype.hasOwnProperty.call(p, id)) return;
      p[id] = p[id] === false;
      savePrefs();
      refresh();
      if (subscribed) sync();
      return;
    }
    var clubBtn = t.closest('[data-club]');
    if (clubBtn && clubBtn.closest('#notifySlot')) {
      var cid = clubBtn.getAttribute('data-club');
      if (!/^[A-Za-z][A-Za-z0-9-]{0,16}$/.test(cid || '')) return;
      var cp = loadPrefs();
      if (cp.clubs[cid] === false) delete cp.clubs[cid];
      else cp.clubs[cid] = false;
      savePrefs();
      refresh();
      if (subscribed) sync();
      return;
    }
    var b = t.closest('[data-push]');
    if (!b) return;
    var act = b.getAttribute('data-push');
    if (act === 'open') { location.hash = cfg.openHash || '#myteams'; return; }
    if (act === 'off') { disable(); return; }
    enable();
  });
  function boot() {
    loadPrefs();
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
