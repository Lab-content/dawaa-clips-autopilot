#!/usr/bin/env bash
# Prepares a machine for editing. Safe to run again: it only adds what is missing.
set -e
S="$(cd "$(dirname "$0")" && pwd)"
command -v ffmpeg >/dev/null || { (apt-get update -qq && apt-get install -y -qq ffmpeg) >/dev/null; }
python3 -c "import requests" 2>/dev/null || pip install -q requests
(cd "$S" && node -e "require('playwright'); require.resolve('three')" 2>/dev/null) || (cd "$S" && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm i --no-audit --no-fund --no-package-lock --silent)
[ -e /opt/pw-browsers/chromium ] || (cd "$S" && npx playwright install --with-deps chromium-headless-shell >/dev/null)
echo "studio: ready"
