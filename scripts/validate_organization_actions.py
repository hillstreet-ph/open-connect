#!/usr/bin/env python3
"""Validate organization-safe GitHub Actions ownership strings."""

from pathlib import Path

repo = "hillstreet-org/open-connect"
workflow = Path(".github/workflows/control-plane-docker.yml")
text = workflow.read_text()

checks = {
    "organization owner guard": "github.repository_owner == 'hillstreet-org'" in text,
    "canonical source label": "https://github.com/hillstreet-org/open-connect" in text,
    "old owner guard removed": "github.repository == 'hillstreet-ph/open-connect'" not in text,
}

failed = [name for name, ok in checks.items() if not ok]
if failed:
    raise SystemExit("Organization Actions validation failed: " + ", ".join(failed))

print(f"Organization Actions validation passed for {repo}")
