/** Team names for alert copy. Nick is the club name with the city taken off, matching the apps. */
export function nick(name, city) {
  const n = String(name || '').trim()
  const c = String(city || '').trim()
  if (c && n.startsWith(c)) {
    const rest = n.slice(c.length).trim()
    if (rest) return rest
  }
  const parts = n.split(/\s+/).filter(Boolean)
  return parts.length ? parts[parts.length - 1] : n
}

export function roster(teams) {
  const out = {}
  for (const [code, raw] of Object.entries(teams || {})) {
    const name = (raw && raw.name) || code
    const city = (raw && raw.city) || ''
    out[code] = {
      code,
      name,
      city,
      nick: nick(name, city),
      arena: (raw && raw.arena) || ''
    }
  }
  return out
}

export function teamOf(rosterMap, code) {
  return rosterMap[code] || { code, name: code, city: '', nick: code, arena: '' }
}
