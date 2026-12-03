# Open Connect API on Cloudflare

This staging target runs the existing FastAPI Docker image on Cloudflare Containers. The Worker passes requests to a single container so session creation and later actions reach the same process. FastAPI retains its existing authentication, tenant, and policy checks.

Cloudflare Containers requires Workers Paid and a Docker-enabled build runner. The staging manifest has no production custom domain. Set `OC_PUBLIC_BASE_URL`, `OC_OIDC_ISSUER` and the applicable optional settings from `.env.example` on the staging Worker. Keep provider credential references in encrypted Worker secrets.

From `control-plane/`, use Wrangler with `--config wrangler.cloudflare.json`. First build and verify the Docker image with the staging settings. Deploy the staging Worker and compare its responses with the current API.

Before routing production traffic, verify HTTPS, CORS for approved client origins, successful JWT authentication, rejection of anonymous and cross-tenant requests, and session create, action and delete using authorized staging accounts. The API currently keeps sessions and audit events in memory. Coordinate a session drain for cutover and verify restart behavior before adopting the replacement.

Keep a record of the current production DNS record. Attach the production hostname to the verified production Worker only after the release gates pass. Roll back by restoring the prior DNS record and verify the old origin before retiring it.
