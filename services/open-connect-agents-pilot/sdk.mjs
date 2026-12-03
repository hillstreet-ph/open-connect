import { Agent } from "agents";
import gateway from "./worker.mjs";

// Keep the staging namespace and its existing createdAt key. The HTTP
// gateway chooses the object after it verifies Auth0; no raw SDK route,
// browser-selected object name, or WebSocket upgrade is forwarded.
export class OpenConnectAgentPilot extends Agent {
  static options = { sendIdentityOnConnect: false };

  async onRequest(request) {
    if (request.method !== "GET" || new URL(request.url).pathname !== "/") {
      return new Response(null, { status: 404 });
    }

    const createdAt = await this.ctx.blockConcurrencyWhile(async () => {
      const previous = await this.ctx.storage.get("createdAt");
      if (previous) return previous;
      const created = new Date().toISOString();
      await this.ctx.storage.put("createdAt", created);
      return created;
    });

    return Response.json(
      { createdAt },
      {
        headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" },
      },
    );
  }
}

export default {
  async fetch(request, env) {
    const response = await gateway.fetch(request, env);
    if (new URL(request.url).pathname !== "/health" || !response.ok) return response;
    const payload = await response.json();
    return Response.json(
      { ...payload, runtime: "cloudflare-agents-sdk" },
      { headers: response.headers },
    );
  },
};
