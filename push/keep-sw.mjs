/**
 * Page updates rewrite a service worker and sometimes drop the push handler.
 * This puts that handler back without changing the cache name or the page.
 * A second run on an already-good file changes nothing.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

export const APPS = [
  { file: 'ncl-live/sw.js', title: 'NCL Live' },
  { file: 'acl-live/sw.js', title: 'ACL Live' },
  { file: 'eccl-live/sw.js', title: 'ECCL Live' },
  { file: 'mlh-live/sw.js', title: 'MLH Live' },
  { file: 'world-live/sw.js', title: 'Tāhau World' },
  { file: 'pwcl-live/sw.js', title: 'PWCL Live' }
]

export function pushBlock(title) {
  return [
    "self.addEventListener('push', event => {",
    '  let data = {};',
    '  try { if (event.data) data = event.data.json(); } catch (err) {}',
    "  event.waitUntil(self.registration.showNotification(data.title || '" + title + "', {",
    "    body: data.body || '',",
    "    icon: './icons/icon-192.png',",
    "    badge: './icons/icon-192.png',",
    '    tag: data.tag || undefined,',
    "    data: { url: data.url || './' }",
    '  }));',
    '});',
    "self.addEventListener('notificationclick', event => {",
    '  event.notification.close();',
    "  const url = new URL((event.notification.data && event.notification.data.url) || './', self.location).href;",
    "  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async list => {",
    '    for (const client of list) {',
    '      if (client.url.startsWith(self.registration.scope)) {',
    "        if ('navigate' in client) { try { await client.navigate(url); } catch (err) {} }",
    '        return client.focus();',
    '      }',
    '    }',
    '    if (self.clients.openWindow) return self.clients.openWindow(url);',
    '  }));',
    '});',
    ''
  ].join('\n')
}

export function ensureSource(source, title) {
  let text = String(source)
  if (!text.includes('../push/notify.js')) {
    const next = text.replace(/const CORE = (\[[^\]]*)\]/, (match, inner) => {
      return 'const CORE = ' + inner.replace(/\s+$/, '') + ", '../push/notify.js']"
    })
    if (next === text) throw new Error('CORE list not found')
    text = next
  }
  const hasPush = text.includes("addEventListener('push'")
  const hasClick = text.includes("addEventListener('notificationclick'")
  if (hasPush && hasClick) return text
  if (!text.endsWith('\n')) text += '\n'
  const block = pushBlock(title)
  text += hasPush ? block.slice(block.indexOf("self.addEventListener('notificationclick'")) : block
  return text
}

export function restoreAll(read = (file) => readFileSync(join(root, file), 'utf8'), write = null) {
  const changed = []
  for (const app of APPS) {
    const before = read(app.file)
    const after = ensureSource(before, app.title)
    if (after === before) continue
    changed.push(app.file)
    if (write) write(app.file, after)
  }
  return changed
}

function startedDirectly() {
  const entry = process.argv[1]
  if (!entry) return false
  return import.meta.url === pathToFileURL(resolve(entry)).href
}

if (startedDirectly()) {
  const changed = restoreAll(undefined, (file, text) => writeFileSync(join(root, file), text))
  if (changed.length) console.log('restored ' + changed.join(', '))
  else console.log('push handlers already present')
  if (process.argv.includes('--check') && changed.length) process.exitCode = 1
}
