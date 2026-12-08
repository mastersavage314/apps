/**
 * One small list of push subscriptions for a couple of phones.
 * The browser can add or remove its own subscription. A GitHub Action
 * reads the list with TOKEN and writes which alerts were already sent.
 * The token never goes in the app.
 */

import { startAlertRun } from './lib/dispatch.js'
import { prefsForSave } from './lib/prefs.js'

const LEAGUES = new Set(['ncl', 'acl', 'eccl', 'mlh', 'world'])
const MAX_SUBS = 16
const MAX_TEAMS = 200
const PUSH_HOSTS = [
  (h) => h === 'web.push.apple.com' || h.endsWith('.push.apple.com'),
  (h) => h === 'fcm.googleapis.com',
  (h) => h === 'updates.push.services.mozilla.com',
  (h) => h === 'notify.windows.com' || h.endsWith('.notify.windows.com')
]

function allowOrigin(origin) {
  if (origin === 'https://mastersavage314.github.io') return origin
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '')) return origin
  return ''
}

function corsHeaders(origin) {
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, PUT, POST, OPTIONS',
    'access-control-allow-headers': 'authorization, content-type',
    vary: 'Origin'
  }
}

function json(body, status, origin) {
  const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  if (origin) Object.assign(headers, corsHeaders(origin))
  return new Response(JSON.stringify(body), { status, headers })
}

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

function authed(request, env) {
  const secret = env.TOKEN || ''
  if (!secret) return false
  const header = request.headers.get('authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  return timingSafeEqual(token, secret)
}

function worldState(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { at: 0, live: {} }
  const live = raw.live && typeof raw.live === 'object' && !Array.isArray(raw.live) ? raw.live : {}
  return { at: Number(raw.at) || 0, live }
}

function emptyBook() {
  return { subs: [], cursor: {}, sent: [], kickChecked: 0, world: { at: 0, live: {} } }
}

async function readBook(env) {
  const raw = await env.SUBS.get('book')
  if (!raw) return emptyBook()
  try {
    const book = JSON.parse(raw)
    return {
      subs: Array.isArray(book.subs) ? book.subs : [],
      cursor: book.cursor && typeof book.cursor === 'object' ? book.cursor : {},
      sent: Array.isArray(book.sent) ? book.sent : [],
      kickChecked: Number(book.kickChecked) || 0,
      world: worldState(book.world)
    }
  } catch {
    return emptyBook()
  }
}

async function writeBook(env, book) {
  await env.SUBS.put('book', JSON.stringify(book))
}

function pushHostOk(endpoint) {
  let url
  try { url = new URL(endpoint) } catch { return false }
  if (url.protocol !== 'https:') return false
  return PUSH_HOSTS.some((fn) => fn(url.hostname))
}

function keyOk(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{16,200}$/.test(value)
}

function teamsOk(teams) {
  return Array.isArray(teams) && teams.length <= MAX_TEAMS && teams.every((id) => typeof id === 'string' && /^[A-Za-z][A-Za-z0-9-]{0,16}$/.test(id))
}

async function readJson(request, limit) {
  const text = await request.text()
  if (text.length > limit) throw new Error('too large')
  return text ? JSON.parse(text) : {}
}

async function handleSubscribe(request, env, origin) {
  let body
  try { body = await readJson(request, 20000) } catch { return json({ ok: false, error: 'Bad request.' }, 400, origin) }
  const sub = body.subscription || {}
  if (!LEAGUES.has(body.league) || !teamsOk(body.teams)) return json({ ok: false, error: 'Bad request.' }, 400, origin)
  if (!pushHostOk(sub.endpoint) || !sub.keys || !keyOk(sub.keys.p256dh) || !keyOk(sub.keys.auth)) {
    return json({ ok: false, error: 'That push subscription is not one this app can use.' }, 400, origin)
  }
  const book = await readBook(env)
  const prev = book.subs.find((s) => s.endpoint === sub.endpoint)
  const saved = prefsForSave(body, prev)
  if (saved.error) return json({ ok: false, error: 'Bad request.' }, 400, origin)
  const row = {
    endpoint: sub.endpoint,
    keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    league: body.league,
    teams: body.teams,
    updated: new Date().toISOString()
  }
  if (saved.prefs) row.prefs = saved.prefs
  const rest = book.subs.filter((s) => s.endpoint !== row.endpoint)
  rest.push(row)
  book.subs = rest.slice(-MAX_SUBS)
  await writeBook(env, book)
  return json({ ok: true }, 200, origin)
}

async function handleUnsubscribe(request, env, origin) {
  let body
  try { body = await readJson(request, 4000) } catch { return json({ ok: false, error: 'Bad request.' }, 400, origin) }
  if (typeof body.endpoint !== 'string') return json({ ok: false, error: 'Bad request.' }, 400, origin)
  const book = await readBook(env)
  book.subs = book.subs.filter((s) => s.endpoint !== body.endpoint)
  await writeBook(env, book)
  return json({ ok: true }, 200, origin)
}

async function handlePut(request, env) {
  let body
  try { body = await readJson(request, 200000) } catch { return json({ ok: false, error: 'Bad request.' }, 400) }
  const book = await readBook(env)
  if (body.cursor && typeof body.cursor === 'object') Object.assign(book.cursor, body.cursor)
  if (Array.isArray(body.sent)) {
    const merged = book.sent.concat(body.sent.filter((id) => typeof id === 'string' && id.length < 200))
    book.sent = merged.slice(-500)
  }
  if (Number.isFinite(body.kickChecked)) book.kickChecked = body.kickChecked
  if (body.world && typeof body.world === 'object' && !Array.isArray(body.world) && Number(body.world.at) > 0) {
    book.world = worldState(body.world)
  }
  if (Array.isArray(body.drop)) {
    const gone = new Set(body.drop.filter((e) => typeof e === 'string'))
    book.subs = book.subs.filter((s) => !gone.has(s.endpoint))
  }
  await writeBook(env, book)
  return json({ ok: true }, 200)
}

export default {
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(startAlertRun(env).then((result) => {
      if (!result.started) console.log('Alert clock is waiting for the GH_DISPATCH_TOKEN secret.')
    }))
  },
  async fetch(request, env) {
    const url = new URL(request.url)
    const origin = allowOrigin(request.headers.get('origin') || '')
    if (request.method === 'OPTIONS') {
      if (!origin) return new Response(null, { status: 403 })
      // 204 must not carry a body. Building it through json() throws in Workers (error 1101).
      return new Response(null, { status: 204, headers: corsHeaders(origin) })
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
      if (!authed(request, env)) return json({ ok: false, error: 'Unauthorized.' }, 401)
      if (request.method === 'GET' && url.pathname === '/book') return json({ ok: true, book: await readBook(env) }, 200)
      if (request.method === 'PUT' && url.pathname === '/book') return await handlePut(request, env)
      return json({ ok: false, error: 'Not found.' }, 404)
    } catch {
      return json({ ok: false, error: 'Server error.' }, 500)
    }
  }
}
