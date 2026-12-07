/** Major League Harrow scores live in mlh-live/src/app.tsx on main, not on a feed branch.
 *  A result is a final. Quarter arrays are there if a later paste fills them in over time.
 *  There is no live play-by-play feed. */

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

export function diffResults(prev, next) {
  const before = new Map((prev || []).map((r) => [gameKey(r), r]))
  const events = []
  for (const r of next || []) {
    const old = before.get(gameKey(r))
    if (!old) {
      events.push(make(r, { kind: 'final' }))
      continue
    }
    const grew = Math.max(r.hq.length, r.aq.length) > Math.max(old.hq.length, old.aq.length)
    if (grew) {
      const from = Math.max(old.hq.length, old.aq.length)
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
    if (r.hs !== old.hs || r.as !== old.as || r.ot !== old.ot) {
      if (!grew || Math.max(r.hq.length, r.aq.length) >= 4 || r.ot > 0) events.push(make(r, { kind: 'final' }))
    }
  }
  return events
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
