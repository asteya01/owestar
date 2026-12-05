# Owestar chat server

Your own free, private relay for Owestar Messages, running on Cloudflare Workers.
Messages are end-to-end encrypted by the apps: this server only stores and forwards
scrambled data, never names, messages or photos.

## Deploy (about 2 minutes, only you need to do this)

You need Node.js 18 or newer (`node -v`). On Asahi/Arch: `sudo pacman -S nodejs npm`.

```bash
cd owestar-server
npm install
npx wrangler login     # opens your browser: sign in or make a free Cloudflare account
npx wrangler deploy    # prints your address, e.g. https://owestar-chat.yourname.workers.dev
```

Then in Owestar open **Messages**, type your name, paste that address and press **Connect**.
Start a group chat and send the invite link to your friends. They only need the link.

## Notes

- Free plan: Workers and SQLite-backed Durable Objects are included in Cloudflare's free tier.
- Ordinary messages are kept for 90 days, snaps for 24 hours, then deleted automatically.
- Test it locally first if you like: `npx wrangler dev`, then use `http://127.0.0.1:8787` as the address.


## New in 1.1: status, updates and sync

- `GET /meta` tells every app the latest version, the oldest supported version and the service status.
  Change them in `wrangler.toml` under `[vars]` and run `npx wrangler deploy`. No app update needed:
  - Released a new version? Set `LATEST = "1.2.0"`. Apps show an "Update available" banner.
  - Need everyone off an old version? Set `MIN_VERSION`. Older apps keep working offline but pause Messages and sync until updated.
  - Having an incident? Set `STATUS = "outage"` (or `"degraded"`) and a short `STATUS_MESSAGE`. Apps show it; set back to `"ok"` when fixed.
- `/v/<id>` is an encrypted sync vault per account, `/p/<id>` a 10-minute pairing slot for signing in on a new device.
  The server only ever stores encrypted data. Deploying adds the `Vault` Durable Object automatically (migration `v2`).
- Chat connections now use a ping/pong heartbeat, and resent messages are de-duplicated.
