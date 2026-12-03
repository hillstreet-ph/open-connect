# Organization Actions setup

This repository is prepared for ownership under `hillstreet-org/open-connect`.

## Required once in GitHub

1. Enable Actions in **Settings → Actions → General**.
2. Set the repository default branch to `main`.
3. Protect `main`, `staging`, and `development`; require `Build & validate` on pull requests.
4. Create the `container-publish` environment and require approval if publishing is operationally sensitive.
5. Add repository secret `VITE_SUPABASE_PUBLISHABLE_KEY` for an enriched public build. It may remain unset because CI has a placeholder.

## Optional secrets

- `AUTOMATION_TOKEN`: a least-privilege token for enhanced PR maintenance. If absent, `GITHUB_TOKEN` is used.
- `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`: required only for control-plane image publication.
- `OPEN_CONNECT_GITHUB_APP_ID` and `OPEN_CONNECT_GITHUB_APP_PRIVATE_KEY`: required only for GitHub App automation.

## Transfer notes

- Secrets and environment secrets do not transfer automatically. Add them after the repository is owned by `hillstreet-org`.
- GitHub Apps must be reauthorized for the transferred repository.
- Review organization Actions policy and runner/Actions billing in the organization settings.
- The Docker workflow is owner-scoped to `hillstreet-org`, so it will not publish from a fork or another account.
- Protected branch settings and required checks must be reapplied after transfer if they were repository-specific.

## Release branches and Auth0

| Stage | Branch | Promotion gate |
| --- | --- | --- |
| Development | `development` | Feature PRs pass Build & validate |
| Staging | `staging` | Review the development promotion PR, then smoke-test the deployed staging commit |
| Production | `main` | Open a staging-to-main PR after staging verification, then verify the production deployment SHA |

Use merge commits for the two promotion PRs so Git can track commits across all three branches. Keep any production hotfix in the upstream branches with a follow-up PR. The existing Cloudflare Pages production mapping stays on `main`.

Use separate Auth0 applications and API audiences for development, staging, and production. Use exact callback and logout allowlists for each environment. Browser clients use Authorization Code with PKCE. Services validate the issuer, audience, expiry, and required scopes. Store any confidential-client secret in the deployment environment's encrypted secret store.

The Agents pilot uses its own staging Worker and Auth0 configuration. Verify staging health, an unauthenticated request returning 401, and a signed staging token reaching the permitted endpoint. Keep production sign-in on its current provider until the production Auth0 application, account mapping, and rollback have been tested. Restrict each deployment environment to its approved branch before enabling its deploy workflow.

## Package path

The control-plane container is built from `control-plane/Dockerfile` and published as `hillstreet/open-connect` with immutable SHA, branch, tag, and semantic release tags.

Machine-readable setup inventory: `deploy/organization-actions.json`.
