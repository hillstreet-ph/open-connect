# Open Connect Auth0 staging service

Cloudflare Workers Builds watches `setup/open-connect-auth0-agents-staging` for the `open-connect-agents-staging` Worker. The build root is `services/open-connect-agents-pilot`. The build runs `npm run check` and deploys using `npm run deploy:staging`. Preview builds are disabled.

Verify `/health`, verify that an unauthenticated request to `/agent/pilot` receives HTTP 401, then complete the staging Auth0 sign-in using an authorized test account. See [the pilot runbook](../../docs/OPEN_CONNECT_AGENTS_AUTH0_PILOT.md) for the full checks. This service is separate from customer sign-in at open-connect.site.

The Git source is `hillstreet-org/open-connect`. The staging service and its Auth0 callback use `https://agents-staging.open-connect.site` and `https://agents-staging.open-connect.site/callback`.

For GitHub Actions staging smoke checks, configure `STAGING_ACCESS_CLIENT_ID` and `STAGING_ACCESS_CLIENT_SECRET` as encrypted environment secrets. The service token needs a Service Auth policy scoped to the staging Access application. The smoke test uses the token to reach the Worker and checks that the agent still returns 401 without an Auth0 bearer token.
