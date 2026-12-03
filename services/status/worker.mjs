const targets = [
  ["Website", "https://open-connect.site/"],
  ["Control-plane API", "https://api.open-connect.site/healthz"],
  ["MCP OAuth discovery", "https://open-connect.site/.well-known/oauth-protected-resource"],
];

async function check([name, url]) {
  try {
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(4000),
      headers: { "cache-control": "no-cache" },
    });
    const access = response.headers.get("location")?.includes("/cdn-cgi/access/login/");
    const json = response.headers.get("content-type")?.includes("application/json");
    await response.body?.cancel();
    if (access) return { name, state: "Access challenge" };
    return {
      name,
      state: response.ok && (name === "Website" || json) ? "Reachable" : "Check failed",
    };
  } catch {
    return { name, state: "Check failed" };
  }
}

export default {
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(null, { status: 405, headers: { allow: "GET, HEAD" } });
    }
    if (pathname === "/healthz") return new Response(request.method === "HEAD" ? null : "ok");
    if (pathname !== "/" && pathname !== "/api/status") return new Response(null, { status: 404 });

    const headers = { "cache-control": "no-store", "x-content-type-options": "nosniff" };
    const components = await Promise.all(targets.map(check));
    const checkedAt = new Date().toISOString();
    if (pathname === "/api/status") {
      return new Response(
        request.method === "HEAD" ? null : JSON.stringify({ checkedAt, components }),
        {
          headers: { ...headers, "content-type": "application/json; charset=utf-8" },
        },
      );
    }
    const rows = components
      .map(({ name, state }) => "<tr><th scope='row'>" + name + "</th><td>" + state + "</td></tr>")
      .join("");
    const html =
      "<!doctype html><html lang='en'><meta charset='utf-8'><meta name='viewport' content='width=device-width, initial-scale=1'><title>Open Connect Status</title><style>body{font:1rem system-ui;max-width:48rem;margin:4rem auto;padding:0 1.25rem;color:#19222e;background:#f8fafc}table{width:100%;border-collapse:collapse;background:white}th,td{text-align:left;padding:1rem;border-bottom:1px solid #dbe2ea}p{line-height:1.5}a{color:#174aa6}</style><main><h1>Open Connect Status</h1><p>Live reachability checks for deployed endpoints. Reachability does not verify signed-in workflows.</p><table><thead><tr><th>Component</th><th>Result</th></tr></thead><tbody>" +
      rows +
      "</tbody></table><p>Checked at <time datetime='" +
      checkedAt +
      "'>" +
      checkedAt +
      "</time></p><p><a href='/api/status'>JSON status</a></p></main></html>";
    return new Response(request.method === "HEAD" ? null : html, {
      headers: { ...headers, "content-type": "text/html; charset=utf-8" },
    });
  },
};
