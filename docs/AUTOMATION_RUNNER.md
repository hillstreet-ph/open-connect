# Open Connect automation runner

The repository already has PR review, lint and formatting fixes, guarded auto-merge, Cloudflare Pages deployments, and production revision verification. Those workflows retain their existing check names and permissions.

A repository administrator can set the Actions variable `OPEN_CONNECT_RUNNER_TARGET` to a JSON-encoded GitHub Actions runner selector. For a single label, enter the JSON string `"open-connect-ci"`, including the quotation marks. A bare label fails parsing. For a group and label, use `{"group":"open-connect-ci","labels":"open-connect-ci"}` after registering an ephemeral Linux x64 runner with the matching group and label. Restrict the group to this private repository. Give the runner a clean filesystem and no persistent production credentials. Same-repository branches can execute code during dependency installation and builds.

If the variable is unset, jobs use GitHub-hosted `ubuntu-latest`. Fork pull requests also use GitHub-hosted runners. The selector covers PR validation, review, maintenance, auto-fix, failure triage and production verification. GitHub must accept and queue workflow runs before any runner can execute them.

The auto-fixer can inspect and validate a branch with the default GitHub token. Pushing an actual fix requires the existing `AUTOMATION_TOKEN` secret so that the push starts CI for the new commit. Do not use an organization-wide token for this repository.

Once a runner is online, rerun the required checks and confirm the validator published its result for the current PR SHA. GitHub auto-merge waits for its branch requirements. Cloudflare Pages builds the resulting main commit, and the deploy verification workflow compares the live revision with main.
