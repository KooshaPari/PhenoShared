const OWNER = "kooshapari@gmail.com";
const FROM = "Koosha Paridehpour <kooshapari@kooshapari.com>";
const MARKER = "relay@relay.kooshapari.com";
const API = "https://api.resend.com";

function b64(buf) { let s = ""; new Uint8Array(buf).forEach(b => s += String.fromCharCode(b)); return btoa(s); }
function addr(s) { const m = /<([^>]+)>/.exec(s || ""); return (m ? m[1] : (s || "")).trim().toLowerCase(); }

async function verify(env, req, body) {
  const id = req.headers.get("svix-id"), ts = req.headers.get("svix-timestamp"), sig = req.headers.get("svix-signature");
  if (!id || !ts || !sig) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const raw = Uint8Array.from(atob(env.WEBHOOK_SECRET.replace(/^whsec_/, "")), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const exp = b64(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${ts}.${body}`)));
  return sig.split(" ").some(p => p.split(",")[1] === exp);
}

async function resendPost(env, payload, idem) {
  const r = await fetch(`${API}/emails`, { method: "POST", headers: { Authorization: `Bearer ${env.RESEND_KEY}`, "Content-Type": "application/json", "Idempotency-Key": idem }, body: JSON.stringify(payload) });
  return r.status;
}
async function notify(env, subject, text, idem, m) {
  let extra = "";
  if (m) { const b = (m.text || "").slice(0, 3000); extra = `\n\n--- rejected message ---\nFrom: ${m.from}\nTo: ${(m.to || []).join(", ")}\nSubject: ${m.subject || ""}\nResend ID: ${idem}\n\n${b}${(m.text || "").length > 3000 ? "\n[...truncated]" : ""}`; }
  await resendPost(env, { from: FROM, to: [OWNER], subject: `[relay] ${subject}` + (m && m.subject ? ` | ${String(m.subject).slice(0, 80)}` : ""), text: text + extra }, "n-" + idem);
}

const MAX_TRIES = 12;
// returns "done" or "retry" (transient). Permanent problems notify the owner and return "done".
async function process(env, eid, final) {
  const r = await fetch(`${API}/emails/receiving/${eid}`, { headers: { Authorization: `Bearer ${env.RESEND_KEY}` } });
  if (!r.ok) {
    if (r.status === 429 || r.status >= 500) { if (final) await notify(env, "FAILED: gave up fetching", `Could not fetch received email ${eid} after retries (HTTP ${r.status}). Nothing sent.`, eid); return final ? "done" : "retry"; }
    await notify(env, "REJECTED: fetch failed", `Could not fetch received email ${eid} (HTTP ${r.status}). Nothing sent.`, eid); return "done";
  }
  const m = await r.json();
  const from = addr(m.from);
  const to = (m.to || []).map(addr);
  if (from !== OWNER || !to.includes(MARKER)) { await notify(env, "REJECTED: wrong sender/recipient", `Mail ${eid} from ${from} was not relayed. Nothing sent.`, eid, m); return "done"; }
  const hdrs = JSON.stringify(m.headers || {}).toLowerCase();
  if (env.REQUIRE_AUTH === "1" && !/dkim=pass[^"]*gmail\.com|d=gmail\.com/.test(hdrs)) { await notify(env, "REJECTED: sender auth not verified", `Mail ${eid} claimed ${OWNER} but DKIM pass for gmail.com not found. Nothing sent.`, eid, m); return "done"; }
  const text = m.text || "";
  const nl = text.search(/\r?\n/);
  const first = (nl < 0 ? text : text.slice(0, nl)).trim();
  const mm = /^\[INTENDED=([^\s\[\],;<>]+@[^\s\[\],;<>]+\.[^\s\[\],;<>]+)\]$/i.exec(first);
  if (!mm) { await notify(env, "REJECTED: malformed first line", `Mail ${eid} first line was not [INTENDED=email]. Nothing sent.`, eid, m); return "done"; }
  const rest = nl < 0 ? "" : text.slice(nl).replace(/^\r?\n/, "");
  if (!rest.trim()) { await notify(env, "REJECTED: empty body", `Mail ${eid} had no body after the marker line. Nothing sent.`, eid, m); return "done"; }
  const st = await resendPost(env, { from: FROM, to: [mm[1]], bcc: [OWNER], reply_to: "kooshapari@kooshapari.com", subject: m.subject || "(no subject)", text: rest }, "s-" + eid);
  if (st >= 200 && st < 300) return "done";
  if (st === 429 || st >= 500) {
    if (final) { await notify(env, "FAILED: gave up after retries", `Relay to ${mm[1]} not sent after ${MAX_TRIES} tries (last HTTP ${st}).`, eid, m); return "done"; }
    return "retry";
  }
  await notify(env, "FAILED: send rejected", `Relay to ${mm[1]} rejected by Resend (HTTP ${st}). Not retried.`, eid, m);
  return "done";
}

export default {
  async fetch(req, env) {
    if (req.method !== "POST") return new Response("ok");
    const body = await req.text();
    if (!(await verify(env, req, body))) return new Response("bad sig", { status: 401 });
    const evt = JSON.parse(body);
    if (evt.type !== "email.received") return new Response("ignored");
    const eid = evt.data.email_id;
    const res = await process(env, eid, false);
    if (res === "retry") { await env.RETRY_Q.send({ eid }, { delaySeconds: 60 }); return new Response("queued"); }
    return new Response("done");
  },
  async queue(batch, env) {
    for (const msg of batch.messages) {
      const final = msg.attempts >= MAX_TRIES;
      const res = await process(env, msg.body.eid, final);
      if (res === "retry") msg.retry({ delaySeconds: Math.min(3600, 60 * 2 ** Math.min(msg.attempts, 6)) }); else msg.ack();
    }
  }
};

