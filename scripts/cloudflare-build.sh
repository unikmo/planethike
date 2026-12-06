#!/usr/bin/env bash
set -euo pipefail
npm ci
npm install --no-save --package-lock=false @opennextjs/cloudflare@1.20.20 wrangler@4.169.1
node --experimental-strip-types --test tests/volunteer-privacy.test.mjs tests/registration-email.test.mjs
npx --no-install opennextjs-cloudflare build
test -f .open-next/worker.js
test -d .open-next/assets
