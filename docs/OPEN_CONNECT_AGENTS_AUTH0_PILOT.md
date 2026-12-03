# Open Connect Agents and Auth0 pilot

This is an isolated, development-only Cloudflare Worker using the Agents SDK
and a SQLite-backed Durable Object. The existing pilot namespace and storage
key are preserved. Keep the nodejs_compat flag: the Cloudflare Agents SDK
requires it, even though the gateway uses standard Web APIs. Authenticated
requests use server-selected routing; the raw
SDK paths and connections are not exposed. It does not run GitHub jobs, execute model or MCP tools, rewrite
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

1. In the service directory, use Node.js 24.x and run npm install and npm run
   check. This runs signed-token tests, SDK entry-point unit tests, and a Wrangler dry-run bundle. In GitHub, keep the
   PR review and existing checks separate; this new workflow must not replace
   or impersonate an existing required check.
2. For Workers Builds, select only this service directory, use npm run check
   as the build command and npm run deploy:staging as the deploy command, and
   disable preview builds. Scope the trigger to the reviewed staging branch
   during validation, then move it to protected main after approval. Leave
   OPEN_CONNECT_AGENTS_DEPLOYER unset while Workers Builds owns staging.
3. For GitHub Actions instead, set repository variable
   OPEN_CONNECT_AGENTS_DEPLOYER=github-actions and disconnect Workers Builds
   first. On protected main only, configure a GitHub environment named
   open-connect-agents-staging with approved reviewers where available and a
   main-only deployment policy. Set CLOUDFLARE_ACCOUNT_ID as an environment
   variable and CLOUDFLARE_API_TOKEN as an environment secret (never as an environment or repository variable) using the
   smallest supported Cloudflare account permissions. Do not paste the token
   into a PR or add it to fork/PR jobs.
4. Verify /health gives 200 and reports cloudflare-agents-sdk, then
   confirm unauthenticated /agent/pilot gives 401. Pin the resolved npm lockfile
   before considering this pilot for production.
5. In a real browser, sign in with the development application and check the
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

## Production MCP cutover is separate

The direct production deployment at mcp.open-connect.site is not an output of
this workflow. Leave its authentication disabled until a production issuer and
audience are approved and the deployed API is replaced with source-controlled
code that enforces per-tool scopes, method-safe state mutations, bounded payloads,
and valid/cross-audience/unauthenticated MCP tests. Do not attach the development
Auth0 tenant to the production worker. The separate Railway API route is not part
of this pilot or cutover.
