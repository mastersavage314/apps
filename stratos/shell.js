/* Stratos deck: views, layer rail, gestures. The altitude engine lives in app.js. */
(function () {
  'use strict';
  var VIEWS = ['fly', 'places', 'air', 'life', 'convert', 'lab'];
  var EARTH_UP = ['The edge of space', 'Mesosphere', 'Past the Armstrong limit', 'Lower stratosphere', 'Jet country', 'The death zone', 'Extreme altitude', 'Very high altitude', 'High altitude', 'Low mountains', 'Thick air'];
  var EARTH_DOWN = ['Sunlight zone', 'Twilight zone', 'Midnight zone', 'The abyss', 'Hadal zone'];
  var GAIA_UP = ['Upper air', 'Past the Armstrong limit', 'Past the pressure suit line', 'Past the mask line', 'The Gaian death zone', 'Above the living ceiling', 'High country', 'Gaia\u2019s ground floor', 'The Great Stair', 'The coast'];
  var GAIA_DOWN = EARTH_DOWN;
  var layerKey = '';

  function show(v, write) {
    if (VIEWS.indexOf(v) < 0) v = 'fly';
    document.body.setAttribute('data-view', v);
    var sheet = document.getElementById('sheet');
    if (sheet && v !== 'fly') sheet.scrollTop = 0;
    document.querySelectorAll('[data-view-btn]').forEach(function (b) {
      var on = b.getAttribute('data-view-btn') === v;
      b.setAttribute('aria-pressed', String(on));
    });
    if (write !== false) {
      try { history.replaceState(null, '', '#' + v); } catch (err) {}
    }
  }
  window.stratosShow = show;

  document.querySelectorAll('[data-view-btn]').forEach(function (b) {
    b.addEventListener('click', function () { show(b.getAttribute('data-view-btn')); });
  });

  function paintLayers(zone, below) {
    var gaia = document.body.classList.contains('is-gaia');
    var list = below ? (gaia ? GAIA_DOWN : EARTH_DOWN) : (gaia ? GAIA_UP : EARTH_UP);
    var key = (gaia ? 'g' : 'e') + (below ? 'd' : 'u');
    var ol = document.getElementById('layers');
    if (!ol) return;
    if (key !== layerKey) {
      layerKey = key;
      ol.innerHTML = list.map(function (name) {
        return '<li><i aria-hidden="true"></i><span></span></li>';
      }).join('');
      Array.prototype.forEach.call(ol.children, function (li, i) { li.lastChild.textContent = list[i]; });
    }
    Array.prototype.forEach.call(ol.children, function (li) {
      li.classList.toggle('on', li.lastChild.textContent === zone);
    });
  }

  function fitAlt() {
    var line = document.querySelector('.altline');
    var alt = document.getElementById('alt');
    var mir = document.getElementById('altMirror');
    if (!line || !alt || !mir) return;
    var n = String(alt.value || '0').replace(/[^\d]/g, '').length || 1;
    var vw = n <= 2 ? 15 : n <= 4 ? 12 : n <= 6 ? 9.4 : 7.4;
    line.style.fontSize = 'clamp(2.4rem, ' + vw + 'vw, 8.6rem)';
    alt.style.width = Math.min(mir.offsetWidth + 8, line.parentNode.clientWidth) + 'px';
  }

  var prevAlt = '', prevZone = '';
  document.addEventListener('stratos-alt', function (e) {
    var alt = document.getElementById('alt');
    var zoneEl = document.getElementById('zone');
    var v = alt ? alt.value : '';
    fitAlt();
    var dragging = document.activeElement && document.activeElement.type === 'range';
    if (alt && v !== prevAlt) {
      var jumped = prevAlt !== '' && !dragging;
      prevAlt = v;
      var line = alt.parentNode;
      if (jumped && line && !line.classList.contains('tick')) {
        line.classList.add('tick');
        line.addEventListener('animationend', function done() {
          line.classList.remove('tick');
          line.removeEventListener('animationend', done);
        });
      }
    }
    var zone = (e.detail && e.detail.zone) || (zoneEl && zoneEl.textContent) || '';
    if (zoneEl && zone !== prevZone) {
      prevZone = zone;
      zoneEl.classList.remove('swap');
      void zoneEl.offsetWidth;
      zoneEl.classList.add('swap');
    }
    paintLayers(zone, e.detail && e.detail.ft < 0);
  });

  fitAlt();
  var z0 = (document.getElementById('zone') || {}).textContent || '';
  paintLayers(z0, EARTH_DOWN.indexOf(z0) >= 0);

  var raw = String(location.hash || '').replace(/^#/, '');
  if (raw.indexOf('go=') >= 0) show('places', false);
  else if (VIEWS.indexOf(raw.split('&')[0]) >= 0) show(raw.split('&')[0], false);
  else show('fly', false);

  var scene = document.querySelector('.scene');
  if (scene) {
    var acc = 0;
    scene.addEventListener('wheel', function (e) {
      if (document.body.getAttribute('data-view') !== 'fly') return;
      if (e.target && e.target.closest && e.target.closest('input,button,a')) return;
      e.preventDefault();
      acc += e.deltaY;
      if (Math.abs(acc) < 48) return;
      var down = acc > 0;
      acc = 0;
      var places = document.querySelector('[data-move="places"][aria-pressed="true"]');
      var id = down ? (places ? 'pDown' : 'down') : (places ? 'pUp' : 'up');
      var b = document.getElementById(id);
      if (b && !b.disabled) b.click();
    }, { passive: false });
  }

  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, select')) return;
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    var places = document.querySelector('[data-move="places"][aria-pressed="true"]');
    var id = e.key === 'ArrowDown' ? (places ? 'pDown' : 'down') : (places ? 'pUp' : 'up');
    var b = document.getElementById(id);
    if (b && !b.disabled) b.click();
  });

  var find = document.getElementById('pFind');
  if (find) {
    find.removeAttribute('list');
    var sug = document.createElement('div');
    sug.className = 'suggest';
    sug.hidden = true;
    sug.setAttribute('role', 'listbox');
    find.parentNode.appendChild(sug);
    function placeSug() {
      var room = window.innerHeight - find.getBoundingClientRect().bottom;
      if (room < 200) { sug.style.top = 'auto'; sug.style.bottom = 'calc(100% + 4px)'; }
      else { sug.style.bottom = 'auto'; sug.style.top = 'calc(100% + 4px)'; }
    }
    function fillSug() {
      var q = find.value.trim().toLowerCase();
      if (q.length < 1) { sug.hidden = true; return; }
      var names = Array.prototype.map.call(document.querySelectorAll('#pList option'), function (o) { return o.value; });
      var hits = names.filter(function (n) { return n.toLowerCase().indexOf(q) >= 0; }).slice(0, 8);
      sug.textContent = '';
      if (!hits.length) { sug.hidden = true; return; }
      hits.forEach(function (n) {
        var b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('role', 'option');
        b.textContent = n;
        b.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
        b.addEventListener('click', function () {
          find.value = n;
          sug.hidden = true;
          find.dispatchEvent(new Event('change', { bubbles: true }));
        });
        sug.appendChild(b);
      });
      placeSug();
      sug.hidden = false;
    }
    find.addEventListener('input', fillSug);
    find.addEventListener('focus', fillSug);
    document.addEventListener('click', function (ev) {
      if (ev.target === find || sug.contains(ev.target)) return;
      sug.hidden = true;
    });
  }

  document.body.classList.add('booted');

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }
})();
