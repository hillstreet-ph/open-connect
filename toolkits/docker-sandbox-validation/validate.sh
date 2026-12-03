#!/usr/bin/env bash
set -euo pipefail

repo_dir=$(git rev-parse --show-toplevel)
cd "$repo_dir"
printf 'Validating %s\n' "$(git rev-parse HEAD)"

# OAuth suites from package.json's test and test:control scripts.
oauth_tests=(
  src/lib/oauth-policy.test.mjs
  src/lib/oauth-redirect.test.ts
  src/lib/oauth-client-auth.test.ts
  src/lib/oauth-app-presets.test.ts
  src/lib/mcp-oauth-contract.test.ts
  src/lib/provider-oauth.server.test.ts
)
for test_file in "${oauth_tests[@]}"; do
  if [[ ! -f "$test_file" ]]; then
    printf 'Missing required OAuth test: %s\n' "$test_file" >&2
    exit 1
  fi
done

bun install --frozen-lockfile
node --experimental-strip-types --test "${oauth_tests[@]}"

test_env=$(mktemp -d)
trap 'rm -rf -- "$test_env"' EXIT
for pytest_file in tests/test_supabase_databricks_sync.py tests/test_supabase_backup_janitor.py; do
  if [[ ! -f "$pytest_file" ]]; then
    printf 'Missing required validation test: %s\n' "$pytest_file" >&2
    exit 1
  fi
done

python3 -m venv "$test_env"
"$test_env/bin/pip" --disable-pip-version-check install pytest==9.2.0 requests==2.34.2
"$test_env/bin/python" -m pytest -q \
  tests/test_supabase_databricks_sync.py tests/test_supabase_backup_janitor.py

if [[ ${1:-} == --build ]]; then
  bun run typecheck
  VITE_SUPABASE_URL="${VITE_SUPABASE_URL:-https://placeholder.supabase.co}" \
    VITE_SUPABASE_PUBLISHABLE_KEY="${VITE_SUPABASE_PUBLISHABLE_KEY:-sb_publishable_placeholder}" \
    VITE_APP_URL="${VITE_APP_URL:-https://open-connect.site}" bun run build
fi
