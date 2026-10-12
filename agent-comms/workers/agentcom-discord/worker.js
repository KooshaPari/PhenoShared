// agentcom-discord — Cloudflare Worker
// Bridge between herdr panes (and any other authenticated caller) and a Discord webhook.
//
// This is the Discord leg of the Instinct Hermes handshake, build-order step 2
// (per the operator's 2026-10-12 Koosha addendum). Email is the fallback; Discord is
// PRIMARY for Instinct leg because it's where Koosha actually lives.
//
// Why a Worker (not a tunneled local daemon)?
//   - Discord webhooks are outbound-only HTTPS; Workers are the natural endpoint.
//   - Discord inbound (a Koosha reply) lands in a *separate* inbound Worker; the
//     return path is not handled here. That return path will be a sibling Worker
//     (agentcom-discord-inbound) once the round-trip test (build-order step 3)
//     is designed. Until then, this Worker is outbound-only.
//
// Security model:
//   - HMAC-SHA256 over the request body, hex-encoded, in X-Bridge-Signature.
//     Secret is the DISCORD_BRIDGE_HMAC_SECRET Worker secret (vault-only;
//     per operator directive the trigger URL and secret are delivered via
//     vault link, NEVER pasted in chat).
//   - Discord webhook URL is also a Worker secret (DISCORD_WEBHOOK_URL).
//     Webhook URLs are write-only tokens and must not leak.
//   - Constant-time comparison on the HMAC to avoid timing attacks.
//   - Body size capped at 4096 bytes (Discord limit is 2000 chars but a JSON
//     envelope with embeds can be larger; 4096 leaves headroom for thread_name,
//     embeds, etc. while still bounding memory per request).
//   - Method allowlist: POST only. GET returns 405.
//
// Failure modes:
//   - Bad/missing signature: 401, no Discord call made.
//   - Discord returns 4xx/5xx: forward the status, log to console (Worker logs).
//   - Missing DISCORD_WEBHOOK_URL: 503 (deploy-time misconfig; do not retry).

const MAX_BODY_BYTES = 4096;

function jsonError(status, message, extra = {}) {
  return new Response(JSON.stringify({ ok: false, error: message, ...extra }), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

function jsonOk(body) {
  return new Response(JSON.stringify({ ok: true, ...body }), {
    status: 200,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

async function hmacHex(secret, body) {
  const raw = Uint8Array.from(atob(secret), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, body);
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifySignature(req, body, secret) {
  const header = req.headers.get("x-bridge-signature") || "";
  const m = header.match(/^sha256=([0-9a-f]{64})$/i);
  if (!m) return { ok: false, reason: "missing or malformed X-Bridge-Signature" };
  const provided = m[1].toLowerCase();
  const expected = await hmacHex(secret, body);
  return { ok: constantTimeEqual(provided, expected), reason: "signature mismatch" };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);

    if (req.method !== "POST") {
      if (req.method === "GET" && url.pathname === "/health") {
        return jsonOk({ worker: "agentcom-discord", ts: new Date().toISOString() });
      }
      return jsonError(405, `method ${req.method} not allowed`, { allow: "POST" });
    }

    if (url.pathname !== "/discord/send") {
      return jsonError(404, "not found", { path: url.pathname });
    }

    if (!env.DISCORD_BRIDGE_HMAC_SECRET) {
      return jsonError(503, "DISCORD_BRIDGE_HMAC_SECRET not configured");
    }
    if (!env.DISCORD_WEBHOOK_URL) {
      return jsonError(503, "DISCORD_WEBHOOK_URL not configured");
    }

    const cl = req.headers.get("content-length");
    if (cl && Number(cl) > MAX_BODY_BYTES) {
      return jsonError(413, "payload too large", { limit: MAX_BODY_BYTES });
    }

    let body;
    try {
      body = await req.arrayBuffer();
    } catch (e) {
      return jsonError(400, "could not read body");
    }
    if (body.byteLength > MAX_BODY_BYTES) {
      return jsonError(413, "payload too large", { limit: MAX_BODY_BYTES, got: body.byteLength });
    }

    const sigCheck = await verifySignature(req, body, env.DISCORD_BRIDGE_HMAC_SECRET);
    if (!sigCheck.ok) {
      return jsonError(401, "unauthorized", { reason: sigCheck.reason });
    }

    // Forward body verbatim to Discord. Discord's webhook API takes the
    // exact same JSON shape that callers send us, so we can proxy bytes
    // without re-parsing. This is also safer: if a future Discord field
    // is added, callers can use it without us needing to update.
    let discordResp;
    try {
      discordResp = await fetch(env.DISCORD_WEBHOOK_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
      });
    } catch (e) {
      return jsonError(502, "discord fetch failed", { detail: String(e) });
    }

    // Discord returns 204 No Content on success. Anything else is a problem.
    if (discordResp.status === 204 || discordResp.status === 200) {
      return jsonOk({ delivered: true, discord_status: discordResp.status });
    }
    const detail = await discordResp.text().catch(() => "");
    return jsonError(502, "discord rejected", {
      discord_status: discordResp.status,
      detail: detail.slice(0, 500),
    });
  },
};
