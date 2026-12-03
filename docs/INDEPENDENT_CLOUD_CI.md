# Independent cloud validation

The GitHub Actions validator and a cloud Linux runner use the same `scripts/validate-ci.sh` suite. An Actions runner registered with GitHub still needs GitHub to schedule jobs. During an account scheduling lock, run the suite on independent cloud compute.

## Cloud host requirements

Use a disposable Linux VM with Git, Bash, Bun, Node.js, npm, Python 3, Docker, and the Chromium runtime dependencies used by the Playwright tests. The database tests start Postgres through Docker. Verify the selected instance and storage are within the cloud provider's free allowance before provisioning. Cloudflare Workers can support dispatch or monitoring, while the Linux VM runs validation.

Install PyYAML for the Python interpreter that runs validation. For a host using a virtual environment, activate it and run `python3 -m pip install PyYAML`. Verify the dependency with `python3 -c 'import yaml'`.

## Validate a pull request

1. Resolve the PR number, head SHA, base SHA, and synthetic merge SHA from GitHub. Confirm the candidate and base still match the PR before publishing results.
2. On the disposable VM, fetch the synthetic merge ref, verify its commit and parents, then check out that exact merge commit in a clean directory.
3. Run the shared script copied from a reviewed trusted revision outside the candidate checkout. Run it from the candidate repository and pass the full merge SHA. Run this process without GitHub write credentials, production secrets, or access to internal services.
4. Preserve the exit result, log, and exact head, base, and tested merge SHAs. Destroy the VM or reimage it before another untrusted PR.
5. A separate trusted publisher can post the real result to GitHub using a repository-scoped identity. First verify the expected status context and allowed source in branch rules. If an external check requires a ruleset change, use an explicit approved check identity and preserve existing review requirements. Keep the PR blocked when validation, provenance, or the base/head match is missing.

This suite covers the existing Build & validate shell steps. GitHub-specific checks, artifact upload, Docker image publishing, deployment permissions, and post-deploy smoke checks remain separate. An external build does not automatically satisfy those gates.
