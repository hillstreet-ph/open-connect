#!/usr/bin/env bash
set -euo pipefail

repo_dir=$(git rev-parse --show-toplevel)
cd "$repo_dir"
printf 'Validating %s\n' "$(git rev-parse HEAD)"

bun install --frozen-lockfile
if [[ -f src/lib/hillstreet-mcp-auth.server.test.ts ]]; then
  node --experimental-strip-types --test src/lib/hillstreet-mcp-auth.server.test.ts
fi

test_env=$(mktemp -d)
trap 'rm -rf -- "$test_env"' EXIT
python3 -m venv "$test_env"
"$test_env/bin/pip" --disable-pip-version-check install pytest==9.2.0 requests==2.34.2
"$test_env/bin/python" -m pytest -q \
  tests/test_supabase_databricks_sync.py tests/test_supabase_backup_janitor.py

if [[ ${1:-} == --build ]]; then
  bun run typecheck
  VITE_SUPABASE_URL=https://huadtiuuoiriqrjpjxhr.supabase.co \
    VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_placeholder \
    VITE_APP_URL=https://open-connect.site bun run build
fi
