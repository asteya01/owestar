#!/bin/sh
# Starts everything the tests talk to (run from anywhere): the app on :8765, the website on :8790,
# a fake Stripe on :8811, a fake Google/Apple token endpoint on :8813 and the real server (wrangler dev) on :8787.
ROOT=$(cd "$(dirname "$0")/../.." && pwd); T=$ROOT/desk/test; mkdir -p /tmp/t /tmp/t/stripe
up() { curl -s -o /dev/null --max-time 1 "$1" ; }
up http://localhost:8765/index.html || (nohup python3 "$T/serve_app.py" 8765 >/dev/null 2>&1 &)
up http://localhost:8790/index.html || (cd "$ROOT/cf/owestar-site" && nohup python3 -m http.server 8790 >/dev/null 2>&1 &)
pgrep -f mock_stripe.py >/dev/null || (cd /tmp/t/stripe && nohup python3 "$T/mock_stripe.py" >/dev/null 2>&1 &)
pgrep -f mock_growth.py >/dev/null || (nohup python3 "$T/mock_growth.py" >/dev/null 2>&1 &)
pgrep -f mock_oauth.py >/dev/null || (nohup python3 "$T/mock_oauth.py" >/dev/null 2>&1 &)
[ -f /tmp/t/k.p8 ] || (openssl ecparam -name prime256v1 -genkey -noout -out /tmp/t/k.pem 2>/dev/null && openssl pkcs8 -topk8 -nocrypt -in /tmp/t/k.pem -out /tmp/t/k.p8)
if ! up http://localhost:8787/meta; then
  cd "$ROOT/owestar-server" && [ -d node_modules ] || npm install --silent
  cd "$ROOT/owestar-server" && nohup npx wrangler dev --port 8787 --var STRIPE_SECRET:sk_test_local --var STRIPE_WEBHOOK_SECRET:whsec_local \
    --var STRIPE_API:http://127.0.0.1:8811 --var STRIPE_PUBLISHABLE:pk_test_local --var STRIPE_PRICE_PRO:price_pro --var STRIPE_PRICE_MAX:price_max --var STRIPE_PORTAL_CONFIG:bpc_1 \
    --var SITE_URL:http://localhost:8790 --var RC_WEBHOOK_AUTH:rcauth_local --var RC_SECRET:sk_rc_local --var RC_API:http://127.0.0.1:8815 --var NOTIFY_TOPIC:owestar_test --var NOTIFY_SERVER:http://127.0.0.1:8815/ntfy \
    --var DEEPGRAM_API_KEY:dg_local --var DEEPGRAM_API:http://127.0.0.1:8815 --var STT_FREE:3 --var STT_PRO:5 --var STT_MAX:7 --var STT_IP_DAILY:6 --var STT_DAILY_CAP:100000 \
    --var MODAL_RECEIPT_URL:http://127.0.0.1:8815/modal/receipt --var MODAL_KEY:wk-test --var MODAL_SECRET:ws-test --var AI_FREE:2 --var AI_PRO:3 --var AI_MAX:4 --var AI_IP_DAILY:5 --var AI_DAILY_CAP:100000 \
    --var AUTH_SECRET:testsecret123 --var GOOGLE_CLIENT_ID:gid --var GOOGLE_CLIENT_SECRET:gs \
    --var AUTH_TOKEN_URL:http://127.0.0.1:8813/token --var APPLE_CLIENT_ID:com.owestar.web --var APPLE_TEAM_ID:TEAM1 --var APPLE_KEY_ID:KID123 \
    --var "APPLE_PRIVATE_KEY:$(awk 'BEGIN{ORS="\\n"}1' /tmp/t/k.p8)" > /tmp/t/wd8787.log 2>&1 &
  for i in $(seq 1 60); do up http://localhost:8787/meta && break; sleep 1; done
fi
