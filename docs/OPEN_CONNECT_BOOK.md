# Open Connect Book

## Start here

Open Connect brings workspaces, integrations, and AI tools together. The public website is [open-connect.site](https://open-connect.site). The status hostname is [status.open-connect.site](https://status.open-connect.site).

## Connect and integrate

Use the existing MCP entry point at `https://open-connect.site/mcp` where configured. The dedicated `https://mcp.open-connect.site/mcp` URL is planned. Its rollout requires public OAuth discovery, exact resource audience validation, and compatibility checks for existing clients.

## Planned public services

| Host | Purpose |
| --- | --- |
| app.open-connect.site | Client workspace |
| api.open-connect.site | Versioned API |
| hooks.open-connect.site | Signed provider webhooks |
| docs.open-connect.site | Public documentation |

## Status and support

The status service checks public reachability of the website, control-plane API, and MCP discovery. Check the JSON output at `/api/status`. Report documentation and public product issues through [GitHub](https://github.com/hillstreet-org/open-connect/issues). Keep credentials and customer data out of public issues.
