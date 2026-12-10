/** Tāhau board: the locked season in world-live/static/season, advanced by the clock. */

import { gunzipSync } from 'node:zlib'
import { diffGames } from './state.js'

/** A quiet gap this long means the checker was off (or its book could not be saved). Re-baseline instead of sending stale alerts. */
export const STALE_MS = 3 * 60 * 60 * 1000

function num(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

/** gzip+base64 season file. A bad file is an empty list. */
export function decodeSeason(text) {
  if (text == null || text === '') return []
  try {
    const raw = gunzipSync(Buffer.from(String(text).trim(), 'base64'))
    const data = JSON.parse(raw.toString('utf8'))
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

/**
 * Running score and segment, matching the page's ssnLive.
 * Side 0 is the away club. Any other side counts for the home club.
 */
export function liveFromPlan(plan, now) {
  if (!plan || !Number.isFinite(Number(plan.drop))) return { as: 0, hs: 0, st: '' }
  const t = (now - Number(plan.drop)) / 60000
  let as = 0
  let hs = 0
  for (const e of Array.isArray(plan.ev) ? plan.ev : []) {
    if (!Array.isArray(e) || e.length < 3) continue
    const min = Number(e[0])
    const pts = Number(e[2])
    if (!Number.isFinite(min) || !Number.isFinite(pts) || min > t) continue
    if (Number(e[1]) === 0) as += pts
    else hs += pts
  }
  let st = ''
  for (const x of Array.isArray(plan.seg) ? plan.seg : []) {
    if (!Array.isArray(x) || x.length < 3) continue
    if (t >= Number(x[1]) && t < Number(x[2])) st = String(x[0])
  }
  return { as, hs, st }
}

export function plansById(days) {
  const out = {}
  for (const day of Array.isArray(days) ? days : []) {
    for (const plan of Array.isArray(day) ? day : []) {
      if (plan && plan.id) out[plan.id] = plan
    }
  }
  return out
}

function row(f, fields) {
  return {
    key: `${f.kp || ''}${f.date}_${f.away}_${f.home}`,
    away: String(f.away),
    home: String(f.home),
    date: String(f.date),
    as: fields.as,
    hs: fields.hs,
    st: fields.st || '',
    dec: fields.dec || '',
    res: fields.res || '',
    final: !!fields.final
  }
}

export function parseBoard(raw) {
  if (!raw) return null
  let board = raw
  if (typeof raw === 'string') {
    try { board = JSON.parse(raw) } catch { return null }
  }
  if (!board || typeof board !== 'object' || Array.isArray(board)) return null
  if (!(Number(board.at) > 0)) return null
  const live = board.live && typeof board.live === 'object' && !Array.isArray(board.live) ? board.live : {}
  return { at: Number(board.at), live }
}

/** Last board from the worker book, including the copy stored on cursor for the current worker. */
export function worldPrev(book) {
  const direct = parseBoard(book && book.world)
  const cursor = book && book.cursor && book.cursor['world-board']
  const mirrored = parseBoard(cursor)
  if (direct && mirrored) return direct.at >= mirrored.at ? direct : mirrored
  return direct || mirrored || null
}

/**
 * Compare the board at `now` with the last check.
 * The first check, a clock step backward, and a gap longer than STALE_MS
 * record the board and return no events.
 */
export function worldStep(fixtures, plans, prev, now, league = 'world') {
  const list = Array.isArray(fixtures) ? fixtures : []
  const byId = plans && typeof plans === 'object' && !Array.isArray(plans) ? plans : {}
  const prior = prev && Number(prev.at) > 0 ? prev : null
  const at = prior ? Number(prior.at) : 0
  const baseline = !prior || now < at || (now - at > STALE_MS)
  const prevLive = !baseline && prior.live && typeof prior.live === 'object' && !Array.isArray(prior.live) ? prior.live : {}
  const live = {}
  const events = []
  for (const f of list) {
    if (!f || typeof f !== 'object') continue
    if (f._v && Number(f._v) > now) continue
    if (!f.away || !f.home || !f.date) continue
    const start = Number(f._d)
    const end = Number(f._e)
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue
    if (now < start) continue
    if (now >= end) {
      if (baseline) continue
      const fin = row(f, { as: num(f.as), hs: num(f.hs), dec: String(f.res || ''), res: String(f.res || ''), final: true })
      const was = prevLive[fin.key]
      if (was && !was.final) events.push(...diffGames({ [fin.key]: was }, { [fin.key]: fin }, league))
      else if (!was && end > at && end <= now) events.push(...diffGames({}, { [fin.key]: fin }, league))
      continue
    }
    const scored = liveFromPlan(byId[f.id], now)
    const cur = row(f, { as: scored.as, hs: scored.hs, st: scored.st, final: false })
    live[cur.key] = cur
    if (!baseline) {
      const was = prevLive[cur.key]
      events.push(...diffGames(was ? { [cur.key]: was } : {}, { [cur.key]: cur }, league))
    }
  }
  return { events: baseline ? [] : events, next: { at: now, live }, baseline }
}
