import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createECDH } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { describe, describeMlh } from '../lib/copy.js'
import { roster } from '../lib/names.js'
import { diffResults, finalsDue, kickoffsDue, parseMlh, parsePack, playoffsKnown } from '../lib/mlh.js'
import { diffFeeds, forTeams } from '../lib/state.js'
import { publicKeyFromPrivate } from '../lib/vapid.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const names = roster({
  SUM: { name: 'Summitbrook Icefall', city: 'Summitbrook', arena: 'Cryvane Arena' },
  FTC: { name: 'Fort Carrick Wranglers', city: 'Fort Carrick', arena: 'Wyndex Arena' }
})

function live(doc) {
  const key = `live/${doc.date}_${doc.away}_${doc.home}`
  return { docs: { [key]: doc } }
}
function nights(game) {
  return { docs: { [`nights/${game.date}`]: { date: game.date, games: [game] } } }
}
function box(key, goals, extra) {
  return { docs: { [`box/${key}`]: { k: key, g: goals, ...(extra || {}) } } }
}
function said(events) {
  return events.map(ev => describe(ev, names))
}
function banned(text) {
  assert.doesNotMatch(text, /puck|face-?off|faceoff|hockey|knur/i)
  assert.doesNotMatch(text, /\p{Extended_Pictographic}/u)
}

test('strike-off when a scoreless game first appears', () => {
  const events = diffFeeds({ docs: {} }, { docs: {} }, live({
    date: '2026-12-03', away: 'SUM', home: 'FTC', as: 0, hs: 0, st: '1'
  }), { docs: {} }, 'ncl')
  assert.equal(events.length, 1)
  assert.equal(events[0].kind, 'start')
  assert.equal(events[0].strike, true)
  const note = describe(events[0], names)
  assert.equal(note.title, 'Strike-off')
  assert.match(note.body, /Strike-off at Wyndex Arena/)
  assert.match(note.body, /Summitbrook Icefall at the Fort Carrick Wranglers/)
  banned(note.title + note.body)
})

test('a late first look is underway, not a strike-off', () => {
  const events = diffFeeds(null, null, live({
    date: '2026-12-03', away: 'SUM', home: 'FTC', as: 10, hs: 8, st: '2'
  }), null, 'ncl')
  assert.equal(events.length, 1)
  assert.equal(events[0].strike, false)
  const note = describe(events[0], names)
  assert.match(note.body, /^Underway, in the second period/)
  assert.doesNotMatch(note.body, /Strike-off/)
  banned(note.title + note.body)
})

test('one goal, three goals between checks, and a tying goal', () => {
  const base = live({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 0, hs: 0, st: '1' })
  const two = diffFeeds(base, null, live({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 2, hs: 0, st: '1' }), null, 'ncl')
  const note = describe(two[0], names)
  assert.match(note.body, /^Summitbrook Icefall scored 2 goals/)
  assert.match(note.body, /The Icefall lead the Wranglers, 2-0/)
  assert.equal(note.title, 'Icefall 2, Wranglers 0')
  banned(note.body)

  const three = diffFeeds(
    live({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 2, hs: 0, st: '2' }),
    null,
    live({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 2, hs: 3, st: '2' }),
    null,
    'ncl'
  )
  const note3 = describe(three[0], names)
  assert.match(note3.body, /^Fort Carrick Wranglers scored 3 goals/)
  assert.match(note3.body, /The Wranglers lead the Icefall, 3-2/)

  const pen = diffFeeds(
    live({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 2, hs: 3, st: '2' }),
    null,
    live({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 3, hs: 3, st: '2' }),
    null,
    'ncl'
  )
  assert.match(describe(pen[0], names).body, /^Goal, Summitbrook Icefall/)
  assert.match(describe(pen[0], names).body, /tied, 3-3/)
})

test('a four-goal jump is not called a single goal', () => {
  const events = diffFeeds(
    live({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 10, hs: 10, st: '3' }),
    null,
    live({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 14, hs: 10, st: '3' }),
    null,
    'ncl'
  )
  assert.equal(events.length, 1)
  const note = describe(events[0], names)
  assert.match(note.body, /scored 4 goals/)
  assert.doesNotMatch(note.body, /^Goal/)
})

test('box score splits one push into each goal', () => {
  const key = '2026-12-03_SUM_FTC'
  const prevBox = box(key, [[0, 10, 0, 1, 1, [], 0]])
  const nextBox = box(key, [
    [0, 10, 0, 1, 1, [], 0],
    [0, 40, 0, 1, 2, [], 1],
    [0, 55, 1, 1, 3, [], 0]
  ])
  const events = diffFeeds(
    live({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 1, hs: 0, st: '1' }),
    prevBox,
    live({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 2, hs: 1, st: '1' }),
    nextBox,
    'ncl'
  )
  assert.equal(events.length, 2)
  assert.equal(events[0].pts, 1)
  assert.equal(events[0].surge, true)
  assert.equal(events[0].as, 2)
  assert.equal(events[1].pts, 1)
  assert.equal(events[1].hs, 1)
  const notes = said(events)
  assert.match(notes[0].body, /Goal on a surge play, Summitbrook Icefall/)
  assert.match(notes[1].body, /^Goal, Fort Carrick Wranglers/)
})

test('shots alone do not alert, and halftime does', () => {
  const quiet = diffFeeds(
    live({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 8, hs: 6, st: '1', sa: 10, sh: 9 }),
    null,
    live({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 8, hs: 6, st: '1', sa: 14, sh: 11 }),
    null,
    'ncl'
  )
  assert.equal(quiet.length, 0)
  const half = diffFeeds(
    live({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 30, hs: 28, st: '2' }),
    null,
    live({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 32, hs: 28, st: 'HALF' }),
    null,
    'ncl'
  )
  assert.deepEqual(half.map(ev => ev.kind), ['score', 'period'])
  assert.equal(half[1].period, 'half')
  const note = describe(half[1], names)
  assert.equal(note.title, 'Halftime')
  assert.match(note.body, /Halftime\. Summitbrook Icefall 32, Fort Carrick Wranglers 28/)
  const relabel = diffFeeds(
    live({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 32, hs: 28, st: 'INT1' }),
    null,
    live({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 32, hs: 28, st: 'P1' }),
    null,
    'ncl'
  )
  assert.equal(relabel[0].id, 'ncl:2026-12-03_SUM_FTC:period:end1')
})

test('final carries the score, including overtime', () => {
  const events = diffFeeds(
    live({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 60, hs: 58, st: '4' }),
    null,
    null,
    nights({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 62, hs: 58, dec: '' }),
    'ncl'
  )
  assert.deepEqual(events.map(ev => ev.kind), ['score', 'final'])
  const fin = describe(events[1], names)
  assert.match(fin.title, /^Final:/)
  assert.match(fin.body, /^Final\. Summitbrook Icefall 62, Fort Carrick Wranglers 58/)
  const ot = diffFeeds(
    live({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 64, hs: 64, st: 'OT' }),
    null,
    null,
    nights({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 64, hs: 67, dec: 'OT' }),
    'ncl'
  )
  assert.match(describe(ot.at(-1), names).body, /Final in overtime\. Fort Carrick Wranglers 67, Summitbrook Icefall 64/)
  const again = diffFeeds(
    null,
    nights({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 62, hs: 58, dec: '' }),
    null,
    nights({ date: '2026-12-03', away: 'SUM', home: 'FTC', as: 62, hs: 58, dec: '' }),
    'ncl'
  )
  assert.equal(again.length, 0)
})

test('alerts are only for the clubs in My Teams', () => {
  const events = diffFeeds(null, null, {
    docs: {
      'live/2026-12-03_SUM_FTC': { date: '2026-12-03', away: 'SUM', home: 'FTC', as: 0, hs: 0, st: '1' },
      'live/2026-12-03_BOS_NY': { date: '2026-12-03', away: 'BOS', home: 'NY', as: 0, hs: 0, st: '1' }
    }
  }, null, 'ncl')
  assert.equal(forTeams(events, ['SUM']).length, 1)
  assert.equal(forTeams(events, ['BOS']).length, 1)
  assert.equal(forTeams(events, []).length, 0)
})

test('vapid public key matches its private key, and the committed key is a real P-256 point', () => {
  const ecdh = createECDH('prime256v1')
  ecdh.generateKeys()
  const priv = ecdh.getPrivateKey().toString('base64url')
  assert.equal(publicKeyFromPrivate(priv), ecdh.getPublicKey(null, 'uncompressed').toString('base64url'))
  const config = JSON.parse(readFileSync(join(root, 'push/config.json'), 'utf8'))
  const pub = Buffer.from(config.vapidPublicKey, 'base64url')
  assert.equal(pub.length, 65)
  assert.equal(pub[0], 4)
  assert.equal(config.workerUrl, 'https://cleek-live-push.cleek-live.workers.dev')
  assert.equal(config.vapidPublicKey, 'BL7kC8pIoaPdZ6NXDjsPg55Z6svewNvWtiisRLMNeNkQyvQZ7xSGbJmv_Rq_u_TijwuW0QFrhNHLCdIz3vsyQEM')
  const wrangler = readFileSync(join(root, 'push/wrangler.toml'), 'utf8')
  assert.match(wrangler, /name = "cleek-live-push"/)
  assert.match(wrangler, /id = "73adc46274df436da77a0b58b1e5216c"/)
  const workerSrc = readFileSync(join(root, 'push/worker.js'), 'utf8')
  assert.match(workerSrc, /new Response\(null, \{ status: 204, headers: corsHeaders\(origin\) \}\)/)
  assert.doesNotMatch(workerSrc, /json\(\{\}, 204/)
})

const MLH = `
const TEAMS: Team[] = [
  { id: "sum", city: "Summitbrook", nick: "Moraine", code: "SUM" },
  { id: "sea", city: "Seattle", nick: "Undertow", code: "SEA" },
];
const SCHED_RAW = "1,sea,sum";
const KICK_RAW = "2027-03-07,L,1625,1225,CRT";
const RESULTS: Result[] = [];
`

test('harrow alerts are kickoff and final, in that sport\'s words', () => {
  const parsed = parseMlh(MLH)
  assert.equal(parsed.teams.sum.name, 'Summitbrook Moraine')
  assert.equal(parsed.schedule.length, 1)
  assert.equal(parsed.schedule[0].h, 'sea')
  assert.equal(parsed.results.length, 0)
  const due = kickoffsDue(parsed.schedule, parsed.schedule[0].ms - 1, parsed.schedule[0].ms)
  assert.equal(due.length, 1)
  assert.equal(kickoffsDue(parsed.schedule, 0, parsed.schedule[0].ms).length, 0)
  const kick = describeMlh(due[0], parsed.teams)
  assert.equal(kick.title, 'Kickoff')
  assert.match(kick.body, /Week 1 kickoff\. The Summitbrook Moraine at the Seattle Undertow/)
  banned(kick.title + kick.body)
  assert.doesNotMatch(kick.body, /strike-off|period|knur/i)

  const final = diffResults([], [{ w: 1, h: 'sea', a: 'sum', hs: 18, as: 24, hq: [3, 7, 3, 5], aq: [7, 7, 3, 7], ot: 0 }])
  assert.deepEqual(final.map((ev) => ev.kind), ['final'])
  const note = describeMlh(final[0], parsed.teams)
  assert.match(note.body, /^Final\. Summitbrook Moraine 24, Seattle Undertow 18/)
  assert.doesNotMatch(note.body, /strike-off|goal/i)

  const quarters = diffResults(
    [{ w: 1, h: 'sea', a: 'sum', hs: 3, as: 7, hq: [3], aq: [7], ot: 0 }],
    [{ w: 1, h: 'sea', a: 'sum', hs: 10, as: 14, hq: [3, 7], aq: [7, 7], ot: 0 }]
  )
  assert.deepEqual(quarters.map((ev) => ev.kind), ['quarter'])
  assert.match(describeMlh(quarters[0], parsed.teams).body, /End of the second quarter/)

  const live = parseMlh(readFileSync(join(root, 'mlh-live/src/app.tsx'), 'utf8'))
  assert.equal(live.teams.sum.nick, 'Moraine')
  assert.equal(live.schedule.length, 544)
  assert.equal(live.results.length, 0)
})

test('the locked harrow season sends each final once, and only after its game', () => {
  const live = parseMlh(readFileSync(join(root, 'mlh-live/src/app.tsx'), 'utf8'))
  const pack = parsePack(readFileSync(join(root, 'mlh-live/static/season.txt'), 'utf8'))
  assert.equal(pack.g.length, live.schedule.length)
  assert.equal(pack.po.length, 13)
  const len = pack.len * 60000
  const first = Math.min(...live.schedule.map((g) => g.ms))
  assert.equal(finalsDue(pack, live.schedule, first - 1000, first + len - 1).length, 0)
  assert.equal(finalsDue(pack, live.schedule, 0, first + len).length, 0)
  assert.equal(finalsDue(pack, live.schedule, first, first + len).length, live.schedule.filter((g) => g.ms === first).length)
  const seen = new Set()
  const step = 5 * 60000
  const last = Math.max(...pack.po.map((x) => Date.parse(`${x.date}T${x.et.slice(0, 2)}:${x.et.slice(2)}:00-04:00`))) + len
  let known = 0
  for (let t = first; t <= last + step; t += step) {
    for (const ev of finalsDue(pack, live.schedule, t - step, t)) {
      assert.equal(seen.has(ev.id), false)
      seen.add(ev.id)
    }
    const n = playoffsKnown(pack, t).length
    assert.ok(n >= known)
    known = n
  }
  assert.equal(seen.size, 557)
  assert.equal(known, 13)
  assert.equal(playoffsKnown(pack, first).length, 0)
  // an outage of a day doesn't replay yesterday's games
  const mid = first + 40 * 864e5
  assert.ok(finalsDue(pack, live.schedule, mid - 864e5 * 3, mid).length <= finalsDue(pack, live.schedule, mid - 6 * 3600e3, mid).length)
  assert.equal(parsePack('not a season'), null)
  const note = describeMlh({ kind: 'kick', w: 28, home: 'sum', away: 'sea', id: 'x' }, live.teams)
  assert.match(note.body, /^Giga Bowl XLVI kickoff\. The Seattle Undertow against the Summitbrook Moraine/)
})

test('the apps offer Notify me and the workers can show a push', () => {
  for (const app of ['ncl-live', 'acl-live', 'eccl-live']) {
    const html = readFileSync(join(root, app, 'index.html'), 'utf8')
    const sw = readFileSync(join(root, app, 'sw.js'), 'utf8')
    assert.match(html, /CleekNotify/)
    assert.match(html, /id="notifySlot"/)
    assert.match(html, /pushCard\(\)/)
    assert.match(sw, new RegExp("const CACHE = '" + app + "-[0-9a-f]{10}'"))
    assert.match(sw, /addEventListener\('push'/)
    assert.match(sw, /addEventListener\('notificationclick'/)
    assert.match(sw, /\.\.\/push\/notify\.js/)
    assert.doesNotMatch(sw, /CACHE = '[a-z]+-live-(206e26bdf5|f77c4ca148|eefee84db3)'/)
  }
  const mlhHtml = readFileSync(join(root, 'mlh-live/index.html'), 'utf8')
  const mlhSw = readFileSync(join(root, 'mlh-live/sw.js'), 'utf8')
  const mlhApp = readFileSync(join(root, 'mlh-live/src/app.tsx'), 'utf8')
  assert.match(mlhHtml, /CLEEK_PUSH/)
  assert.match(mlhHtml, /Kickoff and the final/)
  assert.match(mlhApp, /notifySlot/)
  assert.match(mlhSw, /const CACHE = 'mlh-live-[0-9a-f]{10}'/)
  assert.match(mlhSw, /addEventListener\('push'/)
  assert.match(mlhSw, /addEventListener\('notificationclick'/)
  assert.match(mlhSw, /\.\.\/push\/notify\.js/)
  assert.doesNotMatch(mlhSw, /mlh-live-3831d23886/)
  const worldHtml = readFileSync(join(root, 'world-live/index.html'), 'utf8')
  const worldSw = readFileSync(join(root, 'world-live/sw.js'), 'utf8')
  assert.match(worldHtml, /league:"world"/)
  assert.match(worldHtml, /listName:"My Clubs"/)
  assert.match(worldHtml, /id="notifySlot"/)
  assert.match(worldHtml, /syncPush\(\)/)
  assert.match(worldSw, /const CACHE = 'world-live-[0-9a-f]{10}'/)
  assert.match(worldSw, /addEventListener\('push'/)
  assert.match(worldSw, /addEventListener\('notificationclick'/)
  assert.match(worldSw, /\.\.\/push\/notify\.js/)
  assert.doesNotMatch(worldHtml, /strike-off|kickoff|touchdown|puck|face-off|knur/i)
  const ui = readFileSync(join(root, 'push/notify.js'), 'utf8')
  assert.match(ui, /Notify me/)
  assert.match(ui, /Strike-off/)
  banned(ui)
  const readme = readFileSync(join(root, 'push/README.md'), 'utf8')
  assert.match(readme, /Strike-off|strike-off/)
  banned(readme)
  execFileSync(process.execPath, ['--check', join(root, 'push/worker.js')])
  execFileSync(process.execPath, ['--check', join(root, 'push/run.js')])
  execFileSync(process.execPath, ['--check', join(root, 'push/notify.js')])
})
