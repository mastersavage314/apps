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
  const base = pts === 1 ? 'Penalty shot' : pts === 3 ? 'Three-point goal' : 'Goal'
  if (surge && pts !== 1) return `${base} on a surge play`
  return base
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
  if (delta === 1 || delta === 2 || delta === 3) {
    return { title: titleScore, body: `${playWord(delta, false)}, ${club.name}${bit}. ${line}`, url, tag }
  }
  return { title: titleScore, body: `${club.name} scored ${delta} points${bit}. ${line}`, url, tag }
}
