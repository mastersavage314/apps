# Alerts

NCL Live, ACL Live, ECCL Live, and MLH Live can send a phone alert for the clubs in My Teams. Tāhau World Live can send one for the clubs in My Clubs. One person, a couple of phones. On a new device the cleek apps follow the Summitbrook Icefall, the Aspenwood Seracs, and the Summitcrest Crevasse. MLH Live follows the Summitbrook Moraine. Tāhau World Live follows the Altavera Monarchs, Eldhavn Firekeepers, Marevento Sirens, Valcœur Regents, Portamar Dragons, Havenmond Stevedores, Planaltão Macaws, Ras Barid Stargazers, and Fātahi Midnight.

Cleek alerts are the strike-off, every goal with the score, period changes, and the final. They come from `live.json` and `main.json` on `feed-ncl`, `feed-acl`, and `feed-eccl`. The publisher does not change.

Alerts for harrow use the words already in MLH Live: kickoff, quarter, and final. The whole 2027 season is locked and packed in `mlh-live/static/season.txt`, which is secret. Each scheduled run reads it from the checkout and sends a final once that game is over: kickoff plus three and a half hours, the same clock the page uses. Playoff kickoffs come from the same file once the matchup is known. A result pasted into the `RESULTS` list in `mlh-live/src/app.tsx` still works and wins over the locked one. There is no live play-by-play. If a later paste adds quarters to a result that was already there, that quarter is an alert too. Kickoff is the time already in that file. The first run does not alert for games that already kicked off.

Tāhau alerts use the words already on the Tāhau board: the match, the score, P1 through P4, 1st Int, Halftime, 3rd Int, OT, Shootout, and the final. The board is the locked season in `world-live/static/season`. Each scheduled run reads those files from the checkout and advances them by the clock, so a match alerts as its own time arrives. A push of those files to `main` starts a run immediately. The first run records the board and does not replay matches already showing. Alerts go only to the clubs currently in My Clubs on that phone. Clearing the list stops them. `feed-world` is the publisher branch. It is empty, and the page shows the locked season while those files load, so the Action reads `feed-world` only when the season file is missing.

PWCL Live alerts work like Tāhau: each run reads the locked season in `pwcl-live/static/season` from the checkout and advances it by the clock, with cleek wording (strike-off, every score, period changes, final). On a new device PWCL Live follows the Summitbrook Couloir. The deployed worker only takes the leagues in its list, so PWCL Live subscribes under `world`; PWCL codes like `SUM` never match a Tāhau club id like `val-alt`, and every PWCL alert key starts with `pwcl_`. The board is kept on `cursor` as `pwcl-board`, so no worker deploy is needed.

iPhone delivers these only to a Home Screen app, on iOS 16.4 or newer. In Safari, tap Share, then Add to Home Screen, open the app from the icon, and tap Notify me.

The worker is deployed at `https://cleek-live-push.cleek-live.workers.dev`. That address and the public VAPID key are in `config.json`. The KV namespace id is in `wrangler.toml` (`73adc46274df436da77a0b58b1e5216c`). The private key is not in git. The phone never sees a write token. It only posts its own push subscription. That post may include `prefs`: `start`, `score`, `period`, and `final` are on unless set to false, and `clubs` lists only the clubs switched off. `start` is the strike-off, and on Tāhau it is the match. A subscription saved with no `prefs` still receives every alert for its teams. The alert run skips a phone when that type is off, or when every club in the game is switched off. Clubs that are not in `teams` never alert.

## Secrets the Action still needs

In GitHub, under Settings, then Secrets and variables, then Actions:

- `VAPID_PRIVATE_KEY` — the private key that matches the public key in `config.json`.
- `PUSH_TOKEN` — the same value as the worker secret `TOKEN`.

`PUSH_WORKER_URL` is optional. When it is unset, the Action uses the worker URL in `config.json`. `VAPID_SUBJECT` is optional. If you skip it, alerts use `mailto:mastersavage314@users.noreply.github.com`.

GitHub Actions has to be allowed for the repo (Settings, then Actions, then General). Workflow permissions need to be read and write, so a run can turn the schedule back on. GitHub disables scheduled workflows in a public repo after 60 days with no repository activity. Re-enabling them restarts that clock. Neither the alert run nor the weekly keep-alive makes a commit.

GitHub's scheduler will not reliably hit every five minutes. The docs say a `schedule` run can be delayed when Actions is busy, and that a busy queue can drop the run. A dropped tick leaves nothing: no run, no log, and no email. `*/5 * * * *` is the shortest interval GitHub allows, and it is the one they drop most often. On this repo the alert workflow was created on December 7 and, through the morning of December 8, GitHub started it from the schedule once. Both workflows are `active`, the cron lines are valid, and both files are on `main`. The keep-alive (`17 9 * * 1`, Monday 09:17 UTC) was added that same Monday afternoon, after 09:17 UTC had passed, so it has no run until the next Monday.

The clock that does fire every five minutes is the Cloudflare Cron Trigger on the existing worker, which is included on the Workers free plan (up to five cron triggers on the account). Each tick re-enables the two alert workflows and starts `Cleek alerts` with `workflow_dispatch`. The Action still does the check, because that is where the feed checkout and the private key already are. GitHub's own `*/5` schedule stays as a backup. A late backup is safe: the run remembers what it already sent. The worker cron can take up to 15 minutes to start after a deploy.

That tick needs a secret named `GH_DISPATCH_TOKEN` on the worker. Create a fine-grained personal access token for this repository only, with Actions set to read and write, and no other permission. From `push/`:

```
npx wrangler secret put GH_DISPATCH_TOKEN
npx wrangler deploy
```

The run checks the feed branches and the Tāhau season and sends whatever changed. A push to `main` that updates MLH results, or the Tāhau season files, starts a run right away. The first run records the current commits and the Tāhau board and does not replay old games.

A page update sometimes rewrites `sw.js` and drops the push handler, which fails `Cleek alert tests` and emails you. On a push to `main`, that test puts the handler back, keeps the new cache name, and commits it. The test no longer requires one exact cache id, so a normal cache bump stays green.

The worker source accepts a Tāhau subscription (`league` `world`) and keeps the Tāhau board in the book. Redeploy the same worker from `push/` so a phone can subscribe:

```
npx wrangler deploy
```

That uses the existing worker, the existing KV namespace, and the existing secrets. The alert run also stores the board on `cursor`, which the worker already keeps, so the five-minute check can record a baseline before that deploy. The phone's Notify me call needs the deploy.

On the iPhone, add each app to the Home Screen, open it from the icon, and tap Notify me.

To make a new key pair, replace the public key in `config.json` and store the private key only in `VAPID_PRIVATE_KEY`:

```
node --input-type=module -e 'import { createECDH } from "node:crypto"; const e = createECDH("prime256v1"); e.generateKeys(); console.log("public", e.getPublicKey(null, "uncompressed").toString("base64url")); console.log("private", e.getPrivateKey().toString("base64url"));'
```
