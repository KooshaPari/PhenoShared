#!/usr/bin/env python3
"""Sample the Phinbox approval queue and check each request against reality.

READ-ONLY. Never executes the queued command. Only asks: did this already
happen, is it now impossible, or does it still need a human decision?
"""
import json, re, subprocess, random, sys

INBOX = "/Users/kooshapari/.jcode/scratch/phinbox.json"
SAMPLE = int(sys.argv[1]) if len(sys.argv) > 1 else 20

def gh(*args, timeout=25):
    try:
        r = subprocess.run(["gh", *args], capture_output=True, text=True, timeout=timeout)
        return r.stdout.strip() if r.returncode == 0 else None
    except Exception:
        return None

def git(repo, *args, timeout=25):
    try:
        r = subprocess.run(["git", "-C", repo, *args], capture_output=True, text=True, timeout=timeout)
        return r.stdout.strip() if r.returncode == 0 else None
    except Exception:
        return None

items = json.load(open(INBOX))
# deterministic sample: every Nth item so we span the whole age range
step = max(1, len(items) // SAMPLE)
sample = items[::step][:SAMPLE]

REPO_ROOT = "/Users/kooshapari/CodeProjects/Phenotype/repos"

def classify(x):
    q = x.get("question") or ""
    m = re.search(r"Command: (.*?)(?:\nReason:|\Z)", q, re.S)
    cmd = (m.group(1) if m else q).strip()
    first = cmd.splitlines()[0] if cmd else ""

    # gh pr create --head <branch>  [--repo O/R]
    mpr = re.search(r"gh pr create.*?--head\s+([A-Za-z0-9._/-]+)", first)
    mrepo = re.search(r"--repo\s+([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)", first)
    if mpr:
        br = mpr.group(1)
        repo = mrepo.group(1) if mrepo else None
        if repo:
            out = gh("pr", "list", "--repo", repo, "--state", "all", "--head", br,
                     "--json", "number,state", "--jq", '.[0]|"\\(.number) \\(.state)"')
            if out:
                return "ALREADY_DONE", f"PR exists: #{out} on {repo}"
            if out == "":
                return "STILL_VALID", f"no PR yet for {br} on {repo}"
        return "UNKNOWN", f"head={br} repo={repo or 'implicit'}"

    # gh pr merge <N> / close <N>
    for verb in ("merge", "close"):
        mm = re.search(rf"gh pr {verb}\s+(\d+)", first)
        if mm:
            n = mm.group(1)
            repo = mrepo.group(1) if mrepo else None
            if repo:
                out = gh("pr", "view", n, "--repo", repo, "--json", "state", "--jq", ".state")
                if out:
                    want = "MERGED" if verb == "merge" else "CLOSED"
                    return ("ALREADY_DONE" if out == want else "STILL_VALID"), f"#{n} is {out} on {repo}"
            return "UNKNOWN", f"pr {n} repo={repo or 'implicit'}"

    # gh run cancel <id>
    mr = re.search(r"gh run cancel\s+(\d+)", first)
    if mr:
        rid = mr.group(1)
        out = gh("run", "view", rid, "--json", "status,conclusion",
                 "--jq", '"\\(.status)/\\(.conclusion // "-")"')
        if out:
            return ("ALREADY_DONE" if "completed" in out else "STILL_VALID"), f"run {rid} = {out}"
        return "OBSOLETE", f"run {rid} not found"

    # git branch -D <names...>
    mb = re.search(r"git branch -D\s+(.*)", first)
    if mb:
        names = mb.group(1).split()
        # look for the branch in any local repo
        for repo_name in ("Tracera", "ShareCLI", "phenotype-registry"):
            p = f"{REPO_ROOT}/{repo_name}"
            for nm in names:
                out = git(p, "branch", "--list", nm)
                if out:
                    return "STILL_VALID", f"branch {nm} still exists in {repo_name}"
        return "OBSOLETE", f"branch(es) gone: {' '.join(names)}"

    # gh api write
    if "gh api" in first or "curl" in first:
        if "-X GET" in first or "/GET" in first:
            return "OBSOLETE", "read-only call misclassified as write"
        return "UNKNOWN", first[:90]

    if "gh repo fork" in first:
        return "UNKNOWN", first[:90]

    return "UNKNOWN", first[:90]

rows = []
for i, x in enumerate(sample, 1):
    verdict, detail = classify(x)
    rows.append((verdict, x.get("title", "?"), detail))

from collections import Counter
c = Counter(r[0] for r in rows)
print(f"=== SAMPLED {len(rows)} of {len(items)} (every {step}th) ===")
for v, n in c.most_common():
    print(f"  {v:14s} {n}")
print()
for v, t, d in rows:
    print(f"  [{v:14s}] {t[:34]:34s} {d[:96]}")
