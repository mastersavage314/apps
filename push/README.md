# Alerts

NCL Live, ACL Live, ECCL Live, and MLH Live can send a phone alert for the clubs in My Teams. One person, a couple of phones. On a new device the cleek apps follow the Summitbrook Icefall, the Aspenwood Seracs, and the Summitcrest Crevasse. MLH Live follows the Summitbrook Moraine.

Cleek alerts are the strike-off, every goal with the score, period changes, and the final. They come from `live.json` and `main.json` on `feed-ncl`, `feed-acl`, and `feed-eccl`. The publisher does not change.

Harrow alerts use the words already in MLH Live: kickoff, quarter, and final. Scores are not a feed branch. They are the `RESULTS` list in `mlh-live/src/app.tsx` on `main`, pasted in when a week is played and rebuilt. There is no live play-by-play, so a new result is the final. If a later paste adds quarters to a result that was already there, that quarter is an alert too. Kickoff is the time already in that file. The first run does not alert for games that already kicked off.

iPhone delivers these only to a Home Screen app, on iOS 16.4 or newer. In Safari, tap Share, then Add to Home Screen, open the app from the icon, and tap Notify me.

The public VAPID key is in `config.json`. The private key is not in git. The phone never sees a write token. It only posts its own push subscription.

## One-time setup

1. Create a free Cloudflare account. From this folder:

   ```
   npx wrangler login
   npx wrangler kv namespace create SUBS
   ```

   Paste the namespace id into `wrangler.toml` in place of `REPLACE_WITH_KV_NAMESPACE_ID` and commit that. The id is not a secret.

2. Put the same long random string in both places. One is the worker, one is a GitHub Actions secret named `PUSH_TOKEN`:

   ```
   npx wrangler secret put TOKEN
   ```

3. Deploy, and copy the `*.workers.dev` URL:

   ```
   npx wrangler deploy
   ```

4. Add two more GitHub Actions secrets:

   - `VAPID_PRIVATE_KEY` — the private key that matches `config.json`. Never commit it.
   - `PUSH_WORKER_URL` — the workers.dev URL, with no path on the end.

   `VAPID_SUBJECT` is optional. If you skip it, alerts use `mailto:mastersavage314@users.noreply.github.com`.

5. Set `workerUrl` in `config.json` to that same URL and push it to `main`. Until then, Notify me says the server is not connected.

6. On the iPhone, add each app to the Home Screen, open it from the icon, and tap Notify me.

GitHub Actions has to be allowed for the repo (Settings, then Actions, then General). The scheduled run checks the feed branches about every five minutes and sends whatever changed. A push to `main` that updates MLH results starts a run right away. The first run records the current commits and does not replay old games.

To make a new key pair:

```
node --input-type=module -e 'import { createECDH } from "node:crypto"; const e = createECDH("prime256v1"); e.generateKeys(); console.log("public", e.getPublicKey(null, "uncompressed").toString("base64url")); console.log("private", e.getPrivateKey().toString("base64url"));'
```

Put the public key in `config.json` and the private key only in `VAPID_PRIVATE_KEY`.
