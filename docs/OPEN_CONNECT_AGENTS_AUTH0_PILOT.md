# Open Connect Agents and Auth0 pilot

This is an isolated, development-only Cloudflare Worker with a SQLite-backed
Durable Object. It does not run GitHub jobs, execute model or MCP tools, rewrite
existing Pages/API routing, use production data, or introduce a second deployer
for an existing service. The agent profile is read-only and does not require
these deployment resources; GitHub's hosted Copilot execution uses the
account's separate feature entitlement.

- Staging: https://open-connect-agents-staging.tanauancharles1.workers.dev
- Auth0 issuer: https://dev-yd7je5twh6ug2h5v.us.auth0.com/
- API audience (no trailing slash): https://api.open-connect.site
- Auth0 application: Open Connect Auth Pilot (public SPA). Its client ID is
  public; no client secret is used. Allow only the staging origin and its
  exact /callback. Use code flow with PKCE and request the user-delegated
  read:agent scope. Do not grant machine or anonymous access.

The login page only uses the access token in memory, and does not consume the
ID token. The API verifies the issuer, audience, client, signing key, expiry,
and scope before doing any Durable Object lookup. The object name includes the
issuer, subject, and requested ID. No D1 or KV bindings are required for this
pilot. A 200 from /health proves bindings are present, not that a user can sign in.

## Validation and rollout

1. Run Node 22+ against worker.test.mjs with node --test. In GitHub, keep the
   PR review and existing checks separate; this new workflow must not replace
   or impersonate an existing required check.
2. On protected main only, configure a GitHub environment named
   open-connect-agents-staging with approved reviewers where available and a
   main-only deployment policy. Set CLOUDFLARE_ACCOUNT_ID as an environment
   variable and CLOUDFLARE_API_TOKEN as an environment secret using the
   smallest supported Cloudflare account permissions. Do not paste the token
   into a PR or add it to fork/PR jobs.
3. Use the manual Open Connect Agents staging workflow to deploy; do not also
   connect Workers Builds to this same staging Worker. Verify /health gives
   200 and unauthenticated /agent/pilot gives 401.
4. In a real browser, sign in with the development application and check the
   status message. Repeat with another user, an other-audience token, and a
   missing-scope token in a controlled test. Do not promote to production
   until these pass, the existing identity ownership/data model is reconciled,
   and a separate production tenant/cutover is approved.

## Where the GitHub runner belongs

An ordinary Workers isolate is not a supported GitHub Actions runner host.
Keep public/fork PRs on GitHub-hosted runners. The existing PRs #1099 and #1106
cover the separate disposable Linux path. For a real self-hosted job, use an
owner-approved ephemeral Linux machine, a repository-scoped runner group
where available, single-job registration, no production credentials, fresh
disks, paired label/runner restrictions, and a trusted-branch canary. Public
or fork code must never execute on that runner. Preserve existing rulesets
and protected environments. Don't enable a paid Cloudflare Container or a
paid Copilot plan implicitly.
