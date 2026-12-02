# Open Connect automation runner

The repository already has PR review, lint and formatting fixes, guarded auto-merge, Cloudflare Pages deployments, and production revision verification. Those workflows retain their existing check names and permissions.

A repository administrator can set the Actions variable `OPEN_CONNECT_RUNNER_TARGET` to a JSON-encoded GitHub Actions runner selector. For a single label, enter the JSON string `"open-connect-ci"`, including the quotation marks. A bare label fails parsing. For a group and label, use `{"group":"open-connect-ci","labels":"open-connect-ci"}` after registering an ephemeral Linux x64 runner with the matching group and label. Open Connect is public. Keep fork PRs on GitHub-hosted runners. Prefer a separate private CI repository for self-hosted capacity. If a runner group is used with this public repository, restrict it explicitly to approved workflows and use disposable per-job runners with a clean filesystem, no persistent production credentials, and no access to internal services. Same-repository branches can execute code during dependency installation and builds. Verify repository and workflow restrictions before setting the variable.

If the variable is unset, jobs use GitHub-hosted `ubuntu-latest`. Fork pull requests also use GitHub-hosted runners. The shell selector covers review, maintenance, auto-fix, failure triage, roster smoke and production verification. Build & validate uses a separate `OPEN_CONNECT_DOCKER_RUNNER_TARGET` selector because its PostgreSQL tests start Docker containers. The required status publisher stays GitHub-hosted to keep status-write credentials separate from the build host. GitHub must accept and queue workflow runs before any runner can execute them. A self-hosted runner changes where accepted jobs execute. An account-wide Actions scheduling restriction requires restoring Actions or operating a separately authorized CI system that publishes genuine results for the exact commit.

The auto-fixer can inspect and validate a branch with the default GitHub token. Pushing an actual fix requires the existing `AUTOMATION_TOKEN` secret so that the push starts CI for the new commit. Do not use an organization-wide token for this repository.

Once a runner is online, rerun the required checks and confirm the validator published its result for the current PR SHA. GitHub auto-merge waits for its branch requirements. Cloudflare Pages builds the resulting main commit, and the deploy verification workflow compares the live revision with main.


## Migration inventory

The current workflow inventory contains 34 files. This PR introduces opt-in routing in six files. The other workflows retain their current targets until their triggers, runtime dependencies, and credentials are verified on a suitable runner.

| Workload | Runner requirement |
| --- | --- |
| Application CI | Disposable Linux Docker runner. Confirm PostgreSQL container startup and Playwright browser dependencies. |
| Shell review and verification | Isolated Linux shell runner. Give write-capable review and maintenance jobs only the approved scopes. |
| Control-plane CI, image builds, Playwright worker images, browser-monitor publishing | Verify Docker, service containers, Buildx, and registry access. Keep image publishing separate from PR execution. |
| Cloudflare production, release, recovery and secret synchronization | Use a protected deployment environment and short-lived scoped credentials. Keep these away from PR runners. |
| Databricks, Linear, Google Drive, Supabase and marketplace schedules | Validate service-specific credentials and test a single scheduled job before migration. |
| Fork pull requests | Keep GitHub-hosted routing. |
| Required commit status | GitHub-hosted publisher, or a separately authorized publisher for independently verified results when Actions cannot schedule. |

Use a distinct group and label for each execution class. Leave both variables unset until the respective runner passes a canary. The existing Railway runner is a shell runner and is not suitable for the Docker selector.
