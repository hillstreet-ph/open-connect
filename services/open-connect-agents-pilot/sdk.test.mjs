import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// The real Agent base is a Workers module. These tests exercise the deployed
// entry point with a stubbed base; the Wrangler bundle checks real SDK imports.
const mock =
  "data:text/javascript," +
  encodeURIComponent("export class Agent { constructor(ctx) { this.ctx = ctx; } }");
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    return specifier === "agents"
      ? { shortCircuit: true, url: mock }
      : nextResolve(specifier, context);
  },
});
const { default: worker, OpenConnectAgentPilot } = await import("./sdk.mjs").finally(() =>
  hooks.deregister(),
);

const origin = "https://staging.example";
const env = {
  PILOT_ORIGIN: origin,
  AUTH0_ISSUER: "https://open-connect.example.auth0.com/",
  AUTH0_AUDIENCE: "https://api.open-connect.site",
  AUTH0_CLIENT_ID: "open-connect-pilot-client",
  AGENT: {
    idFromName() {
      throw new Error("untrusted requests must not reach the agent");
    },
  },
};
const get = (path, options) => new Request(origin + path, options);

test("the deployment entry reports SDK readiness without masking a failed health check", async () => {
  const ready = await worker.fetch(get("/health"), env);
  assert.equal(ready.status, 200);
  assert.equal(ready.headers.get("cache-control"), "no-store");
  assert.equal((await ready.json()).runtime, "cloudflare-agents-sdk");
  const missing = await worker.fetch(get("/health"), { ...env, AUTH0_ISSUER: "" });
  assert.equal(missing.status, 503);
  assert.equal((await missing.json()).runtime, undefined);
});

test("the SDK entry denies raw object and WebSocket routes", async () => {
  const route = "/agents/agent/other-user";
  assert.equal((await worker.fetch(get(route), env)).status, 404);
  assert.equal(
    (await worker.fetch(get(route, { headers: { upgrade: "websocket" } }), env)).status,
    404,
  );
  assert.equal((await worker.fetch(get("/agent/pilot"), env)).status, 401);
});

test("the agent preserves an existing timestamp and rejects other routes before storage", async () => {
  const initial = "2026-12-01T00:00:00.000Z";
  const values = new Map([["createdAt", initial]]);
  let writes = 0;
  const object = new OpenConnectAgentPilot({
    blockConcurrencyWhile: (fn) => fn(),
    storage: {
      get: (key) => values.get(key),
      put: (key, value) => {
        writes++;
        values.set(key, value);
      },
    },
  });
  assert.equal(
    (await object.onRequest(new Request("https://object.invalid/", { method: "POST" }))).status,
    404,
  );
  assert.equal(
    (await object.onRequest(new Request("https://object.invalid/unexpected"))).status,
    404,
  );
  assert.equal(
    (await (await object.onRequest(new Request("https://object.invalid/"))).json()).createdAt,
    initial,
  );
  assert.equal(writes, 0);
});
