# Open Connect GitHub organization transfer

Transfer the existing repository from `hillstreet-ph/open-connect` to `hillstreet-org/open-connect` through GitHub's repository transfer feature. Keep the repository name `open-connect`, branch `main`, and product domain `open-connect.site`. A GitHub owner initiates this transfer. No Cloudflare zone, Auth0 tenant, databases, payment accounts, or customer records move with it.

`AGENTS.md` now names `hillstreet-org/open-connect` as the canonical repository. Until this transfer is accepted, keep the pre-transfer owner in day-to-day commands and update the canonical links in step 4 of the cutover; do not treat the destination as live before GitHub confirms the transfer.

## Before the transfer

1. Confirm access to the intended `hillstreet-org`, permission to create repositories there, and availability of the `open-connect` repository slot. A 404 from a connector can also mean the destination is private.
2. Confirm the destination Actions policy, runner permissions, and billing status. Run a minimal no-secret job in an existing authorized destination test repository if one is available. A successful Cloudflare preview on the old repository is independent of GitHub Actions scheduling.
3. Freeze merges and record the current GitHub main SHA, open PRs, release and tag lists, rulesets, required check names and their expected publishers, environments and deployment protections, runner groups and labels, and secret and variable **names and scope**. Never put secret values into the transfer record.
4. Record the live Pages deployment and its commit from `https://open-connect.site/build-info.json`, the Pages build settings in `wrangler.toml`, and the staging Git build information for `open-connect-agents-staging`. The staging origin is `https://agents-staging.open-connect.site` and its branch is `setup/open-connect-auth0-agents-staging`. Retain rollback deployments.
5. Map installed GitHub Apps and external repository connections. This includes Cloudflare Workers and Pages, AI AgenTeam, Lovable, and any connected Linear, Sentry, GitBook, CI or Docker Hub automation. Record which organization owns each installation and which workflow consumes it. GitHub describes which repository settings travel with a native transfer. Destination organization grants and remote-provider installations still need verification.

## Transfer and repository ownership cutover

1. Use **Settings → General → Danger Zone → Transfer ownership** in the existing GitHub repository. Select `hillstreet-org` and retain the name `open-connect`. Follow the destination's acceptance flow if GitHub requires one. Avoid creating a fresh repository or pushing a mirror as the transfer.
2. Verify the destination repository, its `main` SHA, and representative PRs, tags and releases. Check that the old URL redirects. Update local remotes after the new URL works.
3. Search from the verified new checkout for owner-bound paths. Inspect matches individually so historical attribution, source pins, and links to other HillStreet projects remain accurate.

```bash
git remote -v
git rev-parse HEAD
git grep -n -E 'hillstreet-ph(/open-connect|%2[Ff]open-connect)|repository_owner|workflow_ref|job_workflow_ref' -- . ':!bun.lock'
```

4. Update the canonical repository links in `AGENTS.md` and active integration configuration after the transfer. **Scheduler identity requires a coordinated change.** `src/lib/github-actions-oidc.ts` matches both `hillstreet-ph/open-connect` and the fully qualified `.github/workflows/scheduler-runner.yml@refs/heads/main` claim. Update the exact claims and regression tests together. Check trusted credential-provider policies and other owner-bound audiences. Keep signature, issuer, expiration and audience validation. Test acceptance of the new owner and denial of a wrong owner, workflow or ref.
5. Install or authorize Cloudflare Workers and Pages and AI AgenTeam for the destination repository. Use destination installation IDs and scoped tokens where needed. Verify read, branch/PR write and check reporting independently. Review Lovable and other integrations through their supported repository connection controls. Avoid disconnecting a working deployment until the destination connection is ready.

## Actions restart

- Recreate any destination organization-level variables, secret grants and runner group access. Verify repository and environment items that transferred. Do not move secret values through chat, docs, Git, or logs.
- Check environment names, branch constraints, reviewer requirements and App-based protections. Confirm the required checks publish under the expected identity. A GitHub App installation tied to the old organization needs an explicit destination authorization.
- Run one trusted shell job and one Docker-backed validator canary. Use isolated disposable Linux capacity for Docker and untrusted workloads. A Cloudflare Worker hosts the app, and Workers Builds performs Cloudflare deployment.
- Review [runner routing PR #1099](https://github.com/hillstreet-ph/open-connect/pull/1099) at its current head. Validate the exact PR head and the applicable database and browser tests before merge. An organization transfer alone does not guarantee that GitHub resumes scheduling.

## Cloudflare, identity and release verification

- Verify or reconnect the **existing** `open-connect-app` Pages project to the destination repo through the supported Git integration. Keep current domains, build settings, secrets and bindings. If Cloudflare requires a replacement project, stage and verify the replacement before moving a custom domain.
- Verify the **existing** `open-connect-agents-staging` Worker Builds connection targets the transferred staging branch, with root `/services/open-connect-agents-pilot`, build `npm run check`, and deploy `npm run deploy:staging`. Keep preview builds disabled. Check the production frontend and this staging service independently.
- Preserve the Auth0 customer, staff and staging registrations and exact callback allowlists. The active staff team callback is independent of GitHub repository ownership. Keep staging on `agents-staging.open-connect.site`. Customer auth and Supabase retirement are separate cutovers.
- Verify the Git-connected build, check production build metadata against the expected SHA, and smoke-test apex, sign-in entry, API health, and authorized MCP discovery. For authenticated checks use an approved test account. Confirm the staging health response and unauthenticated token denial. Verify Sentry release and event ingestion where configured.
- Resume automated writes and schedules only after the exact new repository identity, runner scheduling, required status publication, and deployment canary pass.

## Rollback

If production regresses, restore the last verified Cloudflare deployment or binding first. Pause schedulers or write-capable automations whose new identity has not been verified. Restore the prior provider connection only if supported and tested. Treat a GitHub ownership reversal as a separate owner decision and verify eligibility before relying on it.

References: [GitHub repository transfers](https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository) and [Cloudflare Pages GitHub integration](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/).
