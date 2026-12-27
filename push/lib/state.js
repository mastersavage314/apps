/** Turn feed live.json / main.json into a small game map, then into alert events. */

const PERIOD_ID = {
  '2': 'p2',
  '3': 'p3',
  '4': 'p4',
  OT: 'ot',
  SO: 'so',
  INT1: 'end1',
  P1: 'end1',
  HALF: 'half',
  P2: 'half',
  INT3: 'end3',
  P3: 'end3',
  REG: 'reg'
}

function num(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

/** A missing or broken feed file is an empty document, not a crash. */
export function parseFeed(text) {
  if (text == null || text === '') return { docs: {} }
  let data
  try { data = JSON.parse(text) } catch { return { docs: {} } }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { docs: {} }
  if (!data.docs || typeof data.docs !== 'object' || Array.isArray(data.docs)) data.docs = {}
  return data
}

function goalsOf(box) {
  const rows = box && Array.isArray(box.g) ? box.g : []
  const out = []
  for (const row of rows) {
    if (!Array.isArray(row)) continue
    const side = Number(row[2])
    const pts = Number(row[3])
    if ((side !== 0 && side !== 1) || !Number.isFinite(pts) || pts <= 0) continue
    out.push({ side, pts, surge: !!row[6] })
  }
  return out
}

function betterBox(a, b) {
  if (!a) return b
  if (!b) return a
  if (!!b.fin !== !!a.fin) return b.fin ? b : a
  return String(b.at || '') >= String(a.at || '') ? b : a
}

function walk(file, live, finals, boxes) {
  const docs = file && file.docs
  if (!docs || typeof docs !== 'object') return
  for (const [path, doc] of Object.entries(docs)) {
    if (!doc || typeof doc !== 'object') continue
    if (path.startsWith('live/')) {
      if (!doc.away || !doc.home || !doc.date) continue
      const key = `${doc.date}_${doc.away}_${doc.home}`
      const prev = live[key]
      if (!prev || String(doc.at || '') >= String(prev.at || '')) live[key] = doc
    } else if (path.startsWith('nights/')) {
      const games = Array.isArray(doc.games) ? doc.games : []
      for (const g of games) {
        if (!g || !g.away || !g.home) continue
        const date = g.date || doc.date
        if (!date) continue
        finals[`${date}_${g.away}_${g.home}`] = { ...g, date }
      }
    } else if (path.startsWith('box/')) {
      const key = doc.k || (doc.d && doc.a && doc.h ? `${doc.d}_${doc.a}_${doc.h}` : '')
      if (!key) continue
      boxes[key] = betterBox(boxes[key], doc)
    }
  }
}

function gameFrom(doc, final, box) {
  const date = doc.date
  const key = `${date}_${doc.away}_${doc.home}`
  return {
    key,
    away: doc.away,
    home: doc.home,
    date,
    as: num(doc.as),
    hs: num(doc.hs),
    st: doc.st == null || doc.st === '' ? '' : String(doc.st),
    dec: final ? String(doc.dec || doc.res || '') : '',
    res: String(doc.res || doc.dec || ''),
    final: !!final,
    goals: goalsOf(box)
  }
}

export function extract(liveJson, mainJson) {
  const live = {}
  const finals = {}
  const boxes = {}
  walk(liveJson, live, finals, boxes)
  walk(mainJson, live, finals, boxes)
  const games = {}
  for (const [key, doc] of Object.entries(finals)) games[key] = gameFrom(doc, true, boxes[key])
  for (const [key, doc] of Object.entries(live)) {
    if (!games[key]) games[key] = gameFrom(doc, false, boxes[key])
  }
  return games
}

function idOf(ev) {
  if (ev.kind === 'start') return `${ev.league}:${ev.key}:start`
  if (ev.kind === 'final') return `${ev.league}:${ev.key}:final:${ev.as}-${ev.hs}:${ev.dec || 'R'}`
  if (ev.kind === 'period') return `${ev.league}:${ev.key}:period:${ev.period}`
  return `${ev.league}:${ev.key}:score:${ev.as}-${ev.hs}`
}

function make(league, g, fields) {
  const ev = {
    league,
    key: g.key,
    teams: [g.away, g.home],
    away: g.away,
    home: g.home,
    as: g.as,
    hs: g.hs,
    st: g.st || '',
    dec: g.dec || '',
    res: g.res || '',
    sport: league === 'world' ? 'tahau' : 'cleek',
    ...fields
  }
  ev.id = idOf(ev)
  return ev
}

function sumSide(goals, side) {
  return goals.reduce((t, g) => t + (g.side === side ? g.pts : 0), 0)
}

function addedGoals(prev, next) {
  const oldG = prev.goals || []
  const newG = next.goals || []
  if (newG.length < oldG.length) return null
  for (let i = 0; i < oldG.length; i++) {
    if (oldG[i].side !== newG[i].side || oldG[i].pts !== newG[i].pts) return null
  }
  return newG.slice(oldG.length)
}

function scoreEvents(prev, next, league) {
  const da = next.as - prev.as
  const dh = next.hs - prev.hs
  if (da === 0 && dh === 0) return []
  if (da < 0 || dh < 0) return [make(league, next, { kind: 'score', correction: true })]
  const added = addedGoals(prev, next)
  if (added && added.length && sumSide(added, 0) === da && sumSide(added, 1) === dh) {
    let as = prev.as
    let hs = prev.hs
    return added.map(g => {
      if (g.side === 0) as += g.pts
      else hs += g.pts
      return make(league, next, { kind: 'score', as, hs, pts: g.pts, side: g.side, surge: g.surge })
    })
  }
  return [make(league, next, { kind: 'score', da, dh })]
}

export function diffGames(prevGames, nextGames, league) {
  const keys = [...new Set([...Object.keys(prevGames || {}), ...Object.keys(nextGames || {})])].sort()
  const events = []
  for (const key of keys) {
    const prev = prevGames[key]
    const next = nextGames[key]
    if (next && next.final && prev && prev.final) continue
    if (next && next.final) {
      // A final below the last live score is a rescaled game: the final alert says it all, no correction first.
      if (prev && !prev.final && next.as >= prev.as && next.hs >= prev.hs) events.push(...scoreEvents(prev, next, league))
      events.push(make(league, next, { kind: 'final' }))
      continue
    }
    if (!next) continue
    if (!prev) {
      const strike = next.as === 0 && next.hs === 0 && (next.st === '' || next.st === '1')
      events.push(make(league, next, { kind: 'start', strike }))
      continue
    }
    events.push(...scoreEvents(prev, next, league))
    if (next.st && next.st !== prev.st && PERIOD_ID[next.st]) {
      events.push(make(league, next, { kind: 'period', period: PERIOD_ID[next.st] }))
    }
  }
  return events
}

export function diffFeeds(prevLive, prevMain, nextLive, nextMain, league) {
  return diffGames(extract(prevLive, prevMain), extract(nextLive, nextMain), league)
}

export function forTeams(events, teamIds) {
  const set = new Set(teamIds || [])
  return events.filter(ev => ev.teams.some(t => set.has(t)))
}

const ALERT_KINDS = new Set(['start', 'score', 'period', 'final'])

/** False only when this phone explicitly switched that alert type off.
 * Harrow kinds (kickoff, quarter) are not in this set, so a prefs object cannot silence them. */
function typeOff(prefs, kind) {
  if (!prefs || typeof prefs !== 'object' || Array.isArray(prefs)) return false
  if (!ALERT_KINDS.has(kind)) return false
  return prefs[kind] === false
}

function clubOff(prefs, id) {
  if (!prefs || typeof prefs !== 'object' || Array.isArray(prefs)) return false
  const clubs = prefs.clubs
  if (!clubs || typeof clubs !== 'object' || Array.isArray(clubs)) return false
  return clubs[id] === false
}

/** A phone hears an event for its own app, unless that alert type is off
 * or every club in the game is switched off. No prefs means all on. */
export function subWants(sub, ev) {
  if (!sub || !ev || sub.league !== ev.league) return false
  if (typeOff(sub.prefs, ev.kind)) return false
  const teams = (sub.teams || []).filter(id => !clubOff(sub.prefs, id))
  return forTeams([ev], teams).length > 0
}
