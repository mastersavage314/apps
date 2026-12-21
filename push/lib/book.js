/** Shape of the worker's book, and the body of a save. Missing lists are empty. */

function worldState(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { at: 0, live: {} }
  const live = raw.live && typeof raw.live === 'object' && !Array.isArray(raw.live) ? raw.live : {}
  return { at: Number(raw.at) || 0, live }
}

export function normalizeBook(raw) {
  const book = raw && typeof raw === 'object' ? raw : {}
  return {
    subs: Array.isArray(book.subs) ? book.subs : [],
    cursor: book.cursor && typeof book.cursor === 'object' && !Array.isArray(book.cursor) ? book.cursor : {},
    sent: Array.isArray(book.sent) ? book.sent : [],
    kickChecked: Number(book.kickChecked) || 0,
    world: worldState(book.world)
  }
}

/** Accept `{ ok, book }`, a bare book, or anything empty. */
export function bookFromResponse(body) {
  if (!body || typeof body !== 'object') return normalizeBook(null)
  if (body.book && typeof body.book === 'object') return normalizeBook(body.book)
  if (Array.isArray(body.subs) || body.cursor || Array.isArray(body.sent)) return normalizeBook(body)
  return normalizeBook(null)
}

/**
 * Fields worth writing. A first-run baseline is only a cursor, so `sent` and
 * `drop` are absent. Returns null when there is nothing to store.
 */
export function saveBody(patch) {
  const src = patch && typeof patch === 'object' ? patch : {}
  const sent = Array.isArray(src.sent) ? src.sent : []
  const drop = Array.isArray(src.drop) ? src.drop : []
  const cursor = src.cursor && typeof src.cursor === 'object' && !Array.isArray(src.cursor) ? src.cursor : null
  const kick = Number.isFinite(src.kickChecked) ? src.kickChecked : null
  const world = src.world && typeof src.world === 'object' && !Array.isArray(src.world) && Number(src.world.at) > 0
    ? { at: Number(src.world.at), live: src.world.live && typeof src.world.live === 'object' && !Array.isArray(src.world.live) ? src.world.live : {} }
    : null
  if (!sent.length && !drop.length && !cursor && kick == null && !world) return null
  const body = {}
  if (sent.length) body.sent = sent
  if (drop.length) body.drop = drop
  if (cursor && Object.keys(cursor).length) body.cursor = cursor
  if (kick != null) body.kickChecked = kick
  if (world) body.world = world
  if (!body.sent && !body.drop && !body.cursor && body.kickChecked == null && !body.world) return null
  return body
}

/** Hide secret values if a stack or a library error happens to include them. */
export function redact(text, env = process.env) {
  let out = text == null ? '' : String(text)
  const keys = ['VAPID_PRIVATE_KEY', 'PUSH_TOKEN', 'PUSH_DISPATCH_SECRET', 'VAPID_SUBJECT', 'PUSH_WORKER_URL']
  for (const key of keys) {
    const value = env[key]
    if (typeof value === 'string' && value.length >= 8) out = out.split(value).join(`[${key}]`)
  }
  return out
}

export function failureText(err, env = process.env) {
  const stack = err && err.stack ? err.stack : (err && err.message ? err.message : String(err))
  return redact(stack, env)
}

/*
 * Cloudflare's free KV allows 1,000 writes a day for the whole account, shared with the Live
 * Activity server. Every run used to save the book even when nothing had changed (the board
 * timestamps and kickChecked move every run), about 290 writes a day. A save is worth a write only
 * when it records an alert, drops a phone, moves a feed, or a board's games changed. Otherwise the
 * timestamps are refreshed at most every REFRESH_MS, well inside the 3-hour STALE_MS re-baseline.
 */
export const REFRESH_MS = 90 * 60 * 1000

function boardOf(raw) {
  let b = raw
  if (typeof raw === 'string') {
    try { b = JSON.parse(raw) } catch { return null }
  }
  if (!b || typeof b !== 'object' || Array.isArray(b) || !(Number(b.at) > 0)) return null
  return { at: Number(b.at), live: b.live && typeof b.live === 'object' ? b.live : {} }
}

function boardWorthSaving(before, next, now) {
  const a = boardOf(before)
  const b = boardOf(next)
  if (!a || !b) return true
  if (JSON.stringify(a.live) !== JSON.stringify(b.live)) return true
  return now - a.at > REFRESH_MS
}

/** `before` is the book as it was read at the start of the run (cursor, world, kickChecked). */
export function worthSaving(pending, before, now) {
  const p = pending && typeof pending === 'object' ? pending : {}
  if ((Array.isArray(p.sent) && p.sent.length) || (Array.isArray(p.drop) && p.drop.length)) return true
  const prevCursor = (before && before.cursor) || {}
  for (const [k, v] of Object.entries(p.cursor || {})) {
    if (k.endsWith('-board')) {
      if (boardWorthSaving(prevCursor[k], v, now)) return true
    } else if (prevCursor[k] !== v) {
      return true
    }
  }
  if (p.world && boardWorthSaving(before && before.world, p.world, now)) return true
  if (Number.isFinite(p.kickChecked)) {
    const k = Number(before && before.kickChecked) || 0
    if (!k || now - k > REFRESH_MS) return true
  }
  return false
}
