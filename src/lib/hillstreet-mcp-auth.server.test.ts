import assert from "node:assert/strict";
import test from "node:test";
import { generateKeyPair, SignJWT } from "jose";
import { authenticateHillStreetMcp } from "./hillstreet-mcp-auth.server.ts";

const { publicKey, privateKey } = await generateKeyPair("EdDSA");
const issuer = "https://id.hillstreet.space/api/auth";
const resource = "https://open-connect.site/mcp";
const userId = "ee7f058d-2f20-4460-a198-67d40dff0e3a";
const links = JSON.stringify({ "test-subject": userId });

async function authenticate(overrides = {}, requestUrl = resource, configuredLinks = links) {
  const jwt = await new SignJWT({
    iss: issuer,
    aud: resource,
    sub: "test-subject",
    scope: "mcp:connect control:write",
    client_id: "test-client",
    sid: "test-session",
    exp: Math.floor(Date.now() / 1000) + 60,
    ...overrides,
  })
    .setProtectedHeader({ alg: "EdDSA", typ: "at+jwt" })
    .setIssuedAt()
    .sign(privateKey);
  return authenticateHillStreetMcp(
    new Request(requestUrl, { headers: { authorization: "Bearer " + jwt } }),
    "test-client",
    configuredLinks,
    async () => publicKey,
  );
}

test("maps the signed subject to an explicitly linked user with MCP scope only", async () => {
  const result = await authenticate();
  assert.equal(result?.userId, userId);
  assert.equal(result?.apiKeyId, null);
  assert.deepEqual(result?.scopes, ["mcp:connect"]);
});

test("rejects wrong issuer, audience, client, scope, or expiration", async () => {
  for (const claim of [
    { iss: "https://other.example" },
    { aud: "https://other.example" },
    { client_id: "other" },
    { sid: undefined },
    { cnf: { jkt: "example" } },
    { scope: "openid" },
    { exp: 1 },
  ])
    assert.equal(await authenticate(claim), null);
});

test("rejects unlinked subjects and tokens sent outside the MCP route", async () => {
  assert.equal(await authenticate({ sub: "another-user" }), null);
  assert.equal(await authenticate({}, "https://open-connect.site/api/v1"), null);
  assert.equal(await authenticate({}, resource, '{"test-subject":"bad-id"}'), null);
});

test("accepts query parameters on the configured resource and rejects preview hosts", async () => {
  assert.equal((await authenticate({}, resource + "?transport=http"))?.userId, userId);
  assert.equal(await authenticate({}, "https://preview.example/mcp"), null);
});
