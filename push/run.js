/**
 * Sends alerts for a couple of phones.
 * Cleek leagues: diff live.json and main.json on feed-ncl, feed-acl, feed-eccl.
 * Harrow: diff RESULTS in mlh-live/src/app.tsx on main, and send a kickoff
 * once the scheduled time has passed. The first run only records where the
 * feeds are, so old games do not all alert at once.
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import webpush from 'web-push'
import { describe, describeMlh } from './lib/copy.js'
import { roster } from './lib/names.js'
import { diffResults, kickoffsDue, parseMlh } from './lib/mlh.js'
import { diffFeeds, forTeams } from './lib/state.js'
import { publicKeyFromPrivate } from './lib/vapid.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const FEEDS = [
  { branch: 'feed-ncl', league: 'ncl', folder: 'ncl-live' },
  { branch: 'feed-acl', league: 'acl', folder: 'acl-live' },
  { branch: 'feed-eccl', league: 'eccl', folder: 'eccl-live' }
]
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
  return JSON.parse(showText(sha, file))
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

async function deliver(events, subs, namesFor, sent) {
  const drop = []
  const fresh = []
  for (const ev of events) {
    if (sent.has(ev.id)) continue
    const note = ev.sport === 'harrow' ? describeMlh(ev, namesFor(ev)) : describe(ev, namesFor(ev))
    const payload = JSON.stringify({ title: note.title, body: note.body, url: note.url, tag: note.tag })
    const matches = subs.filter((sub) => sub.league === ev.league && forTeams([ev], sub.teams || []).length)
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

async function save(patch) {
  if (!patch.sent.length && !patch.drop.length && !patch.cursor && patch.kickChecked == null) return
  await worker('/book', { method: 'PUT', body: patch })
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
  const names = roster(JSON.parse(showText('HEAD', `${meta.folder}/static/teams.json`)))
  const sent = new Set(book.sent)
  let prev = stored
  for (const sha of list) {
    const events = diffFeeds(showJson(prev, 'live.json'), showJson(prev, 'main.json'), showJson(sha, 'live.json'), showJson(sha, 'main.json'), meta.league)
    console.log(`${meta.branch}: ${sha.slice(0, 10)} ${events.length} event(s)`)
    const patch = await deliver(events, subs, () => names, sent)
    book.cursor[meta.branch] = sha
    book.sent = [...sent].slice(-500)
    await save({ cursor: { [meta.branch]: sha }, sent: patch.ids, drop: patch.drop })
    prev = sha
  }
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
          const patch = await deliver(events, subs, () => names, sent)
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
  const kicks = kickoffsDue(parsed.schedule, book.kickChecked, now)
  if (kicks.length) {
    console.log(`mlh: ${kicks.length} kickoff(s)`)
    const patch = await deliver(kicks, subs, () => names, sent)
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
  const body = await worker('/book')
  const book = (body && body.book) || { subs: [], cursor: {}, sent: [], kickChecked: 0 }
  const subs = book.subs || []
  for (const meta of FEEDS) await processFeed(meta, book, subs)
  await processMlh(book, subs)
}

main().catch((err) => {
  console.error(err && err.message ? err.message : err)
  process.exitCode = 1
})
