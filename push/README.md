# Cleek live alerts

NCL Live, ACL Live, and ECCL Live can send Web Push alerts for the clubs in My Teams. On a new device that list is the Summitbrook Icefall, the Aspenwood Seracs, and the Summitcrest Crevasse, one in each app. A phone gets the strike-off, every goal with the score, period changes (including halftime), and the final.

iPhone delivers these only to a Home Screen app, on iOS 16.4 or newer. In Safari, tap Share, then Add to Home Screen, open the app from the icon, and tap Notify me.

GitHub Pages cannot store subscriptions or keep a private key. The browser registers with a Cloudflare Worker. A GitHub Action on this repo diffs `live.json` and `main.json` when `feed-ncl`, `feed-acl`, or `feed-eccl` moves, and sends the alerts. The feed publisher does not change: those branches still hold only `live.json` and `main.json`. The Action runs from `main`, because a workflow file on the feed branch would have to be kept there by the publisher.

The first time the Action runs, it records the current feed commit and does not alert for games already on the feed. Alerts start with the next update. Each alert is claimed once, so a retry does not send it again.

The public VAPID key is in `config.json`. The private key is not in git.

## One-time setup

1. Create a free Cloudflare account.
2. From this `push/` folder, log in and create the store:

   ```
   npx wrangler login
   npx wrangler kv namespace create SUBS
   ```

3. Paste the namespace id into `wrangler.toml` in place of `REPLACE_WITH_KV_NAMESPACE_ID`, and commit that change. The id is not a secret.
4. Set the worker secrets (the values are in the setup note that came with this change, or generate new ones and, for a new VAPID pair, replace `vapidPublicKey` in `config.json`):

   ```
   npx wrangler secret put DISPATCH_SECRET
   npx wrangler secret put WEBHOOK_SECRET
   ```

5. Deploy:

   ```
   npx wrangler deploy
   ```

   Copy the `*.workers.dev` URL.
6. In the GitHub repo, open Settings, then Secrets and variables, then Actions, and add:

   - `VAPID_PRIVATE_KEY` — the private key that matches `config.json`. Never commit it.
   - `PUSH_WORKER_URL` — the workers.dev URL, with no path on the end.
   - `PUSH_DISPATCH_SECRET` — the same value as the worker's `DISPATCH_SECRET`.

   `VAPID_SUBJECT` is optional. If you skip it, alerts use `mailto:mastersavage314@users.noreply.github.com`.
7. Put the same workers.dev URL in `config.json` as `workerUrl` and push that to `main`. Until this is set, Notify me explains that the server is not connected.
8. In GitHub, open Settings, then Webhooks, then Add webhook.

   - Payload URL: `https://<your-worker>/hook`
   - Content type: `application/json`
   - Secret: the worker's `WEBHOOK_SECRET`
   - Events: just the push event

9. Optional, for alerts within seconds of a feed push instead of on the five-minute schedule: create a fine-grained personal access token for this repo only, with Actions set to Read and write. Then:

   ```
   npx wrangler secret put GITHUB_DISPATCH_TOKEN
   ```

   Without that token the webhook is recorded as received and the scheduled Action still sends. With it, the webhook starts the Action immediately.
10. If GitHub Actions is turned off for the repo, turn it on under Settings, then Actions, then General. This workflow only asks to read the repo. It does not put a write token in the app.

To generate a new key pair if the original private key is lost:

```
node --input-type=module -e 'import { createECDH } from "node:crypto"; const e = createECDH("prime256v1"); e.generateKeys(); console.log("public", e.getPublicKey(null, "uncompressed").toString("base64url")); console.log("private", e.getPrivateKey().toString("base64url"));'
```

Put the public key in `config.json`, and the private key only in the `VAPID_PRIVATE_KEY` secret. `DISPATCH_SECRET` and `WEBHOOK_SECRET` can be any long random string, the same in both places each one is stored.
