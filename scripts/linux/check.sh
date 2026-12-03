#!/usr/bin/env bash
# Run only in the disposable container described in docs/phase-5-acceptance.md.
set -euo pipefail
test -f /input/source.tar
test -d /evidence
mkdir /work
tar -xf /input/source.tar -C /work
cd /work
trap 'code=$?; printf "exit_code=%s\n" "$code" > /evidence/result.txt' EXIT
export VITE_SUPABASE_URL='' VITE_SUPABASE_PUBLISHABLE_KEY=''
{ uname -sr; cat /etc/os-release; node --version; npm --version; } > /evidence/environment.txt
node -e 'if (process.versions.node !== "24.14.0") throw new Error("Use the reviewed Node version")'
run_check() { local label="$1"; shift; "$@" 2>&1 | tee "/evidence/$label.log"; }
run_check install npm ci --no-audit --no-fund
run_check unit npm test
run_check typecheck npm run typecheck
run_check build npm run build
run_check master npm run master:check
run_check licenses npm run licenses:check
run_check local-ui npm run test:ui
cp -a test-results /evidence/local-ui-results
run_check cloud-ui npm run test:ui:cloud
cp -a test-results /evidence/cloud-ui-results
# No external compatibility sites, production API, deployment, or Docker socket.
