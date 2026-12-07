/** Shape of the worker's book, and the body of a save. Missing lists are empty. */

export function normalizeBook(raw) {
  const book = raw && typeof raw === 'object' ? raw : {}
  return {
    subs: Array.isArray(book.subs) ? book.subs : [],
    cursor: book.cursor && typeof book.cursor === 'object' && !Array.isArray(book.cursor) ? book.cursor : {},
    sent: Array.isArray(book.sent) ? book.sent : [],
    kickChecked: Number(book.kickChecked) || 0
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
  if (!sent.length && !drop.length && !cursor && kick == null) return null
  const body = {}
  if (sent.length) body.sent = sent
  if (drop.length) body.drop = drop
  if (cursor && Object.keys(cursor).length) body.cursor = cursor
  if (kick != null) body.kickChecked = kick
  if (!body.sent && !body.drop && !body.cursor && body.kickChecked == null) return null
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
