/**
 * Clock for the alert run.
 * GitHub drops most five-minute schedule ticks and leaves no run behind.
 * A Cloudflare Cron Trigger calls this every five minutes. It turns the
 * alert workflows back on, then starts Cleek alerts through workflow_dispatch.
 * The Action still does the check. It already has the checkout and the keys.
 */

const REPO = 'mastersavage314/apps'
const ENABLE = ['cleek-notify.yml', 'alerts-keepalive.yml']

function headers(token) {
  return {
    authorization: 'Bearer ' + token,
    accept: 'application/vnd.github+json',
    'content-type': 'application/json',
    'user-agent': 'cleek-live-push',
    'x-github-api-version': '2022-11-28'
  }
}

function hidden(token, text) {
  return String(text || '').split(token).join('[GH_DISPATCH_TOKEN]').slice(0, 180)
}

function failed(token, what, status, text) {
  const detail = hidden(token, text)
  return new Error('Alert clock could not ' + what + ' (' + status + ')' + (detail ? ': ' + detail : ''))
}

async function call(fetchImpl, token, method, path, body) {
  const res = await fetchImpl('https://api.github.com/repos/' + REPO + path, {
    method,
    headers: headers(token),
    body: body ? JSON.stringify(body) : undefined
  })
  const text = await res.text()
  return { status: res.status, text }
}

export async function startAlertRun(env, fetchImpl = fetch) {
  const token = env && typeof env.GH_DISPATCH_TOKEN === 'string' ? env.GH_DISPATCH_TOKEN : ''
  if (!token) return { started: false, reason: 'missing-token' }
  for (const workflow of ENABLE) {
    const enabled = await call(fetchImpl, token, 'PUT', '/actions/workflows/' + workflow + '/enable')
    if (enabled.status !== 204) throw failed(token, 'enable ' + workflow, enabled.status, enabled.text)
  }
  const dispatched = await call(fetchImpl, token, 'POST', '/actions/workflows/cleek-notify.yml/dispatches', { ref: 'main' })
  if (dispatched.status !== 204) throw failed(token, 'start the alert run', dispatched.status, dispatched.text)
  return { started: true }
}
