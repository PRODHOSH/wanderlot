#!/bin/bash
# Runs every browser check at once. Needs `npm run dev` on 5391 and a fresh `npm run build`.
cd "$(dirname "$0")/../.."
export STATE_DIR=$(mktemp -d)
node node_modules/vite/bin/vite.js preview --port 5395 --strictPort --bypass-lock >"$STATE_DIR/preview.log" 2>&1 &
preview=$!
trap 'pkill -P $preview; kill $preview 2>/dev/null; rm -rf "$STATE_DIR"' EXIT
for _ in $(seq 60); do curl -sf localhost:5395 >/dev/null && break; sleep 0.25; done
# An older preview on the same port would answer with an older build
kill -0 $preview 2>/dev/null || { cat "$STATE_DIR/preview.log"; exit 1; }
failed=0
# Two waves, because five 3D games at once starve each other of the graphics card
wave() { for job in $jobs; do wait $job || failed=1; done; }
if [ "$1" != local ]; then
  node test/browser/online.mjs dev & jobs="$!"
  SITE=http://localhost:5395/ node test/browser/online.mjs prod & jobs="$jobs $!"
  wave
fi
if [ "$1" != online ]; then
  node test/browser/full.mjs solid & jobs="$!"
  node test/browser/full.mjs flat & jobs="$jobs $!"
  node test/browser/phone.mjs & jobs="$jobs $!"
  wave
  node test/browser/camera.mjs & jobs="$!"
  wave
fi
exit $failed
