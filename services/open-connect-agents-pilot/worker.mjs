const CACHE_MS = 300_000;
const keySets = new Map();
const encoder = new TextEncoder();

function bytes(part) {
  if (!/^[A-Za-z0-9_-]+$/.test(part)) throw new Error("malformed JWT");
  return Uint8Array.from(atob(part.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
}

function parse(part) {
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes(part)));
}

async function loadKeys(issuer, fetchKeys) {
  const cached = keySets.get(issuer);
  if (cached?.expires > Date.now()) return cached.keys;
  const response = await fetchKeys(issuer + ".well-known/jwks.json", {
    redirect: "error",
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw new Error("JWKS unavailable");
  const { keys } = await response.json();
  if (!Array.isArray(keys) || keys.length > 30) throw new Error("invalid JWKS");
  keySets.set(issuer, { expires: Date.now() + CACHE_MS, keys });
  return keys;
}

export async function verifyAccessToken(token, config, fetchKeys = fetch, now = Date.now() / 1000) {
  const { issuer, audience, client } = config;
  if (!issuer || !audience || !client || !token || token.length > 8192) throw new Error("invalid token");
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("invalid token");
  const [header, payload, signature] = parts;
  const h = parse(header);
  const p = parse(payload);
  const audiences = Array.isArray(p.aud) ? p.aud : [p.aud];
  if (h.alg !== "RS256" || h.crit !== undefined || typeof h.kid !== "string" || !h.kid ||
      p.iss !== issuer || !audiences.includes(audience) || p.azp !== client ||
      !Number.isFinite(p.exp) || p.exp <= now ||
      !Number.isFinite(p.iat) || p.iat > now + 30 || p.iat >= p.exp ||
      (p.nbf !== undefined && (!Number.isFinite(p.nbf) || p.nbf > now)) ||
      typeof p.sub !== "string" || !p.sub || p.sub.length > 255 || p.sub.endsWith("@clients") ||
      p.gty === "client-credentials") throw new Error("invalid token attributes");
  const matches = (await loadKeys(issuer, fetchKeys)).filter(k => k.kid === h.kid &&
    k.kty === "RSA" && (!k.use || k.use === "sig") && (!k.alg || k.alg === "RS256"));
  if (matches.length !== 1) throw new Error("unknown signing key");
  const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
  const key = await crypto.subtle.importKey("jwk", matches[0], algorithm, false, ["verify"]);
  if (!await crypto.subtle.verify(algorithm, key, bytes(signature), encoder.encode(header + "." + payload))) {
    throw new Error("invalid signature");
  }
  return p;
}

export function agentKey(claims, id) {
  return JSON.stringify([claims.iss, claims.sub, id]);
}

const headers = {
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
};
const json = (data, status = 200, extra = {}) => Response.json(data, { status, headers: { ...headers, ...extra } });

export class OpenConnectAgentPilot {
  constructor(ctx) { this.ctx = ctx; }
  async fetch() {
    await this.ctx.blockConcurrencyWhile(async () => {
      if (!await this.ctx.storage.get("createdAt")) {
        await this.ctx.storage.put("createdAt", new Date().toISOString());
      }
    });
    return json({ createdAt: await this.ctx.storage.get("createdAt") });
  }
}

const html = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Open Connect Auth Pilot</title><main><h1>Open Connect Auth Pilot</h1><p>Development only. This checks your Auth0 token and opens your isolated staging agent.</p><button id="signin" disabled>Sign in with Auth0</button><p id="status" role="status">Loading…</p></main><script defer src="/pilot.js"></script></html>';

const browserClient = String.raw`
const signIn = document.getElementById("signin");
const status = document.getElementById("status");
const encode = data => btoa(String.fromCharCode(...new Uint8Array(data))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const random = () => encode(crypto.getRandomValues(new Uint8Array(32)));
const callback = location.origin + "/callback";
const key = "open-connect-auth0-pilot-pkce";

async function start() {
  if (location.pathname === "/callback") {
    const query = new URLSearchParams(location.search);
    history.replaceState(null, "", "/");
    const previous = JSON.parse(sessionStorage.getItem(key) ?? "null");
    sessionStorage.removeItem(key);
    if (!previous || Date.now() - previous.created > 600000 || previous.state !== query.get("state") ||
        query.has("error") || !query.get("code")) throw Error("Login did not complete.");
    const exchange = await fetch(config.issuer + "oauth/token", {
      method: "POST",
      credentials: "omit",
      redirect: "error",
      body: new URLSearchParams({
        grant_type: "authorization_code", client_id: config.client, code_verifier: previous.verifier,
        code: query.get("code"), redirect_uri: callback,
      }),
    });
    if (!exchange.ok) throw Error("Auth0 did not issue an access token.");
    const body = await exchange.json();
    if (typeof body.access_token !== "string" || !body.access_token) throw Error("No access token was returned.");
    const result = await fetch("/agent/pilot", {
      headers: { authorization: "Bearer " + body.access_token }, redirect: "error",
    });
    if (!result.ok) throw Error("The staging API denied access.");
    status.textContent = "Signed in. The staging API accepted the token and reached your isolated agent.";
  } else {
    status.textContent = "Ready for development sign-in.";
  }
}
signIn.addEventListener("click", async () => {
  try {
    const verifier = random();
    const state = random();
    const challenge = encode(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
    sessionStorage.setItem(key, JSON.stringify({ verifier, state, created: Date.now() }));
    const query = new URLSearchParams({
      client_id: config.client, audience: config.audience, redirect_uri: callback,
      response_type: "code", scope: "openid read:agent", state,
      code_challenge: challenge, code_challenge_method: "S256",
    });
    location.assign(config.issuer + "authorize?" + query);
  } catch {
    status.textContent = "Could not start Auth0 sign-in.";
  }
});
start().catch(() => { status.textContent = "Sign-in was not verified. Try again."; }).finally(() => { signIn.disabled = false; });
`;

export default {
  async fetch(request, env) {
    const { pathname, origin } = new URL(request.url);
    if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, { allow: "GET" });
    if (origin !== env.PILOT_ORIGIN) return json({ error: "not_found" }, 404);
    const config = { issuer: env.AUTH0_ISSUER, audience: env.AUTH0_AUDIENCE, client: env.AUTH0_CLIENT_ID };
    const ready = /^https:\/\/[a-z0-9.-]+\.auth0\.com\/$/.test(config.issuer ?? "") &&
      config.audience === "https://api.open-connect.site" && /^[A-Za-z0-9_-]{16,100}$/.test(config.client ?? "") &&
      !!env.AGENT;
    if (pathname === "/health") return json({ ok: ready, service: "open-connect-agents-staging" }, ready ? 200 : 503);
    if (!ready) return json({ error: "unavailable" }, 503);
    if (pathname === "/" || pathname === "/callback") {
      return new Response(html, { headers: {
        ...headers, "content-type": "text/html; charset=utf-8",
        "content-security-policy": "default-src 'none'; script-src 'self'; connect-src 'self' " +
          new URL(config.issuer).origin + "; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      } });
    }
    if (pathname === "/pilot.js") {
      return new Response("const config = " + JSON.stringify(config) + ";\n" + browserClient, { headers: {
        ...headers, "content-type": "text/javascript; charset=utf-8",
      } });
    }
    const match = /^\/agent\/([A-Za-z0-9_-]{1,64})$/.exec(pathname);
    if (!match) return json({ error: "not_found" }, 404);
    const auth = /^Bearer ([A-Za-z0-9._-]+)$/i.exec(request.headers.get("authorization") ?? "");
    let claims;
    try { claims = await verifyAccessToken(auth?.[1], config); }
    catch { return json({ error: "invalid_token" }, 401, { "www-authenticate": "Bearer" }); }
    if (typeof claims.scope !== "string" || !claims.scope.split(" ").includes("read:agent")) {
      return json({ error: "insufficient_scope" }, 403);
    }
    const stub = env.AGENT.get(env.AGENT.idFromName(agentKey(claims, match[1])));
    return stub.fetch("https://open-connect-agent.internal/");
  },
};
