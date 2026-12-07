/**
 * Subscription store for cleek live alerts.
 * The browser posts its Web Push subscription here. A GitHub Action reads it
 * with DISPATCH_SECRET and sends the alerts. Nothing in this worker can write
 * to the git repo unless GITHUB_DISPATCH_TOKEN is set, and that token never
 * reaches the browser.
 *
 * Routes:
 *   POST /subscribe     public, from the app
 *   POST /unsubscribe   public, from the app
 *   GET  /subs          bearer
 *   POST /claim         bearer  { ids: [] } -> { claimed: [] }
 *   POST /unclaim       bearer  { ids: [] }
 *   POST /prune         bearer  { endpoints: [] }
 *   GET  /state         bearer
 *   POST /state         bearer  { branch, sha, replaces }
 *   POST /hook          GitHub push webhook
 */

const LEAGUES = new Set(['ncl', 'acl', 'eccl'])
const BRANCHES = new Set(['feed-ncl', 'feed-acl', 'feed-eccl'])
const PUSH_HOSTS = [
  h => h === 'web.push.apple.com' || h.endsWith('.push.apple.com'),
  h => h === 'fcm.googleapis.com',
  h => h === 'updates.push.services.mozilla.com',
  h => h === 'notify.windows.com' || h.endsWith('.notify.windows.com')
]

function allowOrigin(origin) {
  if (origin === 'https://mastersavage314.github.io') return origin
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '')) return origin
  return ''
}

function json(body, status, origin) {
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store'
  }
  if (origin) {
    headers['access-control-allow-origin'] = origin
    headers['access-control-allow-methods'] = 'POST, OPTIONS'
    headers['access-control-allow-headers'] = 'content-type'
    headers['vary'] = 'Origin'
  }
  return new Response(JSON.stringify(body), { status, headers })
}

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

function authed(request, env) {
  const secret = env.DISPATCH_SECRET || ''
  if (!secret) return false
  const header = request.headers.get('authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  return timingSafeEqual(token, secret)
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
}

function pushHostOk(endpoint) {
  let url
  try { url = new URL(endpoint) } catch { return false }
  if (url.protocol !== 'https:') return false
  return PUSH_HOSTS.some(fn => fn(url.hostname))
}

function keyOk(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{16,200}$/.test(value)
}

function teamsOk(teams) {
  if (!Array.isArray(teams) || teams.length > 12) return false
  return teams.every(id => typeof id === 'string' && /^[A-Z][A-Z0-9]{1,6}$/.test(id))
}

async function readJson(request, limit) {
  const text = await request.text()
  if (text.length > limit) throw new Error('too large')
  if (!text) return {}
  return JSON.parse(text)
}

async function subKey(endpoint) {
  return 'sub:' + (await sha256(endpoint)).slice(0, 32)
}

async function listPrefix(env, prefix) {
  const names = []
  let cursor
  do {
    const page = await env.SUBS.list({ prefix, cursor })
    for (const k of page.keys) names.push(k.name)
    cursor = page.list_complete ? undefined : page.cursor
  } while (cursor)
  return names
}

async function handleSubscribe(request, env, origin) {
  let body
  try { body = await readJson(request, 8000) } catch { return json({ ok: false, error: 'Bad request.' }, 400, origin) }
  const league = body.league
  const sub = body.subscription || {}
  if (!LEAGUES.has(league) || !teamsOk(body.teams)) return json({ ok: false, error: 'Bad request.' }, 400, origin)
  if (!pushHostOk(sub.endpoint) || !sub.keys || !keyOk(sub.keys.p256dh) || !keyOk(sub.keys.auth)) {
    return json({ ok: false, error: 'That push subscription is not one this app can use.' }, 400, origin)
  }
  const key = await subKey(sub.endpoint)
  const value = {
    endpoint: sub.endpoint,
    keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    league,
    teams: body.teams,
    updated: new Date().toISOString()
  }
  await env.SUBS.put(key, JSON.stringify(value))
  return json({ ok: true }, 200, origin)
}

async function handleUnsubscribe(request, env, origin) {
  let body
  try { body = await readJson(request, 4000) } catch { return json({ ok: false, error: 'Bad request.' }, 400, origin) }
  if (!body.endpoint || typeof body.endpoint !== 'string') return json({ ok: false, error: 'Bad request.' }, 400, origin)
  await env.SUBS.delete(await subKey(body.endpoint))
  return json({ ok: true }, 200, origin)
}

async function handleSubs(request, env) {
  const league = new URL(request.url).searchParams.get('league')
  if (league && !LEAGUES.has(league)) return json({ ok: false, error: 'Bad league.' }, 400)
  const names = await listPrefix(env, 'sub:')
  const subs = []
  for (const name of names) {
    const raw = await env.SUBS.get(name)
    if (!raw) continue
    try {
      const row = JSON.parse(raw)
      if (!league || row.league === league) subs.push(row)
    } catch { /* skip a bad row */ }
  }
  return json({ ok: true, subs }, 200)
}

async function handleClaim(request, env, claim) {
  let body
  try { body = await readJson(request, 200000) } catch { return json({ ok: false, error: 'Bad request.' }, 400) }
  const ids = Array.isArray(body.ids) ? body.ids.filter(id => typeof id === 'string' && id.length < 200).slice(0, 500) : []
  const claimed = []
  for (const id of ids) {
    const key = 'sent:' + id
    if (claim) {
      const existing = await env.SUBS.get(key)
      if (existing) continue
      await env.SUBS.put(key, '1', { expirationTtl: 14 * 24 * 3600 })
      claimed.push(id)
    } else {
      await env.SUBS.delete(key)
      claimed.push(id)
    }
  }
  return json({ ok: true, claimed }, 200)
}

async function handlePrune(request, env) {
  let body
  try { body = await readJson(request, 200000) } catch { return json({ ok: false, error: 'Bad request.' }, 400) }
  const endpoints = Array.isArray(body.endpoints) ? body.endpoints.slice(0, 500) : []
  let removed = 0
  for (const endpoint of endpoints) {
    if (typeof endpoint !== 'string') continue
    await env.SUBS.delete(await subKey(endpoint))
    removed++
  }
  return json({ ok: true, removed }, 200)
}

async function handleStateGet(env) {
  const states = {}
  for (const branch of BRANCHES) states[branch] = (await env.SUBS.get('state:' + branch)) || ''
  return json({ ok: true, states }, 200)
}

async function handleStatePost(request, env) {
  let body
  try { body = await readJson(request, 2000) } catch { return json({ ok: false, error: 'Bad request.' }, 400) }
  const { branch, sha, replaces } = body
  if (!BRANCHES.has(branch) || typeof sha !== 'string' || !/^[0-9a-f]{40}$/.test(sha)) {
    return json({ ok: false, error: 'Bad request.' }, 400)
  }
  const cur = (await env.SUBS.get('state:' + branch)) || ''
  const expected = typeof replaces === 'string' ? replaces : ''
  if (cur !== expected) return json({ ok: false, current: cur }, 409)
  await env.SUBS.put('state:' + branch, sha)
  return json({ ok: true, current: sha }, 200)
}

async function verifyHook(secret, body, header) {
  if (!secret || !header || !header.startsWith('sha256=')) return false
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body))
  const hex = [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, '0')).join('')
  return timingSafeEqual(hex, header.slice('sha256='.length))
}

async function handleHook(request, env) {
  const body = await request.text()
  if (body.length > 2000000) return json({ ok: false }, 413)
  const ok = await verifyHook(env.WEBHOOK_SECRET || '', body, request.headers.get('x-hub-signature-256') || '')
  if (!ok) return json({ ok: false }, 401)
  if ((request.headers.get('x-github-event') || '') === 'ping') return json({ ok: true }, 200)
  let payload
  try { payload = JSON.parse(body) } catch { return json({ ok: false }, 400) }
  const ref = String(payload.ref || '')
  const branch = ref.startsWith('refs/heads/') ? ref.slice('refs/heads/'.length) : ''
  if (!BRANCHES.has(branch) || payload.deleted) return json({ ok: true, ignored: true }, 200)
  const token = env.GITHUB_DISPATCH_TOKEN || ''
  if (!token) return json({ ok: true, dispatched: false }, 200)
  const res = await fetch('https://api.github.com/repos/mastersavage314/apps/dispatches', {
    method: 'POST',
    headers: {
      authorization: 'Bearer ' + token,
      accept: 'application/vnd.github+json',
      'content-type': 'application/json',
      'user-agent': 'cleek-live-push',
      'x-github-api-version': '2022-11-28'
    },
    body: JSON.stringify({ event_type: 'feed-push', client_payload: { branch } })
  })
  return json({ ok: res.ok, dispatched: res.ok }, res.ok ? 200 : 502)
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const origin = allowOrigin(request.headers.get('origin') || '')
    if (request.method === 'OPTIONS') {
      if (!origin) return new Response(null, { status: 403 })
      return new Response(null, { status: 204, headers: json(null, 204, origin).headers })
    }
    if (request.method === 'GET' && url.pathname === '/') return json({ ok: true, service: 'cleek-live-push' }, 200)
    try {
      if (request.method === 'POST' && url.pathname === '/subscribe') {
        if (!origin) return json({ ok: false, error: 'Origin not allowed.' }, 403)
        return await handleSubscribe(request, env, origin)
      }
      if (request.method === 'POST' && url.pathname === '/unsubscribe') {
        if (!origin) return json({ ok: false, error: 'Origin not allowed.' }, 403)
        return await handleUnsubscribe(request, env, origin)
      }
      if (request.method === 'POST' && url.pathname === '/hook') return await handleHook(request, env)
      if (!authed(request, env)) return json({ ok: false, error: 'Unauthorized.' }, 401)
      if (request.method === 'GET' && url.pathname === '/subs') return await handleSubs(request, env)
      if (request.method === 'POST' && url.pathname === '/claim') return await handleClaim(request, env, true)
      if (request.method === 'POST' && url.pathname === '/unclaim') return await handleClaim(request, env, false)
      if (request.method === 'POST' && url.pathname === '/prune') return await handlePrune(request, env)
      if (request.method === 'GET' && url.pathname === '/state') return await handleStateGet(env)
      if (request.method === 'POST' && url.pathname === '/state') return await handleStatePost(request, env)
      return json({ ok: false, error: 'Not found.' }, 404)
    } catch (err) {
      return json({ ok: false, error: 'Server error.' }, 500)
    }
  }
}
