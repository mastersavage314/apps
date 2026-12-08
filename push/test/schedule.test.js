import test from 'node:test'
import assert from 'node:assert/strict'
import { startAlertRun } from '../lib/dispatch.js'

function responder(status, text) {
  return { status, text: async () => text || '' }
}

test('the alert clock starts the GitHub run and hides the token', async () => {
  const calls = []
  const token = 'dispatch-token-not-real'
  const fetchImpl = async (url, options) => {
    calls.push({ url, method: options.method, body: options.body, authorization: options.headers.authorization })
    if (String(url).endsWith('/dispatches')) return responder(401, 'bad credentials ' + token)
    return responder(204)
  }
  await assert.rejects(
    () => startAlertRun({ GH_DISPATCH_TOKEN: token }, fetchImpl),
    (err) => {
      assert.match(err.message, /401/)
      assert.doesNotMatch(err.message, /dispatch-token-not-real/)
      return true
    }
  )
  assert.deepEqual(calls.map((c) => c.method + ' ' + c.url.split('/actions/')[1]), [
    'PUT workflows/cleek-notify.yml/enable',
    'PUT workflows/alerts-keepalive.yml/enable',
    'POST workflows/cleek-notify.yml/dispatches'
  ])
  assert.equal(calls[2].body, JSON.stringify({ ref: 'main' }))
  assert.equal(calls[2].authorization, 'Bearer ' + token)

  const ok = []
  const started = await startAlertRun({ GH_DISPATCH_TOKEN: token }, async (url, options) => {
    ok.push(options.method + ' ' + url)
    return responder(204)
  })
  assert.deepEqual(started, { started: true })
  assert.equal(ok.length, 3)
})

test('a worker with no dispatch token does not call GitHub', async () => {
  let called = false
  const result = await startAlertRun({}, async () => { called = true; return responder(204) })
  assert.deepEqual(result, { started: false, reason: 'missing-token' })
  assert.equal(called, false)
  const blank = await startAlertRun({ GH_DISPATCH_TOKEN: '' }, async () => { called = true; return responder(204) })
  assert.equal(blank.started, false)
  assert.equal(called, false)
})
