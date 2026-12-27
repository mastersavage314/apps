import { teamOf } from './names.js'

const RUNNING = {
  '1': 'in the first period',
  '2': 'in the second period',
  '3': 'in the third period',
  '4': 'in the fourth period',
  OT: 'in overtime',
  SO: 'in the shootout',
  HALF: 'at halftime',
  P2: 'at halftime',
  INT1: 'at the end of the first',
  P1: 'at the end of the first',
  INT3: 'at the end of the third',
  P3: 'at the end of the third',
  REG: 'at the end of regulation'
}

const PERIOD = {
  p2: ['Second period', 'Second period'],
  p3: ['Third period', 'Third period'],
  p4: ['Fourth period', 'Fourth period'],
  ot: ['Overtime', 'Overtime'],
  so: ['Shootout', 'The shootout is on'],
  end1: ['End of the first', 'End of the first'],
  half: ['Halftime', 'Halftime'],
  end3: ['End of the third', 'End of the third'],
  reg: ['End of regulation', 'Regulation is over, and this one is going to overtime']
}

function scoreSentence(away, home, as, hs) {
  if (as === hs) return `The score is tied, ${as}-${hs}.`
  const lead = as > hs ? away : home
  const trail = as > hs ? home : away
  const hi = Math.max(as, hs)
  const lo = Math.min(as, hs)
  return `The ${lead.nick} lead the ${trail.nick}, ${hi}-${lo}.`
}

function scoreTitle(away, home, as, hs) {
  if (as === hs) return `${away.nick} ${as}, ${home.nick} ${hs}`
  const lead = as > hs ? away : home
  const trail = as > hs ? home : away
  return `${lead.nick} ${Math.max(as, hs)}, ${trail.nick} ${Math.min(as, hs)}`
}

function playWord(pts, surge) {
  // Every goal is worth 1 (Dec 27 2026), so a bigger jump between two checks is that many goals.
  const base = pts > 1 ? `${pts} goals` : 'Goal'
  return surge ? `${base} on a surge play` : base
}

function place(st) {
  return RUNNING[st] || ''
}

function finalLine(dec) {
  if (dec === 'OT') return 'Final in overtime.'
  if (dec === 'SO') return 'Final in a shootout.'
  return 'Final.'
}

export function describe(ev, rosterMap) {
  const away = teamOf(rosterMap, ev.away)
  const home = teamOf(rosterMap, ev.home)
  const url = `./#box-${ev.key}`
  const tag = ev.id
  const line = scoreSentence(away, home, ev.as, ev.hs)
  const titleScore = scoreTitle(away, home, ev.as, ev.hs)

  if (ev.kind === 'start' && ev.strike) {
    const at = home.arena ? `Strike-off at ${home.arena}.` : 'Strike-off.'
    return { title: 'Strike-off', body: `${at} ${away.name} at the ${home.name}.`, url, tag }
  }
  if (ev.kind === 'start') {
    const where = place(ev.st)
    const head = where ? `Underway, ${where}.` : 'Underway.'
    return { title: titleScore, body: `${head} ${away.name} at the ${home.name}. ${line}`, url, tag }
  }
  if (ev.kind === 'final') {
    const lead = finalLine(ev.dec)
    let body
    if (ev.as === ev.hs) body = `${lead} ${away.name} and the ${home.name} finish tied, ${ev.as}-${ev.hs}.`
    else {
      const winner = ev.as > ev.hs ? away : home
      const loser = ev.as > ev.hs ? home : away
      body = `${lead} ${winner.name} ${Math.max(ev.as, ev.hs)}, ${loser.name} ${Math.min(ev.as, ev.hs)}.`
    }
    return { title: `Final: ${titleScore}`, body, url, tag }
  }
  if (ev.kind === 'period') {
    const pair = PERIOD[ev.period] || ['Update', 'Update']
    return { title: pair[0], body: `${pair[1]}. ${away.name} ${ev.as}, ${home.name} ${ev.hs}.`, url, tag }
  }
  if (ev.correction) {
    return { title: `Correction: ${titleScore}`, body: `Correction. ${away.name} ${ev.as}, ${home.name} ${ev.hs}.`, url, tag }
  }
  const where = place(ev.st)
  const bit = where ? `, ${where}` : ''
  if (ev.pts) {
    const club = ev.side === 1 ? home : away
    return {
      title: titleScore,
      body: `${playWord(ev.pts, ev.surge)}, ${club.name}${bit}. ${line}`,
      url,
      tag
    }
  }
  if ((ev.da || 0) > 0 && (ev.dh || 0) > 0) {
    return { title: titleScore, body: `Both sides scored. ${away.name} ${ev.as}, ${home.name} ${ev.hs}.`, url, tag }
  }
  const delta = (ev.da || 0) > 0 ? ev.da : ev.dh
  const club = (ev.da || 0) > 0 ? away : home
  if (delta === 1) {
    return { title: titleScore, body: `${playWord(delta, false)}, ${club.name}${bit}. ${line}`, url, tag }
  }
  return { title: titleScore, body: `${club.name} scored ${delta} goals${bit}. ${line}`, url, tag }
}

const QWORD = ['first', 'second', 'third', 'fourth']

function harrowLine(home, away, hs, as) {
  const hn = home.nick || home.name
  const an = away.nick || away.name
  if (hs === as) return { title: `${hn} ${hs}, ${an} ${as}`, body: `${home.name} and the ${away.name} are tied, ${hs}–${as}.` }
  const lead = hs > as ? home : away
  const trail = hs > as ? away : home
  const hi = Math.max(hs, as)
  const lo = Math.min(hs, as)
  return { title: `${lead.nick || lead.name} ${hi}, ${trail.nick || trail.name} ${lo}`, body: `${lead.name} ${hi}, ${trail.name} ${lo}.` }
}

/** Harrow copy: kickoff, quarters, final. Not cleek. */
const HARROW_ROUND = { 25: 'Wild Card', 26: 'Divisional round', 27: 'Conference championship', 28: 'Giga Bowl XLVI' }
function harrowRound(w) { return HARROW_ROUND[w] || `Week ${w}` }

export function describeMlh(ev, teams) {
  const home = teams[ev.home] || { name: ev.home, nick: ev.home }
  const away = teams[ev.away] || { name: ev.away, nick: ev.away }
  const url = './'
  const tag = ev.id
  if (ev.kind === 'kick') {
    return { title: 'Kickoff', body: `${harrowRound(ev.w)} kickoff. The ${away.name} ${ev.w === 28 ? 'against' : 'at'} the ${home.name}.`, url, tag }
  }
  const line = harrowLine(home, away, ev.hs, ev.as)
  if (ev.kind === 'quarter') {
    const which = QWORD[ev.quarter - 1] || 'overtime'
    const label = ev.quarter <= 4 ? `End of the ${which} quarter` : 'Overtime'
    return { title: label, body: `${label}. ${home.name} ${ev.hs}, ${away.name} ${ev.as}.`, url, tag }
  }
  const head = (HARROW_ROUND[ev.w] ? `${HARROW_ROUND[ev.w]}. ` : '') + (ev.ot > 0 ? 'Final in overtime.' : 'Final.')
  return { title: `Final: ${line.title}`, body: `${head} ${line.body}`, url, tag }
}

const TAH_PERIOD = {
  p2: 'P2',
  p3: 'P3',
  p4: 'P4',
  ot: 'OT',
  so: 'Shootout',
  end1: '1st Int',
  half: 'Halftime',
  end3: '3rd Int',
  reg: 'End of regulation'
}

const TAH_RUNNING = {
  '1': 'P1',
  '2': 'P2',
  '3': 'P3',
  '4': 'P4',
  OT: 'OT',
  SO: 'Shootout',
  HALF: 'Halftime',
  P2: 'Halftime',
  INT1: '1st Int',
  P1: '1st Int',
  INT3: '3rd Int',
  P3: '3rd Int',
  REG: 'End of regulation'
}

function tahauLine(away, home, as, hs) {
  if (as === hs) return { title: `${away.nick} ${as}, ${home.nick} ${hs}`, body: `${away.name} and ${home.name} are tied, ${as}-${hs}.` }
  const lead = as > hs ? away : home
  const trail = as > hs ? home : away
  const hi = Math.max(as, hs)
  const lo = Math.min(as, hs)
  return { title: `${lead.nick} ${hi}, ${trail.nick} ${lo}`, body: `The ${lead.nick} lead ${trail.nick}, ${hi}-${lo}.` }
}

function tahauFinal(dec) {
  if (dec === 'OT') return 'Final, overtime.'
  if (dec === 'SO') return 'Final, shootout.'
  if (dec === 'TIE') return 'Final, tied.'
  return 'Final.'
}

/** Tāhau copy: match, the on-screen period labels, and final. */
export function describeWorld(ev, clubs) {
  const away = clubs[ev.away] || { name: ev.away, nick: ev.away, arena: '' }
  const home = clubs[ev.home] || { name: ev.home, nick: ev.home, arena: '' }
  const url = './#/matches'
  const tag = ev.id
  const line = tahauLine(away, home, ev.as, ev.hs)
  if (ev.kind === 'start' && ev.strike) {
    const where = home.arena ? `The match is on at ${home.arena}.` : 'The match is on.'
    return { title: 'Match on', body: `${where} ${away.name} at ${home.name}.`, url, tag }
  }
  if (ev.kind === 'start') {
    const per = TAH_RUNNING[ev.st]
    const head = per ? `Under way, ${per}.` : 'Under way.'
    return { title: line.title, body: `${head} ${away.name} at ${home.name}. ${line.body}`, url, tag }
  }
  if (ev.kind === 'final') {
    const head = tahauFinal(ev.res || ev.dec)
    return { title: `Final: ${line.title}`, body: `${head} ${line.body}`, url, tag }
  }
  if (ev.kind === 'period') {
    const label = TAH_PERIOD[ev.period] || 'Update'
    return { title: label, body: `${label}. ${away.name} ${ev.as}, ${home.name} ${ev.hs}.`, url, tag }
  }
  if (ev.correction) {
    return { title: `Correction: ${line.title}`, body: `Correction. ${away.name} ${ev.as}, ${home.name} ${ev.hs}.`, url, tag }
  }
  const per = TAH_RUNNING[ev.st]
  const bit = per ? `, ${per}` : ''
  if ((ev.da || 0) > 0 && (ev.dh || 0) > 0 && !ev.pts) {
    return { title: line.title, body: `Both clubs scored. ${away.name} ${ev.as}, ${home.name} ${ev.hs}.`, url, tag }
  }
  const delta = Number(ev.pts || ((ev.da || 0) > 0 ? ev.da : ev.dh)) || 0
  const club = ev.pts ? (ev.side === 1 ? home : away) : ((ev.da || 0) > 0 ? away : home)
  const word = delta === 1 ? 'point' : 'points'
  return { title: line.title, body: `${club.name}, ${delta} ${word}${bit}. ${line.body}`, url, tag }
}
