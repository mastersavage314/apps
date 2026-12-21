import { worthSaving, REFRESH_MS } from '../lib/book.js'
import { test } from 'node:test'
import assert from 'node:assert'
test('a run saves the book only when something changed', () => {
  const now = 1_800_000_000_000
  const board = (at, live) => JSON.stringify({ at, live })
  const before = { cursor: { 'ncl-board': board(now - 300000, { g: { as: 2 } }), feed: 'abc' }, world: { at: now - 300000, live: {} }, kickChecked: now - 300000 }
  const same = { cursor: { 'ncl-board': board(now, { g: { as: 2 } }) }, sent: [], drop: [], world: { at: now, live: {} }, kickChecked: now }
  assert.equal(worthSaving(same, before, now), false)
  assert.equal(worthSaving({ ...same, cursor: { 'ncl-board': board(now, { g: { as: 4 } }) } }, before, now), true)
  assert.equal(worthSaving({ ...same, sent: ['x'] }, before, now), true)
  assert.equal(worthSaving({ ...same, cursor: { feed: 'def' } }, before, now), true)
  assert.equal(worthSaving({ ...same, cursor: { feed: 'abc' } }, before, now), false)
  const old = { ...before, kickChecked: now - REFRESH_MS - 1 }
  assert.equal(worthSaving(same, old, now), true)
  assert.equal(worthSaving({ cursor: { 'acl-board': board(now, {}) }, sent: [], drop: [] }, before, now), true) // no previous board
})
