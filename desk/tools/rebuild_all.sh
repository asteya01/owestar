#!/usr/bin/env bash
# One command: rebuilds every version of the app and the website, and the two zips. Safe to run any time.
set -e
cd "$(dirname "$0")/../.."
for s in web single mobile premium max native; do python3 desk/web/build_$s.py | tail -1; done
python3 cf/build/pages.py | tail -1; python3 cf/build/build.py | tail -1; python3 cf/build/build_single.py | tail -1
mkdir -p out; rm -f out/owestar-site-cloudflare.zip
(cd cf/owestar-site && zip -rq -X ../../out/owestar-site-cloudflare.zip . -x '*.DS_Store')
echo "Done. Website zip: out/owestar-site-cloudflare.zip (drag it onto Cloudflare Pages)."
