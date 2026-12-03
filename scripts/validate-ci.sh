#!/usr/bin/env bash
# Shared by GitHub Actions and disposable cloud CI machines.
set -euo pipefail

root=$(git rev-parse --show-toplevel)
cd "$root"

if [[ $# -ne 1 || ! $1 =~ ^[a-f0-9]{40}$ || $(git rev-parse HEAD) != "$1" ]]; then
  printf '%s\n' 'Pass the full SHA of the checked-out commit.' >&2
  exit 2
fi

if [[ -n $(git status --porcelain --untracked-files=normal) ]]; then
  printf '%s\n' 'Validation requires a clean checkout.' >&2
  exit 2
fi

for tool in bun node npm python3 docker; do
  command -v "$tool" >/dev/null || { printf 'Missing tool: %s\n' "$tool" >&2; exit 2; }
done
python3 -c 'import yaml' 2>/dev/null || {
  printf '%s\n' 'Missing PyYAML for python3. See docs/INDEPENDENT_CLOUD_CI.md.' >&2
  exit 2
}
docker info >/dev/null
printf 'Validating commit %s\n' "$1"

printf '\n%s\n' 'Install'
bun install --frozen-lockfile
npm ci --prefix services/playwright-worker --ignore-scripts --no-audit --no-fund

printf '\n%s\n' 'Dependency security audit'
bun audit

printf '\n%s\n' 'Lint'
bun run lint

printf '\n%s\n' 'Unit and navigation tests'
bun run test

printf '\n%s\n' 'OAuth database regression tests'
bun run test:oauth:db

printf '\n%s\n' 'Workforce database regression tests'
bun run test:workforce:db

printf '\n%s\n' 'Login activity database regression tests'
bun run test:login:db

printf '\n%s\n' 'Consolidated resource integrity'
python3 scripts/consolidate_resources.py

printf '\n%s\n' 'Marketplace branch history regression tests'
python3 scripts/update-marketplace-branch.test.py

printf '\n%s\n' 'Production health contract tests'
python3 scripts/validate_production_health_test.py

printf '\n%s\n' 'AI Factory roster smoke contract tests'
python3 scripts/validate_ai_factory_roster_test.py

printf '\n%s\n' 'AI Factory export contract tests'
node scripts/unpack-ai-factory-roster.mjs
node scripts/generate-ai-factory-exports.mjs
python3 scripts/validate_ai_factory_exports_test.py --root public
python3 scripts/validate_ai_factory_exports.py

printf '\n%s\n' 'Deploy verification gate contract tests'
python3 -m unittest discover -s scripts -p 'verify_production_deploy_test.py' -v

printf '\n%s\n' 'Cloudflare build-detail contract tests'
python3 -m unittest discover -s scripts -p 'cloudflare_pages_test.py' -v

printf '\n%s\n' 'Auto-fix scope contract tests'
python3 -m unittest discover -s scripts -p 'validate_autofix_scope_test.py' -v

printf '\n%s\n' 'Auto-fix scope matches bun run lint'
python3 scripts/validate_autofix_scope.py

printf '\n%s\n' 'Strict TypeScript validation'
bun run typecheck

printf '\n%s\n' 'Production build'
VITE_SUPABASE_URL=https://huadtiuuoiriqrjpjxhr.supabase.co \
  VITE_SUPABASE_PUBLISHABLE_KEY="${VITE_SUPABASE_PUBLISHABLE_KEY:-sb_publishable_placeholder}" \
  VITE_APP_URL=https://open-connect.site \
  bun run build

printf '\n%s\n' 'AI Factory portable export contract tests'
python3 scripts/validate_ai_factory_exports_test.py

printf '\n%s\n' 'AI Factory MCP endpoint contract tests'
node --experimental-strip-types --test src/lib/ai-factory-mcp.test.ts

printf '\n%s\n' 'OpenClaw export merge contract tests'
python3 scripts/generate_openclaw_exports_test.py

printf '\n%s\n' 'OpenClaw marketplace portable exports'
python3 scripts/generate_openclaw_exports.py --verify-build

printf '\n%s\n' 'Render SSR pages'
VITE_SUPABASE_URL=https://huadtiuuoiriqrjpjxhr.supabase.co \
  VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_placeholder \
  VITE_APP_URL=https://open-connect.site \
  bun run test:ssr

printf '\n%s\n' 'Workforce browser interaction fixture'
bun run test:workforce:browser
