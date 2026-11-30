#!/usr/bin/env bash
# End-to-end commit sync: stage working changes, branch, commit, push, open PR, enable auto-merge.
# Usage: bash scripts/e2e-sync.sh "commit message" [--base main] [--branch name] [--dry-run]
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

BASE="main"
BRANCH=""
DRY_RUN=0
MESSAGE=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --base) BASE="$2"; shift 2;;
    --branch) BRANCH="$2"; shift 2;;
    --dry-run) DRY_RUN=1; shift;;
    -h|--help) sed -n '2,3p' "$0"; exit 0;;
    -*) echo "Unknown flag: $1" >&2; exit 2;;
    *) if [[ -z "$MESSAGE" ]]; then MESSAGE="$1"; shift; else echo "Unexpected arg: $1" >&2; exit 2; fi;;
  esac
done

[[ -n "$MESSAGE" ]] || { echo 'Usage: bash scripts/e2e-sync.sh "commit message" [--base main] [--branch name] [--dry-run]' >&2; exit 2; }
command -v git >/dev/null || { echo 'git required' >&2; exit 1; }
command -v gh >/dev/null || { echo 'gh CLI required' >&2; exit 1; }
gh auth status >/dev/null 2>&1 || { echo 'gh not authenticated; run: gh auth login' >&2; exit 1; }

ORIGINAL_BRANCH="$(git branch --show-current)"
[[ -n "$ORIGINAL_BRANCH" ]] || { echo 'Detached HEAD; check out a branch first' >&2; exit 1; }

if [[ -z "$BRANCH" ]]; then
  SLUG="$(printf '%s' "$MESSAGE" | tr '[:upper:]' '[:lower:]' | tr -cs 'a-z0-9' '-' | sed 's/^-//;s/-$//' | cut -c1-40)"
  BRANCH="auto/${SLUG:-change}-$(date +%Y%m%d-%H%M%S)"
fi

run() { if [[ "$DRY_RUN" -eq 1 ]]; then echo "+ $*"; else "$@"; fi; }

echo "== e2e-sync =="
echo "base:    $BASE"
echo "branch:  $BRANCH"
echo "from:    $ORIGINAL_BRANCH"

# Nothing to commit and no unpushed commits on a fresh branch -> stop early.
if git diff --quiet && git diff --cached --quiet && [[ -z "$(git ls-files --others --exclude-standard)" ]]; then
  if git rev-parse --verify "origin/$BRANCH" >/dev/null 2>&1; then
    echo "No local changes; branch origin/$BRANCH already exists. Nothing to sync."
    exit 0
  fi
  echo "No local changes to commit." >&2
  exit 1
fi

# Never commit directly onto the base branch: move work onto the feature branch first.
if [[ "$ORIGINAL_BRANCH" == "$BASE" || "$ORIGINAL_BRANCH" == "main" || "$ORIGINAL_BRANCH" == "master" ]]; then
  run git switch -c "$BRANCH"
else
  run git switch -c "$BRANCH" 2>/dev/null || run git switch "$BRANCH"
fi

run git add -A
if ! git diff --cached --quiet; then
  run git commit -m "$MESSAGE" -m "Generated with [Devin](https://devin.ai)" -m "Co-Authored-By: Devin <158243242+devin-ai-integration[bot]@users.noreply.github.com>"
fi

run git push -u origin "$BRANCH"

if [[ "$DRY_RUN" -eq 1 ]]; then
  echo "+ gh pr create --base $BASE --head $BRANCH"
  echo "+ gh pr merge --auto --merge"
  exit 0
fi

PR_URL="$(gh pr create --base "$BASE" --head "$BRANCH" --title "$MESSAGE" --body "$(cat <<EOF
## Summary

$MESSAGE

Automated end-to-end sync via \`scripts/e2e-sync.sh\`.

#### Test plan
- [ ] CI checks

Generated with [Devin](https://devin.ai)
EOF
)")"
echo "PR: $PR_URL"

gh pr merge "$PR_URL" --auto --merge && echo "auto-merge enabled; PR merges when required checks pass"
