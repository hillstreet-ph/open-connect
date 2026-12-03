# Open Connect — Copilot instructions

These instructions apply to Copilot and coding agents working in this repository. Read `AGENTS.md`, `CLAUDE.md`, `README.md`, and `DEVELOPMENT.md` before infrastructure, data, identity, release, or deployment work.

## Product and provider boundaries

- Treat `hillstreet-org/open-connect` as the canonical product repository. Keep projects, credentials, workspaces, deployment permissions, and data isolated by repository.
- Preserve the currently deployed provider for each service until its replacement has passed a documented staging, compatibility, data-reconciliation, rollback, and production-verification gate. Never infer deployment ownership from a prior chat or plan; inspect the current repository and provider configuration first.
- Keep Cloudflare responsible for the public edge and Pages. Do not change apex/www routing or expose a new API origin until health, auth, CORS, callbacks, MCP, DNS, TLS, and rollback have been verified.
- Treat Supabase as the current application identity and transactional-data dependency unless a reviewed migration proves otherwise. Databricks is an analytics/lakehouse destination, not a drop-in transactional database or identity provider. Do not retire Supabase based only on exports or matching row counts.
- Public customer authentication and staff access are separate concerns. Evaluate Auth0 as a possible public-identity provider and Cloudflare Access for staff/admin protection; preserve existing identities, role mappings, callbacks, and sessions through a staged migration. Do not claim either is configured until tested against the live tenant.
- Keep the existing server runtime until a replacement is proven. Do not provision paid or recurring resources without explicit authorization. A stated preference for free tiers is not a guarantee of unlimited or zero-cost use.
- Linear and Sentry integrations must be verified per project and scoped to the matching repository/environment. Do not claim an integration is connected based on a configuration file alone.

## Credentials and connectors

- Never place secrets, bearer tokens, OAuth client secrets, private keys, recovery codes, or credential-bearing URLs in source, documentation, PRs, logs, prompts, Copilot instructions, or generated artifacts.
- Do not copy credentials from chat, screenshots, attachments, or terminal output into any store or use them to authenticate. If credentials are exposed, do not revoke or rotate them without explicit owner authorization; explain the exposure and recommend that the owner rotate them through the provider.
- Use only approved provider secret stores or narrowly scoped GitHub Actions secrets. Prefer OIDC/short-lived credentials where supported. Never use a privileged value in a `VITE_` variable.
- Treat Composio and Open Connect connections as delegated access, not as permission to disclose credentials, widen scopes, or perform destructive actions. Inspect the requested action, account, project, and side effects before use.

## CI, runners, PRs, and releases

- This is a public repository. Keep fork and other untrusted PR code off persistent self-hosted runners and away from production secrets or internal networks. Use hosted runners or disposable, isolated runners with no persistent credentials.
- Keep runner routing opt-in until a trusted canary proves the runner group, labels, isolation, Docker/Postgres, browser dependencies, cleanup, and GitHub scheduling. A runner cannot fix a GitHub job that is not scheduled.
- Never fabricate CI/status results, weaken branch protection, bypass required checks, self-approve, or merge around a failing or pending gate. Auto-merge may be used only when the repository's genuine required checks, reviews, and rules are satisfied.
- Review every PR at its current head SHA and against the current base. Run the exact affected tests; rerun validation whenever either SHA changes. Fix findings on the PR branch through a new commit, not by rewriting published history.
- Before release, validate the repository's Bun lockfile and relevant lint, tests, typecheck, production build, SSR, and browser checks. Treat external production smoke and local tests as distinct evidence.
- Publish immutable image tags/digests, deploy only approved refs through protected environments, and record the actual deployed commit, deployment ID, health evidence, and rollback target. A successful build is not proof of deployment.

## Data, migrations, and operations

- Inspect migration history, generated types, live ownership, grants, RLS, and backups before changing data or auth. Do not edit a migration already applied in production; ship a later migration.
- Use staged, reversible migrations with before/after reconciliation and tested rollback. Preserve data, identities, audit history, grants, and least-privilege policies.
- Keep Databricks sync and analytics idempotent and explicitly scoped. Never treat an analytics mirror or backup export as the live transactional source without a reviewed cutover.
- Do not configure schedules that incur unapproved spend or repeatedly call external providers. Validate one manual run first, then enable bounded schedules with monitoring and failure alerts.
- Report blockers and evidence precisely. If a provider API, runner, credential, or approval is unavailable, stop that external operation rather than claiming completion.

## Project conventions

- Default user-facing language is English. Use the approved HillStreet parent/project naming and Hong Kong locale only where the relevant product/provider configuration supports it.
- Follow `DEVELOPMENT.md` branch/release flow and repository code-change instructions. Preserve published Git history; never force-push, amend, rebase, or squash already-published commits.
- Reuse existing workflows, registries, helpers, and provider resources. Do not create a duplicate project, app, runner, secret store, database, domain, or scheduler without an explicit architecture decision.
