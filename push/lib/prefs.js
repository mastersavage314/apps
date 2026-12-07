/** Alert choices stored on a phone's subscription.
 * Missing prefs, or a missing flag, means that alert is on.
 * `clubs` lists only clubs the phone switched off. */

const ALERTS = ['start', 'score', 'period', 'final']
const ID = /^[A-Za-z][A-Za-z0-9-]{0,16}$/

export function normalizePrefs(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const out = {}
  for (const key of ALERTS) {
    if (raw[key] === undefined) out[key] = true
    else if (typeof raw[key] === 'boolean') out[key] = raw[key]
    else return null
  }
  const clubs = {}
  if (raw.clubs !== undefined) {
    if (!raw.clubs || typeof raw.clubs !== 'object' || Array.isArray(raw.clubs)) return null
    const ids = Object.keys(raw.clubs)
    if (ids.length > 200) return null
    for (const id of ids) {
      if (!ID.test(id) || typeof raw.clubs[id] !== 'boolean') return null
      if (raw.clubs[id] === false) clubs[id] = false
    }
  }
  out.clubs = clubs
  return out
}

/** Keep a previous choice when an older app posts no prefs. Reject a bad prefs object. */
export function prefsForSave(body, prev) {
  const src = body && typeof body === 'object' ? body : {}
  if (!Object.prototype.hasOwnProperty.call(src, 'prefs')) {
    return { prefs: prev && prev.prefs ? prev.prefs : undefined }
  }
  const prefs = normalizePrefs(src.prefs)
  if (!prefs) return { error: true }
  return { prefs }
}
