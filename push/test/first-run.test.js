import test from 'node:test'
import assert from 'node:assert/strict'
import { bookFromResponse, failureText, redact, saveBody } from '../lib/book.js'
import { roster } from '../lib/names.js'
import { diffResults, kickoffsDue } from '../lib/mlh.js'
import { diffFeeds, parseFeed } from '../lib/state.js'
import { deliver } from '../run.js'

const names = roster({
  SUM: { name: 'Summitbrook Icefall', city: 'Summitbrook', arena: 'Cryvane Arena' },
  FTC: { name: 'Fort Carrick Wranglers', city: 'Fort Carrick', arena: 'Wyndex Arena' }
})

test('an empty book and a cursor-only save do not read a missing list', () => {
  const shapes = [null, undefined, {}, { ok: true }, { ok: true, book: null }, { ok: true, book: {} }, { ok: true, book: { subs: [] } }, { subs: [] }]
  for (const shape of shapes) {
    const book = bookFromResponse(shape)
    assert.equal(book.subs.length, 0)
    assert.deepEqual(book.cursor, {})
    assert.equal(book.sent.length, 0)
    assert.equal(book.kickChecked, 0)
    assert.equal(book.world.at, 0)
    assert.deepEqual(book.world.live, {})
    assert.equal(book.cursor['feed-ncl'], undefined)
  }
  const baseline = saveBody({ cursor: { 'feed-ncl': 'a'.repeat(40) } })
  assert.equal(baseline.cursor['feed-ncl'], 'a'.repeat(40))
  assert.equal(baseline.sent, undefined)
  assert.equal(baseline.drop, undefined)
  const mlh = saveBody({ cursor: { main: 'd'.repeat(40) }, kickChecked: 1_700_000_000_000 })
  assert.equal(mlh.kickChecked, 1_700_000_000_000)
  assert.equal(saveBody({}), null)
  assert.equal(saveBody(undefined), null)
  const world = saveBody({ world: { at: 1_700_000_000_000, live: {} } })
  assert.equal(world.world.at, 1_700_000_000_000)
  assert.deepEqual(world.world.live, {})
  assert.equal(saveBody({ world: { at: 0, live: {} } }), null)
})

test('no phones, empty results, and a broken feed file produce no crash and no flood', async () => {
  assert.deepEqual(diffResults([], []), [])
  assert.deepEqual(diffResults(null, undefined), [])
  assert.deepEqual(diffResults([], [{ w: 1 }]), [])
  assert.equal(kickoffsDue([{ ms: 1, w: 1, h: 'sea', a: 'sum' }], 0, Date.now()).length, 0)

  const broken = parseFeed('not json')
  const missing = parseFeed('')
  const partial = parseFeed(JSON.stringify({
    docs: {
      'live/bad': { away: 'SUM', as: 4 },
      'live/2026-12-03_SUM_FTC': { date: '2026-12-03', away: 'SUM', home: 'FTC' },
      'nights/2026-12-03': { games: [{ away: 'SUM' }] }
    }
  }))
  assert.deepEqual(diffFeeds(broken, missing, partial, null, 'ncl').map((ev) => ev.kind), ['start'])
  assert.equal(diffFeeds(undefined, undefined, { docs: {} }, null, 'ncl').length, 0)

  const sent = new Set()
  const patch = await deliver([], [], () => names, sent)
  assert.deepEqual(patch, { ids: [], drop: [] })
  const start = diffFeeds(null, null, partial, null, 'ncl')[0]
  const noted = await deliver([start], null, () => names, sent)
  assert.deepEqual(noted.ids, [start.id])
  assert.equal(noted.drop.length, 0)
  assert.equal(sent.has(start.id), true)
})

test('a failure log includes the stack and hides secrets', () => {
  const env = { PUSH_TOKEN: 'token-value-that-must-not-leak', VAPID_PRIVATE_KEY: 'private-key-value-that-must-not-leak' }
  const err = new Error(`push failed for ${env.PUSH_TOKEN}`)
  const text = failureText(err, env)
  assert.match(text, /failureText|Error: push failed/)
  assert.match(text, /\[PUSH_TOKEN\]/)
  assert.equal(text.includes(env.PUSH_TOKEN), false)
  assert.equal(text.includes(env.VAPID_PRIVATE_KEY), false)
  assert.equal(redact(`see ${env.VAPID_PRIVATE_KEY}`, env).includes('private-key'), false)
})
