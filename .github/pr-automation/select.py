#!/usr/bin/env python3
"""Select ONE freemium provider per PR function from pools.yaml; no paid spend.

Pure stdlib. Reads a JSON-compatible YAML subset (no PyYAML dependency).
Writes ledger atomically with expected-etag check plus optional If-Match API hook.
Emits JSON summary to stdout and (when set) to GITHUB_OUTPUT.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import sys
import tempfile
from pathlib import Path
from typing import Any


class ETagConflict(RuntimeError):
    pass


def scalar(raw: str) -> Any:
    s = raw.strip()
    if s.startswith("#") or not s:
        return None
    # Strip trailing inline comments outside quotes.
    out = []
    quote = None
    for ch in s:
        if quote:
            out.append(ch)
            if ch == quote:
                quote = None
        elif ch in "\"'":
            quote = ch
            out.append(ch)
        elif ch == "#" and (not out or out[-1].isspace()):
            break
        else:
            out.append(ch)
    s = "".join(out).strip()
    if s.startswith("[") and s.endswith("]"):
        return [scalar(x) for x in s[1:-1].split(",") if x.strip()]
    if s.startswith("{") and s.endswith("}"):
        d = {}
        for part in s[1:-1].split(","):
            if part.strip():
                k, v = part.split(":", 1)
                d[str(scalar(k))] = scalar(v)
        return d
    if s in ("true", "True"):
        return True
    if s in ("false", "False"):
        return False
    if re.fullmatch(r"-?\d+", s):
        return int(s)
    if s.startswith('"') and s.endswith('"'):
        return s[1:-1]
    if s.startswith("'") and s.endswith("'"):
        return s[1:-1]
    return s


def parse_yaml_subset(text: str) -> dict[str, Any]:
    """Parse indentation-based mappings, lists, inline lists and inline dicts."""
    root: dict[str, Any] = {}
    stack: list[tuple[int, Any]] = [(-1, root)]
    for lineno, line in enumerate(text.splitlines(), 1):
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        indent = len(line) - len(line.lstrip(" "))
        content = line.strip()
        while stack and indent <= stack[-1][0]:
            stack.pop()
        if not stack:
            raise ValueError(f"line {lineno}: invalid indentation")
        parent = stack[-1][1]
        if content.startswith("- "):
            if not isinstance(parent, list):
                raise ValueError(f"line {lineno}: list item outside list")
            parent.append(scalar(content[2:]))
            continue
        if ":" not in content:
            raise ValueError(f"line {lineno}: expected key: value")
        key, rest = content.split(":", 1)
        key = key.strip()
        val = scalar(rest) if rest.strip() else None
        if val is None:
            # Every empty value in pools.yaml introduces a nested mapping.
            val = {}
            if isinstance(parent, dict):
                parent[key] = val
            stack.append((indent, val))
        else:
            if isinstance(parent, dict):
                parent[key] = val
    return root


def _normalize_containers(node: Any, key: str | None = None) -> Any:
    if isinstance(node, dict):
        return {k: _normalize_containers(v, k) for k, v in node.items()}
    if isinstance(node, list):
        return [_normalize_containers(x) for x in node]
    return node


def remaining_for(provider: str, cap: Any, prov_state: dict[str, Any]) -> int | None:
    """Return remaining free units; None for ASSUMED/unknown caps (no paid spend)."""
    if cap == "ASSUMED" or not isinstance(cap, int):
        return None
    cap_used = prov_state.get("used", 0)
    try:
        cap_used = int(cap_used)
    except (TypeError, ValueError):
        cap_used = 0
    return max(0, cap - cap_used)


def parse_ts(value: str | None) -> dt.datetime | None:
    if not value:
        return None
    try:
        return dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


def select(
    pools: dict[str, Any],
    ledger: dict[str, Any],
    *,
    repo: str,
    pr_number: str,
    changed_files: int = 0,
    now: dt.datetime | None = None,
) -> dict[str, Any]:
    now = now or dt.datetime.now(dt.timezone.utc)
    policy = pools.get("policy", {})
    floor = int(policy.get("reserve_floor", 1))
    reserve = int(policy.get("reserve_units", 1))
    if policy.get("paid_topups") is not False or policy.get("max_spend_usd") != 0:
        raise ValueError("policy forbids paid spend; refusing to select")

    pr_key = f"{repo}#{pr_number}"
    providers = ledger.setdefault("providers", {})
    assignments = ledger.setdefault("assignments", {})
    bucket = assignments.setdefault(pr_key, {})

    results: dict[str, Any] = {}
    for func, spec in pools.get("functions", {}).items():
        if not isinstance(spec, dict):
            continue
        # One provider per function per PR: keep existing assignment on re-run.
        existing = bucket.get(func)
        if existing and existing.get("provider") in spec.get("pool", []):
            results[func] = {"provider": existing["provider"], "status": "REUSED", "reason": "existing_assignment"}
            continue

        caps = spec.get("caps", {}) or {}
        skip_gt = spec.get("skip_if_changed_files_gt", {}) or {}
        candidates = []
        for provider in spec.get("pool", []):
            pstate = providers.setdefault(provider, {"cap": caps.get(provider), "used": 0, "cooldown_until": None})
            pstate.setdefault("cap", caps.get(provider))
            pstate.setdefault("used", 0)
            pstate.setdefault("cooldown_until", None)

            until = parse_ts(pstate.get("cooldown_until"))
            if until and until > now:
                continue
            limit = skip_gt.get(provider)
            if isinstance(limit, int) and changed_files > limit:
                continue
            rem = remaining_for(provider, caps.get(provider), pstate)
            if rem is None:
                # ASSUMED cap: eligible only as last-resort verified-manual slot;
                # no automatic spend commitment is recorded against unknown quota.
                candidates.append((-1, provider, None))
            elif rem - reserve >= floor:
                candidates.append((rem, provider, rem))

        if not candidates:
            results[func] = {"provider": None, "status": "NO_FREE_QUOTA", "reason": "all_pool_exhausted_or_cooldown"}
            continue

        # Highest remaining free quota wins; ties break by pool order.
        best_idx = max(range(len(candidates)), key=lambda i: candidates[i][0])
        chosen, rem = candidates[best_idx][1], candidates[best_idx][2]
        if rem is not None:
            providers[chosen]["used"] = int(providers[chosen]["used"]) + reserve
        bucket[func] = {"provider": chosen, "status": "SELECTED"}
        results[func] = {"provider": chosen, "status": "SELECTED", "remaining_after": rem}

    ledger["etag"] = _next_etag(ledger.get("etag", "init"))
    return {
        "pr_key": pr_key,
        "changed_files": changed_files,
        "selection": results,
        "dry_run": True,
        "external_dispatch": False,
    }


def _next_etag(prev: Any) -> str:
    digest = str(prev).encode()
    import hashlib

    return hashlib.sha256(digest).hexdigest()[:16]


def write_ledger(path: Path, ledger: dict[str, Any], expected_etag: str, api_mode: bool) -> None:
    """OCC-safe atomic write; optional If-Match API hook for remote ledgers."""
    if ledger.get("etag") == expected_etag:
        raise ETagConflict("ledger etag did not advance")
    if api_mode:
        # Remote ledger API hook: caller supplies POOL_LEDGER_URL + POOL_LEDGER_TOKEN.
        # Send If-Match: expected_etag; no network I/O in pilot dry-run mode.
        url = os.environ.get("POOL_LEDGER_URL")
        if not url:
            raise RuntimeError("API mode requires POOL_LEDGER_URL")
        raise RuntimeError("API mode is disabled in the pilot; use local atomic write")
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=".quota-", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(ledger, fh, indent=2, sort_keys=True)
            fh.write("\n")
            fh.flush()
            os.fsync(fh.fileno())
        # Best-effort sole-writer OCC: refuse to overwrite if on-disk etag changed.
        if path.exists():
            try:
                disk = json.loads(path.read_text(encoding="utf-8"))
                if disk.get("etag") != expected_etag:
                    raise ETagConflict(f"expected etag {expected_etag}, found {disk.get('etag')}")
            except json.JSONDecodeError as exc:
                raise ETagConflict(f"corrupt ledger: {exc}") from exc
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--pools", required=True)
    ap.add_argument("--ledger", default=None)
    ap.add_argument("--repo", default=os.environ.get("GITHUB_REPOSITORY", "unknown/repo"))
    ap.add_argument("--pr", default=os.environ.get("PR_NUMBER", "0"))
    ap.add_argument("--changed-files", type=int, default=0)
    ap.add_argument("--api-mode", action="store_true", help="enable If-Match remote hook (disabled in pilot)")
    ap.add_argument("--no-write", action="store_true", help="dry-run without writing ledger")
    ap.add_argument("--output", default=os.environ.get("GITHUB_OUTPUT"))
    args = ap.parse_args()

    pools = _normalize_containers(parse_yaml_subset(Path(args.pools).read_text(encoding="utf-8")))
    ledger_path = Path(args.ledger or pools["policy"]["ledger"])
    ledger = json.loads(ledger_path.read_text(encoding="utf-8"))
    expected_etag = ledger.get("etag", "init")

    result = select(pools, ledger, repo=args.repo, pr_number=args.pr, changed_files=args.changed_files)
    if not args.no_write:
        try:
            write_ledger(ledger_path, ledger, expected_etag, args.api_mode)
        except ETagConflict as exc:
            print(f"ETAG_CONFLICT: {exc}; re-read ledger and retry once", file=sys.stderr)
            return 409
    payload = json.dumps(result, sort_keys=True)
    print(payload)
    if args.output:
        with open(args.output, "a", encoding="utf-8") as fh:
            fh.write(f"selection={payload}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
