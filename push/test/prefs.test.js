import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { normalizePrefs, prefsForSave } from '../lib/prefs.js'
import { subWants } from '../lib/state.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

function ev(kind, teams, league) {
  return { league: league || 'ncl', kind, teams: teams || ['SUM', 'FTC'], id: kind }
}

test('a subscription with no prefs still gets every alert', () => {
  const sub = { league: 'ncl', teams: ['SUM'] }
  for (const kind of ['start', 'score', 'period', 'final']) {
    assert.equal(subWants(sub, ev(kind)), true)
  }
  assert.equal(subWants({ league: 'ncl', teams: ['SUM'], prefs: {} }, ev('final')), true)
  assert.equal(subWants({ league: 'mlh', teams: ['sum'], prefs: { start: false } }, ev('kickoff', ['sum'], 'mlh')), true)
  assert.equal(subWants({ league: 'mlh', teams: ['sum'] }, ev('quarter', ['sum'], 'mlh')), true)
})

test('switching an alert type off stops only that type', () => {
  const sub = { league: 'ncl', teams: ['SUM'], prefs: { start: false, score: true, period: true, final: true, clubs: {} } }
  assert.equal(subWants(sub, ev('start')), false)
  assert.equal(subWants(sub, ev('score')), true)
  const goals = { league: 'acl', teams: ['ASP'], prefs: { score: false } }
  assert.equal(subWants(goals, ev('score', ['ASP'], 'acl')), false)
  assert.equal(subWants(goals, ev('start', ['ASP'], 'acl')), true)
  const periods = { league: 'eccl', teams: ['SMC'], prefs: { period: false } }
  assert.equal(subWants(periods, ev('period', ['SMC'], 'eccl')), false)
  assert.equal(subWants(periods, ev('final', ['SMC'], 'eccl')), true)
  const finals = { league: 'ncl', teams: ['SUM'], prefs: { final: false } }
  assert.equal(subWants(finals, ev('final')), false)
  assert.equal(subWants(finals, ev('score')), true)
})

test('a club switched off is skipped, and the other club in that game still hears it', () => {
  const both = { league: 'world', teams: ['val-alt', 'ntl-fmi'], prefs: { clubs: { 'val-alt': false } } }
  assert.equal(subWants(both, ev('score', ['val-alt', 'ntl-fmi'], 'world')), true)
  const muted = { league: 'world', teams: ['val-alt'], prefs: { clubs: { 'val-alt': false } } }
  assert.equal(subWants(muted, ev('start', ['val-alt', 'ntl-fmi'], 'world')), false)
  const neither = { league: 'world', teams: ['val-alt', 'ntl-fmi'], prefs: { clubs: { 'val-alt': false, 'ntl-fmi': false } } }
  assert.equal(subWants(neither, ev('final', ['val-alt', 'ntl-fmi'], 'world')), false)
  assert.equal(subWants({ league: 'world', teams: ['eis-eld'] }, ev('score', ['val-alt', 'ntl-fmi'], 'world')), false)
})

test('prefs normalize keeps omitted flags on and stores only clubs that are off', () => {
  assert.equal(normalizePrefs(null), null)
  assert.equal(normalizePrefs([]), null)
  assert.equal(normalizePrefs({ start: 'no' }), null)
  assert.equal(normalizePrefs({ clubs: { 'bad id': false } }), null)
  assert.deepEqual(normalizePrefs({}), { start: true, score: true, period: true, final: true, clubs: {} })
  assert.deepEqual(normalizePrefs({ start: false, clubs: { SUM: false, ASP: true } }), {
    start: false, score: true, period: true, final: true, clubs: { SUM: false }
  })
})

test('an older subscribe with no prefs keeps the choices already saved', () => {
  const prev = { prefs: { start: false, score: true, period: true, final: true, clubs: { SUM: false } } }
  assert.deepEqual(prefsForSave({ league: 'ncl', teams: ['SUM'] }, prev), { prefs: prev.prefs })
  assert.deepEqual(prefsForSave({ league: 'ncl' }, null), { prefs: undefined })
  assert.deepEqual(prefsForSave({ prefs: { final: false } }, prev).prefs.final, false)
  assert.equal(prefsForSave({ prefs: { score: 0 } }, prev).error, true)
})

test('the four live apps open Settings and keep one notify control', () => {
  for (const app of ['ncl-live', 'acl-live', 'eccl-live', 'world-live']) {
    const html = readFileSync(join(root, app, 'index.html'), 'utf8')
    assert.match(html, /id="gearBtn"/)
    assert.match(html, /id="settings"/)
    assert.match(html, /data-ui="settings"/)
    assert.match(html, /id="tzList"/)
    assert.match(html, /id="tzOpen"/)
    assert.equal((html.match(/id="notifySlot"/g) || []).length, 1)
    assert.doesNotMatch(html, /id="tzSel"/)
    assert.match(html, /function pushCard\(\)/)
  }
  const world = readFileSync(join(root, 'world-live/index.html'), 'utf8')
  assert.match(world, /perClub:true/)
  assert.match(world, /Cordilleran Time/)
  assert.match(world, /Apōpō/)
  assert.match(world, /The match/)
  assert.doesNotMatch(world, /strike-off|kickoff|touchdown|puck|face-off|knur/i)
  const ncl = readFileSync(join(root, 'ncl-live/index.html'), 'utf8')
  assert.match(ncl, /Cordilleran Time/)
  assert.match(ncl, /ls\.set\('ncl-tz',tz\)/)
})

test('the alert run filters with those choices, and the worker stores them', () => {
  const run = readFileSync(join(root, 'push/run.js'), 'utf8')
  const worker = readFileSync(join(root, 'push/worker.js'), 'utf8')
  assert.match(run, /subWants\(sub, ev\)/)
  assert.match(worker, /prefsForSave/)
  assert.match(worker, /row\.prefs = saved\.prefs/)
  assert.match(readFileSync(join(root, 'push/notify.js'), 'utf8'), /Allow Notifications/)
  assert.match(readFileSync(join(root, 'push/notify.js'), 'utf8'), /prefs: prefsPayload\(\)/)
})
