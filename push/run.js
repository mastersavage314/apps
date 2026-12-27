/**
 * Sends alerts for a couple of phones.
 * Cleek leagues: diff live.json and main.json on feed-ncl, feed-acl, feed-eccl.
 * Harrow: diff RESULTS in mlh-live/src/app.tsx on main, and send a kickoff
 * once the scheduled time has passed. The locked 2027 finals are in mlh-live/static/season.txt;
 * each one is an alert only after its game is over (kickoff plus 3 and a half hours).
 * Tāhau: recompute the locked season in world-live/static/season on each run.
 * PWCL: the same, from pwcl-live/static/season, sent under the `world` subscriptions.
 * The first run only records where things stand, so old games do not all alert at once.
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import webpush from 'web-push'
import { bookFromResponse, failureText, saveBody, worthSaving } from './lib/book.js'
import { describe, describeMlh, describeWorld } from './lib/copy.js'
import { roster } from './lib/names.js'
import { diffResults, finalsDue, kickoffsDue, parseMlh, parsePack, playoffsKnown } from './lib/mlh.js'
import { diffFeeds, parseFeed, subWants } from './lib/state.js'
import { publicKeyFromPrivate } from './lib/vapid.js'
import { decodeSeason, parseBoard, plansById, worldPrev, worldStep } from './lib/world.js'

const HERE = dirname(fileURLToPath(import.meta.url))
function worldNames(json) {
  const out = {}
  function add(c) {
    if (!c || !c.id) return
    out[c.id] = { code: c.id, name: c.name || c.id, city: c.city || '', nick: c.nick || c.name || c.id, arena: c.arena || '' }
  }
  for (const L of (json && json.leagues) || []) {
    for (const c of L.clubs || []) add(c)
    if (L.second) for (const c of L.second.clubs || []) add(c)
  }
  return out
}

const FEEDS = [
  { branch: 'feed-ncl', league: 'ncl', folder: 'ncl-live' },
  { branch: 'feed-acl', league: 'acl', folder: 'acl-live' },
  { branch: 'feed-eccl', league: 'eccl', folder: 'eccl-live' }
]
const WORLD_FEED = {
  branch: 'feed-world',
  league: 'world',
  folder: 'world-live',
  namesFile: 'world-live/static/clubs.json',
  names: worldNames
}
const BATCH = 40

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
}

function hasCommit(sha) {
  try {
    git(['cat-file', '-e', `${sha}^{commit}`])
    return true
  } catch {
    return false
  }
}

function showText(sha, file) {
  return git(['show', `${sha}:${file}`])
}

function showJson(sha, file) {
  try {
    return parseFeed(showText(sha, file))
  } catch (err) {
    const line = err && err.message ? err.message.split('\n')[0] : String(err)
    console.log(`${String(sha).slice(0, 10)}:${file} unavailable (${line})`)
    return { docs: {} }
  }
}

function token() {
  return process.env.PUSH_TOKEN || process.env.PUSH_DISPATCH_SECRET || ''
}

let workerRoot = ''

function workerBase() {
  return workerRoot
}

async function worker(path, options = {}) {
  const res = await fetch(workerBase() + path, {
    method: options.method || 'GET',
    headers: {
      authorization: 'Bearer ' + token(),
      'content-type': 'application/json'
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  })
  const text = await res.text()
  let body = null
  try { body = text ? JSON.parse(text) : null } catch { body = null }
  if (!res.ok) throw new Error(`${path} ${res.status} ${text.slice(0, 180)}`)
  return body
}

function missingSetup(config) {
  const missing = []
  if (!process.env.VAPID_PRIVATE_KEY) missing.push('VAPID_PRIVATE_KEY')
  if (!token()) missing.push('PUSH_TOKEN')
  workerRoot = String(process.env.PUSH_WORKER_URL || (config && config.workerUrl) || '').replace(/\/$/, '')
  if (!workerRoot) missing.push('PUSH_WORKER_URL')
  if (!missing.length) return ''
  return `Alerts are not configured yet (missing ${missing.join(', ')}). Skipping. See push/README.md.`
}

function topic(id) {
  return createHash('sha256').update(id).digest('base64url').slice(0, 32)
}

export async function deliver(events, subs, namesFor, sent) {
  const drop = []
  const fresh = []
  const list = Array.isArray(events) ? events : []
  const phones = Array.isArray(subs) ? subs : []
  for (const ev of list) {
    if (sent.has(ev.id)) continue
    const clubs = namesFor(ev)
    const note = ev.sport === 'harrow' ? describeMlh(ev, clubs) : ev.sport === 'tahau' ? describeWorld(ev, clubs) : describe(ev, clubs)
    const payload = JSON.stringify({ title: note.title, body: note.body, url: note.url, tag: note.tag })
    const matches = phones.filter((sub) => subWants(sub, ev))
    let bad = 0
    for (const sub of matches) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: sub.keys },
          payload,
          { TTL: 21600, urgency: 'high', topic: topic(ev.id) }
        )
      } catch (err) {
        const code = err && err.statusCode
        if (code === 404 || code === 410) drop.push(sub.endpoint)
        else {
          bad++
          console.log(`${ev.league}: push ${code || 'error'} for ${ev.id}`)
        }
      }
    }
    if (bad > 0) throw new Error(`${ev.league}: alert ${ev.id} did not send`)
    sent.add(ev.id)
    fresh.push(ev.id)
  }
  return { ids: fresh, drop }
}

/*
 * Cloudflare's free KV allows 1,000 writes a day, and each save is one write.
 * So a run keeps every change in `pending` and writes the book once, at the end.
 * Alerts wait in `outbox` and go out only after that write succeeds, so a blocked
 * write sends nothing and the next run picks up from the last saved state.
 */
const pending = { cursor: {}, sent: [], drop: [] }
const outbox = []

async function save(patch) {
  const p = patch && typeof patch === 'object' ? patch : {}
  if (p.cursor && typeof p.cursor === 'object') Object.assign(pending.cursor, p.cursor)
  if (Array.isArray(p.sent)) pending.sent.push(...p.sent)
  if (Array.isArray(p.drop)) pending.drop.push(...p.drop)
  if (Number.isFinite(p.kickChecked)) pending.kickChecked = p.kickChecked
  if (p.world) pending.world = p.world
}

/** Record the events as sent now; deliver() sends them after the book is saved. */
async function queue(events, subs, namesFor, sent) {
  const ids = []
  for (const ev of Array.isArray(events) ? events : []) {
    if (sent.has(ev.id)) continue
    sent.add(ev.id)
    ids.push(ev.id)
    outbox.push({ ev, namesFor })
  }
  return { ids, drop: [] }
}

async function processFeed(meta, book, subs) {
  let head
  try { head = git(['rev-parse', `origin/${meta.branch}`]).trim() }
  catch { console.log(`${meta.branch}: not fetched`); return }
  const stored = book.cursor[meta.branch] || ''
  if (!stored) {
    book.cursor[meta.branch] = head
    await save({ cursor: { [meta.branch]: head } })
    console.log(`${meta.branch}: baseline ${head}. No alerts for games already on the feed.`)
    return
  }
  if (!hasCommit(stored)) {
    book.cursor[meta.branch] = head
    await save({ cursor: { [meta.branch]: head } })
    console.log(`${meta.branch}: saved commit is gone. Baseline reset.`)
    return
  }
  if (stored === head) {
    console.log(`${meta.branch}: up to date`)
    return
  }
  const list = git(['rev-list', '--reverse', `${stored}..origin/${meta.branch}`]).trim().split('\n').filter(Boolean).slice(0, BATCH)
  const names = meta.names
    ? meta.names(JSON.parse(showText('HEAD', meta.namesFile)))
    : roster(JSON.parse(showText('HEAD', `${meta.folder}/static/teams.json`)))
  const sent = new Set(book.sent)
  let prev = stored
  for (const sha of list) {
    const events = diffFeeds(showJson(prev, 'live.json'), showJson(prev, 'main.json'), showJson(sha, 'live.json'), showJson(sha, 'main.json'), meta.league)
    console.log(`${meta.branch}: ${sha.slice(0, 10)} ${events.length} event(s)`)
    const patch = await queue(events, subs, () => names, sent)
    book.cursor[meta.branch] = sha
    book.sent = [...sent].slice(-500)
    await save({ cursor: { [meta.branch]: sha }, sent: patch.ids, drop: patch.drop })
    prev = sha
  }
}

function seasonPlans(dir, fixtures, now) {
  const dates = new Set()
  for (const f of fixtures) {
    if (!f || !f.date) continue
    if (now < Number(f._d) || now >= Number(f._e)) continue
    dates.add(f.date)
  }
  const days = []
  for (const date of dates) {
    try { days.push(decodeSeason(readFileSync(join(dir, `d-${date}.txt`), 'utf8'))) }
    catch { console.log(`world: no plan for ${date}`) }
  }
  return plansById(days)
}

async function saveWorld(book, next, extra = {}) {
  const board = JSON.stringify(next)
  book.world = next
  book.cursor['world-board'] = board
  await save({ world: next, cursor: { 'world-board': board }, ...extra })
}

/** The page shows the locked season. Recompute it here on every run. */
async function processWorld(book, subs) {
  const dir = join(HERE, '..', 'world-live/static/season')
  let fixtures = []
  try { fixtures = decodeSeason(readFileSync(join(dir, 'fx.txt'), 'utf8')) }
  catch (err) {
    const line = err && err.message ? err.message.split('\n')[0] : String(err)
    console.log(`world: season unavailable (${line})`)
    return { loaded: false }
  }
  if (!fixtures.length) {
    console.log('world: season file is empty')
    return { loaded: false }
  }
  const now = Date.now()
  const plans = seasonPlans(dir, fixtures, now)
  const prev = worldPrev(book)
  const step = worldStep(fixtures, plans, prev, now)
  if (step.baseline) {
    await saveWorld(book, step.next)
    console.log(prev
      ? 'world: the last check was too long ago. Baseline reset. No catch-up alerts.'
      : `world: baseline at ${new Date(now).toISOString()}. No alerts for matches already on the board.`)
    return { loaded: true }
  }
  const sent = new Set(book.sent)
  let names = null
  const namesFor = () => {
    if (!names) {
      try { names = worldNames(JSON.parse(readFileSync(join(HERE, '..', 'world-live/static/clubs.json'), 'utf8'))) }
      catch { names = {} }
    }
    return names
  }
  console.log(`world: ${step.events.length} event(s)`)
  const patch = await queue(step.events, subs, namesFor, sent)
  book.sent = [...sent].slice(-500)
  await saveWorld(book, step.next, { sent: patch.ids, drop: patch.drop })
  return { loaded: true }
}

/*
 * Locked seasons in <folder>/static/season (fin.txt + d-<date>.txt), advanced by the clock like Tāhau.
 * NCL, ACL and ECCL Live play their games from these files on the page, so the feed branches
 * stopped moving on Dec 4. Alerts come from the same files, under each league's own subscriptions.
 * The deployed worker takes subscriptions for its fixed list of leagues, so PWCL Live
 * subscribes under `world`. PWCL codes (SUM, NYC) never match a Tāhau club id (val-alt),
 * and every PWCL key starts with pwcl_, so the two never cross. Alerts use cleek wording.
 */
/* Knur drop after the listed time: NCL 8 minutes, ACL 5, ECCL 2, PWCL 12. The locked
   season files were built around 8, so shift drops/ends by the difference. */
const SEASONS = [
  { name: 'ncl', folder: 'ncl-live', league: 'ncl', kp: '', board: 'ncl-board', shift: 0 },
  { name: 'acl', folder: 'acl-live', league: 'acl', kp: '', board: 'acl-board', shift: -180000 },
  { name: 'eccl', folder: 'eccl-live', league: 'eccl', kp: '', board: 'eccl-board', shift: -360000 },
  { name: 'pwcl', folder: 'pwcl-live', league: 'world', kp: 'pwcl_', board: 'pwcl-board', shift: 240000 }
]

async function processSeason(meta, book, subs) {
  const dir = join(HERE, '..', `${meta.folder}/static/season`)
  let raw = []
  try { raw = decodeSeason(readFileSync(join(dir, 'fin.txt'), 'utf8')) }
  catch { console.log(`${meta.name}: season unavailable`); return }
  const gid = (f) => `${f.date}_${f.away}_${f.home}`
  const fixtures = raw.filter((f) => f && f.date && f.away && f.home)
    .map((f) => ({ ...f, _d: Number(f._d) + meta.shift, _e: Number(f._e) + meta.shift, id: gid(f), kp: meta.kp, res: String(f.dec || '') }))
  if (!fixtures.length) { console.log(`${meta.name}: season file is empty`); return }
  const now = Date.now()
  const dates = new Set()
  for (const f of fixtures) if (now >= Number(f._d) && now < Number(f._e)) dates.add(f.date)
  const days = []
  for (const date of dates) {
    try { days.push(decodeSeason(readFileSync(join(dir, `d-${date}.txt`), 'utf8')).map((p) => ({ ...p, drop: Number(p.drop) + meta.shift, id: gid(p) }))) }
    catch { console.log(`${meta.name}: no plan for ${date}`) }
  }
  const prev = parseBoard(book.cursor && book.cursor[meta.board])
  const step = worldStep(fixtures, plansById(days), prev, now, meta.league)
  const board = JSON.stringify(step.next)
  book.cursor[meta.board] = board
  if (step.baseline) {
    await save({ cursor: { [meta.board]: board } })
    console.log(`${meta.name}: baseline at ${new Date(now).toISOString()}. No alerts for games already on the board.`)
    return
  }
  for (const ev of step.events) ev.sport = 'cleek'
  let names = null
  const namesFor = () => {
    if (!names) {
      try { names = roster(JSON.parse(readFileSync(join(HERE, '..', `${meta.folder}/static/teams.json`), 'utf8'))) }
      catch { names = {} }
    }
    return names
  }
  console.log(`${meta.name}: ${step.events.length} event(s)`)
  const sent = new Set(book.sent)
  const patch = await queue(step.events, subs, namesFor, sent)
  book.sent = [...sent].slice(-500)
  await save({ cursor: { [meta.board]: board }, sent: patch.ids, drop: patch.drop })
}

async function processMlh(book, subs) {
  let head
  try { head = git(['rev-parse', 'origin/main']).trim() }
  catch { console.log('main: not fetched'); return }
  const stored = book.cursor.main || ''
  const now = Date.now()
  if (!stored) {
    book.cursor.main = head
    book.kickChecked = now
    await save({ cursor: { main: head }, kickChecked: now })
    console.log(`mlh: baseline ${head}. No alerts for games already final, and no kickoffs before now.`)
    return
  }
  const sent = new Set(book.sent)
  let names = {}
  if (stored !== head && hasCommit(stored)) {
    const list = git(['rev-list', '--reverse', `${stored}..origin/main`]).trim().split('\n').filter(Boolean).slice(0, BATCH)
    let prev = stored
    for (const sha of list) {
      let changed = true
      try { git(['diff', '--quiet', prev, sha, '--', 'mlh-live/src/app.tsx']); changed = false } catch { changed = true }
      if (changed) {
        let before = ''
        let after = ''
        try { before = showText(prev, 'mlh-live/src/app.tsx') } catch { before = '' }
        try { after = showText(sha, 'mlh-live/src/app.tsx') } catch { after = '' }
        if (before || after) {
          const prevM = before ? parseMlh(before) : { results: [], teams: {}, schedule: [] }
          const nextM = after ? parseMlh(after) : prevM
          names = nextM.teams
          const events = diffResults(prevM.results, nextM.results)
          console.log(`mlh: ${sha.slice(0, 10)} ${events.length} result event(s)`)
          const patch = await queue(events, subs, () => names, sent)
          await save({ sent: patch.ids, drop: patch.drop })
        }
      }
      book.cursor.main = sha
      await save({ cursor: { main: sha } })
      prev = sha
    }
  } else if (stored === head) {
    console.log('mlh: results up to date')
  } else {
    book.cursor.main = head
    await save({ cursor: { main: head } })
    console.log('mlh: saved commit is gone. Baseline reset.')
    return
  }
  let src = ''
  try { src = showText(head, 'mlh-live/src/app.tsx') } catch { src = '' }
  if (!src) return
  const parsed = parseMlh(src)
  names = parsed.teams
  let pack = null
  try { pack = parsePack(showText(head, 'mlh-live/static/season.txt')) } catch { pack = null }
  const pasted = new Set(parsed.results.map((r) => `${r.w}_${r.h}_${r.a}`))
  const finals = finalsDue(pack, parsed.schedule, book.kickChecked, now).filter((ev) => !pasted.has(ev.key))
  if (finals.length) {
    console.log(`mlh: ${finals.length} final(s) due`)
    const patch = await queue(finals, subs, () => names, sent)
    await save({ sent: patch.ids, drop: patch.drop })
  }
  const kicks = kickoffsDue(parsed.schedule.concat(playoffsKnown(pack, now)), book.kickChecked, now)
  if (kicks.length) {
    console.log(`mlh: ${kicks.length} kickoff(s)`)
    const patch = await queue(kicks, subs, () => names, sent)
    await save({ sent: patch.ids, drop: patch.drop })
  }
  book.kickChecked = now
  book.sent = [...sent].slice(-500)
  await save({ kickChecked: now })
}

async function main() {
  const config = JSON.parse(readFileSync(join(HERE, 'config.json'), 'utf8'))
  const skip = missingSetup(config)
  if (skip) {
    console.log(skip)
    return
  }
  if (publicKeyFromPrivate(process.env.VAPID_PRIVATE_KEY) !== config.vapidPublicKey) {
    throw new Error('VAPID_PRIVATE_KEY does not match push/config.json. Refusing to send.')
  }
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:mastersavage314@users.noreply.github.com',
    config.vapidPublicKey,
    process.env.VAPID_PRIVATE_KEY
  )
  try { git(['fetch', '--no-tags', 'origin', 'main']) } catch { console.log('main: fetch failed') }
  for (const meta of FEEDS) {
    try { git(['fetch', '--no-tags', '--depth=120', 'origin', `${meta.branch}:refs/remotes/origin/${meta.branch}`]) }
    catch { console.log(`${meta.branch}: fetch failed`) }
  }
  let body
  try { body = await worker('/book') }
  catch (err) { console.log(`book: read failed, nothing sent this run (${failureText(err).split('\n')[0]})`); return }
  const book = bookFromResponse(body)
  // The book as read, to tell later whether this run changed anything worth a KV write.
  const before = JSON.parse(JSON.stringify({ cursor: book.cursor, world: book.world, kickChecked: book.kickChecked }))
  const subs = book.subs
  for (const meta of FEEDS) await processFeed(meta, book, subs)
  const world = await processWorld(book, subs)
  if (!world.loaded) {
    try { git(['fetch', '--no-tags', '--depth=120', 'origin', `${WORLD_FEED.branch}:refs/remotes/origin/${WORLD_FEED.branch}`]) }
    catch { console.log(`${WORLD_FEED.branch}: fetch failed`) }
    await processFeed(WORLD_FEED, book, subs)
  }
  for (const meta of SEASONS) {
    try { await processSeason(meta, book, subs) }
    catch (err) { console.log(`${meta.name}: ${failureText(err).split('\n')[0]}`); process.exitCode = 1 }
  }
  await processMlh(book, subs)
  const out = saveBody(pending)
  if (out && !worthSaving(pending, before, Date.now())) {
    console.log('book: nothing new this run, no write')
  } else if (out) {
    try { await worker('/book', { method: 'PUT', body: out }) }
    catch (err) {
      console.log(`book: write failed, nothing sent this run (${failureText(err).split('\n')[0]}). Cloudflare KV may be at its daily write limit.`)
      return
    }
  }
  const drop = []
  for (const item of outbox) {
    try {
      const r = await deliver([item.ev], subs, item.namesFor, new Set())
      drop.push(...r.drop)
    } catch (err) { console.log(failureText(err).split('\n')[0]) }
  }
  console.log(`sent ${outbox.length} alert(s)`)
  if (drop.length) {
    try { await worker('/book', { method: 'PUT', body: { drop: [...new Set(drop)] } }) }
    catch { console.log('book: could not drop expired phones this run') }
  }
}

function startedDirectly() {
  const entry = process.argv[1]
  if (!entry) return false
  return import.meta.url === pathToFileURL(resolve(entry)).href
}

if (startedDirectly()) {
  main().catch((err) => {
    console.error(failureText(err))
    process.exitCode = 1
  })
}
