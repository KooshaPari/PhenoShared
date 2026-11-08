#!/usr/bin/env python3
"""Classify the full 315-item Phinbox queue against reality.

READ-ONLY with respect to repositories. Never executes a queued command.
Emits a verdict per item so only provably-safe entries get cancelled.

Verdicts:
  READONLY_MISFILE   the command cannot change state (hook false positive)
  FORBIDDEN_UPSTREAM targets a non-KooshaPari repo -> must never be approved
  ALREADY_DONE       the intended effect already exists on the remote
  OBSOLETE           the target no longer exists / the run already finished
  STILL_VALID        the effect has NOT happened and the target is resolvable
  UNRESOLVABLE_CWD   no --repo and the target cannot be identified today
  UNKNOWN            redacted payload, cannot judge
"""
import json, re, subprocess, sys, os
from concurrent.futures import ThreadPoolExecutor

INBOX = sys.argv[1] if len(sys.argv) > 1 else "/Users/kooshapari/.jcode/scratch/phinbox.json"
OUT = sys.argv[2] if len(sys.argv) > 2 else "/Users/kooshapari/.jcode/scratch/phinbox-verdicts.json"
REPO_ROOT = "/Users/kooshapari/CodeProjects/Phenotype/repos"

def gh(*args, timeout=30):
    try:
        r = subprocess.run(["gh", *args], capture_output=True, text=True, timeout=timeout)
        return r.stdout.strip() if r.returncode == 0 else None
    except Exception:
        return None

def cmd_of(x):
    q = x.get("question") or ""
    m = re.search(r"Command: (.*?)(?:\nReason:|\Z)", q, re.S)
    return (m.group(1) if m else q).strip()

def repo_of(c):
    m = re.search(r"(?:--repo|-R)\s+([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)", c)
    if m: return m.group(1)
    m = re.search(r"/repos/([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)", c)
    if m: return m.group(1)
    m = re.search(r"https://api\.github\.com/repos/([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)", c)
    if m: return m.group(1)
    return None

READ_VERBS = [
    r"^\s*gh\s+\w+(\s+\w+)?\s+.*--help\s*$",
    r"^\s*gh\s+run\s+(view|list|download)\b",
    r"^\s*gh\s+pr\s+(view|list|diff|checks|status)\b",
    r"^\s*gh\s+issue\s+(view|list)\b",
    r"^\s*gh\s+label\s+list\b",
    r"^\s*gh\s+workflow\s+list\b",
    r"^\s*gh\s+api\s+(-X\s*GET|--method\s+GET)\b",
    r"^\s*gh\s+api\s+(/)?repos/[^ ]+\s*(--jq[^ ]*\s*\S*)?$",
    r"^\s*gh\s+auth\s+status\b",
    r"^\s*git\s+(branch\s+--show-current|status|log|diff|show|fetch|rev-parse|remote)\b",
    r"^\s*(ls|cat|wc|grep|find|which)\b",
]
READ_RX = [re.compile(p) for p in READ_VERBS]

UPSTREAM = re.compile(r"\b(herdrdev|ghostty-org|1jehuang)/")

def local_branch_exists(names):
    for repo_name in os.listdir(REPO_ROOT) if os.path.isdir(REPO_ROOT) else []:
        p = f"{REPO_ROOT}/{repo_name}"
        if not (os.path.isdir(f"{p}/.git") or os.path.isfile(f"{p}/.git")):
            continue
        for nm in names:
            try:
                r = subprocess.run(["git", "-C", p, "branch", "--list", nm],
                                   capture_output=True, text=True, timeout=15)
                if r.returncode == 0 and r.stdout.strip():
                    return nm, repo_name
            except Exception:
                pass
    return None, None

def classify(x):
    c = cmd_of(x)
    first = c.splitlines()[0].strip() if c else ""
    repo = repo_of(c)

    for rx in READ_RX:
        if rx.match(first):
            return "READONLY_MISFILE", first[:100], None

    if UPSTREAM.search(c) and not (repo or "").startswith("KooshaPari/"):
        return "FORBIDDEN_UPSTREAM", first[:100], repo

    mrepo = re.search(r"--repo\s+([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)", first) or \
            re.search(r"-R\s+([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)", first)
    r0 = mrepo.group(1) if mrepo else repo

    # gh pr create --head <branch>
    m = re.search(r"gh pr create.*?--head\s+([A-Za-z0-9._/-]+)", first)
    if m:
        br = m.group(1)
        if not r0:
            return "UNRESOLVABLE_CWD", f"head={br}, no --repo", None
        out = gh("pr", "list", "--repo", r0, "--state", "all", "--head", br,
                 "--json", "number,state",
                 "--jq", 'if length==0 then "NONE" else "\(.[0].number)|\(.[0].state)" end')
        if out is None:
            return "UNKNOWN", f"gh failed for {br} on {r0}", r0
        if out in ("NONE", ""):
            return "STILL_VALID", f"no PR for {br} on {r0}", r0
        if "|" in out and "null" not in out:
            n, st = out.split("|", 1)
            return "ALREADY_DONE", f"PR #{n} {st} for {br} on {r0}", r0
        return "UNKNOWN", f"unexpected gh output {out!r} for {br} on {r0}", r0

    # gh pr merge|close|edit|comment <N>
    m = re.search(r"gh pr (merge|close|edit|comment)\s+(\d+)", first)
    if m:
        verb, n = m.group(1), m.group(2)
        if not r0:
            return "UNRESOLVABLE_CWD", f"pr {verb} #{n}, no --repo", None
        st = gh("pr", "view", n, "--repo", r0, "--json", "state", "--jq", ".state")
        if st is None:
            return "OBSOLETE", f"PR #{n} not found on {r0}", r0
        if verb == "merge" and st == "MERGED":
            return "ALREADY_DONE", f"#{n} already MERGED on {r0}", r0
        if verb == "close" and st == "CLOSED":
            return "ALREADY_DONE", f"#{n} already CLOSED on {r0}", r0
        return "STILL_VALID", f"pr {verb} #{n}: state={st} on {r0}", r0

    # gh run cancel <id>
    m = re.search(r"gh run cancel\s+(\d+)", first)
    if m:
        rid = m.group(1)
        args = ["run", "view", rid, "--json", "status,conclusion",
                "--jq", '"\\(.status)|\\(.conclusion // "-")"']
        if r0: args += ["--repo", r0]
        out = gh(*args)
        if out is None:
            return "OBSOLETE", f"run {rid} not found", r0
        st, concl = out.split("|", 1)
        if st == "completed":
            return "OBSOLETE", f"run {rid} already completed/{concl}", r0
        return "STILL_VALID", f"run {rid} still {st}", r0

    # git branch -D <names>
    m = re.search(r"git branch -D\s+(.*)", first)
    if m:
        names = [n for n in m.group(1).split() if not n.startswith("2")]
        nm, found_in = local_branch_exists(names)
        if nm:
            return "STILL_VALID", f"branch {nm} still exists in {found_in}", None
        return "OBSOLETE", f"branch(es) gone: {' '.join(names)}", None

    if not r0 and re.search(r"gh (api|issue|label|workflow)", first):
        return "UNRESOLVABLE_CWD", first[:100], None

    return "UNKNOWN", first[:100], r0

items = json.load(open(INBOX))
print(f"classifying {len(items)} items...", file=sys.stderr)

with ThreadPoolExecutor(max_workers=12) as ex:
    results = list(ex.map(classify, items))

rows = []
for x, (verdict, detail, repo) in zip(items, results):
    rows.append({"request_id": x["request_id"], "verdict": verdict, "detail": detail,
                 "repo": repo, "title": x.get("title"),
                 "queued_at_ms": x["queued_at_ms"]})

json.dump(rows, open(OUT, "w"), indent=2)

from collections import Counter
c = Counter(r["verdict"] for r in rows)
print(f"\n=== VERDICTS ({len(rows)} items) ===")
for k, v in c.most_common():
    print(f"  {k:18s} {v:4d}  ({v/len(rows)*100:.1f}%)")
print(f"\nwrote {OUT}")
