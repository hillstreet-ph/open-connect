import { DurableObject } from "cloudflare:workers";

const settings = [
  "OC_ENVIRONMENT",
  "OC_ALLOW_PRODUCTION",
  "OC_PUBLIC_BASE_URL",
  "OC_OIDC_ISSUER",
  "OC_OIDC_AUDIENCE",
  "OC_ALLOWED_ORIGINS",
  "OC_E2B_CREDENTIAL_REF",
  "OC_OPENBROWSER_URL",
  "OC_OPENBROWSER_CREDENTIAL_REF",
  "OC_BROWSER_WORKER_URL",
  "OC_BROWSER_WORKER_CREDENTIAL_REF",
  "OC_BROWSER_PROFILE_STORE_REF",
  "OC_GUACAMOLE_URL",
  "OC_GUACAMOLE_CREDENTIAL_REF",
  "OC_MODEL_GATEWAY_URL",
  "OC_MODEL_GATEWAY_CREDENTIAL_REF",
  "OC_SESSION_TTL_SECONDS",
];

export class OpenConnectApi extends DurableObject {
  starting;
  ready = false;

  async start(container) {
    if (!container.running) {
      const env = {};
      for (const name of settings) {
        if (typeof this.env[name] === "string" && this.env[name]) {
          env[name] = this.env[name];
        }
      }
      container.start({
        image: container.images.base,
        instance: "lite",
        enableInternet: true,
        env,
      });
    }

    const port = container.getTcpPort(8080);
    const healthPath = this.env["OC_API_HEALTH_PATH"] ?? "/healthz";
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      try {
        const response = await port.fetch(new URL(healthPath, "http://container"), {
          signal: AbortSignal.timeout(1000),
        });
        await response.body?.cancel();
        if (response.ok) return;
      } catch {
        // The Python server may still be starting.
      }
      await scheduler.wait(250);
    }
    throw new Error("Open Connect API container did not become ready");
  }

  async fetch(request) {
    const container = this.ctx.container;
    if (!container) return new Response("API container unavailable", { status: 503 });

    if (!container.running) this.ready = false;
    if (!this.ready) {
      this.starting ??= this.start(container).finally(() => {
        this.starting = undefined;
      });
      try {
        await this.starting;
        this.ready = true;
      } catch {
        return new Response("API container unavailable", {
          status: 503,
          headers: { "cache-control": "no-store" },
        });
      }
    }

    const url = new URL(request.url);
    url.protocol = "http:";
    url.host = "container";
    const forwarded = new Request(url, request);
    forwarded.headers.delete("host");
    try {
      return await container.getTcpPort(8080).fetch(forwarded);
    } catch {
      this.ready = false;
      return new Response("API container unavailable", {
        status: 503,
        headers: { "cache-control": "no-store" },
      });
    }
  }
}

export default {
  fetch(request, env) {
    // The Python control plane keeps sessions in memory, so all requests
    // for this deployment must reach the same container.
    return env.API.getByName("control-plane").fetch(request);
  },
};
