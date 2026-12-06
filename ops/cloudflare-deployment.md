# Cloudflare deployment
Existing production Worker: planethike-public. Compatibility date, flags, asset and self-service bindings and domains match the existing worker. No secret values in repository. `keep_vars` preserves dashboard variables; runtime secrets remain managed by Cloudflare.

Workers Builds build command: `bash scripts/cloudflare-build.sh`; deploy command: `npx --no-install wrangler deploy`; preview command: `npx --no-install wrangler versions upload`.

The script installs pinned adapter and Wrangler versions without modifying the existing npm lockfile, runs existing email/privacy tests and builds the OpenNext bundle. GitHub CI additionally performs a dry-run. No live deploy occurs from GitHub CI. Production builds should only be enabled after validation. Public analytics build-time variables may require existing Cloudflare build configuration; do not copy private secrets to GitHub.

Specialist ledger: Engineering sequential pass: recovered existing runtime settings from Cloudflare API, configured OpenNext build and exact versions. QA sequential pass: static config review, CI build and dry-run required; results not yet available. No separate agent invocation.
