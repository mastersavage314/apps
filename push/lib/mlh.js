/** Major League Harrow scores live in mlh-live/src/app.tsx on main, not on a feed branch.
 *  A result is a final. Quarter arrays are there if a later paste fills them in over time.
 *  There is no live play-by-play feed.
 *  Since Dec 27, 2026 the whole 2027 season is locked in mlh-live/static/season.txt (gzip, base64). It is
 *  secret: a final is an alert only once its game is over, by the same clock the page uses. */
import { gunzipSync } from 'node:zlib'

const QNAME = ['first', 'second', 'third', 'fourth']

function sliceArray(src, marker) {
  const at = src.indexOf(marker)
  if (at < 0) return null
  const eq = src.indexOf('=', at)
  if (eq < 0) return null
  const open = src.indexOf('[', eq)
  if (open < 0) return null
  let depth = 0
  for (let i = open; i < src.length; i++) {
    const c = src[i]
    if (c === '[') depth++
    else if (c === ']') {
      depth--
      if (depth === 0) return src.slice(open, i + 1)
    }
  }
  return null
}

function readArray(src, marker) {
  const text = sliceArray(src, marker)
  if (!text) return []
  return Function(`"use strict"; return (${text});`)()
}

function readString(src, name) {
  const m = src.match(new RegExp(`const ${name} = "([^"]*)"`))
  return m ? m[1] : ''
}

export function parseMlh(src) {
  const teams = {}
  const re = /\{\s*id:\s*"([^"]+)",\s*city:\s*"([^"]+)",\s*nick:\s*(?:"([^"]*)"|null)/g
  let m
  while ((m = re.exec(src))) {
    teams[m[1]] = { id: m[1], city: m[2], nick: m[3] || '', name: m[3] ? `${m[2]} ${m[3]}` : m[2] }
  }
  const sched = readString(src, 'SCHED_RAW').split(';').filter(Boolean)
  const kicks = readString(src, 'KICK_RAW').split(';').filter(Boolean)
  const schedule = sched.map((row, i) => {
    const p = row.split(',')
    const k = (kicks[i] || '').split(',')
    return {
      w: Number(p[0]),
      h: p[1],
      a: p[2],
      date: k[0] || '',
      et: k[2] || '',
      ms: kickMs(k[0] || '', k[2] || '')
    }
  }).filter((g) => g.h && g.a && g.ms)
  const results = readArray(src, 'RESULTS').map(normResult).filter(Boolean)
  return { teams, schedule, results }
}

export function kickMs(date, hhmm) {
  if (!date || !hhmm || hhmm.length < 4) return 0
  const off = date < '2027-03-14' ? '-05:00' : '-04:00'
  const ms = Date.parse(`${date}T${hhmm.slice(0, 2)}:${hhmm.slice(2)}:00${off}`)
  return Number.isFinite(ms) ? ms : 0
}

function normResult(r) {
  if (!r || !r.h || !r.a || !r.w) return null
  return {
    w: Number(r.w),
    h: r.h,
    a: r.a,
    hs: Number(r.hs) || 0,
    as: Number(r.as) || 0,
    hq: Array.isArray(r.hq) ? r.hq.map(Number) : [],
    aq: Array.isArray(r.aq) ? r.aq.map(Number) : [],
    ot: Number(r.ot) || 0
  }
}

function gameKey(r) {
  return `${r.w}_${r.h}_${r.a}`
}

function through(arr, n) {
  return arr.slice(0, n).reduce((t, x) => t + (Number(x) || 0), 0)
}

function make(r, fields) {
  const ev = {
    league: 'mlh',
    sport: 'harrow',
    key: gameKey(r),
    teams: [r.h, r.a],
    home: r.h,
    away: r.a,
    w: r.w,
    hs: r.hs,
    as: r.as,
    ot: r.ot || 0,
    ...fields
  }
  ev.id = idOf(ev)
  return ev
}

function idOf(ev) {
  if (ev.kind === 'kick') return `mlh:${ev.key}:kick`
  if (ev.kind === 'quarter') return `mlh:${ev.key}:q:${ev.quarter}`
  return `mlh:${ev.key}:final:${ev.hs}-${ev.as}`
}

function quarters(r) {
  return {
    hq: r && Array.isArray(r.hq) ? r.hq : [],
    aq: r && Array.isArray(r.aq) ? r.aq : []
  }
}

export function diffResults(prev, next) {
  const before = new Map()
  for (const r of Array.isArray(prev) ? prev : []) {
    if (r && r.h && r.a) before.set(gameKey(r), r)
  }
  const events = []
  for (const raw of Array.isArray(next) ? next : []) {
    if (!raw || !raw.h || !raw.a) continue
    const r = { ...raw, hq: quarters(raw).hq, aq: quarters(raw).aq, hs: Number(raw.hs) || 0, as: Number(raw.as) || 0, ot: Number(raw.ot) || 0, w: raw.w }
    const old = before.get(gameKey(r))
    if (!old) {
      events.push(make(r, { kind: 'final' }))
      continue
    }
    const prevQ = quarters(old)
    const grew = Math.max(r.hq.length, r.aq.length) > Math.max(prevQ.hq.length, prevQ.aq.length)
    if (grew) {
      const from = Math.max(prevQ.hq.length, prevQ.aq.length)
      const to = Math.max(r.hq.length, r.aq.length)
      for (let n = from; n < to; n++) {
        events.push(make(r, {
          kind: 'quarter',
          quarter: n + 1,
          hs: through(r.hq, n + 1),
          as: through(r.aq, n + 1)
        }))
      }
    }
    const oldHs = Number(old.hs) || 0
    const oldAs = Number(old.as) || 0
    const oldOt = Number(old.ot) || 0
    if (r.hs !== oldHs || r.as !== oldAs || r.ot !== oldOt) {
      if (!grew || Math.max(r.hq.length, r.aq.length) >= 4 || r.ot > 0) events.push(make(r, { kind: 'final' }))
    }
  }
  return events
}

export function parsePack(text) {
  try {
    const pack = JSON.parse(gunzipSync(Buffer.from(String(text || '').trim(), 'base64')).toString('utf8'))
    return pack && pack.v === 1 && Array.isArray(pack.g) && Array.isArray(pack.po) ? pack : null
  } catch { return null }
}

/** Playoff games whose matchup is known by now, as schedule rows. */
export function playoffsKnown(pack, now) {
  if (!pack) return []
  return pack.po.filter((x) => now >= x.vis).map((x) => ({ w: x.w, h: x.h, a: x.a, date: x.date, et: x.et, ms: kickMs(x.date, x.et) }))
}

/** Locked finals whose game ended after the last check. A long gap doesn't replay old ones. */
export const LATE_MS = 6 * 3600 * 1000
export function finalsDue(pack, schedule, checked, now) {
  if (!pack || !checked) return []
  const from = Math.max(checked, now - LATE_MS)
  const kick = new Map((schedule || []).map((g) => [gameKey(g), g.ms]))
  const row = (w, h, a, r) => ({ w, h, a, hs: r[0], as: r[1], ot: r[6] })
  const all = pack.g.map((x) => [row(x[0], x[1], x[2], x.slice(3)), kick.get(`${x[0]}_${x[1]}_${x[2]}`)])
    .concat(pack.po.map((x) => [row(x.w, x.h, x.a, x.r), kickMs(x.date, x.et)]))
  return all.map(([r, ms]) => [r, ms ? ms + pack.len * 60000 : 0])
    .filter(([, end]) => end > from && end <= now)
    .sort((x, y) => x[1] - y[1])
    .map(([r]) => make(r, { kind: 'final' }))
}

export function kickoffsDue(schedule, checked, now) {
  if (!checked) return []
  return (schedule || []).filter((g) => g.ms > checked && g.ms <= now).map((g) => {
    const ev = {
      league: 'mlh',
      sport: 'harrow',
      kind: 'kick',
      key: `${g.w}_${g.h}_${g.a}`,
      teams: [g.h, g.a],
      home: g.h,
      away: g.a,
      w: g.w,
      hs: 0,
      as: 0,
      ot: 0
    }
    ev.id = idOf(ev)
    return ev
  })
}
