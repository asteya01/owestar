# Owestar on Supabase

This folder is the cloud database for Owestar: sign-in, encrypted backup, per-person secrets, error reports and the ideas list.
**It is optional.** Until you fill in two public values, the app behaves exactly as before (the Cloudflare Worker still does chat,
sync, sign-in codes and Stripe payments).

## What you get

| Piece | Where | What it does |
|---|---|---|
| Accounts | Supabase Auth | Email code, Google, Apple. A `profiles` row is made automatically. |
| Database | `migrations/0001_init.sql` | `profiles`, `entitlements`, `vaults`, `vault_members`, `user_secrets`, `app_secrets`, `app_logs`, `suggestions`, `suggestion_votes`. Row Level Security on every table. |
| Encrypted storage | `vaults` | The app locks your data with your account key *before* uploading, so Supabase only holds ciphertext. |
| Secrets | `user_secrets` (yours, ciphertext), `app_secrets` (server only) | Real API keys never go in a table or a file: use `npx supabase secrets set NAME=value`. `app_secrets` is for server-side switches; no app key can read it. |
| Logs | `app_logs` | Opt-in error reports (Settings, Cloud and feedback). Never amounts, names or messages. Emails are scrubbed. |
| Suggestions | `suggestions`, `suggestion_votes` | People send ideas or bugs and vote. You change status (new, planned, building, shipped) in the dashboard. |
| Delete account | `functions/delete-account` | Wipes the account and everything linked to it. Runs with a key Supabase keeps. |

## Set it up (one command)

1. Make a free project at <https://supabase.com/dashboard>.
2. In a terminal in this project: `bash supabase/setup.sh` and answer the questions.
   It signs in to Supabase, creates the tables, publishes the function, then asks for the **Project URL** and the **public anon key**
   (Project Settings → API) and writes them into `desk/app/config.js`.
3. In the dashboard turn on Email, Google and Apple (Authentication → Providers). Their secrets go in the dashboard.
   Add your website address to Authentication → URL configuration → Redirect URLs.
4. Rebuild the app and upload the new website zip (see CLAUDE.md, "Build everything").

## Rules that keep it safe

- Only the **anon / publishable** key is ever in the app. `desk/tools/set_supabase.py` refuses a service-role or `sb_secret_` key.
- The service-role key lives only inside Supabase functions (they get it automatically). Never in a file, never committed.
- Players can read and write only their own rows. Nobody can change vote counts, idea status or plans from the app.
- Plans (`entitlements`) are written by the server. To fill them from the Stripe webhook later, call the REST API with the
  service-role key stored as a Worker secret (`wrangler secret put SUPABASE_SERVICE_ROLE`).

## Checking it

`supabase/tests/rls.sql` proves the safety rules against a real Postgres (A can't see B's data, votes can't be edited, logs can't
be deleted, `app_secrets` is unreadable). To run it on any Postgres 15+: load `tests/stub.sql` (pretend Supabase bits), then
`migrations/0001_init.sql`, then `tests/rls.sql`. The app side is tested by `desk/test/supabase_test.py` against a pretend Supabase.

## Before you launch with it

Add a short section to `privacy.html` saying: if you sign in to the cloud account, your email and an encrypted backup are stored with
Supabase; if you switch on error reports, anonymous crash details are stored for 90 days. Have a lawyer read it.

## Cloud chat (v1.6.5)
1. `bash supabase/setup.sh` applies `migrations/0002_chat.sql` too (or paste it in the SQL editor).
2. Dashboard > Database > Replication: make sure `chat_messages` is in the `supabase_realtime` publication (the migration adds it).
3. Dashboard > Authentication > Multi-factor: turn on TOTP.
4. Put the PUBLIC URL and anon key in the app with `python3 desk/tools/set_supabase.py`.
Messages are stored as ciphertext only; only room members can read them.
