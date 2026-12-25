# Parallax 2.0 and ALT 327K 2.0

Two installable web apps for Earth and Gaia.

- **Parallax 2.0** (`/parallax-2-0/`): a live world clock, with a sandbox for any offset, saved clocks, custom zones and a clock dial on each planet. A directory of about 172,000 places (GeoNames, CC BY 4.0) puts any town on Earth or Gaia on the board, a zone workshop makes zones at any offset, zones that follow a real place, and your own clock-change rules, and the Time Zone Sandbox edits any existing zone (offset, daylight saving), puts countries and towns on other zones, runs what-if scenarios and saves or shares the result as a code.
- **ALT 327K 2.0** (`/alt-327k-2-0/`): an altitude sandbox showing what the air does at any height, and who lives up there. Now a neon 3D flight up and down the line, a converter (feet, meters, miles, kilometers, yards, nautical miles), whole numbers only, and synthesized sounds (with a Sound on/off button).

**Stratos** (`/stratos/`) is the altitude app rebuilt as its own install: the same air, places, layers, converter, labs, and flight up the column, with no clock and no time link. Feet, meters, miles, kilometers, yards, and nautical miles stay whole numbers. Sound is synthesized in the page, with a Sound on/off control. It installs on its own and works offline after the first visit.

Stratos fonts are Syne and Outfit, both under the SIL Open Font License 1.1 (`stratos/fonts/OFL-syne.txt`, `stratos/fonts/OFL-outfit.txt`). The 3D scene uses Three.js r128 (MIT) in `stratos/vendor/`.

The two apps link to each other: every clock in Parallax 2.0 has an Altitude link into ALT 327K 2.0, and every real place in ALT 327K 2.0 has a Local time link into Parallax 2.0. Both now share the Neon Core look, and Parallax 2.0 has a 3D time globe: the planet turning under its sun, with a world-time ring of hours locked to the sun.

**Altitime** (`/duo/`) is both apps in one install: altitude and time in one. Each app runs in its own frame and switching just shows the other one, already loaded and at the same place, so it works the same on every phone, iPhone included, where two separate Home Screen apps cannot open each other.

**3D Peaks** (in ALT 327K 2.0, so in Altitime too) shows the 14 real 8,000 m mountains and the 14 Roken 9,000 m mountains as true-scale 3D models: `alt-327k-2-0/peaks3d.js` plus one height grid per mountain and one ground photo per real mountain in `alt-327k-2-0/peaks/`. Nothing loads until 3D Peaks opens. `#peak=k2` in the address opens one directly. The 8,000 m shapes are Copernicus GLO-30 elevation data under Sentinel-2 satellite photos, with the smoothed-off summits raised to their official heights. Each Roken is its real twin's ground and photo, raised to its canon height (real height + 1,100 m). The files are built by `tools/peaks/` in the altitime repo. Credits: © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; contains modified Copernicus Sentinel data 2022, 2023 and 2025.

Parallax 2.0's time globe draws the Cordilleran Region from the Cordilleran Region map (`cord.json`), with pins where the picked clock and you really are. Places come from that map, the board's own list, the IANA tz `zone.tab`, and GeoNames (`coords.json`, CC BY 4.0, loaded only when a typed town needs it).

The folders are named after the apps. The old `/high-noon/` and `/thin-air/` links redirect to the new ones.

Each app works offline after the first visit. The start page at the root links to them and lists the install steps.

Fonts: Unbounded, Space Grotesk, Barlow and Big Shoulders Display, under the SIL Open Font License 1.1 (see the `OFL` files in each app's `fonts/`). ALT 327K 2.0 also bundles Three.js r128 (MIT) in `vendor/` so the 3D scene works offline.

Map data: the land on Parallax 2.0's time globe (`parallax-2-0/land.json`) is Natural Earth's 1:50m land outlines (public domain), via the world-atlas package. Parallax 2.0 now also bundles Unbounded, Space Grotesk and Three.js r128, the same files as ALT 327K 2.0.

## League apps

**NCL Live** (`/ncl-live/`), **ACL Live** (`/acl-live/`) and **ECCL Live** (`/eccl-live/`) are the GitHub copies of the three league apps: live scores, standings, schedules and stats, installable on a phone's Home Screen like the apps above. Each one has a My Teams section. On a new device it selects every club whose city is Summitbrook, Aspenwood, or Summitcrest. The choice is saved on that device, and a feed update does not clear it. Home Screen alerts follow that same list: the strike-off, every goal with the score, period changes, and the final. Notify me is in the app. The one-time sender setup is in `push/README.md`.

Each page is the same app as its Claude artifact. Scores, finals and standings come from the league's feed branch (`feed-ncl`, `feed-acl`, `feed-eccl`), which the league's Claude session writes at the same moment it updates the artifact, and which only ever holds results already played. The page reads GitHub's API for the branch's newest commit (about once a minute while games are on, every 10 minutes otherwise; GitHub allows 60 such calls an hour per network) and then reads that commit's files, so it is never more than a minute or two behind the artifact. If the hour's calls run out, it falls back to the branch copy, which can be up to 5 minutes behind.

Built by `gh/ghsite.py` and fed by `gh/ghfeed.py` in the league project's files; edit the page there, not here.

**PWCL Live** (`/pwcl-live/`) is the Professional Women's Cleek League: 16 teams, scores, standings by conference (5-4-3-2-1-0 points, P% = PTS / 5×GP), schedule, Halcyon Cup playoffs, team pages and rosters. It runs entirely on its own static files: the whole season sits in `pwcl-live/static/season`, and each game appears when its own clock reaches it. No feed branch, no database. My Teams starts with the Summitbrook Couloir. Notify me works like the other cleek apps (see `push/README.md`).

**Tāhau World Live** (`/world-live/`) is the overseas board: nine leagues, the Apex League, tables, clubs, arenas, and scores. My Clubs is saved on the device. A new install follows the Altavera Monarchs, Eldhavn Firekeepers, Marevento Sirens, Valcœur Regents, Portamar Dragons, Havenmond Stevedores, Planaltão Macaws, Ras Barid Stargazers, and Fātahi Midnight. The whole season sits in `world-live/static/season`, and each match appears when its own clock reaches it. Notify me follows the current My Clubs list: the match, every score, the periods, and the final. Removing a club stops its alerts. The sender is the same one as the other apps; see `push/README.md`.

**MLH Live** (`/mlh-live/`) is Major League Harrow: the 2027 schedule, standings, scores, team badges, scoreboard calculator, playoff bracket, league history, rulebook, and field diagram. My Teams starts with every club whose city is Summitbrook, Aspenwood, or Summitcrest, and the countdown follows the first selected team. The choice is saved on the device. The title game is the Giga Bowl. The winner receives the Kowalczyk Trophy. The league was founded in 1935, and 2027 is the 93rd season. Standings ties use the NFL procedure on a straight win-loss record. Postseason kickoff times and the Giga Bowl venue are TBD, and the bracket stays seeds-only until the season is played. It is a static page in this repo, with no feed branch. Weekly results are pasted into the `CANON DATA` block in `mlh-live/src/app.tsx`, then the page is rebuilt. Notify me follows My Teams, which starts with the Summitbrook Moraine: kickoff, and the final when a result is pasted in. See `mlh-live/README.md`.

**ULL Live** (`/ull-live/`) is the United Lacrosse League: 20 teams, live games, scores, standings, schedule, team pages, rosters and rules. It is the same page as its Claude artifact, plus the Home Screen parts. It runs on its own files with no feed, and each game plays out on the device's clock. Built by `ull/app/web/sync.py` in the league project's files; edit the page there, not here.

**Summitbrook Teams** (`/summitbrook-teams/`) is the home of every Summitbrook, Aspenwood and Summitcrest team, in a liquid glass look: one page per team in its own colors and logo, its next game with a countdown, its schedule in Cordilleran Time and ET, scores, standings for the cleek teams, and stats. The Tempest (ULL) read their schedule, finals, live scores and table from ULL Live's own files (`/ull-live/`), through a copy of its engine (`ull.js`, made at build). It runs on its own: every locked final sits hidden in the app (gzip, base64) and shows only once its game's clock says it is final. `data.json` is built from the team .ics files; the cleek leagues' seasons are copied in under `static/`.
