// agentcom-inbox — Cloudflare Worker
// Receives Resend webhooks for inbound mail to jcode@kooshapari.com and other agent aliases,
// verifies svix signature, and files each message as a paperclip issue/task on the configured agent.
//
// Addressing scheme (2026-10-12, per Instinct Hermes handshake + Koosha addendum):
//   Flat alias (legacy):   jcode@agents.kooshapari.com             -> AGENT_ALIASES["jcode"]
//   Plus-address (chosen): jcode+<agent-uuid>@agents.kooshapari.com -> that agent directly
//                          jcode+<alias-name>@...                  -> AGENT_ALIASES["<alias-name>"]
//                          jcode+<anything>@...                    -> AGENT_ALIASES["jcode"] (prefix fallback)
//   Catchall:              anything else                           -> CATCHALL_AGENT_ID
//
// Plus-addressing is the operator's chosen scheme: it works on the existing
// agents.kooshapari.com Cloudflare Email Routing, needs no new MX/DNS, and gives unique
// sender-id per agent. The flat aliases are kept for backward compatibility with any
// already-deployed inbound mail rules.
//
// This is OPTION B from ~/herdr-wiring.md. Used when the operator chooses not to provide an
// AgentMail API key (in which case the paperclip-native inbox path is unavailable).
//
// Required bindings (set with `wrangler secret put` or via the CF dashboard):
//   RESEND_WEBHOOK_SECRET  — svix signing secret (starts with whsec_)
//   PAPERCLIP_BASE_URL     — e.g. http://127.0.0.1:3180
//   PAPERCLIP_API_KEY      — paperclip bearer (only needed for non-local_trusted mode)
//
// Optional binding:
//   AGENT_ALIASES          — JSON map of { "jcode": "<agent-uuid>", "hermes": "<agent-uuid>", ... }
//                            default routes mail to the catchall target below
//   CATCHALL_AGENT_ID      — fallback agent id when the recipient local-part doesn't match a known alias
//
// Routes (set on the kooshapari.com zone):
//   inbox.kooshapari.com/*  → this worker
//
// Webhook registration (do this in the Resend dashboard, manually or via API):
//   POST https://api.resend.com/webhooks
//   { url: "https://inbox.kooshapari.com/webhook", events: ["email.received"] }
//
// State: this worker is stateless. All persistent state lives in paperclip.

const OWNER_EMAIL = "kooshapari@gmail.com";
const DEFAULT_ALIAS = "jcode";
const SIGNATURE_TOLERANCE_SECONDS = 300;

function b64(buf) {
  let s = "";
  new Uint8Array(buf).forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s);
}

function addr(s) {
  // Resend may deliver an address as a plain string or as { name, address }.
  if (s && typeof s === "object") s = s.address || s.email || "";
  const str = String(s || "");
  const m = /<([^>]+)>/.exec(str);
  return (m ? m[1] : str).trim().toLowerCase();
}

function aliasOf(email) {
  const local = email.split("@")[0].toLowerCase();
  return local;
}

async function verifySvix(req, body, secret) {
  const id = req.headers.get("svix-id");
  const ts = req.headers.get("svix-timestamp");
  const sig = req.headers.get("svix-signature");
  if (!id || !ts || !sig) return { ok: false, reason: "missing svix headers" };
  if (Math.abs(Date.now() / 1000 - Number(ts)) > SIGNATURE_TOLERANCE_SECONDS) {
    return { ok: false, reason: "timestamp out of tolerance" };
  }
  const raw = Uint8Array.from(atob(secret.replace(/^whsec_/, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = b64(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${ts}.${body}`)));
  const provided = sig.split(" ").map((p) => p.split(",")[1]);
  const match = provided.some((p) => p === expected);
  return match ? { ok: true } : { ok: false, reason: "signature mismatch" };
}

async function fetchResendEmail(env, emailId) {
  const r = await fetch(`https://api.resend.com/emails/receiving/${emailId}`, {
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` },
  });
  if (!r.ok) {
    return { ok: false, status: r.status, body: await r.text() };
  }
  return { ok: true, email: await r.json() };
}

async function fileAsPaperclipIssue(env, agentId, emailId, from, to, subject, text) {
  // Use paperclip's issue creation endpoint. Title = subject (or fallback).
  // Body = from, to, message. paperclip records the issue and the agent will see it on next wake.
  // Schema verified live 2026-10-11: status enum is backlog|todo|in_progress|in_review|done|blocked|cancelled
  // (not "open"); createIssueBaseSchema has no top-level agentId (silently dropped); assigneeAgentId is the right field.
  // local_trusted mode uses X-Paperclip-Local header (no key needed).
  const title = `[email] ${subject || "(no subject)"}`.slice(0, 250);
  const body = `**From:** ${from}\n**To:** ${to.join(", ")}\n\n**Resend id:** \`${emailId}\`\n\n${text || ""}`;
  const base = env.PAPERCLIP_BASE_URL || "http://127.0.0.1:3180";
  const r = await fetch(`${base}/api/companies/${env.PAPERCLIP_COMPANY_ID}/issues`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(env.PAPERCLIP_API_KEY
        ? { Authorization: `Bearer ${env.PAPERCLIP_API_KEY}` }
        : { "X-Paperclip-Local": "trusted" }),
    },
    body: JSON.stringify({
      title,
      description: body,
      status: "todo",
      assigneeAgentId: agentId,  // createIssueBaseSchema has no top-level agentId (silently dropped); assigneeAgentId is the right field
      idempotencyKey: `resend-${emailId}`,
    }),
  });
  return { status: r.status, body: await r.text() };
}

async function notifyOwner(env, subject, text) {
  if (!env.OWNER_NOTIFY_ENABLED) return;
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "agentcom-inbox@kooshapari.com",
      to: [OWNER_EMAIL],
      subject: `[agentcom-inbox] ${subject}`.slice(0, 250),
      text,
    }),
  });
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function resolveAgent(env, toAddress) {
  const local = aliasOf(toAddress);

  // Plus-addressing (operator directive, 2026-10-12 Koosha addendum to
  // Instinct handshake): jcode+<suffix>@agents.kooshapari.com where
  // <suffix> is either a paperclip agent uuid (preferred) or a known
  // flat-alias name. Falls through to the flat-alias map and the
  // catchall in that order. We do NOT validate the uuid against the
  // paperclip registry here; the paperclip API will reject a bogus
  // agent id and the existing notifyOwner + 502 path handles it.
  const plusIdx = local.indexOf("+");
  if (plusIdx > 0) {
    const suffix = local.slice(plusIdx + 1);
    if (UUID_RE.test(suffix)) {
      return { agentId: suffix, alias: local };
    }
    if (env.AGENT_ALIASES) {
      try {
        const map = JSON.parse(env.AGENT_ALIASES);
        if (map[suffix]) return { agentId: map[suffix], alias: suffix };
      } catch (e) {
        // fall through
      }
    }
    // <prefix>+<unknown-suffix>: still try the prefix as a flat alias
    // so e.g. jcode+anything falls back to the jcode agent rather than
    // the catchall. This preserves the operator's "jcode should always
    // reach jcode" intent.
    const prefix = local.slice(0, plusIdx);
    if (env.AGENT_ALIASES) {
      try {
        const map = JSON.parse(env.AGENT_ALIASES);
        if (map[prefix]) return { agentId: map[prefix], alias: prefix };
      } catch (e) {
        // fall through
      }
    }
  }

  // Flat-alias addressing (legacy): jcode@... -> AGENT_ALIASES["jcode"]
  if (env.AGENT_ALIASES) {
    try {
      const map = JSON.parse(env.AGENT_ALIASES);
      if (map[local]) return { agentId: map[local], alias: local };
    } catch (e) {
      // fall through to catchall
    }
  }
  return { agentId: env.CATCHALL_AGENT_ID, alias: local };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);

    // Health probe + sanity check
    if (url.pathname === "/health") {
      return new Response(JSON.stringify({ ok: true, worker: "agentcom-inbox" }), {
        headers: { "Content-Type": "application/json" },
      });
    }

    // Only POST /webhook handles events
    if (req.method !== "POST" || url.pathname !== "/webhook") {
      return new Response("ok", { status: 200 });
    }

    const body = await req.text();
    const v = await verifySvix(req, body, env.RESEND_WEBHOOK_SECRET);
    if (!v.ok) {
      await notifyOwner(env, "rejected: bad signature", JSON.stringify({ reason: v.reason, headers: Object.fromEntries(req.headers) }));
      return new Response("bad sig", { status: 401 });
    }

    let evt;
    try {
      evt = JSON.parse(body);
    } catch (e) {
      return new Response("bad json", { status: 400 });
    }

    if (evt.type !== "email.received") {
      // Acknowledge but ignore other events
      return new Response("ignored");
    }

    const emailId = evt.data && evt.data.email_id;
    if (!emailId) return new Response("no email_id", { status: 400 });

    const fetched = await fetchResendEmail(env, emailId);
    if (!fetched.ok) {
      await notifyOwner(env, "rejected: fetch failed", `Could not fetch received email ${emailId}: HTTP ${fetched.status}`);
      return new Response("fetch failed", { status: 502 });
    }

    const m = fetched.email;
    const toList = Array.isArray(m.to) ? m.to : (m.to ? [m.to] : []);
    const to = toList.map(addr);
    const from = addr(m.from);
    const subject = m.subject || "(no subject)";
    const text = m.text || m.html || "";

    // Resolve target agent from recipient local-part
    const primaryTo = to[0];
    if (!primaryTo) {
      await notifyOwner(env, "rejected: no recipient", `Mail ${emailId} has no resolvable To address. Dropped.`);
      return new Response("no recipient", { status: 422 });
    }
    const resolved = resolveAgent(env, primaryTo);
    const agentId = resolved && resolved.agentId;
    if (!agentId) {
      await notifyOwner(env, "rejected: no agent mapping", `Mail ${emailId} to ${primaryTo} has no AGENT_ALIASES match and no CATCHALL_AGENT_ID. Dropped.`);
      return new Response("no agent", { status: 422 });
    }

    // File as paperclip issue
    const result = await fileAsPaperclipIssue(env, agentId, emailId, from, to, subject, text);
    if (result.status >= 200 && result.status < 300) {
      return new Response("filed", { status: 201 });
    }
    await notifyOwner(env, "rejected: paperclip rejected", `Mail ${emailId} → paperclip returned ${result.status}: ${result.body.slice(0, 500)}`);
    return new Response("paperclip rejected", { status: 502 });
  },
};
