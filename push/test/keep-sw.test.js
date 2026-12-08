import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { APPS, ensureSource, pushBlock } from '../keep-sw.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

test('a page update that drops the push handler gets it back, and a good file stays put', () => {
  for (const app of APPS) {
    const live = readFileSync(join(root, app.file), 'utf8')
    assert.equal(ensureSource(live, app.title), live)
  }

  const stripped = `/* ECCL Live: offline support. */
const CACHE = 'eccl-live-a0c92cf67a';
const CORE = ['./', './index.html', './feed.js',
  './static/season/base.txt'];
self.addEventListener('fetch', e => {
  e.respondWith(fetch(e.request));
});
`
  const once = ensureSource(stripped, 'ECCL Live')
  assert.match(once, /const CACHE = 'eccl-live-a0c92cf67a'/)
  assert.match(once, /\.\.\/push\/notify\.js/)
  assert.match(once, /addEventListener\('push'/)
  assert.match(once, /addEventListener\('notificationclick'/)
  assert.match(once, /ECCL Live/)
  assert.doesNotMatch(once, /NCL Live/)
  assert.equal(ensureSource(once, 'ECCL Live'), once)

  const dir = mkdtempSync(join(tmpdir(), 'cleek-sw-'))
  const file = join(dir, 'sw.js')
  writeFileSync(file, once)
  execFileSync(process.execPath, ['--check', file])
  assert.equal(pushBlock('NCL Live').includes("|| 'NCL Live'"), true)
})
