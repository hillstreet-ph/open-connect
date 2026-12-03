import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import type { AuthedKey } from "./gateway.server";

const issuer = "https://id.hillstreet.space/api/auth";
const resource = new URL("https://open-connect.site/mcp");
const audience = resource.href;
const keys = createRemoteJWKSet(new URL(issuer + "/jwks"), { timeoutDuration: 3000 });

export async function authenticateHillStreetMcp(
  request: Request,
  clientId = process.env["HILLSTREET_MCP_CLIENT_ID"],
  accountLinks = process.env["HILLSTREET_MCP_ACCOUNT_LINKS"],
  verifier: JWTVerifyGetKey = keys,
): Promise<AuthedKey | null> {
  const url = new URL(request.url);
  if (
    !clientId ||
    !accountLinks ||
    url.origin !== resource.origin ||
    url.pathname !== resource.pathname
  )
    return null;
  const raw = request.headers.get("authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!raw || raw.length > 8192 || raw.split(".").length !== 3) return null;
  try {
    const { payload } = await jwtVerify(raw, verifier, {
      issuer,
      audience,
      algorithms: ["EdDSA"],
      typ: "at+jwt",
      requiredClaims: ["exp", "sub", "iat", "sid"],
      clockTolerance: 5,
    });
    if (
      payload["client_id"] !== clientId ||
      typeof payload["sid"] !== "string" ||
      !payload["sid"] ||
      payload["cnf"] !== undefined ||
      typeof payload["sub"] !== "string" ||
      typeof payload["scope"] !== "string" ||
      !payload["scope"].split(/\s+/).includes("mcp:connect")
    )
      return null;

    const links: unknown = JSON.parse(accountLinks);
    if (
      !links ||
      typeof links !== "object" ||
      Array.isArray(links) ||
      !Object.hasOwn(links, payload["sub"])
    ) {
      return null;
    }
    const userId = (links as Record<string, unknown>)[payload["sub"]];
    if (
      typeof userId !== "string" ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(userId)
    ) {
      return null;
    }
    return {
      id: "hillstreet:" + payload["sub"],
      apiKeyId: null,
      userId,
      scopes: ["mcp:connect"],
      organizationId: null,
      workspaceId: null,
      projectId: null,
      accessProfile: "hillstreet-mcp",
    };
  } catch {
    return null;
  }
}
