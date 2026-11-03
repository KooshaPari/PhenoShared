#!/usr/bin/env python3
"""
poll-resend-to-paperclip.py — B2 inbound path

Polls Resend's /emails/receiving API for new inbound mail to the agent org
domains (kooshapari.com, relay.kooshapari.com), resolves the recipient
local-part to a paperclip agent, and files each new email as a paperclip issue.

This is OPTION B2 from ~/herdr-wiring.md. Chosen when:
  - Paperclip is local-only (no tunnel to the internet)
  - AgentMail API key is not available (option A off the table)
  - Up-to-1-minute latency is acceptable

Pre-reqs:
  - $RESEND_API_KEY in env (or in ~/.config/agent-comms/resend.env)
  - Paperclip reachable at $PAPERCLIP_BASE_URL (default http://127.0.0.1:3180)
  - $PAPERCLIP_COMPANY_ID set
  - Either AGENT_ALIASES env or CATCHALL_AGENT_ID env

State: ~/.config/agent-comms/agentcom-inbox-state.json (seen email ids, mode 0600)
Logs:  ~/.config/agent-comms/agentcom-inbox.log

Usage:
  ./poll-resend-to-paperclip.py --once          # single pass, exit
  ./poll-resend-to-paperclip.py --interval 60   # loop, 60s between polls
  ./poll-resend-to-paperclip.py --dry-run       # show what would be filed, do not file
"""
import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

# --- Config -----------------------------------------------------------------

RESEND_BASE = "https://api.resend.com"
PAPERCLIP_DEFAULT = "http://127.0.0.1:3180"
DEFAULT_DOMAINS = ("kooshapari.com", "relay.kooshapari.com")
# Local-parts to NEVER process (operator's own relay/forwarder is handled by `relay-forwarder` worker)
DEFAULT_EXCLUDE_LOCAL_PARTS = ("relay",)
STATE_FILE = Path.home() / ".config" / "agent-comms" / "agentcom-inbox-state.json"

#: How many times one email may fail to file before the id is marked seen anyway.
#: Bounded so a permanently-rejected message cannot become a retry storm; the
#: give-up is logged at ERROR, and the message stays in Resend for manual replay.
MAX_FILING_ATTEMPTS = 5
LOG_FILE = Path.home() / ".config" / "agent-comms" / "agentcom-inbox.log"

# --- Logging ----------------------------------------------------------------

def log(level, msg):
    ts = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    line = f"{ts} [{level}] {msg}"
    # Always append to LOG_FILE
    try:
        LOG_FILE.parent.mkdir(parents=True, exist_ok=True)
        with LOG_FILE.open("a") as f:
            f.write(line + "\n")
    except OSError:
        pass  # Logging is best-effort
    # Also print to stdout ONLY if it's a tty (so nohup/redirect doesn't double-write to LOG_FILE)
    if sys.stdout.isatty():
        print(line, flush=True)

# --- State ------------------------------------------------------------------

def load_state():
    if not STATE_FILE.exists():
        return {"seen": {}, "agent_aliases": None}
    try:
        return json.loads(STATE_FILE.read_text())
    except (OSError, json.JSONDecodeError):
        return {"seen": {}, "agent_aliases": None}

def save_state(state):
    STATE_FILE.parent.mkdir(parents=True, exist_ok=True)
    tmp = STATE_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(state, indent=2, sort_keys=True))
    os.chmod(tmp, 0o600)
    tmp.rename(STATE_FILE)

# --- HTTP helpers -----------------------------------------------------------

def http_json(method, url, headers=None, body=None, timeout=15):
    headers = dict(headers or {})
    headers.setdefault("User-Agent", "agentcom-inbox/0.1 (kooshapari.com)")
    data = None
    if body is not None:
        data = json.dumps(body).encode("utf-8")
        headers.setdefault("Content-Type", "application/json")
    req = urllib.request.Request(url, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", errors="replace")
    except urllib.error.URLError as e:
        return 0, f"URLError: {e.reason}"

# --- Domain matching --------------------------------------------------------

def is_org_domain(addr, domains):
    if not addr or "@" not in addr:
        return False
    return addr.rsplit("@", 1)[1].lower() in domains

# --- Resend API -------------------------------------------------------------

def list_received(api_key, limit=50):
    status, body = http_json("GET", f"{RESEND_BASE}/emails/receiving?limit={limit}",
                              headers={"Authorization": f"Bearer {api_key}"})
    if status != 200:
        log("ERROR", f"Resend list_receiving: HTTP {status} {body[:300]}")
        return []
    try:
        return json.loads(body).get("data", [])
    except json.JSONDecodeError:
        return []

def fetch_received(api_key, email_id):
    status, body = http_json("GET", f"{RESEND_BASE}/emails/receiving/{email_id}",
                              headers={"Authorization": f"Bearer {api_key}"})
    if status != 200:
        log("ERROR", f"Resend fetch_received({email_id}): HTTP {status} {body[:300]}")
        return None
    try:
        return json.loads(body)
    except json.JSONDecodeError:
        return None

# --- Agent resolution -------------------------------------------------------

import re as _re_plus

_PLUS_UUID_RE = _re_plus.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", _re_plus.I)


def resolve_agent(local_part, aliases_json, catchall_id):
    """Resolve a recipient local-part to a paperclip agent id.

    Resolution order (preferred to fallback; mirrors the agentcom-inbox
    Worker resolveAgent in workers/agentcom-inbox/worker.js, which is
    the canonical source of truth — keep the two in sync):

      1. jcode+<uuid>     -> that uuid (no alias-map lookup; paperclip
                              API is the source of truth and will reject
                              bogus uuids)
      2. jcode+<alias>    -> aliases[<alias>]
      3. jcode+<anything> -> aliases["jcode"]   (prefix fallback)
      4. <flat-alias>     -> aliases[local_part] (legacy)
      5. anything else    -> catchall_id
    """
    aliases = None
    if aliases_json:
        try:
            aliases = json.loads(aliases_json) if isinstance(aliases_json, str) else aliases_json
        except (json.JSONDecodeError, TypeError):
            aliases = None

    plus_idx = local_part.find("+")
    if plus_idx > 0:
        suffix = local_part[plus_idx + 1:]
        if _PLUS_UUID_RE.match(suffix):
            return suffix
        if aliases and suffix in aliases:
            return aliases[suffix]
        if aliases:
            prefix = local_part[:plus_idx]
            if prefix in aliases:
                return aliases[prefix]

    if aliases and local_part in aliases:
        return aliases[local_part]
    return catchall_id

# --- Paperclip API ----------------------------------------------------------

def file_issue(base, company_id, api_key, email_id, agent_id, sender, recipients, subject, text, dry_run=False):
    title = f"[email] {subject or '(no subject)'}"[:250]
    body = f"**From:** {sender}\n**To:** {', '.join(recipients)}\n\n**Resend id:** `{email_id}`\n\n{text or ''}"
    payload = {
        "title": title,
        "description": body,
        "status": "todo",                   # required by createIssueSchema; valid enum: backlog|todo|in_progress|in_review|done|blocked|cancelled (verified live 2026-10-11)
        "assigneeAgentId": agent_id,        # the right field for 'file issue for agent X' (createIssueBaseSchema has no top-level agentId; agentId is silently dropped)
        "idempotencyKey": f"resend-{email_id}",  # de-dupe on retry
    }
    if dry_run:
        log("DRYRUN", f"would file issue: {title[:60]}  agent={agent_id[:8] if agent_id else 'NONE'}")
        return 201, "(dry-run)"

    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"
    else:
        # paperclip in local_trusted mode uses this header instead of a Bearer token
        # (verified live 2026-10-11 against paperclip config server.deploymentMode: local_trusted)
        headers["X-Paperclip-Local"] = "trusted"
    url = f"{base}/api/companies/{company_id}/issues"
    status, resp = http_json("POST", url, headers=headers, body=payload)
    if status in (200, 201):
        log("INFO", f"filed issue for {email_id} → agent {agent_id[:8] if agent_id else 'NONE'}")
    else:
        log("ERROR", f"paperclip issue create: HTTP {status} {resp[:500]}")
    return status, resp

# --- Main loop --------------------------------------------------------------

def process_once(api_key, paperclip_base, company_id, paperclip_key, aliases, catchall, domains, exclude_locals, state, dry_run):
    items = list_received(api_key, limit=50)
    if not items:
        log("DEBUG", "no new received items from Resend")
        return 0

    filed = 0
    for item in items:
        eid = item.get("id")
        if not eid:
            continue
        if eid in state["seen"]:
            continue
        to_list = item.get("to", [])
        # Filter to only org-domain recipients
        org_recipients = [a for a in to_list if is_org_domain(a, domains)]
        if not org_recipients:
            log("DEBUG", f"{eid}: no org-domain recipients ({to_list}); skipping")
            state["seen"][eid] = time.time()
            continue

        # Exclude operator's own relay/forwarder local-parts
        agent_recipients = [a for a in org_recipients if a.split("@")[0].lower() not in exclude_locals]
        if not agent_recipients:
            log("DEBUG", f"{eid}: only operator relay recipients ({org_recipients}); handled by relay-forwarder worker")
            state["seen"][eid] = time.time()
            continue

        # Resolve agent from first agent recipient's local-part
        local = agent_recipients[0].split("@")[0].lower()
        agent_id = resolve_agent(local, aliases, catchall)
        if not agent_id:
            log("WARN", f"{eid}: no agent for local-part '{local}' (no alias match, no catchall); skipping")
            state["seen"][eid] = time.time()
            continue

        # Fetch full email for body
        full = fetch_received(api_key, eid)
        if not full:
            log("WARN", f"{eid}: could not fetch full email; marking seen to avoid retry-storm")
            state["seen"][eid] = time.time()
            continue

        text = full.get("text") or full.get("html") or ""
        subject = item.get("subject") or "(no subject)"
        sender = item.get("from") or "(unknown)"

        status, _resp = file_issue(
            paperclip_base, company_id, paperclip_key,
            eid, agent_id, sender, to_list, subject, text, dry_run=dry_run,
        )
        # Mark seen ONLY after paperclip accepted the issue.
        #
        # This write used to be unconditional and sat before the status check, so a
        # paperclip 5xx marked the email seen and it was never retried: the mail was
        # silently lost. That is the opposite of what an email FALLBACK path is for.
        # Leaving it unseen on failure means the next poll retries the same
        # idempotency key, so a transient paperclip outage costs a duplicate POST,
        # never a lost message.
        #
        # Retries are BOUNDED. Without a cap a permanently-rejected message (a
        # malformed body paperclip answers 400 to forever) would be re-POSTed every
        # interval indefinitely, which is a retry storm rather than a safety net.
        # After the cap the id is marked seen and the give-up is logged at ERROR so
        # it is visible; the message still exists in Resend for manual replay.
        if status in (200, 201):
            state["seen"][eid] = time.time()
            state.setdefault("failures", {}).pop(eid, None)
            filed += 1
        else:
            failures = state.setdefault("failures", {})
            failures[eid] = failures.get(eid, 0) + 1
            attempts = failures[eid]
            if attempts >= MAX_FILING_ATTEMPTS:
                state["seen"][eid] = time.time()
                failures.pop(eid, None)
                log(
                    "ERROR",
                    f"{eid}: paperclip HTTP {status} after {attempts} attempts; giving up "
                    "and marking seen (message remains in Resend for manual replay)",
                )
            else:
                log(
                    "WARN",
                    f"{eid}: paperclip HTTP {status} (attempt {attempts}/{MAX_FILING_ATTEMPTS}); "
                    "left unseen so the next poll retries",
                )
    return filed

def load_env_file(path):
    """Minimal env-file loader: KEY=VALUE lines (with optional `export ` prefix), no expansion."""
    if not Path(path).exists():
        return
    for line in Path(path).read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        # Strip optional bash `export ` prefix
        if line.startswith("export "):
            line = line[len("export "):].lstrip()
        if "=" not in line:
            continue
        k, v = line.split("=", 1)
        # Strip matching quotes
        v = v.strip()
        if (v.startswith('"') and v.endswith('"')) or (v.startswith("'") and v.endswith("'")):
            v = v[1:-1]
        os.environ.setdefault(k.strip(), v)

def main():
    parser = argparse.ArgumentParser(description="B2: poll Resend receiving → file to paperclip")
    parser.add_argument("--once", action="store_true", help="single pass then exit")
    parser.add_argument("--interval", type=int, default=60, help="poll interval seconds (default 60)")
    parser.add_argument("--dry-run", action="store_true", help="log without filing")
    parser.add_argument("--state-file", type=Path, default=STATE_FILE, help="seen-ids state file")
    args = parser.parse_args()

    # Source env from standard location
    load_env_file(Path.home() / ".config" / "agent-comms" / "resend.env")

    api_key = os.environ.get("RESEND_API_KEY", "")
    paperclip_base = os.environ.get("PAPERCLIP_BASE_URL", PAPERCLIP_DEFAULT)
    company_id = os.environ.get("PAPERCLIP_COMPANY_ID", "")
    paperclip_key = os.environ.get("PAPERCLIP_API_KEY", "")
    aliases = os.environ.get("AGENT_ALIASES", "")
    catchall = os.environ.get("CATCHALL_AGENT_ID", "")
    domains_str = os.environ.get("AGENT_DOMAINS", ",".join(DEFAULT_DOMAINS))
    domains = tuple(d.strip().lower() for d in domains_str.split(",") if d.strip())
    exclude_str = os.environ.get("EXCLUDE_LOCAL_PARTS", ",".join(DEFAULT_EXCLUDE_LOCAL_PARTS))
    exclude_locals = tuple(p.strip().lower() for p in exclude_str.split(",") if p.strip())

    missing = [k for k, v in [
        ("RESEND_API_KEY", api_key),
        ("PAPERCLIP_COMPANY_ID", company_id),
    ] if not v]
    if missing:
        log("ERROR", f"missing required env: {', '.join(missing)}")
        sys.exit(2)
    if not (aliases or catchall):
        log("WARN", "neither AGENT_ALIASES nor CATCHALL_AGENT_ID is set; ALL mail will be dropped")

    log("INFO", f"start: domains={domains} exclude_locals={exclude_locals} paperclip={paperclip_base} company={company_id[:8] if company_id else 'NONE'} dry-run={args.dry_run}")
    state = load_state()
    log("INFO", f"loaded state: {len(state['seen'])} seen ids")

    try:
        while True:
            try:
                filed = process_once(api_key, paperclip_base, company_id, paperclip_key,
                                     aliases, catchall, domains, exclude_locals, state, args.dry_run)
                if filed:
                    log("INFO", f"filed {filed} new issues")
            except Exception as e:
                log("ERROR", f"loop exception: {e!r}")
            save_state(state)
            if args.once:
                break
            time.sleep(args.interval)
    except KeyboardInterrupt:
        log("INFO", "interrupted, saving state and exiting")
        save_state(state)

if __name__ == "__main__":
    main()
