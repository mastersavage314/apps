/**
 * Diff new commits on feed-ncl, feed-acl, and feed-eccl, and send Web Push
 * alerts for the clubs each phone follows. Run by GitHub Actions.
 * The first run records the current commit and sends nothing, so old games
 * do not flood anyone.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import webpush from 'web-push'
import { describe } from './lib/copy.js'
import { roster } from './lib/names.js'
import { diffFeeds, forTeams } from './lib/state.js'
import { publicKeyFromPrivate } from './lib/vapid.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const LEAGUES = [
  { branch: 'feed-ncl', league: 'ncl', folder: 'ncl-live' },
  { branch: 'feed-acl', league: 'acl', folder: 'acl-live' },
  { branch: 'feed-eccl', league: 'eccl', folder: 'eccl-live' }
]
const BATCH = 40

function git(args, opts = {}) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
    ...opts
  })
}

function hasCommit(sha) {
  try {
    git(['cat-file', '-e', `${sha}^{commit}`])
    return true
  } catch {
    return false
  }
}

function showJson(sha, file) {
  const raw = git(['show', `${sha}:${file}`])
  return JSON.parse(raw)
}

function workerBase() {
  return String(process.env.PUSH_WORKER_URL || '').replace(/\/$/, '')
}

async function worker(path, options = {}) {
  const res = await fetch(workerBase() + path, {
    method: options.method || 'GET',
    headers: {
      authorization: 'Bearer ' + process.env.PUSH_DISPATCH_SECRET,
      'content-type': 'application/json'
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  })
  const text = await res.text()
  let body = null
  try { body = text ? JSON.parse(text) : null } catch { body = { raw: text.slice(0, 200) } }
  if (!res.ok && res.status !== 409) {
    throw new Error(`${path} ${res.status} ${text.slice(0, 180)}`)
  }
  return { status: res.status, body }
}

function missingSetup() {
  const need = ['VAPID_PRIVATE_KEY', 'PUSH_WORKER_URL', 'PUSH_DISPATCH_SECRET']
  const missing = need.filter(k => !process.env[k])
  if (!missing.length) return ''
  return `Cleek alerts are not configured yet (missing ${missing.join(', ')}). Skipping. See push/README.md.`
}

function loadConfig() {
  return JSON.parse(readFileSync(join(HERE, 'config.json'), 'utf8'))
}

async function cas(branch, sha, replaces) {
  const { status, body } = await worker('/state', { method: 'POST', body: { branch, sha, replaces } })
  if (status === 409) return { ok: false, current: (body && body.current) || '' }
  return { ok: true, current: sha }
}

async function claimOne(id) {
  const { body } = await worker('/claim', { method: 'POST', body: { ids: [id] } })
  return ((body && body.claimed) || []).includes(id)
}

async function deliver(league, events, names) {
  if (!events.length) return
  const { body } = await worker('/subs?league=' + league)
  const subs = (body && body.subs) || []
  const dead = []
  let sent = 0
  let skipped = 0
  let failed = 0
  for (const ev of events) {
    if (!(await claimOne(ev.id))) {
      skipped++
      continue
    }
    const note = describe(ev, names)
    const payload = JSON.stringify({ title: note.title, body: note.body, url: note.url, tag: note.tag })
    const matches = subs.filter(sub => forTeams([ev], sub.teams || []).length)
    if (!matches.length) {
      sent++
      continue
    }
    let ok = 0
    let bad = 0
    for (const sub of matches) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: sub.keys },
          payload,
          { TTL: 21600, urgency: 'high' }
        )
        ok++
      } catch (err) {
        const code = err && err.statusCode
        if (code === 404 || code === 410) dead.push(sub.endpoint)
        else {
          bad++
          console.log(`${league}: push ${code || 'error'} for ${ev.id}`)
        }
      }
    }
    if (ok === 0 && bad > 0) {
      await worker('/unclaim', { method: 'POST', body: { ids: [ev.id] } })
      failed++
      break
    }
    sent++
  }
  if (dead.length) await worker('/prune', { method: 'POST', body: { endpoints: [...new Set(dead)] } })
  console.log(`${league}: sent ${sent}, already sent ${skipped}, failed ${failed}, removed ${new Set(dead).size} expired subscription(s)`)
  if (failed) throw new Error(`${league}: an alert failed before everyone who follows that club got it`)
}

async function processBranch(meta, state) {
  let head
  try {
    head = git(['rev-parse', `origin/${meta.branch}`]).trim()
  } catch {
    console.log(`${meta.branch}: not fetched`)
    return
  }
  let stored = state[meta.branch] || ''
  if (!stored) {
    const res = await cas(meta.branch, head, '')
    if (res.ok) console.log(`${meta.branch}: baseline ${head}. No alerts for games already on the feed.`)
    else console.log(`${meta.branch}: baseline was set by another run (${res.current})`)
    return
  }
  if (!hasCommit(stored)) {
    try { git(['fetch', '--deepen=400', 'origin', meta.branch]) } catch { /* deepen is best-effort */ }
  }
  if (!hasCommit(stored)) {
    const res = await cas(meta.branch, head, stored)
    console.log(`${meta.branch}: saved commit is not in this history. Baseline reset (${res.ok ? 'ok' : 'busy'}).`)
    return
  }
  if (stored === head) {
    console.log(`${meta.branch}: up to date`)
    return
  }
  const list = git(['rev-list', '--reverse', `${stored}..origin/${meta.branch}`]).trim().split('\n').filter(Boolean)
  const batch = list.slice(0, BATCH)
  const names = roster(JSON.parse(git(['show', `HEAD:${meta.folder}/static/teams.json`])))
  let prev = stored
  for (const sha of batch) {
    const events = diffFeeds(
      showJson(prev, 'live.json'),
      showJson(prev, 'main.json'),
      showJson(sha, 'live.json'),
      showJson(sha, 'main.json'),
      meta.league
    )
    console.log(`${meta.branch}: ${sha.slice(0, 10)} ${events.length} event(s)`)
    await deliver(meta.league, events, names)
    const res = await cas(meta.branch, sha, prev)
    if (!res.ok) {
      console.log(`${meta.branch}: another run moved the cursor to ${res.current}. Stopping.`)
      return
    }
    prev = sha
  }
  if (list.length > batch.length) console.log(`${meta.branch}: ${list.length - batch.length} commit(s) left for the next run`)
}

async function main() {
  const skip = missingSetup()
  if (skip) {
    console.log(skip)
    return
  }
  const config = loadConfig()
  const derived = publicKeyFromPrivate(process.env.VAPID_PRIVATE_KEY)
  if (derived !== config.vapidPublicKey) {
    throw new Error('VAPID_PRIVATE_KEY does not match push/config.json. Refusing to send.')
  }
  const subject = process.env.VAPID_SUBJECT || 'mailto:mastersavage314@users.noreply.github.com'
  webpush.setVapidDetails(subject, config.vapidPublicKey, process.env.VAPID_PRIVATE_KEY)

  for (const meta of LEAGUES) {
    try { git(['fetch', '--no-tags', '--depth=120', 'origin', `${meta.branch}:refs/remotes/origin/${meta.branch}`]) }
    catch (err) { console.log(`${meta.branch}: fetch failed`) }
  }
  const { body } = await worker('/state')
  const state = (body && body.states) || {}
  for (const meta of LEAGUES) await processBranch(meta, state)
}

main().catch(err => {
  console.error(err && err.message ? err.message : err)
  process.exitCode = 1
})
