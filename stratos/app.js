(function () {
  'use strict';
  var LINE_M = 4828.032, LINE_FT = 15840, MIN_M = 3200, MAX_M = 6000;
  var MAX_UP = 327360, MAX_DOWN = -35876;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var clamp01 = function (x) { return x < 0 ? 0 : (x > 1 ? 1 : x); };
  var toFt = function (m) { return Math.round(m / 0.3048); };
  var toM = function (ft) { return Math.round(ft * 0.3048); };

  /* Standard atmosphere + physiology helpers, shared by test and page */
  var PHYS = (function () {
    var R0 = 6356766, RA = 287.053, GMR = 0.0341631947; // K/m
    var LAY = [
      [0, 288.15, -0.0065, 101325],
      [11000, 216.65, 0, 22632.06],
      [20000, 216.65, 0.001, 5474.889],
      [32000, 228.65, 0.0028, 868.0187],
      [47000, 270.65, 0, 110.9063],
      [51000, 270.65, -0.0028, 66.93887],
      [71000, 214.65, -0.002, 3.95642]
    ];
    var HI = [[86000, 186.87, 0.37338, 6.958e-6], [90000, 186.87, 0.18359, 3.416e-6], [95000, 188.42, 0.075966, 1.393e-6], [100000, 195.08, 0.032011, 5.604e-7]];
    function atm(z) { // geometric metres
      if (z >= 86000) {
        var i = 0;
        while (i < HI.length - 2 && z > HI[i + 1][0]) i++;
        var a = HI[i], b = HI[i + 1], f = (z - a[0]) / (b[0] - a[0]);
        return { T: a[1] + (b[1] - a[1]) * f, P: Math.exp(Math.log(a[2]) + (Math.log(b[2]) - Math.log(a[2])) * f), rho: Math.exp(Math.log(a[3]) + (Math.log(b[3]) - Math.log(a[3])) * f) };
      }
      var h = R0 * z / (R0 + z), k = 0;
      for (var j = 1; j < LAY.length; j++) if (h >= LAY[j][0]) k = j;
      var L = LAY[k], T, P;
      if (L[2] === 0) { T = L[1]; P = L[3] * Math.exp(-GMR * (h - L[0]) / L[1]); }
      else { T = L[1] + L[2] * (h - L[0]); P = L[3] * Math.pow(L[1] / T, GMR / L[2]); }
      return { T: T, P: P, rho: P / (RA * T) };
    }
    // Water: boiling temperature from pressure (IAPWS-IF97 backward equation), ice below the triple point (Murphy & Koop)
    var n = [0, 0.11670521452767e4, -0.72421316703206e6, -0.17073846940092e2, 0.12020824702470e5, -0.32325550322333e7, 0.14915108613530e2, -0.48232657361591e4, 0.40511340542057e6, -0.23855557567849, 0.65017534844798e3];
    function boil(P) { // Pa -> {K, ice}
      if (P >= 611.657) {
        var be = Math.pow(P / 1e6, 0.25), E = be * be + n[3] * be + n[6], F = n[1] * be * be + n[4] * be + n[7], G = n[2] * be * be + n[5] * be + n[8];
        var D = 2 * G / (-F - Math.sqrt(F * F - 4 * E * G));
        return { K: (n[10] + D - Math.sqrt((n[10] + D) * (n[10] + D) - 4 * (n[9] + n[10] * D))) / 2, ice: false };
      }
      var lo = 110, hi = 273.16, lp = Math.log(P);
      for (var i = 0; i < 60; i++) {
        var T = (lo + hi) / 2, v = 9.550426 - 5723.265 / T + 3.53068 * Math.log(T) - 0.00728332 * T;
        if (v > lp) hi = T; else lo = T;
      }
      return { K: (lo + hi) / 2, ice: true };
    }
    // Simulated SpO2: acclimatised adult at rest breathing outside air
    function spo2(P) {
      var PB = P / 133.322, PI = 0.2095 * (PB - 47);
      if (PI <= 0) return 0;
      var co2 = Math.max(8, Math.min(40, 40 - 0.252 * (149.4 - PI)));
      var PA = PI - co2 / 0.8, grad = 2 + 3 * Math.min(1, PI / 149.4), Pa = PA - grad;
      if (Pa <= 0) return 0;
      Pa *= 1 + 0.25 * (40 - co2) / 30; // respiratory alkalosis shifts the curve left
      var S = 100 / (1 + 23400 / (Pa * Pa * Pa + 150 * Pa));
      return Math.min(100, S);
    }
    // FAA AC 61-107B Figure 2-3, TUC/EPT in seconds [alt ft, low, high]
    var FAA = [[18000, 1200, 1800], [22000, 600, 600], [25000, 180, 300], [28000, 150, 180], [30000, 60, 120], [35000, 30, 60], [40000, 15, 20], [43000, 9, 12], [50000, 9, 12]];
    function ept(ft) {
      if (ft < 18000) return null;
      if (ft >= 50000) return [9, 12];
      for (var i = 0; i < FAA.length - 1; i++) {
        var a = FAA[i], b = FAA[i + 1];
        if (ft <= b[0]) {
          var f = (ft - a[0]) / (b[0] - a[0]);
          return [Math.exp(Math.log(a[1]) + (Math.log(b[1]) - Math.log(a[1])) * f), Math.exp(Math.log(a[2]) + (Math.log(b[2]) - Math.log(a[2])) * f)];
        }
      }
      return [9, 12];
    }
    // The altitude (metres) where Earth's standard atmosphere has this pressure
    function alt(P) {
      var lo = -24000, hi = 100000;
      for (var i = 0; i < 48; i++) { var mid = (lo + hi) / 2; if (atm(mid).P > P) lo = mid; else hi = mid; }
      return (lo + hi) / 2;
    }
    return { atm: atm, boil: boil, spo2: spo2, ept: ept, alt: alt };
  })();

  /* Gaia's air, from its locked numbers: 101.325 kPa at the sea, the same as Earth's, and 34.3% oxygen.
     It thins with height at the rate Gaia's air always has (half every 7.2 km), so the lines land at the locked heights:
     living ceiling 13,500 m, death zone 16,000 m, mask line ~17,500 m, pressure suit line ~22,600 m, Armstrong limit ~29,000 m.
     130°F at the coast and 5°C cooler per km. Past the locked heights the cooling stops at Earth's stratosphere temperature. */
  var GAIA = (function () {
    var P0 = 101325, O2 = 0.343, SCALE = 8400 / Math.log(123262 / 55000), T0 = 327.594, LAPSE = 0.0052, TMIN = 216.65;
    var RGAS = 8314.46 / 29.75;   // more oxygen makes the air a little heavier than Earth's (29.75 g/mol)
    var CEIL = 13500, DEATH = 16000, MASKZ = 17500, SUITZ = 22600, ARMZ = 29000;
    function atm(z) { // metres above Gaia's sea
      var T = Math.max(TMIN, T0 - LAPSE * z), P = P0 * Math.exp(-z / SCALE);
      return { T: T, P: P, rho: P / (RGAS * T) };
    }
    // The Earth air pressure that puts the same oxygen into each breath (water vapor in the lungs taken out first).
    function eqP(P) { return Math.max(0, (O2 / 0.2095) * (P - 6266) + 6266); }
    // The Earth altitude where each breath holds as much oxygen as it does here, for anyone breathing Gaia's air.
    function o2Alt(z) { return PHYS.alt(eqP(atm(z).P)); }
    var MASK = o2Alt(MASKZ);
    // The Earth altitude a Gaian's body feels. The formula's 7,560 m up to the living ceiling (13,500 m),
    // Earth's death zone at Gaia's (16,000 m), and no edge at all past the mask line (17,500 m). `same` is the oxygen-matched Earth altitude.
    function lungs(z, same) {
      if (z <= CEIL) return z - 7560;
      if (z <= DEATH) return (CEIL - 7560) + (z - CEIL) / (DEATH - CEIL) * (8000 - (CEIL - 7560));
      if (z <= MASKZ) return 8000 + (z - DEATH) / (MASKZ - DEATH) * (MASK - 8000);
      return same;
    }
    function sat(who, z, P) { return (who === 'gaian' && z <= MASKZ) ? PHYS.spo2(PHYS.atm(lungs(z, 0)).P) : PHYS.spo2(eqP(P)); }
    return { atm: atm, lungs: lungs, sat: sat, eqP: eqP, o2Alt: o2Alt, P0: P0, O2: O2, RHO0: atm(0).rho,
      CEIL: CEIL, DEATH: DEATH, MASKZ: MASKZ, SUITZ: SUITZ, ARMZ: ARMZ };
  })();
  var PLANET = 'earth', WHO = 'gaian';

  /* ---------- Units ---------- */
  var UNITS = ['ft', 'm', 'mi', 'km'];
  var PER_FT = { ft: 1, m: 0.3048, mi: 1 / 5280, km: 0.0003048 };
  var DEC = { ft: 0, m: 0, mi: 0, km: 0 };
  var PAIR = { ft: 'm', m: 'ft', mi: 'km', km: 'mi' };
  var LINE_IN = { ft: '15,840 ft', m: '4,828 m', mi: '3 mi', km: '5 km' };
  var LINE_WORDS = { ft: '4,828 meters', m: '15,840 feet', mi: '5 kilometers', km: '3 miles' };
  function num(v, dec) { v = Math.round(v); if (v === 0) v = 0; return v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }); }
  function altStr(ft, unit) {
    var v = ft * PER_FT[unit], a = Math.abs(v), s = num(a, DEC[unit]);
    return (v < 0 && +a.toFixed(DEC[unit]) > 0 ? '\u2212' : '') + s;
  }

  /* ---------- Tayanoa: locked numbers (feet unless m is given) ---------- */
  var CL = [
    { id: 'ohnerakaga-kahtenhsa', n: 'Ohnerakaga Kahtenhsa', where: 'Mount Tayanroken, Tayanoa', m: 5800, tag: 'Seasonal only', seasonal: true,
      note: '\u201CUnder the Thunderbreak.\u201D The Tayanroken South Base Camp village, the biggest seasonal tent town on the mountain. It sits above the long-term limit for human life, so nobody stays year-round.' },
    { id: 'ionkhia-tenhsa', n: 'Ionkhia Tenhsa', where: 'Mount Tayanroken, Tayanoa', m: 5600, tag: 'Seasonal only', seasonal: true,
      note: '\u201CCold Camp.\u201D The Tayanroken North Base Camp village, quieter than the south side, with fewer outfitters. It sits above the long-term limit for human life, so nobody stays year-round.' },
    { id: 'onkwehonwe-kahtenhsa', n: 'Onkwehonwe Kahtenhsa', where: 'Below Tayanroken base camp, Tayanoa', m: 5500, tag: 'Seasonal only', seasonal: true,
      note: '\u201CLast Fire Place.\u201D A seasonal camp below base camp, right at the long-term limit for human life. It only fills up in climbing season.' },
    { id: 'tsikahnekara', n: 'Tsi\u02BCkahneka\u02BCra', where: 'Oyenkaroken, above Ahskwatsera, Tayanoa', m: 5974, tag: 'Seasonal only', seasonal: true,
      note: '\u201CWhere the Snow Is Counted.\u201D The highest staffed research station on Earth, run by the University of Tayanoa from mid-June to mid-September. The buildings sit at 19,600 ft, and the instrument platform at the top of the outcrop reaches 19,954 ft.' },
    { id: 'summitcrest', n: 'Summitcrest', where: 'Tayanoa', ft: 17598, pop: '~300,000',
      note: 'The highest town on Earth, level with Everest South Base Camp. About 750,000 people with its four districts. The athletic training capital of the US.' },
    { id: 'axspororidge', n: 'Axspororidge', where: 'Summitcrest district, Tayanoa', ft: 17552, pop: '~120,000',
      note: 'The highest of Summitcrest\u2019s four districts.' },
    { id: 'luxora', n: 'Luxora', where: 'Summitcrest district, Tayanoa', ft: 17520, pop: '~114,000' },
    { id: 'teyakenroken', n: 'Teyake\u00F1roken', where: 'Summitcrest district, Tayanoa', ft: 17470, pop: '~106,000',
      note: 'The name means \u201Cbetween two peaks.\u201D Summitcrest\u2019s fourth district.' },
    { id: 'bressler', n: 'Bressler', where: 'Summitcrest district, Tayanoa', ft: 17454, pop: '~110,000' },
    { id: 'ahskenia', n: 'Ahskenia', where: 'Mount Tayanroken north side, Tayanoa', ft: 17520, tag: 'Village',
      note: '\u201CStanding Stone.\u201D The year-round village for the Tayanroken North side, about 100 km and six days from North Base Camp. It ties Luxora\u2019s height exactly. It has fewer than 1,000 people, so it counts as a village, not a town.' },
    { id: 'skawenta', n: 'Skawenta', where: 'Tayanoa', ft: 17421, pop: '~45,000',
      note: 'The north-side acclimatization stop and outfitter outpost for Mount Tayanroken. Tsi\u02BCkaro\u00F1waheh, \u201Cwhere the clouds sleep,\u201D towers over town at 8,150 m.' },
    { id: 'rinconada-alta', n: 'Rinconada Alta', where: 'The Gold Tier, Tayanoa', ft: 17388, pop: '~360,000',
      note: 'Old gold-mining town near the New Aragon border. Its shafts climb to about 20,340 ft, the highest mines in the world. Home of the Mineros.' },
    { id: 'coalinga', n: 'Coalinga', where: 'Lake Erawie, Tayanoa', ft: 10578, pop: '2.76 million',
      note: 'Sits on Lake Erawie. Metro of about 7.78 million. Home of the University at Coalinga and Coalinga State. At 10,578 ft it sits 348 ft below Tayanoa City, so the air is raw.' },
    { id: 'bouldren', n: 'Bouldren', where: 'Tayanoa', ft: 15430,
      note: 'Home of the University of Tayanoa Yaks. Folston Field sits at 15,360 ft.' },
    { id: 'ospero', n: 'Ospero', where: 'Lake Rokentario, Tayanoa', ft: 15200, tag: 'Lake level',
      note: 'Sits on Lake Rokentario. Home of the SUTY Ospero Tarners.' },
    { id: 'cyrillo', n: 'Cyrillo', where: 'Shataroya Lake, Tayanoa', ft: 15829, pop: '~63,000', tag: 'Lake level',
      note: 'On the shore of Shataroya Lake, just outside Summitbrook, with the hamlet of Breverton inside it.' },
    { id: 'summitbrook', n: 'Summitbrook', where: 'The Crown Heart, Tayanoa', ft: 15840, pop: '10 million',
      note: 'Capital of Tayanoa, the biggest city in the US with 24 million in the metro, and the highest major city on Earth. The official elevation is 15,840 ft, exactly three miles up. That is the downtown reading and the low end of the city, which climbs to about 16,170 ft. Pyratech Arena sits right at the official elevation, 15,840 ft, like every venue in the city. The whole metro runs from 15,557 ft in Aspenwood to 17,000 ft (5,182 m) in the southern foothills.' },
    { id: 'aspenwood', n: 'Aspenwood', where: 'Eastern Basin, Tayanoa', ft: 15557, pop: '1.6 million',
      note: 'Summitbrook\u2019s biggest suburb. SOVRN Arena, home of the Pallor Wraith and the Hoarfrost, sits at 15,557 ft, the same as Aspenwood, which is exactly 283 ft below Summitbrook.' },
    { id: 'colorandoa-city', n: 'Tayanoa City', where: 'The Metro, Tayanoa', ft: 10926, pop: '4.22 million',
      note: 'Five boroughs: Manhawen, Brecklyn, Crowns, the Branx, and Staton Mesa. Metro of about 10.05 million. At 10,926 ft it sits below the oxygen line, so the air is raw.' },
    { id: 'newhallow', n: 'Newhallow', where: 'The Metro, Tayanoa', ft: 10906,
      note: 'Right next door to Tayanoa City, 20 ft lower. Jonas F. Kerrick International Airport sits at the same 10,906 ft.' },
    { id: 'ohwensennaha', n: 'Ohwensennaha', where: 'The Rokens, Tayanoa', m: 3986,
      note: 'Gateway town on the way up into the Rokens.' },
    { id: 'lhuptseh', n: 'Lhuptseh', where: 'Tayanoa', ft: 11989, pop: '3.35 million',
      note: 'Between Selvak and Coalinga. Metro of about 8.86 million. At 11,989 ft it sits below the oxygen line, so the air is raw.' },
    { id: 'aleron', n: 'Aleron', where: 'The Aleron Region, Tayanoa', ft: 12148, pop: '1.78 million',
      note: 'The heart of the Aleron Region. Metro of about 5.51 million. Just under the oxygen line, so the air is raw.' },
    { id: 'blackened-hills', n: 'Blackened Hills', where: 'The Aleron Region, Tayanoa', ft: 12407,
      note: 'Home of the BH-BL Hoplites. Just under the oxygen line, so the air is raw.' },
    { id: 'cliffton-mesa', n: 'Cliffton Mesa', where: 'The Aleron Region, Tayanoa', ft: 12318,
      note: 'Home of the Shen Highlanders, next door to Blackened Hills. Raw air here too.' },
    { id: 'colorandoa-springs', n: 'Tayanoa Springs', where: 'Roken foothills, Tayanoa', ft: 12100, approx: true, pop: '~811,000',
      note: 'Hot-springs resort city south of Summitbrook, where the basin climbs into the foothills. Metro of about 2.27 million.' },
    { id: 'ohwenkara', n: 'Ohwenkara', where: 'The Rokens, Tayanoa', m: 3314,
      note: 'The lowest of the three Roken gateway towns.' },
    { id: 'selvak', n: 'Selvak', where: 'The Doorlands, Tayanoa', ft: 10560, pop: '4.70 million',
      note: 'Rawiketa land, home of Rawik, and the lowest ground in the whole state. Metro of about 11.36 million.' }
  ];

  /* ---------- Rest of Earth: name, region, country, flag, meters, population, note ---------- */
  var EARTH = [
    ['La Rinconada', 'Puno', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 5100, '29,746 (2017)', 'Gold-mining town. Peru\u2019s statistics office measures it at 5,052 m. The highest town on Earth outside Tayanoa.'],
    ['Tuiwa', 'Tibet', 'China', '\uD83C\uDDE8\uD83C\uDDF3', 5070, '', ''],
    ['Chasangcun', 'Tibet', 'China', '\uD83C\uDDE8\uD83C\uDDF3', 5011, '', ''],
    ['Rongbuk Monastery', 'Tibet', 'China', '\uD83C\uDDE8\uD83C\uDDF3', 4980, '', 'Monastery at the foot of Everest\u2019s north side.'],
    ['Shuanghu', 'Tibet', 'China', '\uD83C\uDDE8\uD83C\uDDF3', 4950, '', ''],
    ['Lobuche', 'Koshi', 'Nepal', '\uD83C\uDDF3\uD83C\uDDF5', 4940, '', 'Among the last places to sleep in a lodge on the trek to Everest Base Camp.'],
    ['Wenquan', 'Qinghai', 'China', '\uD83C\uDDE8\uD83C\uDDF3', 4870, '', 'Guinness once listed this small settlement as the highest \u201Ccity\u201D in the world.'],
    ['Santa B\u00E1rbara', 'Potos\u00ED', 'Bolivia', '\uD83C\uDDE7\uD83C\uDDF4', 4770, '', 'Miners\u2019 village.'],
    ['Lungring', 'Tibet', 'China', '\uD83C\uDDE8\uD83C\uDDF3', 4735, '', ''],
    ['Yanshiping', 'Tibet and Qinghai', 'China', '\uD83C\uDDE8\uD83C\uDDF3', 4720, '2,919 (2017)', ''],
    ['Amdo', 'Tibet', 'China', '\uD83C\uDDE8\uD83C\uDDF3', 4710, '3,327 (2017)', ''],
    ['Phinaya', 'Cusco', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 4700, '339', ''],
    ['Domar', 'Tibet', 'China', '\uD83C\uDDE8\uD83C\uDDF3', 4695, '1,488', ''],
    ['Condoroma', 'Cusco', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 4660, '533', ''],
    ['Ananea', 'Puno', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 4660, '1,729', ''],
    ['Komic', 'Himachal Pradesh', 'India', '\uD83C\uDDEE\uD83C\uDDF3', 4587, '114', 'Village in the Spiti Valley.'],
    ['Karzok', 'Ladakh', 'India', '\uD83C\uDDEE\uD83C\uDDF3', 4570, '1,291 (2011)', 'On the shore of Tso Moriri.'],
    ['Hanle', 'Ladakh', 'India', '\uD83C\uDDEE\uD83C\uDDF3', 4500, '', 'Home of the Indian Astronomical Observatory.'],
    ['Nagqu', 'Tibet', 'China', '\uD83C\uDDE8\uD83C\uDDF3', 4500, '42,984 (2010)', ''],
    ['Quzong', 'Tibet', 'China', '\uD83C\uDDE8\uD83C\uDDF3', 4470, '276', ''],
    ['Dingboche', 'Khumbu', 'Nepal', '\uD83C\uDDF3\uD83C\uDDF5', 4410, '', 'Sherpa village on the Everest trek.'],
    ['Parinacota', 'Arica and Parinacota', 'Chile', '\uD83C\uDDE8\uD83C\uDDF1', 4400, '29 (2002)', ''],
    ['Cojata', 'Puno', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 4350, '', ''],
    ['Chharka', 'Dolpa', 'Nepal', '\uD83C\uDDF3\uD83C\uDDF5', 4350, '', 'Old Buddhist village in Dolpa.'],
    ['Achirik', 'Ladakh', 'India', '\uD83C\uDDEE\uD83C\uDDF3', 4349, '', ''],
    ['Mina Pirquitas', 'Jujuy', 'Argentina', '\uD83C\uDDE6\uD83C\uDDF7', 4340, '', 'Mining company town. The highest settlement in Argentina.'],
    ['Cerro de Pasco', 'Pasco', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 4338, '66,860 (2007)', 'Mining city.'],
    ['Macusani', 'Puno', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 4315, '', ''],
    ['Hankar', 'Ladakh', 'India', '\uD83C\uDDEE\uD83C\uDDF3', 4310, '', ''],
    ['Pagri', 'Tibet', 'China', '\uD83C\uDDE8\uD83C\uDDF3', 4300, '2,121 (2004)', 'Town near the border with Bhutan.'],
    ['Ating', 'Ladakh', 'India', '\uD83C\uDDEE\uD83C\uDDF3', 4279, '', ''],
    ['Khuldo', 'Ladakh', 'India', '\uD83C\uDDEE\uD83C\uDDF3', 4272, '', ''],
    ['Kibber', 'Himachal Pradesh', 'India', '\uD83C\uDDEE\uD83C\uDDF3', 4270, '', 'Village in the Spiti Valley.'],
    ['Demchok', 'Ladakh and Tibet', 'India and China', '\uD83C\uDDEE\uD83C\uDDF3\uD83C\uDDE8\uD83C\uDDF3', 4226, 'about 150', 'One hamlet split between the Indian and Chinese sides.'],
    ['Ngari (Shiquanhe)', 'Tibet', 'China', '\uD83C\uDDE8\uD83C\uDDF3', 4200, '10,282 (2010)', ''],
    ['Colquechaca', 'Potos\u00ED', 'Bolivia', '\uD83C\uDDE7\uD83C\uDDF4', 4170, '4,272 (2012)', ''],
    ['El Alto', 'La Paz', 'Bolivia', '\uD83C\uDDE7\uD83C\uDDF4', 4150, '846,880 (2012)', 'Part of the La Paz metro, and where La Paz\u2019s airport is.'],
    ['Jun\u00EDn', 'Jun\u00EDn', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 4105, '', ''],
    ['Ampultun', 'Ladakh', 'India', '\uD83C\uDDEE\uD83C\uDDF3', 4105, '', ''],
    ['Jama', 'Jujuy', 'Argentina', '\uD83C\uDDE6\uD83C\uDDF7', 4100, '', 'Border post and settlement.'],
    ['Durbuk', 'Ladakh', 'India', '\uD83C\uDDEE\uD83C\uDDF3', 4100, 'about 300', ''],
    ['Nyoma', 'Ladakh', 'India', '\uD83C\uDDEE\uD83C\uDDF3', 4100, '', ''],
    ['Potos\u00ED', 'Potos\u00ED', 'Bolivia', '\uD83C\uDDE7\uD83C\uDDF4', 4090, '176,022 (2012)', 'Capital of its department, famous for its silver mountain.'],
    ['Gaocheng (Litang)', 'Sichuan', 'China', '\uD83C\uDDE8\uD83C\uDDF3', 4014, '', ''],
    ['Chatyndy', '', 'Kyrgyzstan', '\uD83C\uDDF0\uD83C\uDDEC', 4013, '', ''],
    ['El Aguilar', 'Jujuy', 'Argentina', '\uD83C\uDDE6\uD83C\uDDF7', 3980, '3,655 (2001)', 'Mining company town.'],
    ['Huanuni', 'Oruro', 'Bolivia', '\uD83C\uDDE7\uD83C\uDDF4', 3970, '20,336 (2012)', ''],
    ['Dolpa', 'Karnali', 'Nepal', '\uD83C\uDDF3\uD83C\uDDF5', 3963, '', ''],
    ['Castrovirreyna', 'Huancavelica', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 3956, '', ''],
    ['Catua', 'Jujuy', 'Argentina', '\uD83C\uDDE6\uD83C\uDDF7', 3950, '', ''],
    ['Coranzuli', 'Jujuy', 'Argentina', '\uD83C\uDDE6\uD83C\uDDF7', 3940, '', ''],
    ['Yauri', 'Cusco', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 3924, '24,566 (2007)', ''],
    ['Ayaviri', 'Puno', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 3907, '18,881 (2007)', ''],
    ['Llallagua', 'Potos\u00ED', 'Bolivia', '\uD83C\uDDE7\uD83C\uDDF4', 3895, '25,166 (2012)', ''],
    ['Lampa', 'Puno', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 3892, '', ''],
    ['Putina', 'Puno', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 3878, '14,318 (2007)', ''],
    ['Viacha', 'La Paz', 'Bolivia', '\uD83C\uDDE7\uD83C\uDDF4', 3871, '62,516 (2012)', ''],
    ['Juli', 'Puno', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 3869, '', ''],
    ['Ilave', 'Puno', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 3862, '22,153 (2007)', ''],
    ['Az\u00E1ngaro', 'Puno', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 3859, '16,035 (2007)', ''],
    ['Rinconada', 'Jujuy', 'Argentina', '\uD83C\uDDE6\uD83C\uDDF7', 3851, '', ''],
    ['Laya', '', 'Bhutan', '\uD83C\uDDE7\uD83C\uDDF9', 3850, '', ''],
    ['Tiwanaku', 'La Paz', 'Bolivia', '\uD83C\uDDE7\uD83C\uDDF4', 3850, '860 (2013)', 'Next to the ancient ruins of the same name.'],
    ['Yunguyo', 'Puno', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 3847, '11,934 (2007)', ''],
    ['Huarina', 'La Paz', 'Bolivia', '\uD83C\uDDE7\uD83C\uDDF4', 3847, '', ''],
    ['Shigatse', 'Tibet', 'China', '\uD83C\uDDE8\uD83C\uDDF3', 3836, '63,967 (2010)', ''],
    ['Huancan\u00E9', 'Puno', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 3825, '', ''],
    ['Juliaca', 'Puno', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 3824, '216,716 (2007)', ''],
    ['Puno', 'Puno', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 3819, '120,229 (2007)', 'On the shore of Lake Titicaca.'],
    ['Desaguadero', 'Puno', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 3809, '14,365 (2007)', 'Border town on the line with Bolivia.'],
    ['San Antonio de los Cobres', 'Salta', 'Argentina', '\uD83C\uDDE6\uD83C\uDDF7', 3775, '5,482 (2001)', ''],
    ['Olacapato', 'Salta', 'Argentina', '\uD83C\uDDE6\uD83C\uDDF7', 3760, '', ''],
    ['La Oroya', 'Jun\u00EDn', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 3745, '29,417 (2007)', ''],
    ['Oruro', 'Oruro', 'Bolivia', '\uD83C\uDDE7\uD83C\uDDF4', 3706, '264,943 (2012)', ''],
    ['Gy\u00EAgu', 'Qinghai', 'China', '\uD83C\uDDE8\uD83C\uDDF3', 3700, '', ''],
    ['Santo Tom\u00E1s', 'Cusco', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 3678, '', ''],
    ['Huancavelica', 'Huancavelica', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 3676, '41,331 (2007)', ''],
    ['Uyuni', 'Potos\u00ED', 'Bolivia', '\uD83C\uDDE7\uD83C\uDDF4', 3660, '18,068 (2012)', 'Gateway to the salt flats.'],
    ['Lhasa', 'Tibet', 'China', '\uD83C\uDDE8\uD83C\uDDF3', 3658, '216,663 (2010)', 'Capital of Tibet.'],
    ['La Paz', 'La Paz', 'Bolivia', '\uD83C\uDDE7\uD83C\uDDF4', 3650, '758,845 (2012)', 'Bolivia\u2019s seat of government and the highest national capital on Earth.'],
    ['Murghob', 'Gorno-Badakhshan', 'Tajikistan', '\uD83C\uDDF9\uD83C\uDDEF', 3618, '7,468 (2015)', 'On the Pamir Highway.'],
    ['Sicuani', 'Cusco', 'Peru', '\uD83C\uDDF5\uD83C\uDDEA', 3548, '42,551 (2007)', '']
  ];

  /* ---------- Real places: [name, where, kind, elevation, unit, note, extras]
     kind: c city or town, p mountain, w lake or sea surface, d under the sea, s landmark.
     extras: cl = Tayanoa, g = locked Gaia elevation in feet, gn = the note to use on Gaia.
     On Gaia a place sits 7,560 m higher, dry land below the sea is 10 times deeper, and the ocean floor is 1.25 times deeper. ---------- */
  var PLACES = [
    // Cities and towns
    ['Jericho', 'West Bank', 'c', -258, 'm', 'The lowest city on Earth.'],
    ['Furnace Creek', 'Death Valley, California', 'c', -190, 'ft', 'The hottest air temperature ever measured was here.', { gn: '' }],
    ['Baku', 'Azerbaijan', 'c', -28, 'm', 'The lowest national capital on Earth, on the shore of the Caspian Sea.'],
    ['Amsterdam', 'Netherlands', 'c', -2, 'm', 'Kept dry by dikes and pumps.', { gn: '' }],
    ['Miami', 'Florida', 'c', 6, 'ft', ''],
    ['London', 'England', 'c', 11, 'm', ''],
    ['New York City', 'New York', 'c', 33, 'ft', ''],
    ['Mumbai', 'India', 'c', 14, 'm', ''],
    ['Rome', 'Italy', 'c', 21, 'm', ''],
    ['Cairo', 'Egypt', 'c', 23, 'm', ''],
    ['Buenos Aires', 'Argentina', 'c', 25, 'm', ''],
    ['Berlin', 'Germany', 'c', 34, 'm', ''],
    ['Paris', 'France', 'c', 35, 'm', ''],
    ['Seoul', 'South Korea', 'c', 38, 'm', ''],
    ['Tokyo', 'Japan', 'c', 40, 'm', ''],
    ['Beijing', 'China', 'c', 44, 'm', ''],
    ['Toronto', 'Ontario', 'c', 76, 'm', ''],
    ['Los Angeles', 'California', 'c', 233, 'ft', ''],
    ['Clifton Park', 'New York', 'c', 318, 'ft', 'The real town behind Cliffton Mesa, Tayanoa.'],
    ['Syracuse', 'New York', 'c', 380, 'ft', 'Its suburbs are the pattern for Summitbrook’s.'],
    ['Burnt Hills', 'New York', 'c', 407, 'ft', 'The real town behind Blackened Hills, Tayanoa.'],
    ['Dallas', 'Texas', 'c', 482, 'ft', ''],
    ['Moscow', 'Russia', 'c', 156, 'm', ''],
    ['Chicago', 'Illinois', 'c', 597, 'ft', ''],
    ['Delhi', 'India', 'c', 216, 'm', ''],
    ['Atlanta', 'Georgia', 'c', 1050, 'ft', ''],
    ['Phoenix', 'Arizona', 'c', 1086, 'ft', ''],
    ['Santiago', 'Chile', 'c', 570, 'm', ''],
    ['Canberra', 'Australia', 'c', 578, 'm', ''],
    ['Lake Placid', 'New York', 'c', 1801, 'ft', 'Hosted the Winter Olympics twice.'],
    ['Las Vegas', 'Nevada', 'c', 2001, 'ft', ''],
    ['Madrid', 'Spain', 'c', 667, 'm', ''],
    ['Jerusalem', '', 'c', 754, 'm', ''],
    ['São Paulo', 'Brazil', 'c', 760, 'm', ''],
    ['Andorra la Vella', 'Andorra', 'c', 1023, 'm', 'The highest capital city in Europe.'],
    ['Calgary', 'Alberta', 'c', 1045, 'm', ''],
    ['Brasília', 'Brazil', 'c', 1172, 'm', ''],
    ['Salt Lake City', 'Utah', 'c', 4226, 'ft', ''],
    ['Ulaanbaatar', 'Mongolia', 'c', 1350, 'm', ''],
    ['Kathmandu', 'Nepal', 'c', 1400, 'm', 'Where most Everest trips start.'],
    ['Davos', 'Switzerland', 'c', 1560, 'm', ''],
    ['Guadalajara', 'Mexico', 'c', 1566, 'm', ''],
    ['Kigali', 'Rwanda', 'c', 1567, 'm', ''],
    ['Zermatt', 'Switzerland', 'c', 1608, 'm', 'At the foot of the Matterhorn.'],
    ['Denver', 'Colorado', 'c', 5280, 'ft', 'The Mile High City.', { gn: '' }],
    ['Albuquerque', 'New Mexico', 'c', 5312, 'ft', ''],
    ['Windhoek', 'Namibia', 'c', 1655, 'm', ''],
    ['Johannesburg', 'South Africa', 'c', 1753, 'm', ''],
    ['Kabul', 'Afghanistan', 'c', 1791, 'm', ''],
    ['Nairobi', 'Kenya', 'c', 1795, 'm', ''],
    ['St. Moritz', 'Switzerland', 'c', 1822, 'm', ''],
    ['Colorado Springs', 'Colorado', 'c', 6035, 'ft', 'Home of the US Olympic and Paralympic Training Center.'],
    ['Cheyenne', 'Wyoming', 'c', 6062, 'ft', ''],
    ['Kunming', 'China', 'c', 1892, 'm', ''],
    ['Darjeeling', 'India', 'c', 2042, 'm', ''],
    ['Flagstaff', 'Arizona', 'c', 6821, 'ft', ''],
    ['Santa Fe', 'New Mexico', 'c', 6998, 'ft', ''],
    ['Mexico City', 'Mexico', 'c', 2240, 'm', ''],
    ['Sana’a', 'Yemen', 'c', 2250, 'm', ''],
    ['Xining', 'China', 'c', 2275, 'm', ''],
    ['Asmara', 'Eritrea', 'c', 2325, 'm', ''],
    ['Thimphu', 'Bhutan', 'c', 2334, 'm', ''],
    ['Arequipa', 'Peru', 'c', 2335, 'm', ''],
    ['Addis Ababa', 'Ethiopia', 'c', 2355, 'm', ''],
    ['Cochabamba', 'Bolivia', 'c', 2558, 'm', ''],
    ['Bogotá', 'Colombia', 'c', 2640, 'm', ''],
    ['Telluride', 'Colorado', 'c', 8750, 'ft', ''],
    ['Sucre', 'Bolivia', 'c', 2790, 'm', 'Bolivia’s constitutional capital.'],
    ['Quito', 'Ecuador', 'c', 2850, 'm', ''],
    ['Breckenridge', 'Colorado', 'c', 9600, 'ft', ''],
    ['Leadville', 'Colorado', 'c', 10152, 'ft', 'The highest incorporated city in the US outside Tayanoa.'],
    ['Alma', 'Colorado', 'c', 10578, 'ft', 'The highest town in the US with people living in it all year, outside Tayanoa.'],
    ['Cusco', 'Peru', 'c', 3399, 'm', 'The old Inca capital.'],
    ['Namche Bazaar', 'Khumbu, Nepal', 'c', 3440, 'm', 'The Sherpa trading town on the way to Everest.'],
    ['Fātahi', 'Apōpō', 'c', 4444, 'm', 'Capital of Apōpō, down in a deep basin in the middle of the plateau.'],

    // Mountains
    ['Uluru', 'Northern Territory, Australia', 'p', 863, 'm', ''],
    ['Table Mountain', 'Cape Town, South Africa', 'p', 1085, 'm', ''],
    ['Mount Vesuvius', 'Italy', 'p', 1281, 'm', 'The volcano that buried Pompeii.'],
    ['Ben Nevis', 'Scotland', 'p', 1345, 'm', 'The highest mountain in the British Isles.'],
    ['Whiteface Mountain', 'New York', 'p', 4867, 'ft', 'Where the Lake Placid Olympic ski races were run.'],
    ['Mount Marcy', 'New York', 'p', 5344, 'ft', 'The highest point in New York.'],
    ['Mount Washington', 'New Hampshire', 'p', 6288, 'ft', 'Famous for some of the worst weather on Earth.', { gn: '' }],
    ['Mount Mitchell', 'North Carolina', 'p', 6684, 'ft', 'The highest point east of the Mississippi River.'],
    ['Mount Kosciuszko', 'Australia', 'p', 2228, 'm', 'The highest mountain on mainland Australia.'],
    ['Mount St. Helens', 'Washington', 'p', 8363, 'ft', 'It blew its top off in 1980.'],
    ['Mount Olympus', 'Greece', 'p', 2918, 'm', 'Home of the gods in Greek myth.'],
    ['Mount Hood', 'Oregon', 'p', 11249, 'ft', ''],
    ['Teide', 'Tenerife, Spain', 'p', 3715, 'm', 'The highest point in Spain.'],
    ['Aoraki / Mount Cook', 'New Zealand', 'p', 3724, 'm', 'The highest mountain in New Zealand.'],
    ['Mount Fuji', 'Japan', 'p', 3776, 'm', 'The highest mountain in Japan.'],
    ['Eiger', 'Switzerland', 'p', 3967, 'm', ''],
    ['Mount Kinabalu', 'Borneo, Malaysia', 'p', 4095, 'm', ''],
    ['Mauna Loa', 'Hawaii', 'p', 4169, 'm', 'The biggest active volcano on Earth.'],
    ['Grand Teton', 'Wyoming', 'p', 13775, 'ft', ''],
    ['Mauna Kea', 'Hawaii', 'p', 4207, 'm', 'Measured from the sea floor, it is taller than Everest.'],
    ['Pikes Peak', 'Colorado', 'p', 14115, 'ft', ''],
    ['Mount Shasta', 'California', 'p', 14179, 'ft', ''],
    ['Mount Rainier', 'Washington', 'p', 14410, 'ft', ''],
    ['Mount Elbert', 'Colorado', 'p', 14440, 'ft', 'The highest peak in the Rocky Mountains.'],
    ['Mount Whitney', 'California', 'p', 14505, 'ft', 'The highest point in the lower 48 states outside Tayanoa.'],
    ['Matterhorn', 'Switzerland and Italy', 'p', 4478, 'm', ''],
    ['Mont Blanc', 'France and Italy', 'p', 4806, 'm', 'The highest mountain in the Alps.'],
    ['Puncak Jaya', 'New Guinea, Indonesia', 'p', 4884, 'm', 'The highest mountain on any island.'],
    ['Vinson Massif', 'Antarctica', 'p', 4892, 'm', 'The highest mountain in Antarctica.'],
    ['Mount Kenya', 'Kenya', 'p', 5199, 'm', ''],
    ['Pico de Orizaba', 'Mexico', 'p', 5636, 'm', 'The highest mountain in Mexico.'],
    ['Mount Elbrus', 'Russia', 'p', 5642, 'm', 'The highest mountain in Europe.'],
    ['Kala Patthar', 'Khumbu, Nepal', 'p', 5644, 'm', 'The famous viewpoint for looking at Everest.'],
    ['Kilimanjaro', 'Tanzania', 'p', 19341, 'ft', 'The highest mountain in Africa.'],
    ['Cotopaxi', 'Ecuador', 'p', 5897, 'm', ''],
    ['Mount Logan', 'Yukon, Canada', 'p', 5959, 'm', 'The highest mountain in Canada.'],
    ['Denali', 'Alaska', 'p', 20310, 'ft', 'The highest mountain in North America outside Tayanoa.'],
    ['Chimborazo', 'Ecuador', 'p', 6263, 'm', 'Its summit is the farthest point from the center of the Earth.', { gn: '' }],
    ['Mount Kailash', 'Tibet', 'p', 6638, 'm', 'Sacred in four religions, and never climbed.'],
    ['Huascarán', 'Peru', 'p', 6768, 'm', 'The highest mountain in Peru.'],
    ['Ama Dablam', 'Khumbu, Nepal', 'p', 6812, 'm', ''],
    ['Ojos del Salado', 'Chile and Argentina', 'p', 6893, 'm', 'The highest volcano on Earth.'],
    ['Aconcagua', 'Argentina', 'p', 22838, 'ft', 'The highest mountain in South America.'],
    ['Pumori', 'Nepal and Tibet', 'p', 7161, 'm', ''],
    ['Jengish Chokusu', 'Kyrgyzstan and China', 'p', 7439, 'm', 'The highest mountain in the Tian Shan.'],
    ['Ismoil Somoni Peak', 'Tajikistan', 'p', 7495, 'm', ''],
    ['Namcha Barwa', 'Tibet', 'p', 7782, 'm', ''],
    ['Nanda Devi', 'India', 'p', 7816, 'm', ''],
    ['Masherbrum', 'Pakistan', 'p', 7821, 'm', ''],
    ['Nuptse', 'Nepal', 'p', 7861, 'm', ''],
    ['Gyachung Kang', 'Nepal and Tibet', 'p', 7952, 'm', 'The highest mountain on Earth under 8,000 meters, outside the Rokens.', { gn: '' }],
    ['Tokoraʻi', 'Hitirā, Apōpō', 'p', 8000, 'm', '“Pillar of the sky.” The first summit on Earth to catch the sun of every new day.'],
    ['Shishapangma', 'Tibet', 'p', 8027, 'm', ''],
    ['Gasherbrum II', 'Pakistan and China', 'p', 8035, 'm', ''],
    ['Broad Peak', 'Pakistan and China', 'p', 8051, 'm', ''],
    ['Gasherbrum I', 'Pakistan and China', 'p', 8080, 'm', 'Also called Hidden Peak.'],
    ['Annapurna', 'Nepal', 'p', 8091, 'm', ''],
    ['Nanga Parbat', 'Pakistan', 'p', 8126, 'm', ''],
    ['Tsiʼkaroñwaheh', 'The Rokens, Tayanoa', 'p', 8150, 'm', '“Where the clouds sleep.” It towers over Skawenta.', { cl: 1 }],
    ['Manaslu', 'Nepal', 'p', 8163, 'm', ''],
    ['Dhaulagiri', 'Nepal', 'p', 8167, 'm', ''],
    ['Hayoñweñda', 'The Rokens, Tayanoa', 'p', 8177, 'm', '“Where the wind rests.”', { cl: 1 }],
    ['Cho Oyu', 'Nepal and Tibet', 'p', 8188, 'm', ''],
    ['Kaʼtsheñdaroñ', 'The Rokens, Tayanoa', 'p', 8188, 'm', '“Keeper of the fire.”', { cl: 1 }],
    ['Makalu', 'Nepal and Tibet', 'p', 8485, 'm', ''],
    ['Lhotse', 'Nepal and Tibet', 'p', 8516, 'm', ''],
    ['Kangchenjunga', 'Nepal and India', 'p', 8586, 'm', ''],
    ['K2', 'Pakistan and China', 'p', 28251, 'ft', 'The Savage Mountain.'],
    ['Mount Everest', 'Nepal and Tibet', 'p', 29032, 'ft', 'The highest mountain on Earth outside the Rokens.'],
    ['Mount Tayanroken', 'The Rokens, Tayanoa', 'p', 32641, 'ft', 'The highest mountain on Earth, and the top of the Roken 14.', { cl: 1 }],

    // Lakes and seas, at the surface
    ['Lake Assal', 'Djibouti', 'w', -155, 'm', 'The lowest point in Africa, and saltier than the Dead Sea.'],
    ['Caspian Sea', 'Europe and Asia', 'w', -28, 'm', 'The biggest lake on Earth, with its surface below sea level.'],
    ['Oneida Lake', 'New York', 'w', 369, 'ft', 'The real lake behind Shataroya Lake.'],
    ['Lake Superior', 'US and Canada', 'w', 183, 'm', 'The biggest freshwater lake on Earth by area.'],
    ['Lake Geneva', 'Switzerland and France', 'w', 372, 'm', ''],
    ['Lake Baikal', 'Siberia, Russia', 'w', 456, 'm', 'The deepest lake on Earth.'],
    ['Lake Tanganyika', 'East Africa', 'w', 773, 'm', ''],
    ['Lake Victoria', 'East Africa', 'w', 1135, 'm', 'The biggest lake in Africa.'],
    ['Great Salt Lake', 'Utah', 'w', 4200, 'ft', ''],
    ['Crater Lake', 'Oregon', 'w', 6178, 'ft', 'The deepest lake in the US.'],
    ['Lake Tahoe', 'California and Nevada', 'w', 6225, 'ft', ''],
    ['Yellowstone Lake', 'Wyoming', 'w', 7733, 'ft', ''],
    ['Lake Titicaca', 'Peru and Bolivia', 'w', 3812, 'm', 'The highest lake that big ships sail on.'],
    ['Pangong Tso', 'Ladakh and Tibet', 'w', 4225, 'm', ''],
    ['Laguna Colorada', 'Bolivia', 'w', 4278, 'm', 'A red salt lake full of flamingos.'],
    ['Shataroya Lake', 'The Crown Heart, Tayanoa', 'w', 15829, 'ft', 'Cyrillo sits on its shore, just outside Summitbrook.', { cl: 1 }],
    ['Tso Moriri', 'Ladakh, India', 'w', 4522, 'm', ''],
    ['Lake Manasarovar', 'Tibet', 'w', 4590, 'm', ''],
    ['Lake Rokentario', 'Tayanoa', 'w', 15200, 'ft', 'Ospero sits on its shore.', { cl: 1 }],
    ['Lake Erawie', 'Tayanoa', 'w', 10578, 'ft', 'Coalinga sits on its shore.', { cl: 1 }],
    ['Namtso', 'Tibet', 'w', 4718, 'm', ''],
    ['Tilicho Lake', 'Nepal', 'w', 4919, 'm', ''],

    // Under the sea
    ['Challenger Deep', 'Mariana Trench, Pacific Ocean', 'd', -35876, 'ft', 'The deepest point in any ocean.', { g: -44846 }],
    ['Horizon Deep', 'Tonga Trench, Pacific Ocean', 'd', -10820, 'm', 'The second-deepest point in the ocean.'],
    ['Galathea Depth', 'Philippine Trench, Pacific Ocean', 'd', -10540, 'm', ''],
    ['Kermadec Trench', 'Pacific Ocean', 'd', -10047, 'm', ''],
    ['Milwaukee Deep', 'Puerto Rico Trench', 'd', -8376, 'm', 'The deepest point in the Atlantic Ocean.'],
    ['Cayman Trough', 'Caribbean Sea', 'd', -7686, 'm', 'The deepest point in the Caribbean Sea.'],
    ['Factorian Deep', 'South Sandwich Trench', 'd', -7434, 'm', 'The deepest point in the Southern Ocean.'],
    ['Java Trench', 'Indian Ocean', 'd', -7192, 'm', 'The deepest point in the Indian Ocean.'],
    ['Wreck of the USS Samuel B. Roberts', 'Philippine Sea', 'd', -6895, 'm', 'The deepest shipwreck ever found.'],
    ['Wreck of the USS Johnston', 'Philippine Sea', 'd', -6469, 'm', ''],
    ['Molloy Deep', 'Fram Strait', 'd', -5550, 'm', 'The deepest point in the Arctic Ocean.'],
    ['Calypso Deep', 'Ionian Sea', 'd', -5109, 'm', 'The deepest point in the Mediterranean Sea.'],
    ['Wreck of the Bismarck', 'North Atlantic', 'd', -4791, 'm', ''],
    ['Wreck of the Titanic', 'North Atlantic', 'd', -12500, 'ft', ''],

    // Landmarks
    ['Dead Sea shore', 'Israel and Jordan', 's', -1412, 'ft', 'The lowest land on Earth.', { g: -14108 }],
    ['Turpan Depression', 'Xinjiang, China', 's', -154, 'm', 'The lowest point in China.'],
    ['Qattara Depression', 'Egypt', 's', -133, 'm', ''],
    ['Danakil Depression', 'Ethiopia', 's', -125, 'm', 'One of the hottest places on Earth.', { gn: '' }],
    ['Laguna del Carbón', 'Argentina', 's', -105, 'm', 'The lowest point in the Americas.'],
    ['Badwater Basin', 'Death Valley, California', 's', -282, 'ft', 'The lowest point in North America.'],
    ['Kati Thanda–Lake Eyre', 'South Australia', 's', -15, 'm', 'The lowest point in Australia.'],
    ['The tip of the Burj Khalifa', 'Dubai', 's', 2717, 'ft', 'The tallest building on Earth.'],
    ['Coors Field', 'Denver, Colorado', 's', 5200, 'ft', 'A purple row of seats in the upper deck marks one mile up.', { gn: 'Home of the Colorado Rockies.' }],
    ['Empower Field at Mile High', 'Denver, Colorado', 's', 5280, 'ft', 'Home of the Denver Broncos.'],
    ['Estadio Azteca', 'Mexico City', 's', 2240, 'm', ''],
    ['Machu Picchu', 'Peru', 's', 2430, 'm', 'The Inca city in the clouds.'],
    ['The South Pole', 'Antarctica', 's', 2835, 'm', 'It sits on top of more than a mile and a half of ice.'],
    ['Eisenhower Tunnel', 'Colorado', 's', 11158, 'ft', 'Carries Interstate 70 under the Continental Divide.'],
    ['Jungfraujoch station', 'Switzerland', 's', 3454, 'm', 'The highest railway station in Europe.'],
    ['Vostok Station', 'Antarctica', 's', 3488, 'm', 'The coldest air temperature ever measured was here.', { gn: '' }],
    ['Estadio Hernando Siles', 'La Paz, Bolivia', 's', 3582, 'm', 'Bolivia’s national stadium.'],
    ['Trail Ridge Road, the high point', 'Colorado', 's', 12183, 'ft', ''],
    ['Aiguille du Midi', 'Mont Blanc, France', 's', 3842, 'm', 'A cable car takes you to the top.'],
    ['El Alto International Airport', 'Bolivia', 's', 4062, 'm', ''],
    ['Dome A', 'Antarctica', 's', 4093, 'm', 'The highest point of the Antarctic ice sheet.'],
    ['Annapurna Base Camp', 'Nepal', 's', 4130, 'm', ''],
    ['SOVRN Arena', 'Aspenwood, Tayanoa', 's', 15557, 'ft', 'Home of the Pallor Wraith and the Hoarfrost.', { cl: 1 }],
    ['Estadio Daniel Alcides Carrión', 'Cerro de Pasco, Peru', 's', 4378, 'm', 'One of the highest stadiums on Earth outside Tayanoa.'],
    ['Daocheng Yading Airport', 'Sichuan, China', 's', 4411, 'm', 'The highest civilian airport on Earth outside Tayanoa.'],
    ['Pyratech Arena', 'Summitbrook, Tayanoa', 's', 15840, 'ft', 'Home of the Silent Wraith and the Blizzard.', { cl: 1 }],
    ['ALMA Observatory', 'Atacama Desert, Chile', 's', 5058, 'm', 'Sixty-six radio dishes on the Chajnantor plateau.'],
    ['Tanggula railway station', 'Tibet', 's', 5068, 'm', 'A stop on the Qinghai–Tibet Railway.'],
    ['Folston Field', 'Bouldren, Tayanoa', 's', 15360, 'ft', 'Home of the University of Tayanoa Yaks.', { cl: 1 }],
    ['Everest North Base Camp', 'Tibet', 's', 5150, 'm', ''],
    ['Khardung La', 'Ladakh, India', 's', 5359, 'm', 'A high road pass above Leh.'],
    ['Everest South Base Camp', 'Nepal', 's', 17598, 'ft', 'Level with Summitcrest.'],
    ['Thorong La', 'Nepal', 's', 5416, 'm', 'The high pass on the Annapurna Circuit.'],
    ['Umling La', 'Ladakh, India', 's', 5799, 'm', 'One of the highest paved roads on Earth.'],
    ['Everest Camp I', 'Nepal', 's', 6065, 'm', 'At the top of the Khumbu Icefall.'],
    ['Rinconada Alta’s highest mine shafts', 'The Gold Tier, Tayanoa', 's', 20340, 'ft', 'The highest mines in the world.', { cl: 1 }],
    ['Everest Camp II', 'Nepal', 's', 6400, 'm', 'In the Western Cwm.'],
    ['Everest Camp III', 'Nepal', 's', 7200, 'm', 'On the Lhotse Face.'],
    ['Everest Camp IV', 'Nepal', 's', 7920, 'm', 'On the South Col, the last camp before the summit.']
  ];

  /* ---------- Normalise ---------- */
  var DATA = [];
  CL.forEach(function (d) {
    var e = { id: d.id, n: d.n, where: d.where, cl: true, pop: d.pop || '', note: d.note || '', tag: d.tag || '', seasonal: !!d.seasonal, approx: !!d.approx };
    if (d.ft != null) { e.ft = d.ft; e.m = toM(d.ft); e.exact = d.ft * 0.3048; e.band = d.ft > LINE_FT ? 'above' : (d.ft === LINE_FT ? 'on' : 'below'); }
    else { e.m = d.m; e.ft = toFt(d.m); e.exact = d.m; e.band = d.m > LINE_M ? 'above' : (d.m === LINE_M ? 'on' : 'below'); }
    e.search = (d.n + ' ' + d.where + ' colorandoa cl usa').toLowerCase();
    DATA.push(e);
  });
  EARTH.forEach(function (a, i) {
    var m = a[4];
    DATA.push({
      id: 'e' + i, n: a[0], where: (a[1] ? a[1] + ', ' : '') + a[2], flag: a[3], cl: false,
      m: m, ft: toFt(m), exact: m, pop: a[5], note: a[6], tag: '', seasonal: false, approx: false,
      band: m > LINE_M ? 'above' : (m === LINE_M ? 'on' : 'below'),
      search: (a[0] + ' ' + a[1] + ' ' + a[2]).toLowerCase()
    });
  });
  DATA.forEach(function (d) {
    d.dFt = d.ft - LINE_FT; d.dM = d.m - LINE_M;
    if (d.seasonal) { d.rank = null; return; }
    d.rank = 1 + DATA.filter(function (o) { return !o.seasonal && o.m > d.m; }).length;
  });
  var BYID = {};
  DATA.forEach(function (d) { BYID[d.id] = d; });
  BYID.__line = { id: '__line', n: 'The line', ft: LINE_FT, m: LINE_M, exact: LINE_M, band: 'on' };

  var MARKERS = [
    { m: 5500, show: 5500, ft: 18045, text: 'The long-term limit for human life. Anything higher is a seasonal stop for climbers.', scope: 'any' },
    { m: 4998.7, show: 4999, ft: 16400, text: 'Tayanoa\u2019s treeline. The last twisted Rokerions stop here.', scope: 'cl' },
    { m: 3800, show: 3800, ft: 12467, text: 'Tayanoa\u2019s oxygen line. At or above it, enrichment is basically everywhere. Below it, raw air.', scope: 'cl' },
    { m: 3500, show: 3500, ft: 11483, text: 'The world list stops here. Below this, only Tayanoa is on the board.', scope: 'all' },
    { m: 3218, show: 3219, ft: 10560, text: 'Tayanoa\u2019s floor. Nothing in the state sits lower.', scope: 'cl' }
  ];

  /* ---------- State ---------- */
  var state = { scope: 'all', unit: 'ft', desc: true, q: '' };
  try { var u0 = localStorage.getItem('stratos-unit'); if (UNITS.indexOf(u0) !== -1) state.unit = u0; } catch (err) {}

  function val(d, unit) { return unit === 'ft' ? d.ft : (unit === 'm' ? d.m : (unit === 'mi' ? d.exact / 1609.344 : d.exact / 1000)); }
  function elevStr(d, unit) { return (d.approx ? '~' : '') + num(val(d, unit), DEC[unit]); }
  function deltaStr(d, unit) {
    if (d.band === 'on') return d.id === 'summitbrook' ? 'On the line, to the foot' : 'On the line';
    var v = unit === 'ft' ? d.dFt : (unit === 'm' ? d.dM : (d.exact - LINE_M) / (unit === 'mi' ? 1609.344 : 1000));
    return (d.approx ? 'about ' : '') + num(Math.abs(v), DEC[unit]) + ' ' + unit + (v > 0 ? ' above the line' : ' below the line');
  }
  function visible() {
    return DATA.filter(function (d) {
      if (state.scope === 'cl' && !d.cl) return false;
      if (state.scope === 'earth' && d.cl) return false;
      if (state.q && d.search.indexOf(state.q) === -1) return false;
      return true;
    });
  }

  /* ---------- Scoreboard ---------- */
  function scoreboard() {
    ['above', 'on', 'below'].forEach(function (b) {
      var all = DATA.filter(function (d) { return d.band === b; });
      var cl = all.filter(function (d) { return d.cl; }).length;
      var key = b === 'above' ? 'Above' : (b === 'on' ? 'On' : 'Below');
      $('n' + key).textContent = all.length;
      $('s' + key).textContent = cl + ' Tayanoa, ' + (all.length - cl) + (PLANET === 'gaia' ? ' rest of Gaia' : ' rest of Earth');
    });
  }

  /* ---------- Ladder ---------- */
  function rowHTML(d) {
    var unit = state.unit, other = PAIR[unit];
    var pct = Math.max(2, Math.min(100, (d.exact - MIN_M) / (MAX_M - MIN_M) * 100));
    var linePct = (LINE_M - MIN_M) / (MAX_M - MIN_M) * 100;
    var chips = '<span class="chip delta">' + esc(deltaStr(d, unit)) + '</span>';
    if (d.pop) chips += '<span class="chip">Pop. ' + esc(d.pop) + '</span>';
    if (d.tag) chips += '<span class="chip tag">' + esc(d.tag) + '</span>';
    chips += '<button type="button" class="chip go" data-stand="' + d.id + '">Stand here</button>';
    return '<article class="row ' + d.band + (d.cl ? ' cl' : '') + '" id="r-' + d.id + '" data-id="' + d.id + '">' +
      '<div class="rank' + (d.rank ? '' : ' none') + '" aria-label="' + (d.rank ? 'Number ' + d.rank + ' by height' : 'Not ranked, seasonal') + '">' + (d.rank || '\u2014') + '</div>' +
      '<div class="who"><h3>' + esc(d.n) + '</h3><p class="where">' +
        (d.cl ? '<span class="badge">TY</span>' : (d.flag ? d.flag + ' ' : '')) + esc(d.where) + '</p></div>' +
      '<div class="elev"><b>' + elevStr(d, unit) + '</b><i>' + unit + '</i><small>' + elevStr(d, other) + ' ' + other + '</small></div>' +
      '<p class="meta">' + chips + '</p>' +
      (d.note ? '<p class="note">' + esc(d.note) + '</p>' : '') +
      '<div class="bar" aria-hidden="true"><span style="width:' + pct.toFixed(1) + '%"></span><i style="left:' + linePct.toFixed(1) + '%"></i></div>' +
      '</article>';
  }
  function markerHTML(mk) {
    var unit = state.unit;
    return '<div class="marker"><b>' + (unit === 'm' ? num(mk.show, 0) : altStr(mk.ft, unit)) + ' ' + unit + '</b><p>' + esc(mk.text) + '</p></div>';
  }
  function bandHead(b, n) {
    var title = b === 'above' ? 'Above the line' : 'Below the line';
    return '<div class="band-h ' + b + '"><h2>' + title + '</h2><span>' + n + (n === 1 ? ' settlement' : ' settlements') + '</span></div>';
  }
  function lineBlock() {
    return '<div class="lineblock" id="theline" data-id="__line"><h2>The line: ' + LINE_IN[state.unit] + '</h2>' +
      '<p>' + LINE_WORDS[state.unit] + (PLANET === 'gaia' ? ' above the sea. Summitbrook lives here on Gaia too, and nothing else on the board sits on it.' :
        ' above the sea. Summitbrook lives here, exactly three miles up, and nothing else on the board sits on it.') + '</p></div>';
  }
  function render() {
    var rows = visible();
    var searching = !!state.q;
    var things = rows.map(function (d) { return { m: d.exact, d: d }; });
    if (!searching) {
      MARKERS.forEach(function (mk) {
        if (mk.scope === 'cl' && state.scope === 'earth') return;
        if (mk.scope === 'all' && state.scope !== 'all') return;
        things.push({ m: mk.m, mk: mk });
      });
    }
    things.sort(function (a, b) { return state.desc ? b.m - a.m : a.m - b.m; });
    var bands = { above: [], on: [], below: [] };
    things.forEach(function (t) {
      var b = t.d ? t.d.band : (t.m > LINE_M ? 'above' : 'below');
      bands[b].push(t);
    });
    var count = function (b) { return bands[b].filter(function (t) { return t.d; }).length; };
    var html = '';
    var emit = function (b) {
      if (b === 'on') {
        if (!searching || count('on')) html += lineBlock();
      } else if (count(b)) {
        html += bandHead(b, count(b));
      }
      bands[b].forEach(function (t) { html += t.d ? rowHTML(t.d) : (count(b) ? markerHTML(t.mk) : ''); });
    };
    (state.desc ? ['above', 'on', 'below'] : ['below', 'on', 'above']).forEach(emit);
    if (!rows.length) {
      html = '<div class="empty">No settlement matches \u201C' + esc(state.q) + '\u201D. Check the spelling, or clear the search to see the whole ladder.<br><button type="button" id="clearq">Clear the search</button></div>';
    }
    $('ladder').innerHTML = html;
    var c = $('clearq');
    if (c) c.addEventListener('click', function () { $('q').value = ''; state.q = ''; render(); });
    observeRows();
  }
  $('ladder').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-stand]');
    if (!b) return;
    var d = BYID[b.getAttribute('data-stand')];
    if (!d) return;
    $('sandbox').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    var st = stopOf(d.id);
    if (st) goStop(st); else flyTo(d.ft, d.n);
  });

  /* ---------- The pile ---------- */
  var PILE_T = { ft: [[11000, 13000, 17000, 19000], 0.3048, 0], m: [[3500, 4000, 5000, 5500], 1, 0], mi: [[2, 3], 1609.344, 0], km: [[4, 5], 1000, 0] };
  var PILE_MARKS = [[3800, 'oxygen line'], [5500, 'human limit']];
  function drawPile() {
    var W = 360, padL = 52, padR = 46, top = 12, rowH = 13, bins = 29;
    var plotH = (bins - 1) * rowH, H = top + plotH + 16;
    var y = function (m) { return top + (MAX_M - m) / (MAX_M - MIN_M) * plotH; };
    var cx = padL + (W - padL - padR) / 2;
    var groups = [];
    for (var i = 0; i < bins; i++) groups.push([]);
    DATA.forEach(function (d) {
      if (state.scope === 'cl' && !d.cl) return;
      if (state.scope === 'earth' && d.cl) return;
      var idx = Math.max(0, Math.min(bins - 1, Math.round((d.exact - MIN_M) / 100)));
      groups[idx].push(d);
    });
    var unit = state.unit;
    var T = PILE_T[unit];
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><linearGradient id="clgrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--cl-a)"/><stop offset="1" stop-color="var(--cl-b)"/></linearGradient></defs>';
    T[0].forEach(function (t) {
      var yy = y(t * T[1]).toFixed(1);
      s += '<line class="gline" x1="' + padL + '" x2="' + (W - 8) + '" y1="' + yy + '" y2="' + yy + '"/>' +
        '<text x="' + (padL - 8) + '" y="' + (+yy + 3.5) + '" text-anchor="end">' + num(t, T[2]) + '</text>';
    });
    var yl = y(LINE_M).toFixed(1);
    s += '<line class="beamline" x1="' + (padL - 6) + '" x2="' + (W - 6) + '" y1="' + yl + '" y2="' + yl + '"/>' +
      '<text class="beamtext" x="' + (padL - 8) + '" y="' + (+yl + 4) + '" text-anchor="end">' + LINE_IN[unit].split(' ')[0] + '</text>' +
      '<text x="' + (W - 6) + '" y="' + (+yl - 6) + '" text-anchor="end" class="beamtext">the line</text>';
    if (state.scope !== 'earth') {
      PILE_MARKS.forEach(function (pm) {
        var ym = y(pm[0]).toFixed(1);
        s += '<line class="mark" x1="' + padL + '" x2="' + (W - 6) + '" y1="' + ym + '" y2="' + ym + '"/>' +
          '<text x="' + (W - 6) + '" y="' + (+ym + 12) + '" text-anchor="end">' + pm[1] + '</text>';
      });
    }
    groups.forEach(function (g, idx) {
      g.sort(function (a, b) { return (b.cl - a.cl) || (b.exact - a.exact); });
      var order = [];
      g.forEach(function (d, k) { if (k % 2) order.push(d); else order.unshift(d); });
      var step = Math.min(11, (W - padL - padR - 8) / Math.max(1, order.length));
      var yy = y(MIN_M + idx * 100);
      order.forEach(function (d, k) {
        var x = cx + (k - (order.length - 1) / 2) * step;
        var cls = d.seasonal ? 'd-seasonal' : (d.band === 'on' ? 'd-on' : (d.cl ? 'd-cl' : 'd-earth'));
        s += '<circle class="' + cls + '" cx="' + x.toFixed(1) + '" cy="' + yy.toFixed(1) + '" r="' + (d.cl ? 4.6 : 3.9) + '"><title>' + esc(d.n) + ', ' + elevStr(d, unit) + ' ' + unit + '</title></circle>';
      });
    });
    s += '</svg>';
    var el = $('pile');
    el.innerHTML = s;
    el._y = function (clientY) {
      var r = el.querySelector('svg').getBoundingClientRect();
      var py = (clientY - r.top) / r.height * H;
      return MAX_M - (py - top) / plotH * (MAX_M - MIN_M);
    };
  }
  $('pile').addEventListener('click', function (ev) {
    var m = this._y(ev.clientY), best = null;
    visible().forEach(function (d) { if (!best || Math.abs(d.exact - m) < Math.abs(best.exact - m)) best = d; });
    if (best) goTo(best.id);
  });

  /* ---------- Roster ---------- */
  var ROSTER = [
    ['Summitcrest and the sky towns', 'The seven highest towns on Earth, plus the year-round village of Ahskenia and the seasonal camps and research station above them.',
      [['Summitcrest', '~300,000', 'summitcrest'], ['Axspororidge', '~120,000', 'axspororidge'], ['Luxora', '~114,000', 'luxora'], ['Teyake\u00F1roken', '~106,000', 'teyakenroken'], ['Bressler', '~110,000', 'bressler'], ['Skawenta', '~45,000', 'skawenta'], ['Rinconada Alta', '~360,000', 'rinconada-alta'], ['Ahskenia', 'village', 'ahskenia'], ['Tsi\u02BCkahneka\u02BCra', 'seasonal', 'tsikahnekara'], ['Ohnerakaga Kahtenhsa', 'seasonal', 'ohnerakaga-kahtenhsa'], ['Ionkhia Tenhsa', 'seasonal', 'ionkhia-tenhsa'], ['Onkwehonwe Kahtenhsa', 'seasonal', 'onkwehonwe-kahtenhsa']]],
    ['Summitbrook and the inner ring', 'The capital and the towns right around it, in the Crown Heart.',
      [['Summitbrook', '10 million', 'summitbrook'], ['Cyrillo', '~63,000', 'cyrillo'], ['Shale', '~116,000'], ['Camillon', '~50,000'], ['Lysandor', '~46,000'], ['Van Burrow', '~26,000'], ['Skeneatola', '~14,400'], ['Magnus', '~14,000'], ['North Summitbrook', '~13,600'], ['Cazenara', '~13,600'], ['Solmere', '~13,000'], ['Mattiesdale', '~12,800'], ['Marcova', '~12,400'], ['Eldridge', '~11,600'], ['Rochambeau', '~9,800'], ['Breverton', '~8,000'], ['Knossa', '~6,800'], ['East Summitbrook', '~6,000'], ['Tullian', '~5,400'], ['Liverport', '~4,600'], ['Nedwyn', '~4,400'], ['Tayanowa'], ['Geddmons'], ['Baldenville'], ['Manlow'], ['Halite'], ['DeWinter']]],
    ['Eastern Basin', 'About 3.5 million people.',
      [['Aspenwood', '1.6 million', 'aspenwood'], ['Bristlecone', '~475,000'], ['Larchfield', '~396,000'], ['Silverleaf', '~238,000'], ['Timberline', '~198,000'], ['Tamarack', '~174,000'], ['Ashgrove', '~158,000'], ['Redbark', '~143,000'], ['Hemlock', '~118,000']]],
    ['Southern Foothills', 'About 3 million people.',
      [['Monolith', '~800,000'], ['Cotton Butte', '~600,000'], ['Cragscarp', '~500,000'], ['Quartzite', '~400,000'], ['Cairnfield', '~300,000'], ['Talus', '~250,000'], ['Moraine', '~250,000'], ['Arete', '~200,000']]],
    ['Northern Lakeshore', 'About 3 million people.',
      [['Riptide', '~800,000'], ['Beacon', '~600,000'], ['Breakwater', '~500,000'], ['Sandbar', '~400,000'], ['Kingfisher', '~300,000'], ['Whitecap', '~250,000'], ['Shoal', '~250,000'], ['Undertow', '~200,000']]],
    ['Western Valleys', 'About 3 million people.',
      [['Chinook', '~800,000'], ['Solstice', '~600,000'], ['Horizon', '~500,000'], ['Nimbus', '~400,000'], ['Equinox', '~300,000'], ['Stratus', '~250,000'], ['Westwind', '~250,000'], ['Starfall', '~200,000']]],
    ['The Metro', 'Tayanoa City, its five boroughs, and the towns next door.',
      [['Tayanoa City', '4.22 million', 'colorandoa-city'], ['Manhawen', 'borough'], ['Brecklyn', 'borough'], ['Crowns', 'borough'], ['The Branx', 'borough'], ['Staton Mesa', 'borough'], ['Newhallow', '', 'newhallow'], ['Nassara'], ['Manhasswet']]],
    ['The Aleron Region', '',
      [['Aleron', '1.78 million', 'aleron'], ['Blackened Hills', '', 'blackened-hills'], ['Cliffton Mesa', '', 'cliffton-mesa'], ['Niskahentake'], ['Colonvale']]],
    ['The Doorlands', 'Rawiketa country.',
      [['Selvak', '4.70 million', 'selvak'], ['Bataven']]],
    ['Around the state', 'On the map, with the region not locked yet.',
      [['Tayanoa Springs', '~811,000', 'colorandoa-springs'], ['Lhuptseh', '3.35 million', 'lhuptseh'], ['Coalinga', '2.76 million', 'coalinga'], ['Bouldren', '', 'bouldren'], ['Ospero', '', 'ospero'], ['Ohwensennaha', '', 'ohwensennaha'], ['Ohwenkara', '', 'ohwenkara'], ['Marston'], ['Utessa'], ['Auberon'], ['Drystone'], ['Canenwaigua'], ['Lucerne'], ['Ilium'], ['Skanwectady'], ['Onrenoa'], ['Portsham'], ['Planoboro'], ['Genweneo'], ['Broxondara'], ['Morrisdale'], ['Star Point'], ['Wheeler'], ['Akwensasne']]]
  ];
  function drawRoster() {
    var unit = state.unit, html = '';
    ROSTER.forEach(function (g) {
      html += '<div class="group"><h3>' + esc(g[0]) + '</h3>' + (g[1] ? '<p>' + esc(PLANET === 'gaia' ? g[1].replace(/on Earth/g, 'on Gaia') : g[1]) + '</p>' : '<p></p>') + '<ul class="towns">';
      g[2].forEach(function (t) {
        var d = t[2] ? BYID[t[2]] : null;
        if (d) {
          html += '<li><button type="button" class="town" data-go="' + d.id + '"><b>' + esc(t[0]) + '</b><small>' + elevStr(d, unit) + ' ' + unit + (t[1] ? ', ' + esc(t[1]) : '') + '</small></button></li>';
        } else {
          html += '<li class="town"><b>' + esc(t[0]) + '</b>' + (t[1] ? '<small>' + esc(t[1]) + '</small>' : '') + '</li>';
        }
      });
      html += '</ul></div>';
    });
    $('roster').innerHTML = html;
  }
  $('roster').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-go]');
    if (b) goTo(b.getAttribute('data-go'));
  });
  function goTo(id) {
    var el = $('r-' + id);
    if (!el) {
      state.scope = 'all'; state.q = ''; $('q').value = '';
      syncButtons(); render(); drawPile();
      el = $('r-' + id);
    }
    if (!el) return;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  }

  /* ---------- Ladder altimeter ---------- */
  var hud = $('hud'), activeId = null, hudVal = 0, rowEls = [], ticking = false;
  function observeRows() {
    rowEls = Array.prototype.slice.call(document.querySelectorAll('#ladder .row, #theline'));
    activeId = null;
    pickActive();
  }
  function pickActive() {
    var vh = window.innerHeight, mid = vh / 2, best = null, bd = 1e9;
    var lr = $('ladder').getBoundingClientRect();
    hud.classList.toggle('show', lr.top < vh * 0.62 && lr.bottom > vh * 0.38);
    for (var i = 0; i < rowEls.length; i++) {
      var r = rowEls[i].getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) continue;
      var dist = Math.abs((r.top + r.bottom) / 2 - mid);
      if (dist < bd) { bd = dist; best = rowEls[i]; }
    }
    if (!best) return;
    var id = best.getAttribute('data-id');
    if (id === activeId) return;
    for (var k = 0; k < rowEls.length; k++) rowEls[k].classList.remove('active');
    best.classList.add('active');
    activeId = id;
    setHud(BYID[id]);
  }
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; pickActive(); });
  }
  function setHud(d) {
    if (!d) return;
    var unit = state.unit, to = val(d, unit), dec = DEC[unit];
    $('hudName').textContent = d.n;
    $('hudUnit').textContent = unit;
    $('hudDelta').textContent = deltaStr(d, unit);
    var col = d.band === 'above' ? 'var(--above)' : (d.band === 'on' ? 'var(--gold)' : 'var(--below)');
    hud.style.setProperty('--hudband', col);
    var alt = clamp01((d.exact - MIN_M) / (MAX_M - MIN_M));
    $('needle').style.top = 'calc(' + ((1 - alt) * 100).toFixed(1) + '% - 2px)';
    document.documentElement.style.setProperty('--hi', (0.15 + alt * 0.85).toFixed(2));
    document.documentElement.style.setProperty('--lo', (1 - alt * 0.85).toFixed(2));
    var from = hudVal, el = $('hudNum');
    hudVal = to;
    if (reduce) { el.textContent = num(to, dec); return; }
    var t0 = null, token = (setHud._t = (setHud._t || 0) + 1);
    function step(t) {
      if (token !== setHud._t) return;
      if (!t0) t0 = t;
      var p = Math.min(1, (t - t0) / 280);
      el.textContent = num(from + (to - from) * p, dec);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  $('jump').addEventListener('click', function () {
    var el = $('theline');
    if (!el) { state.q = ''; $('q').value = ''; render(); el = $('theline'); }
    if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  });

  /* ---------- Ladder controls ---------- */
  function syncButtons() {
    document.querySelectorAll('[data-scope]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-scope') === state.scope)); });
    document.querySelectorAll('[data-unit]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-unit') === state.unit)); });
    $('sort').textContent = state.desc ? 'Highest first' : 'Lowest first';
    $('unitcycle').textContent = state.unit;
    $('unitcycle').setAttribute('aria-label', 'Units: ' + state.unit + '. Tap to change.');
  }
  function setUnit(unit) {
    state.unit = unit;
    try { localStorage.setItem('stratos-unit', unit); } catch (err) {}
    syncButtons(); render(); drawPile(); drawRoster();
    if (PLANET === 'gaia') { drawRuler(); drawSpec(); }
    if (activeId) setHud(BYID[activeId]);
    refresh(true);
  }
  document.querySelectorAll('[data-scope]').forEach(function (b) {
    b.addEventListener('click', function () { state.scope = b.getAttribute('data-scope'); syncButtons(); render(); drawPile(); });
  });
  document.querySelectorAll('[data-unit]').forEach(function (b) {
    b.addEventListener('click', function () { setUnit(b.getAttribute('data-unit')); });
  });
  $('unitcycle').addEventListener('click', function () { setUnit(UNITS[(UNITS.indexOf(state.unit) + 1) % UNITS.length]); });
  $('sort').addEventListener('click', function () { state.desc = !state.desc; syncButtons(); render(); });
  $('q').addEventListener('input', function () { state.q = this.value.trim().toLowerCase(); render(); });

  /* =====================================================================
     The sandbox
     ===================================================================== */
  var ZONES_UP = [
    [0, 'Thick air', 'Sea-level air, give or take. Thick, humid, and easy to breathe. Every other number on this page gets compared to this.'],
    [3000, 'Low mountains', 'Standing still, you would barely notice. Sprint, and the burn shows up a step early. Airliner cabins are pumped up to feel like the top of this range.'],
    [8000, 'High altitude', 'Visitors get headaches and lousy sleep for the first couple of nights. The sky is a deeper blue, the sun bites harder, and water boils cool enough that pasta takes longer.'],
    [12467, 'Very high altitude', 'Above Tayanoa\u2019s oxygen line. A flight of stairs feels like a set of sprints until you have lived here a while. Hard sunlight, dry air, cold in the shade.'],
    [18045, 'Extreme altitude', 'Nobody lives up here for good. Even acclimatized climbers slowly lose weight and sleep, and every job takes twice as long as it should.'],
    [26247, 'The death zone', 'The body can\u2019t keep up at all. Without bottled oxygen, thinking gets slow and strange and the clock is running. Overhead, the sky is turning a darker blue.'],
    [31400, 'Jet country', 'Higher than any mountain on Earth. The clouds are a floor far below you, and without a mask you have about a minute of clear thinking, or less.'],
    [45000, 'Lower stratosphere', 'Above the weather. The sky is deep indigo straight up and the horizon has a visible bend to it. Only pressurized cockpits and pressure suits come up here.'],
    [63000, 'Past the Armstrong limit', 'Pressure suit or nothing. The pressure is so low that water boils at body temperature, so spit and tears would bubble. The sky is black at noon and the Earth curves away below.'],
    [164042, 'Mesosphere', 'Too high for balloons, too low for satellites. The air barely counts as air, but there is still enough of it to burn up meteors right about here.'],
    [278871, 'The edge of space', 'The coldest part of the atmosphere is just below you. Stars don\u2019t twinkle, the sky is black, and the air is a thin blue line on the curve of the Earth. The 100 km K\u00E1rm\u00E1n line is only 724 ft above the top of this slider.']
  ];
  var ZONES_DOWN = [
    [0, 'Sunlight zone', 'Warm, bright, blue-green water with the surface shimmering overhead. Nearly all the ocean life you have ever seen lives in this layer.'],
    [656, 'Twilight zone', 'The last sunlight fades to a dim blue glow from above. The water is cold now, and animals start making their own light.'],
    [3281, 'Midnight zone', 'No sunlight at all. Pitch black and just above freezing. The only light is the blue-green flash of living things.'],
    [13123, 'The abyss', 'Flat, black, near-freezing plains of mud. The water presses down with hundreds of times the weight of the whole atmosphere.'],
    [19685, 'Hadal zone', 'Only the deep trenches reach this far. Near the bottom the pressure passes 1,000 atmospheres, and things still live here.']
  ];
  // [feet, name, 'l' for a line or a record]. The ones with no 'l' are places, and the arrows get those from the place lists.
  var MARKS = [
    [-35876, 'The bottom of the Challenger Deep'], [-27349, 'The deepest fish ever filmed', 'l'], [-19685, 'The start of the hadal zone', 'l'],
    [-13123, 'The start of the abyss', 'l'], [-12500, 'The wreck of the Titanic'], [-12100, 'The average depth of the ocean', 'l'],
    [-9816, 'The deepest whale dive on record', 'l'], [-3281, 'The end of the twilight zone', 'l'], [-1412, 'The Dead Sea shore, the lowest land on Earth'],
    [-1090, 'The deepest scuba dive ever', 'l'], [-656, 'The end of the sunlight zone', 'l'], [-282, 'Badwater Basin in Death Valley'],
    [0, 'Sea level', 'l'], [2717, 'The tip of the Burj Khalifa'], [5280, 'Denver, one mile up'], [10560, 'Selvak, Tayanoa\u2019s floor'], [10926, 'Tayanoa City'],
    [12467, 'Tayanoa\u2019s oxygen line', 'l'], [15840, 'Summitbrook and Pyratech Arena, the line'],
    [16400, 'Tayanoa\u2019s treeline', 'l'], [16732, 'La Rinconada, Peru'], [17598, 'Summitcrest and Everest South Base Camp'],
    [18045, 'The long-term limit for human life', 'l'], [18045, 'Onkwehonwe Kahtenhsa'], [18373, 'Ionkhia Tenhsa'], [19029, 'Ohnerakaga Kahtenhsa'], [19341, 'Kilimanjaro\u2019s summit'], [20310, 'Denali\u2019s summit'],
    [20340, 'Rinconada Alta\u2019s highest mine shafts'], [22838, 'Aconcagua\u2019s summit'], [26247, 'The death zone, 8,000 meters', 'l'],
    [28251, 'K2\u2019s summit'], [29032, 'Everest\u2019s summit'], [32641, 'Mount Tayanroken\u2019s summit'], [36000, 'A typical airliner cruise', 'l'], [37000, 'The highest a bird has ever been seen flying', 'l'],
    [60000, 'Concorde\u2019s cruise', 'l'], [63000, 'The Armstrong limit', 'l'], [70000, 'A U-2 spy plane', 'l'], [85000, 'An SR-71 Blackbird', 'l'], [102800, 'Joseph Kittinger\u2019s jump in 1960', 'l'], [123523, 'The highest a jet plane has ever flown', 'l'],
    [127852, 'Felix Baumgartner\u2019s jump', 'l'], [135890, 'Alan Eustace\u2019s jump, the highest ever', 'l'], [164042, 'The top of the stratosphere', 'l'],
    [264000, '50 miles, where the US hands out astronaut wings', 'l'], [278871, 'The top of the mesosphere', 'l'], [327360, '62 miles up', 'l']
  ];
  var PRESETS = [
    ['The line', 15840], ['Sea level', 0], ['Summitcrest', 17598], ['Everest', 29032], ['Mount Tayanroken', 32641], ['Airliner cruise', 36000],
    ['Armstrong limit', 63000], ['Baumgartner\u2019s jump', 127852], ['62 miles up', 327360], ['Dead Sea shore', -1412], ['Titanic', -12500], ['Challenger Deep', -35876]
  ];
  var SNAPS = MARKS.map(function (m) { return m[0]; });
  var STEP = { ft: 100, m: 50, mi: 0.1, km: 0.1 }, ROUND = { ft: 10, m: 5, mi: 0.01, km: 0.01 };
  var TRACK = {
    above: 'linear-gradient(90deg, #17C9B8 0%, #FFD447 22%, #FF5FAE 30%, #7A3CFF 44%, #1B1464 66%, #03021A 100%)',
    below: 'linear-gradient(90deg, #3CC8E4 0%, #1273B8 14%, #0A2F6E 32%, #050E33 60%, #01030C 100%)'
  };

  var SB = { alt: 0, mode: 'above', last: { above: 0, below: 0 }, token: 0, dragging: false };
  var altIn = $('alt'), slider = $('slider'), saidTimer = null, typeTimer = null;

  function sig(v) { var r = Math.round(v); if (r === 0) r = 0; return r.toLocaleString('en-US'); }
  function pres(P) { return P >= 1000 ? sig(P / 1000) + '<i>kPa</i>' : sig(P) + '<i>Pa</i>'; }
  function dens(r) {
    var g = r * 1000;
    if (g >= 1) return sig(g) + '<i>g/m\u00B3</i>';
    var mg = r * 1e6;
    if (mg >= 1) return sig(mg) + '<i>mg/m\u00B3</i>';
    return sig(Math.max(r * 1e9, 0)) + '<i>\u00B5g/m\u00B3</i>';
  }
  function share(r) { // ratio to sea level, as words
    var v = r * 100;
    if (v >= 100.5) return Math.round(v) + '% of sea level';
    if (v >= 99.5) return 'the same as sea level';
    if (v >= 1) return Math.round(v) + '% of sea level';
    return 'less than 1% of sea level';
  }
  function pct(r) {
    var v = r * 100;
    if (v >= 1) return Math.round(v) + '%';
    return 'less than 1%';
  }
  var minus = function (n) { return (n < 0 ? '\u2212' : '') + Math.abs(n); };
  function secs(lo, hi) {
    var one = function (s) {
      if (lo >= 60) { var m = s / 60; return String(m >= 10 ? Math.round(m) : Math.round(m * 10) / 10); }
      return String(Math.round(s));
    };
    var a = one(lo), b = one(hi);
    return (a === b ? a : a + '\u2013' + b) + '<i>' + (lo >= 60 ? 'min' : 'sec') + '</i>';
  }
  function setG(id, html, sub, cls) {
    var g = $(id), b = g.querySelector('b');
    b.innerHTML = html;
    b.className = b.textContent.length > 9 ? 'long' : '';
    g.querySelector('small').textContent = sub;
    g.className = g.className.replace(/ (good|warn|bad)/g, '') + (cls ? ' ' + cls : '');
  }
  function sizeInput() {
    var mir = $('altMirror');
    mir.textContent = altIn.value || '0';
    altIn.style.width = (mir.offsetWidth + 6) + 'px';
  }
  function say(msg) {
    $('said').textContent = msg;
    clearTimeout(saidTimer);
    if (msg) saidTimer = setTimeout(function () { $('said').textContent = ''; }, 4500);
  }

  function refresh(force) {
    var ft = SB.alt, unit = state.unit, below = SB.mode === 'below';
    if (force || document.activeElement !== altIn) { altIn.value = altStr(ft, unit); sizeInput(); }
    $('altUnit').textContent = unit;
    $('others').innerHTML = UNITS.filter(function (u) { return u !== unit; }).map(function (u) { return '<span>' + altStr(ft, u) + ' ' + u + '</span>'; }).join('');
    if (!SB.dragging) slider.value = Math.round(Math.sqrt(Math.abs(ft) / (below ? -MAX_DOWN : MAX_UP)) * 2000);
    slider.style.setProperty('--trackgrad', TRACK[SB.mode]);
    document.querySelectorAll('[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === SB.mode)); });
    $('endB').textContent = altStr(below ? MAX_DOWN : MAX_UP, unit) + ' ' + unit;
    document.querySelectorAll('#presets button').forEach(function (b) { b.setAttribute('aria-pressed', String(Math.abs(+b.getAttribute('data-ft') - ft) < 0.5)); });

    // zone and feel
    var zones = below ? ZONES_DOWN : ZONES_UP, a = Math.abs(ft), zi = 0;
    for (var i = 0; i < zones.length; i++) if (a >= zones[i][0]) zi = i;
    $('zone').textContent = zones[zi][1];
    $('feelTitle').textContent = zones[zi][1];
    $('feelText').textContent = zones[zi][2];

    // numbers
    if (PLANET === 'gaia') gaiaNumbers(ft, below); else earthNumbers(ft, below);

    // the place at this height, and the next one each way
    renderPlace();
    if (reduce || !sceneRunning) draw(SB.alt, 0);
    try { document.dispatchEvent(new CustomEvent('stratos-alt', { detail: { ft: ft, unit: unit, zone: $('zone').textContent } })); } catch (err) {}
  }
  function earthNumbers(ft, below) {
    $('gSl').textContent = 'Simulated SpO2'; $('gFl').textContent = 'FAA performance time';
    $('gE').hidden = true; $('gK').hidden = true;
    var z = ft * 0.3048, A = PHYS.atm(z), B = PHYS.boil(A.P), s = PHYS.spo2(A.P), e = PHYS.ept(ft), o2 = 0.2095 * A.P / 1000;
    var tC = Math.round(A.T - 273.15), tF = Math.round((A.T - 273.15) * 1.8 + 32);
    var water = 101325 + 1025 * 9.80665 * Math.max(0, -z);
    if (below) {
      $('feelNow').textContent = 'In the water, about ' + num(water / 101325, water / 101325 < 100 ? 1 : 0) + ' atmospheres are pressing on you. If this were a dry shaft open to the sky instead, the air would be about ' + minus(tF) + '\u00B0F (' + minus(tC) + '\u00B0C) and ' + Math.round(A.rho / 1.225) + ' times as thick as at the beach.';
    } else {
      $('feelNow').textContent = 'About ' + minus(tF) + '\u00B0F (' + minus(tC) + '\u00B0C) outside on an average day. ' +
        (ft < 63000 ? 'Each breath carries ' + pct(A.P / 101325) + ' of the oxygen it would at sea level.' : 'The air pressure is ' + pct(A.P / 101325) + ' of what it is at sea level.');
    }
    $('gPl').textContent = below ? 'Pressure in open air' : 'Pressure';
    setG('gP', pres(A.P), share(A.P / 101325).replace(/^./, function (c) { return c.toUpperCase(); }) + '.');
    setG('gD', dens(A.rho), share(A.rho / 1.225).replace(/^./, function (c) { return c.toUpperCase(); }) + '.');
    setG('gS', Math.round(s) + '<i>%</i>',
      (below && s >= 98.5) ? 'Maxed out. There is more oxygen here than your blood can carry.' : s >= 94 ? 'About what you would read at the beach.' : s >= 88 ? 'Normal for people who live this high.' : s >= 75 ? 'Low. Acclimatized people function here, slowly.' :
      s >= 40 ? 'Dangerous without bottled oxygen.' : s > 0.5 ? 'You pass out fast without a mask.' : 'No usable oxygen. Pressure suit or nothing.',
      s >= 94 ? 'good' : (s >= 80 ? 'warn' : 'bad'));
    var bC = B.K - 273.15, bF = bC * 1.8 + 32;
    setG('gB', (bF < 0 ? '\u2212' : '') + num(Math.abs(bF), 0) + '<i>\u00B0F</i>',
      (bC < 0 ? '\u2212' : '') + num(Math.abs(bC), 0) + '\u00B0C, ' + num(B.K, 0) + ' K' +
      (B.ice ? '. Liquid water can\u2019t exist here, so ice turns straight to vapor.' : (Math.abs(bC - 37) < 1 ? '. That is body temperature.' : (bC < 36 ? '. Cooler than your body.' : ''))));
    setG('gO', pres(o2 * 1000), share(o2 / 21.2276).replace(/^./, function (c) { return c.toUpperCase(); }) + '.');
    if (e) setG('gF', secs(e[0], e[1]), 'How long you can think straight without extra oxygen.', e[1] < 150 ? 'bad' : 'warn');
    else setG('gF', 'No limit', ft >= 14000 ? 'None listed, but FAA rules keep pilots on oxygen the whole time above 14,000 ft.' :
      ft >= 12500 ? 'None listed, but FAA rules put pilots on oxygen after 30 minutes above 12,500 ft.' : 'The FAA table starts at 18,000 ft.', 'good');
    $('gW').hidden = !below;
    if (below) setG('gW', pres(water), num(water / 101325, water / 101325 < 100 ? 1 : 0) + ' atmospheres, or about ' + num(water / 6894.757, 0) + ' pounds on every square inch.');
    $('fine').textContent = below ? 'The six air tiles treat this depth as a dry shaft open to the sky. The ocean tile is the real water pressure.' : '';
  }

  function setAlt(ft, passing) {
    ft = Math.max(MAX_DOWN, Math.min(MAX_UP, ft));
    SB.alt = ft;
    if (ft < 0) SB.mode = 'below'; else if (ft > 0) SB.mode = 'above';
    if (!passing) SB.last[SB.mode] = ft;
    refresh();
  }
  function flyTo(ft, name) {
    var to = Math.max(MAX_DOWN, Math.min(MAX_UP, ft));
    if (ft > MAX_UP) say('That is past the top of the sandbox, so you are at ' + altStr(MAX_UP, state.unit) + ' ' + state.unit + '.');
    else if (ft < MAX_DOWN) say('Nothing on ' + (PLANET === 'gaia' ? 'Gaia' : 'Earth') + ' goes deeper than the Challenger Deep, so you are at the bottom.');
    else if (name) say('Standing at ' + name + '.');
    var from = SB.alt, token = ++SB.token;
    if (reduce || Math.abs(to - from) < 1) { setAlt(to); return; }
    var dur = 380 + 760 * Math.min(1, Math.sqrt(Math.abs(to - from) / 120000)), t0 = null;
    function step(t) {
      if (token !== SB.token) return;
      if (!t0) t0 = t;
      var p = Math.min(1, (t - t0) / dur), ez = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      if (p >= 1) setAlt(to); else setAlt(from + (to - from) * ez, true);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* typing */
  function commit(blurAfter) {
    clearTimeout(typeTimer);
    if (altIn.value === altStr(SB.alt, state.unit)) { if (blurAfter) altIn.blur(); return; }
    var raw = altIn.value.trim().toLowerCase().replace(/[,\s]/g, '').replace(/\u2212/g, '-');
    var um = raw.match(/(feet|foot|ft|kilometers|kilometres|km|miles|mile|mi|meters|metres|m)$/);
    if (um) {
      raw = raw.slice(0, -um[0].length);
      var nu = /^(feet|foot|ft)$/.test(um[0]) ? 'ft' : (/^k/.test(um[0]) ? 'km' : (/^mi/.test(um[0]) ? 'mi' : 'm'));
      if (nu !== state.unit) setUnit(nu);
    }
    var v = parseFloat(raw);
    if (isNaN(v)) { if (blurAfter) refresh(true); return; }
    if (SB.mode === 'below' && v > 0 && raw.charAt(0) !== '+') v = -v;
    flyTo(v / PER_FT[state.unit]);
    if (blurAfter) { altIn.blur(); }
  }
  altIn.addEventListener('focus', function () { setTimeout(function () { try { altIn.select(); } catch (err) {} }, 0); });
  altIn.addEventListener('input', function () { sizeInput(); clearTimeout(typeTimer); typeTimer = setTimeout(function () { commit(false); }, 800); });
  altIn.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); commit(true); } });
  altIn.addEventListener('blur', function () { commit(false); setTimeout(function () { refresh(true); }, 0); });

  /* slider */
  slider.addEventListener('input', function () {
    SB.dragging = true; SB.token++;
    var below = SB.mode === 'below', max = below ? -MAX_DOWN : MAX_UP, p = +slider.value / 2000, a = max * p * p, snapped = false;
    for (var i = 0; i < SNAPS.length; i++) {
      var sv = SNAPS[i];
      if ((below && sv > 0) || (!below && sv < 0)) continue;
      if (Math.abs(Math.sqrt(Math.abs(sv) / max) - p) < 0.0045) { a = Math.abs(sv); snapped = true; break; }
    }
    if (!snapped) { var r = ROUND[state.unit] / PER_FT[state.unit]; a = Math.min(max, Math.round(a / r) * r); }
    SB.alt = below ? -a : a;
    if (a > 0) SB.last[SB.mode] = SB.alt;
    refresh(true);
  });
  var endDrag = function () { if (SB.dragging) { SB.dragging = false; refresh(true); } };
  slider.addEventListener('change', endDrag);
  slider.addEventListener('pointerup', endDrag);
  slider.addEventListener('touchend', endDrag);

  /* above / below, nudges, presets */
  document.querySelectorAll('[data-mode]').forEach(function (b) {
    b.addEventListener('click', function () {
      var m = b.getAttribute('data-mode');
      if (m === SB.mode) return;
      var to = SB.last[m];
      if (to === 0) { SB.token++; SB.alt = 0; SB.mode = m; refresh(true); } else flyTo(to);
    });
  });
  function nudge(dir) {
    var st = STEP[state.unit], v = SB.alt * PER_FT[state.unit];
    v = (dir > 0 ? Math.floor(v / st + 1e-9) + 1 : Math.ceil(v / st - 1e-9) - 1) * st;
    SB.token++;
    setAlt(v / PER_FT[state.unit]);
    refresh(true);
  }
  $('up').addEventListener('click', function () { nudge(1); });
  $('down').addEventListener('click', function () { nudge(-1); });
  function buildPresets() {
    $('presets').innerHTML = PRESETS.map(function (p) { return '<button type="button" data-ft="' + p[1] + '" aria-pressed="false">' + esc(p[0]) + '</button>'; }).join('');
  }
  buildPresets();
  $('presets').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-ft]');
    if (b) flyTo(+b.getAttribute('data-ft'));
  });

  var PICS = {"w":576,"h":324,"cols":4,"rows":5,"earth":{"s":["e-00.62d90cc8.webp","e-01.7941582b.webp","e-02.3677e4e2.webp","e-03.86908fff.webp","e-04.81e7b1ad.webp","e-05.935fee24.webp","e-06.62464c2e.webp","e-07.2a28ee9f.webp","e-08.d2632eac.webp","e-09.7a1ea21e.webp","e-10.195acc4e.webp","e-11.c4bc0d62.webp","e-12.63e1f4b3.webp","e-13.f0f65e98.webp","e-14.44713830.webp","e-15.ab5ff732.webp","e-16.b737e106.webp","e-17.b0120e80.webp"],"k":{"challenger-deep":[0,0,-1,"a"],"horizon-deep":[0,1,-1,"a"],"galathea-depth":[0,2,-1,"a"],"kermadec-trench":[0,3,-1,"a"],"milwaukee-deep":[0,4,0,"p"],"the-deepest-fish-ever-filmed":[0,5,-1,"a"],"cayman-trough":[0,6,-1,"a"],"factorian-deep":[0,7,-1,"a"],"java-trench":[0,8,-1,"a"],"wreck-of-the-uss-samuel-b-roberts":[0,9,1,"p"],"wreck-of-the-uss-johnston":[0,10,-1,"a"],"the-start-of-the-hadal-zone":[0,11,-1,"a"],"molloy-deep":[0,12,-1,"a"],"calypso-deep":[0,13,-1,"a"],"wreck-of-the-bismarck":[0,14,2,"p"],"the-start-of-the-abyss":[0,15,-1,"a"],"wreck-of-the-titanic":[0,16,3,"p"],"the-average-depth-of-the-ocean":[0,17,-1,"a"],"the-deepest-whale-dive-on-record":[0,18,-1,"a"],"the-end-of-the-twilight-zone":[0,19,-1,"a"],"dead-sea-shore":[1,0,4,"p"],"the-deepest-scuba-dive-ever":[1,1,-1,"a"],"jericho":[1,2,5,"p"],"the-end-of-the-sunlight-zone":[1,3,-1,"a"],"lake-assal":[1,4,6,"p"],"turpan-depression":[1,5,7,"p"],"qattara-depression":[1,6,8,"p"],"danakil-depression":[1,7,9,"p"],"laguna-del-carbon":[1,8,-1,"a"],"badwater-basin":[1,9,10,"p"],"furnace-creek":[1,10,11,"p"],"baku":[1,11,12,"p"],"caspian-sea":[1,12,13,"p"],"kati-thandalake-eyre":[1,13,14,"p"],"amsterdam":[1,14,15,"p"],"sea-level":[1,15,-1,"a"],"miami":[1,16,16,"p"],"new-york-city":[1,17,17,"p"],"london":[1,18,18,"p"],"mumbai":[1,19,19,"p"],"rome":[2,0,20,"p"],"cairo":[2,1,21,"p"],"buenos-aires":[2,2,22,"p"],"berlin":[2,3,23,"p"],"paris":[2,4,24,"p"],"seoul":[2,5,25,"p"],"tokyo":[2,6,26,"p"],"beijing":[2,7,27,"p"],"los-angeles":[2,8,28,"p"],"toronto":[2,9,29,"p"],"clifton-park":[2,10,30,"p"],"oneida-lake":[2,11,31,"p"],"syracuse":[2,12,32,"p"],"burnt-hills":[2,13,33,"p"],"dallas":[2,14,34,"p"],"moscow":[2,15,35,"p"],"chicago":[2,16,36,"p"],"lake-superior":[2,17,37,"p"],"delhi":[2,18,38,"p"],"atlanta":[2,19,39,"p"],"phoenix":[3,0,40,"p"],"lake-geneva":[3,1,41,"p"],"lake-baikal":[3,2,42,"p"],"lake-placid":[3,3,43,"p"],"santiago":[3,4,44,"p"],"canberra":[3,5,45,"p"],"las-vegas":[3,6,46,"p"],"madrid":[3,7,47,"p"],"jerusalem":[3,8,48,"p"],"sao-paulo":[3,9,49,"p"],"lake-tanganyika":[3,10,50,"p"],"the-tip-of-the-burj-khalifa":[3,11,51,"p"],"uluru":[3,12,52,"p"],"andorra-la-vella":[3,13,53,"p"],"calgary":[3,14,54,"p"],"table-mountain":[3,15,55,"p"],"lake-victoria":[3,16,56,"p"],"brasilia":[3,17,57,"p"],"great-salt-lake":[3,18,58,"p"],"mount-vesuvius":[3,19,59,"p"],"salt-lake-city":[4,0,60,"p"],"ben-nevis":[4,1,61,"p"],"ulaanbaatar":[4,2,62,"p"],"kathmandu":[4,3,63,"p"],"whiteface-mountain":[4,4,64,"p"],"davos":[4,5,65,"p"],"guadalajara":[4,6,66,"p"],"kigali":[4,7,67,"p"],"coors-field":[4,8,68,"p"],"zermatt":[4,9,69,"p"],"denver":[4,10,70,"p"],"empower-field-at-mile-high":[4,11,71,"p"],"albuquerque":[4,12,72,"p"],"mount-marcy":[4,13,73,"p"],"windhoek":[4,14,74,"p"],"johannesburg":[4,15,75,"p"],"kabul":[4,16,76,"p"],"nairobi":[4,17,77,"p"],"st-moritz":[4,18,78,"p"],"colorado-springs":[4,19,79,"p"],"cheyenne":[5,0,80,"p"],"crater-lake":[5,1,81,"p"],"kunming":[5,2,82,"p"],"lake-tahoe":[5,3,83,"p"],"mount-washington":[5,4,84,"p"],"mount-mitchell":[5,5,85,"p"],"darjeeling":[5,6,86,"p"],"flagstaff":[5,7,87,"p"],"santa-fe":[5,8,88,"p"],"mount-kosciuszko":[5,9,89,"p"],"mexico-city":[5,10,90,"p"],"estadio-azteca":[5,11,91,"p"],"sanaa":[5,12,92,"p"],"xining":[5,13,93,"p"],"asmara":[5,14,94,"p"],"thimphu":[5,15,95,"p"],"arequipa":[5,16,96,"p"],"addis-ababa":[5,17,97,"p"],"yellowstone-lake":[5,18,98,"p"],"machu-picchu":[5,19,99,"p"],"mount-st-helens":[6,0,100,"p"],"cochabamba":[6,1,101,"p"],"bogota":[6,2,102,"p"],"telluride":[6,3,103,"p"],"sucre":[6,4,104,"p"],"the-south-pole":[6,5,105,"p"],"quito":[6,6,106,"p"],"mount-olympus":[6,7,107,"p"],"breckenridge":[6,8,108,"p"],"leadville":[6,9,109,"p"],"selvak":[6,10,-1,"a"],"alma":[6,11,110,"p"],"ohwenkara":[6,12,-1,"a"],"cusco":[6,13,111,"p"],"eisenhower-tunnel":[6,14,112,"p"],"mount-hood":[6,15,113,"p"],"namche-bazaar":[6,16,114,"p"],"jungfraujoch-station":[6,17,115,"p"],"vostok-station":[6,18,-1,"a"],"sicuani":[6,19,116,"p"],"estadio-hernando-siles":[7,0,117,"p"],"murghob":[7,1,118,"p"],"la-paz":[7,2,119,"p"],"lhasa":[7,3,120,"p"],"uyuni":[7,4,121,"p"],"huancavelica":[7,5,122,"p"],"santo-tomas":[7,6,-1,"a"],"colorandoa-springs":[7,7,-1,"a"],"gyegu":[7,8,123,"p"],"oruro":[7,9,124,"p"],"trail-ridge-road-the-high-point":[7,10,125,"p"],"teide":[7,11,126,"p"],"aoraki-mount-cook":[7,12,127,"p"],"la-oroya":[7,13,128,"p"],"cliffton-mesa":[7,14,-1,"a"],"olacapato":[7,15,129,"p"],"san-antonio-de-los-cobres":[7,16,130,"p"],"mount-fuji":[7,17,131,"p"],"blackened-hills":[7,18,-1,"a"],"colorandoas-oxygen-line":[7,19,-1,"a"],"desaguadero":[8,0,132,"p"],"lake-titicaca":[8,1,133,"p"],"puno":[8,2,134,"p"],"juliaca":[8,3,135,"p"],"huancane":[8,4,136,"p"],"shigatse":[8,5,137,"p"],"aiguille-du-midi":[8,6,138,"p"],"yunguyo":[8,7,139,"p"],"huarina":[8,8,140,"p"],"laya":[8,9,-1,"a"],"tiwanaku":[8,10,141,"p"],"rinconada":[8,11,-1,"a"],"azangaro":[8,12,-1,"a"],"ilave":[8,13,-1,"a"],"juli":[8,14,142,"p"],"viacha":[8,15,143,"p"],"putina":[8,16,144,"p"],"lampa":[8,17,145,"p"],"llallagua":[8,18,146,"p"],"ayaviri":[8,19,147,"p"],"yauri":[9,0,148,"p"],"coranzuli":[9,1,-1,"a"],"catua":[9,2,-1,"a"],"castrovirreyna":[9,3,149,"p"],"dolpa":[9,4,150,"p"],"eiger":[9,5,151,"p"],"huanuni":[9,6,152,"p"],"el-aguilar":[9,7,-1,"a"],"ohwensennaha":[9,8,-1,"a"],"chatyndy":[9,9,-1,"a"],"gaocheng-litang":[9,10,153,"p"],"el-alto-international-airport":[9,11,154,"p"],"potosi":[9,12,155,"p"],"dome-a":[9,13,-1,"a"],"mount-kinabalu":[9,14,156,"p"],"jama":[9,15,157,"p"],"durbuk":[9,16,-1,"a"],"nyoma":[9,17,158,"p"],"junin":[9,18,159,"p"],"ampultun":[9,19,-1,"a"],"annapurna-base-camp":[10,0,160,"p"],"el-alto":[10,1,161,"p"],"mauna-loa":[10,2,162,"p"],"colquechaca":[10,3,-1,"a"],"colorandoa-city":[10,4,-1,"a"],"grand-teton":[10,5,163,"p"],"ngari-shiquanhe":[10,6,-1,"a"],"aspenwood":[10,7,-1,"a"],"mauna-kea":[10,8,164,"p"],"sovrn-arena":[10,9,-1,"a"],"pangong-tso":[10,10,165,"p"],"demchok":[10,11,-1,"a"],"kibber":[10,12,166,"p"],"khuldo":[10,13,-1,"a"],"laguna-colorada":[10,14,167,"p"],"ating":[10,15,-1,"a"],"pagri":[10,16,-1,"a"],"pikes-peak":[10,17,168,"p"],"hankar":[10,18,169,"p"],"macusani":[10,19,-1,"a"],"mount-shasta":[11,0,170,"p"],"cerro-de-pasco":[11,1,171,"p"],"mina-pirquitas":[11,2,-1,"a"],"achirik":[11,3,-1,"a"],"cojata":[11,4,-1,"a"],"chharka":[11,5,172,"p"],"estadio-daniel-alcides-carrion":[11,6,-1,"a"],"mount-rainier":[11,7,173,"p"],"parinacota":[11,8,-1,"a"],"mount-elbert":[11,9,174,"p"],"dingboche":[11,10,175,"p"],"daocheng-yading-airport":[11,11,176,"p"],"mount-whitney":[11,12,177,"p"],"fatahi":[11,13,-1,"a"],"quzong":[11,14,-1,"a"],"matterhorn":[11,15,178,"p"],"summitbrook":[11,16,-1,"a"],"hanle":[11,17,179,"p"],"nagqu":[11,18,180,"p"],"cyrillo":[11,19,-1,"a"],"oneywaka-lake":[12,0,-1,"a"],"tso-moriri":[12,1,181,"p"],"pyratech-arena":[12,2,-1,"a"],"karzok":[12,3,182,"p"],"komic":[12,4,183,"p"],"lake-manasarovar":[12,5,184,"p"],"ospero":[12,6,-1,"a"],"lake-rokentario":[12,7,-1,"a"],"condoroma":[12,8,-1,"a"],"ananea":[12,9,-1,"a"],"folston-field":[12,10,-1,"a"],"domar":[12,11,-1,"a"],"phinaya":[12,12,-1,"a"],"bouldren":[12,13,-1,"a"],"amdo":[12,14,185,"p"],"namtso":[12,15,186,"p"],"yanshiping":[12,16,-1,"a"],"coalinga":[12,17,-1,"a"],"lake-erawie":[12,18,-1,"a"],"lungring":[12,19,-1,"a"],"santa-barbara":[13,0,187,"p"],"mont-blanc":[13,1,188,"p"],"wenquan":[13,2,-1,"a"],"puncak-jaya":[13,3,189,"p"],"vinson-massif":[13,4,190,"p"],"tilicho-lake":[13,5,191,"p"],"lobuche":[13,6,192,"p"],"shuanghu":[13,7,-1,"a"],"rongbuk-monastery":[13,8,193,"p"],"colorandoas-treeline":[13,9,-1,"a"],"chasangcun":[13,10,-1,"a"],"alma-observatory":[13,11,194,"p"],"tanggula-railway-station":[13,12,195,"p"],"tuiwa":[13,13,-1,"a"],"la-rinconada":[13,14,196,"p"],"everest-north-base-camp":[13,15,197,"p"],"mount-kenya":[13,16,198,"p"],"rinconada-alta":[13,17,-1,"a"],"skawenta":[13,18,-1,"a"],"bressler":[13,19,-1,"a"],"teyakenroken":[14,0,-1,"a"],"luxora":[14,1,-1,"a"],"axspororidge":[14,2,-1,"a"],"khardung-la":[14,3,199,"p"],"summitcrest":[14,4,-1,"a"],"everest-south-base-camp":[14,5,200,"p"],"thorong-la":[14,6,201,"p"],"the-long-term-limit-for-human-life":[14,7,-1,"a"],"pico-de-orizaba":[14,8,202,"p"],"mount-elbrus":[14,9,203,"p"],"kala-patthar":[14,10,204,"p"],"umling-la":[14,11,-1,"a"],"kilimanjaro":[14,12,205,"p"],"cotopaxi":[14,13,206,"p"],"mount-logan":[14,14,207,"p"],"everest-camp-i":[14,16,208,"p"],"denali":[14,17,209,"p"],"rinconada-altas-highest-mine-shafts":[14,18,-1,"a"],"chimborazo":[14,19,210,"p"],"everest-camp-ii":[15,0,211,"p"],"mount-kailash":[15,1,212,"p"],"huascaran":[15,2,213,"p"],"ama-dablam":[15,3,214,"p"],"ojos-del-salado":[15,4,215,"p"],"aconcagua":[15,5,216,"p"],"pumori":[15,6,217,"p"],"everest-camp-iii":[15,7,-1,"a"],"jengish-chokusu":[15,8,218,"p"],"ismoil-somoni-peak":[15,9,219,"p"],"namcha-barwa":[15,10,220,"p"],"nanda-devi":[15,11,221,"p"],"masherbrum":[15,12,222,"p"],"nuptse":[15,13,223,"p"],"everest-camp-iv":[15,14,224,"p"],"gyachung-kang":[15,15,225,"p"],"tokorai":[15,16,-1,"a"],"the-death-zone-8-000-meters":[15,17,-1,"a"],"shishapangma":[15,18,226,"p"],"gasherbrum-ii":[15,19,227,"p"],"broad-peak":[16,0,228,"p"],"gasherbrum-i":[16,1,229,"p"],"annapurna":[16,2,230,"p"],"nanga-parbat":[16,3,231,"p"],"tsikaronwaheh":[16,4,-1,"a"],"manaslu":[16,5,232,"p"],"dhaulagiri":[16,6,233,"p"],"hayonwenda":[16,7,-1,"a"],"cho-oyu":[16,8,234,"p"],"katshendaron":[16,9,-1,"a"],"makalu":[16,10,235,"p"],"lhotse":[16,11,236,"p"],"kangchenjunga":[16,12,237,"p"],"k2":[16,13,238,"p"],"mount-everest":[16,14,239,"p"],"mount-ohwenroken":[16,15,-1,"a"],"a-typical-airliner-cruise":[16,16,-1,"a"],"the-highest-a-bird-has-ever-been-seen-flying":[16,17,-1,"a"],"concordes-cruise":[16,18,-1,"a"],"the-armstrong-limit":[16,19,-1,"a"],"a-u-2-spy-plane":[17,0,-1,"a"],"an-sr-71-blackbird":[17,1,-1,"a"],"joseph-kittingers-jump-in-1960":[17,2,-1,"a"],"the-highest-a-jet-plane-has-ever-flown":[17,3,-1,"a"],"felix-baumgartners-jump":[17,4,-1,"a"],"alan-eustaces-jump-the-highest-ever":[17,5,-1,"a"],"the-top-of-the-stratosphere":[17,6,-1,"a"],"50-miles-where-the-us-hands-out-astronaut-wings":[17,7,-1,"a"],"the-top-of-the-mesosphere":[17,8,-1,"a"],"62-miles-up":[17,9,-1,"a"],"ohnerakaga-kahtenhsa":[14,15,-1,"a"],"ionkhia-tenhsa":[14,15,-1,"a"],"onkwehonwe-kahtenhsa":[14,7,-1,"a"]}},"gaia":{"s":["g-00.b7cad3ea.webp","g-01.7a5fc4f4.webp","g-02.e780883a.webp","g-03.dff602ad.webp","g-04.11269487.webp","g-05.bc00c329.webp","g-06.0404b325.webp","g-07.13702078.webp","g-08.186843d5.webp","g-09.8c69a22c.webp","g-10.92f59298.webp","g-11.9ef49295.webp","g-12.78caaf33.webp","g-13.2a3daff9.webp","g-14.7ab29698.webp","g-15.328bdcab.webp","g-16.4c43f464.webp"],"k":{"challenger-deep":[0,0,-1,"a"],"horizon-deep":[0,1,-1,"ga"],"galathea-depth":[0,2,-1,"ga"],"kermadec-trench":[0,3,-1,"ga"],"milwaukee-deep":[0,4,0,"g"],"cayman-trough":[0,5,-1,"ga"],"factorian-deep":[0,6,-1,"ga"],"java-trench":[0,7,-1,"ga"],"wreck-of-the-uss-samuel-b-roberts":[0,8,1,"g"],"wreck-of-the-uss-johnston":[0,9,-1,"ga"],"the-start-of-the-hadal-zone":[0,10,-1,"ga"],"molloy-deep":[0,11,-1,"ga"],"calypso-deep":[0,12,-1,"ga"],"wreck-of-the-bismarck":[0,13,2,"g"],"the-start-of-the-abyss":[0,14,-1,"ga"],"wreck-of-the-titanic":[0,15,-1,"a"],"the-average-depth-of-the-ocean":[0,16,-1,"ga"],"dead-sea-shore":[0,17,-1,"a"],"jericho":[0,18,5,"g"],"lake-assal":[0,19,6,"g"],"turpan-depression":[1,0,7,"g"],"qattara-depression":[1,1,8,"g"],"danakil-depression":[1,2,9,"g"],"laguna-del-carbon":[1,3,-1,"ga"],"the-end-of-the-twilight-zone":[1,4,-1,"ga"],"badwater-basin":[1,5,10,"g"],"furnace-creek":[1,6,11,"g"],"baku":[1,7,12,"g"],"caspian-sea":[1,8,13,"g"],"the-end-of-the-sunlight-zone":[1,9,-1,"ga"],"kati-thandalake-eyre":[1,10,14,"g"],"amsterdam":[1,11,15,"g"],"sea-level":[1,12,-1,"a"],"the-top-of-the-great-stair":[1,13,-1,"a"],"miami":[1,14,16,"g"],"new-york-city":[1,15,17,"g"],"london":[1,16,18,"g"],"mumbai":[1,17,19,"g"],"rome":[1,18,20,"g"],"cairo":[1,19,21,"g"],"buenos-aires":[2,0,22,"g"],"berlin":[2,1,23,"g"],"paris":[2,2,24,"g"],"seoul":[2,3,25,"g"],"tokyo":[2,4,26,"g"],"beijing":[2,5,27,"g"],"los-angeles":[2,6,28,"g"],"toronto":[2,7,29,"g"],"clifton-park":[2,8,30,"g"],"oneida-lake":[2,9,31,"g"],"syracuse":[2,10,32,"g"],"burnt-hills":[2,11,33,"g"],"dallas":[2,12,34,"g"],"moscow":[2,13,35,"g"],"chicago":[2,14,36,"g"],"lake-superior":[2,15,37,"g"],"delhi":[2,16,38,"g"],"atlanta":[2,17,39,"g"],"phoenix":[2,18,40,"g"],"lake-geneva":[2,19,41,"g"],"lake-baikal":[3,0,42,"g"],"lake-placid":[3,1,43,"g"],"santiago":[3,2,44,"g"],"canberra":[3,3,45,"g"],"las-vegas":[3,4,46,"g"],"madrid":[3,5,47,"g"],"jerusalem":[3,6,48,"g"],"sao-paulo":[3,7,49,"g"],"lake-tanganyika":[3,8,50,"g"],"the-tip-of-the-burj-khalifa":[3,9,51,"g"],"average-ground-on-gaia":[3,10,-1,"a"],"uluru":[3,11,52,"g"],"andorra-la-vella":[3,12,53,"g"],"calgary":[3,13,54,"g"],"table-mountain":[3,14,55,"g"],"lake-victoria":[3,15,56,"g"],"brasilia":[3,16,57,"g"],"great-salt-lake":[3,17,58,"g"],"mount-vesuvius":[3,18,59,"g"],"salt-lake-city":[3,19,60,"g"],"ben-nevis":[4,0,61,"g"],"ulaanbaatar":[4,1,62,"g"],"kathmandu":[4,2,63,"g"],"whiteface-mountain":[4,3,64,"g"],"davos":[4,4,65,"g"],"guadalajara":[4,5,66,"g"],"kigali":[4,6,67,"g"],"coors-field":[4,7,68,"g"],"zermatt":[4,8,69,"g"],"denver":[4,9,-1,"a"],"empower-field-at-mile-high":[4,10,71,"g"],"albuquerque":[4,11,72,"g"],"mount-marcy":[4,12,73,"g"],"windhoek":[4,13,74,"g"],"johannesburg":[4,14,75,"g"],"kabul":[4,15,76,"g"],"nairobi":[4,16,77,"g"],"st-moritz":[4,17,78,"g"],"colorado-springs":[4,18,79,"g"],"cheyenne":[4,19,80,"g"],"crater-lake":[5,0,81,"g"],"kunming":[5,1,82,"g"],"lake-tahoe":[5,2,83,"g"],"mount-washington":[5,3,84,"g"],"mount-mitchell":[5,4,85,"g"],"darjeeling":[5,5,86,"g"],"flagstaff":[5,6,87,"g"],"santa-fe":[5,7,88,"g"],"mount-kosciuszko":[5,8,89,"g"],"mexico-city":[5,9,90,"g"],"estadio-azteca":[5,10,91,"g"],"sanaa":[5,11,92,"g"],"xining":[5,12,93,"g"],"asmara":[5,13,94,"g"],"thimphu":[5,14,95,"g"],"arequipa":[5,15,96,"g"],"addis-ababa":[5,16,97,"g"],"yellowstone-lake":[5,17,98,"g"],"machu-picchu":[5,18,99,"g"],"mount-st-helens":[5,19,100,"g"],"cochabamba":[6,0,101,"g"],"bogota":[6,1,102,"g"],"telluride":[6,2,103,"g"],"sucre":[6,3,104,"g"],"the-south-pole":[6,4,105,"g"],"quito":[6,5,106,"g"],"mount-olympus":[6,6,107,"g"],"breckenridge":[6,7,108,"g"],"leadville":[6,8,109,"g"],"selvak":[6,9,-1,"ga"],"alma":[6,10,110,"g"],"ohwenkara":[6,11,-1,"ga"],"cusco":[6,12,111,"g"],"eisenhower-tunnel":[6,13,112,"g"],"mount-hood":[6,14,113,"g"],"namche-bazaar":[6,15,114,"g"],"jungfraujoch-station":[6,16,115,"g"],"vostok-station":[6,17,-1,"ga"],"sicuani":[6,18,116,"g"],"estadio-hernando-siles":[6,19,117,"g"],"murghob":[7,0,118,"g"],"la-paz":[7,1,119,"g"],"lhasa":[7,2,120,"g"],"uyuni":[7,3,121,"g"],"huancavelica":[7,4,122,"g"],"santo-tomas":[7,5,-1,"ga"],"colorandoa-springs":[7,6,-1,"ga"],"gyegu":[7,7,123,"g"],"oruro":[7,8,124,"g"],"trail-ridge-road-the-high-point":[7,9,125,"g"],"teide":[7,10,126,"g"],"aoraki-mount-cook":[7,11,127,"g"],"la-oroya":[7,12,128,"g"],"cliffton-mesa":[7,13,-1,"ga"],"olacapato":[7,14,129,"g"],"san-antonio-de-los-cobres":[7,15,130,"g"],"mount-fuji":[7,16,131,"g"],"blackened-hills":[7,17,-1,"ga"],"desaguadero":[7,18,132,"g"],"lake-titicaca":[7,19,133,"g"],"puno":[8,0,134,"g"],"juliaca":[8,1,135,"g"],"huancane":[8,2,136,"g"],"shigatse":[8,3,137,"g"],"aiguille-du-midi":[8,4,138,"g"],"yunguyo":[8,5,139,"g"],"huarina":[8,6,140,"g"],"laya":[8,7,-1,"ga"],"tiwanaku":[8,8,141,"g"],"rinconada":[8,9,-1,"ga"],"azangaro":[8,10,-1,"ga"],"ilave":[8,11,-1,"ga"],"juli":[8,12,142,"g"],"viacha":[8,13,143,"g"],"putina":[8,14,144,"g"],"lampa":[8,15,145,"g"],"llallagua":[8,16,146,"g"],"ayaviri":[8,17,147,"g"],"yauri":[8,18,148,"g"],"coranzuli":[8,19,-1,"ga"],"catua":[9,0,-1,"ga"],"castrovirreyna":[9,1,149,"g"],"dolpa":[9,2,150,"g"],"eiger":[9,3,151,"g"],"huanuni":[9,4,152,"g"],"el-aguilar":[9,5,-1,"ga"],"ohwensennaha":[9,6,-1,"ga"],"chatyndy":[9,7,-1,"ga"],"gaocheng-litang":[9,8,153,"g"],"el-alto-international-airport":[9,9,154,"g"],"potosi":[9,10,155,"g"],"dome-a":[9,11,-1,"ga"],"mount-kinabalu":[9,12,156,"g"],"jama":[9,13,157,"g"],"durbuk":[9,14,-1,"ga"],"nyoma":[9,15,158,"g"],"junin":[9,16,159,"g"],"ampultun":[9,17,-1,"ga"],"annapurna-base-camp":[9,18,160,"g"],"el-alto":[9,19,161,"g"],"mauna-loa":[10,0,162,"g"],"colquechaca":[10,1,-1,"ga"],"colorandoa-city":[10,2,-1,"ga"],"grand-teton":[10,3,163,"g"],"ngari-shiquanhe":[10,4,-1,"ga"],"aspenwood":[10,5,-1,"ga"],"mauna-kea":[10,6,164,"g"],"sovrn-arena":[10,7,-1,"ga"],"pangong-tso":[10,8,165,"g"],"demchok":[10,9,-1,"ga"],"kibber":[10,10,166,"g"],"khuldo":[10,11,-1,"ga"],"laguna-colorada":[10,12,167,"g"],"ating":[10,13,-1,"ga"],"pagri":[10,14,-1,"ga"],"pikes-peak":[10,15,168,"g"],"hankar":[10,16,169,"g"],"macusani":[10,17,-1,"ga"],"mount-shasta":[10,18,170,"g"],"cerro-de-pasco":[10,19,171,"g"],"mina-pirquitas":[11,0,-1,"ga"],"achirik":[11,1,-1,"ga"],"cojata":[11,2,-1,"ga"],"chharka":[11,3,172,"g"],"estadio-daniel-alcides-carrion":[11,4,-1,"ga"],"mount-rainier":[11,5,173,"g"],"parinacota":[11,6,-1,"ga"],"mount-elbert":[11,7,174,"g"],"dingboche":[11,8,175,"g"],"daocheng-yading-airport":[11,9,176,"g"],"mount-whitney":[11,10,177,"g"],"fatahi":[11,11,-1,"ga"],"quzong":[11,12,-1,"ga"],"matterhorn":[11,13,178,"g"],"summitbrook":[11,14,-1,"ga"],"hanle":[11,15,179,"g"],"nagqu":[11,16,180,"g"],"cyrillo":[11,17,-1,"ga"],"oneywaka-lake":[11,18,-1,"ga"],"tso-moriri":[11,19,181,"g"],"pyratech-arena":[12,0,-1,"ga"],"karzok":[12,1,182,"g"],"komic":[12,2,183,"g"],"lake-manasarovar":[12,3,184,"g"],"ospero":[12,4,-1,"a"],"lake-rokentario":[12,5,-1,"ga"],"condoroma":[12,6,-1,"ga"],"ananea":[12,7,-1,"ga"],"folston-field":[12,8,-1,"ga"],"domar":[12,9,-1,"ga"],"phinaya":[12,10,-1,"ga"],"bouldren":[12,11,-1,"ga"],"amdo":[12,12,185,"g"],"namtso":[12,13,186,"g"],"yanshiping":[12,14,-1,"ga"],"coalinga":[12,15,-1,"ga"],"lake-erawie":[12,16,-1,"ga"],"lungring":[12,17,-1,"ga"],"santa-barbara":[12,18,187,"g"],"mont-blanc":[12,19,188,"g"],"wenquan":[13,0,-1,"ga"],"puncak-jaya":[13,1,189,"g"],"vinson-massif":[13,2,190,"g"],"tilicho-lake":[13,3,191,"g"],"lobuche":[13,4,192,"g"],"shuanghu":[13,5,-1,"ga"],"rongbuk-monastery":[13,6,193,"g"],"chasangcun":[13,7,-1,"ga"],"alma-observatory":[13,8,194,"g"],"tanggula-railway-station":[13,9,195,"g"],"tuiwa":[13,10,-1,"ga"],"la-rinconada":[13,11,196,"g"],"everest-north-base-camp":[13,12,197,"g"],"mount-kenya":[13,13,198,"g"],"rinconada-alta":[13,14,-1,"ga"],"skawenta":[13,15,-1,"ga"],"bressler":[13,16,-1,"ga"],"teyakenroken":[13,17,-1,"ga"],"luxora":[13,18,-1,"ga"],"axspororidge":[13,19,-1,"ga"],"khardung-la":[14,0,199,"g"],"summitcrest":[14,1,-1,"ga"],"everest-south-base-camp":[14,2,200,"g"],"thorong-la":[14,3,201,"g"],"the-gaians-living-ceiling":[14,4,-1,"a"],"pico-de-orizaba":[14,5,202,"g"],"mount-elbrus":[14,6,203,"g"],"kala-patthar":[14,7,204,"g"],"umling-la":[14,8,-1,"ga"],"kilimanjaro":[14,9,205,"g"],"cotopaxi":[14,10,206,"g"],"mount-logan":[14,11,207,"g"],"everest-camp-i":[14,13,208,"g"],"denali":[14,14,209,"g"],"rinconada-altas-highest-mine-shafts":[14,15,-1,"ga"],"chimborazo":[14,16,210,"g"],"everest-camp-ii":[14,17,211,"g"],"mount-kailash":[14,18,212,"g"],"huascaran":[14,19,213,"g"],"ama-dablam":[15,0,214,"g"],"ojos-del-salado":[15,1,215,"g"],"aconcagua":[15,2,216,"g"],"pumori":[15,3,217,"g"],"everest-camp-iii":[15,4,-1,"ga"],"jengish-chokusu":[15,5,218,"g"],"ismoil-somoni-peak":[15,6,219,"g"],"namcha-barwa":[15,7,220,"g"],"nanda-devi":[15,8,221,"g"],"masherbrum":[15,9,222,"g"],"nuptse":[15,10,223,"g"],"everest-camp-iv":[15,11,224,"g"],"gyachung-kang":[15,12,225,"g"],"tokorai":[15,13,-1,"ga"],"shishapangma":[15,14,226,"g"],"gasherbrum-ii":[15,15,227,"g"],"broad-peak":[15,16,228,"g"],"gasherbrum-i":[15,17,229,"g"],"annapurna":[15,18,230,"g"],"nanga-parbat":[15,19,231,"g"],"tsikaronwaheh":[16,0,-1,"ga"],"manaslu":[16,1,232,"g"],"dhaulagiri":[16,2,233,"g"],"hayonwenda":[16,3,-1,"ga"],"cho-oyu":[16,4,234,"g"],"katshendaron":[16,5,-1,"ga"],"the-gaian-death-zone-16-000-meters":[16,6,-1,"a"],"makalu":[16,7,235,"g"],"lhotse":[16,8,236,"g"],"kangchenjunga":[16,9,237,"g"],"k2":[16,10,238,"g"],"mount-everest":[16,11,-1,"a"],"mount-ohwenroken":[16,12,-1,"ga"],"the-mask-line":[16,13,-1,"a"],"a-gaian-airliner-at-cruise":[16,14,-1,"a"],"the-pressure-suit-line":[16,15,-1,"a"],"the-armstrong-limit":[16,16,-1,"a"],"62-miles-up":[16,17,-1,"ga"],"ohnerakaga-kahtenhsa":[14,12,-1,"a"],"ionkhia-tenhsa":[14,12,-1,"a"],"onkwehonwe-kahtenhsa":[14,12,-1,"a"]}},"c":[["Richard Varcoe on behalf of Caladan Oceanic LLC","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Limiting_Factor_floating_on_the_surface_of_the_water_after_a_dive_into_the_Puerto_Rico_Trench.jpg"],["Unknown author","Public domain","","//commons.wikimedia.org/wiki/File:USS_Samuel_B._Roberts_(DE-413)_underway_in_October_1944_(NH_96011).jpg"],["Unknown author","CC BY-SA 3.0 de","//creativecommons.org/licenses/by-sa/3.0/de/deed.en","//commons.wikimedia.org/wiki/File:Bundesarchiv_Bild_193-04-1-26,_Schlachtschiff_Bismarck.jpg"],["NOAA/Institute for Exploration/University of Rhode Island (NOAA/IFE/URI)","Public domain","","//commons.wikimedia.org/wiki/File:Titanic_wreck_bow.jpg"],["Mustang Joe","CC0","//creativecommons.org/publicdomain/zero/1.0/deed.en","//commons.wikimedia.org/wiki/File:Shore_of_the_Dead_Sea_(53258647442).jpg"],["Fullo88 at Italian Wikipedia","Public domain","","//commons.wikimedia.org/wiki/File:Tell_es-sultan.jpg"],["Fishercd","Public domain","","//commons.wikimedia.org/wiki/File:Lake_Assal_2-Djibouti.jpg"],["Hiroooooo","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Jiaohe_City(Yarkhoto),Turpan,Xinjiang_HY6.jpg"],["cheesy42","CC BY 2.0","//creativecommons.org/licenses/by/2.0","//commons.wikimedia.org/wiki/File:Sand_Dunes_(Qattara_Depression).jpg"],["Araştırmacı Ekanrın","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Danakil-Depression-Fordors.jpg"],["King of Hearts","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Badwater_Basin_Death_Valley_December_2013_001.jpg"],["Tuxyso","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Death_Valley_exit_SR190_view_Panamint_Butt_flash_flood_2013.jpg"],["Diego Delso","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Vista_de_Baku,_Azerbaiy%C3%A1n,_2016-09-26,_DD_138.jpg"],["Earth Science and Remote Sensing Unit, NASA Johnson Space Center","Public domain","","//commons.wikimedia.org/wiki/File:ISS056-E-13641_-_View_of_Azerbaijan.jpg"],["MisterT42","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Alan_T_Kati_Thanda_04.jpg"],["Basile Morin","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Colorful_canal_houses_at_golden_hour_in_Damrak_avenue_Amsterdam_the_Netherlands.jpg"],["Wilfredor","CC0","//creativecommons.org/publicdomain/zero/1.0/deed.en","//commons.wikimedia.org/wiki/File:Miami,_Florida_skyline.jpg"],["Dllu","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:View_of_Empire_State_Building_from_Rockefeller_Center_New_York_City_dllu_(cropped).jpg"],["David Illif with image-alignment and Photoshoping by Colin and Kim Hansen","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:City_of_London_skyline_from_London_City_Hall_-_Oct_2008_-_Aligned.jpg"],["Rutiknatekar","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Mumbai_Bandra-Worli_Sea_Link.jpg"],["AngMoKio","CC BY-SA 2.5","//creativecommons.org/licenses/by-sa/2.5","//commons.wikimedia.org/wiki/File:StAngelo_Bridge_Rome.jpg"],["Jorge Láscar from Melbourne, Australia","CC BY 2.0","//creativecommons.org/licenses/by/2.0","//commons.wikimedia.org/wiki/File:Cairo_Opera_House,_Al_Hurriyah_Park_and_the_Nile_river_(14797782354).jpg"],["Alejandro from Mexico City, MEXICO","CC BY 2.0","//creativecommons.org/licenses/by/2.0","//commons.wikimedia.org/wiki/File:Buenos_Aires,_Argentina_(29631090586).jpg"],["ArildV","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Berlin_Mitte_June_2023_01.jpg"],["falconp4","CC0","//creativecommons.org/publicdomain/zero/1.0/deed.en","//commons.wikimedia.org/wiki/File:Paris_skyline_quality_image_Tour_Eiffel.jpg"],["Frank Schulenburg","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Gyeonghoeru_(Royal_Banquet_Hall)_at_Gyeongbokgung_Palace,_Seoul.jpg"],["David Kernan","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:Minato_City,_Tokyo,_Japan.jpg"],["N509FZ","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:Skyline_of_Beijing_CBD_with_B-5906_approaching_(20211016171955)_(1).jpg"],["Alek Leckszas","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Los_Angeles_with_Mount_Baldy.jpg"],["Dillan Payne","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Toronto_Skyline_from_Snake_Island,_September_11_2026_(01).jpg"],["Henry Bellagnome from Troy, New York, United States","CC BY-SA 2.0","//creativecommons.org/licenses/by-sa/2.0","//commons.wikimedia.org/wiki/File:Vischer_Ferry_General_Store_in_Clifton_Park,_NY_(35982576125).jpg"],["John Brighenti from Rockville, MD, United States","CC BY 2.0","//creativecommons.org/licenses/by/2.0","//commons.wikimedia.org/wiki/File:Frozen_Oneida_Lake_at_Sunset_(50708578726).jpg"],["Quintin Soloviev","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:Syracuse,_New_York_skyline.jpg"],["Peter Flass","CC BY 3.0","//creativecommons.org/licenses/by/3.0","//commons.wikimedia.org/wiki/File:Kingsley_Inn,_Burnt_Hills,_NY.jpg"],["Michael Barera","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:View_of_Dallas_from_Reunion_Tower_August_2015_13.jpg"],["U.S. Department of State","Public domain","","//commons.wikimedia.org/wiki/File:Saint_Basil%27s_Cathedral_and_the_Red_Square.jpg"],["Diego Delso","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Skyline_de_Chicago_desde_el_centro,_Illinois,_Estados_Unidos,_2012-10-20,_DD_06.jpg"],["NASA","Public domain","","//commons.wikimedia.org/wiki/File:Lake_Superior,_ISS.jpg"],["Vyacheslav Argenberg","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:Delhi,_India,_Khas_Mahal_2,_Red_Fort.jpg"],["AtlChampion","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:A2ATL20250614-0721_(cropped).jpg"],["Bigmikebmw","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Phoenix,_Arizona.JPG"],["Dmitry A. Mottl","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Lake_Geneva_from_Chillon_Castle.jpg"],["Vyacheslav Argenberg","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:Baikal,_Cape_Burhan,_Olkhon_Island,_Lake_Baikal,_Russia.jpg"],["Doug Kerr from Albany, NY, United States","CC BY-SA 2.0","//creativecommons.org/licenses/by-sa/2.0","//commons.wikimedia.org/wiki/File:Lake_Placid,_New_York_(5832457012).jpg"],["3BRBS","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Gran_Santiago_Tower,_Views_from_San_Crit%C3%B3bal_Hill_-_Santiago_-_Chile_05.jpg"],["Thennicke","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:ANZAC_Parade_from_the_Australian_War_Memorial,_Canberra_ACT.jpg"],["King of Hearts","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Las_Vegas_Strip_from_Resorts_World_February_2023_HDR_1.jpg"],["Zarateman","CC0","//creativecommons.org/publicdomain/zero/1.0/deed.en","//commons.wikimedia.org/wiki/File:Madrid_-_Sky_Bar_360%C2%BA_(Hotel_Riu_Plaza_Espa%C3%B1a),_vistas_19.jpg"],["Lux Moundi","CC BY-SA 2.0","//creativecommons.org/licenses/by-sa/2.0","//commons.wikimedia.org/wiki/File:Jerusalem_City_view_(8296062997).jpg"],["Agent010","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Marginal_Pinheiros_e_Jockey_Club.jpg"],["Orrling","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Lake_Tanganyika.jpg"],["Jpbowen","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Burj_Khalifa_from_a_ferry,_Dubai.jpg"],["Dietmar Rabich","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Petermann_Ranges_(AU),_Uluru-Kata_Tjuta_National_Park,_Uluru_--_2019_--_3688.jpg"],["Diego Delso","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Vista_de_Andorra_la_Vieja,_Andorra,_2013-12-30,_DD_01.JPG"],["Tamsintj","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Calgary_Skyline_from_Prince%27s_Island_Park.jpg"],["Danie van der Merwe from Cape Town, South Africa","CC BY 2.0","//creativecommons.org/licenses/by/2.0","//commons.wikimedia.org/wiki/File:Table_Mountain_DanieVDM.jpg"],["Peterdownunder","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Lake_Victoria_embankment.jpg"],["Arturdiasr","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Planalto_Central_(cropped).jpg"],["Acroterion","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Great_Salt_Lake_UT1.jpg"],["pietro scerrato","CC BY 3.0","//creativecommons.org/licenses/by/3.0","//commons.wikimedia.org/wiki/File:Il_cratere_del_Vulcano_-_panoramio.jpg"],["Invictus323","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:SLC_Skyline_2024.jpg"],["Thincat","Public domain","","//commons.wikimedia.org/wiki/File:BenNevis2005.jpg"],["Bernard Gagnon","CC0","//creativecommons.org/publicdomain/zero/1.0/deed.en","//commons.wikimedia.org/wiki/File:View_of_Ulaanbaatar_03.jpg"],["Gerd Eichmann","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Kathmandu-Durbar_Square-06-Mahavishnu-Kuh-Vishnu-Pratapamalla-Jagannath-2007-gje.jpg"],["Mwanner","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Whiteface_Mountain_from_Lake_Placid_Airport.JPG"],["Giorgio Galeotti","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Davosersee_-_Davos,_Switzerland_-_August_12,_2025.jpg"],["Isacdaavid","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Panor%C3%A1mica_Guadalajara_desde_edificio_Bansi_hacia_norte_(cropped).jpg"],["Emmanuelkwizera","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:High_Angle_View_Of_Kigali_City_Street_on_November_29,_2018._Emmanuel_Kwizera.jpg"],["User kla4067 on Flickr","CC BY 2.0","//creativecommons.org/licenses/by/2.0","//commons.wikimedia.org/wiki/File:Coors_Field,_Denver,_CO.jpg"],["Roy Egloff","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:CH.VS.Zermatt_2021-10-17_Matterhorn_8726.jpg"],["Quintin Soloviev","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:Denver,_Colorado_skyline_(cropped_3x5).jpg"],["Pdubs.94","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Empower_Field_at_Mile_High_20241001.jpg"],["Quintin Soloviev","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:Albuquerque,_New_Mexico_skyline.jpg"],["Rocfan275","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Mount_Marcy_viewed_from_Mount_Skylight_in_summer.png"],["Christoph Strässler","CC BY-SA 2.0","//creativecommons.org/licenses/by-sa/2.0","//commons.wikimedia.org/wiki/File:Christ_Church_in_Windhoek,_Namibia.jpg"],["Evan Bench","CC BY 2.0","//creativecommons.org/licenses/by/2.0","//commons.wikimedia.org/wiki/File:Johannesburg_CBD.jpg"],["Sven Dirks, Wien","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Kabul_TV_Hill_view.jpg"],["Daniel Case","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Nairobi_skyline_from_Gem_Hotel.jpg"],["Murdockcrc","CC BY 3.0","//creativecommons.org/licenses/by/3.0","//commons.wikimedia.org/wiki/File:St_Moritz_Muottas.jpg"],["Postoak (English Wikipedia)","CC BY 2.0","//creativecommons.org/licenses/by/2.0","//commons.wikimedia.org/wiki/File:CC_COSPRINGS.jpg"],["Vasiliymeshko","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:CheyenneWyoming.jpg"],["John Manard","CC BY-SA 2.0","//creativecommons.org/licenses/by-sa/2.0","//commons.wikimedia.org/wiki/File:Crater_Lake_National_Park_(2023).jpg"],["瑞丽江的河水","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:%E4%BA%94%E5%8D%8E%E5%8C%BA%E5%A4%A9%E9%99%85%E7%BA%BF_-_%E8%88%AA%E6%8B%8D_-_2025-05-16_04.jpg"],["Blake Everett","CC0","//creativecommons.org/publicdomain/zero/1.0/deed.en","//commons.wikimedia.org/wiki/File:Lake_Tahoe,_California_02.jpg"],["wwoods","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0/","//commons.wikimedia.org/wiki/File:Mt._Washington_from_Bretton_Woods.JPG"],["Username11236","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Mount_Mitchell_from_Mt._Mitchell_overlook_NC.jpg"],["Vyacheslav Argenberg","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:Darjeeling,_India,_Tea_plantations_on_hills.jpg"],["Martin Ely","CC BY 2.0","//creativecommons.org/licenses/by/2.0","//commons.wikimedia.org/wiki/File:San_Francisco_Peaks_Christmas_Day_2010.jpg"],["Daniel Schwen","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Santa_Fe_downtown.jpg"],["Thennicke","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Kosciuszko_main_range_from_Scammel_Spur_Lookout_(cropped).jpg"],["Gobierno CDMX","CC0","//creativecommons.org/publicdomain/zero/1.0/deed.en","//commons.wikimedia.org/wiki/File:Sobrevuelos_CDMX_HJ2A4913_(25514321687)_(cropped).jpg"],["Own work","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Estadio_Azteca_desde_el_aire_1.jpg"],["Dan from Brussels, Europe","CC BY-SA 2.0","//creativecommons.org/licenses/by-sa/2.0","//commons.wikimedia.org/wiki/File:Sana%27a_(2286825748).jpg"],["Hana Cincerova","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Xining_from_Lhori.JPG"],["Carlos Oliveira Reis","CC0","//creativecommons.org/publicdomain/zero/1.0/deed.en","//commons.wikimedia.org/wiki/File:Tour_of_Asmara_Cycling_race,_Asmara_Eritrea.jpg"],["Bernard Gagnon","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:National_Memorial_Chorten,_Thimphu_01.jpg"],["Hans Brian Brandsberg Berg","CC BY 2.0","//creativecommons.org/licenses/by/2.0","//commons.wikimedia.org/wiki/File:Plaza_de_Armas,_Arequipa_2006.jpg"],["Abshewaga","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Addis_in_night.jpg"],["Khoshhat","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Yellowstone_lake,.jpg"],["Draceane","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Machu_Picchu,_2023_(012).jpg"],["Lyn Topinka","Public domain","","//commons.wikimedia.org/wiki/File:MSH82_st_helens_plume_from_harrys_ridge_05-19-82.jpg"],["Parallelepiped09","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Cochabamba_City.jpg"],["Pedro Szekely from Los Angeles, USA","CC BY-SA 2.0","//creativecommons.org/licenses/by-sa/2.0","//commons.wikimedia.org/wiki/File:Bogota,_Colombia_(36668708290).jpg"],["Jennifer 8. Lee","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Colorado_Avenue_at_Telluride_Film_Festival_2021_2.jpg"],["Parallelepiped09","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Sucre,_Capital_de_Bolivia.jpg"],["Christopher Michel","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:Amundsen%E2%80%93Scott_South_Pole_Station_01.jpg"],["Asamblea Nacional del Ecuador","CC BY-SA 2.0","//creativecommons.org/licenses/by-sa/2.0","//commons.wikimedia.org/wiki/File:FACHADA_ASAMBLEA_NACIONAL._QUITO,_20_DE_FEBRERO_2020._01.jpg"],["kallerna","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Olympus_National_Park_30.jpg"],["Av9","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Breckenridge_Main_Street.jpg"],["Dennis Adams, Federal Highway Administration; color-corrected by Howcheng","Public domain","","//commons.wikimedia.org/wiki/File:DowntownLeadvilleCO.jpg"],["420 Photography","CC0","//creativecommons.org/publicdomain/zero/1.0/deed.en","//commons.wikimedia.org/wiki/File:Upper_Platte_River_Alma,_Colorado.jpg"],["Diego Delso","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Sacsayhuam%C3%A1n,_Cusco,_Per%C3%BA,_2015-07-31,_DD_05.JPG"],["Patrick Pelster (selbst fotografiert)","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Eisenhower_Tunnel2.JPG"],["Kevin Crosby","CC BY-SA 2.0","//creativecommons.org/licenses/by-sa/2.0","//commons.wikimedia.org/wiki/File:Oregon_Mount_Hood_from_Trillium_Lake_2024.jpg"],["Kogo","CC BY 1.0","//creativecommons.org/licenses/by/1.0","//commons.wikimedia.org/wiki/File:NamcheBazar1.jpg"],["Pmau","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Sphinx_et_Jungfrau_-_img_06980.jpg"],["Pavel Špindler","CC BY 3.0","//creativecommons.org/licenses/by/3.0","//commons.wikimedia.org/wiki/File:Nedaleko_Sicuani_-_panoramio.jpg"],["Parallelepiped09","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Estadio_Hernando_Siles_de_La_Paz.jpg"],["Hylgeriak / Wikipedia","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Murghab_2_TJ.jpg"],["Parallelepiped09","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Vista_del_centro_de_La_Paz.jpg"],["Pavel Špindler","CC BY 3.0","//creativecommons.org/licenses/by/3.0","//commons.wikimedia.org/wiki/File:Lhasa_-_Pot%C3%A1la_-_panoramio.jpg"],["Jaimalalatete","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Uyuni_Potosi_Ave_Aerial.jpg"],["Miguelahelizarbe","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Plaza_Bolognesi_ubicada_en_la_ciudad_de_Huancavelica,_2026.jpg"],["Wikiwakhan","CC0","//creativecommons.org/publicdomain/zero/1.0/deed.en","//commons.wikimedia.org/wiki/File:Yushu_city,_Qinghai_province,_China.jpg"],["Parallelepiped09","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Ciudad_de_Oruro,_Bolivia.jpg"],["DXR","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Trail_Ridge_Road,_Rocky_Mountains_National_Park_20110824_1.jpg"],["Thomas Wolf, www.foto-tw.de","CC BY-SA 3.0 de","//creativecommons.org/licenses/by-sa/3.0/de/deed.en","//commons.wikimedia.org/wiki/File:Teide_von_Nordosten_(Zuschnitt_1).jpg"],["Krzysztof Golik","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Mount_Cook_from_Kea_Point_06.jpg"],["Nils Öberg","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:La_Oroya_station_2010.JPG"],["Mario Lazarovich","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:C14_estacion_olacapato.jpg"],["Roberto Ettore","CC BY 3.0","//creativecommons.org/licenses/by/3.0","//commons.wikimedia.org/wiki/File:San_Antonio_de_los_Cobres_(1).JPG"],["Suicasmo","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:View_of_Mount_Fuji_from_%C5%8Cwakudani_20211202.jpg"],["Ordzonhyd Rudyard Tarco Palomino","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:Vista_desde_Cerro_Carahuayllo_de_Desaguadero,_Per%C3%BA_11_(cropped_to_Desaguadero_River).jpg"],["Alex Proimos from Sydney, Australia","CC BY 2.0","//creativecommons.org/licenses/by/2.0","//commons.wikimedia.org/wiki/File:Lake_Titicaca_-_Road_to_Bolivia_(8385839315).jpg"],["Tydence Davis from Las Vegas","CC BY 2.0","//creativecommons.org/licenses/by/2.0","//commons.wikimedia.org/wiki/File:Puno_cityscape.jpg"],["Mojnsen","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Juliaca_2023.jpg"],["Ronald_John91","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Panor%C3%A1mica_de_la_peque%C3%B1a_ciudad_de_Huancan%C3%A9..jpg"],["钉钉","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Shigatse_Dzong,_Tibet.jpg"],["Nicolas Sanchez","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:AiguilleDuMidiTM.jpg"],["Ivan Mlinaric","CC BY 2.0","//creativecommons.org/licenses/by/2.0","//commons.wikimedia.org/wiki/File:Yunguyo_plaza.jpg"],["EEJCC","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Municipio_de_Huarina.jpg"],["CLAUDIOLD","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:PUERTA_DEL_SOL_TIWANAKU.jpg"],["Alvaro Acosta","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Iglesia_Asuncion_Juli,_Puno,_Peru.jpg"],["Qhanaaru","CC0","//creativecommons.org/publicdomain/zero/1.0/deed.en","//commons.wikimedia.org/wiki/File:Puerta_principal_de_la_iglesia_San_Agust%C3%ADn_de_Viacha.jpg"],["Mary I. Rodriguez","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Templo_San_Antonio_de_Putina.jpg"],["Luis Bruno Calderón Boada","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Vista_lateral_de_la_iglesia_de_la_Inmaculada_Concepci%C3%B3n_de_Lampa_(Puno).jpg"],["Celina Ramos Aiza","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Luz_del_alba_de_llallagua.jpg"],["Achirra","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Catedral_de_San_Francisco_de_As%C3%ADs_en_Ayaviri..JPG"],["Max Corahua P","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Templo_Santa_Ana_de_Yauri.jpg"],["Yefry Huincho","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Nevado_Yana_Orqo,_Castrovirreyna,_Huancavelica.jpg"],["Rajyes03","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Landscape_tripurasundari_dolpa.jpg"],["Fischer.H","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Eiger_und_M%C3%B6nch_IMG_9989.jpg"],["CharmingPrince102703","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Huanuni,_Bolivia.jpg"],["JL Cogburn","CC BY-SA 2.0","//creativecommons.org/licenses/by-sa/2.0","//commons.wikimedia.org/wiki/File:Litang_%E7%90%86%E5%A1%98,_Sichuan,_2023_(53531772182).jpg"],["Russland345","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:El_Alto_International_Airport,_New_Terminal.jpeg"],["Jbmurray","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Cerro_Rico_over_Potos%C3%AD,_Bolivia.jpg"],["kallerna","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Kinabalu_Sabah_Borneo_Kampong_Kundasang_2.jpg"],["CarlosA.Barrio","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Cordillera_Paso_de_Jama_Jujuy.JPG"],["Malikbek","CC BY 3.0","//creativecommons.org/licenses/by/3.0","//commons.wikimedia.org/wiki/File:Nyoma_Gompa.JPG"],["Jcrevolledo","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Vista_de_Junin.jpg"],["Samdesherpa","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Annapurna_Base_Camp_with_snow.jpg"],["Parallelepiped09","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:El_Alto,_Bo.jpg"],["K. Lynn","Public domain","","//commons.wikimedia.org/wiki/File:20221128_Mauna_Loa_Northeast_Rift_Zone_USGS.jpg"],["Jon Sullivan, PD Photo","Public domain","","//commons.wikimedia.org/wiki/File:Barns_grand_tetons.jpg"],["Generic1139","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:Mauna_Kea_Eastern_Telescopes.jpg"],["KennyOMG","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Pangong_Tso_2.jpg"],["Sanky cse","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Kibber_-_a_villege_in_spiti.jpg"],["madras91","CC BY 2.0","//creativecommons.org/licenses/by/2.0","//commons.wikimedia.org/wiki/File:Laguna_Colorada_(15764090609).jpg"],["David Shankbone","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0/","//commons.wikimedia.org/wiki/File:Pikes_Peak_by_David_Shankbone.jpg"],["Deepank Ranka","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Hankar_Fort_%26_Chortens_05.jpg"],["Radomianin","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Mount_Shasta,_Lake_Siskiyou,_SW_view.jpg"],["Esther Keren","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:La_Laguna_patarcocha_en_cerro_de_Pasco.jpg"],["Sergey Pashko","CC BY 3.0","//creativecommons.org/licenses/by/3.0","//commons.wikimedia.org/wiki/File:The_descent_from_the_pass_towards_Chharka_Bhot._-_panoramio.jpg"],["Dllu","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Mount_Rainier_from_the_Silver_Queen_Peak.jpg"],["David Herrera from Albuquerque, NM, Bernalillo","CC BY 2.0","//creativecommons.org/licenses/by/2.0","//commons.wikimedia.org/wiki/File:Mount_Elbert_from_Twin_Lakes.jpg"],["Rohit Sharma","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Dingboche_village_and_Mount_Lhotse,_Khumbu_region.jpg"],["Frankmnl","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:DCY_Airport.jpg"],["Cullen328","CC BY 3.0","//creativecommons.org/licenses/by/3.0","//commons.wikimedia.org/wiki/File:Mount_Whitney_September_2009.JPG"],["Liridon","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Matterhorn,_March_2019_(01).jpg"],["Deepank Ranka","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Hanle_Monastery_04.jpg"],["罗布泊","CC BY 3.0","//creativecommons.org/licenses/by/3.0","//commons.wikimedia.org/wiki/File:%E4%B8%AD%E5%9B%BD%E8%A5%BF%E8%97%8F%E9%82%A3%E6%9B%B2_China_Tibet_Naqu_China_Xinjiang_Urumqi_Welcome_yo_-_panoramio_(2).jpg"],["Original: Rafał Kozubek Derivative work: UnpetitproleX","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Karzok_Tso_Moriri_(cropped)_02.jpg"],["Rafał Kozubek","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Karzok_Tso_Moriri.jpg"],["Sumita Roy Dutta","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Komic_village.jpg"],["Jean-Marie Hullot","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Yaks-Kailash-Manasarovar.jpg"],["Baycrest","CC BY-SA 2.5","//creativecommons.org/licenses/by-sa/2.5","//commons.wikimedia.org/wiki/File:Pana_Town_of_Amdo_County.jpg"],["yuen yan","CC BY-SA 2.0","//creativecommons.org/licenses/by-sa/2.0","//commons.wikimedia.org/wiki/File:Namtso_Lake_P8058556.jpg"],["Shitvia","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Minas_ubicadas_en_la_Comunidad_de_Santa_B%C3%A1rbara,_Huancavelica_01.jpg"],["Dmitry A. Mottl","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Mont_Blanc_from_Les_Arcs_1950.jpg"],["Richarderari","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Cartens_peaks_in_West_Papua.jpg"],["Christian Stangl","CC BY-SA 2.0","//creativecommons.org/licenses/by-sa/2.0","//commons.wikimedia.org/wiki/File:Mount_Vinson_from_NW_at_Vinson_Plateau_by_Christian_Stangl_(flickr).jpg"],["Solundir","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Peak_Tilicho_and_Lake_Tilicho.jpg"],["Theprotrekker","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Lobuche_East_Peak.jpg"],["Oldmanisold","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Rongbuk_Monastery_L1080321.jpg"],["WoreczkoJan","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:ALMA,_Llano_de_Chajnantor_Observatory-2.jpg"],["Schwalbe","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:Tanggula_Railway_Station_20240522.jpg"],["yo","CC0","//creativecommons.org/publicdomain/zero/1.0/deed.en","//commons.wikimedia.org/wiki/File:Rinconadapuno.JPG"],["Luca Galuzzi (Lucag)","CC BY-SA 2.5","//creativecommons.org/licenses/by-sa/2.5","//commons.wikimedia.org/wiki/File:Everest_North_Face_toward_Base_Camp_Tibet_Luca_Galuzzi_2006.jpg"],["Don Elvis Muraya","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:MtKenya.jpg"],["Vyacheslav Argenberg","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:Khardung_La_(pass),_Checkpoint,_Ladakh,_North_India.jpg"],["Gerd Eichmann","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Gorak_Shep_to_Everest_Base_Camp-96-Khumbu-Gletscher-2007-gje.jpg"],["Roman Yahodka","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Thorong_La_as_seen_from_Chulu_West_high_camp.jpg"],["pacomexico, edited by Ricraider","CC BY 2.0","//creativecommons.org/licenses/by/2.0","//commons.wikimedia.org/wiki/File:Pico_de_Orizaba_1_Zoom.jpg"],["derivative work: Crapload Mount Elbrus May 2008.jpg: JukoFF","Public domain","","//commons.wikimedia.org/wiki/File:Elbrus_2008.jpg"],["Vyacheslav Argenberg","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:Kala_Patthar_Mountain,_Nepal,_Asia.jpg"],["Diego Delso","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Kilimanjaro,_Tanzania,_2024-05-22,_DD_109.jpg"],["Bernard Gagnon","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Cotopaxi_01.jpg"],["Christian Stangl","CC BY-SA 2.0","//creativecommons.org/licenses/by-sa/2.0","//commons.wikimedia.org/wiki/File:Mount_Logan_Knife_ridge,_east_ridge_by_Christian_Stangl_(flickr).jpg"],["DILARE POLAT","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:Everest_basecamp.jpg"],["Denali National Park and Preserve","Public domain","","//commons.wikimedia.org/wiki/File:Wonder_Lake_and_Denali.jpg"],["Dick Culbert from Gibsons, B.C., Canada","CC BY 2.0","//creativecommons.org/licenses/by/2.0","//commons.wikimedia.org/wiki/File:Chimborazo,_aspecto_norte,_Ecuador._(26354503702).jpg"],["Moving Mountains Trust","CC BY 2.0","//creativecommons.org/licenses/by/2.0","//commons.wikimedia.org/wiki/File:Western_Cwm_-_14th_May_2011.jpg"],["Ondřej Žváček","CC BY 2.5","//creativecommons.org/licenses/by/2.5","//commons.wikimedia.org/wiki/File:Kailash_north.JPG"],["MrBasically","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Nevado_Huascar%C3%A1n_(south_view).jpg"],["Vyacheslav Argenberg","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:Himalayas,_Ama_Dablam,_Nepal.jpg"],["sergejf","CC BY-SA 2.0","//creativecommons.org/licenses/by-sa/2.0","//commons.wikimedia.org/wiki/File:Ojos_del_Salado_looming_big_on_the_horizon.jpg"],["Bjørn Christian Tørrissen","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Aconcagua2016.jpg"],["Vyacheslav Argenberg","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:Pumori,_Nepal,_Asia.jpg"],["Maryliflower","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Jengish_Chokusu_(Victory_Peak,_Pik_Pobeda),_Southern_Inylchek_Glacier,_Tien_Shan_%E2%80%94_Golden_Hour.jpg"],["Unknown author","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Pik_Kommunizma.jpg"],["Cherry933","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Namcha_Barwa_from_the_west.jpg"],["Michael Scalet from India","CC BY-SA 2.0","//creativecommons.org/licenses/by-sa/2.0","//commons.wikimedia.org/wiki/File:Nanda_Devi.jpg"],["Moskenes","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:Masherbrum_240629.jpg"],["Vyacheslav Argenberg","CC BY 4.0","//creativecommons.org/licenses/by/4.0","//commons.wikimedia.org/wiki/File:Nuptse,_Nepal,_Himalayas.jpg"],["AngeliSherpa","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:South_Cole.jpg"],["Wolfgang Dressel","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0/","//commons.wikimedia.org/wiki/File:Gyachung_Kang.jpg"],["Hiroki Ogawa","CC BY 3.0","//creativecommons.org/licenses/by/3.0","//commons.wikimedia.org/wiki/File:8,013m_Shishapangma_Tibet_China_%E8%A5%BF%E8%97%8F_%E5%B8%8C%E5%A4%8F%E9%82%A6%E9%A9%AC%E5%B3%B0_-_panoramio.jpg"],["Florian Ederer","Public domain","","//commons.wikimedia.org/wiki/File:Gasherbrum_group_westfaces_annotated.jpg"],["Kogo","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0/","//commons.wikimedia.org/wiki/File:7_15_BroadPeak.jpg"],["Syed Hasan Shabbar","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:View_from_Gasherbrum_II_to_Broad_Peak_and_K2.jpg"],["PrajwalMohan","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:South_Face_of_Annapurna_I_(Main).jpg"],["Imrankhakwani","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Fairy_Meadows_and_the_view_of_Nanga_Parbat.jpg"],["Pratapgrg","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Mt_Manaslu.jpg"],["Sergey Ashmarin","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Dhaulagiri_-_view_from_aircraft.jpg"],["Mark Horrell","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Cho_Oyu.jpg"],["Ben Tubby","CC BY 2.0","//creativecommons.org/licenses/by/2.0","//commons.wikimedia.org/wiki/File:Makalu.jpg"],["Uwe Gille","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0/","//commons.wikimedia.org/wiki/File:Lhotse-fromChukhungRi.jpg"],["Tomabarker","CC BY 3.0","//creativecommons.org/licenses/by/3.0","//commons.wikimedia.org/wiki/File:Kangchenjunga_PangPema.JPG"],["Zacharie Grossen","CC BY-SA 4.0","//creativecommons.org/licenses/by-sa/4.0","//commons.wikimedia.org/wiki/File:Chogori.jpg"],["Rdevany","CC BY-SA 3.0","//creativecommons.org/licenses/by-sa/3.0","//commons.wikimedia.org/wiki/File:Mt._Everest_from_Gokyo_Ri_November_5,_2012.jpg"]]};
  /* =====================================================================
     Real places: step from one real place to the next, by arrow or by slider.
     STOPS is every place on the current planet, lowest first. It is built once per planet, further down.
     ===================================================================== */
  var KINDS = [['all', 'Everything'], ['c', 'Cities and towns'], ['p', 'Mountains'], ['w', 'Lakes and seas'], ['d', 'Under the sea'],
    ['s', 'Landmarks'], ['l', 'Lines and records'], ['cl', 'Tayanoa']];
  var KIND_NAME = { c: 'City or town', p: 'Mountain', w: 'Lake or sea', d: 'Under the sea', s: 'Landmark', l: 'Line or record' };
  var PL = { kind: 'all', move: 'places', cur: null, fly: false, token: -1, drag: false, sig: '', listKey: '', cache: {} };
  try {
    var k0 = localStorage.getItem('stratos-kind');
    if (KINDS.some(function (k) { return k[0] === k0; })) PL.kind = k0;
    if (localStorage.getItem('stratos-move') === 'free') PL.move = 'free';
  } catch (err) {}
  var pslider = $('pslider');

  // The places the arrows and the place slider step through right now.
  function stops() {
    var key = PLANET + ':' + PL.kind;
    if (!PL.cache[key]) PL.cache[key] = PL.kind === 'all' ? STOPS : STOPS.filter(function (s) { return PL.kind === 'cl' ? s.cl : s.kind === PL.kind; });
    return PL.cache[key];
  }
  // Where the sandbox is on that list: standing at a place, or between the one below and the one above.
  function spot() {
    var L = stops(), i, d, at = -1, lo = -1, hi = -1;
    if (PL.fly && PL.cur) at = L.indexOf(PL.cur);
    if (at < 0) {
      for (i = 0; i < L.length; i++) {
        d = L[i].ft - SB.alt;
        if (d < -0.5) lo = i;
        else if (d <= 0.5) { if (at < 0 || L[i] === PL.cur) at = i; }
        else { hi = i; break; }
      }
    }
    if (at >= 0) { lo = at - 1; hi = at + 1 < L.length ? at + 1 : -1; }
    return { L: L, at: at, lo: lo, hi: hi };
  }
  function lowerFirst(n) { return n === 'Sea level' ? 'sea level' : n.replace(/^(The|A|An) /, function (m) { return m.toLowerCase(); }); }
  function stopOf(id) { for (var i = 0; i < STOPS.length; i++) if (STOPS[i].id === id) return STOPS[i]; return null; }
  function goStop(s) {
    if (stops().indexOf(s) < 0) setKind('all');
    PL.cur = s; PL.fly = true; PL.token = SB.token + 1;
    flyTo(s.ft, lowerFirst(s.n));
  }
  function stepPlace(dir) {
    var q = spot(), i = dir > 0 ? q.hi : q.lo;
    if (i >= 0) goStop(q.L[i]);
  }
  // The place slider's track: sea colors up to sea level, then the same sky colors as the altitude slider, spread by how many places sit in each band.
  function placeTrack(L) {
    var n = Math.max(1, L.length - 1);
    var pos = function (ft) { var i = 0; while (i < L.length && L[i].ft < ft) i++; return Math.round(Math.min(1, i / n) * 1000) / 10; };
    var g = PLANET === 'gaia' ?
      [[-1e9, '#010509'], [-16404, '#0A4460'], [0, '#7FE9FF'], [24803, '#1B8FB0'], [27559, '#46FFB4'], [40643, '#FF5CCB'], [52493, '#9B6BFF'], [95144, '#0B1D4A'], [1e9, '#020B14']] :
      [[-1e9, '#01030C'], [-13123, '#0A2F6E'], [0, '#3CC8E4'], [1, '#17C9B8'], [8000, '#FFD447'], [15840, '#FF5FAE'], [29032, '#7A3CFF'], [63000, '#1B1464'], [1e9, '#03021A']];
    return 'linear-gradient(90deg, ' + g.map(function (c) { return c[1] + ' ' + pos(c[0]) + '%'; }).join(', ') + ')';
  }
  function stepBtn(id, s, diff, word, none, noneSub) {
    var b = $(id), unit = state.unit;
    b.disabled = !s;
    b.querySelector('b').textContent = s ? s.n : none;
    b.querySelector('small').textContent = s ? (diff < 0.5 ? 'The same height' : altStr(diff, unit) + ' ' + unit + ' ' + word) : noneSub;
  }
  /* =====================================================================
     A picture for every place. They live on a few big sheets (20 pictures each) that load as you step,
     so stepping to a neighbor is usually instant. The app saves the sheets for offline use once it can.
     ===================================================================== */
  var PIC = { shown: '', sheets: {}, warmed: false };
  var PIC_NONE = function () {};
  function picKey(n) {
    try { n = String(n).normalize('NFKD'); } catch (err) { n = String(n); }
    return n.replace(/[^\x00-\x7f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();
  }
  function picFor(s) {
    if (s.pic) return { url: s.pic, tile: 0, cred: -1, kind: 'u', whole: true, credit: s.picCredit || '' };
    var w = PICS[PLANET], e = w && w.k[picKey(s.n)];
    return e ? { url: './pics/' + w.s[e[0]], tile: e[1], cred: e[2], kind: e[3] } : null;
  }
  // Load a sheet once, then tell everyone who was waiting for it.
  function loadSheet(url, cb) {
    var h = PIC.sheets[url];
    if (!h) {
      h = PIC.sheets[url] = { done: false, ok: false, q: [] };
      var im = new Image();
      im.onload = function () { h.done = true; h.ok = true; h.q.splice(0).forEach(function (f) { f(true); }); };
      im.onerror = function () { h.done = true; h.q.splice(0).forEach(function (f) { f(false); }); };
      im.src = url;
    }
    if (h.done) cb(h.ok); else h.q.push(cb);
  }
  function link(text, href) {
    var a = document.createElement('a');
    a.textContent = text; a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
    return a;
  }
  function picCredit(p) {
    var el = $('pCred'), c = p.cred >= 0 ? PICS.c[p.cred] : null, k = p.kind;
    el.textContent = '';
    var add = function (x) { el.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); };
    if (k === 'u') {
      add(p.credit ? 'Picture: ' + p.credit : 'Your own picture.');
    } else if (k === 'p' && c) {
      add('Photo by ' + c[0] + ', '); add(c[2] ? link(c[1], c[2]) : c[1]); add('. '); add(link('Source', c[3]));
    } else if (k === 'g' && c) {
      add('Made by AI from a photo by ' + c[0] + ', '); add(c[2] ? link(c[1], c[2]) : c[1]); add('. '); add(link('Original photo', c[3]));
    } else if (k === 'ga') {
      add('A picture made by AI, based on the Earth picture of this place. It is not a real photo.');
    } else {
      add('A picture made by AI. It is not a real photo.');
    }
  }
  function setPic(box, p, name, ok) {
    var old = box.querySelectorAll('.px'), i, n = document.createElement('i');
    n.className = 'px';
    if (ok && p.whole) {
      n.style.backgroundImage = 'url("' + p.url + '")'; n.style.backgroundSize = 'cover'; n.style.backgroundPosition = 'center';
    } else if (ok) {
      var col = p.tile % PICS.cols, row = Math.floor(p.tile / PICS.cols);
      n.style.backgroundImage = 'url("' + p.url + '")';
      n.style.backgroundSize = PICS.cols * 100 + '% ' + PICS.rows * 100 + '%';
      n.style.backgroundPosition = (PICS.cols > 1 ? col * 100 / (PICS.cols - 1) : 0) + '% ' + (PICS.rows > 1 ? row * 100 / (PICS.rows - 1) : 0) + '%';
    }
    box.appendChild(n);
    window.requestAnimationFrame(function () { window.requestAnimationFrame(function () { n.classList.add('on'); }); });
    for (i = 0; i < old.length; i++) { (function (o) { o.classList.remove('on'); window.setTimeout(function () { if (o.parentNode) o.parentNode.removeChild(o); }, 400); })(old[i]); }
    $('pBadge').textContent = p.kind === 'p' ? 'Photo' : (p.kind === 'u' ? 'Your picture' : 'AI picture');
    $('pBadge').hidden = false;
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', name + (p.kind === 'p' ? ', a photo' : (p.kind === 'u' ? ', your picture' : ', a picture made by AI')));
  }
  function warm(L, i) {
    [i - 1, i + 1].forEach(function (j) {
      var t = L[j], p = t && picFor(t);
      if (p) loadSheet(p.url, PIC_NONE);
    });
  }
  function renderPic(s, L, at) {
    var fig = $('pFig'), box = $('pImg'), want = s ? PLANET + ':' + picKey(s.n) : '';
    if (want === PIC.shown) return;
    PIC.shown = want;
    var p = s ? picFor(s) : null;
    if (!p) {
      // between two places, or no picture for this one
      var olds = box.querySelectorAll('.px'), i;
      for (i = 0; i < olds.length; i++) olds[i].parentNode.removeChild(olds[i]);
      $('pBadge').hidden = true;
      box.removeAttribute('role'); box.removeAttribute('aria-label');
      $('pNoPic').textContent = s ? 'No picture for this one yet.' : 'You are between two places. Step or slide to one to see it.';
      $('pNoPic').hidden = false;
      $('pCred').textContent = '';
      fig.classList.add('empty');
      return;
    }
    fig.classList.remove('empty'); $('pNoPic').hidden = true;
    picCredit(p);
    loadSheet(p.url, function (ok) {
      if (PIC.shown !== want) return;       // you already moved on
      if (!ok) {
        $('pNoPic').textContent = 'The picture is not saved on this device yet. Connect once to see it.';
        $('pNoPic').hidden = false; fig.classList.add('empty'); $('pBadge').hidden = true;
        return;
      }
      setPic(box, p, s.n, true);
      warm(L, at);
      keepForOffline();
    });
  }
  // Once the app is installed (a service worker is running), quietly save every sheet so the pictures work with no signal.
  function keepForOffline() {
    if (PIC.warmed) return;
    PIC.warmed = true;
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return;
    var c = navigator.connection;
    if (c && (c.saveData || c.type === 'cellular' || /(^|-)2g$/.test(c.effectiveType || ''))) return;
    var urls = [], i = 0;
    ['earth', 'gaia'].forEach(function (w) { if (w === PLANET) urls = PICS[w].s.concat(urls); else urls = urls.concat(PICS[w].s); });
    urls = urls.map(function (n) { return './pics/' + n; });
    var next = function () {
      if (i >= urls.length || document.hidden && i > 0) return;
      var u = urls[i++];
      fetch(u).then(function (r) { return r.blob(); }).catch(PIC_NONE).then(function () { window.setTimeout(next, 600); });
    };
    window.setTimeout(next, 6000);
  }

  function renderPlace() {
    if (!STOPS) return;
    if (PL.fly) {
      if (SB.token !== PL.token || !PL.cur) { PL.fly = false; PL.cur = null; }
      else if (Math.abs(PL.cur.ft - SB.alt) < 0.5) PL.fly = false;
    }
    var q = spot(), L = q.L, s = q.at >= 0 ? L[q.at] : null, base = s ? s.ft : SB.alt;
    var dn = q.lo >= 0 ? L[q.lo] : null, up = q.hi >= 0 ? L[q.hi] : null, key = PLANET + ':' + PL.kind;
    if (key !== PL.listKey) {
      PL.listKey = key;
      pslider.max = Math.max(1, L.length - 1);
      pslider.style.setProperty('--trackgrad', placeTrack(L));
      $('pEndA').textContent = L.length ? L[0].n : '';
      $('pEndB').textContent = L.length ? L[L.length - 1].n : '';
    }
    var sig = [key, state.unit, q.at, q.lo, q.hi, s ? '' : Math.round(SB.alt * 10), SB.mode].join('|');
    if (sig !== PL.sig) {
      PL.sig = sig;
      $('pTags').innerHTML = s ? '<span class="chip">' + KIND_NAME[s.kind] + '</span>' + (s.cl ? '<span class="badge">Tayanoa</span>' : '') + (s.tag ? '<span class="chip tag">' + esc(s.tag) + '</span>' : '') :
        '<span class="chip tag">Between places</span>';
      $('pCount').textContent = s ? (q.at + 1) + ' of ' + L.length : L.length + ' places';
      $('pName').textContent = s ? s.n : ((SB.alt < 0 || (SB.alt === 0 && SB.mode === 'below')) ? 'Open water' : 'Open air');
      $('pWhere').textContent = s ? (s.flag ? s.flag + ' ' : '') + s.where : 'Nothing on this list sits at exactly this height.';
      $('pWhere').hidden = !!s && !s.where;
      $('pNote').textContent = s ? s.note : '';
      $('pNote').hidden = !(s && s.note);
      paintXlink(s);
      renderPic(s, L, q.at);
      stepBtn('pDown', dn, dn ? base - dn.ft : 0, 'down', 'Nothing lower', 'This is the lowest place on the list.');
      stepBtn('pUp', up, up ? up.ft - base : 0, 'up', 'Nothing higher', 'This is the highest place on the list.');
    }
    if (!PL.drag) pslider.value = q.at >= 0 ? q.at : (dn && up ? (SB.alt - dn.ft <= up.ft - SB.alt ? q.lo : q.hi) : (dn ? q.lo : (up ? q.hi : 0)));
  }

  $('pDown').addEventListener('click', function () { stepPlace(-1); });
  $('pUp').addEventListener('click', function () { stepPlace(1); });
  pslider.addEventListener('input', function () {
    var s = stops()[+pslider.value];
    if (!s) return;
    PL.drag = true; SB.token++; PL.cur = s; PL.fly = false;
    setAlt(s.ft);
  });
  var endPlaceDrag = function () { if (PL.drag) { PL.drag = false; refresh(true); } };
  pslider.addEventListener('change', endPlaceDrag);
  pslider.addEventListener('pointerup', endPlaceDrag);
  pslider.addEventListener('touchend', endPlaceDrag);

  /* which kinds of place, and what the slider moves through */
  function buildKinds() {
    $('kinds').innerHTML = KINDS.map(function (k) { return '<button type="button" data-kind="' + k[0] + '" aria-pressed="' + (k[0] === PL.kind) + '">' + k[1] + '</button>'; }).join('');
  }
  function setKind(k) {
    PL.kind = k;
    try { localStorage.setItem('stratos-kind', k); } catch (err) {}
    document.querySelectorAll('#kinds button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-kind') === k)); });
    PL.sig = '';
    renderPlace();
  }
  $('kinds').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-kind]');
    if (b) setKind(b.getAttribute('data-kind'));
  });
  function setMove(m) {
    PL.move = m === 'free' ? 'free' : 'places';
    try { localStorage.setItem('stratos-move', PL.move); } catch (err) {}
    $('placeBox').hidden = PL.move !== 'places';
    $('freeBox').hidden = PL.move !== 'free';
    document.querySelectorAll('[data-move]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-move') === PL.move)); });
  }
  document.querySelectorAll('[data-move]').forEach(function (b) {
    b.addEventListener('click', function () { setMove(b.getAttribute('data-move')); refresh(true); });
  });

  /* find a place by name */
  function fold(s) {
    s = String(s).toLowerCase();
    try { s = s.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (err) {}
    return s.replace(/[ʻʼ'’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function buildFind() {
    var seen = {};
    $('pList').innerHTML = STOPS.filter(function (s) { if (seen[s.n]) return false; seen[s.n] = 1; return true; })
      .map(function (s) { return '<option value="' + esc(s.n) + '">'; }).join('');
  }
  function findPlace() {
    var raw = $('pFind').value.trim(), q = fold(raw), hit = null, rank = 9;
    if (!q) return;
    STOPS.forEach(function (s) {
      var n = s.f || (s.f = fold(s.n)), bare = n.replace(/^(mount|lake|the|wreck of the) /, '');   // "everest" means Mount Everest before Everest North Base Camp
      var r = (n === q || bare === q) ? 0 : (n.indexOf(q) === 0 ? 1 : ((' ' + n).indexOf(' ' + q) >= 0 ? 2 : (n.indexOf(q) >= 0 ? 3 : (fold(s.where).indexOf(q) >= 0 ? 4 : 9))));
      if (r < rank) { rank = r; hit = s; }
    });
    if (!hit) { $('pMsg').textContent = 'No place called “' + raw + '” is on the list. Check the spelling, or try a city, a mountain or a lake.'; return; }
    $('pMsg').textContent = '';
    $('pFind').value = '';
    $('pFind').blur();
    goStop(hit);
  }
  $('pFind').addEventListener('change', findPlace);
  $('pFind').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); findPlace(); } });
  $('pFind').addEventListener('input', function (ev) {
    $('pMsg').textContent = '';
    if (ev.inputType === 'insertReplacementText' || ev.inputType === undefined) findPlace();   // a pick from the suggestion list
  });

  /* =====================================================================
     The scene
     ===================================================================== */
  var cv = $('view'), ctx = cv.getContext('2d'), VW = 0, VH = 0, sceneRunning = false;
  var seed = 29, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  var mix = function (a, b, f) { return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
  var rgb = function (c, al) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (al == null ? 1 : Math.max(0, Math.min(1, al)).toFixed(3)) + ')'; };
  var win = function (v, a, b, fade) { return clamp01((v - a) / fade) * clamp01((b - v) / fade); };
  var i0, STARS = [], CLOUDS = [], SNOW = [], BIO = [], FISH = [], RIDGES = [
    { elev: 32641, k: 0.0072, col: [112, 124, 176], snow: 0.75, pts: [] },
    { elev: 21000, k: 0.0086, col: [76, 88, 138], snow: 0.45, pts: [] },
    { elev: 12500, k: 0.011, col: [42, 54, 88], snow: 0, pts: [] }
  ];
  for (i0 = 0; i0 < 150; i0++) STARS.push({ x: rnd(), y: rnd(), r: 0.4 + rnd() * 1.2, b: 0.45 + rnd() * 0.55, p: rnd() * 6.28, s: 0.6 + rnd() * 1.8 });
  for (i0 = 0; i0 < 18; i0++) CLOUDS.push({ x: rnd() * 1.3, d: 0.08 + rnd() * 0.92, s: 0.6 + rnd() * 0.9 });
  for (i0 = 0; i0 < 80; i0++) SNOW.push({ x: rnd(), y: rnd(), v: 0.5 + rnd(), r: 0.5 + rnd() * 1.3, a: 0.4 + rnd() * 0.6, p: rnd() * 6.28 });
  for (i0 = 0; i0 < 30; i0++) BIO.push({ x: rnd(), y: rnd(), s: 0.4 + rnd() * 1.4, p: rnd() * 6.28, r: 2 + rnd() * 5, c: rnd() });
  for (i0 = 0; i0 < 10; i0++) FISH.push({ o: rnd() * 1.4, y: rnd(), s: 0.7 + rnd() * 0.7 });
  RIDGES.forEach(function (R, ri) {
    var n = 30, a = 0.5 + rnd(), ph = rnd() * 6, mx = 0;
    for (var i = 0; i < n; i++) {
      var h = 0.18 + 0.5 * Math.abs(Math.sin(i * a * 0.55 + ph)) + 0.32 * rnd();
      if (i % 2) h *= 0.72;
      R.pts.push({ x: i / (n - 1), h: h }); mx = Math.max(mx, h);
    }
    R.pts.forEach(function (p) { p.h /= mx; });
  });

  function sizeCanvas() {
    var r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    VW = r.width; VH = r.height;
    cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(SB.alt, 0);
  }
  function blob(x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, 6.2832); ctx.fill(); }

  function drawSky(ft, t, W, H) {
    var z = ft * 0.3048, A = PHYS.atm(z), f = Math.pow(clamp01(A.P / 101325), 0.5);
    var zen = mix([2, 2, 10], [24, 96, 210], f), mid = mix([5, 7, 26], [78, 152, 236], f), hor = mix([14, 26, 72], [206, 231, 255], Math.pow(f, 0.8));
    var dip = Math.acos(6371000 / (6371000 + z)) * 57.2958, g = clamp01(dip / 10.2);
    var hy = H * (0.54 + 0.13 * g), sag = H * 0.2 * Math.pow(g, 1.5);
    var Rs = sag > 0.5 ? (W * W / 4 + sag * sag) / (2 * sag) : 0;
    var limb = function (x) { if (!Rs) return hy; var dx = x - W / 2; return hy + Rs - Math.sqrt(Math.max(0, Rs * Rs - dx * dx)); };
    var x, i;

    var sg = ctx.createLinearGradient(0, 0, 0, hy + sag);
    sg.addColorStop(0, rgb(zen)); sg.addColorStop(0.6, rgb(mid)); sg.addColorStop(1, rgb(hor));
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);

    // stars come out as the air thins, and stop twinkling once there is no air left to shake them
    var sa = Math.pow(clamp01((0.36 - f) / 0.36), 1.3);
    if (sa > 0.01) {
      for (i = 0; i < STARS.length; i++) {
        var st = STARS[i], sy = st.y * (hy + sag);
        var tw = 1 - Math.min(1, f * 5) * 0.5 * (0.5 + 0.5 * Math.sin(st.p + t / 1000 * st.s));
        ctx.fillStyle = 'rgba(255,255,255,' + (sa * st.b * tw).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(st.x * W, sy, st.r, 0, 6.2832); ctx.fill();
      }
    }
    // sun: a big soft glare in thick air, a hard white disc in none
    var sx = W * 0.8, sy2 = hy * 0.3, gr = W * (0.09 + 0.6 * f);
    var sun = ctx.createRadialGradient(sx, sy2, 0, sx, sy2, gr);
    sun.addColorStop(0, 'rgba(255,252,238,1)'); sun.addColorStop(0.07, 'rgba(255,246,214,' + (0.5 * f + 0.2).toFixed(3) + ')'); sun.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = sun; ctx.fillRect(0, 0, W, hy + sag);
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(sx, sy2, W * 0.021, 0, 6.2832); ctx.fill();

    // aurora curtains near the top of the range
    var au = clamp01((ft - 250000) / 55000) * 0.5;
    if (au > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < 60; i++) {
        x = W * (i / 59) + Math.sin(t / 1700 + i * 0.6) * 5;
        var ah = H * (0.06 + 0.1 * (0.5 + 0.5 * Math.sin(i * 0.55 + t / 1500)) * (0.6 + 0.4 * Math.sin(i * 0.19 + 1))), by = limb(x) - 2;
        var ag = ctx.createLinearGradient(0, by - ah, 0, by);
        ag.addColorStop(0, 'rgba(150,90,255,0)'); ag.addColorStop(0.35, 'rgba(120,140,255,' + (au * 0.1).toFixed(3) + ')'); ag.addColorStop(0.7, 'rgba(70,255,170,' + (au * 0.26).toFixed(3) + ')'); ag.addColorStop(1, 'rgba(70,255,170,0)');
        ctx.fillStyle = ag; ctx.fillRect(x - W / 22, by - ah, W / 11, ah);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    // clouds overhead while you are still under them
    var ua = clamp01(1 - ft / 9000) * 0.9;
    if (ua > 0.01) {
      ctx.fillStyle = 'rgba(255,255,255,' + ua.toFixed(3) + ')';
      for (i = 0; i < 6; i++) {
        var c = CLOUDS[i], cx0 = ((c.x + t * 0.000006) % 1.3 - 0.15) * W, cy0 = hy - hy * (0.14 + 0.5 * c.d) * (1 - ft / 9800), cr = W * 0.05 * (0.6 + c.s);
        blob(cx0, cy0, cr * 1.5, cr * 0.5); blob(cx0 - cr * 0.7, cy0 + cr * 0.1, cr, cr * 0.42); blob(cx0 + cr * 0.6, cy0 - cr * 0.18, cr * 0.9, cr * 0.5);
      }
    }
    // the thin blue line
    if (f < 0.95) {
      ctx.save();
      ctx.beginPath(); ctx.moveTo(-10, limb(-10));
      for (x = 0; x <= W + 10; x += 10) ctx.lineTo(x, limb(x));
      ctx.strokeStyle = rgb([140, 200, 255], 0.9 * (1 - f)); ctx.lineWidth = 3; ctx.shadowColor = 'rgba(90,170,255,1)'; ctx.shadowBlur = 24;
      ctx.stroke(); ctx.stroke();
      ctx.restore();
    }
    // ground, then planet
    var u = clamp01(ft / 60000), v = clamp01(ft / 1500);
    var gTop = mix(mix([150, 188, 205], [168, 190, 200], v), [150, 202, 248], u), gBot = mix(mix([18, 96, 136], [50, 80, 62], v), [14, 58, 130], u);
    ctx.beginPath(); ctx.moveTo(0, limb(0));
    for (x = 0; x <= W; x += 10) ctx.lineTo(x, limb(x));
    ctx.lineTo(W, limb(W)); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
    var gg = ctx.createLinearGradient(0, hy, 0, H);
    gg.addColorStop(0, rgb(gTop)); gg.addColorStop(0.35, rgb(mix(gTop, gBot, 0.7))); gg.addColorStop(1, rgb(gBot));
    ctx.fillStyle = gg; ctx.fill();

    // mountains: they stand over your horizon until you climb past them
    var ra = clamp01(1 - (ft - 40000) / 30000);
    if (ra > 0.01) {
      RIDGES.forEach(function (R, ri) {
        var over = Math.max(0, ft - R.elev), under = Math.max(0, R.elev - ft);
        var hh = under / 1000 * R.k * H + 0.035 * H / (1 + over / 12000);
        var off = Math.min(over / 1000 * R.k * H * 0.9, (H - hy) * 0.7) + ri * 3;
        var col = mix(hor, R.col, 0.5 + 0.22 * ri);
        ctx.beginPath(); ctx.moveTo(0, limb(0) + off + 12);
        R.pts.forEach(function (p) { ctx.lineTo(p.x * W, limb(p.x * W) + off - p.h * hh); });
        ctx.lineTo(W, limb(W) + off + 12); ctx.closePath();
        var rg = ctx.createLinearGradient(0, hy + off - hh, 0, hy + off + sag + 12);
        rg.addColorStop(0, rgb(col, ra)); rg.addColorStop(0.72, rgb(col, ra * 0.92)); rg.addColorStop(1, rgb(col, 0));
        ctx.fillStyle = rg; ctx.fill();
        if (R.snow && hh > 8) {
          ctx.beginPath();
          R.pts.forEach(function (p, k) { var px = p.x * W, py = limb(px) + off - p.h * hh; if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
          ctx.strokeStyle = 'rgba(255,255,255,' + (R.snow * ra * (0.35 + 0.65 * f)).toFixed(3) + ')'; ctx.lineWidth = 1.6; ctx.stroke();
        }
      });
    }
    // cloud floor once you are over it
    var ca = clamp01((ft - 17000) / 12000) * clamp01(1 - (ft - 150000) / 170000) * 0.9;
    if (ca > 0.01) {
      var cs = 0.3 + 0.7 / (1 + ft / 45000);
      CLOUDS.forEach(function (c) {
        var px = ((c.x + t * 0.000004 * (0.4 + c.d)) % 1.3 - 0.15) * W, py = limb(px) + 6 + (H - hy) * Math.pow(c.d, 1.5) * 0.95;
        var rx = W * c.s * (0.05 + 0.2 * c.d) * cs, ry = rx * 0.3;
        ctx.fillStyle = 'rgba(255,255,255,' + (ca * (0.3 + 0.5 * c.d)).toFixed(3) + ')';
        blob(px, py, rx, ry); blob(px - rx * 0.6, py + ry * 0.3, rx * 0.7, ry * 0.8); blob(px + rx * 0.55, py - ry * 0.25, rx * 0.65, ry * 0.9);
      });
    }
    // an airliner at 36,000 ft, above you or below you
    var jd = ft - 36000;
    if (Math.abs(jd) < 24000) {
      var ja = clamp01(1 - Math.abs(jd) / 24000), jx = ((t * 0.00003) % 1.5 - 0.25) * W;
      var jy = Math.max(H * 0.07, Math.min(H * 0.86, hy + jd / 1000 * 0.011 * H));
      var tr = ctx.createLinearGradient(jx - W * 0.32, 0, jx, 0);
      tr.addColorStop(0, 'rgba(255,255,255,0)'); tr.addColorStop(1, 'rgba(255,255,255,' + (0.7 * ja).toFixed(3) + ')');
      ctx.strokeStyle = tr; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(jx - W * 0.32, jy); ctx.lineTo(jx, jy); ctx.stroke();
      ctx.fillStyle = 'rgba(245,248,255,' + ja.toFixed(3) + ')';
      ctx.beginPath(); ctx.moveTo(jx + 11, jy); ctx.lineTo(jx - 3, jy - 2.2); ctx.lineTo(jx - 7, jy - 6); ctx.lineTo(jx - 9, jy - 6); ctx.lineTo(jx - 7, jy); ctx.lineTo(jx - 2, jy + 5.5); ctx.lineTo(jx + 1, jy + 5.5); ctx.lineTo(jx + 1, jy + 1.6); ctx.closePath(); ctx.fill();
    }
    // what it does to you: tunnel vision as the oxygen runs out, then a suit visor past the Armstrong limit
    var visor = clamp01((ft - 58000) / 5000), vig = clamp01((92 - PHYS.spo2(A.P)) / 70) * (1 - visor);
    if (vig > 0.01) {
      var m = Math.max(W, H), vg = ctx.createRadialGradient(W / 2, H * 0.48, m * (0.42 - 0.24 * vig), W / 2, H * 0.48, m * 0.78);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,' + (0.92 * vig).toFixed(3) + ')');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    }
    if (visor > 0.01) {
      var pad = 9, rad = 44;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W, H);
      ctx.roundRect ? ctx.roundRect(pad, pad, W - pad * 2, H - pad * 2, rad) : ctx.rect(pad, pad, W - pad * 2, H - pad * 2);
      ctx.fillStyle = 'rgba(9,10,20,' + (0.94 * visor).toFixed(3) + ')'; ctx.fill('evenodd');
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(pad, pad, W - pad * 2, H - pad * 2, rad) : ctx.rect(pad, pad, W - pad * 2, H - pad * 2);
      ctx.strokeStyle = 'rgba(255,214,90,' + (0.75 * visor).toFixed(3) + ')'; ctx.lineWidth = 2; ctx.stroke();
      var rf = ctx.createLinearGradient(0, 0, W, H * 0.6);
      rf.addColorStop(0.1, 'rgba(255,255,255,0)'); rf.addColorStop(0.22, 'rgba(255,255,255,' + (0.07 * visor).toFixed(3) + ')'); rf.addColorStop(0.34, 'rgba(255,255,255,0)');
      ctx.fillStyle = rf; ctx.fillRect(pad, pad, W - pad * 2, H - pad * 2);
      ctx.restore();
    }
  }

  /* Gaia's sky: Helios, Selene, the aurora, and the Great Stair standing over the coast */
  var GSTARS = [], GRIDGES = [
    { elev: 57444, k: 0.0062, col: [150, 172, 220], snow: 0.8, pts: [] },
    { elev: 44500, k: 0.0074, col: [84, 112, 168], snow: 0.5, pts: [] }
  ], STAIR = { elev: 24803, k: 0.0105, col: [26, 74, 98], bands: [] };
  var GAUR = [
    { col: '70,255,180', y: 0.18, amp: 0.10, len: 0.46, f: 0.0061, s: 0.00021, p: 0.0 },
    { col: '127,233,255', y: 0.32, amp: 0.08, len: 0.38, f: 0.0083, s: 0.00016, p: 2.1 },
    { col: '155,107,255', y: 0.04, amp: 0.07, len: 0.36, f: 0.0049, s: 0.00027, p: 4.0 },
    { col: '255,92,203', y: 0.48, amp: 0.05, len: 0.24, f: 0.0102, s: 0.00013, p: 5.3 }
  ];
  for (i0 = 0; i0 < 170; i0++) GSTARS.push({ x: rnd(), y: rnd(), r: 0.4 + rnd() * 1.3, b: 0.45 + rnd() * 0.55, p: rnd() * 6.28, s: 0.6 + rnd() * 1.8, c: rnd() });
  GRIDGES.forEach(function (R) {
    var n = 30, a = 0.5 + rnd(), ph = rnd() * 6, mx = 0;
    for (var i = 0; i < n; i++) {
      var h = 0.18 + 0.5 * Math.abs(Math.sin(i * a * 0.55 + ph)) + 0.32 * rnd();
      if (i % 2) h *= 0.72;
      R.pts.push({ x: i / (n - 1), h: h }); mx = Math.max(mx, h);
    }
    R.pts.forEach(function (p) { p.h /= mx; });
  });
  for (i0 = 0; i0 < 6; i0++) {
    (function () {
      var pts = [], cuts = [rnd(), rnd(), rnd()];
      for (var j = 0; j <= 26; j++) {
        var bx = j / 26, bh = 0.93 + 0.07 * rnd();
        cuts.forEach(function (c) { var dd = Math.abs(bx - c); if (dd < 0.05) bh -= (0.05 - dd) / 0.05 * 0.22; });
        pts.push({ x: bx, h: bh });
      }
      STAIR.bands.push({ pts: pts, falls: [rnd(), rnd()] });
    })();
  }

  function drawGaiaSky(ft, t, W, H) {
    var z = ft * 0.3048, A = GAIA.atm(z), f = Math.pow(clamp01(A.P / GAIA.P0), 0.62), SBF = 0.478; // f is 1 at the coast and about .48 over Summitbrook
    var lo = Math.min(1, f / SBF), hi = clamp01((f - SBF) / (1 - SBF));
    var zen = mix(mix([1, 5, 12], [3, 27, 78], lo), [22, 118, 196], hi), mid = mix(mix([2, 9, 20], [7, 52, 124], lo), [74, 172, 216], hi), hor = mix(mix([6, 24, 44], [44, 124, 192], lo), [216, 246, 236], hi);
    var dip = Math.acos(6371000 / (6371000 + z)) * 57.2958, g = clamp01(dip / 10.2);
    var hy = H * (0.54 + 0.13 * g), sag = H * 0.2 * Math.pow(g, 1.5);
    var Rs = sag > 0.5 ? (W * W / 4 + sag * sag) / (2 * sag) : 0;
    var limb = function (x) { if (!Rs) return hy; var dx = x - W / 2; return hy + Rs - Math.sqrt(Math.max(0, Rs * Rs - dx * dx)); };
    var x, i;

    var sg = ctx.createLinearGradient(0, 0, 0, hy + sag);
    sg.addColorStop(0, rgb(zen)); sg.addColorStop(0.6, rgb(mid)); sg.addColorStop(1, rgb(hor));
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);

    // Gaia's own constellations come out as the sky darkens
    var sa = Math.pow(clamp01((0.47 - f) / 0.47), 1.3);
    if (sa > 0.01) {
      for (i = 0; i < GSTARS.length; i++) {
        var st = GSTARS[i], tw = 1 - Math.min(1, f * 5) * 0.5 * (0.5 + 0.5 * Math.sin(st.p + t / 1000 * st.s));
        ctx.fillStyle = 'rgba(' + (st.c < 0.18 ? '170,255,222' : (st.c < 0.4 ? '190,240,255' : '255,255,255')) + ',' + (sa * st.b * tw).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(st.x * W, st.y * (hy + sag), st.r, 0, 6.2832); ctx.fill();
      }
    }
    // the aurora: faint over the ground floor, a regular thing over Summitbrook, bright above it
    var au = clamp01((0.8 - f) / 0.42);
    if (au > 0.01) {
      var step = Math.max(5, Math.min(10, W / 130)), sw = step * 3.2;
      ctx.globalCompositeOperation = 'lighter';
      GAUR.forEach(function (b) {
        var len = b.len * hy, ag = ctx.createLinearGradient(0, 0, 0, len);
        ag.addColorStop(0, 'rgba(' + b.col + ',0)'); ag.addColorStop(0.7, 'rgba(' + b.col + ',.08)'); ag.addColorStop(0.93, 'rgba(' + b.col + ',.2)'); ag.addColorStop(1, 'rgba(' + b.col + ',0)');
        ctx.fillStyle = ag;
        for (var ax = -sw; ax < W + sw; ax += step) {
          var ay = b.y * hy + Math.sin(ax * b.f + t * b.s + b.p) * b.amp * hy + Math.sin(ax * b.f * 2.7 - t * b.s * 1.9 + b.p) * b.amp * hy * 0.45;
          ctx.globalAlpha = au * Math.max(0.12, 0.55 + 0.45 * Math.sin(ax * b.f * 5.3 + t * b.s * 3.1 + b.p * 2));
          ctx.save(); ctx.translate(ax, ay); ctx.fillRect(0, 0, sw, len); ctx.restore();
        }
      });
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    // Selene, low on the left, lit from Helios's side
    var mx = W * 0.16, my = hy * 0.64, mr = W * 0.0235, ma = 0.24 + 0.7 * (1 - f);
    ctx.save();
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, 6.2832); ctx.clip();
    ctx.fillStyle = rgb([226, 240, 252], ma); ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
    ctx.fillStyle = rgb(mix(mid, hor, 0.1), 0.86); ctx.beginPath(); ctx.arc(mx - mr * 0.62, my - mr * 0.08, mr * 1.02, 0, 6.2832); ctx.fill();
    ctx.restore();
    // Helios: about 7% bigger than the Sun and whiter. A wide hot glare at the coast, a hard disc in thin air
    var sx = W * 0.8, sy2 = hy * 0.3, gr = W * (0.1 + 0.62 * f);
    var sun = ctx.createRadialGradient(sx, sy2, 0, sx, sy2, gr);
    sun.addColorStop(0, 'rgba(255,255,255,1)'); sun.addColorStop(0.07, 'rgba(214,244,255,' + (0.5 * f + 0.22).toFixed(3) + ')'); sun.addColorStop(1, 'rgba(190,236,255,0)');
    ctx.fillStyle = sun; ctx.fillRect(0, 0, W, hy + sag);
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(sx, sy2, W * 0.0225, 0, 6.2832); ctx.fill();

    // wet clouds stacked against the Stair while you are still under its top
    var ua = clamp01(1 - ft / 22000) * 0.88;
    if (ua > 0.01) {
      ctx.fillStyle = 'rgba(244,252,255,' + ua.toFixed(3) + ')';
      for (i = 0; i < 7; i++) {
        var c = CLOUDS[i], cx0 = ((c.x + t * 0.000006) % 1.3 - 0.15) * W, cy0 = hy - hy * (0.08 + 0.42 * c.d) * (1 - ft / 24000), cr = W * 0.055 * (0.6 + c.s);
        blob(cx0, cy0, cr * 1.5, cr * 0.5); blob(cx0 - cr * 0.7, cy0 + cr * 0.1, cr, cr * 0.42); blob(cx0 + cr * 0.6, cy0 - cr * 0.18, cr * 0.9, cr * 0.5);
      }
    }
    // the thin line of air on the limb
    if (f < 0.95) {
      ctx.save();
      ctx.beginPath(); ctx.moveTo(-10, limb(-10));
      for (x = 0; x <= W + 10; x += 10) ctx.lineTo(x, limb(x));
      ctx.strokeStyle = rgb([140, 240, 232], 0.9 * (1 - f)); ctx.lineWidth = 3; ctx.shadowColor = 'rgba(70,255,190,1)'; ctx.shadowBlur = 24;
      ctx.stroke(); ctx.stroke();
      ctx.restore();
    }
    // sea at the coast, then the planet
    var u = clamp01(ft / 90000), v = clamp01(ft / 3000);
    var gTop = mix(mix([156, 218, 208], [148, 198, 206], v), [128, 216, 236], u), gBot = mix(mix([10, 104, 124], [24, 78, 88], v), [6, 50, 100], u);
    ctx.beginPath(); ctx.moveTo(0, limb(0));
    for (x = 0; x <= W; x += 10) ctx.lineTo(x, limb(x));
    ctx.lineTo(W, limb(W)); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
    var gg = ctx.createLinearGradient(0, hy, 0, H);
    gg.addColorStop(0, rgb(gTop)); gg.addColorStop(0.35, rgb(mix(gTop, gBot, 0.7))); gg.addColorStop(1, rgb(gBot));
    ctx.fillStyle = gg; ctx.fill();

    // the Rokens and the snow-line ranges: hidden behind the Stair from the coast, and gone once you are far above them
    var ra = clamp01(1 - (ft - 66000) / 36000) * clamp01((ft - 6000) / 16000);
    if (ra > 0.01) {
      GRIDGES.forEach(function (R, ri) {
        var over = Math.max(0, ft - R.elev), under = Math.max(0, R.elev - ft);
        var hh = under / 1000 * R.k * H + 0.035 * H / (1 + over / 12000);
        var off = Math.min(over / 1000 * R.k * H * 0.9, (H - hy) * 0.7) + ri * 3;
        var col = mix(hor, R.col, 0.5 + 0.22 * ri);
        ctx.beginPath(); ctx.moveTo(0, limb(0) + off + 12);
        R.pts.forEach(function (p) { ctx.lineTo(p.x * W, limb(p.x * W) + off - p.h * hh); });
        ctx.lineTo(W, limb(W) + off + 12); ctx.closePath();
        var rg = ctx.createLinearGradient(0, hy + off - hh, 0, hy + off + sag + 12);
        rg.addColorStop(0, rgb(col, ra)); rg.addColorStop(0.72, rgb(col, ra * 0.92)); rg.addColorStop(1, rgb(col, 0));
        ctx.fillStyle = rg; ctx.fill();
        if (hh > 8) {
          ctx.beginPath();
          R.pts.forEach(function (p, k) { var px = p.x * W, py = limb(px) + off - p.h * hh; if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
          ctx.strokeStyle = 'rgba(255,255,255,' + (R.snow * ra * (0.35 + 0.65 * f)).toFixed(3) + ')'; ctx.lineWidth = 1.6; ctx.stroke();
        }
      });
    }
    // the Great Stair: six cliff bands, cut by canyons, with waterfalls coming off the terraces
    var sAl = clamp01(1 - (ft - 46000) / 30000);
    if (sAl > 0.01) {
      var sOver = Math.max(0, ft - STAIR.elev), sUnder = Math.max(0, STAIR.elev - ft);
      var sh = sUnder / 1000 * STAIR.k * H + 0.03 * H / (1 + sOver / 9000);
      var sOff = Math.min(sOver / 1000 * STAIR.k * H * 0.9, (H - hy) * 0.7) + 8;
      for (i = 5; i >= 0; i--) {
        var Bd = STAIR.bands[i], top = sh * (i + 1) / 6;
        ctx.beginPath(); ctx.moveTo(0, limb(0) + sOff + 12);
        for (x = 0; x < Bd.pts.length; x++) ctx.lineTo(Bd.pts[x].x * W, limb(Bd.pts[x].x * W) + sOff - top * Bd.pts[x].h);
        ctx.lineTo(W, limb(W) + sOff + 12); ctx.closePath();
        ctx.fillStyle = rgb(mix(STAIR.col, hor, 0.1 + 0.115 * i), sAl); ctx.fill();
        if (sh > 14) {
          ctx.beginPath();
          for (x = 0; x < Bd.pts.length; x++) { var lx = Bd.pts[x].x * W, ly = limb(lx) + sOff - top * Bd.pts[x].h; if (x) ctx.lineTo(lx, ly); else ctx.moveTo(lx, ly); }
          ctx.strokeStyle = 'rgba(214,246,255,' + (0.3 * sAl * (0.4 + 0.6 * f)).toFixed(3) + ')'; ctx.lineWidth = 1; ctx.stroke();
          for (x = 0; x < Bd.falls.length; x++) {
            var wx = Bd.falls[x] * W, wy = limb(wx) + sOff - top * 0.92, wl = sh / 6 * 0.9;
            var wg = ctx.createLinearGradient(0, wy, 0, wy + wl);
            wg.addColorStop(0, 'rgba(236,252,255,' + (0.6 * sAl).toFixed(3) + ')'); wg.addColorStop(1, 'rgba(236,252,255,0)');
            ctx.fillStyle = wg; ctx.fillRect(wx - 1, wy, 2, wl);
          }
        }
      }
    }
    // heat haze over the coast
    var ha = clamp01((A.T - 303) / 22) * 0.3;
    if (ha > 0.01) {
      var hg = ctx.createLinearGradient(0, hy - H * 0.26, 0, hy + H * 0.05);
      hg.addColorStop(0, 'rgba(255,232,200,0)'); hg.addColorStop(0.8, 'rgba(255,232,200,' + ha.toFixed(3) + ')'); hg.addColorStop(1, 'rgba(255,232,200,0)');
      ctx.fillStyle = hg; ctx.fillRect(0, hy - H * 0.26, W, H * 0.31);
    }
    // cloud floor once you are over the ground floor
    var ca = clamp01((ft - 34000) / 16000) * clamp01(1 - (ft - 190000) / 137000) * 0.85;
    if (ca > 0.01) {
      var cs = 0.3 + 0.7 / (1 + ft / 70000);
      CLOUDS.forEach(function (c) {
        var px = ((c.x + t * 0.000004 * (0.4 + c.d)) % 1.3 - 0.15) * W, py = limb(px) + 6 + (H - hy) * Math.pow(c.d, 1.5) * 0.95;
        var rx = W * c.s * (0.05 + 0.2 * c.d) * cs, ry = rx * 0.3;
        ctx.fillStyle = 'rgba(236,250,255,' + (ca * (0.3 + 0.5 * c.d)).toFixed(3) + ')';
        blob(px, py, rx, ry); blob(px - rx * 0.6, py + ry * 0.3, rx * 0.7, ry * 0.8); blob(px + rx * 0.55, py - ry * 0.25, rx * 0.65, ry * 0.9);
      });
    }
    // a Gaian airliner at 70,000 ft, on huge wings
    var jd = ft - 70000;
    if (Math.abs(jd) < 28000) {
      var ja = clamp01(1 - Math.abs(jd) / 28000), jx = ((t * 0.00003) % 1.5 - 0.25) * W;
      var jy = Math.max(H * 0.07, Math.min(H * 0.86, hy + jd / 1000 * 0.009 * H));
      var tr = ctx.createLinearGradient(jx - W * 0.32, 0, jx, 0);
      tr.addColorStop(0, 'rgba(255,255,255,0)'); tr.addColorStop(1, 'rgba(236,252,255,' + (0.7 * ja).toFixed(3) + ')');
      ctx.strokeStyle = tr; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(jx - W * 0.32, jy); ctx.lineTo(jx, jy); ctx.stroke();
      ctx.fillStyle = 'rgba(240,250,255,' + ja.toFixed(3) + ')';
      ctx.beginPath(); ctx.moveTo(jx + 12, jy); ctx.lineTo(jx - 2, jy - 2.2); ctx.lineTo(jx - 9, jy - 11); ctx.lineTo(jx - 12, jy - 11); ctx.lineTo(jx - 8, jy); ctx.lineTo(jx - 5, jy + 12); ctx.lineTo(jx - 1, jy + 12); ctx.lineTo(jx + 2, jy + 1.6); ctx.closePath(); ctx.fill();
    }
    // what it does to whoever is breathing: tunnel vision as the oxygen runs out, then a suit visor past the pressure suit line
    var visor = clamp01((ft - 68438) / 5709), vig = clamp01((92 - GAIA.sat(WHO, z, A.P)) / 70) * (1 - visor);
    if (vig > 0.01) {
      var m = Math.max(W, H), vg = ctx.createRadialGradient(W / 2, H * 0.48, m * (0.42 - 0.24 * vig), W / 2, H * 0.48, m * 0.78);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,' + (0.92 * vig).toFixed(3) + ')');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    }
    if (visor > 0.01) {
      var pad = 9, rad = 44;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W, H);
      ctx.roundRect ? ctx.roundRect(pad, pad, W - pad * 2, H - pad * 2, rad) : ctx.rect(pad, pad, W - pad * 2, H - pad * 2);
      ctx.fillStyle = 'rgba(2,11,20,' + (0.94 * visor).toFixed(3) + ')'; ctx.fill('evenodd');
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(pad, pad, W - pad * 2, H - pad * 2, rad) : ctx.rect(pad, pad, W - pad * 2, H - pad * 2);
      ctx.strokeStyle = 'rgba(70,255,180,' + (0.75 * visor).toFixed(3) + ')'; ctx.lineWidth = 2; ctx.stroke();
      var rf = ctx.createLinearGradient(0, 0, W, H * 0.6);
      rf.addColorStop(0.1, 'rgba(255,255,255,0)'); rf.addColorStop(0.22, 'rgba(255,255,255,' + (0.07 * visor).toFixed(3) + ')'); rf.addColorStop(0.34, 'rgba(255,255,255,0)');
      ctx.fillStyle = rf; ctx.fillRect(pad, pad, W - pad * 2, H - pad * 2);
      ctx.restore();
    }
  }

  function drawSea(d, t, W, H, gaia) {
    var dm = d * 0.3048, L = 0.85 * Math.exp(-dm / 40) + 0.15 * Math.exp(-dm / 260), i, x, dk = gaia ? 1.25 : 1, floor0 = gaia ? 42770 : 33800;
    var top = mix([0, 3, 10], gaia ? [58, 216, 206] : [64, 204, 230], Math.pow(L, 0.55)), bot = mix([0, 1, 6], gaia ? [6, 86, 112] : [8, 78, 132], Math.pow(L, 0.9));
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, rgb(top)); bg.addColorStop(1, rgb(bot));
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    // sun shafts while there is still sun
    var ray = 0.2 * Math.pow(L, 0.7);
    if (ray > 0.004) {
      ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < 7; i++) {
        var rx = W * (0.08 + i * 0.15) + Math.sin(t / 2300 + i * 1.3) * 14, rw = W * (0.05 + 0.03 * Math.sin(i * 2.1));
        var rg = ctx.createLinearGradient(0, 0, 0, H * 0.95);
        rg.addColorStop(0, 'rgba(200,250,255,' + ray.toFixed(3) + ')'); rg.addColorStop(1, 'rgba(200,250,255,0)');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx + rw, 0); ctx.lineTo(rx + rw * 2.6 - W * 0.12, H * 0.95); ctx.lineTo(rx - rw * 1.2 - W * 0.12, H * 0.95); ctx.closePath(); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    // the surface, seen from underneath
    if (d < 70) {
      var sy = H * 0.13 - d * (H * 0.004);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, sy);
      for (x = 0; x <= W; x += 8) ctx.lineTo(x, sy + Math.sin(x / 26 + t / 600) * 4 + Math.sin(x / 11 - t / 420) * 2);
      ctx.lineTo(W, 0); ctx.closePath();
      ctx.fillStyle = 'rgba(214,246,255,' + (0.85 * clamp01(1 - d / 70)).toFixed(3) + ')'; ctx.fill();
    }
    // your own lamp, once the sun is gone
    var lamp = clamp01((0.25 - L) / 0.25);
    if (lamp > 0.01) {
      var lg = ctx.createRadialGradient(W * 0.5, H * 1.08, 0, W * 0.5, H * 1.08, H * 0.95);
      lg.addColorStop(0, 'rgba(170,215,255,' + (0.26 * lamp).toFixed(3) + ')'); lg.addColorStop(1, 'rgba(170,215,255,0)');
      ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
    }
    // the floor of the Challenger Deep
    if (d > floor0) {
      var fy = H - clamp01((d - floor0) / 2076) * H * 0.3;
      ctx.beginPath(); ctx.moveTo(0, H);
      for (x = 0; x <= W; x += 10) ctx.lineTo(x, fy + Math.sin(x / 47) * 7 + Math.sin(x / 19 + 2) * 3);
      ctx.lineTo(W, H); ctx.closePath();
      var fg = ctx.createLinearGradient(0, fy, 0, H);
      fg.addColorStop(0, 'rgba(120,112,98,.95)'); fg.addColorStop(1, 'rgba(38,34,30,1)');
      ctx.fillStyle = fg; ctx.fill();
    }
    // marine snow
    for (i = 0; i < SNOW.length; i++) {
      var s = SNOW[i], py = ((s.y + t * s.v * 0.000018) % 1) * H, px = s.x * W + Math.sin(t / 2100 + s.p) * 7;
      ctx.fillStyle = 'rgba(225,240,255,' + ((0.1 + 0.34 * Math.max(L, lamp * 0.8)) * s.a).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(px, py, s.r, 0, 6.2832); ctx.fill();
    }
    // living light
    var ba = clamp01((0.2 - L) / 0.2) * clamp01(1 - (dm - 7000 * dk) / 6000 * 0.6);
    if (ba > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < BIO.length; i++) {
        var b = BIO[i], pu = Math.max(0, Math.sin(t / 900 * b.s + b.p));
        if (pu < 0.05) continue;
        var bx = b.x * W + Math.sin(t / 3100 + b.p) * 12, by = b.y * H, bc = b.c < 0.5 ? '80,240,255' : (b.c < 0.8 ? '90,255,170' : '120,150,255');
        var bgd = ctx.createRadialGradient(bx, by, 0, bx, by, b.r * 3.2);
        bgd.addColorStop(0, 'rgba(' + bc + ',' + (0.95 * ba * pu).toFixed(3) + ')'); bgd.addColorStop(1, 'rgba(' + bc + ',0)');
        ctx.fillStyle = bgd; ctx.beginPath(); ctx.arc(bx, by, b.r * 3.2, 0, 6.2832); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    // who lives here
    var fa = clamp01(L * 4) * 0.8;
    if (fa > 0.02) {
      ctx.fillStyle = 'rgba(6,44,74,' + fa.toFixed(3) + ')';
      for (i = 0; i < FISH.length; i++) {
        var fi = FISH[i], fx = ((t * 0.00004 * fi.s + fi.o) % 1.4 - 0.2) * W, fyy = H * (0.3 + 0.36 * fi.y) + Math.sin(t / 700 + i) * 4, fs = 9 * fi.s;
        blob(fx, fyy, fs, fs * 0.36);
        ctx.beginPath(); ctx.moveTo(fx - fs * 0.8, fyy); ctx.lineTo(fx - fs * 1.6, fyy - fs * 0.45); ctx.lineTo(fx - fs * 1.6, fyy + fs * 0.45); ctx.closePath(); ctx.fill();
      }
    }
    var je = win(dm, 150, 1600, 200);
    if (je > 0.02) {
      var jx = W * 0.72 + Math.sin(t / 4000) * 18, jy = H * 0.36 + Math.sin(t / 1500) * 12, jr = W * 0.07;
      ctx.fillStyle = 'rgba(190,150,255,' + (0.42 * je).toFixed(3) + ')';
      ctx.beginPath(); ctx.ellipse(jx, jy, jr, jr * 0.75, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(205,175,255,' + (0.4 * je).toFixed(3) + ')'; ctx.lineWidth = 1.2;
      for (i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(jx + i * jr * 0.25, jy);
        ctx.quadraticCurveTo(jx + i * jr * 0.25 + Math.sin(t / 600 + i) * 7, jy + jr * 0.9, jx + i * jr * 0.3 + Math.sin(t / 800 + i * 2) * 5, jy + jr * 1.8);
        ctx.stroke();
      }
    }
    var an = win(dm, 900 * dk, 5200 * dk, 300);
    if (an > 0.02) {
      var ax = W * 0.3 + Math.sin(t / 5200) * 22, ay = H * 0.4 + Math.sin(t / 2600) * 9, ar = W * 0.085;
      ctx.fillStyle = 'rgba(26,34,56,' + (0.95 * an).toFixed(3) + ')';
      blob(ax, ay, ar, ar * 0.72);
      ctx.beginPath(); ctx.moveTo(ax - ar * 0.8, ay); ctx.lineTo(ax - ar * 1.6, ay - ar * 0.5); ctx.lineTo(ax - ar * 1.6, ay + ar * 0.5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(60,76,110,' + an.toFixed(3) + ')'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(ax + ar * 0.3, ay - ar * 0.6); ctx.quadraticCurveTo(ax + ar * 0.9, ay - ar * 1.7, ax + ar * 1.35, ay - ar * 0.75); ctx.stroke();
      var lx = ax + ar * 1.35, ly = ay - ar * 0.75, lp = 0.7 + 0.3 * Math.sin(t / 380);
      var lgd = ctx.createRadialGradient(lx, ly, 0, lx, ly, ar * 1.1);
      lgd.addColorStop(0, 'rgba(210,255,170,' + (an * lp).toFixed(3) + ')'); lgd.addColorStop(0.2, 'rgba(150,255,150,' + (0.5 * an * lp).toFixed(3) + ')'); lgd.addColorStop(1, 'rgba(120,255,150,0)');
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = lgd; ctx.beginPath(); ctx.arc(lx, ly, ar * 1.1, 0, 6.2832); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(235,245,255,' + (0.8 * an).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(ax + ar * 0.55, ay - ar * 0.15, 1.6, 0, 6.2832); ctx.fill();
    }
    var sn = clamp01((dm - 5600 * dk) / 500) * clamp01((8500 * dk - dm) / 400);
    if (sn > 0.02) {
      var gx = W * 0.62 + Math.sin(t / 4300) * 26, gy = H * 0.5 + Math.sin(t / 1900) * 8, gl = W * 0.13;
      ctx.fillStyle = 'rgba(236,224,238,' + (0.5 * sn).toFixed(3) + ')';
      ctx.beginPath(); ctx.moveTo(gx + gl * 0.5, gy);
      ctx.quadraticCurveTo(gx + gl * 0.35, gy - gl * 0.24, gx, gy - gl * 0.14);
      ctx.quadraticCurveTo(gx - gl * 0.5, gy - gl * 0.04 + Math.sin(t / 300) * 3, gx - gl * 0.95, gy + Math.sin(t / 300 + 1) * 6);
      ctx.quadraticCurveTo(gx - gl * 0.5, gy + gl * 0.08 + Math.sin(t / 300) * 3, gx, gy + gl * 0.14);
      ctx.quadraticCurveTo(gx + gl * 0.35, gy + gl * 0.22, gx + gl * 0.5, gy); ctx.closePath(); ctx.fill();
    }
  }

  function draw(ft, t) {
    var W = VW, H = VH;
    if (!W || !H) return;
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0;
    if (ft >= 0 && SB.mode !== 'below' || ft > 0) (PLANET === 'gaia' ? drawGaiaSky : drawSky)(ft, t, W, H); else drawSea(-ft, t, W, H, PLANET === 'gaia');
    var sc = ctx.createLinearGradient(0, H * 0.5, 0, H);
    sc.addColorStop(0, 'rgba(0,0,0,0)'); sc.addColorStop(1, 'rgba(0,0,0,.45)');
    ctx.fillStyle = sc; ctx.fillRect(0, H * 0.5, W, H * 0.5);
  }
  function frame(t) { if (!sceneRunning) return; draw(SB.alt, t); requestAnimationFrame(frame); }
  function startScene() {
    sizeCanvas();
    window.addEventListener('resize', function () { sizeCanvas(); sizeInput(); });
    if (reduce) return;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        var on = es[0].isIntersecting;
        if (on && !sceneRunning) { sceneRunning = true; requestAnimationFrame(frame); }
        if (!on) sceneRunning = false;
      }).observe(cv);
    } else { sceneRunning = true; requestAnimationFrame(frame); }
  }

  /* =====================================================================
     Gaia: Earth's mirror planet. Every height on Earth sits 7,560 m higher, dry land below the sea
     is 10 times deeper, and the oceans are 25% deeper.
     ===================================================================== */
  var UP_M = 7560;
  var GNOTE = {
    'ohnerakaga-kahtenhsa': '“Under the Thunderbreak,” the Tayanroken South Base Camp village and the biggest tent town on the mountain. Seasonal climbers’ camp, only busy in climbing season, just below the Gaians’ living ceiling of 13,500 m (44,291 ft).',
    'ionkhia-tenhsa': '“Cold Camp,” the quieter Tayanroken North Base Camp village, with fewer outfitters. Seasonal climbers’ camp, only busy in climbing season, just below the Gaians’ living ceiling of 13,500 m (44,291 ft).',
    'onkwehonwe-kahtenhsa': '“Last Fire Place,” below base camp. Seasonal climbers’ camp, only busy in climbing season, just below the Gaians’ living ceiling of 13,500 m (44,291 ft).',
    'summitcrest': 'The highest town on Gaia, level with Everest Base Camp. About 750,000 people with its four districts. The athletic training capital of the US.',
    'skawenta': 'The north-side acclimatization stop and outfitter outpost for Mount Tayanroken. Tsiʼkaroñwaheh, “where the clouds sleep,” towers over town at 15,710 m.',
    'rinconada-alta': 'Old gold-mining town near the New Aragon border. Its shafts climb to about 45,143 ft, the highest mines on Gaia. Home of the Mineros.',
    'bouldren': 'Home of the University of Tayanoa Yaks. Folston Field sits at 40,163 ft.',
    'summitbrook': 'Capital of Tayanoa, the biggest city in the US with 24 million in the metro, and the highest major city on Gaia. The official elevation is 40,643 ft (12,388 m), the downtown reading and the low end of the city, which climbs to 40,973 ft (12,489 m). Pyratech Arena sits right at the official elevation, 40,643 ft, like every venue in the city. The whole metro runs from 40,360 ft in Aspenwood to 41,803 ft (12,742 m) in the southern foothills. Water boils at 166°F here, so every kitchen has a pressure cooker.',
    'aspenwood': 'Summitbrook’s biggest suburb. SOVRN Arena, home of the Pallor Wraith and the Hoarfrost, sits at 40,360 ft, the same as Aspenwood, which is exactly 283 ft below Summitbrook.',
    'blackened-hills': 'Home of the BH-BL Hoplites.',
    'cliffton-mesa': 'Home of the Shen Highlanders, next door to Blackened Hills.',
    'tsikahnekara': '“Where the Snow Is Counted.” The highest staffed research station on Gaia, run by the University of Tayanoa from mid-June to mid-September. The buildings sit at 44,403 ft, above the Gaians’ living ceiling, and the instrument platform reaches 44,757 ft.',
    'ahskenia': '“Standing Stone.” The year-round village for the Tayanroken North side, about 100 km and six days from North Base Camp. It ties Luxora’s height exactly. It has fewer than 1,000 people, so it counts as a village, not a town.',
    'colorandoa-city': 'Five boroughs: Manhawen, Brecklyn, Crowns, the Branx, and Staton Mesa. Metro of about 10.05 million. On Gaia it sits at 35,729 ft.',
    'newhallow': 'Right next door to Tayanoa City, 20 ft lower. Jonas F. Kerrick International Airport sits at the same 35,709 ft.',
    'coalinga': 'Sits on Lake Erawie. Metro of about 7.78 million. Home of the University at Coalinga and Coalinga State. At 35,381 ft it sits 348 ft below Tayanoa City.',
    'lhuptseh': 'Between Selvak and Coalinga. Metro of about 8.86 million. On Gaia it sits at 36,792 ft.',
    'aleron': 'The heart of the Aleron Region. Metro of about 5.51 million. On Gaia it sits at 36,951 ft.',
    'e0': 'Gold-mining town. The highest town on Gaia outside Tayanoa.'
  };
  var DATA_G = DATA.map(function (d) {
    var e = {}, k;
    for (k in d) e[k] = d[k];
    e.exact = d.exact + UP_M; e.m = Math.round(e.exact); e.ft = Math.round(e.exact / 0.3048);
    e.dFt = e.ft - 40643; e.dM = e.m - 12388;
    e.note = GNOTE.hasOwnProperty(d.id) ? GNOTE[d.id] : d.note.replace(/on Earth/g, 'on Gaia');
    return e;
  });
  var BYID_G = {};
  DATA_G.forEach(function (d) { BYID_G[d.id] = d; });
  BYID_G.__line = { id: '__line', n: 'The line', ft: 40643, m: 12388, exact: 12388.032, band: 'on' };
  var MARKERS_G = [
    { m: 13500, show: 13500, ft: 44291, text: 'The Gaians’ living ceiling. Nobody on Gaia lives higher than this for good. Anything above is a seasonal stop for climbers.', scope: 'any' },
    { m: 11060, show: 11060, ft: 36286, text: 'The world list stops here. Below this, only Tayanoa is on the board.', scope: 'all' },
    { m: 10778.7, show: 10779, ft: 35363, text: 'Tayanoa’s floor. Nothing in the state sits lower.', scope: 'cl' }
  ];
  var ZONES_UP_G = [
    [0, 'The coast', 'A thin strip of land at sea level. The air presses down exactly as hard as Earth’s does at sea level, but a third of it is oxygen, so every breath carries about 64% more oxygen than on Earth. It averages 130°F. Hypercanes spin offshore. The only people down here are the dock crews at the ports.'],
    [500, 'The Great Stair', 'Cliff bands and terraces climbing 7,560 meters from the sea to where the land really starts. It is the wettest place on the planet and nobody lives on it. Rivers drop down it through canyons and waterfalls, and the Lifts carry people past it.'],
    [24803, 'Gaia’s ground floor', 'The top of the Great Stair, where Earth’s coastlines sit. Gaia’s New York, London and Tokyo are all up here, and it is about 59°F on an average day. Average ground on the whole planet is only 840 meters higher.'],
    [33415, 'High country', 'Tree lines and snow lines start showing up, depending on where you are. Summitbrook sits in this band at 12,388 meters, under a deep, dark blue sky where auroras are a regular thing.'],
    [44291, 'Above the living ceiling', 'No Gaian lives up here for good. This is climbing country. The camps on Gaia’s Everest are all in this band, and a climber from Earth, even with the extra oxygen, reaches their own death zone between Camp III and Camp IV.'],
    [52493, 'The Gaian death zone', 'Even Gaians can’t keep up here. Gaia’s Everest and the rest of the Roken 14 top out in this zone. Mount Tayanroken climbs through all of it and pokes 9 meters past the mask line.'],
    [57415, 'Past the mask line', 'Only the very top of Mount Tayanroken reaches up here, 9 meters past the line. From here up, everybody needs a sealed oxygen mask, Gaian or not. Gaian airliners cruise in this band on huge wings.'],
    [74147, 'Past the pressure suit line', 'A mask is not enough anymore. From here up it is a full pressure suit for everyone. The sky is close to black and Helios is a hard white disc.'],
    [95144, 'Past the Armstrong limit', 'The pressure is so low that water boils at body temperature. Gaia’s air thins out more slowly than Earth’s, so this line sits up at about 29,000 meters. On Earth it sits near 19,000.'],
    [164042, 'Upper air', 'Far above anything that flies. Gaia’s air thins out slowly, so there is still more of it up here than Earth has at this height. The sky is black, the stars are out, and they are not Earth’s constellations.']
  ];
  var ZONES_DOWN_G = [
    [0, 'Sunlight zone', 'Warm, bright water with the surface shimmering overhead. Helios is whiter and stronger than the Sun, and nearly all the sea life you know lives in this layer.'],
    [656, 'Twilight zone', 'The last light fades to a dim blue glow from above. The water is cold now, and animals start making their own light.'],
    [3281, 'Midnight zone', 'No sunlight at all. Pitch black and just above freezing. Gaia’s oceans are a quarter deeper than Earth’s, so this zone runs a lot farther down.'],
    [16404, 'The abyss', 'Flat, black, near-freezing plains of mud. The average ocean floor on Gaia sits just above this, 4,610 meters down.'],
    [24606, 'Hadal zone', 'Only the deep trenches reach this far. Gaia’s Challenger Deep bottoms out 13,669 meters down, a quarter deeper than Earth’s, and things still live there.']
  ];
  var MARKS_G = [
    [-44846, 'The bottom of the Challenger Deep'], [-24606, 'The start of the hadal zone', 'l'], [-16404, 'The start of the abyss', 'l'],
    [-15625, 'The wreck of the Titanic'], [-15125, 'The average depth of the ocean', 'l'], [-14108, 'The Dead Sea shore, the lowest land on Gaia'],
    [-3281, 'The end of the twilight zone', 'l'], [-2820, 'Badwater Basin in Death Valley'], [-656, 'The end of the sunlight zone', 'l'],
    [0, 'Sea level', 'l'], [24803, 'The top of the Great Stair', 'l'], [27559, 'Average ground on Gaia', 'l'], [30083, 'Denver'],
    [35363, 'Selvak, Tayanoa’s floor'], [35729, 'Tayanoa City'], [40643, 'Summitbrook and Pyratech Arena, the line'],
    [41535, 'La Rinconada, Peru'], [42401, 'Summitcrest and Everest Base Camp'], [44291, 'The Gaians’ living ceiling', 'l'],
    [44144, 'Kilimanjaro’s summit'], [42848, 'Onkwehonwe Kahtenhsa'], [43176, 'Ionkhia Tenhsa'], [43832, 'Ohnerakaga Kahtenhsa'], [44701, 'Camp I on Everest'], [45113, 'Denali’s summit'],
    [45143, 'Rinconada Alta’s highest mine shafts'], [45801, 'Camp II on Everest'], [47641, 'Aconcagua’s summit'],
    [48425, 'Camp III on Everest'], [50787, 'Camp IV on Everest'], [52493, 'The Gaian death zone, 16,000 meters', 'l'],
    [53054, 'K2’s summit'], [53835, 'Everest’s summit'], [57415, 'The mask line', 'l'], [57444, 'Mount Tayanroken’s summit'],
    [70000, 'A Gaian airliner at cruise', 'l'], [74147, 'The pressure suit line', 'l'], [95144, 'The Armstrong limit', 'l'], [327360, '62 miles up', 'l']
  ];
  MARKS_G.sort(function (a, b) { return a[0] - b[0]; });   // the living ceiling now sits just above Kilimanjaro's summit
  var PRESETS_G = [
    ['The line', 40643], ['Sea level', 0], ['Top of the Great Stair', 24803], ['Average ground', 27559], ['Summitcrest', 42401], ['Living ceiling', 44291],
    ['Death zone', 52493], ['Everest', 53835], ['Mask line', 57415], ['Mount Tayanroken', 57444], ['Airliner cruise', 70000], ['Pressure suit line', 74147], ['Armstrong limit', 95144],
    ['62 miles up', 327360], ['Dead Sea shore', -14108], ['Titanic', -15625], ['Challenger Deep', -44846]
  ];
  var WORLDS = {
    earth: {
      LINE_M: LINE_M, LINE_FT: LINE_FT, MIN_M: MIN_M, MAX_M: MAX_M, MAX_UP: MAX_UP, MAX_DOWN: MAX_DOWN, LINE_IN: LINE_IN, LINE_WORDS: LINE_WORDS,
      DATA: DATA, BYID: BYID, MARKERS: MARKERS, ZONES_UP: ZONES_UP, ZONES_DOWN: ZONES_DOWN, MARKS: MARKS, PRESETS: PRESETS, TRACK: TRACK,
      PILE_T: PILE_T, PILE_MARKS: PILE_MARKS, sb: { alt: 0, mode: 'above', last: { above: 0, below: 0 } }
    },
    gaia: {
      LINE_M: 12388.032, LINE_FT: 40643, MIN_M: MIN_M + UP_M, MAX_M: MAX_M + UP_M, MAX_UP: 327360, MAX_DOWN: -44846,
      LINE_IN: { ft: '40,643 ft', m: '12,388 m', mi: '8 mi', km: '12 km' },
      LINE_WORDS: { ft: '12,388 meters', m: '40,643 feet', mi: '12 kilometers', km: '8 miles' },
      DATA: DATA_G, BYID: BYID_G, MARKERS: MARKERS_G, ZONES_UP: ZONES_UP_G, ZONES_DOWN: ZONES_DOWN_G, MARKS: MARKS_G, PRESETS: PRESETS_G,
      TRACK: {
        above: 'linear-gradient(90deg, #7FE9FF 0%, #1B8FB0 14%, #46FFB4 27%, #7FE9FF 35%, #FF5CCB 40%, #9B6BFF 50%, #0B1D4A 68%, #020B14 100%)',
        below: 'linear-gradient(90deg, #7FE9FF 0%, #1B8FB0 12%, #0A4460 30%, #04182B 58%, #010509 100%)'
      },
      PILE_T: { ft: [[36000, 38000, 42000, 44000], 0.3048, 0], m: [[11000, 11500, 12500, 13500], 1, 0], mi: [[7, 8], 1609.344, 0], km: [[11, 12, 13], 1000, 0] },
      PILE_MARKS: [[13500, 'living ceiling']],
      sb: { alt: 40643, mode: 'above', last: { above: 40643, below: 0 } }
    }
  };
  function buildStops(w, gaia) {
    var out = [];
    w.DATA.forEach(function (d) {
      out.push({ id: d.id, n: d.n, where: d.where, flag: d.flag || '', kind: 'c', cl: !!d.cl, ft: d.ft, note: d.note || '', tag: d.tag || '' });
    });
    PLACES.forEach(function (p) {
      var o = p[6] || {}, ex = p[4] === 'ft' ? p[3] * 0.3048 : p[3], ft;
      if (!gaia) ft = p[4] === 'ft' ? p[3] : Math.round(ex / 0.3048);
      else if (o.g != null) ft = o.g;
      else ft = Math.round((ex >= 0 ? ex + UP_M : (p[2] === 'd' ? ex * 1.25 : ex * 10)) / 0.3048);
      out.push({ id: '', n: p[0], where: p[1], flag: '', kind: p[2], cl: !!o.cl, ft: ft, tag: '',
        note: gaia ? (o.gn != null ? o.gn : p[5].replace(/on Earth/g, 'on Gaia')) : p[5] });
    });
    w.MARKS.forEach(function (m) { if (m[2]) out.push({ id: '', n: m[1], where: '', flag: '', kind: 'l', cl: false, ft: m[0], note: '', tag: '' }); });
    return out.filter(function (s) { return s.ft >= w.MAX_DOWN && s.ft <= w.MAX_UP; }).sort(function (a, b) { return a.ft - b.ft; });
  }
  WORLDS.earth.STOPS = buildStops(WORLDS.earth, false);
  WORLDS.gaia.STOPS = buildStops(WORLDS.gaia, true);
  var STOPS = WORLDS.earth.STOPS;
  function useWorld(w) {
    LINE_M = w.LINE_M; LINE_FT = w.LINE_FT; MIN_M = w.MIN_M; MAX_M = w.MAX_M; MAX_UP = w.MAX_UP; MAX_DOWN = w.MAX_DOWN; LINE_IN = w.LINE_IN; LINE_WORDS = w.LINE_WORDS;
    DATA = w.DATA; BYID = w.BYID; MARKERS = w.MARKERS; ZONES_UP = w.ZONES_UP; ZONES_DOWN = w.ZONES_DOWN; MARKS = w.MARKS; PRESETS = w.PRESETS; TRACK = w.TRACK;
    PILE_T = w.PILE_T; PILE_MARKS = w.PILE_MARKS;
    SNAPS = MARKS.map(function (m) { return m[0]; });
    STOPS = w.STOPS; PL.cur = null; PL.fly = false; PL.sig = ''; PL.listKey = '';
  }

  /* What the air is doing on Gaia, for a Gaian or for a visitor from Earth */
  function capFirst(s) { return s.replace(/^./, function (c) { return c.toUpperCase(); }); }
  function gear(z, tF, gaian, unit) {
    z = Math.round(z);
    var suit = ['Pressure suit', 'Past the pressure suit line, a mask is not enough for anyone.', 'bad'];
    if (gaian) {
      if (z < 7560) return ['Nothing', tF >= 90 ? 'Plenty of air for a Gaian. It is the heat that keeps people away.' : 'Plenty of air for a Gaian. Nobody lives on the Great Stair, though.', 'good'];
      if (z < GAIA.CEIL) return ['Nothing', 'This is home. Gaians live for good all the way up to ' + altStr(44291, unit) + ' ' + unit + '.', 'good'];
      if (z < GAIA.DEATH) return ['Nothing, for a visit', 'Above the living ceiling. A Gaian can climb here, but nobody stays.', 'warn'];
      if (z < GAIA.MASKZ) return ['Bottled oxygen', 'The Gaian death zone. Even Gaians can’t last up here without it.', 'bad'];
      if (z < GAIA.SUITZ) return ['Sealed oxygen mask', 'Past the mask line, Gaian lungs are no help.', 'bad'];
      return suit;
    }
    if (z < 7560) return tF >= 90 ? ['Cooling suit', z < 150 ? 'For the heat. Gaia’s coast averages 130°F.' : 'It is about ' + tF + '°F here on an average day. The coast averages 130.', 'warn'] :
      ['No gear yet', 'Thick enough for someone from Earth. The oxygen tube goes on at the top of the Great Stair.', 'good'];
    if (GAIA.o2Alt(z) < 5486) return ['Oxygen tube, altitude meds', 'A tube under the nose is enough across Gaia’s low ground.', 'warn'];
    if (GAIA.o2Alt(z) < 8000) return ['Full oxygen mask, 24/7', 'Plus a pressurized room to sleep in. This is the rule in Summitbrook.', 'bad'];
    if (z < GAIA.SUITZ) return ['Sealed pure-oxygen mask', 'A visitor from Earth is in their own death zone from here up.', 'bad'];
    return suit;
  }
  function gaiaNumbers(ft, below) {
    var unit = state.unit, z = ft * 0.3048, A = GAIA.atm(z), B = PHYS.boil(A.P), o2 = GAIA.O2 * A.P / 1000;
    // samePress: where Earth's air has this pressure. same: where each breath on Earth holds this much oxygen.
    var samePress = PHYS.alt(A.P), same = PHYS.alt(GAIA.eqP(A.P)), gaian = WHO === 'gaian', feels = gaian ? GAIA.lungs(z, same) : same;
    var s = gaian ? PHYS.spo2(PHYS.atm(feels).P) : PHYS.spo2(GAIA.eqP(A.P)), e = PHYS.ept(feels / 0.3048);
    var tC = Math.round(A.T - 273.15), tF = Math.round((A.T - 273.15) * 1.8 + 32);
    var water = GAIA.P0 + 1025 * 7.84532 * Math.max(0, -z), wr = water / GAIA.P0;
    var at = function (m) { return altStr(m / 0.3048, unit) + ' ' + unit; };
    if (below) {
      $('feelNow').textContent = 'In the water, about ' + num(wr, wr < 100 ? 1 : 0) + ' times the air at Gaia’s sea level is pressing on you. If this were a dry shaft open to the sky instead, the air would be about ' + minus(tF) + '°F (' + minus(tC) + '°C) and ' + Math.round(A.rho / GAIA.RHO0) + ' times as thick as at Gaia’s coast.';
    } else {
      var who;
      if (gaian) who = z > GAIA.MASKZ ? 'Gaian lungs are no help this high. Each breath holds as little oxygen as Earth’s air at ' + at(same) + '.' :
        (feels < 1 ? 'For a Gaian, this is thicker than sea-level air is for you.' : 'For a Gaian, breathing here is like you breathing at ' + at(feels) + ' on Earth.');
      else who = same < 1 ? 'Each breath holds more oxygen than Earth’s air at sea level, so a visitor has plenty to breathe.' : 'For someone from Earth, each breath holds as much oxygen as it does at ' + at(same) + ' back home.';
      $('feelNow').textContent = 'About ' + minus(tF) + '°F (' + minus(tC) + '°C) outside on an average day. ' + who;
    }
    $('gPl').textContent = below ? 'Pressure in open air' : 'Pressure';
    $('gSl').textContent = 'Simulated SpO2, ' + (gaian ? 'Gaian' : 'Earth visitor');
    $('gFl').textContent = 'FAA performance time, ' + (gaian ? 'Gaian' : 'Earth visitor');
    setG('gP', pres(A.P), capFirst(share(A.P / GAIA.P0).replace('sea level', 'Gaia’s sea level')) + '.');
    setG('gD', dens(A.rho), capFirst(share(A.rho / 1.225).replace('sea level', 'Earth’s sea level')) + '.');
    setG('gS', Math.round(s) + '<i>%</i>', gaian ?
      (s >= 94 ? 'Easy breathing for a Gaian.' : s >= 88 ? 'Normal for Gaians who live this high.' : s >= 75 ? 'Low. Acclimatized Gaians function here, slowly.' :
        s >= 40 ? 'Dangerous without bottled oxygen, even for a Gaian.' : s > 0.5 ? 'A Gaian passes out fast without a mask.' : 'No usable oxygen. Pressure suit or nothing.') :
      (s >= 94 ? 'Plenty of oxygen for someone from Earth.' : s >= 88 ? 'About what a visitor reads high in the Andes.' : s >= 75 ? 'Low. A visitor from Earth feels every step.' :
        s >= 40 ? 'Dangerous for a visitor without a mask.' : s > 0.5 ? 'A visitor passes out fast without a sealed mask.' : 'No usable oxygen. Pressure suit or nothing.'),
      s >= 94 ? 'good' : (s >= 80 ? 'warn' : 'bad'));
    var bC = B.K - 273.15, bF = bC * 1.8 + 32;
    setG('gB', (bF < 0 ? '−' : '') + num(Math.abs(bF), 0) + '<i>°F</i>',
      (bC < 0 ? '−' : '') + num(Math.abs(bC), 0) + '°C, ' + num(B.K, 0) + ' K' +
      (B.ice ? '. Liquid water can’t exist here, so ice turns straight to vapor.' : (Math.abs(bC - 37) < 1 ? '. That is body temperature.' : (bC < 36 ? '. Cooler than your body.' : (bC > 100.5 ? '. Hotter than a rolling boil at Earth’s sea level.' : '')))));
    setG('gO', pres(o2 * 1000), capFirst(share(o2 / 21.2276).replace('sea level', 'Earth’s sea level')) + '.');
    if (e) setG('gF', secs(e[0], e[1]), gaian ? 'How long a Gaian can think straight without extra oxygen.' : 'How long a visitor from Earth can think straight without a mask.', e[1] < 150 ? 'bad' : 'warn');
    else setG('gF', 'No limit', gaian ? 'For a Gaian, the clock does not start until about the living ceiling.' : 'The clock starts where each breath holds as little oxygen as Earth’s air at 18,000 ft.', 'good');
    $('gE').hidden = false;
    setG('gE', altStr(samePress / 0.3048, unit) + '<i>' + unit + '</i>', samePress < -431 ? 'Thicker than open air gets anywhere on Earth.' : (Math.abs(samePress) < 30 ? 'The same as Earth’s air at sea level.' : (samePress < 1 ? 'Thicker than Earth’s air at sea level.' : 'Earth’s air is this thin at that height. With Gaia’s extra oxygen, each breath here matches Earth’s at ' + at(same) + '.')));
    $('gK').hidden = below;
    if (!below) {
      var k = gear(z, tF, gaian, unit);
      $('gKl').textContent = gaian ? 'What a Gaian needs here' : 'What an Earth visitor needs here';
      setG('gK', k[0], k[1], k[2]);
    }
    $('gW').hidden = !below;
    if (below) setG('gW', pres(water), num(wr, wr < 100 ? 1 : 0) + ' times the air at Gaia’s sea level, or about ' + num(water / 6894.757, 0) + ' pounds on every square inch.' +
      (z <= -13000 ? ' Gravity is lighter here, so this is about the same crush as the bottom of Earth’s Challenger Deep.' : ''));
    $('fine').textContent = below ? 'The air tiles treat this depth as a dry shaft open to the sky. The ocean tile is the real water pressure under Gaia’s lighter gravity.' : '';
    var you = $('rulerYou');
    if (you) {
      var on = ft >= 0 && ft <= RULER_TOP;
      you.setAttribute('visibility', on ? 'visible' : 'hidden');
      if (on) you.setAttribute('cy', rulerY(ft).toFixed(1));
    }
  }

  /* Two rulers: [Earth name, Earth ft, Gaia name, Gaia ft, the line] */
  var RULER_TOP = 105000, RULER = [
    ['Coastlines', 0, 'Top of the Stair', 24803],
    ['Average land', 2756, 'Average land', 27559],
    ['Summitbrook', 15840, 'Summitbrook', 40643, 1],
    ['Living limit', 18045, 'Living ceiling', 44291],
    ['Death zone', 26247, 'Death zone', 52493],
    ['Everest', 29032, 'Everest', 53835],
    ['Mount Tayanroken', 32641, 'Mount Tayanroken', 57444],
    ['Armstrong limit', 63000, 'Armstrong limit', 95144]
  ];
  var RUL = { W: 360, top: 44, plot: 446, pad: 34, xE: 134, xG: 226 };
  function rulerY(ft) { return RUL.top + RUL.plot - ft / RULER_TOP * RUL.plot; }
  function drawRuler() {
    var unit = state.unit, H = RUL.top + RUL.plot + RUL.pad, xE = RUL.xE, xG = RUL.xG, y0 = rulerY(0), yTop = rulerY(RULER_TOP);
    var spread = function (ys) { // two-line labels can't sit closer than 26 or on the sea line; walk up from the bottom
      var out = [], prev = Infinity;
      ys.forEach(function (y) { var v = Math.min(y, prev - 26, y0 - 13); out.push(v); prev = v; });
      return out;
    };
    var yE = RULER.map(function (r) { return rulerY(r[1]); }), yG = RULER.map(function (r) { return rulerY(r[3]); });
    var lE = spread(yE), lG = spread(yG), f1 = function (v) { return v.toFixed(1); };
    var s = '<svg viewBox="0 0 ' + RUL.W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><linearGradient id="stairgrad" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FF6A3D"/><stop offset=".55" stop-color="#FFC56B"/><stop offset="1" stop-color="#D6FF6A"/></linearGradient></defs>' +
      '<text class="hd" x="' + xE + '" y="24" text-anchor="middle">Earth</text><text class="hd ga" x="' + xG + '" y="24" text-anchor="middle">Gaia</text>' +
      '<line class="trk" x1="' + xE + '" x2="' + xE + '" y1="' + f1(yTop) + '" y2="' + f1(y0) + '"/>' +
      '<line class="trk" x1="' + xG + '" x2="' + xG + '" y1="' + f1(yTop) + '" y2="' + f1(y0) + '"/>' +
      '<rect class="stair" x="' + (xG - 5) + '" y="' + f1(yG[0]) + '" width="10" height="' + f1(y0 - yG[0]) + '" rx="5"/>' +
      '<line class="sea" x1="16" x2="' + (RUL.W - 16) + '" y1="' + f1(y0) + '" y2="' + f1(y0) + '"/>' +
      '<text x="' + (RUL.W / 2) + '" y="' + f1(y0 + 26) + '" text-anchor="middle">Sea level, the one line that never moved</text>' +
      '<text class="nm" x="' + (xG + 22) + '" y="' + f1((y0 + yG[0]) / 2 - 2) + '">The Great Stair</text>' +
      '<text x="' + (xG + 22) + '" y="' + f1((y0 + yG[0]) / 2 + 10) + '">' + altStr(24803, unit) + ' ' + unit + ' of cliffs</text>';
    RULER.forEach(function (r, i) {
      var hot = r[4] ? ' hot' : '';
      s += '<line class="lnk' + hot + '" x1="' + (xE + 6) + '" y1="' + f1(yE[i]) + '" x2="' + (xG - 6) + '" y2="' + f1(yG[i]) + '"/>' +
        '<circle class="dotE' + hot + '" cx="' + xE + '" cy="' + f1(yE[i]) + '" r="4.5"/><circle class="dotG' + hot + '" cx="' + xG + '" cy="' + f1(yG[i]) + '" r="4.5"/>' +
        '<polyline class="lead" points="' + (xE - 7) + ',' + f1(yE[i]) + ' ' + (xE - 14) + ',' + f1(lE[i]) + ' ' + (xE - 18) + ',' + f1(lE[i]) + '"/>' +
        '<polyline class="lead" points="' + (xG + 7) + ',' + f1(yG[i]) + ' ' + (xG + 14) + ',' + f1(lG[i]) + ' ' + (xG + 18) + ',' + f1(lG[i]) + '"/>' +
        '<text class="nm" x="' + (xE - 22) + '" y="' + f1(lE[i] - 2) + '" text-anchor="end">' + esc(r[0]) + '</text>' +
        '<text x="' + (xE - 22) + '" y="' + f1(lE[i] + 10) + '" text-anchor="end">' + altStr(r[1], unit) + ' ' + unit + '</text>' +
        '<text class="nm" x="' + (xG + 22) + '" y="' + f1(lG[i] - 2) + '">' + esc(r[2]) + '</text>' +
        '<text x="' + (xG + 22) + '" y="' + f1(lG[i] + 10) + '">' + altStr(r[3], unit) + ' ' + unit + '</text>';
    });
    s += '<circle id="rulerYou" class="you" cx="' + xG + '" cy="' + f1(y0) + '" r="6"/></svg>';
    $('ruler').innerHTML = s;
  }
  $('ruler').addEventListener('click', function (ev) {
    var svg = this.querySelector('svg');
    if (!svg) return;
    var r = svg.getBoundingClientRect(), py = (ev.clientY - r.top) / r.height * (RUL.top + RUL.plot + RUL.pad);
    var ft = Math.round(Math.max(0, Math.min(RULER_TOP, (RUL.top + RUL.plot - py) / RUL.plot * RULER_TOP)) / 10) * 10, best = 1400;
    RULER.forEach(function (row) { var d = Math.abs(row[3] - ft); if (d < best) { best = d; ft = row[3]; } });
    $('sandbox').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    flyTo(ft);
  });

  /* How Gaia is built: [label, kind, value, note, sign, unit] */
  var SPEC = [
    ['The formula', 'alt', 24803, 'Every place on Earth sits this much higher on Gaia.', '+'],
    ['Average land', 'alt', 27559, 'Ten times Earth’s average.'],
    ['Gravity', 'raw', '0.80', 'Jumps go 25% higher and hang 25% longer.', '', 'g'],
    ['Air at sea level', 'raw', '101.325', 'The same as Earth’s, but 34.3% oxygen: about 64% more oxygen in every breath.', '', 'kPa'],
    ['Living ceiling', 'alt', 44291, 'The highest a Gaian can live for good.'],
    ['Death zone starts', 'alt', 52493, 'Twice as high as Earth’s.'],
    ['Armstrong limit', 'alt', 95144, 'Where water boils at body temperature.'],
    ['Deepest ocean', 'alt', 44846, 'The Challenger Deep, a quarter deeper than Earth’s.']
  ];
  function drawSpec() {
    var unit = state.unit;
    $('spec').innerHTML = SPEC.map(function (t) {
      var v = t[1] === 'alt' ? (t[4] || '') + altStr(t[2], unit) : t[2], u = t[1] === 'alt' ? unit : t[5];
      return '<div class="g" data-keep><span>' + esc(t[0]) + '</span><b' + ((v + u).length > 9 ? ' class="long"' : '') + '>' + v + '<i>' + u + '</i></b><small>' + esc(t[3]) + '</small></div>';
    }).join('');
  }

  /* Switching planets */
  function setPlanet(which, scroll) {
    if (!WORLDS[which]) which = 'earth';
    var gaia = which === 'gaia';
    WORLDS[PLANET].sb = { alt: SB.alt, mode: SB.mode, last: SB.last };
    PLANET = which;
    useWorld(WORLDS[which]);
    SB.token++; SB.dragging = false;
    SB.alt = WORLDS[which].sb.alt; SB.mode = WORLDS[which].sb.mode; SB.last = WORLDS[which].sb.last;
    document.body.classList.toggle('is-gaia', gaia);
    document.querySelectorAll('[data-planet]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-planet') === which)); });
    document.querySelectorAll('[data-gaia]').forEach(function (el) {
      if (!el.hasAttribute('data-earth')) el.setAttribute('data-earth', el.textContent);
      el.textContent = el.getAttribute(gaia ? 'data-gaia' : 'data-earth');
    });
    document.querySelectorAll('.only-earth').forEach(function (el) { el.hidden = gaia; });
    document.querySelectorAll('.only-gaia').forEach(function (el) { el.hidden = !gaia; });
    try { localStorage.setItem('stratos-planet', which); } catch (err) {}
    buildPresets(); buildFind(); syncButtons(); scoreboard(); drawPile(); drawRoster();
    if (gaia) { drawRuler(); drawSpec(); }
    render();
    refresh(true);
    if (scroll) window.scrollTo(0, 0);
  }
  document.querySelectorAll('[data-planet]').forEach(function (b) {
    b.addEventListener('click', function () { if (b.getAttribute('data-planet') !== PLANET) setPlanet(b.getAttribute('data-planet'), true); });
  });
  document.querySelectorAll('[data-who]').forEach(function (b) {
    b.addEventListener('click', function () {
      WHO = b.getAttribute('data-who');
      document.querySelectorAll('[data-who]').forEach(function (o) { o.setAttribute('aria-pressed', String(o.getAttribute('data-who') === WHO)); });
      refresh(true);
    });
  });

  /* ---------- Go ---------- */
  buildKinds();
  buildFind();
  setMove(PL.move);
  syncButtons();
  scoreboard();
  drawPile();
  render();
  drawRoster();
  startScene();
  refresh(true);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { sizeInput(); });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  var sheetEl = $('sheet');
  if (sheetEl) sheetEl.addEventListener('scroll', onScroll, { passive: true });

  /* =====================================================================
     Toolkit: Atlas, My places, Converter, Bio Lab, Sports Lab, Acclimatization, Live Altimeter, Look and Sound.
     Every number here comes from the page's own Earth and Gaia canon above. Nothing new is locked.
     ===================================================================== */
  var TKD = { layout: 'standard', theme: 'dark', anim: true, solid: false, pics: true, bright: 1, fx: 'adaptive',
    snd: { on: false, vol: 60, eq: 0, limit: true, profile: 'adaptive' }, favs: [], custom: [] };
  var TK = JSON.parse(JSON.stringify(TKD));
  var TK_KEY = 'stratos-toolkit';
  try {
    var tkSaved = JSON.parse(localStorage.getItem(TK_KEY) || 'null');
    if (tkSaved && typeof tkSaved === 'object') {
      Object.keys(TKD).forEach(function (k) { if (tkSaved[k] !== undefined && typeof tkSaved[k] === typeof TKD[k]) TK[k] = tkSaved[k]; });
      TK.snd = Object.assign({}, TKD.snd, tkSaved.snd || {});
      if (!Array.isArray(TK.favs)) TK.favs = [];
      if (!Array.isArray(TK.custom)) TK.custom = [];
    }
  } catch (err) {}
  var tkSaveMsg = '';
  function tkSave() {
    var local = true, acct = false;
    try { localStorage.setItem(TK_KEY, JSON.stringify(TK)); } catch (err) { local = false; }
    acct = tkPush();
    tkSaveMsg = local || acct ? '' : 'This device is out of room to save that. Try a smaller picture, or delete a place.';
    return local || acct;
  }
  var mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false;
  var LAYOUTS = [
    ['standard', 'Column', 'The flight deck. The sky fills the screen and the instruments sit on glass.'],
    ['stratosphere', 'Wide sky', 'On a wide screen the readings sit in a broader column beside the sky.'],
    ['halo', 'Halo', 'Softer corners and a rounder deck.'],
    ['ledger', 'Ledger', 'Warm paper tones over the same instruments.'],
    ['abyss', 'Abyss', 'Cool sonar tones, for the deep ocean.'],
    ['orbital', 'Orbital', 'A tighter, centered instrument cluster.'],
    ['map', 'Chart', 'A faint plotting grid over the deck.']
  ];
  var FXES = [['adaptive', 'Adaptive', 'Picks one to match where you are.'], ['sonar', 'Sonar pulse', 'Rings spread out from the middle.'], ['glacial', 'Glacial sweep', 'A cold streak of light crosses the scene.'],
    ['ripple', 'Water ripple', 'Ripples on the water line.'], ['grid', 'Signal grid', 'A gold grid snaps in.'], ['aurora', 'Aurora wash', 'A green and violet curtain rises.'],
    ['rings', 'Orbit rings', 'Three rings circle out.'], ['prism', 'Prism flash', 'A quick rainbow flash.'], ['off', 'None', 'No picture effect.']];
  var SNDS = [['adaptive', 'Adaptive', 'Picks a sound to match your altitude.'], ['chime', 'Soft chime', 'Warm and short.'], ['sonar', 'Deep sonar', 'A low ping, good for under the sea.'],
    ['glass', 'Crystal glass', 'Bright and airy, the Gaia sound.'], ['wind', 'Wind and air', 'Breathy and high, for thin air.'], ['blip', 'Retro blip', 'Little square-wave beeps.']];

  function tkEl(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function qs(root, sel) { return root.querySelector(sel); }
  function fmtN(n, d) { n = Math.round(n); if (n === 0) n = 0; return n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }); }
  function nice(v) { if (!isFinite(v)) return '\u2014'; return fmtN(v, 0); }
  function worldOf(p) { return WORLDS[p] || WORLDS.earth; }
  function ftIn(v, unit) { return v / PER_FT[unit]; }

  /* ----- Sheets ----- */
  var SHEETS = {}, sheetStack = [];
  function sheet(id, title, build) {
    var s = SHEETS[id];
    if (!s) {
      var root = tkEl('div', 'tk-sheet'); root.hidden = true; root.id = 'tk-' + id;
      root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', title);
      var panel = tkEl('div', 'tk-panel'); panel.tabIndex = -1;
      var head = tkEl('div', 'tk-head', '<h2></h2>'); head.firstChild.textContent = title;
      var x = tkEl('button', 'tk-x', '&times;'); x.type = 'button'; x.setAttribute('aria-label', 'Close ' + title);
      head.appendChild(x);
      var body = tkEl('div', 'tk-body');
      panel.appendChild(head); panel.appendChild(body); root.appendChild(panel); document.body.appendChild(root);
      x.addEventListener('click', function () { closeSheet(id); });
      root.addEventListener('click', function (ev) { if (ev.target === root) closeSheet(id); });
      s = SHEETS[id] = { root: root, body: body, panel: panel, build: build, opener: null };
    }
    return s;
  }
  function openSheet(id, title, build) {
    var s = sheet(id, title, build);
    s.opener = document.activeElement;
    s.body.textContent = '';
    s.build(s.body, s);
    s.root.hidden = false;
    document.body.classList.add('tk-lock');
    if (sheetStack.indexOf(id) < 0) sheetStack.push(id);
    s.body.scrollTop = 0;
    s.panel.focus();
    tkFx(); beep('open');
  }
  function closeSheet(id) {
    var s = SHEETS[id]; if (!s || s.root.hidden) return;
    s.root.hidden = true;
    sheetStack = sheetStack.filter(function (x) { return x !== id; });
    if (!sheetStack.length && viewer.hidden) document.body.classList.remove('tk-lock');
    if (s.opener && s.opener.focus) { try { s.opener.focus(); } catch (err) {} }
    if (s.onClose) s.onClose();
  }
  function closeAll() { sheetStack.slice().forEach(closeSheet); closeViewer(); }
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      if (!viewer.hidden) closeViewer();
      else if (sheetStack.length) closeSheet(sheetStack[sheetStack.length - 1]);
    } else if (!viewer.hidden) {
      if (ev.key === 'ArrowLeft') viewStep(-1);
      else if (ev.key === 'ArrowRight') viewStep(1);
    }
  });

  /* ----- Page wiring: zones, tool strip, category arrows ----- */
  (function wire() {
    var deck = qs(document, '.deck');
    var zc = tkEl('div', 'zone-controls'), zm = tkEl('div', 'zone-metrics');
    var kids = Array.prototype.slice.call(deck.children);
    deck.insertBefore(zc, deck.firstChild); deck.appendChild(zm);
    kids.forEach(function (k) { (k.classList.contains('feel') || k.classList.contains('gauges') || k.id === 'fine' || k.classList.contains('fine') ? zm : zc).appendChild(k); });
    var tools = tkEl('div', 'tk-tools'); tools.setAttribute('role', 'toolbar'); tools.setAttribute('aria-label', 'Tools');
    [['atlas', '🗺', 'Atlas'], ['places', '📍', 'My places'], ['convert', '⇄', 'Convert'], ['bio', '🫁', 'Bio Lab'], ['sports', '🏅', 'Sports Lab'],
      ['acc', '⛰', 'Acclimatize'], ['alti', '🛰', 'Altimeter'], ['look', '🎛', 'Look & Sound'], ['about', 'ℹ', 'About']].forEach(function (t) {
      var b = tkEl('button'); b.type = 'button'; b.setAttribute('data-tool', t[0]);
      b.innerHTML = '<i aria-hidden="true">' + t[1] + '</i>' + t[2];
      tools.appendChild(b);
    });
    zc.insertBefore(tools, zc.firstChild);
    tools.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-tool]'); if (!b) return;
      var t = b.getAttribute('data-tool');
      ({ atlas: openAtlas, places: openPlaces, convert: openConvert, bio: openBio, sports: openSports, acc: openAcc, alti: openAlti, look: openLook, about: openAbout })[t]();
    });
    var br = tkEl('div', 'tk-browse');
    br.innerHTML = '<div class="tk-step"><b>Browse by kind</b><button type="button" id="tkKPrev" aria-label="Previous kind">&lsaquo;</button><span id="tkKName" role="status"></span><button type="button" id="tkKNext" aria-label="Next kind">&rsaquo;</button></div>';
    var kinds = $('kinds');
    kinds.parentNode.insertBefore(br, kinds.nextSibling);
    function kName() { for (var i = 0; i < KINDS.length; i++) if (KINDS[i][0] === PL.kind) return [i, KINDS[i][1]]; return [0, KINDS[0][1]]; }
    function sync() { $('tkKName').textContent = kName()[1]; }
    function shift(d) { var i = (kName()[0] + d + KINDS.length) % KINDS.length; setKind(KINDS[i][0]); sync(); beep('step'); }
    $('tkKPrev').addEventListener('click', function () { shift(-1); });
    $('tkKNext').addEventListener('click', function () { shift(1); });
    kinds.addEventListener('click', function () { window.setTimeout(sync, 0); });
    sync();
  })();

  /* ----- My places: custom places live inside the page's own place list ----- */
  var KIND_OF = { c: 'City or town', p: 'Mountain', w: 'Lake or sea', d: 'Under the sea', s: 'Landmark', l: 'Line or record' };
  function mergeCustom() {
    ['earth', 'gaia'].forEach(function (p) {
      var w = WORLDS[p], arr = w.STOPS, i;
      for (i = arr.length - 1; i >= 0; i--) if (arr[i].custom) arr.splice(i, 1);
      TK.custom.forEach(function (c) {
        if (c.planet !== p) return;
        arr.push({ id: c.id, n: c.name, where: c.where || '', flag: '', kind: c.kind || 's', cl: false, ft: c.ft, tag: c.fictional ? 'Fictional' : 'My place',
          note: c.note || '', custom: true, pic: c.pic || '', picCredit: c.credit || '', aliases: c.aliases || '', lat: c.lat, lon: c.lon });
      });
      arr.sort(function (a, b) { return a.ft - b.ft; });
    });
    PL.cache = {}; PL.sig = ''; PL.listKey = ''; PIC.shown = '';
    buildFind(); renderPlace();
  }
  var favKey = function (s) { return (s.custom ? 'u:' + s.id : PLANET + ':' + s.n); };
  function isFav(s) { return TK.favs.indexOf(favKey(s)) >= 0; }
  function toggleFav(s) {
    var k = favKey(s), i = TK.favs.indexOf(k);
    if (i >= 0) TK.favs.splice(i, 1); else TK.favs.push(k);
    tkSave();
  }
  function stand(s) { closeAll(); goStop(s); }

  /* thumbnails use the same picture sheets the place card uses */
  function thumbInto(box, s) {
    box.classList.remove('on'); box.style.backgroundImage = '';
    var p = picFor(s); if (!p) return;
    loadSheet(p.url, function (ok) {
      if (!ok) return;
      if (p.whole) { box.style.backgroundImage = 'url("' + p.url + '")'; box.style.backgroundSize = 'cover'; box.style.backgroundPosition = 'center'; }
      else {
        var col = p.tile % PICS.cols, row = Math.floor(p.tile / PICS.cols);
        box.style.backgroundImage = 'url("' + p.url + '")';
        box.style.backgroundSize = PICS.cols * 100 + '% ' + PICS.rows * 100 + '%';
        box.style.backgroundPosition = (PICS.cols > 1 ? col * 100 / (PICS.cols - 1) : 0) + '% ' + (PICS.rows > 1 ? row * 100 / (PICS.rows - 1) : 0) + '%';
      }
      box.classList.add('on');
    });
  }
  function elevText(s) { return altStr(s.ft, state.unit) + ' <i style="font-style:normal;font-weight:600;opacity:.75">' + state.unit + '</i>'; }

  /* ----- Atlas ----- */
  var AT = { q: '', kind: 'all', region: 'all', favs: false, n: 48, list: [] };
  function regionOf(s) { var w = (s.where || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); return w.length ? w[w.length - 1] : ''; }
  function openAtlas() {
    openSheet('atlas', 'Atlas', function (body) {
      body.innerHTML = '<p class="tk-lede">Every place on the current planet, with its picture. Tap one to open it big, then stand there.</p>' +
        '<div class="tk-bar"><input class="tk-in" type="search" id="atQ" placeholder="Search places" aria-label="Search places" autocomplete="off"><select class="tk-in" id="atR" aria-label="Region" style="max-width:12rem"></select></div>' +
        '<div class="tk-chips" id="atK" role="group" aria-label="Kind of place"></div>' +
        '<div class="tk-row" style="margin-bottom:.7rem"><button type="button" class="tk-chips" style="display:none"></button><span class="tk-count" id="atC"></span></div>' +
        '<div class="tk-grid" id="atG"></div><div class="tk-more"><button type="button" class="tk-btn" id="atM">Show more</button></div>';
      var regs = {}, i;
      STOPS.forEach(function (s) { var r = regionOf(s); if (r) regs[r] = (regs[r] || 0) + 1; });
      var rl = Object.keys(regs).sort(function (a, b) { return regs[b] - regs[a] || (a < b ? -1 : 1); }).slice(0, 60).sort();
      $('atR').innerHTML = '<option value="all">All regions</option>' + rl.map(function (r) { return '<option>' + esc(r) + '</option>'; }).join('');
      $('atR').value = rl.indexOf(AT.region) >= 0 ? AT.region : 'all'; AT.region = $('atR').value;
      var ks = KINDS.concat([['fav', 'Favorites']]);
      $('atK').innerHTML = ks.map(function (k) { return '<button type="button" data-k="' + k[0] + '" aria-pressed="' + ((k[0] === 'fav') ? AT.favs : (!AT.favs && k[0] === AT.kind)) + '">' + k[1] + '</button>'; }).join('');
      $('atQ').value = AT.q;
      $('atQ').addEventListener('input', function () { AT.q = this.value; AT.n = 48; atDraw(); });
      $('atR').addEventListener('change', function () { AT.region = this.value; AT.n = 48; atDraw(); });
      $('atK').addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-k]'); if (!b) return;
        var k = b.getAttribute('data-k');
        if (k === 'fav') AT.favs = !AT.favs; else { AT.kind = k; AT.favs = false; }
        Array.prototype.forEach.call($('atK').children, function (c) { var kk = c.getAttribute('data-k'); c.setAttribute('aria-pressed', String(kk === 'fav' ? AT.favs : (!AT.favs && kk === AT.kind))); });
        AT.n = 48; atDraw();
      });
      $('atM').addEventListener('click', function () { AT.n += 60; atDraw(); });
      $('atG').addEventListener('click', function (ev) { var c = ev.target.closest('[data-i]'); if (c) openViewer(AT.list, +c.getAttribute('data-i')); });
      atDraw();
    });
  }
  function atDraw() {
    var q = fold(AT.q), out = STOPS.filter(function (s) {
      if (AT.favs && !isFav(s)) return false;
      if (!AT.favs && AT.kind !== 'all' && (AT.kind === 'cl' ? !s.cl : s.kind !== AT.kind)) return false;
      if (AT.region !== 'all' && regionOf(s) !== AT.region) return false;
      if (q) { var n = s.f || (s.f = fold(s.n)); if (n.indexOf(q) < 0 && fold(s.where).indexOf(q) < 0 && !(s.aliases && fold(s.aliases).indexOf(q) >= 0)) return false; }
      return true;
    });
    AT.list = out;
    $('atC').textContent = out.length + (out.length === 1 ? ' place' : ' places');
    var g = $('atG'); g.textContent = '';
    out.slice(0, AT.n).forEach(function (s, i) {
      var c = tkEl('button', 'tk-card' + (s.cl ? ' cl' : '')); c.type = 'button'; c.setAttribute('data-i', i);
      c.innerHTML = '<div class="tk-thumb"><em aria-hidden="true">' + (s.kind === 'p' ? '⛰' : s.kind === 'w' || s.kind === 'd' ? '≈' : '●') + '</em></div><div class="tk-ct"><b></b><span class="tk-el">' + elevText(s) + '</span><small></small></div>' + (isFav(s) ? '<i class="tk-heart" aria-label="Favorite">♥</i>' : '');
      c.querySelector('b').textContent = s.n;
      c.querySelector('small').textContent = s.where || KIND_OF[s.kind] || '';
      g.appendChild(c); thumbInto(c.firstChild, s);
    });
    $('atM').parentNode.hidden = out.length <= AT.n;
    if (!out.length) g.innerHTML = '<p class="tk-lede">Nothing matches. Try fewer words or another kind.</p>';
  }

  /* ----- Full-screen viewer ----- */
  var viewer = tkEl('div', 'tk-viewer'); viewer.hidden = true; viewer.setAttribute('role', 'dialog'); viewer.setAttribute('aria-modal', 'true'); viewer.setAttribute('aria-label', 'Place viewer');
  viewer.innerHTML = '<div class="tk-vtop"><button type="button" id="vX">Close</button><span class="tk-vcount" id="vC"></span><button type="button" class="tk-vfav" id="vF" aria-pressed="false">♥ Favorite</button></div>' +
    '<div class="tk-vstage"><button type="button" class="tk-vnav prev" id="vP" aria-label="Previous place">&lsaquo;</button><div class="tk-vpic" id="vI"><span></span></div><button type="button" class="tk-vnav next" id="vN" aria-label="Next place">&rsaquo;</button></div>' +
    '<div class="tk-vinfo"><h3 id="vT"></h3><div class="tk-vel" id="vE"></div><p class="tk-vmeta" id="vW"></p><p class="tk-vnote" id="vNote"></p><p class="tk-vcred" id="vCr"></p><div class="tk-vact"><button type="button" class="go" id="vS">Stand here</button></div></div>';
  document.body.appendChild(viewer);
  var tkVW = { list: [], i: 0 };
  function openViewer(list, i) { tkVW.list = list; tkVW.i = i; viewer.hidden = false; document.body.classList.add('tk-lock'); drawViewer(); $('vX').focus(); }
  function closeViewer() { if (viewer.hidden) return; viewer.hidden = true; if (!sheetStack.length) document.body.classList.remove('tk-lock'); }
  function viewStep(d) { var n = tkVW.i + d; if (n < 0 || n >= tkVW.list.length) return; tkVW.i = n; drawViewer(); beep('step'); }
  function drawViewer() {
    var s = tkVW.list[tkVW.i]; if (!s) return;
    $('vC').textContent = (tkVW.i + 1) + ' of ' + tkVW.list.length;
    $('vT').textContent = s.n;
    $('vE').innerHTML = altStr(s.ft, state.unit) + '<i>' + state.unit + '</i>';
    $('vW').textContent = (s.flag ? s.flag + ' ' : '') + [s.where, KIND_OF[s.kind]].filter(Boolean).join(' · ') + (s.tag ? ' · ' + s.tag : '');
    $('vNote').textContent = s.note || ''; $('vNote').hidden = !s.note;
    $('vF').setAttribute('aria-pressed', String(isFav(s)));
    $('vP').disabled = tkVW.i === 0; $('vN').disabled = tkVW.i === tkVW.list.length - 1;
    var box = $('vI'); box.firstChild.textContent = 'No picture for this one yet.';
    thumbInto(box, s);
    var p = picFor(s), cr = $('vCr'); cr.textContent = '';
    if (p) {
      var c = p.cred >= 0 ? PICS.c[p.cred] : null;
      if (p.kind === 'u') cr.textContent = s.picCredit ? 'Picture: ' + s.picCredit : 'Your own picture.';
      else if (p.kind === 'p' && c) { cr.appendChild(document.createTextNode('Photo by ' + c[0] + ', ' + c[1] + '. ')); cr.appendChild(link('Source', c[3])); }
      else if (p.kind === 'g' && c) { cr.appendChild(document.createTextNode('Made by AI from a photo by ' + c[0] + ', ' + c[1] + '. ')); cr.appendChild(link('Original photo', c[3])); }
      else cr.textContent = 'A picture made by AI. It is not a real photo.';
    }
    $('vS').onclick = function () { stand(s); };
    $('vF').onclick = function () { toggleFav(s); drawViewer(); if (!SHEETS.atlas.root.hidden) atDraw(); };
  }
  $('vX').addEventListener('click', closeViewer);
  $('vP').addEventListener('click', function () { viewStep(-1); });
  $('vN').addEventListener('click', function () { viewStep(1); });
  (function () { var x0 = null; viewer.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    viewer.addEventListener('touchend', function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 60) viewStep(dx < 0 ? 1 : -1); }); })();

  /* ----- My places (Location Studio) ----- */
  var ED = null;
  function openPlaces() {
    openSheet('places', 'My places', function (body) {
      body.innerHTML = '<p class="tk-lede">Add real or made-up places. They join the place list, the arrows, the search and the Atlas on the planet you choose. <span id="plSync">' + tkSyncText() + '</span></p>' +
        '<div class="tk-bar"><button type="button" class="tk-btn go" id="plNew">Add a place</button><button type="button" class="tk-btn" id="plExp">Export</button><button type="button" class="tk-btn" id="plImp">Import</button></div>' +
        '<div id="plForm"></div><div id="plIO"></div><div class="tk-list" id="plList"></div>';
      $('plNew').addEventListener('click', function () { plForm(null); });
      $('plExp').addEventListener('click', plExport);
      $('plImp').addEventListener('click', plImport);
      plList();
    });
  }
  function plList() {
    var l = $('plList'); l.textContent = '';
    if (!TK.custom.length) { l.innerHTML = '<p class="tk-fine" style="margin:0">You have not added any places yet.</p>'; return; }
    TK.custom.slice().sort(function (a, b) { return a.ft - b.ft; }).forEach(function (c) {
      var r = tkEl('div', 'tk-item'), s = findCustom(c.id);
      r.innerHTML = '<div><b></b><small></small></div><div class="acts"><button type="button" data-a="go">Stand here</button><button type="button" data-a="fav">' + (s && isFav(s) ? '♥' : '♡') + '</button><button type="button" data-a="ed">Edit</button><button type="button" data-a="del">Delete</button></div>';
      r.querySelector('b').textContent = c.name;
      r.querySelector('small').textContent = (c.planet === 'gaia' ? 'Gaia' : 'Earth') + ' · ' + altStr(c.ft, state.unit) + ' ' + state.unit + (c.fictional ? ' · fictional' : '') + (c.where ? ' · ' + c.where : '');
      r.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a');
        if (a === 'ed') plForm(c);
        else if (a === 'del') { if (b.getAttribute('data-sure')) { TK.custom = TK.custom.filter(function (x) { return x.id !== c.id; }); TK.favs = TK.favs.filter(function (k) { return k !== 'u:' + c.id; }); tkSave(); mergeCustom(); plList(); } else { b.setAttribute('data-sure', '1'); b.textContent = 'Sure?'; } }
        else if (a === 'fav') { if (s) { toggleFav(s); plList(); } }
        else if (a === 'go') { if (c.planet !== PLANET) setPlanet(c.planet, false); var t = findCustom(c.id); if (t) stand(t); }
      });
      l.appendChild(r);
    });
  }
  function findCustom(id) { for (var p in WORLDS) for (var i = 0; i < WORLDS[p].STOPS.length; i++) if (WORLDS[p].STOPS[i].id === id && WORLDS[p].STOPS[i].custom) return WORLDS[p].STOPS[i]; return null; }
  function plForm(c) {
    ED = { pic: c ? c.pic || '' : '' };
    var f = $('plForm'), pl = c ? c.planet : PLANET, u = state.unit, ev = c ? altStr(c.ft, u).replace(/,/g, '').replace('−', '-') : '';
    f.innerHTML = '<div class="tk-h3">' + (c ? 'Edit place' : 'New place') + '</div>' +
      '<div class="tk-field"><label for="fN">Name</label><input class="tk-in" id="fN" type="text" maxlength="80" autocomplete="off"></div>' +
      '<div class="tk-field"><label for="fA">Other names (separate with commas)</label><input class="tk-in" id="fA" type="text" maxlength="160" autocomplete="off"></div>' +
      '<div class="tk-field"><label for="fW">Where is it (town, state, country)</label><input class="tk-in" id="fW" type="text" maxlength="120" autocomplete="off"></div>' +
      '<div class="tk-two"><div class="tk-field"><label for="fP">Planet</label><select class="tk-in" id="fP"><option value="earth">Earth</option><option value="gaia">Gaia</option></select></div>' +
      '<div class="tk-field"><label for="fK">Kind</label><select class="tk-in" id="fK">' + Object.keys(KIND_OF).map(function (k) { return '<option value="' + k + '">' + KIND_OF[k] + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="tk-two"><div class="tk-field"><label for="fE">Elevation (negative if below sea level)</label><input class="tk-in" id="fE" type="text" inputmode="decimal" autocomplete="off"></div>' +
      '<div class="tk-field"><label for="fU">Unit</label><select class="tk-in" id="fU"><option value="ft">Feet</option><option value="m">Meters</option><option value="mi">Miles</option><option value="km">Kilometers</option></select></div></div>' +
      '<div class="tk-two"><div class="tk-field"><label for="fLa">Latitude (optional)</label><input class="tk-in" id="fLa" type="text" inputmode="decimal" autocomplete="off"></div>' +
      '<div class="tk-field"><label for="fLo">Longitude (optional)</label><input class="tk-in" id="fLo" type="text" inputmode="decimal" autocomplete="off"></div></div>' +
      '<div class="tk-field"><label for="fNo">Notes</label><textarea class="tk-in" id="fNo" maxlength="600"></textarea></div>' +
      '<label class="tk-toggle"><span>Made-up place<small>Marks it as fictional in the list.</small></span><input type="checkbox" id="fF"></label>' +
      '<div class="tk-field"><span class="tk-lab">Picture (optional)</span><input type="file" id="fI" accept="image/*"><img class="tk-prev" id="fPv" alt="" hidden></div>' +
      '<div class="tk-field"><label for="fC">Picture credit (optional)</label><input class="tk-in" id="fC" type="text" maxlength="120" autocomplete="off"></div>' +
      '<div class="tk-bar"><button type="button" class="tk-btn go" id="fS">Save</button><button type="button" class="tk-btn" id="fX">Cancel</button><button type="button" class="tk-btn" id="fR" hidden>Remove picture</button></div><p class="tk-msg" id="fM" role="status"></p>';
    $('fN').value = c ? c.name : ''; $('fA').value = c ? c.aliases || '' : ''; $('fW').value = c ? c.where || '' : ''; $('fP').value = pl; $('fK').value = c ? c.kind : 's';
    $('fE').value = c ? ev : ''; $('fU').value = u; $('fLa').value = c && c.lat != null ? c.lat : ''; $('fLo').value = c && c.lon != null ? c.lon : '';
    $('fNo').value = c ? c.note || '' : ''; $('fF').checked = c ? !!c.fictional : pl === 'gaia'; $('fC').value = c ? c.credit || '' : '';
    function pv() { $('fPv').hidden = !ED.pic; $('fR').hidden = !ED.pic; if (ED.pic) $('fPv').src = ED.pic; }
    pv();
    $('fI').addEventListener('change', function () {
      var file = this.files && this.files[0]; if (!file) return;
      if (!/^image\//.test(file.type)) { $('fM').className = 'tk-msg bad'; $('fM').textContent = 'That is not a picture.'; return; }
      var rd = new FileReader();
      rd.onload = function () {
        var im = new Image();
        im.onload = function () {
          var w = im.naturalWidth, h = im.naturalHeight, sc = Math.min(1, 720 / Math.max(w, h)), cv = document.createElement('canvas');
          cv.width = Math.max(1, Math.round(w * sc)); cv.height = Math.max(1, Math.round(h * sc));
          cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
          ED.pic = cv.toDataURL('image/jpeg', 0.72); pv();
        };
        im.onerror = function () { $('fM').className = 'tk-msg bad'; $('fM').textContent = 'That picture could not be read.'; };
        im.src = rd.result;
      };
      rd.readAsDataURL(file);
    });
    $('fR').addEventListener('click', function () { ED.pic = ''; $('fI').value = ''; pv(); });
    $('fX').addEventListener('click', function () { f.textContent = ''; });
    $('fS').addEventListener('click', function () {
      var m = $('fM'), name = $('fN').value.trim(), pl2 = $('fP').value, w = worldOf(pl2), unit = $('fU').value;
      var raw = $('fE').value.replace(/[,\s]/g, '').replace('−', '-'), v = parseFloat(raw);
      m.className = 'tk-msg bad';
      if (!name) { m.textContent = 'Give the place a name.'; return; }
      if (raw === '' || !isFinite(v) || !/^-?\d*\.?\d+$/.test(raw)) { m.textContent = 'Type the elevation as a plain number, like 5280 or -86.'; return; }
      var ft = Math.round(ftIn(v, unit) * 100) / 100;
      if (ft > w.MAX_UP || ft < w.MAX_DOWN) { m.textContent = 'On ' + (pl2 === 'gaia' ? 'Gaia' : 'Earth') + ' this page covers ' + altStr(w.MAX_DOWN, unit) + ' to ' + altStr(w.MAX_UP, unit) + ' ' + unit + '.'; return; }
      var la = $('fLa').value.trim(), lo = $('fLo').value.trim(), lat = la === '' ? null : parseFloat(la), lon = lo === '' ? null : parseFloat(lo);
      if ((la !== '' && (!isFinite(lat) || lat < -90 || lat > 90)) || (lo !== '' && (!isFinite(lon) || lon < -180 || lon > 180))) { m.textContent = 'Latitude runs -90 to 90 and longitude -180 to 180.'; return; }
      var rec = { id: c ? c.id : 'u' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), name: name, aliases: $('fA').value.trim(), where: $('fW').value.trim(), planet: pl2, kind: $('fK').value,
        ft: ft, lat: lat, lon: lon, note: $('fNo').value.trim(), fictional: $('fF').checked, pic: ED.pic, credit: $('fC').value.trim() };
      var prev = TK.custom.slice();
      if (c) TK.custom = TK.custom.map(function (x) { return x.id === c.id ? rec : x; }); else TK.custom.push(rec);
      if (!tkSave()) { TK.custom = prev; m.textContent = tkSaveMsg; return; }
      mergeCustom(); f.textContent = ''; plList(); beep('ok');
    });
    $('fN').focus();
  }
  function plExport() {
    var data = JSON.stringify({ app: 'Stratos', version: 1, places: TK.custom }, null, 2), io = $('plIO');
    io.innerHTML = '<div class="tk-h3">Export</div><textarea class="tk-in tk-code" readonly></textarea><div class="tk-bar"><button type="button" class="tk-btn" id="ioD">Download file</button><button type="button" class="tk-btn" id="ioC">Copy</button></div><p class="tk-msg" id="ioM"></p>';
    qs(io, 'textarea').value = data;
    // Inside Claude, the viewer saves files through the downloads capability (it asks first). Elsewhere, a plain download link.
    $('ioD').addEventListener('click', function () {
      var m = $('ioM'), name = 'alt327k-places.json';
      function plain() {
        try { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
        catch (err) { m.className = 'tk-msg bad'; m.textContent = 'Downloads are blocked here. Use Copy instead.'; }
      }
      if (!window.claude || typeof window.claude.use !== 'function') { plain(); return; }
      m.className = 'tk-msg'; m.textContent = 'Getting the file ready\u2026';
      window.claude.use('downloads').then(function (dl) {
        if (!dl) { m.className = 'tk-msg bad'; m.textContent = 'Saving files is not available here. Use Copy instead.'; return; }
        return dl.save({ filename: name, data: new Blob([data], { type: 'application/json' }) }).then(function () {
          m.className = 'tk-msg ok'; m.textContent = 'Saved ' + name + '.';
        }, function (err) {
          var code = err && err.code;
          m.className = code === 'declined' ? 'tk-msg' : 'tk-msg bad';
          m.textContent = code === 'declined' ? 'Not saved. You can try again, or use Copy.' :
            (code === 'rate_limited' ? 'Too many saves in a row. Wait a moment and try again.' :
            (code === 'too_large' ? 'That file is too big to save (pictures take the most room). Use Copy instead.' : 'The file could not be saved. Use Copy instead.'));
        });
      }, function () { m.className = 'tk-msg bad'; m.textContent = 'Saving files is not available here. Use Copy instead.'; });
    });
    $('ioC').addEventListener('click', function () {
      var t = qs(io, 'textarea'); t.select();
      try { if (navigator.clipboard) navigator.clipboard.writeText(data); else document.execCommand('copy'); $('ioM').className = 'tk-msg ok'; $('ioM').textContent = 'Copied.'; } catch (err) { $('ioM').textContent = 'Select the text and copy it.'; }
    });
  }
  function plImport() {
    var io = $('plIO');
    io.innerHTML = '<div class="tk-h3">Import</div><p class="tk-fine" style="margin-top:0">Pick an exported file, or paste its text. Places with the same name on the same planet are replaced.</p><input type="file" id="imF" accept=".json,application/json"><textarea class="tk-in tk-code" id="imT" placeholder="Paste exported places here"></textarea><div class="tk-bar"><button type="button" class="tk-btn go" id="imG">Import</button></div><p class="tk-msg" id="imM" role="status"></p>';
    $('imF').addEventListener('change', function () { var f = this.files[0]; if (!f) return; var r = new FileReader(); r.onload = function () { $('imT').value = r.result; }; r.readAsText(f); });
    $('imG').addEventListener('click', function () {
      var m = $('imM'); m.className = 'tk-msg bad';
      var d; try { d = JSON.parse($('imT').value); } catch (err) { m.textContent = 'That is not valid exported text.'; return; }
      var arr = Array.isArray(d) ? d : (d && d.places); if (!Array.isArray(arr)) { m.textContent = 'No places found in that.'; return; }
      var prev = TK.custom.slice(), n = 0;
      arr.forEach(function (p) {
        if (!p || typeof p.name !== 'string' || !isFinite(+p.ft) || (p.planet !== 'earth' && p.planet !== 'gaia')) return;
        var w = worldOf(p.planet); if (+p.ft > w.MAX_UP || +p.ft < w.MAX_DOWN) return;
        var rec = { id: 'u' + Date.now().toString(36) + Math.floor(Math.random() * 1e5), name: p.name.slice(0, 80), aliases: String(p.aliases || '').slice(0, 160), where: String(p.where || '').slice(0, 120), planet: p.planet,
          kind: KIND_OF[p.kind] ? p.kind : 's', ft: +p.ft, lat: isFinite(+p.lat) && p.lat !== null ? +p.lat : null, lon: isFinite(+p.lon) && p.lon !== null ? +p.lon : null, note: String(p.note || '').slice(0, 600),
          fictional: !!p.fictional, pic: typeof p.pic === 'string' && /^data:image\//.test(p.pic) ? p.pic : '', credit: String(p.credit || '').slice(0, 120) };
        TK.custom = TK.custom.filter(function (x) { return !(x.name === rec.name && x.planet === rec.planet); }); TK.custom.push(rec); n++;
      });
      if (!n) { TK.custom = prev; m.textContent = 'Nothing in there could be used.'; return; }
      if (!tkSave()) { TK.custom = prev; m.textContent = tkSaveMsg; return; }
      mergeCustom(); plList(); m.className = 'tk-msg ok'; m.textContent = 'Imported ' + n + (n === 1 ? ' place.' : ' places.');
    });
  }

  /* ----- Converter ----- */
  function openConvert() {
    openSheet('convert', 'Convert', function (body) {
      body.innerHTML = '<div class="seg tk-tabs" style="--n:3" id="cvT" role="group" aria-label="Converter"><button type="button" data-t="el" aria-pressed="true">Elevation</button><button type="button" data-t="gen" aria-pressed="false">Exact</button><button type="button" data-t="eg" aria-pressed="false">Earth ⇄ Gaia</button></div><div id="cvB"></div>';
      $('cvT').addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-t]'); if (!b) return;
        Array.prototype.forEach.call($('cvT').children, function (c) { c.setAttribute('aria-pressed', String(c === b)); });
        cvTab(b.getAttribute('data-t'));
      });
      cvTab('el');
    });
  }
  function cvTab(t) { ({ el: cvElev, gen: cvExact, eg: cvEG })[t](); }
  var LEN = { ft: 0.3048, m: 1, mi: 1609.344, km: 1000, yd: 0.9144, nmi: 1852, cm: 0.01, in: 0.0254 };
  function parseNum(s) { s = String(s).replace(/[,\s_]/g, '').replace('−', '-'); return /^-?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s) ? parseFloat(s) : NaN; }
  function cvElev() {
    $('cvB').innerHTML = '<p class="tk-lede">Type a height in any unit and see it in all of them.</p><div class="tk-inline"><input class="tk-in" id="ceV" type="text" inputmode="decimal" value="15840" aria-label="Value"><select class="tk-in" id="ceU" aria-label="Unit">' +
      ['ft', 'm', 'mi', 'km', 'yd', 'nmi'].map(function (u) { return '<option value="' + u + '">' + ({ ft: 'feet', m: 'meters', mi: 'miles', km: 'kilometers', yd: 'yards', nmi: 'nautical miles' })[u] + '</option>'; }).join('') + '</select></div><div class="tk-res" id="ceR"></div><div class="tk-bar" style="margin-top:.9rem"><button type="button" class="tk-btn go" id="ceG">Stand here on ' + (PLANET === 'gaia' ? 'Gaia' : 'Earth') + '</button><button type="button" class="tk-btn" id="ceH">Use my current height</button></div><p class="tk-msg" id="ceM" role="status"></p>';
    $('ceU').value = state.unit;
    function go() {
      var v = parseNum($('ceV').value), r = $('ceR'); r.textContent = '';
      if (!isFinite(v)) { $('ceM').className = 'tk-msg bad'; $('ceM').textContent = 'Type a plain number.'; return; }
      $('ceM').textContent = '';
      var m = v * LEN[$('ceU').value];
      [['ft', 'feet'], ['m', 'meters'], ['mi', 'miles'], ['km', 'kilometers'], ['yd', 'yards'], ['nmi', 'nautical miles']].forEach(function (u) {
        r.appendChild(tkEl('div', 'g', '<span>' + u[1] + '</span><b>' + nice(m / LEN[u[0]]) + '</b>'));
      });
    }
    $('ceV').addEventListener('input', go); $('ceU').addEventListener('change', go); go();
    $('ceG').addEventListener('click', function () {
      var v = parseNum($('ceV').value), w = WORLDS[PLANET];
      if (!isFinite(v)) return;
      var ft = v * LEN[$('ceU').value] / 0.3048;
      if (ft > w.MAX_UP || ft < w.MAX_DOWN) { $('ceM').className = 'tk-msg bad'; $('ceM').textContent = 'That is outside what this page covers (' + altStr(w.MAX_DOWN, 'ft') + ' to ' + altStr(w.MAX_UP, 'ft') + ' ft).'; return; }
      closeAll(); PL.fly = false; flyTo(ft, 'your height');
    });
    $('ceH').addEventListener('click', function () { var u = $('ceU').value; $('ceV').value = String(+(SB.alt * 0.3048 / LEN[u]).toFixed(4)); go(); });
  }

  /* exact conversions with BigInt fractions */
  function gcd(a, b) { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) { var t = a % b; a = b; b = t; } return a; }
  function frac(n, d) { if (d < 0n) { n = -n; d = -d; } var g = gcd(n, d) || 1n; return { n: n / g, d: d / g }; }
  function fmul(a, b) { return frac(a.n * b.n, a.d * b.d); }
  function fdiv(a, b) { return frac(a.n * b.d, a.d * b.n); }
  function fadd(a, b) { return frac(a.n * b.d + b.n * a.d, a.d * b.d); }
  function fsub(a, b) { return frac(a.n * b.d - b.n * a.d, a.d * b.d); }
  function tkDec(s) { // decimal string -> fraction, or null
    s = String(s).replace(/[,\s_]/g, '').replace('−', '-');
    var m = /^(-?)(\d*)\.?(\d*)$/.exec(s); if (!m || (m[2] === '' && m[3] === '')) return null;
    return frac(BigInt((m[1] ? '-' : '') + (m[2] || '0') + m[3]), 10n ** BigInt(m[3].length));
  }
  function ftxt(f, places) { // fraction -> decimal text, exact if it ends
    var neg = f.n < 0n, n = neg ? -f.n : f.n, whole = n / f.d, rem = n % f.d, out = '', i = 0, seen = rem === 0n;
    var ds = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    while (rem !== 0n && i < places) { rem *= 10n; out += (rem / f.d).toString(); rem %= f.d; i++; }
    var exact = rem === 0n;
    return { text: (neg && (whole !== 0n || /[1-9]/.test(out)) ? '−' : '') + ds + (out ? '.' + out : '') + (exact ? '' : '…'), exact: exact };
  }
  var tkF = function (a, b) { return frac(BigInt(a), BigInt(b || 1)); };
  var XU = {
    length: { m: tkF(1), km: tkF(1000), cm: tkF(1, 100), mm: tkF(1, 1000), in: tkF(254, 10000), ft: tkF(3048, 10000), yd: tkF(9144, 10000), mi: tkF(1609344, 1000), nmi: tkF(1852) },
    mass: { kg: tkF(1), g: tkF(1, 1000), t: tkF(1000), lb: tkF(45359237, 100000000), oz: tkF(45359237, 1600000000), st: tkF(45359237 * 14, 100000000) },
    pressure: { Pa: tkF(1), kPa: tkF(1000), bar: tkF(100000), atm: tkF(101325), torr: tkF(101325, 760), psi: fdiv(fmul(tkF(45359237, 100000000), tkF(980665, 100000)), fmul(tkF(254, 10000), tkF(254, 10000))), inHg: tkF(3386389, 1000) },
    speed: { 'm/s': tkF(1), 'km/h': tkF(1000, 3600), mph: tkF(1609344, 3600000), kn: tkF(1852, 3600), 'ft/s': tkF(3048, 10000) },
    temperature: { C: 0, F: 0, K: 0 }
  };
  function cvExact() {
    $('cvB').innerHTML = '<p class="tk-lede">Exact answers for numbers of any size. Nothing is rounded until the digits run out, and a … means the digits go on forever.</p><div class="tk-field"><label for="cxC">What kind of thing</label><select class="tk-in" id="cxC">' +
      Object.keys(XU).map(function (k) { return '<option value="' + k + '">' + k.charAt(0).toUpperCase() + k.slice(1) + '</option>'; }).join('') + '</select></div><div class="tk-two"><div class="tk-field"><label for="cxV">Value</label><input class="tk-in" id="cxV" type="text" inputmode="decimal" value="1"></div><div class="tk-field"><label for="cxA">From</label><select class="tk-in" id="cxA"></select></div></div><div class="tk-field"><label for="cxB">To</label><select class="tk-in" id="cxB"></select></div><div class="tk-verdict" id="cxR"><em>Result</em><p id="cxO"></p></div>';
    function fill() { var u = Object.keys(XU[$('cxC').value]); $('cxA').innerHTML = $('cxB').innerHTML = u.map(function (x) { return '<option>' + x + '</option>'; }).join(''); $('cxA').value = u[0]; $('cxB').value = u[Math.min(1, u.length - 1)]; if ($('cxC').value === 'length') { $('cxA').value = 'mi'; $('cxB').value = 'ft'; } go(); }
    function go() {
      var c = $('cxC').value, a = $('cxA').value, b = $('cxB').value, v = tkDec($('cxV').value), o = $('cxO'), big = $('cxV').value.replace(/[^\d]/g, '').length > 400;
      if (!v || big) { o.textContent = big ? 'That number is too long.' : 'Type a plain number, like 15840 or -40.5.'; return; }
      var r;
      if (c === 'temperature') {
        var k = a === 'C' ? fadd(v, tkF(27315, 100)) : a === 'F' ? fadd(fdiv(fmul(fsub(v, tkF(32)), tkF(5)), tkF(9)), tkF(27315, 100)) : v;
        r = b === 'C' ? fsub(k, tkF(27315, 100)) : b === 'F' ? fadd(fdiv(fmul(fsub(k, tkF(27315, 100)), tkF(9)), tkF(5)), tkF(32)) : k;
      } else r = fdiv(fmul(v, XU[c][a]), XU[c][b]);
      var t = ftxt(r, 40);
      o.innerHTML = '<b style="font-family:var(--display);font-size:1.8rem;overflow-wrap:anywhere"></b> ' + b + '<br><small style="color:var(--muted)">' + (t.exact ? 'Exact.' : 'The first 40 decimal places. The true answer never ends.') + '</small>';
      qs(o, 'b').textContent = t.text;
    }
    $('cxC').addEventListener('change', fill); $('cxV').addEventListener('input', go); $('cxA').addEventListener('change', go); $('cxB').addEventListener('change', go);
    fill();
  }
  function cvEG() {
    $('cvB').innerHTML = '<p class="tk-lede">Every height on Earth sits 7,560 m higher on Gaia. Land and lakes below the sea are 10 times deeper there, and the oceans are 25% deeper.</p><div class="tk-two"><div class="tk-field"><label for="cgD">Direction</label><select class="tk-in" id="cgD"><option value="eg">Earth to Gaia</option><option value="ge">Gaia to Earth</option></select></div><div class="tk-field"><label for="cgS">If it is below the sea</label><select class="tk-in" id="cgS"><option value="land">Dry land or a lake</option><option value="sea">The ocean</option></select></div></div><div class="tk-inline"><input class="tk-in" id="cgV" type="text" inputmode="decimal" value="15840" aria-label="Elevation"><select class="tk-in" id="cgU" aria-label="Unit"><option value="ft">feet</option><option value="m">meters</option><option value="mi">miles</option><option value="km">kilometers</option></select></div><div class="tk-res" id="cgR"></div><div class="tk-bar" style="margin-top:.9rem"><button type="button" class="tk-btn go" id="cgG"></button></div><p class="tk-msg" id="cgM"></p>';
    $('cgU').value = state.unit;
    var last = null;
    function go() {
      var v = parseNum($('cgV').value), r = $('cgR'), dir = $('cgD').value, sea = $('cgS').value === 'sea'; r.textContent = '';
      if (!isFinite(v)) { last = null; $('cgM').className = 'tk-msg bad'; $('cgM').textContent = 'Type a plain number.'; return; }
      $('cgM').textContent = '';
      var m = v * LEN[$('cgU').value], out;
      if (dir === 'eg') out = m >= 0 ? m + UP_M : m * (sea ? 1.25 : 10);
      else out = m >= UP_M ? m - UP_M : (m >= 0 ? NaN : m / (sea ? 1.25 : 10));
      if (dir === 'ge' && m >= 0 && m < UP_M) { $('cgM').className = 'tk-msg bad'; $('cgM').textContent = 'Nothing on Earth sits that low and still above the sea. Gaia’s ground between its sea and 7,560 m is the Great Stair, which Earth has no match for.'; last = null; $('cgG').textContent = 'Stand there'; return; }
      last = { to: dir === 'eg' ? 'gaia' : 'earth', ft: out / 0.3048 };
      [['ft', 'feet'], ['m', 'meters'], ['mi', 'miles'], ['km', 'kilometers']].forEach(function (u) { r.appendChild(tkEl('div', 'g', '<span>' + u[1] + ' on ' + (last.to === 'gaia' ? 'Gaia' : 'Earth') + '</span><b>' + nice(out / LEN[u[0]]) + '</b>')); });
      $('cgG').textContent = 'Stand there on ' + (last.to === 'gaia' ? 'Gaia' : 'Earth');
    }
    ['cgV', 'cgD', 'cgS', 'cgU'].forEach(function (id) { $(id).addEventListener(id === 'cgV' ? 'input' : 'change', go); });
    $('cgG').addEventListener('click', function () {
      if (!last) return; var w = WORLDS[last.to];
      if (last.ft > w.MAX_UP || last.ft < w.MAX_DOWN) { $('cgM').className = 'tk-msg bad'; $('cgM').textContent = 'That is outside what this page covers on ' + (last.to === 'gaia' ? 'Gaia' : 'Earth') + '.'; return; }
      closeAll(); if (PLANET !== last.to) setPlanet(last.to, false); PL.fly = false; flyTo(last.ft, 'that height');
    });
    go();
  }

  /* ----- Shared physiology helpers (same functions the gauges use) ----- */
  function airAt(ft, planet, who) {
    var z = ft * 0.3048, a = planet === 'gaia' ? GAIA.atm(z) : PHYS.atm(z), P = a.P;
    var lungP = planet !== 'gaia' ? P : ((who === 'gaian' && z <= GAIA.MASKZ) ? PHYS.atm(GAIA.lungs(z, 0)).P : GAIA.eqP(P));
    var eqM = PHYS.alt(lungP), sp = planet === 'gaia' ? GAIA.sat(who, z, P) : PHYS.spo2(P);
    return { z: z, P: P, rho: a.rho, T: a.T, lungP: lungP, eqM: eqM, spo2: sp, boil: PHYS.boil(P) };
  }
  function spo2With(P, f) { return PHYS.spo2((f / 0.2095) * (P - 6266) + 6266); }
  function planetPick(id) { return '<div class="tk-two"><div class="tk-field"><label for="' + id + 'P">Planet</label><select class="tk-in" id="' + id + 'P"><option value="earth">Earth</option><option value="gaia">Gaia</option></select></div><div class="tk-field"><label for="' + id + 'W">Whose lungs</label><select class="tk-in" id="' + id + 'W"><option value="earth">Born on Earth</option><option value="gaian">Born on Gaia</option></select></div></div>'; }
  function whoOf(planet, sel) { return planet === 'gaia' ? (sel === 'gaian' ? 'gaian' : 'visitor') : 'earth'; }
  function altField(id, ft) { return '<div class="tk-two"><div class="tk-field"><label for="' + id + 'V">Height</label><input class="tk-in" id="' + id + 'V" type="text" inputmode="decimal" value="' + altStr(ft, state.unit).replace(/,/g, '').replace('−', '-') + '"></div><div class="tk-field"><label for="' + id + 'U">Unit</label><select class="tk-in" id="' + id + 'U"><option value="ft">feet</option><option value="m">meters</option><option value="mi">miles</option><option value="km">kilometers</option></select></div></div>'; }
  function readAlt(id, planet) {
    var v = parseNum($(id + 'V').value); if (!isFinite(v)) return { err: 'Type the height as a plain number.' };
    var ft = v / PER_FT[$(id + 'U').value], w = WORLDS[planet];
    if (ft > w.MAX_UP || ft < w.MAX_DOWN) return { err: 'This page covers ' + altStr(w.MAX_DOWN, $(id + 'U').value) + ' to ' + altStr(w.MAX_UP, $(id + 'U').value) + ' ' + $(id + 'U').value + ' on ' + (planet === 'gaia' ? 'Gaia' : 'Earth') + '.' };
    return { ft: ft };
  }
  function labHead(id) {
    $(id + 'P').value = PLANET; $(id + 'U').value = state.unit; $(id + 'W').value = PLANET === 'gaia' ? WHO === 'gaian' ? 'gaian' : 'earth' : 'earth';
    $(id + 'W').innerHTML = PLANET === 'gaia' ? '<option value="gaian">Born on Gaia</option><option value="earth">Born on Earth</option>' : '<option value="earth">Born on Earth</option>';
    $(id + 'W').value = PLANET === 'gaia' ? (WHO === 'gaian' ? 'gaian' : 'earth') : 'earth';
  }
  function labPlanetChange(id, redo) {
    $(id + 'P').addEventListener('change', function () {
      var p = this.value; $(id + 'W').innerHTML = p === 'gaia' ? '<option value="gaian">Born on Gaia</option><option value="earth">Born on Earth</option>' : '<option value="earth">Born on Earth</option>'; redo();
    });
  }
  var NOT_MED = '<p class="tk-fine">This is a simulation built on the page’s own air numbers. It is not a medical reading and not medical advice.</p>';

  /* ----- Bio Lab ----- */
  function openBio() {
    openSheet('bio', 'Bio Lab', function (body) {
      body.innerHTML = '<p class="tk-lede">What the air does to a body at any height, on either planet.</p>' + planetPick('bi') + altField('bi', SB.alt) +
        '<div class="tk-field"><label for="biA">What you are doing</label><select class="tk-in" id="biA"><option value="0">Resting</option><option value="1">Walking</option><option value="2">Climbing hard</option></select></div><div id="biR"></div>' + NOT_MED;
      labHead('bi');
      function go() {
        var p = $('biP').value, a = readAlt('bi', p), R = $('biR'); if (a.err) { R.innerHTML = '<p class="tk-msg bad">' + a.err + '</p>'; return; }
        var who = whoOf(p, $('biW').value), A = airAt(a.ft, p, who), act = +$('biA').value;
        var sp = A.spo2, spAct = Math.max(0, sp - act * (sp < 97 ? Math.min(5, (98 - sp) * 0.35 + 1.5) : 0.6));
        var need = null; for (var f = 0.21; f <= 1.0001; f += 0.01) { if (spo2With(A.lungP, f) >= 92) { need = f; break; } }
        var verdict = sp >= 94 ? ['good', 'Comfortable', 'The air has plenty of oxygen for this body.'] : sp >= 85 ? ['warn', 'Strained', 'Breathing hard and a pounding head are likely without time to adjust.'] : sp >= 70 ? ['bad', 'Dangerous', 'Confusion and collapse are close. This body needs extra oxygen or a way down.'] : ['bad', 'Not survivable for long', 'Without sealed oxygen this body loses consciousness in minutes or less.'];
        var tuc = p === 'earth' || who !== 'gaian' ? PHYS.ept(A.eqM / 0.3048) : null;
        var boilF = A.boil.ice ? 'Water is ice at this pressure' : nice(A.boil.K - 273.15) + '°C (' + nice((A.boil.K - 273.15) * 9 / 5 + 32) + '°F)';
        R.innerHTML = '<div class="tk-verdict ' + verdict[0] + '"><em>' + verdict[1] + '</em><p>' + verdict[2] + '</p></div><div class="tk-res">' +
          '<div class="g"><span>Air pressure</span><b>' + nice(A.P / 1000) + '<i style="font-size:.5em"> kPa</i></b></div>' +
          '<div class="g"><span>SpO2 at rest</span><b>' + Math.round(sp) + '<i style="font-size:.5em">%</i></b></div>' +
          '<div class="g"><span>SpO2 ' + ['', 'walking', 'climbing hard'][act] + '</span><b>' + Math.round(act ? spAct : sp) + '<i style="font-size:.5em">%</i></b></div>' +
          '<div class="g"><span>Lungs feel like Earth at</span><b>' + altStr(A.eqM / 0.3048, state.unit) + '<i style="font-size:.5em"> ' + state.unit + '</i></b></div>' +
          '<div class="g"><span>Air density</span><b>' + nice(A.rho) + '<i style="font-size:.5em"> kg/m³</i></b></div>' +
          '<div class="g"><span>Water boils at</span><b style="font-size:1.1rem">' + boilF + '</b></div></div>' +
          '<dl class="tk-kv"><dt>Oxygen to add</dt><dd>' + (sp >= 94 ? 'None needed.' : need ? 'About ' + Math.round(need * 100) + '% oxygen in the mix to hold 92% or better.' : 'Even pure oxygen cannot hold 92% here. A sealed suit is needed.') + '</dd>' +
          (tuc ? '<dt>Time of useful consciousness</dt><dd>' + (tuc[0] >= 60 ? nice(tuc[0] / 60) + ' to ' + nice(tuc[1] / 60) + ' minutes' : Math.round(tuc[0]) + ' to ' + Math.round(tuc[1]) + ' seconds') + ' if the oxygen stopped suddenly.</dd>' : '') +
          '<dt>Water to drink</dt><dd>' + (A.eqM > 2500 ? 'Drink more than usual. Dry thin air pulls water out of every breath.' : 'The usual amount.') + '</dd></dl>';
      }
      ['biV', 'biU', 'biW', 'biA'].forEach(function (id) { $(id).addEventListener(id === 'biV' ? 'input' : 'change', go); });
      labPlanetChange('bi', go); go();
    });
  }

  /* ----- Sports Lab: my own simple models of how air changes each sport ----- */
  var SPORTS = [
    ['Marathon', function (c) { var t = 7500 / c.vo2; return [['Elite finish', hms(t)], ['Slowdown', tkPct(c.vo2 - 1)]]; }],
    ['100 m sprint', function (c) { var t = 10 - 0.3 * (1 - c.r) - 0.06 * (1 - c.vo2) * 10; return [['Elite time', t.toFixed(2) + ' s'], ['Why', c.r < 1 ? 'Thinner air pushes back less.' : 'Thicker air pushes back more.']]; }],
    ['Long jump', function (c) { return [['Elite jump', (8.5 + 0.4 * (1 - c.r)).toFixed(2) + ' m'], ['Change', (0.4 * (1 - c.r) >= 0 ? '+' : '') + (0.4 * (1 - c.r)).toFixed(2) + ' m']]; }],
    ['Cycling time trial', function (c) { var v = 50 * Math.pow(c.vo2 / c.r, 1 / 3); return [['40 km pace', v.toFixed(1) + ' km/h'], ['Time', hms(40 / v * 3600)]]; }],
    ['Swimming, 1500 m', function (c) { return [['Elite time', hms(870 / Math.pow(c.vo2, 0.8))], ['Why', 'Water is the same, but the lungs feel the air.']]; }],
    ['Soccer', function (c) { return [['Distance covered', nice(11 * Math.pow(c.vo2, 0.5)) + ' km'], ['Long ball flies', tkPct(Math.pow(1 / c.r, 0.3) - 1) + ' farther']]; }],
    ['Baseball', function (c) { return [['400-ft hit carries', nice(400 * Math.pow(1 / c.r, 0.3)) + ' ft'], ['Curveballs', c.r < 0.9 ? 'Break less.' : 'Break the usual amount.']]; }],
    ['Golf', function (c) { return [['280-yd drive carries', nice(280 * Math.pow(1 / c.r, 0.4)) + ' yd'], ['Change', tkPct(Math.pow(1 / c.r, 0.4) - 1)]]; }],
    ['American football', function (c) { return [['50-yd kick travels', nice(50 * Math.pow(1 / c.r, 0.3)) + ' yd'], ['Fourth-quarter legs', tkPct(c.vo2 - 1)]]; }],
    ['Tennis', function (c) { return [['120 mph serve lands at', nice(120 * Math.pow(1 / c.r, 0.08)) + ' mph'], ['Stamina', tkPct(c.vo2 - 1)]]; }],
    ['Basketball', function (c) { return [['Minutes before fading', nice(36 * Math.pow(c.vo2, 1.5)) + ' of 48'], ['Ball flight', c.r < 0.8 ? 'Shots carry a touch farther.' : 'The usual.']]; }],
    ['Downhill skiing', function (c) { return [['Top speed', nice(140 * Math.pow(1 / c.r, 0.5)) + ' km/h'], ['Why', c.r < 1 ? 'Less air to push through.' : 'More air to push through.']]; }],
    ['Mountaineering', function (c) { return [['Climbing rate', nice(300 * c.vo2) + ' m per hour'], ['Rest more often', c.vo2 < 0.8 ? 'Yes, a lot.' : 'Not yet.']]; }],
    ['Skydiving', function (c) { var v = 55 * Math.sqrt(1.225 / c.rho); return [['Belly-down fall speed', nice(v * 2.23694) + ' mph'], ['Same in km/h', nice(v * 3.6)]]; }],
    ['Archery', function (c) { return [['70 m arrow drops', nice(1.7 * c.r) + ' m'], ['Wind matters', c.r < 0.7 ? 'Less.' : 'The usual.']]; }]
  ];
  function tkPct(x) { return (x >= 0 ? '+' : '−') + Math.abs(x * 100).toFixed(1) + '%'; }
  function hms(s) { s = Math.round(s); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + x).slice(-2); }
  function openSports() {
    openSheet('sports', 'Sports Lab', function (body) {
      body.innerHTML = '<p class="tk-lede">Fifteen sports, played at any height on either planet. These are rough models built from the page’s air numbers, not sports-science predictions.</p>' + planetPick('sp') + altField('sp', SB.alt) + '<div id="spR"></div>';
      labHead('sp');
      function go() {
        var p = $('spP').value, a = readAlt('sp', p), R = $('spR'); if (a.err) { R.innerHTML = '<p class="tk-msg bad">' + a.err + '</p>'; return; }
        var who = whoOf(p, $('spW').value), A = airAt(a.ft, p, who), vo2 = Math.max(0.08, Math.min(1, 1 - 0.07 * Math.max(0, (A.eqM - 1500) / 1000)));
        var ctx = { r: A.rho / 1.225, rho: A.rho, vo2: vo2 };
        R.innerHTML = '<p class="tk-fine" style="margin-top:0">Lungs here feel like Earth at ' + altStr(A.eqM / 0.3048, state.unit) + ' ' + state.unit + '. Air is ' + nice(ctx.r * 100) + '% as thick as at Earth’s sea.</p><div class="tk-list" style="margin-top:.7rem"></div>';
        var l = qs(R, '.tk-list');
        SPORTS.forEach(function (s) {
          var r = s[1](ctx), d = tkEl('div', 'tk-item');
          d.innerHTML = '<div><b></b><small></small></div>'; qs(d, 'b').textContent = s[0];
          qs(d, 'small').textContent = r.map(function (x) { return x[0] + ': ' + x[1]; }).join(' · ');
          l.appendChild(d);
        });
        if (vo2 < 0.2) R.insertAdjacentHTML('afterbegin', '<div class="tk-verdict bad"><em>Nobody plays here</em><p>The air is too thin to breathe for any sport. The numbers below are only for the math.</p></div>');
      }
      ['spV', 'spU', 'spW'].forEach(function (id) { $(id).addEventListener(id === 'spV' ? 'input' : 'change', go); });
      labPlanetChange('sp', go); go();
    });
  }

  /* ----- Acclimatization ----- */
  function openAcc() {
    openSheet('acc', 'Acclimatize', function (body) {
      body.innerHTML = '<p class="tk-lede">A night-by-night plan for climbing high without getting sick. For a trip to Gaia, it works in the air your lungs actually feel.</p>' + planetPick('ac') +
        '<div class="tk-field"><label for="acH">Where you start (height)</label><input class="tk-in" id="acH" type="text" inputmode="decimal" value="0"></div>' + altField('ac', SB.alt) + '<div id="acR"></div>' + NOT_MED;
      labHead('ac');
      $('acW').innerHTML = '<option value="earth">Born on Earth</option><option value="gaian">Born on Gaia</option>';
      $('acW').value = WHO === 'gaian' && PLANET === 'gaia' ? 'gaian' : 'earth';
      function go() {
        var p = $('acP').value, a = readAlt('ac', p), R = $('acR'); if (a.err) { R.innerHTML = '<p class="tk-msg bad">' + a.err + '</p>'; return; }
        var h0 = parseNum($('acH').value); if (!isFinite(h0)) { R.innerHTML = '<p class="tk-msg bad">Type where you start as a plain number.</p>'; return; }
        var u = $('acU').value, w = WORLDS[p], start = Math.max(w.MAX_DOWN, Math.min(w.MAX_UP, h0 / PER_FT[u])), who = whoOf(p, $('acW').value);
        // the height the body feels at each sleeping height
        function feel(ft) { return airAt(ft, p, who).eqM; }
        var f0 = feel(start), f1 = feel(a.ft);
        if (f1 <= f0 + 1) { R.innerHTML = '<div class="tk-verdict good"><em>Nothing to adjust</em><p>The air at your goal is no thinner than where you start, so there is no climb to plan.</p></div>'; return; }
        function ftAtFeel(target) { var lo = start, hi = a.ft; for (var i = 0; i < 40; i++) { var mid = (lo + hi) / 2; if (feel(mid) < target) lo = mid; else hi = mid; } return hi; }
        var nights = [], cur = f0, day = 0, sinceRest = 0, fe = f0;
        while (fe < f1 - 0.5 && day < 60) {
          day++;
          if (fe >= 2500 && sinceRest >= 3) { nights.push({ d: day, rest: true, fe: fe, ft: ftAtFeel(fe) }); sinceRest = 0; continue; }
          fe = Math.min(f1, fe < 2500 ? Math.min(f1, Math.max(fe + 1200, 2500)) : fe + 500);
          nights.push({ d: day, rest: false, fe: fe, ft: ftAtFeel(fe) }); if (fe >= 2500) sinceRest++;
        }
        var t = '<div class="tk-verdict ' + (nights.length > 10 ? 'warn' : 'good') + '"><em>' + nights.length + ' nights</em><p>' + (f1 > 5500 ? 'Your lungs end up feeling like Earth above 5,500 m, higher than anyone can live for good. Plan for oxygen, and a long stay low first.' : f1 > 3500 ? 'That is real high country. Go slowly and watch for headache or nausea.' : 'A gentle climb. Easy to do with a little care.') + '</p></div>' +
          '<div class="tk-list" style="margin-top:.7rem">' + nights.map(function (n) {
            return '<div class="tk-item"><div><b>Night ' + n.d + (n.rest ? ' · rest day' : '') + '</b><small>Sleep at ' + altStr(n.ft, state.unit) + ' ' + state.unit + ' · lungs feel like Earth at ' + altStr(n.fe / 0.3048, state.unit) + ' ' + state.unit + '</small></div></div>';
          }).join('') + '</div><dl class="tk-kv"><dt>The rule</dt><dd>Once the air feels like Earth above 2,500 m, sleep no more than 500 m higher each night, with a rest night after every third climb. Climb high, sleep low.</dd>' +
          (p === 'gaia' && who === 'visitor' ? '<dt>Gaian note</dt><dd>On Gaia the low ground has thicker air than Earth’s sea, so the first part of the climb costs you nothing. A visitor needs a tube from the top of the Great Stair, and a full mask in Summitbrook.</dd>' : '') + '</dl>';
        R.innerHTML = t;
      }
      ['acH', 'acV', 'acU', 'acW'].forEach(function (id) { $(id).addEventListener(id === 'acH' || id === 'acV' ? 'input' : 'change', go); });
      labPlanetChange('ac', go); go();
    });
  }

  /* ----- Live Altimeter ----- */
  var ALT = { watch: null };
  function openAlti() {
    openSheet('alti', 'Altimeter', function (body, s) {
      body.innerHTML = '<p class="tk-lede">Find the real height of wherever you are on Earth, then stand there in the sandbox.</p>' +
        '<div class="tk-bar"><button type="button" class="tk-btn go" id="alGo">Use my location</button><button type="button" class="tk-btn" id="alWatch">Follow me</button></div>' +
        '<div class="tk-h3">Or look up any coordinates</div><div class="tk-two"><div class="tk-field"><label for="alLa">Latitude</label><input class="tk-in" id="alLa" type="text" inputmode="decimal"></div><div class="tk-field"><label for="alLo">Longitude</label><input class="tk-in" id="alLo" type="text" inputmode="decimal"></div></div><div class="tk-bar"><button type="button" class="tk-btn" id="alLk">Look up</button></div>' +
        '<div id="alR"></div><p class="tk-msg" id="alM" role="status"></p><p class="tk-fine">Your phone’s own altitude is used when it has one. If not, the height comes from a public elevation map (Copernicus, through Open-Meteo), which is good to a few meters on open ground. Your location stays on this device, except for the coordinates sent to that map.</p>';
      s.onClose = stopWatch;
      function show(ft, src, acc, lat, lon) {
        $('alR').innerHTML = '<div class="tk-res"><div class="g wide"><span>Your height on Earth</span><b>' + altStr(ft, state.unit) + '<i style="font-size:.5em"> ' + state.unit + '</i></b></div></div><dl class="tk-kv"><dt>Source</dt><dd>' + src + '</dd>' + (acc ? '<dt>Accuracy</dt><dd>about ' + Math.round(acc) + ' m</dd>' : '') + '<dt>Coordinates</dt><dd>' + lat.toFixed(4) + ', ' + lon.toFixed(4) + '</dd></dl><div class="tk-bar" style="margin-top:.8rem"><button type="button" class="tk-btn go" id="alSt">Stand here on Earth</button><button type="button" class="tk-btn" id="alSv">Save to My places</button></div>';
        $('alSt').addEventListener('click', function () { closeAll(); if (PLANET !== 'earth') setPlanet('earth', false); PL.fly = false; flyTo(Math.max(WORLDS.earth.MAX_DOWN, Math.min(WORLDS.earth.MAX_UP, ft)), 'where you are'); });
        $('alSv').addEventListener('click', function () {
          var rec = { id: 'u' + Date.now().toString(36), name: 'My spot ' + lat.toFixed(3) + ', ' + lon.toFixed(3), aliases: '', where: '', planet: 'earth', kind: 's', ft: Math.round(ft), lat: lat, lon: lon, note: 'Measured with the Altimeter.', fictional: false, pic: '', credit: '' };
          TK.custom.push(rec); if (!tkSave()) { TK.custom.pop(); $('alM').className = 'tk-msg bad'; $('alM').textContent = tkSaveMsg; return; } mergeCustom(); $('alM').className = 'tk-msg ok'; $('alM').textContent = 'Saved in My places.';
        });
      }
      function lookup(lat, lon, acc, devAlt) {
        $('alM').className = 'tk-msg'; $('alM').textContent = 'Looking up the height…';
        fetch('https://api.open-meteo.com/v1/elevation?latitude=' + lat + '&longitude=' + lon).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
          var m = j && j.elevation && j.elevation[0]; if (m == null || !isFinite(m)) throw 0;
          $('alM').textContent = ''; show(m / 0.3048, 'Copernicus elevation map', acc, lat, lon);
        }).catch(function () {
          if (devAlt != null) { $('alM').textContent = ''; show(devAlt / 0.3048, 'Your device’s own altitude', acc, lat, lon); }
          else { $('alM').className = 'tk-msg bad'; $('alM').textContent = 'The elevation map could not be reached. Check your connection and try again.'; }
        });
      }
      function fix(pos) {
        var c = pos.coords;
        if (c.altitude != null && isFinite(c.altitude)) { $('alM').textContent = ''; show(c.altitude / 0.3048, 'Your device’s own altitude', c.altitudeAccuracy || c.accuracy, c.latitude, c.longitude); }
        else lookup(c.latitude, c.longitude, c.accuracy, null);
      }
      function err(e) {
        $('alM').className = 'tk-msg bad';
        $('alM').textContent = e && e.code === 1 ? 'Location is turned off for this page. Allow it in your browser settings, or type coordinates below.' : 'Your location could not be found. Type coordinates below instead.';
      }
      function stopWatch() { if (ALT.watch != null && navigator.geolocation) navigator.geolocation.clearWatch(ALT.watch); ALT.watch = null; var b = $('alWatch'); if (b) b.textContent = 'Follow me'; }
      $('alGo').addEventListener('click', function () {
        if (!navigator.geolocation) { err(null); return; }
        $('alM').className = 'tk-msg'; $('alM').textContent = 'Finding you…';
        navigator.geolocation.getCurrentPosition(fix, err, { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 });
      });
      $('alWatch').addEventListener('click', function () {
        if (ALT.watch != null) { stopWatch(); return; }
        if (!navigator.geolocation) { err(null); return; }
        ALT.watch = navigator.geolocation.watchPosition(function (p) { var c = p.coords; if (c.altitude != null && isFinite(c.altitude)) show(c.altitude / 0.3048, 'Your device’s own altitude (live)', c.altitudeAccuracy || c.accuracy, c.latitude, c.longitude); else if (!ALT.last || Date.now() - ALT.last > 15000) { ALT.last = Date.now(); lookup(c.latitude, c.longitude, c.accuracy, null); } }, err, { enableHighAccuracy: true, maximumAge: 5000 });
        $('alWatch').textContent = 'Stop following';
      });
      $('alLk').addEventListener('click', function () {
        var la = parseNum($('alLa').value), lo = parseNum($('alLo').value);
        if (!isFinite(la) || !isFinite(lo) || la < -90 || la > 90 || lo < -180 || lo > 180) { $('alM').className = 'tk-msg bad'; $('alM').textContent = 'Latitude runs -90 to 90 and longitude -180 to 180.'; return; }
        lookup(la, lo, null, null);
      });
    });
  }

  /* ----- Look and Sound ----- */
  function applyLook() {
    var h = document.documentElement;
    h.setAttribute('data-layout', TK.layout);
    if (TK.theme === 'light' || TK.theme === 'dark') h.setAttribute('data-theme', TK.theme); else h.removeAttribute('data-theme');
    reduce = mqReduce || !TK.anim;
    document.body.classList.toggle('tk-still', reduce);
    document.body.classList.toggle('tk-solid', !!TK.solid);
    document.body.classList.toggle('tk-nopics', !TK.pics);
    h.style.setProperty('--tk-bright', String(TK.bright));
    if (typeof refresh === 'function') { try { refresh(true); } catch (err) {} }
  }
  function openLook() {
    openSheet('look', 'Look & Sound', function (body) {
      function choices(name, list, cur, cols) { return '<div class="tk-choices' + (cols ? ' cols' : '') + '" data-name="' + name + '">' + list.map(function (x) { return '<button type="button" class="tk-choice" data-v="' + x[0] + '" aria-pressed="' + (cur === x[0]) + '"><b>' + x[1] + '</b><small>' + x[2] + '</small></button>'; }).join('') + '</div>'; }
      body.innerHTML = '<div class="tk-h3" style="margin-top:0">Layout</div><p class="tk-fine" style="margin:0 0 .6rem">Column is the flight deck. The others shift the color, the corners, and how wide the instruments sit.</p>' + choices('layout', LAYOUTS, TK.layout, true) +
        '<div class="tk-h3">Color</div>' + choices('theme', [['auto', 'Match my device', 'Follows your light or dark setting.'], ['light', 'Light', 'Always light.'], ['dark', 'Dark', 'Always dark.']], TK.theme, true) +
        '<div class="tk-h3">Comfort</div>' +
        '<label class="tk-toggle"><span>Animations<small>Moving scenery and smooth flights.</small></span><input type="checkbox" data-k="anim"' + (TK.anim ? ' checked' : '') + '></label>' +
        '<label class="tk-toggle"><span>Reduce transparency<small>Solid bars instead of frosted glass.</small></span><input type="checkbox" data-k="solid"' + (TK.solid ? ' checked' : '') + '></label>' +
        '<label class="tk-toggle"><span>Show pictures<small>Turn off to hide place pictures.</small></span><input type="checkbox" data-k="pics"' + (TK.pics ? ' checked' : '') + '></label>' +
        '<div class="tk-range"><label for="lkB">Picture brightness</label><output id="lkBo">' + Math.round(TK.bright * 100) + '%</output><input type="range" id="lkB" min="50" max="130" step="5" value="' + Math.round(TK.bright * 100) + '"></div>' +
        '<div class="tk-h3">Picture of what you do</div><p class="tk-fine" style="margin:0 0 .6rem">A short visual when you step, switch planets or open a tool.</p>' + choices('fx', FXES, TK.fx, true) +
        '<div class="tk-h3">Sound</div><label class="tk-toggle"><span>Sound on<small>Off by default. Made right here, no files.</small></span><input type="checkbox" data-s="on"' + (TK.snd.on ? ' checked' : '') + '></label>' +
        '<div class="tk-range"><label for="lkV">Volume</label><output id="lkVo">' + TK.snd.vol + '%</output><input type="range" id="lkV" min="0" max="100" step="5" value="' + TK.snd.vol + '"></div>' +
        '<div class="tk-range"><label for="lkE">EQ boost (low to bright)</label><output id="lkEo">' + (TK.snd.eq > 0 ? '+' : '') + TK.snd.eq + ' dB</output><input type="range" id="lkE" min="-6" max="9" step="1" value="' + TK.snd.eq + '"></div>' +
        '<label class="tk-toggle"><span>Soft limiter<small>Keeps loud sounds from getting harsh.</small></span><input type="checkbox" data-s="limit"' + (TK.snd.limit ? ' checked' : '') + '></label>' +
        choices('profile', SNDS, TK.snd.profile, true) + '<div class="tk-bar" style="margin-top:.8rem"><button type="button" class="tk-btn" id="lkT">Play a sample</button><button type="button" class="tk-btn warn" id="lkR">Reset to defaults</button></div>';
      body.addEventListener('click', function (ev) {
        var c = ev.target.closest('.tk-choice'); if (!c) return;
        var wrap = c.parentNode, n = wrap.getAttribute('data-name'), v = c.getAttribute('data-v');
        Array.prototype.forEach.call(wrap.children, function (x) { x.setAttribute('aria-pressed', String(x === c)); });
        if (n === 'profile') { TK.snd.profile = v; } else { TK[n] = v; }
        tkSave(); applyLook(); if (n === 'fx') tkFx(true); if (n === 'profile') beep('ok', true);
      });
      body.addEventListener('change', function (ev) {
        var t = ev.target;
        if (t.getAttribute('data-k')) { TK[t.getAttribute('data-k')] = t.checked; tkSave(); applyLook(); }
        else if (t.getAttribute('data-s')) { TK.snd[t.getAttribute('data-s')] = t.checked; tkSave(); if (t.getAttribute('data-s') === 'on' && t.checked) beep('ok', true); }
      });
      $('lkB').addEventListener('input', function () { TK.bright = this.value / 100; $('lkBo').textContent = this.value + '%'; tkSave(); applyLook(); });
      $('lkV').addEventListener('input', function () { TK.snd.vol = +this.value; $('lkVo').textContent = this.value + '%'; tkSave(); sndLevels(); });
      $('lkE').addEventListener('input', function () { TK.snd.eq = +this.value; $('lkEo').textContent = (this.value > 0 ? '+' : '') + this.value + ' dB'; tkSave(); sndLevels(); });
      $('lkT').addEventListener('click', function () { beep('ok', true); });
      $('lkR').addEventListener('click', function () {
        var keep = { favs: TK.favs, custom: TK.custom }; TK = JSON.parse(JSON.stringify(TKD)); TK.favs = keep.favs; TK.custom = keep.custom; tkSave(); applyLook(); sndLevels(); openLook();
      });
    });
  }

  /* ----- Picture effects ----- */
  function fxName() {
    if (TK.fx !== 'adaptive') return TK.fx;
    if (PLANET === 'gaia') return SB.alt < 0 ? 'ripple' : 'rings';
    if (SB.alt < -1) return 'sonar';
    if (SB.alt > 60000) return 'prism';
    if (SB.alt > 15840) return 'aurora';
    return SB.alt < 3000 ? 'ripple' : 'grid';
  }
  function tkFx(force) {
    if (TK.fx === 'off' || reduce) return;
    var sc = qs(document, '.scene'), n = fxName();
    if (!sc) return;
    var old = qs(sc, '.tk-fx'); if (old) old.remove();
    var box = tkEl('div', 'tk-fx fx-' + n, '<i></i><i></i><i></i>'); box.setAttribute('aria-hidden', 'true');
    sc.appendChild(box); window.setTimeout(function () { if (box.parentNode) box.remove(); }, 1500);
  }

  /* ----- Synthesized sound ----- */
  var AU = { ctx: null, master: null, eq: null, hi: null, lim: null };
  function sndGraph() {
    if (AU.ctx) return AU.ctx;
    var C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    try {
      var c = new C();
      AU.ctx = c; AU.master = c.createGain(); AU.eq = c.createBiquadFilter(); AU.eq.type = 'lowshelf'; AU.eq.frequency.value = 220;
      AU.hi = c.createBiquadFilter(); AU.hi.type = 'highshelf'; AU.hi.frequency.value = 3200;
      AU.lim = c.createDynamicsCompressor();
      AU.master.connect(AU.eq); AU.eq.connect(AU.hi); AU.hi.connect(AU.lim); AU.lim.connect(c.destination);
      sndLevels();
    } catch (err) { AU.ctx = null; }
    return AU.ctx;
  }
  function sndLevels() {
    if (!AU.ctx) return;
    AU.master.gain.value = Math.pow(TK.snd.vol / 100, 1.6) * 0.5;
    var e = TK.snd.eq; AU.eq.gain.value = e < 0 ? e : e * 0.6; AU.hi.gain.value = e > 0 ? e : e * 0.5;
    var L = AU.lim; L.threshold.value = TK.snd.limit ? -14 : 0; L.knee.value = TK.snd.limit ? 12 : 0; L.ratio.value = TK.snd.limit ? 12 : 1; L.attack.value = 0.003; L.release.value = 0.2;
  }
  function sndProfile() {
    var p = TK.snd.profile; if (p !== 'adaptive') return p;
    if (PLANET === 'gaia') return 'glass';
    if (SB.alt < -1) return 'sonar';
    if (SB.alt > 20000) return 'wind';
    return 'chime';
  }
  function beep(kind, force) {
    if (!TK.snd.on || TK.snd.vol <= 0) return;
    if (document.hidden) return;
    var c = sndGraph(); if (!c) return;
    if (c.state === 'suspended') c.resume();
    var pr = sndProfile(), now = c.currentTime + 0.01, lift = Math.max(0, Math.min(1, (SB.alt + 36000) / 400000));
    var base = { open: 440, step: 520, ok: 660, planet: 392 }[kind] || 500; base *= 0.7 + lift * 1.2;
    var seq = kind === 'ok' ? [1, 1.25, 1.5] : kind === 'open' ? [1, 1.5] : kind === 'planet' ? [1, 0.75, 1.5] : [1];
    seq.forEach(function (m, i) {
      var t = now + i * 0.085, o = c.createOscillator(), g = c.createGain(), f = base * m, dur = 0.32;
      o.type = { chime: 'sine', sonar: 'sine', glass: 'triangle', wind: 'sine', blip: 'square' }[pr] || 'sine';
      if (pr === 'sonar') { f *= 0.4; dur = 0.7; o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.12); }
      else if (pr === 'glass') { f *= 2; o.frequency.setValueAtTime(f, t); }
      else if (pr === 'wind') { f *= 1.6; dur = 0.45; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.12, t + dur); }
      else if (pr === 'blip') { dur = 0.1; o.frequency.setValueAtTime(f, t); }
      else o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(pr === 'blip' ? 0.12 : 0.5, t + (pr === 'wind' ? 0.08 : 0.012));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + dur + 0.05);
    });
  }

  /* ----- About ----- */
  function openAbout() {
    openSheet('about', 'About', function (body) {
      body.innerHTML = '<p class="tk-lede">Stratos is an altitude instrument for Earth and Gaia, from the deepest sea floor to 62 miles up, with every settlement on the board stacked at its height. It carries the altitude canon forward and does not include a clock.</p>' +
        '<div class="tk-h3" style="margin-top:0">What is in the toolbar</div><dl class="tk-kv">' +
        '<dt>Atlas</dt><dd>Every place with its picture. Search, filter, favorite, open big, and stand there.</dd>' +
        '<dt>My places</dt><dd>Add real or made-up places with an elevation, a note and a picture. Export and import them as a file.</dd>' +
        '<dt>Convert</dt><dd>Elevations in any unit, exact conversions of huge numbers, and Earth to Gaia heights.</dd>' +
        '<dt>Bio Lab</dt><dd>Pressure, oxygen, simulated SpO2 and water’s boiling point at any height.</dd>' +
        '<dt>Sports Lab</dt><dd>Fifteen sports played in thin or thick air.</dd>' +
        '<dt>Acclimatize</dt><dd>A night-by-night climbing plan, including for a visitor to Gaia.</dd>' +
        '<dt>Altimeter</dt><dd>Your real height on Earth from your location.</dd>' +
        '<dt>Look & Sound</dt><dd>Layouts, color, comfort options, picture effects and optional sound.</dd></dl>' +
        '<div class="tk-h3">Your data</div><p class="tk-fine" style="margin-top:0">Everything you add or choose stays on this device in this browser. It does not follow you to your other devices, and clearing the site’s data erases it. Use Export in My places to keep a copy.</p>' +
        '<div class="tk-h3">Keys</div><p class="tk-fine" style="margin-top:0">Escape closes a window. In the Atlas viewer, the left and right arrow keys move between places.</p>' +
        '<p class="tk-fine">The Bio Lab, Sports Lab and Acclimatize numbers are simulations built on the page’s own air numbers. They are not medical advice.</p>';
    });
  }

  /* ----- Hooks into the page's own actions ----- */
  (function hooks() {
    var _go = goStop; goStop = function (s) { _go(s); tkFx(); beep('step'); };
    var _sp = setPlanet; setPlanet = function (w, sc) { var changed = w !== PLANET; _sp(w, sc); if (changed) { tkFx(); beep('planet'); } };
    $('pUp').addEventListener('click', function () { tkFx(); beep('step'); });
    $('pDown').addEventListener('click', function () { tkFx(); beep('step'); });
  })();

  mergeCustom();
  applyLook();

  var startPlanet = 'earth';
  try { if (localStorage.getItem('stratos-planet') === 'gaia') startPlanet = 'gaia'; } catch (err) {}
  if (startPlanet === 'gaia') setPlanet('gaia', false);

  /* ----- Inbound place links (#go=&planet=). No time link is rendered. ----- */
  /* Time-app hook. Stratos ships no clock and no outbound time link.
     A later time app can return a relative URL here, for example
     '../time/#go=' + encodeURIComponent(name) + '&planet=' + PLANET,
     and a place card can render that anchor. Inbound #go=&planet= still opens a place. */
  function sibHref(name) { return ''; }
  function lastPart(where) { var w = String(where || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); return w.length ? w[w.length - 1] : ''; }
  function paintXlink(s) {
    var nav = $('nxSib'), a = $('pTime');
    var real = !!s && s.kind !== 'l' && s.kind !== 'd' && !(s.custom && s.tag === 'Fictional');
    var q = real ? (s.where && lastPart(s.where) !== s.n ? s.n + ', ' + lastPart(s.where) : s.n) : '';
    if (nav) nav.href = sibHref(q);
    if (!a) return;
    a.parentNode.hidden = !real;
    if (real) { a.href = sibHref(q); if ($('pTimeT')) $('pTimeT').textContent = 'Local time at ' + s.n; }
  }
  function readHash() {
    var out = {};
    String(location.hash || '').replace(/^#/, '').split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i > 0) { try { out[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); } catch (err) {} }
    });
    return out;
  }
  function openFromHash() {
    var h = readHash();
    if (!h.go) return;
    if ((h.planet === 'earth' || h.planet === 'gaia') && h.planet !== PLANET) setPlanet(h.planet, false);
    var name = String(h.go).slice(0, 120), tries = [name], c = name.indexOf(',');
    if (c > 0) tries.push(name.slice(0, c).trim());
    for (var i = 0; i < tries.length; i++) {
      $('pFind').value = tries[i];
      findPlace();
      if (!$('pMsg').textContent) return;
    }
    $('pFind').value = '';
    $('pMsg').textContent = 'That link sent \u201C' + name + '\u201D, but that place is not on this list yet.';
  }
  openFromHash();
  window.addEventListener('hashchange', openFromHash);

  /* ----- My places and favorites follow you: saved to your account for this page when you are signed in ----- */
  var TKS = { ref: null, writing: false, dirty: false, state: 'local', big: false }, TK_SYNCED = 'stratos-synced';
  function tkSyncText() {
    if (TKS && TKS.big) return 'They are too big to sync to your account (pictures take the most room), so they are saved on this device only.';
    return TKS && TKS.state === 'account' ? 'They are saved to your account, so they follow you to your other devices.' : 'They are saved on this device.';
  }
  function tkSyncPaint() { var el = $('plSync'); if (el) el.textContent = tkSyncText(); }
  // One write at a time; a change made mid-write goes out right after.
  function tkPush() {
    if (!TKS || !TKS.ref) return false;
    if (TKS.writing) { TKS.dirty = true; return true; }
    var pack = { favs: TK.favs.slice(), custom: TK.custom.slice() }, big = false;
    try { big = JSON.stringify(pack).length > 900000; } catch (err) { big = false; }
    if (big !== TKS.big) { TKS.big = big; tkSyncPaint(); }
    if (big) return false;
    TKS.writing = true; TKS.dirty = false;
    TKS.ref.set(pack).then(function () {
      TKS.writing = false;
      if (TKS.dirty) tkPush();
    }, function () { TKS.writing = false; TKS.ref = null; TKS.state = 'local'; tkSyncPaint(); });
    return true;
  }
  // Only keeps entries shaped the way this page writes them.
  function tkClean(raw) {
    var out = { favs: [], custom: [] };
    if (!raw || typeof raw !== 'object') return out;
    (Array.isArray(raw.favs) ? raw.favs : []).slice(0, 5000).forEach(function (k) { if (typeof k === 'string' && k.length <= 200 && out.favs.indexOf(k) < 0) out.favs.push(k); });
    (Array.isArray(raw.custom) ? raw.custom : []).slice(0, 2000).forEach(function (c) {
      if (!c || typeof c !== 'object' || typeof c.id !== 'string' || typeof c.name !== 'string' || !isFinite(Number(c.ft)) || (c.planet !== 'earth' && c.planet !== 'gaia')) return;
      out.custom.push(Object.assign({}, c, { ft: Number(c.ft) }));
    });
    return out;
  }
  function tkConnect() {
    if (!window.claude || typeof window.claude.use !== 'function') return;
    Promise.all([window.claude.use('db'), window.claude.use('user')]).then(function (caps) {
      var db = caps[0], user = caps[1];
      if (!db || !user) return null;
      return user.id().then(function (uid) {
        if (!uid) return null;
        var ref = db.doc('data/users/' + uid + '/stratos');
        return ref.get().then(function (snap) {
          TKS.ref = ref; TKS.state = 'account';
          var first = true;
          try { first = localStorage.getItem(TK_SYNCED) !== '1'; localStorage.setItem(TK_SYNCED, '1'); } catch (err) {}
          var acc = snap.exists ? tkClean(snap.data()) : null, push = !acc;
          if (acc) {
            // The first time this device connects, keep what it already had as well.
            if (first) {
              var ids = {};
              acc.custom.forEach(function (c) { ids[c.id] = 1; });
              TK.custom.forEach(function (c) { if (!ids[c.id]) { acc.custom.push(c); push = true; } });
              TK.favs.forEach(function (k) { if (acc.favs.indexOf(k) < 0) { acc.favs.push(k); push = true; } });
            }
            TK.custom = acc.custom; TK.favs = acc.favs;
            try { localStorage.setItem(TK_KEY, JSON.stringify(TK)); } catch (err) {}
            mergeCustom();
            if ($('plList')) plList();
          }
          if (push && (TK.custom.length || TK.favs.length)) tkPush();
          tkSyncPaint();
        });
      });
    }).catch(function () { TKS.ref = null; TKS.state = 'local'; tkSyncPaint(); });
  }
  tkConnect();

  /* =====================================================================
     NEON 3D: a Three.js flight up and down the line. It reads the same altitude (SB.alt),
     the same air numbers (PHYS, GAIA) and the same marks (MARKS) as everything else above.
     ===================================================================== */
  (function neon3d() {
    var cvs = $('gl');
    if (!cvs || !window.THREE) { document.body.classList.add('no-gl'); return; }
    var T = window.THREE, R;
    try { R = new T.WebGLRenderer({ canvas: cvs, antialias: true, alpha: false, powerPreference: 'high-performance' }); } catch (e) { R = null; }
    if (!R || !R.getContext()) { document.body.classList.add('no-gl'); return; }
    R.setClearColor(0x07060b, 1);
    document.body.classList.add('has-gl');
    var _draw2d = draw; draw = function () {};

    var scene = new T.Scene(), cam = new T.PerspectiveCamera(58, 1, 0.1, 6000), host = cvs.parentNode;
    var Y0 = 800, YMAX = 17 * Math.log10(1 + MAX_UP / Y0);
    function yOf(ft) { return (ft < 0 ? -1 : 1) * 17 * Math.log10(1 + Math.abs(ft) / Y0); }
    var C = function (h) { return new T.Color(h); };

    /* ---- noise ---- */
    function hash(x, y) { var s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
    function vn(x, y) { var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      var a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
    function ridged(x, y) { var s = 0, a = 0.5, f = 1, i, n; for (i = 0; i < 5; i++) { n = 1 - Math.abs(vn(x * f, y * f) * 2 - 1); s += n * n * a; f *= 2.07; a *= 0.5; } return s; }
    function sm(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

    /* ---- shaders ---- */
    var VERT = 'varying vec3 vP; varying float vD; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position,1.); vD = length(mv.xyz); gl_Position = projectionMatrix * mv; }';
var NZ = 'float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }\n' +
      'float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }\n' +
      'float fb(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*n2(p); p=p*2.03+7.1; a*=.5; } return s; }\n' +
      'vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }\n';
    var LN = 'float ln(float v,float w){ float f = abs(fract(v-.5)-.5)/max(fwidth(v),1e-4); return 1.-min(f/w,1.); }';
    var TERRAIN_FRAG = 'varying vec3 vP; varying float vD; uniform vec3 cLow,cMid,cHigh,cLine,cFog; uniform float uLineY,uTime,uMin,uMax,uFogK,uLineOn,uSnow,uVis;\n' + NZ + LN + '\n' +
      'void main(){ vec3 n = normalize(cross(dFdx(vP),dFdy(vP))); if(n.y<0.) n=-n; vec3 L = normalize(vec3(.45,.8,.35)); vec3 V = normalize(cameraPosition - vP);\n' +
      ' float dif = clamp(dot(n,L),0.,1.), sl = 1.-n.y; float h = clamp((vP.y-uMin)/(uMax-uMin),0.,1.);\n' +
      ' vec3 base = mix(cLow, mix(cMid,cHigh,smoothstep(.45,1.,h)), smoothstep(0.,.5,h));\n' +
      ' float nz = fb(vP.xz*.8), nz2 = fb(vP.xz*3.4+vP.y*1.7);\n' +
      ' vec3 rock = mix(vec3(.10,.09,.10), vec3(.42,.35,.31), nz); rock *= .62+.75*nz2; rock = mix(rock, base*.7, .26);\n' +
      ' float sn = uSnow*smoothstep(.5,.78,h+(nz-.5)*.3)*smoothstep(.62,.16,sl*1.5+(nz2-.5)*.25);\n' +
      ' vec3 alb = mix(rock, vec3(.92,.96,1.), sn); alb = mix(alb, base*.55+vec3(.09,.08,.06)*nz2, 1.-uSnow);\n' +
      ' float ao = .5+.5*smoothstep(0.,.5,n.y); vec3 amb = mix(cFog*.45, vec3(.2,.26,.4), .5);\n' +
      ' vec3 col = alb*(amb*ao + vec3(1.,.93,.82)*dif*1.2);\n' +
      ' float spec = pow(max(dot(reflect(-L,n),V),0.),26.)*(.18+sn*.9)*dif; col += vec3(1.,.9,.75)*spec*.55;\n' +
      ' float fr = pow(1.-max(dot(n,V),0.),3.); col += mix(cFog,base,.5)*fr*.2; col = aces(col*1.2);\n' +
      ' float c1 = ln(vP.y*.9,1.), c2 = ln(vP.y*.9/5.,1.6); col += base*c1*.22*(.3+dif) + vec3(1.)*c2*.12;\n' +
      ' float g = max(ln(vP.x*.5,.9), ln(vP.z*.5,.9)); col += base*g*.08;\n' +
      ' float band = smoothstep(.55,0.,abs(vP.y-uLineY))*uLineOn; float pulse = .55+.45*sin(uTime*2.2);\n' +
      ' col = mix(col, cLine*1.5, band*.85) + cLine*band*pulse*.6;\n' +
      ' float fog = 1.-exp(-vD*vD*uFogK); col = mix(col,cFog,clamp(fog,0.,1.)); float edge = smoothstep(62., 24., length(vP.xz)); gl_FragColor = vec4(col, uVis * edge); }';
    var WATER_FRAG = 'varying vec3 vP; varying float vD; uniform vec3 cA,cFog; uniform float uTime,uFogK,uAlpha;\n' + NZ + LN + '\n' +
      'void main(){ float w1 = ln(vP.x*.35+sin(vP.z*.22+uTime*.8)*.5,.9), w2 = ln(vP.z*.35+sin(vP.x*.2+uTime*.6)*.5,.9);\n' +
      ' float a = clamp(uAlpha + .5*max(w1,w2)*.6, 0., 1.); vec3 col = cA*(.55+.9*max(w1,w2)); float gl = smoothstep(.2,.42, n2(vP.xz*1.4+vec2(uTime*.4,-uTime*.3))*n2(vP.xz*.8-uTime*.25)); col += vec3(1.,.93,.8)*gl*.7; a = clamp(a+gl*.45,0.,1.); float fog = 1.-exp(-vD*vD*uFogK); col = mix(col,cFog,clamp(fog,0.,1.)); a *= (1.-fog*.85); gl_FragColor = vec4(col,a); }';
    var DOME_FRAG = 'varying vec3 vP; uniform vec3 cZen,cHor,cNad,uSunDir; uniform float uStar,uTime,uSun,uCloud;\n' + NZ +
      'float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }\n' +
      'void main(){ vec3 d = normalize(vP); float y = d.y; vec3 col = y>0. ? mix(cHor,cZen,pow(y,.55)) : mix(cHor,cNad,pow(-y,.5));\n' +
      ' if(y>.02 && uCloud>.01){ vec2 cp = d.xz/(y+.22)*1.3 + vec2(uTime*.012,uTime*.006); float cl = fb(cp*1.2); cl = smoothstep(.46,.78,cl+.14*fb(cp*4.)); float lt = .72+.28*pow(max(dot(d,normalize(uSunDir)),0.),3.); vec3 cc = mix(vec3(.5,.56,.7),vec3(1.,.97,.93),lt)*(.3+.7*clamp(length(cHor)*.8,0.,1.)); col = mix(col, cc, cl*uCloud*smoothstep(.02,.3,y)*.85); }\n' +
      ' vec2 q = vec2(atan(d.z,d.x)*150., asin(clamp(d.y,-1.,1.))*150.); vec2 cell = floor(q); float r = h21(cell); vec2 f = fract(q)-.5; vec2 o = (vec2(h21(cell+3.1),h21(cell+7.7))-.5)*.55;\n' +
      ' float st = step(.94,r)*smoothstep(.26,0.,length(f-o)); float st2 = step(.986,h21(cell+4.2))*smoothstep(.14,0.,length(f));\n' +
      ' float tw = .5+.5*sin(uTime*(1.4+r*3.)+r*40.); col += vec3(.86,.93,1.)*(st*.7+st2*1.35)*uStar*tw*step(-.02,y);\n' +
      ' float sd = max(dot(d,normalize(uSunDir)),0.); col += vec3(1.,.86,.65)*(pow(sd,500.)*1.4+pow(sd,14.)*.28)*uSun; gl_FragColor = vec4(col,1.); }';

    function mat(frag, uni, extra) {
      var o = { vertexShader: VERT, fragmentShader: frag, uniforms: uni, extensions: { derivatives: true } };
      for (var k in extra) o[k] = extra[k];
      return new T.ShaderMaterial(o);
    }
    var U = {
      time: { value: 0 }, fogK: { value: 0.0003 }, cFog: { value: C(0x8ec8ff) }
    };

    /* ---- sky dome ---- */
    var domeU = { cZen: { value: C(0x1560e8) }, cHor: { value: C(0xbfe9ff) }, cNad: { value: C(0x102040) }, uSunDir: { value: new T.Vector3(.5, .35, -.7) }, uStar: { value: 0 }, uTime: U.time, uSun: { value: 1 }, uCloud: { value: 1 } };
    var dome = new T.Mesh(new T.SphereGeometry(3000, 32, 24), mat(DOME_FRAG, domeU, { side: T.BackSide, depthWrite: false }));
    dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);

    /* ---- land (the massif) and sea floor ---- */
    var N = 150, SZ = 140;
    function mkTerrain() {
      var g = new T.PlaneGeometry(SZ, SZ, N, N); g.rotateX(-Math.PI / 2); return g;
    }
    var landG = mkTerrain(), seaG = mkTerrain();
    var landU = { uSnow: { value: 1 }, cLow: { value: C(0x0a9fa8) }, cMid: { value: C(0x7a3cff) }, cHigh: { value: C(0xff3dbe) }, cLine: { value: C(0xffc400) }, cFog: U.cFog, uLineY: { value: 22 }, uTime: U.time, uMin: { value: 0 }, uMax: { value: 27 }, uFogK: U.fogK, uLineOn: { value: 1 }, uVis: { value: 1 } };
    var land = new T.Mesh(landG, mat(TERRAIN_FRAG, landU, { transparent: true, depthWrite: true })); scene.add(land);
    var floorU = { uSnow: { value: 0 }, cLow: { value: C(0x041c3a) }, cMid: { value: C(0x0a6aa0) }, cHigh: { value: C(0x19f0ff) }, cLine: { value: C(0x19f0ff) }, cFog: U.cFog, uLineY: { value: -999 }, uTime: U.time, uMin: { value: -30 }, uMax: { value: -16 }, uFogK: U.fogK, uLineOn: { value: 0 }, uVis: { value: 1 } };
    var floor = new T.Mesh(seaG, mat(TERRAIN_FRAG, floorU, { transparent: true })); scene.add(floor);

    var builtFor = '';
    function buildTerrain(top, bot, summitFt) {
      var p = landG.attributes.position, i, x, z, r, m, rid, sh, h, mx = 0;
      for (i = 0; i < p.count; i++) {
        x = p.getX(i); z = p.getZ(i); r = Math.sqrt(x * x + z * z);
        rid = ridged(x * 0.07 + 3.1, z * 0.07 - 1.7);
        m = Math.exp(-Math.pow(r / 15, 2)); sh = Math.exp(-Math.pow(r / 27, 2));
        h = top * (0.80 * m * (0.55 + 0.7 * rid) + 0.16 * sh * rid * 1.2 + 0.2 * Math.exp(-Math.pow(r / 4.2, 2)));
        h += -1.3 + 1.7 * sm(58, 24, r);
        p.setY(i, h); if (h > mx) mx = h;
      }
      for (i = 0; i < p.count; i++) { h = p.getY(i); if (h > 0.4) p.setY(i, 0.4 + (h - 0.4) * (top - 0.4) / (mx - 0.4)); }
      p.needsUpdate = true; landG.computeBoundingSphere();
      var q = seaG.attributes.position, y0 = -19, mn = 0, tr;
      for (i = 0; i < q.count; i++) {
        x = q.getX(i); z = q.getZ(i);
        h = y0 + 3.2 * ridged(x * 0.05 - 4.4, z * 0.05 + 2.2);
        tr = Math.exp(-Math.pow(z / 5.5, 2)) * (0.65 + 0.35 * vn(x * 0.06, 3.3));
        h -= (y0 - bot + 2) * tr;
        q.setY(i, h); if (h < mn) mn = h;
      }
      for (i = 0; i < q.count; i++) { h = q.getY(i); if (h < y0) q.setY(i, y0 + (h - y0) * (bot - y0) / (mn - y0)); }
      q.needsUpdate = true; seaG.computeBoundingSphere();
      landU.uMax.value = top; floorU.uMin.value = bot; floorU.uMax.value = y0 + 4;
    }

    /* ---- sea surface ---- */
    var waterU = { cA: { value: C(0x19f0ff) }, cFog: U.cFog, uTime: U.time, uFogK: U.fogK, uAlpha: { value: 0.2 } };
    var water = new T.Mesh(new T.PlaneGeometry(168, 168, 1, 1).rotateX(-Math.PI / 2), mat(WATER_FRAG, waterU, { transparent: true, depthWrite: false, side: T.DoubleSide }));
    water.renderOrder = 2; scene.add(water);

    /* Planet under the massif. It fades in as you leave the troposphere so the climb ends on a curve, a limb, and black space. */
    var GVERT = 'varying vec3 vN; varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position,1.0)).xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }';
    var GLOBE_FRAG = 'varying vec3 vN; varying vec3 vW; uniform vec3 cSea,cLand,cLimb; uniform float uAlpha,uTime;\n' + NZ +
      'void main(){ vec3 V = normalize(cameraPosition - vW); float nd = clamp(dot(normalize(vN), V), 0., 1.); float fres = pow(1. - nd, 2.1);\n' +
      ' float land = smoothstep(.4,.74, fb(vW.xz * .03 + vW.xy * .012 + vec2(uTime * .0015, 0.)));\n' +
      ' vec3 alb = mix(cSea, cLand, land * .7); vec3 col = alb * (.22 + nd); col = mix(col, cLimb, fres * .62); col += cLimb * fres * .28;\n' +
      ' gl_FragColor = vec4(col, uAlpha); }';
    var LIMB_FRAG = 'varying vec3 vN; varying vec3 vW; uniform vec3 cLimb; uniform float uAlpha;\n' +
      'void main(){ vec3 V = normalize(cameraPosition - vW); float nd = clamp(dot(normalize(vN), V), 0., 1.);\n' +
      ' float fres = pow(1. - nd, 2.8); float a = fres * smoothstep(0., .22, nd) * uAlpha; gl_FragColor = vec4(cLimb, a); }';
    var CLOUD_FRAG = 'varying vec3 vP; uniform float uTime,uAlpha;\n' + NZ +
      'void main(){ float r = length(vP.xz); float disc = smoothstep(130., 28., r); float n = fb(vP.xz * .045 + vec2(uTime * .015, -uTime * .006));\n' +
      ' float cl = smoothstep(.36,.78, n + .15 * fb(vP.xz * .12)) * disc; vec3 col = mix(vec3(.62,.7,.82), vec3(1.,.97,.94), n);\n' +
      ' gl_FragColor = vec4(col, cl * uAlpha); }';
    var globeU = { cSea: { value: C(0x17648e) }, cLand: { value: C(0x8a5a34) }, cLimb: { value: C(0x9fd4ff) }, uAlpha: { value: 0 }, uTime: U.time };
    var globe = new T.Mesh(new T.SphereGeometry(118, 56, 40), new T.ShaderMaterial({ vertexShader: GVERT, fragmentShader: GLOBE_FRAG, uniforms: globeU, transparent: true, depthWrite: false }));
    globe.position.y = -116; globe.renderOrder = -2; scene.add(globe);
    var limbU = { cLimb: { value: C(0xb7e6ff) }, uAlpha: { value: 0 } };
    var limb = new T.Mesh(new T.SphereGeometry(127, 48, 32), new T.ShaderMaterial({ vertexShader: GVERT, fragmentShader: LIMB_FRAG, uniforms: limbU, transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending }));
    limb.position.y = -116; limb.renderOrder = -1; scene.add(limb);
    function mkCloud(y, size) {
      var mesh = new T.Mesh(new T.PlaneGeometry(size, size, 1, 1).rotateX(-Math.PI / 2), mat(CLOUD_FRAG, { uTime: U.time, uAlpha: { value: 0 } }, { transparent: true, depthWrite: false, side: T.DoubleSide }));
      mesh.position.y = y; mesh.renderOrder = 3; scene.add(mesh); return mesh;
    }
    var cloudLo = mkCloud(6.4, 220), cloudHi = mkCloud(11.2, 280);

    /* ---- you, the beam and the axis ---- */
    var beamM = new T.MeshBasicMaterial({ color: 0x19f0ff, transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false });
    var beam = new T.Mesh(new T.CylinderGeometry(.07, .07, 1, 10, 1, true), beamM); scene.add(beam);
    var axis = new T.Mesh(new T.CylinderGeometry(.02, .02, 1, 6, 1, true), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .18, depthWrite: false }));
    scene.add(axis);
    var youM = new T.MeshBasicMaterial({ color: 0xffffff }); var you = new T.Mesh(new T.SphereGeometry(.42, 24, 16), youM); scene.add(you);
    function glowTex() { var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,180,90,.55)'); g.addColorStop(1, 'rgba(255,80,40,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); }
    var halo = new T.Sprite(new T.SpriteMaterial({ map: glowTex(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: false })); halo.scale.set(5, 5, 1); halo.renderOrder = 6; scene.add(halo);

    /* ---- motes: snow up high, bubbles in the sea ---- */
    var MN = 650, mg = new T.BufferGeometry(), mp = new Float32Array(MN * 3), mv = new Float32Array(MN), i0;
    for (i0 = 0; i0 < MN; i0++) { mp[i0 * 3] = (Math.random() - .5) * 90; mp[i0 * 3 + 1] = (Math.random() - .5) * 60; mp[i0 * 3 + 2] = (Math.random() - .5) * 90; mv[i0] = .4 + Math.random(); }
    mg.setAttribute('position', new T.BufferAttribute(mp, 3));
    function dotTex() { var c = document.createElement('canvas'); c.width = c.height = 32; var x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); return new T.CanvasTexture(c); }
    var motes = new T.Points(mg, new T.PointsMaterial({ size: .1, map: dotTex(), alphaTest: .02, color: 0xdff6ff, transparent: true, opacity: .7, blending: T.AdditiveBlending, depthWrite: false })); motes.frustumCulled = false; scene.add(motes);

    /* ---- marker rings and their labels ---- */
    var ringGroup = new T.Group(); scene.add(ringGroup);
    var PICK = [/^Sea level/, /the line$/, /^Denver/, /Everest.s summit/, /Tayanroken.s summit/, /airliner/i, /Armstrong/, /top of the stratosphere/, /62 miles/, /Challenger/, /Titanic/];
    var picks = [], spineEl = $('spine');
    function labelTex(name, val, hex) {
      var c = document.createElement('canvas'); c.width = 768; c.height = 176; var x = c.getContext('2d'), col = '#' + ('000000' + hex.toString(16)).slice(-6);
      x.fillStyle = 'rgba(6,8,26,.78)'; x.strokeStyle = col; x.lineWidth = 4; x.shadowColor = col; x.shadowBlur = 18;
      x.beginPath(); if (x.roundRect) x.roundRect(10, 10, 748, 156, 30); else x.rect(10, 10, 748, 156); x.fill(); x.stroke(); x.shadowBlur = 0;
      x.fillStyle = '#fff'; x.font = '700 50px Syne, Outfit, system-ui, sans-serif'; x.textBaseline = 'middle';
      var nm = name; while (x.measureText(nm).width > 690 && nm.length > 8) nm = nm.slice(0, -2); if (nm !== name) nm += '…';
      x.fillText(nm, 38, 62); x.fillStyle = col; x.font = '700 46px Syne, Outfit, system-ui, sans-serif'; x.fillText(val, 38, 124);
      var t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
    }
    function elevLabel(ft) { // meters always carry feet right after them
      var u = state.unit;
      if (u === 'm') return num(ft * 0.3048, 0) + ' m (' + num(ft, 0) + ' ft)';
      return altStr(ft, u) + ' ' + u;
    }
    function rebuildMarkers() {
      var k, kids = ringGroup.children.slice(); kids.forEach(function (o) { ringGroup.remove(o); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } if (o.geometry) o.geometry.dispose(); });
      var all = [], seen = {};
      PICK.forEach(function (re) { MARKS.forEach(function (m) { if (re.test(m[1]) && !seen[m[1]]) { seen[m[1]] = 1; all.push({ ft: m[0], n: m[1], y: yOf(m[0]), line: /the line$/.test(m[1]) }); } }); });
      all.sort(function (a, b) { return a.line ? -1 : (b.line ? 1 : 0); });
      picks = [];
      all.forEach(function (m) { var ok = true; picks.forEach(function (p) { if (Math.abs(p.y - m.y) < 1.5) ok = false; }); if (ok) picks.push(m); });
      picks.sort(function (a, b) { return a.y - b.y; });
      picks.forEach(function (m, idx) {
        var hex = m.line ? 0xffe3a1 : (m.ft < 0 ? 0x7dffe1 : (m.ft === 0 ? 0xffffff : (idx % 2 ? 0xff6a3d : 0xffc56b)));
        var ringOp = m.line ? .95 : .55;
        var ring = new T.Mesh(new T.TorusGeometry(46, m.line ? .13 : .06, 6, 220), new T.MeshBasicMaterial({ color: hex, transparent: true, opacity: ringOp, blending: T.AdditiveBlending, depthWrite: false }));
        ring.userData.baseOp = ringOp; ring.rotation.x = Math.PI / 2; ring.position.y = m.y; ringGroup.add(ring);
        var sp = new T.Sprite(new T.SpriteMaterial({ map: labelTex(m.n.replace(/^The /, ''), elevLabel(m.ft), hex), transparent: true, depthWrite: false, depthTest: false }));
        sp.scale.set(13, 3, 1); sp.renderOrder = 8; sp.userData = { y: m.y, off: .3 + .3 * (idx % 2) }; ringGroup.add(sp);
      });
      if (spineEl) {
        spineEl.innerHTML = '';
        var yMin = yOf(MAX_DOWN), yMax = YMAX, lastY = -99;
        var ticks = picks.slice().sort(function (a, b) { return b.y - a.y; }), lastPct = -99;
        var SHORT = [[/the line$/, 'THE LINE'], [/^Sea level/, 'Sea level'], [/Denver/, 'Denver'], [/Everest/, 'Everest'], [/Tayanroken/, 'Tayanroken'], [/airliner/i, 'Airliner'], [/Armstrong/, 'Armstrong'], [/stratosphere/, 'Stratosphere'], [/62 miles/, '62 miles up'], [/Challenger/, 'Challenger'], [/Titanic/, 'Titanic']];
        ticks.forEach(function (m) {
          var d = document.createElement('div'); d.className = 'tk' + (m.line ? ' gold' : '');
          var pct = (1 - (m.y - yMin) / (yMax - yMin)) * 100; d.style.top = pct + '%';
          var short = m.n; SHORT.forEach(function (s) { if (s[0].test(m.n)) short = s[1]; });
          var show = pct - lastPct >= 4.2 || m.line; if (show) lastPct = pct;
          d.innerHTML = (show ? '<span>' + esc(short) + '</span>' : '') + '<b></b>';
          spineEl.appendChild(d);
        });
        var yd = document.createElement('div'); yd.className = 'you'; yd.id = 'spineYou'; spineEl.appendChild(yd);
      }
      builtMarks = PLANET + '|' + state.unit;
    }
    var builtMarks = '';

    /* ---- per-planet and per-altitude look ---- */
    var PAL = {
      earth: { low: 0x3a2418, mid: 0xc4512a, high: 0xffe0b0, line: 0xffe3a1, deep: 0x071820, d2: 0x0e4e5c, d3: 0x7dffe1 },
      gaia: { low: 0x1c3324, mid: 0x7dffa0, high: 0xf4f0c8, line: 0xe8ff8a, deep: 0x041610, d2: 0x0c6a48, d3: 0xd6ff6a }
    };
    var lastPlanet = '';
    function setPlanetLook() {
      var p = PAL[PLANET] || PAL.earth, top = yOf(PLANET === 'gaia' ? 57444 : 32641), bot = yOf(MAX_DOWN);
      landU.cLow.value.setHex(p.low); landU.cMid.value.setHex(p.mid); landU.cHigh.value.setHex(p.high); landU.cLine.value.setHex(p.line);
      floorU.cLow.value.setHex(p.deep); floorU.cMid.value.setHex(p.d2); floorU.cHigh.value.setHex(p.d3);
      waterU.cA.value.setHex(PLANET === 'gaia' ? 0x3dcaa0 : 0x1488a0);
      if (PLANET === 'gaia') {
        globeU.cSea.value.setHex(0x147a62); globeU.cLand.value.setHex(0x6e8a38); globeU.cLimb.value.setHex(0xc6ff8a);
        limbU.cLimb.value.setHex(0xd4ff9a);
      } else {
        globeU.cSea.value.setHex(0x17648e); globeU.cLand.value.setHex(0x8a5a34); globeU.cLimb.value.setHex(0x9fd4ff);
        limbU.cLimb.value.setHex(0xb7e6ff);
      }
      buildTerrain(top, bot);
      landU.uLineY.value = yOf(LINE_FT);
      lastPlanet = PLANET;
    }

    function lerp3(a, b, f) { return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
    function setRGB(col, a) { col.setRGB(a[0] / 255, a[1] / 255, a[2] / 255); }
    var cr = 0;
    function smooth(x, a, c) { var t = (x - a) / (c - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
    function ramp(b, stops) {
      var i = 0;
      while (i < stops.length - 2 && b > stops[i + 1][0]) i++;
      var a = stops[i], c = stops[i + 1], t = (b - a[0]) / ((c[0] - a[0]) || 1);
      return lerp3(a[1], c[1], t < 0 ? 0 : t > 1 ? 1 : t);
    }
    var ZEN_E = [[0, [92, 168, 242]], [1, [22, 48, 138]], [2, [8, 12, 56]], [3, [2, 3, 16]], [4, [0, 0, 3]]];
    var HOR_E = [[0, [198, 226, 255]], [1, [96, 120, 196]], [2, [42, 32, 96]], [3, [14, 16, 46]], [4, [3, 4, 12]]];
    var ZEN_G = [[0, [46, 186, 168]], [1, [12, 78, 96]], [2, [6, 22, 44]], [3, [2, 8, 18]], [4, [0, 2, 6]]];
    var HOR_G = [[0, [186, 240, 214]], [1, [70, 150, 120]], [2, [24, 60, 48]], [3, [10, 28, 24]], [4, [2, 8, 8]]];
    function look(ft) {
      var z = ft * 0.3048, gaia = PLANET === 'gaia', below = ft < 0;
      var b = 0;
      if (!below) {
        b = smooth(ft, 6000, 36000) + smooth(ft, 36000, 90000) + smooth(ft, 90000, 170000) + smooth(ft, 170000, 310000);
        var zen = ramp(b, gaia ? ZEN_G : ZEN_E), hor = ramp(b, gaia ? HOR_G : HOR_E);
        setRGB(domeU.cZen.value, zen); setRGB(domeU.cHor.value, hor); setRGB(domeU.cNad.value, lerp3([1, 1, 4], hor, Math.max(0, .28 - b * .07)));
        domeU.uStar.value = smooth(b, 0.85, 2.6);
        domeU.uSun.value = 1;
        domeU.uCloud.value = (1 - smooth(ft, 4000, 42000)) * (gaia ? .8 : 1);
        setRGB(U.cFog.value, lerp3(gaia ? [8, 18, 16] : [8, 10, 22], hor, Math.max(0, .85 - b * .22)));
        U.fogK.value = 0.000055 * (1 - smooth(ft, 20000, 120000)) + 0.000012;
        waterU.uAlpha.value = 0.55 * (1 - smooth(ft, 8000, 52000));
        floorU.uLineOn.value = 0;
        var gA = smooth(ft, 14000, 72000);
        globeU.uAlpha.value = gA;
        limbU.uAlpha.value = smooth(ft, 20000, 90000);
        var cy = yOf(Math.max(ft, 0));
        function deck(h, fade0, fade1, peak) {
          var d = cy - h, through = Math.exp(-d * d / 20);
          return Math.max(0, peak * (1 - smooth(ft, fade0, fade1)) * (0.2 + 0.8 * (1 - through)));
        }
        cloudLo.material.uniforms.uAlpha.value = deck(6.4, 4000, 28000, 0.82);
        cloudHi.material.uniforms.uAlpha.value = deck(11.2, 18000, 62000, 0.55);
        var vis = 1 - smooth(ft, 50000, 200000);
        landU.uVis.value = Math.max(0.2, vis);
        floorU.uVis.value = ft < 0 ? 1 : Math.max(0, 1 - smooth(ft, 20000, 90000));
        var foot = 0.28 + 0.72 * vis;
        land.scale.set(foot, 1, foot);
        var space = smooth(ft, 40000, 200000);
        motes.material.opacity = 0.28 + 0.45 * (1 - space);
        motes.material.size = 0.07 + space * 0.2;
        motes.material.color.setHex(space > 0.55 ? 0xffffff : (gaia ? 0xe7ffb0 : 0xffe0c0));
      } else {
        var dm = -z, L = .85 * Math.exp(-dm / 40) + .15 * Math.exp(-dm / 260), w = gaia ? [58, 216, 206] : [64, 204, 230];
        var top = lerp3([0, 3, 10], w, Math.pow(L, .55)), bot = lerp3([0, 1, 6], [8, 60, 110], Math.pow(L, .5));
        setRGB(domeU.cZen.value, top); setRGB(domeU.cHor.value, lerp3(top, bot, .35)); setRGB(domeU.cNad.value, bot);
        domeU.uStar.value = 0; domeU.uSun.value = clamp01(L * 1.5) * .3; domeU.uCloud.value = 0;
        setRGB(U.cFog.value, lerp3(top, bot, .3));
        var far = 42 + 230 * Math.pow(L, .6); U.fogK.value = 1.8 / (far * far);
        waterU.uAlpha.value = .45; motes.material.opacity = .85; motes.material.size = .09;
        globeU.uAlpha.value = 0; limbU.uAlpha.value = 0;
        cloudLo.material.uniforms.uAlpha.value = 0; cloudHi.material.uniforms.uAlpha.value = 0;
        motes.material.color.setHex(gaia ? 0xb8fff0 : 0xb8fff4);
      }
      try {
        look.n = (look.n || 0) + 1;
        var zenC = domeU.cZen.value, horC = domeU.cHor.value;
        document.documentElement.style.setProperty('--sky', horC.getStyle());
        document.documentElement.style.setProperty('--zen', zenC.getStyle());
        window.__skyTop = zenC.getStyle();
        if (look.n % 12 === 0) {
          var meta = document.getElementById('themeColor');
          if (meta) meta.setAttribute('content', zenC.getStyle());
        }
      } catch (err) {}
    }

    var PRv = { max: Math.min(window.devicePixelRatio || 1, 1.75), cur: 0 }; PRv.cur = PRv.max;
    /* ---- camera and loop ---- */
    var S = { yc: 0, ft: 0, rc: 40, pit: 0.06, az: .7, azV: 0, pOff: 0, auto: !reduce, drag: null, last: 0, w: 0, h: 0, vis: true, lastUnit: '', lastAltTxt: '' };
    function resize() { var r = host.getBoundingClientRect(), w = Math.max(2, r.width | 0), h = Math.max(2, r.height | 0); if (w === S.w && h === S.h) return; S.w = w; S.h = h;
      R.setPixelRatio(PRv.cur); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 70 : 58; cam.updateProjectionMatrix(); }
    if (window.ResizeObserver) new ResizeObserver(resize).observe(host); window.addEventListener('resize', resize); resize();
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { S.vis = es[0].isIntersecting; }).observe(host);

    cvs.addEventListener('pointerdown', function (e) { S.drag = { x: e.clientX, y: e.clientY }; S.azV = 0; try { cvs.setPointerCapture(e.pointerId); } catch (x) {} });
    cvs.addEventListener('pointermove', function (e) { if (!S.drag) return; var dx = e.clientX - S.drag.x, dy = e.clientY - S.drag.y; S.drag.x = e.clientX; S.drag.y = e.clientY;
      S.az -= dx * .006; S.azV = -dx * .0009; S.pOff = Math.max(-.6, Math.min(.6, S.pOff + dy * .003)); });
    var endD = function () { S.drag = null; }; cvs.addEventListener('pointerup', endD); cvs.addEventListener('pointercancel', endD);
    cvs.addEventListener('dblclick', function () { S.az = .7; S.pOff = 0; });
    var bAuto = $('glAuto'), bReset = $('glReset');
    if (bAuto) bAuto.addEventListener('click', function () { S.auto = !S.auto; bAuto.setAttribute('aria-pressed', String(S.auto)); });
    if (bReset) bReset.addEventListener('click', function () { S.az = .7; S.pOff = 0; });
    if (bAuto) bAuto.setAttribute('aria-pressed', String(S.auto));
    cvs.addEventListener('webglcontextlost', function (e) { e.preventDefault(); document.body.classList.remove('has-gl'); document.body.classList.add('no-gl'); draw = _draw2d; });


    /* ---- post: fake bloom, film grain, adaptive resolution ---- */
    var bc = document.createElement('canvas'), gc = document.createElement('canvas'), bx = bc.getContext('2d'), gx = gc.getContext('2d'), gimg, pf = 0, ema = 16;
    bc.id = 'glb'; gc.id = 'glg'; bc.width = 192; bc.height = 108; gc.width = 480; gc.height = 270;
    bc.setAttribute('aria-hidden', 'true'); gc.setAttribute('aria-hidden', 'true');
    host.insertBefore(gc, cvs.nextSibling); host.insertBefore(bc, cvs.nextSibling);
    gimg = gx.createImageData(480, 270);
    function grain() { var d = gimg.data, i, v; for (i = 0; i < d.length; i += 4) { v = Math.random() * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } gx.putImageData(gimg, 0, 0); }
    grain();
    function post(dt) {
      pf++; ema += (dt * 1000 - ema) * .06;
      if (pf % 30 === 0) {
        if (ema > 26 && PRv.cur > .6) { PRv.cur = Math.max(.6, PRv.cur - .25); S.w = 0; resize(); }
        else if (ema < 15 && PRv.cur < PRv.max) { PRv.cur = Math.min(PRv.max, PRv.cur + .25); S.w = 0; resize(); }
      }
      if (pf % 10 === 0) { try { bx.drawImage(cvs, 0, 0, 192, 108); } catch (e) {} }
      if (!reduce && pf % 4 === 0) grain();
    }
    var nxAlt = $('nxAlt');
    function frame(t) {
      requestAnimationFrame(frame);
      if (!S.vis || document.hidden) return;
      var dt = Math.min(.05, (t - S.last) / 1000 || .016); S.last = t; U.time.value = t / 1000;
      if (lastPlanet !== PLANET) { setPlanetLook(); builtMarks = ''; }
      if (builtMarks !== PLANET + '|' + state.unit) rebuildMarkers();
      var goal = SB.alt;
      var ease = reduce ? 1 : (1 - Math.exp(-dt * 2.6));
      S.ft += (goal - S.ft) * ease;
      if (Math.abs(goal - S.ft) < .4) S.ft = goal;
      var ft = S.ft, ty = yOf(ft);
      S.yc += (ty - S.yc) * (reduce ? 1 : (1 - Math.exp(-dt * 2.8)));
      if (S.auto && !S.drag && !reduce) S.az += dt * .045;
      S.az += S.azV; S.azV *= .94;
      look(ft);
      var b = 0;
      if (ft > 0) b = smooth(ft, 6000, 36000) + smooth(ft, 36000, 90000) + smooth(ft, 90000, 170000) + smooth(ft, 170000, 310000);
      var RcT = ft < 0 ? 34 : (78 + Math.pow(Math.max(b, 0), 1.05) * 70);
      var pitT = (ft < 0 ? -0.38 : (0.02 - b * 0.18)) + S.pOff;
      S.rc += (RcT - S.rc) * (reduce ? 1 : (1 - Math.exp(-dt * 2.1)));
      S.pit += (pitT - S.pit) * (reduce ? 1 : (1 - Math.exp(-dt * 2.1)));
      var lift = ft < 0 ? 1.4 : (6 + b * 2);
      var Rc = S.rc, pitch = S.pit;
      var cx = Math.cos(S.az) * Rc, cz = Math.sin(S.az) * Rc, cy = S.yc + lift;
      cam.position.set(cx, cy, cz);
      var lookDist = 18 + b * 10;
      cam.lookAt(cx - Math.cos(S.az) * Math.cos(pitch) * lookDist, cy + Math.sin(pitch) * lookDist, cz - Math.sin(S.az) * Math.cos(pitch) * lookDist);
      dome.position.copy(cam.position);
      water.position.set(0, 0, 0);
      var gaia = PLANET === 'gaia';
      you.position.set(0, S.yc, 0); halo.position.copy(you.position); halo.scale.setScalar(4.2 + .6 * Math.sin(t / 380));
      var hy = Math.abs(S.yc) + .001; beam.scale.set(1, hy, 1); beam.position.set(0, S.yc / 2, 0); axis.scale.set(1, YMAX * 2.3, 1); axis.position.set(0, 0, 0);
      beamM.color.setHex(S.yc < 0 ? 0x7dffe1 : (gaia ? 0xd6ff6a : 0xff6a3d));
      // labels hug the side of the view
      var ch = ringGroup.children, k, o;
      var tanH = Math.tan(cam.fov * Math.PI / 360);
      var labelFade = ft < 40000 ? 1 : Math.max(0, 1 - (ft - 40000) / 90000);
      var labelScale = 1 / (1 + Math.max(0, b) * 1.1);
      for (k = 0; k < ch.length; k++) { o = ch[k];
        if (!o.isSprite && o.userData && o.userData.baseOp != null) o.material.opacity = o.userData.baseOp * labelFade;
        if (o.isSprite) { var a = S.az - o.userData.off; o.position.set(Math.cos(a) * 46, o.userData.y + 1.1, Math.sin(a) * 46);
          var dd = o.position.distanceTo(cam.position), hh = dd * 2 * tanH * (S.w < S.h ? .034 : .042) * labelScale; o.scale.set(hh * 4.36, hh, 1); o.material.opacity = labelFade; } }
      // motes drift around the camera
      var pa = mg.attributes.position, below = ft < 0, sp = below ? .8 : -1.1, j, py;
      for (j = 0; j < MN; j++) { py = pa.getY(j) + mv[j] * sp * dt * (reduce ? 0 : 1); if (py > 30) py -= 60; if (py < -30) py += 60; pa.setY(j, py); }
      pa.needsUpdate = true; motes.position.set(cam.position.x * .35, S.yc, cam.position.z * .35);
      // spine and nav
      var yd = $('spineYou');
      if (yd) { var yMin = yOf(MAX_DOWN); yd.style.top = (1 - (ty - yMin) / (YMAX - yMin)) * 100 + '%'; }
      if (nxAlt) { var tx = altStr(SB.alt, state.unit) + ' ' + state.unit; if (tx !== S.lastAltTxt) { S.lastAltTxt = tx; nxAlt.textContent = tx; } }
      R.render(scene, cam); post(dt);
    }
    setPlanetLook(); look(SB.alt); S.ft = SB.alt; S.yc = yOf(SB.alt); rebuildMarkers();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { builtMarks = ''; });
    requestAnimationFrame(frame);
    window.__neon = { S: S, R: R, scene: scene };
  })();

  /* =====================================================================
     NEON CONVERTER: feet, meters, miles, kilometers (plus yards and nautical miles), any pair,
     live, with famous altitudes to load and a button to fly the sandbox there.
     ===================================================================== */
  (function neonConvert() {
    var root = $('cvIn'); if (!root) return;
    var M = { ft: 0.3048, m: 1, mi: 1609.344, km: 1000, yd: 0.9144, nmi: 1852 };
    var NAME = { ft: 'Feet', m: 'Meters', mi: 'Miles', km: 'Kilometers', yd: 'Yards', nmi: 'Nautical miles' };
    var ORDER = ['ft', 'm', 'mi', 'km', 'yd', 'nmi'];
    var PAIRS = [['ft', 'm'], ['m', 'ft'], ['ft', 'mi'], ['mi', 'ft'], ['ft', 'km'], ['km', 'ft'], ['m', 'km'], ['km', 'm'], ['m', 'mi'], ['mi', 'm'], ['km', 'mi'], ['mi', 'km']];
    var EARTH_LINE_FT = 15840;
    var cv = { from: 'ft', to: 'm', name: '' };
    var inEl = $('cvIn'), msgEl = $('cvMsg');

    function fmt(v) {
      if (!isFinite(v)) return '—';
      var r = Math.round(v); if (r === 0) r = 0;
      return r.toLocaleString('en-US');
    }
    function whole(v) { return Math.round(v).toLocaleString('en-US'); }
    function parseIn(raw) {
      var s = String(raw).trim().toLowerCase().replace(/[,\s_]/g, '').replace(/−/g, '-');
      var m = s.match(/(nauticalmiles|nauticalmile|nmi|kilometers|kilometres|kilometer|km|miles|mile|mi|meters|metres|meter|metre|feet|foot|ft|yards|yard|yd|m)$/);
      var unit = null;
      if (m) {
        var w = m[1]; s = s.slice(0, s.length - w.length);
        unit = /^naut|^nmi/.test(w) ? 'nmi' : /^kilo|^km/.test(w) ? 'km' : /^mi/.test(w) ? 'mi' : /^met|^m$/.test(w) ? 'm' : /^f/.test(w) ? 'ft' : /^y/.test(w) ? 'yd' : null;
      }
      if (!/^-?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/.test(s)) return { v: NaN, unit: unit };
      return { v: parseFloat(s), unit: unit };
    }
    function nameFor(ft) { // a famous height this close to the value, if there is one
      var all = WORLDS.earth.MARKS, i; for (i = 0; i < all.length; i++) if (Math.abs(all[i][0] - ft) < 1) return all[i][1];
      return '';
    }
    function outU(mv, u) { return fmt(mv / M[u]) + ' ' + u + (u === 'm' ? ' (' + whole(mv / 0.3048) + ' ft)' : ''); }
    function ftNote(m) { return whole(m) + ' m (' + whole(m / 0.3048) + ' ft)'; }

    function render() {
      var p = parseIn(inEl.value), v = p.v;
      document.querySelectorAll('#cvFrom button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-u') === cv.from)); });
      document.querySelectorAll('#cvTo button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-u') === cv.to)); });
      document.querySelectorAll('#cvPairs button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-f') === cv.from && b.getAttribute('data-t') === cv.to)); });
      if (!isFinite(v)) {
        $('cvRes').innerHTML = '—'; $('cvEq').textContent = 'Type a number, like 29032 or 8848 m.'; $('cvTiles').innerHTML = ''; $('cvFacts').innerHTML = ''; $('cvFly').disabled = true; return;
      }
      $('cvFly').disabled = false;
      var m = v * M[cv.from], ft = m / 0.3048, out = m / M[cv.to];
      $('cvRes').innerHTML = esc(fmt(out)) + '<i>' + cv.to + '</i>';
      var eq = fmt(v) + ' ' + cv.from + ' = ' + fmt(out) + ' ' + cv.to;
      if (cv.to === 'm' || cv.from === 'm') eq += '  ·  ' + ftNote(m);
      $('cvEq').textContent = eq;
      $('cvTiles').innerHTML = ORDER.map(function (u) {
        return '<button type="button" class="cvx-tile' + (u === cv.from ? ' is-from' : '') + '" data-tile="' + u + '" aria-pressed="' + (u === cv.to) + '"><span>' + NAME[u] + '</span><b>' + esc(fmt(m / M[u])) + ' ' + u + '</b></button>';
      }).join('');
      var dft = ft - EARTH_LINE_FT, dTo = Math.abs(dft) * 0.3048 / M[cv.to];
      var facts = '';
      facts += '<div class="cvx-fact hot"><span>Against the Summitbrook line (3 miles)</span><b>' + (Math.abs(dft) < 0.5 ? 'Right on it' : esc(outU(Math.abs(dft) * 0.3048, cv.to) + (dft > 0 ? ' above' : ' below'))) + '</b></div>';
      if (m >= 0) facts += '<div class="cvx-fact"><span>Same height measured from Gaia’s sea</span><b>' + esc(outU(m + 7560, cv.to)) + '</b></div>';
      else facts += '<div class="cvx-fact"><span>Below the sea on Gaia</span><b>Open the Earth ↔ Gaia tab in Convert</b></div>';
      var nm = nameFor(ft); if (nm) facts += '<div class="cvx-fact"><span>That is</span><b>' + esc(nm) + '</b></div>';
      if (ft > MAX_UP || ft < -35876) facts += '<div class="cvx-fact"><span>Sandbox</span><b>Past the sandbox, which stops at ' + (ft > 0 ? '62 miles up' : 'the Challenger Deep') + '</b></div>';
      $('cvFacts').innerHTML = facts;
      document.querySelectorAll('#cvPre button').forEach(function (b) { b.setAttribute('aria-pressed', String(Math.abs(+b.getAttribute('data-ft') - ft) < 0.6)); });
    }
    function setUnitFrom(u, keepValue) {
      var p = parseIn(inEl.value);
      if (!keepValue && isFinite(p.v)) { var m = p.v * M[cv.from]; inEl.value = trimNum(m / M[u]); }
      cv.from = u; if (cv.to === u) cv.to = u === 'ft' ? 'm' : 'ft';
    }
    function trimNum(x) { return String(Math.round(x)); }

    // build static bits
    var uh = ORDER.map(function (u) { return '<button type="button" data-u="' + u + '" aria-pressed="false">' + u + '</button>'; }).join('');
    $('cvFrom').innerHTML = uh; $('cvTo').innerHTML = uh;
    $('cvPairs').innerHTML = PAIRS.map(function (q) { return '<button type="button" data-f="' + q[0] + '" data-t="' + q[1] + '" aria-pressed="false">' + q[0] + ' → ' + q[1] + '</button>'; }).join('');
    var EXTRA = [['Denver', 5280], ['Burj Khalifa tip', 2717], ['La Rinconada, Peru', 16732], ['Kilimanjaro', 19341], ['Denali', 20310], ['K2', 28251], ['Concorde cruise', 60000], ['Kittinger jump', 102800]];
    var seen = {}, pre = [];
    WORLDS.earth.PRESETS.concat(EXTRA).forEach(function (q) { if (!seen[q[0]]) { seen[q[0]] = 1; pre.push(q); } });
    function preHTML() {
      return pre.map(function (q) {
        var ft = q[1], small = cv.from === 'm' ? ftNote(ft * 0.3048) : fmt(ft * 0.3048 / M[cv.from]) + ' ' + cv.from;
        return '<li><button type="button" data-ft="' + ft + '" data-name="' + esc(q[0]) + '" aria-pressed="false">' + esc(q[0]) + '<small>' + esc(small) + '</small></button></li>';
      }).join('');
    }
    function drawPre() { $('cvPre').innerHTML = preHTML(); }

    inEl.addEventListener('input', function () { var p = parseIn(inEl.value); if (p.unit && p.unit !== cv.from) { cv.from = p.unit; if (cv.to === p.unit) cv.to = p.unit === 'ft' ? 'm' : 'ft'; } cv.name = ''; render(); });
    inEl.addEventListener('keydown', function (e) { if (e.key === 'Enter') inEl.blur(); });
    $('cvFrom').addEventListener('click', function (e) { var b = e.target.closest('[data-u]'); if (!b) return; setUnitFrom(b.getAttribute('data-u'), true); drawPre(); render(); });
    $('cvTo').addEventListener('click', function (e) { var b = e.target.closest('[data-u]'); if (!b) return; var u = b.getAttribute('data-u'); if (u === cv.from) { cv.from = cv.to; } cv.to = u; drawPre(); render(); });
    $('cvTiles').addEventListener('click', function (e) { var b = e.target.closest('[data-tile]'); if (!b) return; var u = b.getAttribute('data-tile'); if (u !== cv.from) { cv.to = u; render(); } });
    $('cvPairs').addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (!b) return; cv.from = b.getAttribute('data-f'); cv.to = b.getAttribute('data-t'); drawPre(); render(); });
    $('cvSwap').addEventListener('click', function () {
      var p = parseIn(inEl.value), t = cv.from; if (isFinite(p.v)) inEl.value = trimNum(p.v * M[cv.from] / M[cv.to]);
      cv.from = cv.to; cv.to = t; drawPre(); render();
    });
    $('cvPre').addEventListener('click', function (e) {
      var b = e.target.closest('[data-ft]'); if (!b) return; var ft = +b.getAttribute('data-ft'); cv.name = b.getAttribute('data-name');
      inEl.value = trimNum(ft * 0.3048 / M[cv.from]); render();
    });
    $('cvFly').addEventListener('click', function () {
      var p = parseIn(inEl.value); if (!isFinite(p.v)) return; var ft = p.v * M[cv.from] / 0.3048;
      if (PLANET !== 'earth') setPlanet('earth', false);
      var s = $('sandbox'); if (s) s.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      window.setTimeout(function () { flyTo(ft, cv.name || ''); }, reduce ? 0 : 450);
    });
    $('cvCopy').addEventListener('click', function () {
      var txt = $('cvEq').textContent.split('  ·  ')[0], done = function (ok) { msgEl.style.color = ok ? '#ffc56b' : '#ff4d6a'; msgEl.textContent = ok ? 'Copied: ' + txt : 'Could not copy here, so select the number and copy it.'; };
      try { navigator.clipboard.writeText(txt).then(function () { done(true); }, function () { done(false); }); } catch (err) { done(false); }
    });
    drawPre(); render();
  })();

  /* =====================================================================
     NEON SOUND: a small synth for every interaction. It rides on the page's own audio graph
     (AU, sndGraph, TK.snd) so the volume, EQ and limiter in Look & Sound still apply.
     ===================================================================== */
  (function neonSound() {
    var _beep = beep, FLAG = 'stratos-snd-v1', bus = null, rvIn = null, nbuf = null, wind = null;
    try { if (!localStorage.getItem(FLAG)) { localStorage.setItem(FLAG, '1'); TK.snd.on = true; TK.snd.limit = true; tkSave(); } } catch (e) {}

    var armed = false; ['pointerdown', 'keydown', 'touchend', 'click'].forEach(function (n) { document.addEventListener(n, function () { armed = true; }, true); });
    function ready() {
      if (!armed || !TK.snd.on || TK.snd.vol <= 0 || document.hidden) return null;
      var c = sndGraph(); if (!c) return null;
      if (c.state === 'suspended') c.resume();
      if (!bus) build(c);
      return c;
    }
    function build(c) {
      bus = c.createGain(); bus.gain.value = 1; bus.connect(AU.master);
      var len = (c.sampleRate * 1.7) | 0, ir = c.createBuffer(2, len, c.sampleRate), ch, d, i;
      for (ch = 0; ch < 2; ch++) { d = ir.getChannelData(ch); for (i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8); }
      var cv = c.createConvolver(); cv.buffer = ir; rvIn = c.createGain(); rvIn.gain.value = 1;
      var rg = c.createGain(); rg.gain.value = .32; rvIn.connect(cv); cv.connect(rg); rg.connect(AU.master);
      var nl = c.sampleRate * 2; nbuf = c.createBuffer(1, nl, c.sampleRate); d = nbuf.getChannelData(0); for (i = 0; i < nl; i++) d[i] = Math.random() * 2 - 1;
    }
    function out(c, node, wet, t, end) {
      node.connect(bus);
      if (wet) { var s = c.createGain(); s.gain.value = wet; node.connect(s); s.connect(rvIn); }
    }
    /* o: type f f2 t a d v wet lp det */
    function tone(c, o) {
      var t = c.currentTime + (o.t || 0) + .005, a = o.a || .004, d = o.d || .2, v = o.v || .2, i, n = o.det ? 2 : 1, g = c.createGain(), last = g;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d);
      if (o.lp) { var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(o.lp, t); lp.frequency.exponentialRampToValueAtTime(Math.max(80, o.lp * .25), t + a + d); g.connect(lp); last = lp; }
      for (i = 0; i < n; i++) {
        var os = c.createOscillator(); os.type = o.type || 'sine';
        os.frequency.setValueAtTime(o.f, t); if (o.f2) os.frequency.exponentialRampToValueAtTime(o.f2, t + a + d);
        if (i) os.detune.value = o.det; os.connect(g); os.start(t); os.stop(t + a + d + .05);
      }
      out(c, last, o.wet, t);
    }
    /* o: t a d v type f f2 q wet */
    function noise(c, o) {
      var t = c.currentTime + (o.t || 0) + .005, a = o.a || .003, d = o.d || .1, v = o.v || .2, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = nbuf; s.loop = true; f.type = o.type || 'bandpass'; f.Q.value = o.q || 1;
      f.frequency.setValueAtTime(o.f || 2000, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + a + d);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d);
      s.connect(f); f.connect(g); out(c, g, o.wet, t); s.start(t, Math.random()); s.stop(t + a + d + .05);
    }
    function lift() { return Math.max(0, Math.min(1, (SB.alt + 36000) / 400000)); }
    var PENT = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    function nf(base, st) { return base * Math.pow(2, st / 12); }
    var lastKind = {}, now = function () { return performance.now(); };
    function gate(k, ms) { var t = now(); if (lastKind[k] && t - lastKind[k] < ms) return false; lastKind[k] = t; return true; }

    var K = {
      tick: function (c) { var r = 1 + Math.random() * .06; tone(c, { type: 'sine', f: 1900 * r, f2: 760, d: .05, v: .26 }); noise(c, { type: 'highpass', f: 5200, d: .018, v: .18 }); tone(c, { type: 'triangle', f: 240, f2: 120, d: .07, v: .16 }); },
      hover: function (c) { tone(c, { type: 'sine', f: 3100, d: .03, v: .045 }); },
      key: function (c) { noise(c, { f: 3200, q: 3, d: .022, v: .26 }); tone(c, { type: 'triangle', f: 640 + Math.random() * 260, f2: 300, d: .05, v: .13 }); },
      slide: function (c, p) { var st = PENT[Math.round((p || 0) * (PENT.length - 1))]; tone(c, { type: 'sine', f: nf(440, st), d: .09, v: .12, wet: .25 }); },
      swap: function (c) {
        tone(c, { type: 'sawtooth', f: 240, f2: 820, a: .01, d: .13, v: .13, lp: 2600 }); noise(c, { f: 900, f2: 5200, q: .8, d: .16, v: .16 });
        tone(c, { type: 'sine', f: 1240, t: .1, d: .2, v: .13, wet: .5 }); tone(c, { type: 'sine', f: 1865, t: .15, d: .22, v: .08, wet: .6 });
      },
      copy: function (c) { tone(c, { type: 'sine', f: 1568, d: .06, v: .16 }); tone(c, { type: 'sine', f: 2349, t: .06, d: .12, v: .14, wet: .4 }); },
      chime: function (c, seed) {
        var root = 392 * Math.pow(2, ((seed | 0) % 5) / 12), set = [0, 4, 7, 12, 16], i;
        for (i = 0; i < set.length; i++) { var f = nf(root, set[i]); tone(c, { type: 'triangle', f: f, t: i * .052, a: .006, d: .5, v: .13, det: 7, wet: .55, lp: 5200 }); }
        tone(c, { type: 'sine', f: nf(root, 24), t: .26, d: .7, v: .08, wet: .9 }); noise(c, { type: 'highpass', f: 6500, f2: 9000, d: .3, v: .05, wet: .6 });
      },
      open: function (c) { tone(c, { type: 'triangle', f: 520, f2: 780, a: .01, d: .14, v: .15, wet: .3 }); tone(c, { type: 'sine', f: 1040, t: .07, d: .18, v: .1, wet: .5 }); },
      whoosh: function (c, big) {
        var d = .45 + .35 * (big || .5);
        noise(c, { type: 'bandpass', f: 260, f2: 5600, q: 1.1, a: d * .35, d: d * .8, v: .5, wet: .35 });
        tone(c, { type: 'sine', f: 150, f2: 38, a: .01, d: d * 1.1, v: .42 });
        tone(c, { type: 'sawtooth', f: 180, f2: 1500, a: d * .3, d: d * .8, v: .05, lp: 3200, wet: .3 });
      },
      arrive: function (c) {
        tone(c, { type: 'sine', f: 110, f2: 42, a: .004, d: .38, v: .5 }); noise(c, { type: 'lowpass', f: 1200, f2: 200, d: .22, v: .3 });
        tone(c, { type: 'sine', f: 1319, t: .08, d: .9, v: .11, wet: .9 }); tone(c, { type: 'sine', f: 1760, t: .14, d: 1, v: .08, wet: 1 });
      },
      ping: function (c, i) { var f = nf(659, PENT[Math.abs(i | 0) % PENT.length] - 12); tone(c, { type: 'sine', f: f, d: .55, v: .1, wet: .8 }); tone(c, { type: 'triangle', f: f * 2, d: .2, v: .03, wet: .5 }); },
      planet: function (c) {
        noise(c, { type: 'bandpass', f: 120, f2: 4800, q: .9, a: .3, d: .8, v: .5, wet: .6 }); tone(c, { type: 'sine', f: 90, f2: 34, a: .02, d: 1.2, v: .5 });
        [0, 7, 12, 19].forEach(function (s, i) { tone(c, { type: 'triangle', f: nf(262, s), t: .35 + i * .06, a: .01, d: .9, v: .1, det: 9, wet: .9, lp: 4000 }); });
      },
      toggle: function (c, on) { tone(c, { type: 'sine', f: on ? 700 : 900, f2: on ? 1400 : 420, d: .14, v: .2, wet: .3 }); }
    };
    function sfx(k, a) { var c = ready(); if (!c) return; try { K[k](c, a); } catch (e) {} }
    window.__sfx = sfx;

    /* the page's own beep calls get the new sounds; Look & Sound's test button still previews the chosen profile */
    beep = function (kind, force) {
      if (force === true) return _beep(kind, force);
      if (kind === 'open') return sfx('open');
      if (kind === 'planet') return sfx('planet');
      if (kind === 'ok') return sfx('chime', 3);
    };

    /* ---- UI: click, hover, keys, sliders ---- */
    var PICK = 'button,a,[role="button"],summary,label,.cvx-tile,select,input[type="checkbox"],input[type="radio"]';
    var lastType = 'mouse', hoverEl = null;
    document.addEventListener('pointerdown', function (e) {
      lastType = e.pointerType || 'mouse'; if (lastType === 'touch') return;
      var el = e.target.closest ? e.target.closest(PICK) : null; if (!el || el.id === 'glSnd' || el.hasAttribute('data-nosnd')) return;
      uiSnd(el);
    }, true);
    document.addEventListener('click', function (e) {
      if (lastType !== 'touch') { ready(); return; }
      var el = e.target.closest ? e.target.closest(PICK) : null; if (!el || el.id === 'glSnd' || el.hasAttribute('data-nosnd')) return;
      uiSnd(el);
    }, true);
    function uiSnd(el) {
      if (el.id === 'cvSwap') return sfx('swap');
      if (el.id === 'cvCopy') return sfx('copy');
      if (el.id === 'cvFly') return sfx('tick');
      sfx('tick');
    }
    document.addEventListener('pointerover', function (e) {
      if (e.pointerType === 'touch') return; var el = e.target.closest ? e.target.closest('button,a,.cvx-tile') : null;
      if (!el || el === hoverEl) return; hoverEl = el; if (gate('hover', 55)) sfx('hover');
    }, true);
    document.addEventListener('keydown', function (e) {
      var t = e.target; if (!t || !t.tagName) return;
      if ((t.tagName === 'INPUT' && t.type !== 'range') || t.tagName === 'TEXTAREA') { if (e.key.length === 1 || e.key === 'Backspace') { if (gate('key', 28)) sfx('key'); } else if (e.key === 'Enter') sfx('chime', 5); }
    }, true);
    document.addEventListener('input', function (e) {
      var t = e.target; if (t && t.type === 'range' && gate('slide', 45)) { var mn = +t.min || 0, mx = +t.max || 1; sfx('slide', ((+t.value) - mn) / Math.max(1e-9, mx - mn)); }
    }, true);

    /* converter: a chime when the result settles */
    var cvR = $('cvRes'), cvT = 0, cvLast = '';
    if (cvR && window.MutationObserver) new MutationObserver(function () {
      clearTimeout(cvT); cvT = setTimeout(function () { var s = cvR.textContent || ''; if (s !== cvLast) { cvLast = s; var n = 0, i; for (i = 0; i < s.length; i++) n += s.charCodeAt(i); sfx('chime', n); } }, 230);
    }).observe(cvR, { childList: true, characterData: true, subtree: true });

    /* flights: whoosh on launch, thump on landing */
    var flying = 0, flyT = 0;
    var _fly = flyTo; flyTo = function (ft, name) {
      var span = Math.abs(Math.max(MAX_DOWN, Math.min(MAX_UP, ft)) - SB.alt);
      var r = _fly.apply(this, arguments);
      if (span > 150) { flying = 1; flyT = now(); sfx('whoosh', Math.min(1, Math.sqrt(span / 120000))); }
      return r;
    };

    /* ---- altitude-reactive wind / water bed, and zone pings ---- */
    var lastAlt = SB.alt, lastT = now(), lastIdx = Math.floor(SB.alt / 5000), pingT = 0;
    function windOn(c) {
      if (wind) return;
      var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = nbuf; s.loop = true; f.type = 'bandpass'; f.Q.value = .7; f.frequency.value = 400; g.gain.value = 0;
      s.connect(f); f.connect(g); g.connect(bus); s.start(); wind = { s: s, f: f, g: g };
    }
    setInterval(function () {
      var t = now(), dt = Math.max(.016, (t - lastT) / 1000), alt = SB.alt, v = Math.abs(alt - lastAlt) / dt; lastAlt = alt; lastT = t;
      var c = ready();
      if (!c) { if (wind) wind.g.gain.setTargetAtTime(0, AU.ctx ? AU.ctx.currentTime : 0, .08); return; }
      windOn(c);
      var nv = Math.min(1, Math.log10(1 + v) / 5.2), below = alt < 0, thin = 1 - lift() * .75;
      var gain = (below ? .05 : .018 * thin) + (below ? .09 : .2 * thin) * nv, fq = below ? 160 + 600 * nv : 260 + 4200 * nv * thin + 400 * thin;
      wind.g.gain.setTargetAtTime(gain * (flying || nv > .15 ? 1 : .6), c.currentTime, .06); wind.f.frequency.setTargetAtTime(fq, c.currentTime, .05);
      if (nv > .25) { var idx = Math.floor(alt / 5000); if (idx !== lastIdx) { lastIdx = idx; if (t - pingT > 95) { pingT = t; sfx('ping', idx); } } } else lastIdx = Math.floor(alt / 5000);
      if (flying && nv < .04 && t - flyT > 250) { flying = 0; sfx('arrive'); }
    }, 60);

    /* ---- visible sound toggle ---- */
    var bs = $('glSnd');
    function paint() { if (bs) { bs.setAttribute('aria-pressed', String(!!TK.snd.on)); bs.textContent = TK.snd.on ? 'Sound on' : 'Sound off'; } }
    if (bs) bs.addEventListener('click', function () {
      TK.snd.on = !TK.snd.on; if (TK.snd.on && TK.snd.vol <= 0) TK.snd.vol = 60; tkSave(); sndLevels(); paint();
      if (TK.snd.on) { sfx('toggle', 1); setTimeout(function () { sfx('chime', 2); }, 120); }
    });
    paint();
    document.addEventListener('visibilitychange', function () { if (document.hidden && wind) wind.g.gain.value = 0; });
  })();

  /* =====================================================================
     WHOLE-NUMBER SWEEP: a last-line guard so that no number on the page ever shows a decimal,
     including text the toolkit builds later (sheets, tiles, lab results).
     ===================================================================== */
  (function wholeSweep() {
    var RX = /(\d[\d,]*)\.(\d+)/g, SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1 };
    function fix(s) {
      s = s.replace(/\b0\.(\d{2})\s?g\b/g, function (m, d) { return (+d) + '% of Earth'; });
      var keep = []; s = s.replace(/(ALT 327K|Parallax|High Noon) 2\.0/g, function (m) { keep.push(m); return '\u0001' + (keep.length - 1) + '\u0002'; });
      s = s.replace(RX, function (m, i, d) { return Math.round(parseFloat(i.replace(/,/g, '') + '.' + d)).toLocaleString('en-US'); });
      return s.replace(/\u0001(\d+)\u0002/g, function (m, k) { return keep[+k]; });
    }
    function sweep(root) {
      var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function (n) { var p = n.parentNode; return p && !SKIP[p.nodeName] && !(p.closest && p.closest('[data-keep]')) && /\d\.\d/.test(n.nodeValue) ? 1 : 2; } }), n, list = [];
      while ((n = w.nextNode())) list.push(n);
      list.forEach(function (t) { var v = fix(t.nodeValue); if (v !== t.nodeValue) t.nodeValue = v; });
    }
    var seen = new WeakSet();
    if (window.MutationObserver) new MutationObserver(function (ms) {
      var roots = [], i, a;
      ms.forEach(function (m) { if (m.type === 'characterData') roots.push(m.target.parentNode || document.body); else for (i = 0; i < m.addedNodes.length; i++) { a = m.addedNodes[i]; roots.push(a.nodeType === 1 ? a : a.parentNode); } });
      roots.forEach(function (r) { if (r && r.isConnected) sweep(r); });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
    sweep(document.body);
  })();

  document.querySelectorAll('[data-go]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); var t = $(a.getAttribute('data-go')); if (t) t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); }); });
})();
