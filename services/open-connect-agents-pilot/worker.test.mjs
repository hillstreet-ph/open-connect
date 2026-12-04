import test from "node:test";
import assert from "node:assert/strict";
import worker, { agentKey, verifyAccessToken } from "./worker.mjs";

const issuer = "https://open-connect.example.auth0.com/";
const audience = "https://api.open-connect.site";
const client = "open-connect-pilot-client";
const now = 1_800_000_000;
const alg = {
  name: "RSASSA-PKCS1-v1_5",
  hash: "SHA-256",
  modulusLength: 2048,
  publicExponent: new Uint8Array([1, 0, 1]),
};
const keys = await crypto.subtle.generateKey(alg, true, ["sign", "verify"]);
const jwk = {
  ...(await crypto.subtle.exportKey("jwk", keys.publicKey)),
  kid: "test",
  alg: "RS256",
};
const claims = {
  iss: issuer,
  aud: [audience],
  azp: client,
  sub: "auth0|a",
  iat: now - 20,
  exp: now + 60,
  scope: "read:agent",
};
const b64 = (data) => Buffer.from(data).toString("base64url");
const fetchKeys = async (url) => {
  assert.equal(url, issuer + ".well-known/jwks.json");
  return Response.json({ keys: [jwk] });
};

async function sign(payload, header = { alg: "RS256", kid: "test" }) {
  const body = b64(JSON.stringify(header)) + "." + b64(JSON.stringify(payload));
  const sig = await crypto.subtle.sign(alg, keys.privateKey, new TextEncoder().encode(body));
  return body + "." + b64(sig);
}

const config = { issuer, audience, client };
const verify = (token) => verifyAccessToken(token, config, fetchKeys, now);
test("accepts a correctly signed user access token", async () => {
  assert.equal((await verify(await sign(claims))).sub, claims.sub);
});
for (const [label, change] of Object.entries({
  audience: { aud: "https://api.hillstreet.example" },
  issuer: { iss: "https://hillstreet.example.auth0.com/" },
  client: { azp: "hillstreet-client" },
  expiration: { exp: now },
  notBefore: { nbf: now + 60 },
  machineClient: { sub: "machine@clients", gty: "client-credentials" },
})) {
  test("denies wrong " + label, async () => {
    await assert.rejects(verify(await sign({ ...claims, ...change })));
  });
}
test("rejects a modified signature and unsupported JWT headers", async () => {
  const [h, p, s] = (await sign(claims)).split(".");
  await assert.rejects(verify([h, p, (s[0] === "A" ? "B" : "A") + s.slice(1)].join(".")));
  await assert.rejects(verify(await sign(claims, { alg: "none", kid: "test" })));
  await assert.rejects(verify(await sign(claims, { alg: "RS256", kid: "test", crit: ["x"] })));
});
test("users and issuers never share an agent identifier", () => {
  assert.notEqual(agentKey(claims, "pilot"), agentKey({ ...claims, sub: "auth0|b" }, "pilot"));
  assert.notEqual(
    agentKey(claims, "pilot"),
    agentKey({ ...claims, iss: "https://other.invalid/" }, "pilot"),
  );
});
test("staging gateway enforces scope before lookup and forwards only a fresh internal GET", async () => {
  const gatewayIssuer = "https://gateway-test.auth0.com/";
  const gatewayNow = Math.floor(Date.now() / 1000);
  const gatewayClaims = {
    iss: gatewayIssuer,
    aud: [audience],
    azp: client,
    sub: "auth0|gateway-user",
    iat: gatewayNow - 5,
    exp: gatewayNow + 300,
    scope: "read:agent",
  };
  const gatewayJwk = {
    ...(await crypto.subtle.exportKey("jwk", keys.publicKey)),
    kid: "test",
    alg: "RS256",
  };
  const env = {
    PILOT_ORIGIN: "https://staging.example",
    AUTH0_ISSUER: gatewayIssuer,
    AUTH0_AUDIENCE: audience,
    AUTH0_CLIENT_ID: client,
  };
  const lookups = [];
  const forwarded = [];
  env.AGENT = {
    idFromName(name) {
      lookups.push(name);
      return { key: name };
    },
    get(id) {
      return {
        async fetch(...args) {
          forwarded.push({ id, args });
          return Response.json({ ok: true });
        },
      };
    },
  };
  const originalFetch = globalThis.fetch;
  const jwksRequests = [];
  globalThis.fetch = async (input, init) => {
    jwksRequests.push({ input, init });
    assert.equal(input, gatewayIssuer + ".well-known/jwks.json");
    assert.equal(init.redirect, "error");
    return Response.json({ keys: [gatewayJwk] });
  };
  const get = (path, token) =>
    worker.fetch(
      new Request(env.PILOT_ORIGIN + path, {
        headers: {
          authorization: "Bearer " + token,
          "x-caller-secret": "must-not-be-forwarded",
        },
      }),
      env,
    );

  try {
    const missingScope = await sign({ ...gatewayClaims, scope: "profile" });
    const denied = await get("/agent/pilot", missingScope);
    assert.equal(denied.status, 403);
    assert.deepEqual(lookups, []);
    assert.deepEqual(forwarded, []);

    const valid = await get("/agent/pilot", await sign(gatewayClaims));
    assert.equal(valid.status, 200);
    assert.equal(jwksRequests.length, 1);
    assert.deepEqual(lookups, [agentKey(gatewayClaims, "pilot")]);
    assert.equal(forwarded.length, 1);
    assert.equal(forwarded[0].id.key, agentKey(gatewayClaims, "pilot"));
    assert.equal(forwarded[0].args.length, 1);
    assert.equal(forwarded[0].args[0], "https://open-connect-agent.internal/");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
test("staging route rejects missing or malformed tokens before reaching storage", async () => {
  const env = {
    PILOT_ORIGIN: "https://staging.example",
    AUTH0_ISSUER: issuer,
    AUTH0_AUDIENCE: audience,
    AUTH0_CLIENT_ID: client,
    AGENT: {
      idFromName() {
        throw Error("must not reach storage");
      },
    },
  };
  const get = (path, init) => worker.fetch(new Request(env.PILOT_ORIGIN + path, init), env);
  assert.equal((await get("/health")).status, 200);
  assert.equal((await get("/agent/pilot")).status, 401);
  assert.equal(
    (await get("/agent/pilot", { headers: { authorization: "Bearer not.a.jwt" } })).status,
    401,
  );
  assert.equal((await get("/agent/pilot", { method: "POST" })).status, 405);
  assert.equal((await get("/admin")).status, 404);
  assert.equal((await get("/mcp")).status, 404);
  assert.equal(
    (await worker.fetch(new Request(env.PILOT_ORIGIN + "/health"), { ...env, AUTH0_ISSUER: "" }))
      .status,
    503,
  );
});
