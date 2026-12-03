# HillStreet MCP OAuth pilot

The MCP route can validate a Better Auth access token for the Open Connect MCP audience. Existing gateway key authentication remains available. The pilot requires both server settings:

- `HILLSTREET_MCP_CLIENT_ID`: the registered Better Auth OAuth client ID for the MCP client.
- `HILLSTREET_MCP_ACCOUNT_LINKS`: a JSON object with verified Better Auth subjects as keys and existing Open Connect user UUIDs as values. Store this mapping in a Worker or Pages secret. Provision each link after independently verifying both accounts.

The pilot grants `mcp:connect` only, without organization, workspace, or project context. It still depends on the Open Connect backend for MCP initialization and application data.

Preview validation: the MCP authenticator compares the request origin and pathname against the fixed audience `https://open-connect.site/mcp`. A preview endpoint such as `https://pilot.example/mcp?transport=http` passes that comparison, because only the query string is ignored; other paths are rejected. Keep the JWT `audience` fixed at `https://open-connect.site/mcp` for the pilot and do not repoint it at a preview origin.

Before rollout, register the client's exact callback, validate the access token and user mapping with the offline test suite, then test the exact `https://open-connect.site/mcp` resource in a controlled rollout (arbitrary preview hosts reject pilot tokens), verify the MCP discovery metadata advertises the chosen issuer, then apply a scoped Access change. No other app or API accepts these tokens.
