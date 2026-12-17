#!/usr/bin/env bash
# Deploy the Owestar server to your Cloudflare account. Run from this folder:  bash deploy.sh
set -euo pipefail
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Install Node.js 20+ first (https://nodejs.org)"; exit 1; }
echo "1/4  Installing…"; npm install --silent
echo "2/4  Signing in to Cloudflare (a browser window opens the first time)…"
npx wrangler whoami >/dev/null 2>&1 || npx wrangler login
echo "3/4  Deploying…"
OUT=$(npx wrangler deploy 2>&1 | tee /dev/stderr)
URL=$(printf '%s' "$OUT" | grep -Eo 'https://[a-zA-Z0-9.-]+\.workers\.dev' | head -1 || true)
echo
if [ -n "$URL" ]; then
  echo "4/4  Checking ${URL} …"
  curl -fsS "${URL}/meta" && echo
  echo
  echo "Your Owestar server is live at:  ${URL}"
  echo "Send this address back to Claude so every app, the website and the status page use it."
else
  echo "Deployed. Copy the https://…workers.dev address printed above and send it back to Claude."
fi
echo
if [ -n "$URL" ]; then
  ON=$(curl -s -X POST -H 'content-type: application/json' -d '{"id":"00000000000000000000000000000000","plan":"pro"}' "${URL}/pro/checkout" || true)
  if printf '%s' "$ON" | grep -q payments_not_configured; then
    read -r -p "Set up payments for Pro and Max now? [Y/n] " A
  else
    read -r -p "Payments are already on. Set them up again (for example to switch to your live Stripe key)? [y/N] " A; A=${A:-n}
  fi
  case "${A:-y}" in [Yy]*) node payments-setup.mjs "$URL" ;; *) echo "Skipped payments. Run  bash deploy.sh  again whenever you're ready." ;; esac
  node auth-setup.mjs "$URL" || true
  read -r -p "Get a phone and laptop notification for each new subscriber, payment and refund? [Y/n] " N; N=${N:-y}
  case "$N" in [Yy]*) node notify-setup.mjs || true ;; esac
fi
