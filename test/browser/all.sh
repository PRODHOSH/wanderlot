#!/bin/bash
# Runs every browser check at once. Needs `npm run dev` on 5391 and a fresh `npm run build`.
cd "$(dirname "$0")/../.."
export STATE_DIR=$(mktemp -d)
npx vite preview --port 5395 --strictPort --bypass-lock >"$STATE_DIR/preview.log" 2>&1 &
preview=$!
trap 'pkill -P $preview; kill $preview; rm -rf "$STATE_DIR"' EXIT
for _ in $(seq 60); do curl -sf localhost:5395 >/dev/null && break; sleep 0.25; done
node test/browser/online.mjs dev & jobs="$!"
SITE=http://localhost:5395/ node test/browser/online.mjs prod & jobs="$jobs $!"
node test/browser/full.mjs solid & jobs="$jobs $!"
node test/browser/full.mjs flat & jobs="$jobs $!"
node test/browser/phone.mjs & jobs="$jobs $!"
failed=0
for job in $jobs; do wait $job || failed=1; done
exit $failed
