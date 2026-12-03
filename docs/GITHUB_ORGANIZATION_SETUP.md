# Organization Actions setup

This repository is prepared for ownership under `hillstreet-org/open-connect`.

## Required once in GitHub

1. Enable Actions in **Settings → Actions → General**.
2. Set the repository default branch to `main`.
3. Protect `main` and `development`; require `Build & validate` on pull requests.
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

## Package path

The control-plane container is built from `control-plane/Dockerfile` and published as `hillstreet/open-connect` with immutable SHA, branch, tag, and semantic release tags.

Machine-readable setup inventory: `deploy/organization-actions.json`.
