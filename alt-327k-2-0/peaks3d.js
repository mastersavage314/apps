/* ALT 327K 2.0: 3D Peaks. The 14 real 8,000 m peaks and the 14 Roken 9,000 m peaks as models you can turn.
   Loaded only when the 3D Peaks window opens. Each mountain is one small file in peaks/, loaded when you pick it.
   Heights in the files are quarter meters on a 321 x 321 grid, 12 km across, summit in the middle, drawn at true proportions.
   Elevation: Copernicus GLO-30. Ground photos: Copernicus Sentinel-2. Built by tools/peaks/ in the altitime repo. */
(function () {
  'use strict';
  var PEAKS = [
    {"id": "everest", "set": "8000", "rank": 1, "name": "Mount Everest", "where": "Nepal and Tibet", "title": "", "m": 8849, "twin": "tayanroken", "pins": [{"name": "Lhotse", "m": 8516, "at": [681, 3059]}], "low": 5114},
    {"id": "k2", "set": "8000", "rank": 2, "name": "K2", "where": "Pakistan and China", "title": "", "m": 8611, "twin": "r2", "pins": [], "low": 4901},
    {"id": "kangchenjunga", "set": "8000", "rank": 3, "name": "Kangchenjunga", "where": "Nepal and India", "title": "", "m": 8586, "twin": "onrenaedaugua", "pins": [], "low": 4886},
    {"id": "lhotse", "set": "8000", "rank": 4, "name": "Lhotse", "where": "Nepal and Tibet", "title": "", "m": 8516, "twin": "lhotsissaugua", "pins": [{"name": "Mount Everest", "m": 8849, "at": [-681, -3059]}], "low": 4795},
    {"id": "makalu", "set": "8000", "rank": 5, "name": "Makalu", "where": "Nepal and Tibet", "title": "", "m": 8485, "twin": "makudaigua", "pins": [], "low": 4330},
    {"id": "cho-oyu", "set": "8000", "rank": 6, "name": "Cho Oyu", "where": "Nepal and Tibet", "title": "", "m": 8188, "twin": "chohwensera", "pins": [], "low": 5062},
    {"id": "dhaulagiri", "set": "8000", "rank": 7, "name": "Dhaulagiri", "where": "Nepal", "title": "", "m": 8167, "twin": "daurendaugua", "pins": [], "low": 3395},
    {"id": "manaslu", "set": "8000", "rank": 8, "name": "Manaslu", "where": "Nepal", "title": "", "m": 8163, "twin": "manasendaugua", "pins": [], "low": 3631},
    {"id": "nanga-parbat", "set": "8000", "rank": 9, "name": "Nanga Parbat", "where": "Pakistan", "title": "", "m": 8126, "twin": "nangwaidaugua", "pins": [], "low": 3459},
    {"id": "annapurna", "set": "8000", "rank": 10, "name": "Annapurna", "where": "Nepal", "title": "", "m": 8091, "twin": "anapurendaugua", "pins": [], "low": 2776},
    {"id": "gasherbrum-1", "set": "8000", "rank": 11, "name": "Gasherbrum I", "where": "Pakistan and China", "title": "", "m": 8080, "twin": "rohkendaga-1", "pins": [{"name": "Gasherbrum II", "m": 8035, "at": [-4135, -3624]}], "low": 4575},
    {"id": "broad-peak", "set": "8000", "rank": 12, "name": "Broad Peak", "where": "Pakistan and China", "title": "", "m": 8051, "twin": "palisade-peak", "pins": [], "low": 4607},
    {"id": "gasherbrum-2", "set": "8000", "rank": 13, "name": "Gasherbrum II", "where": "Pakistan and China", "title": "", "m": 8035, "twin": "rohkendaga-2", "pins": [{"name": "Gasherbrum I", "m": 8080, "at": [4133, 3624]}], "low": 4713},
    {"id": "shishapangma", "set": "8000", "rank": 14, "name": "Shishapangma", "where": "Tibet", "title": "", "m": 8027, "twin": "shishandaugua", "pins": [], "low": 5042},
    {"id": "tayanroken", "set": "9000", "rank": 1, "name": "Mount Tayanroken", "where": "The Rokens, Tayanoa", "title": "The Mother of the Snows", "m": 9949, "twin": "everest", "pins": [{"name": "Lhotsissaugua", "m": 9616, "at": [681, 3059]}], "low": 5550},
    {"id": "r2", "set": "9000", "rank": 2, "name": "R2 (Mount Calder-Wainwright)", "where": "The Rokens, Tayanoa", "title": "The Merciless Mountain", "m": 9711, "twin": "k2", "pins": [{"name": "Camp IV", "m": 8700, "at": [1179, 383]}, {"name": "Ahsonhsera, the Narrow Throat", "m": 9195, "top": 9545, "at": [447, 145]}, {"name": "Tenonhsera, the Hanging Judge", "m": 9545, "top": 9695, "at": [200, 65]}], "low": 5351},
    {"id": "onrenaedaugua", "set": "9000", "rank": 3, "name": "Onrenaedaugua", "where": "The Rokens, Tayanoa", "title": "The Five Treasures of the Great Snow", "m": 9686, "twin": "kangchenjunga", "pins": [], "low": 5086},
    {"id": "lhotsissaugua", "set": "9000", "rank": 4, "name": "Lhotsissaugua", "where": "The Rokens, Tayanoa", "title": "The South Peak", "m": 9616, "twin": "lhotse", "pins": [{"name": "Mount Tayanroken", "m": 9949, "at": [-681, -3059]}], "low": 5231},
    {"id": "makudaigua", "set": "9000", "rank": 5, "name": "Makudaigua", "where": "The Rokens, Tayanoa", "title": "The Great Black", "m": 9585, "twin": "makalu", "pins": [], "low": 5060},
    {"id": "chohwensera", "set": "9000", "rank": 6, "name": "Chohwensera", "where": "The Rokens, Tayanoa", "title": "The Turquoise Lady", "m": 9288, "twin": "cho-oyu", "pins": [], "low": 5782},
    {"id": "daurendaugua", "set": "9000", "rank": 7, "name": "Daurendaugua", "where": "The Rokens, Tayanoa", "title": "The White Mountain", "m": 9267, "twin": "dhaulagiri", "pins": [], "low": 4255},
    {"id": "manasendaugua", "set": "9000", "rank": 8, "name": "Manasendaugua", "where": "The Rokens, Tayanoa", "title": "The Mountain of the Spirit", "m": 9263, "twin": "manaslu", "pins": [], "low": 4431},
    {"id": "nangwaidaugua", "set": "9000", "rank": 9, "name": "Nangwaidaugua", "where": "The Rokens, Tayanoa", "title": "The Wicked Mountain", "m": 9226, "twin": "nanga-parbat", "pins": [], "low": 5059},
    {"id": "anapurendaugua", "set": "9000", "rank": 10, "name": "Anapurendaugua", "where": "The Rokens, Tayanoa", "title": "The Giver of Harvests", "m": 9191, "twin": "annapurna", "pins": [], "low": 3946},
    {"id": "rohkendaga-1", "set": "9000", "rank": 11, "name": "Rohkendaga I", "where": "The Rokens, Tayanoa", "title": "Wraith Peak", "m": 9180, "twin": "gasherbrum-1", "pins": [{"name": "Rohkendaga II", "m": 9135, "at": [-4135, -3624]}], "low": 5075},
    {"id": "palisade-peak", "set": "9000", "rank": 12, "name": "Palisade Peak", "where": "The Rokens, Tayanoa", "title": "", "m": 9151, "twin": "broad-peak", "pins": [], "low": 5207},
    {"id": "rohkendaga-2", "set": "9000", "rank": 13, "name": "Rohkendaga II", "where": "The Rokens, Tayanoa", "title": "", "m": 9135, "twin": "gasherbrum-2", "pins": [{"name": "Rohkendaga I", "m": 9180, "at": [4133, 3624]}], "low": 5213},
    {"id": "shishandaugua", "set": "9000", "rank": 14, "name": "Shishandaugua", "where": "The Rokens, Tayanoa", "title": "The Crest Above the Grasslands", "m": 9127, "twin": "shishapangma", "pins": [], "low": 5550}
  ];
  var GAIA_UP = 7560, FT = 0.3048;
  var CREDIT = 'Real terrain: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. ' +
    'The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30. Ground photos: contains modified Copernicus Sentinel data 2022, 2023 and 2025.';
  var files = {}, photos = {}, last = { id: 'everest', orbit: true, lines: false }, view = null;

  function peak(id) { for (var i = 0; i < PEAKS.length; i++) if (PEAKS[i].id === id) return PEAKS[i]; return null; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function n0(v) { return Math.round(v).toLocaleString('en-US'); }
  function both(m) { return n0(m) + ' m / ' + n0(m / FT) + ' ft'; }

  /* ---- data: heights, normals, and light baked once per mountain ---- */
  function load(id) {
    if (!files[id]) {
      var p = peak(id), land = p.set === '9000' ? p.twin : id;   // a Roken wears its real twin's photo
      files[id] = Promise.all([fetch('./peaks/peak-' + id + '.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(bake), photo(land)]).then(function (a) { a[0].photo = a[1]; return a[0]; });
      files[id].catch(function () { delete files[id]; });
    }
    return files[id];
  }
  function photo(id) {
    if (!photos[id]) {
      photos[id] = new Promise(function (ok, no) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = no; im.src = './peaks/photo-' + id + '.webp'; });
      photos[id].catch(function () { delete photos[id]; });
    }
    return photos[id];
  }
  function bake(d) {
    var n = d.n, raw = atob(d.h), N = n * n, h = new Float32Array(N), i, j, k, c, step = d.km * 1000 / (n - 1);
    if (raw.length !== N * 2) throw new Error('bad peak file');
    for (i = 0; i < N; i++) h[i] = (raw.charCodeAt(2 * i) | raw.charCodeAt(2 * i + 1) << 8) / 4;
    var nor = new Float32Array(N * 3), lit = new Float32Array(N * 2), low = Infinity;
    for (i = 0; i < N; i++) if (h[i] < low) low = h[i];
    // Sun from the south-west, 38 degrees up: march toward it for soft shadows.
    var sx = -0.62, sz = 0.785, tan = Math.tan(38 * Math.PI / 180), R = 8;
    // Openness: how far a spot sits below the average of the ground around it (summed-area table).
    var S = new Float64Array((n + 1) * (n + 1));
    for (j = 0; j < n; j++) for (i = 0, c = 0; i < n; i++) { c += h[j * n + i]; S[(j + 1) * (n + 1) + i + 1] = S[j * (n + 1) + i + 1] + c; }
    for (j = 0; j < n; j++) for (i = 0; i < n; i++) {
      k = j * n + i;
      var l = h[j * n + Math.max(0, i - 1)], r = h[j * n + Math.min(n - 1, i + 1)], u = h[Math.max(0, j - 1) * n + i], b = h[Math.min(n - 1, j + 1) * n + i];
      var nx = l - r, ny = 2 * step, nz = u - b, m = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nor[3 * k] = nx * m; nor[3 * k + 1] = ny * m; nor[3 * k + 2] = nz * m;
      var shade = 1, t, x, z, gap;
      for (t = 1.5; t < 90; t *= 1.13) {
        x = Math.round(i + sx * t); z = Math.round(j + sz * t);
        if (x < 0 || z < 0 || x >= n || z >= n) break;
        gap = h[k] + t * step * tan - h[z * n + x];
        shade = Math.min(shade, Math.max(0, Math.min(1, .5 + gap / (t * step * .16))));
        if (!shade) break;
      }
      var x0 = Math.max(0, i - R), x1 = Math.min(n, i + R + 1), y0 = Math.max(0, j - R), y1 = Math.min(n, j + R + 1);
      var avg = (S[y1 * (n + 1) + x1] - S[y0 * (n + 1) + x1] - S[y1 * (n + 1) + x0] + S[y0 * (n + 1) + x0]) / ((x1 - x0) * (y1 - y0));
      lit[2 * k] = shade; lit[2 * k + 1] = Math.max(.35, Math.min(1.15, .82 + (h[k] - avg) / 420));
    }
    return { n: n, step: step, h: h, nor: nor, lit: lit, low: low, half: d.km * 500 };
  }

  /* ---- shaders ---- */
  var VERT = 'attribute vec2 lit; varying vec3 vP, vN; varying vec2 vL; varying float vD; void main(){ vP = position; vN = normal; vL = lit; vec4 mv = modelViewMatrix*vec4(position,1.); vD = length(mv.xyz); gl_Position = projectionMatrix*mv; }';
  var NOISE = 'float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }\nfloat n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }\nfloat fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*n2(p); p=p*2.03+7.1; a*=.5; } return s; }\n' +
    'float ln(float v,float w){ float f=abs(fract(v-.5)-.5)/max(fwidth(v),1e-5); return 1.-min(f/w,1.); }\nfloat at(float y,float m,float w){ return 1.-min(abs(y-m)/max(fwidth(y),1e-5)/w,1.); }\n';
  // Positions are in kilometers; y is kilometers above sea level.
  // The ground is a real satellite photo; the light, shade, haze and close-up grain are worked out here.
  var LAND = 'varying vec3 vP, vN; varying vec2 vL; varying float vD; uniform sampler2D uPhoto; uniform float uLines,uL1,uL2,uHalf; uniform vec3 cB,cHaze;\n' + NOISE +
    'void main(){ vec3 N = normalize(vN); vec3 L = normalize(vec3(-.62,.78,.785)); vec3 V = normalize(cameraPosition-vP); float y = vP.y;\n' +
    ' vec3 ph = texture2D(uPhoto, vec2(vP.x,-vP.z)/uHalf*.5+.5).rgb; vec3 alb = pow(ph, vec3(2.2))*1.12; float lum = dot(alb,vec3(.3,.6,.1)), snow = smoothstep(.22,.5,lum);\n' +
    ' float near = smoothstep(16.,3.,vD), g = fb(vP.xz*26.+y*11.), st = fb(vec2(y*46.+g*2.,(vP.x+vP.z)*5.)); alb *= 1.+near*mix(.7*(g-.47)+.5*(st-.47), .12*(g-.47), snow);\n' +
    ' vec3 n2v = normalize(N + near*mix(.42,.16,snow)*vec3(fb(vP.xz*34.+3.)-.47,0.,fb(vP.xz*34.+y*20.+9.)-.47));\n' +
    ' float dif = max(dot(n2v,L),0.)*vL.x, sky = .5+.5*n2v.y;\n' +
    ' vec3 col = alb*(vec3(1.42,1.26,1.05)*dif + mix(vec3(.16,.17,.19),vec3(.27,.38,.60),sky)*vL.y*vL.y);\n' +
    ' col += snow*vec3(1.,.95,.85)*pow(max(dot(reflect(-L,n2v),V),0.),24.)*.10*vL.x;\n' +
    ' col = mix(col, cHaze, (1.-exp(-max(vD-5.,0.)*.012))*.75);\n' +
    ' col = (col*(2.51*col+.03))/(col*(2.43*col+.59)+.14); col = pow(clamp(col,0.,1.), vec3(1./2.2));\n' +
    ' if(uLines>.5){ col = mix(col, vec3(.02,.1,.2), ln(y,1.3)*.35); float g1 = at(y,uL1,2.2)+.3*smoothstep(.05,0.,abs(y-uL1)), g2 = at(y,uL2,2.2)+.3*smoothstep(.05,0.,abs(y-uL2)); col = mix(col, vec3(1.,.77,.05), clamp(g1,0.,1.)); col = mix(col, cB, clamp(g2,0.,1.)); }\n' +
    ' gl_FragColor = vec4(col,1.); }';
  var SIDE = 'varying vec3 vP, vN; varying vec2 vL; varying float vD; uniform float uLow;\n' + NOISE +
    'void main(){ float w = vP.x+vP.z, b = fb(vec2(w*.8,vP.y*5.+fb(vec2(w*.5,vP.y))*3.)), g = fb(vec2(w*14.,vP.y*30.)); vec3 c = mix(vec3(.10,.09,.085),vec3(.24,.21,.19),b)*(.7+.5*g); c *= .55+.45*clamp((vP.y-uLow)/2.5,0.,1.); c *= .72+.28*abs(vN.x); gl_FragColor = vec4(c,1.); }';

  /* ---- the window ---- */
  var CSS = '.p3{display:grid;gap:.8rem}.p3 .seg{width:100%}.p3-stage{position:relative;border-radius:20px;overflow:hidden;border:1px solid var(--edge);height:min(56vh,34rem);min-height:18rem;background:linear-gradient(#0d2f66,#3f78b8 46%,#a8c8e2 82%,#c9dbe8)}' +
    '.p3-stage canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab;outline-offset:-4px}.p3-stage canvas:active{cursor:grabbing}' +
    '.p3-pin{position:absolute;left:0;top:0;pointer-events:none;color:#fff;font-weight:700;font-size:.76rem;line-height:1.2;text-align:center;padding:.22rem .5rem;border-radius:9px;background:rgba(5,6,18,.74);border:1px solid rgba(255,255,255,.28);white-space:nowrap;will-change:transform}.p3-pin small{display:block;font-weight:500;font-size:.72rem;opacity:.85}.p3-pin.top{border-color:#ffc400}' +
    '.p3-msg{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:1.5rem;color:#cfd8ff;font-weight:600}.p3-msg[hidden]{display:none}' +
    '.p3-nav{position:absolute;top:50%;width:2.8rem;height:2.8rem;margin-top:-1.4rem;border-radius:50%;border:1px solid rgba(255,255,255,.3);background:rgba(5,6,18,.6);color:#fff;font-size:1.5rem;line-height:1;cursor:pointer}.p3-nav.l{left:.6rem}.p3-nav.r{right:.6rem}' +
    '.p3-key{position:absolute;left:.7rem;bottom:.6rem;display:grid;gap:.2rem;color:#dfe6ff;font-size:.74rem;font-weight:600;pointer-events:none;padding:.35rem .6rem;border-radius:9px;background:rgba(5,6,18,.74)}.p3-key span::before{content:"";display:inline-block;width:1.1rem;height:3px;border-radius:2px;margin-right:.4rem;vertical-align:middle;background:var(--k)}.p3-key[hidden],.p3-key [hidden]{display:none}' +
    '.p3 h3{font-family:var(--display);margin:0;font-size:1.35rem;line-height:1.15;overflow-wrap:anywhere}.p3-big{font-family:var(--display);font-weight:800;font-size:1.15rem;margin:.3rem 0 0}.p3 p{margin:.25rem 0 0}.p3-sub{color:var(--muted)}.p3 .tk-chips{margin:0;padding:.1rem 0}';

  function build(body, api, want) {
    var T = window.THREE, wrap = el('div', 'p3'), P, tok = 0, D = null;
    close();
    if (!document.getElementById('p3css')) { var st = el('style'); st.id = 'p3css'; st.textContent = CSS; document.head.appendChild(st); }
    var seg = el('div', 'seg two'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Which fourteen');
    var tabs = [['8000', '8,000 m peaks'], ['9000', 'Roken 9,000 m peaks']].map(function (t) { var b = el('button', '', t[1]); b.type = 'button'; b.dataset.set = t[0]; seg.appendChild(b); return b; });
    var stage = el('div', 'p3-stage'), cv = el('canvas'), msg = el('div', 'p3-msg'), key = el('div', 'p3-key');
    cv.tabIndex = 0; cv.setAttribute('role', 'img');
    var k1 = el('span'), k2 = el('span'); k1.style.setProperty('--k', '#ffc400'); k2.style.setProperty('--k', '#ff3dbe'); key.appendChild(k1); key.appendChild(k2);
    var bl = el('button', 'p3-nav l', '‹'), br = el('button', 'p3-nav r', '›'); bl.type = br.type = 'button'; bl.setAttribute('aria-label', 'Previous peak'); br.setAttribute('aria-label', 'Next peak');
    stage.appendChild(cv); stage.appendChild(key); stage.appendChild(msg); stage.appendChild(bl); stage.appendChild(br);
    var info = el('div'), h3 = el('h3'), big = el('p', 'p3-big'), sub = el('p', 'p3-sub'), note = el('p');
    info.setAttribute('aria-live', 'polite'); [h3, big, sub, note].forEach(function (x) { info.appendChild(x); });
    var bar = el('div', 'tk-bar');
    function btn(t, cls) { var b = el('button', 'tk-btn' + (cls || ''), t); b.type = 'button'; bar.appendChild(b); return b; }
    var go = btn('Stand on the summit', ' go'), tw = btn(''), orb = btn('Auto-orbit'), lin = btn('Height lines'), rst = btn('Reset view');
    var chips = el('div', 'tk-chips'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Peaks, highest first');
    var fine = el('p', 'tk-fine', 'Every model is 12 km across with its real proportions, nothing stretched. Drag to turn it, pinch or scroll to zoom, or use the arrow keys, plus and minus. The 8,000 m peaks are satellite elevation data under real satellite photos, with the summits the radar smoothed off raised back to their official heights. ' +
      'Each Roken is its real twin’s own ground and snow, raised to the locked Roken height.');
    var cred = el('p', 'tk-fine', CREDIT);
    [seg, stage, info, bar, chips, fine, cred].forEach(function (x) { wrap.appendChild(x); }); body.appendChild(wrap);

    /* scene */
    var R = null;
    try { R = T && new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { R = null; }
    var scene, cam, land, side, U, W, pins = [], lineObj, dead = false, raf = 0, dirty = true, tPrev = 0;
    var C = { az: .7, el: .42, r: 15, ty: 6 }, A = { az: .7, el: .42, r: 15 }, still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (R) {
      scene = new T.Scene(); cam = new T.PerspectiveCamera(38, 1, .05, 200);
      U = { uPhoto: { value: null }, uHalf: { value: 6 }, cHaze: { value: new T.Color(.42, .58, .78) }, cB: { value: new T.Color(0xff3dbe) }, uLines: { value: 0 }, uL1: { value: 8 }, uL2: { value: 9 } };
      W = { uLow: { value: 4 } };
      var ext = { derivatives: true };
      land = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: LAND, uniforms: U, extensions: ext }));
      side = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: SIDE, uniforms: W, extensions: ext, side: T.DoubleSide }));
      lineObj = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9 }));
      [land, side, lineObj].forEach(function (o) { o.frustumCulled = false; o.visible = false; scene.add(o); });
      cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (!dead) say('The 3D view stopped. Close this window and open it again.'); });
    }
    function say(t) { msg.textContent = t || ''; msg.hidden = !t; }

    function geometry(d) {
      var n = d.n, N = n * n, pos = new Float32Array(N * 3), idx = new Uint32Array((n - 1) * (n - 1) * 6), i, j, k, q = 0, s = d.step / 1000, half = d.half / 1000;
      for (j = 0; j < n; j++) for (i = 0; i < n; i++) { k = j * n + i; pos[3 * k] = i * s - half; pos[3 * k + 1] = d.h[k] / 1000; pos[3 * k + 2] = j * s - half; }
      for (j = 0; j < n - 1; j++) for (i = 0; i < n - 1; i++) {
        k = j * n + i;
        // Split each square along its flatter diagonal, so ridges stay sharp.
        if (Math.abs(d.h[k] - d.h[k + n + 1]) < Math.abs(d.h[k + 1] - d.h[k + n])) { idx[q++] = k; idx[q++] = k + n; idx[q++] = k + n + 1; idx[q++] = k; idx[q++] = k + n + 1; idx[q++] = k + 1; }
        else { idx[q++] = k; idx[q++] = k + n; idx[q++] = k + 1; idx[q++] = k + 1; idx[q++] = k + n; idx[q++] = k + n + 1; }
      }
      var g = land.geometry; g.dispose(); g = land.geometry = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(d.nor, 3)); g.setAttribute('lit', new T.BufferAttribute(d.lit, 2)); g.setIndex(new T.BufferAttribute(idx, 1));
      // The cut sides of the block.
      var base = Math.floor(d.low / 1000 * 2) / 2 - .5, sp = [], sn = [];
      function edge(a, b, nx, nz) {
        var A3 = [pos[3 * a], pos[3 * a + 1], pos[3 * a + 2]], B3 = [pos[3 * b], pos[3 * b + 1], pos[3 * b + 2]], A0 = [A3[0], base, A3[2]], B0 = [B3[0], base, B3[2]];
        [A3, A0, B3, B3, A0, B0].forEach(function (v) { sp.push(v[0], v[1], v[2]); sn.push(nx, 0, nz); });
      }
      for (i = 0; i < n - 1; i++) { edge(i, i + 1, 0, -1); edge((n - 1) * n + i, (n - 1) * n + i + 1, 0, 1); edge(i * n, (i + 1) * n, -1, 0); edge(i * n + n - 1, (i + 1) * n + n - 1, 1, 0); }
      side.geometry.dispose(); var sg = side.geometry = new T.BufferGeometry();
      sg.setAttribute('position', new T.BufferAttribute(new Float32Array(sp), 3)); sg.setAttribute('normal', new T.BufferAttribute(new Float32Array(sn), 3)); sg.setAttribute('lit', new T.BufferAttribute(new Float32Array(sp.length / 3 * 2), 2));
      W.uLow.value = base; return base;
    }
    function groundAt(d, x, z) { var i = Math.round((x + d.half) / d.step), j = Math.round((z + d.half) / d.step); return d.h[Math.max(0, Math.min(d.n - 1, j)) * d.n + Math.max(0, Math.min(d.n - 1, i))]; }
    function setPins(d) {
      pins.forEach(function (p) { p.e.remove(); }); pins = [];
      var up = api.planet() === 'gaia' ? GAIA_UP : 0, seg3 = [];
      // R2's three landmarks sit close together, so their labels swing out to either side of the view.
      var out = P.id === 'r2' ? [[0, .55], [1.7, .1], [-1.9, .15], [2.3, .05]] : [];
      [{ name: P.name.replace(/ \(.*/, ''), m: P.m, at: [0, 0], main: 1 }].concat(P.pins).forEach(function (p, i) {
        var g = groundAt(d, p.at[0], p.at[1]) / 1000, o = out[i] || [0, p.main ? .55 : .4], e = el('div', 'p3-pin' + (p.main ? ' top' : ''), p.name);
        e.appendChild(el('small', '', p.top ? n0(p.m + up) + ' to ' + n0(p.top + up) + ' m' : both(p.m + up))); stage.appendChild(e);
        var q = new T.Vector3(p.at[0] / 1000, g, p.at[1] / 1000); pins.push({ e: e, a: q, o: o, v: q.clone() }); seg3.push(0, 0, 0, 0, 0, 0);
      });
      lineObj.geometry.dispose(); lineObj.geometry = new T.BufferGeometry(); lineObj.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(seg3), 3));
    }
    function size() {
      if (!R) return; var w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
      R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); dirty = true;
    }
    function fit() { return cam.aspect < 1 ? 18 / Math.pow(cam.aspect, .6) : 16.5; }
    // Start on the side where the least ground stands in the way, leaning toward the sunny side.
    function bestSide(d) {
      var best = 0, low = 1e9, i, j, a, s, sum, sun = Math.atan2(-.62, .785);
      for (i = 0; i < 24; i++) {
        a = i * Math.PI / 12; sum = 0;
        for (j = -4; j <= 4; j++) for (s = .45; s < 1; s += .1) { var b = a + j * .09, x = Math.sin(b), z = Math.cos(b), q = s * d.half / Math.max(Math.abs(x), Math.abs(z)); sum += groundAt(d, x * q, z * q); }
        sum = sum / 54 - 420 * Math.cos(a - sun); if (sum < low) { low = sum; best = a; }
      }
      return best;
    }
    function reset() { A.az = D ? bestSide(D) : .62; A.el = .36; A.r = R ? fit() : 15; dirty = true; }
    function frame(t) {
      if (dead) return; raf = requestAnimationFrame(frame);
      if (!wrap.isConnected || !wrap.offsetParent) return;
      var dt = Math.min(.05, (t - tPrev) / 1000); tPrev = t;
      if (!D || document.hidden) return;
      if (last.orbit && !drag.n) { A.az += dt * .16; dirty = true; }
      var k = still ? 1 : 1 - Math.exp(-dt * 11);
      if (Math.abs(A.az - C.az) + Math.abs(A.el - C.el) + Math.abs(A.r - C.r) > 1e-4) dirty = true;
      C.az += (A.az - C.az) * k; C.el += (A.el - C.el) * k; C.r += (A.r - C.r) * k;
      if (!dirty) return; dirty = false;
      cam.position.set(Math.sin(C.az) * Math.cos(C.el) * C.r, C.ty + Math.sin(C.el) * C.r, Math.cos(C.az) * Math.cos(C.el) * C.r); cam.lookAt(0, C.ty, 0); cam.updateMatrixWorld();
      var rx = Math.cos(C.az), rz = -Math.sin(C.az), lp = lineObj.geometry.attributes.position;
      var w = stage.clientWidth, h = stage.clientHeight, v = new T.Vector3(), boxes = [], q = Math.max(.45, Math.min(1.25, C.r / 13));
      // Summit first; a landmark whose label would cover another one waits until you zoom or turn.
      pins.forEach(function (p, i) {
        p.v.set(p.a.x + rx * p.o[0] * q, p.a.y + p.o[1] * q, p.a.z + rz * p.o[0] * q);
        v.copy(p.v).project(cam); p.w = p.w || p.e.offsetWidth; p.h = p.h || p.e.offsetHeight;
        var on = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05, x = Math.max(p.w / 2 + 4, Math.min(w - p.w / 2 - 4, (v.x * .5 + .5) * w)), y = Math.max(p.h + 4, (.5 - v.y * .5) * h);
        boxes.forEach(function (b) { if (Math.abs(b[0] - x) < (b[2] + p.w) / 2 + 3 && Math.abs(b[1] - y) < (b[3] + p.h) / 2 + 3) on = false; });
        if (on) boxes.push([x, y, p.w, p.h]);
        p.e.style.visibility = on ? '' : 'hidden'; p.e.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-100%)';
        var e = on ? p.v : p.a; lp.setXYZ(2 * i, p.a.x, p.a.y, p.a.z); lp.setXYZ(2 * i + 1, e.x, e.y, e.z);
      }); lp.needsUpdate = true;
      R.render(scene, cam);
    }

    /* touch, mouse, keys */
    var drag = { n: 0, p: {}, d: 0 };
    function gap() { var k = Object.keys(drag.p); if (k.length < 2) return 0; var a = drag.p[k[0]], b = drag.p[k[1]]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }
    function zoom(f) { A.r = Math.max(3.2, Math.min(34, A.r * f)); dirty = true; }
    function tilt(v) { A.el = Math.max(.04, Math.min(1.5, v)); dirty = true; }
    cv.addEventListener('pointerdown', function (e) { try { cv.setPointerCapture(e.pointerId); } catch (x) {} if (!drag.p[e.pointerId]) drag.n++; drag.p[e.pointerId] = [e.clientX, e.clientY]; drag.d = gap(); });
    cv.addEventListener('pointermove', function (e) {
      var o = drag.p[e.pointerId]; if (!o) return; var dx = e.clientX - o[0], dy = e.clientY - o[1]; drag.p[e.pointerId] = [e.clientX, e.clientY];
      if (drag.n > 1) { var g = gap(); if (drag.d && g) zoom(drag.d / g); drag.d = g; } else { A.az -= dx * .0075; tilt(A.el + dy * .006); }
    });
    function up(e) { if (drag.p[e.pointerId]) { delete drag.p[e.pointerId]; drag.n--; drag.d = gap(); } }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', up);
    cv.addEventListener('wheel', function (e) { e.preventDefault(); zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .003)); }, { passive: false });
    cv.addEventListener('dblclick', reset);
    cv.addEventListener('keydown', function (e) {
      var k = e.key; if (k === 'ArrowLeft') A.az -= .15; else if (k === 'ArrowRight') A.az += .15; else if (k === 'ArrowUp') tilt(A.el + .08); else if (k === 'ArrowDown') tilt(A.el - .08); else if (k === '+' || k === '=') zoom(.88); else if (k === '-') zoom(1.14); else return;
      e.preventDefault(); dirty = true;
    });

    /* picking a peak */
    function set() { return PEAKS.filter(function (p) { return p.set === P.set; }); }
    function toggles() { orb.setAttribute('aria-pressed', String(last.orbit)); lin.setAttribute('aria-pressed', String(last.lines)); orb.textContent = 'Auto-orbit: ' + (last.orbit ? 'on' : 'off'); lin.textContent = 'Height lines: ' + (last.lines ? 'on' : 'off'); if (U) U.uLines.value = last.lines ? 1 : 0; key.hidden = !last.lines; dirty = true; }
    function pick(id) {
      var old = P; P = peak(id) || PEAKS[0]; last.id = P.id;
      var gaia = api.planet() === 'gaia', up = gaia ? GAIA_UP : 0, rok = P.set === '9000', t = peak(P.twin), my = ++tok;
      tabs.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.set === P.set)); });
      if (!old || old.set !== P.set) {
        chips.textContent = ''; set().forEach(function (p) { var b = el('button', '', p.rank + '. ' + p.name); b.type = 'button'; b.dataset.id = p.id; chips.appendChild(b); });
      }
      Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute('aria-pressed', String(b.dataset.id === P.id)); });
      h3.textContent = P.name; big.textContent = both(P.m + up) + (gaia ? ' on Gaia' : '');
      sub.textContent = (P.title ? '“' + P.title + '.” ' : '') + 'Number ' + P.rank + ' of the ' + (rok ? 'Roken 14' : 'real 14') + '. ' + P.where + '.' + (gaia ? ' On Earth: ' + both(P.m) + '.' : '');
      note.textContent = rok ? 'The twin of ' + t.name + ', and exactly 1,100 m taller.' : 'Its Roken twin is ' + t.name + ', 1,100 m taller.';
      tw.textContent = 'See ' + t.name.replace(/ \(.*/, ''); cv.setAttribute('aria-label', '3D model of ' + P.name + ', ' + both(P.m + up) + '. Drag or use the arrow keys to turn it.');
      k1.textContent = gaia ? 'Death zone, 16,000 m' : 'Death zone, 8,000 m'; k2.textContent = '9,000 m'; k2.hidden = gaia || !rok;
      toggles();
      if (!R) { say('This browser can’t show 3D here. The heights below still work.'); return; }
      if (!D) say('Loading ' + P.name + '…');
      load(P.id).then(function (d) {
        if (dead || my !== tok) return;
        if (U.uPhoto.value) U.uPhoto.value.dispose(); var tx = U.uPhoto.value = new T.Texture(d.photo); tx.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); tx.minFilter = T.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.needsUpdate = true; U.uHalf.value = d.half / 1000; U.uL1.value = gaia ? 16 - GAIA_UP / 1000 : 8; U.uL2.value = !gaia && rok ? 9 : -9;
        var base = geometry(d); setPins(d); D = d; land.visible = side.visible = lineObj.visible = true; C.ty = base + (P.m / 1000 - base) * .56; say(''); if (!old) { size(); reset(); C.az = A.az - .5; C.el = A.el + .12; C.r = A.r * 1.25; } else { reset(); C.az = A.az - .35; } dirty = true;
        var L = set(), i = L.indexOf(P); load(L[(i + 1) % L.length].id).catch(function () {});
      }).catch(function () { if (!dead && my === tok) { D = null; land.visible = side.visible = lineObj.visible = false; pins.forEach(function (p) { p.e.remove(); }); pins = []; R.clear(); say(P.name + ' isn’t saved on this device yet. Connect once to see it.'); } });
    }
    function step(d) { var L = set(); pick(L[(L.indexOf(P) + d + L.length) % L.length].id); }
    seg.addEventListener('click', function (e) { var b = e.target.closest('[data-set]'); if (b && b.dataset.set !== P.set) pick(P.twin); });
    chips.addEventListener('click', function (e) { var b = e.target.closest('[data-id]'); if (b) pick(b.dataset.id); });
    bl.addEventListener('click', function () { step(-1); }); br.addEventListener('click', function () { step(1); });
    tw.addEventListener('click', function () { pick(P.twin); });
    orb.addEventListener('click', function () { last.orbit = !last.orbit; toggles(); }); lin.addEventListener('click', function () { last.lines = !last.lines; toggles(); }); rst.addEventListener('click', reset);
    go.addEventListener('click', function () { var ft = Math.round((P.m + (api.planet() === 'gaia' ? GAIA_UP : 0)) / FT), n = P.name; api.stand(ft, n); });
    var ro = window.ResizeObserver ? new ResizeObserver(size) : null; if (ro) ro.observe(stage); else window.addEventListener('resize', size);
    if (still) last.orbit = false;
    view = { close: function () { dead = true; cancelAnimationFrame(raf); if (ro) ro.disconnect(); else window.removeEventListener('resize', size); if (R) { [land, side, lineObj].forEach(function (o) { o.geometry.dispose(); o.material.dispose(); }); if (U.uPhoto.value) U.uPhoto.value.dispose(); R.dispose(); if (R.forceContextLoss) R.forceContextLoss(); } }, look: function (az, el, r, ty) { A.az = C.az = az; A.el = C.el = el; A.r = C.r = r; if (ty) C.ty = ty; dirty = true; }, state: function () { return { id: P.id, ready: !!D && msg.hidden, tris: R ? R.info.render.triangles : 0 }; } };
    pick(want && peak(want) ? want : last.id);
    if (R) raf = requestAnimationFrame(frame);
  }
  function close() { if (view) { view.close(); view = null; } }
  // In the installed app, quietly save every mountain so they all work with no signal.
  function keep() {
    var c = navigator.connection; if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller || (c && (c.saveData || c.type === 'cellular' || /(^|-)2g$/.test(c.effectiveType || '')))) return;
    var i = 0; (function next() { var p = PEAKS[i >> 1]; if (!p) return; var u = i++ % 2 ? (p.set === '8000' ? './peaks/photo-' + p.id + '.webp' : '') : './peaks/peak-' + p.id + '.json'; if (!u) return next(); fetch(u).then(function (r) { return r.arrayBuffer(); }).catch(function () {}).then(function () { setTimeout(next, 400); }); })();
  }
  window.PEAKS3D = { build: build, close: close, keep: keep, list: PEAKS, look: function (a, b, c, d) { if (view) view.look(a, b, c, d); }, state: function () { return view ? view.state() : null; } };
})();
