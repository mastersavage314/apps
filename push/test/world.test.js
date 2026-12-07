import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describeWorld } from '../lib/copy.js'
import { subWants } from '../lib/state.js'
import { decodeSeason, liveFromPlan, plansById, worldPrev, worldStep, STALE_MS } from '../lib/world.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const clubs = {
  'val-alt': { name: 'Altavera Monarchs', nick: 'Monarchs', arena: 'The Crown' },
  'ntl-fmi': { name: 'Fātahi Midnight', nick: 'Midnight', arena: 'Te Fare Nui' }
}

function fx(over) {
  return {
    id: 'm1',
    date: '2026-12-10',
    away: 'val-alt',
    home: 'ntl-fmi',
    _d: 1_000_000,
    _e: 1_000_000 + 186 * 60_000,
    as: 4,
    hs: 2,
    res: 'R',
    ...over
  }
}

function plan(ev, seg) {
  return {
    id: 'm1',
    drop: 1_000_000,
    ev,
    seg: seg || [['1', 0, 37], ['INT1', 37, 49], ['2', 49, 86], ['HALF', 86, 101], ['3', 101, 138], ['INT3', 138, 150], ['4', 150, 186]]
  }
}

function said(events) {
  return events.map((ev) => describeWorld(ev, clubs))
}

function banned(text) {
  assert.doesNotMatch(text, /strike-?off|kickoff|touchdown|goal|puck|face-?off|knur|hockey|harrow|cleek/i)
  assert.doesNotMatch(text, /\p{Extended_Pictographic}/u)
}

test('the first check records the board and sends nothing', () => {
  const now = 1_000_000 + 10 * 60_000
  const step = worldStep([fx(), fx({ id: 'old', _d: 1, _e: 2, as: 9, hs: 1 })], plansById([[plan([[6, 0, 2]])]]), null, now)
  assert.equal(step.baseline, true)
  assert.equal(step.events.length, 0)
  assert.equal(step.next.live['2026-12-10_val-alt_ntl-fmi'].as, 2)
  assert.equal(step.next.live['2026-12-10_val-alt_ntl-fmi'].st, '1')
  assert.equal(step.next.live['2026-12-10_old_val-alt_ntl-fmi'], undefined)
})

test('a later check reports the match, the score, the interval, and the final', () => {
  const plans = plansById([[plan([
    [6, 0, 2],
    [40, 1, 1],
    [50, 0, 3]
  ])]])
  const startAt = 1_000_000 + 2 * 60_000
  const opened = worldStep([fx()], plans, { at: startAt - 60_000, live: {} }, startAt)
  assert.deepEqual(opened.events.map((ev) => ev.kind), ['start'])
  assert.equal(opened.events[0].sport, 'tahau')
  assert.equal(opened.events[0].strike, true)
  assert.equal(said(opened.events)[0].title, 'Match on')

  const scoredAt = 1_000_000 + 10 * 60_000
  const scored = worldStep([fx()], plans, opened.next, scoredAt)
  assert.equal(scored.events[0].kind, 'score')
  assert.equal(scored.events[0].as, 2)
  assert.match(said(scored.events)[0].body, /Altavera Monarchs, 2 points/)

  const intervalAt = 1_000_000 + 40 * 60_000
  const interval = worldStep([fx()], plans, scored.next, intervalAt)
  assert.deepEqual(interval.events.map((ev) => ev.kind), ['score', 'period'])
  assert.equal(interval.events[1].period, 'end1')
  assert.equal(said(interval.events)[1].title, '1st Int')

  const doneAt = 1_000_000 + 200 * 60_000
  const done = worldStep([fx({ res: 'SO', as: 5, hs: 4 })], plans, interval.next, doneAt)
  assert.equal(done.events.at(-1).kind, 'final')
  assert.match(said(done.events).at(-1).body, /Final, shootout/)
  for (const note of [...said(opened.events), ...said(scored.events), ...said(interval.events), ...said(done.events)]) {
    banned(`${note.title} ${note.body}`)
  }
})

test('a match that starts and ends between checks sends one final', () => {
  const game = fx({ _d: 5_000, _e: 8_000, res: 'OT', as: 3, hs: 2 })
  const step = worldStep([game], {}, { at: 4_000, live: {} }, 9_000)
  assert.deepEqual(step.events.map((ev) => ev.kind), ['final'])
  assert.match(said(step.events)[0].body, /Final, overtime/)
  const again = worldStep([game], {}, step.next, 10_000)
  assert.equal(again.events.length, 0)
})

test('a tied final, a missing plan, and a long gap stay quiet and plain', () => {
  const tied = worldStep([fx({ res: 'TIE', as: 2, hs: 2, _d: 5_000, _e: 8_000 })], {}, { at: 4_000, live: {} }, 9_000)
  assert.match(said(tied.events)[0].body, /Final, tied/)
  banned(`${said(tied.events)[0].title} ${said(tied.events)[0].body}`)

  const bare = worldStep([fx()], {}, { at: 1_000_000 - 60_000, live: {} }, 1_000_000 + 60_000)
  assert.equal(bare.events[0].kind, 'start')
  assert.equal(bare.events[0].strike, true)
  assert.equal(bare.next.live[bare.events[0].key].as, 0)

  const stale = worldStep([fx({ _d: 10, _e: 20, as: 8, hs: 1 })], {}, { at: 1, live: {} }, 1 + STALE_MS + 5)
  assert.equal(stale.baseline, true)
  assert.equal(stale.events.length, 0)
})

test('alerts follow the current My Clubs list', () => {
  const ev = worldStep([fx()], plansById([[plan([[6, 0, 1]])]]), { at: 1_000_000, live: {} }, 1_000_000 + 10 * 60_000).events[0]
  assert.equal(subWants({ league: 'world', teams: ['val-alt'] }, ev), true)
  assert.equal(subWants({ league: 'world', teams: ['ntl-fmi'] }, ev), true)
  assert.equal(subWants({ league: 'world', teams: ['eis-eld'] }, ev), false)
  assert.equal(subWants({ league: 'world', teams: [] }, ev), false)
  assert.equal(subWants({ league: 'ncl', teams: ['val-alt'] }, ev), false)
  assert.equal(subWants({ league: 'mlh', teams: ['sum'] }, ev), false)
})

test('the board snapshot can live on the cursor the current worker already stores', () => {
  const board = { at: 50, live: { k: { key: 'k', final: false } } }
  const fromCursor = worldPrev({ world: { at: 0, live: {} }, cursor: { 'world-board': JSON.stringify(board) } })
  assert.equal(fromCursor.at, 50)
  assert.equal(fromCursor.live.k.key, 'k')
  const newer = worldPrev({ world: { at: 80, live: {} }, cursor: { 'world-board': JSON.stringify(board) } })
  assert.equal(newer.at, 80)
  assert.equal(worldPrev({ world: { at: 0, live: {} }, cursor: {} }), null)
})

test('a running plan matches the page minute by minute', () => {
  const p = plan([[6.42, 0, 3], [6.88, 1, 2], [40, 1, 4]], [['1', 0, 37], ['INT1', 37, 49]])
  assert.deepEqual(liveFromPlan(p, 1_000_000 + 6.5 * 60_000), { as: 3, hs: 0, st: '1' })
  assert.deepEqual(liveFromPlan(p, 1_000_000 + 7 * 60_000), { as: 3, hs: 2, st: '1' })
  assert.deepEqual(liveFromPlan(p, 1_000_000 + 40 * 60_000), { as: 3, hs: 6, st: 'INT1' })
  assert.deepEqual(liveFromPlan(null, 1), { as: 0, hs: 0, st: '' })
})

test('the locked season file decodes, and a time before the first match is quiet', () => {
  const fixtures = decodeSeason(readFileSync(join(root, 'world-live/static/season/fx.txt'), 'utf8'))
  assert.ok(fixtures.length > 1000)
  const first = fixtures.reduce((a, b) => Number(a._d) < Number(b._d) ? a : b)
  const step = worldStep(fixtures, {}, null, Number(first._d) - 60_000)
  assert.equal(step.events.length, 0)
  assert.equal(Object.keys(step.next.live).length, 0)
  assert.equal(decodeSeason('not season').length, 0)
})
