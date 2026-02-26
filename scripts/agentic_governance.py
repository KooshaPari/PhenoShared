#!/usr/bin/env python3
"""Agentic governance command utilities for deterministic startup/worktree/PR guardrails."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Dict, Iterable, List


ROOT = Path(__file__).resolve().parents[1]
ARTIFACT_DIR = ROOT / ".artifacts" / "agentic"
WORKTREE_DIR = ROOT / ".agent-worktrees"
WORKTREE_REGISTRY = WORKTREE_DIR / "registry.json"
DEFAULT_MAX_SUBAGENTS = 4
DEFAULT_MAX_WORKTREES = 4
PR_MERGE_STYLES = {"merge", "squash", "rebase"}
DANGEROUS_FLAGS = {"--force", "--delete", "--reset", "--merge-chain"}
ALLOWED_STABILITY_STATUS = {
    "not_started",
    "in_progress",
    "ready_for_stack",
    "stacked",
    "ready_to_ship",
    "merged",
}


def now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def write_json(path: Path, payload: Dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def load_json(path: Path, default):
    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def require_fields(data: Dict, fields: Iterable[str]) -> List[str]:
    missing = [f for f in fields if not data.get(f)]
    return missing


def cmd_startup(args):
    destructive = any(getattr(args, flag.lstrip("-"), False) for flag in DANGEROUS_FLAGS)
    requires_approval = destructive or args.risk == "high"

    if requires_approval and not args.require_approval:
        raise SystemExit(
            "startup blocked: destructive workflow requires --require-approval=true"
        )
    if args.require_approval and not (args.approved_by and args.approval_note):
        raise SystemExit("startup blocked: approval path requires --approved-by and --approval-note")

    task_id = args.task_id or os.environ.get("TASK_ID", "task-unknown")
    owner = args.owner or os.environ.get("USER", "unknown")
    trace_id = args.trace_id or os.environ.get("TRACE_ID", "")
    phase = args.phase

    if phase not in {"plan", "spec", "execute", "review", "ship", "undefined"}:
        raise SystemExit(f"invalid phase '{phase}', must be plan/spec/execute/review/ship")

    ts = now_iso().replace(":", "").replace("-", "")
    session_id = args.session_id
    if not session_id:
        seed = f"{task_id}|{owner}|{trace_id}|{ts}|{args.risk}|{','.join(sorted(args.extra_flags))}"
        session_id = sha256_text(seed)[:16]

    artifact_root = (
        ROOT
        / ".artifacts"
        / "startup"
        / session_id
        / ts
    )
    artifact_root.mkdir(parents=True, exist_ok=True)

    startup_state = {
        "timestamp": now_iso(),
        "session_id": session_id,
        "task_id": task_id,
        "owner": owner,
        "trace_id": trace_id,
        "policy_mode": args.policy_mode,
        "risk": args.risk,
        "phase": phase,
        "workspace_root": str(ROOT),
        "requested_flags": sorted(args.extra_flags),
        "require_approval": args.require_approval,
        "approved_by": args.approved_by,
        "approval_note": args.approval_note,
    }

    startup_text = json.dumps(startup_state, sort_keys=True, indent=2)
    startup_fingerprint = {
        "session_id": session_id,
        "policy_ref": str(ROOT / "docs" / "governance" / "cli-startup-policy.md"),
        "risk": args.risk,
        "policy_mode": args.policy_mode,
        "command_fingerprint": sha256_text(startup_text),
        "timestamp": now_iso(),
    }
    startup_diff = {
        "requested": startup_state["requested_flags"],
        "effective_policy": {
            "require_approval": args.require_approval,
            "risk": args.risk,
            "destructive_flags_present": destructive,
        },
    }
    startup_log = {
        "session_id": session_id,
        "status": "startup:ok" if not requires_approval or args.approved_by else "startup:blocked",
        "artifact_dir": str(artifact_root),
        "policy": startup_fingerprint["policy_ref"],
    }

    write_json(artifact_root / "startup-fingerprint.json", startup_fingerprint)
    write_json(artifact_root / "startup-diff.json", startup_diff)
    write_json(artifact_root / "startup-log.json", startup_log)

    print(json.dumps({"session_id": session_id, "artifacts": str(artifact_root)}))


def cmd_task_metadata(args):
    path = Path(args.file)
    data = json.loads(path.read_text(encoding="utf-8"))
    missing = require_fields(
        data,
        ["task_id", "owner", "trace_id", "phase", "intent", "rollback_plan"],
    )
    if missing:
        raise SystemExit(f"missing required task metadata fields: {', '.join(missing)}")
    output = ARTIFACT_DIR / "task-metadata" / f'{data["task_id"]}.json'
    write_json(output, {"validated_at": now_iso(), "task_id": data["task_id"], "status": "ok"})
    print(json.dumps({"task_id": data["task_id"], "status": "valid"}))


def load_worktree_registry() -> List[Dict]:
    return list(load_json(WORKTREE_REGISTRY, []))


def save_worktree_registry(items: List[Dict]) -> None:
    write_json(WORKTREE_REGISTRY, items)


def cmd_worktree_add(args):
    registry = load_worktree_registry()
    session = args.task_id
    short_trace = sha256_text(f"{session}|{args.owner}|{args.trace_id}")[:8]
    namespace = args.namespace or f"{args.owner}/{session}-{args.phase}-{short_trace}"

    active = [r for r in registry if r.get("state") == "active"]
    if len(active) >= args.max_worktrees:
        raise SystemExit(f"worktree limit reached (max_worktrees={args.max_worktrees})")
    if len(active) >= args.max_subagents:
        raise SystemExit(f"subagent limit reached (max_subagents={args.max_subagents})")

    if any(r["namespace"] == namespace for r in registry):
        raise SystemExit(f"duplicate worktree namespace: {namespace}")

    registry.append(
        {
            "namespace": namespace,
            "task_id": args.task_id,
            "owner": args.owner,
            "phase": args.phase,
            "trace_id": args.trace_id,
            "created_at": now_iso(),
            "heartbeat_at": now_iso(),
            "state": "active",
        }
    )
    save_worktree_registry(registry)
    print(json.dumps({"namespace": namespace, "state": "added"}))


def cmd_worktree_list(_args):
    registry = load_worktree_registry()
    print(json.dumps(registry, indent=2, sort_keys=True))


def cmd_worktree_remove(args):
    registry = load_worktree_registry()
    if args.namespace not in {r["namespace"] for r in registry}:
        raise SystemExit(f"namespace not found: {args.namespace}")
    registry = [r for r in registry if r["namespace"] != args.namespace]
    save_worktree_registry(registry)
    print(json.dumps({"namespace": args.namespace, "state": "removed"}))


def cmd_worktree_prune(args):
    registry = load_worktree_registry()
    now = datetime.now(timezone.utc)

    if args.before:
        before = datetime.fromisoformat(args.before.replace("Z", "+00:00"))
    else:
        stale = timedelta(hours=args.stale_hours)
        before = now - stale

    keep: List[Dict] = []
    removed = 0
    for item in registry:
        hb = datetime.fromisoformat(item["heartbeat_at"].replace("Z", "+00:00"))
        if hb < before and item.get("state") == "active":
            removed += 1
            item["state"] = "pruned"
        else:
            keep.append(item)
    if removed:
        save_worktree_registry(keep + [i for i in registry if i.get("state") == "pruned"])
    print(json.dumps({"removed": removed, "stale_before": before.isoformat()}))


def cmd_approve(args):
    output = ARTIFACT_DIR / args.task_id / "review" / "approval-decision.json"
    payload = {
        "task_id": args.task_id,
        "approved": bool(args.approved),
        "approved_by": args.approved_by,
        "approval_note": args.approval_note,
        "timestamp": now_iso(),
    }
    write_json(output, payload)
    print(json.dumps({"task_id": args.task_id, "approved": payload["approved"]}))


def cmd_checkpoint(args):
    required_files = {
        "plan": ["task-scope.md", "risk-assessment.md"],
        "spec": ["acceptance-criteria.md", "trace-schema.json"],
        "execute": ["change-log.json", "diff-summary.md"],
        "review": ["review-notes.md", "approval-decision.json"],
        "ship": ["ship-checklist.md", "final-fingerprint.json"],
    }[args.phase]
    base = ARTIFACT_DIR / args.task_id / args.phase / args.timestamp
    for name in required_files:
        path = base / name
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            path.touch()
    output = {
        "task_id": args.task_id,
        "phase": args.phase,
        "timestamp": args.timestamp,
        "required_files": required_files,
        "status": "emitted",
    }
    write_json(base / "checkpoint.json", output)
    print(json.dumps({"task_id": args.task_id, "phase": args.phase, "status": "checkpoint emitted"}))


def cmd_pr_guard(args):
    chain = json.loads(Path(args.chain_file).read_text(encoding="utf-8")).get("prs", [])
    errors = []
    ids = {item["id"] for item in chain if isinstance(item, dict) and item.get("id")}
    for item in chain:
        if not isinstance(item, dict):
            errors.append("chain entry is not an object")
            continue
        if not item.get("id"):
            errors.append("pr id missing")
            continue
        for dep in item.get("depends_on", []):
            if dep not in ids:
                errors.append(f"{item['id']} depends on unknown node {dep}")
        if item.get("merge_style", "merge") not in PR_MERGE_STYLES:
            errors.append(f"{item['id']} has unsupported merge_style {item.get('merge_style')}")

    # linear chain check (parent must be one dependency for stack middle nodes)
    for item in chain:
        if item.get("position", 0) and not isinstance(item["position"], int):
            errors.append(f"{item['id']} has non-int position")
        if item.get("depends_on") and len(item["depends_on"]) > 1:
            errors.append(f"{item['id']} has more than one direct depends_on target")

    # cycle detection
    graph = {item["id"]: set(item.get("depends_on", [])) for item in chain if isinstance(item, dict) and item.get("id")}
    visiting = set()
    visited = set()

    def visit(node: str) -> bool:
        if node in visiting:
            return True
        if node in visited:
            return False
        visiting.add(node)
        for dep in graph.get(node, ()):
            if dep in graph and visit(dep):
                return True
        visiting.remove(node)
        visited.add(node)
        return False

    for node in graph:
        if visit(node):
            errors.append(f"cycle detected at {node}")
            break

    report = {
        "validated_at": now_iso(),
        "chain_file": args.chain_file,
        "valid": len(errors) == 0,
        "errors": errors,
    }
    out = ARTIFACT_DIR / "stacked-pr" / f"{Path(args.chain_file).stem}-report.json"
    write_json(out, report)

    if errors:
        if args.fail_on_error:
            raise SystemExit(f"pr guard failed: {len(errors)} error(s), report={out}")
        print(json.dumps(report))
    else:
        print(json.dumps(report))


def cmd_stability_gate(args):
    payload = json.loads(Path(args.manifest).read_text(encoding="utf-8"))
    features = payload.get("features", [])
    if not isinstance(features, list):
        raise SystemExit("stability gate failed: manifest 'features' must be a list")

    errors = []
    warnings = []
    by_status = {status: 0 for status in sorted(ALLOWED_STABILITY_STATUS)}

    for idx, feature in enumerate(features, start=1):
        if not isinstance(feature, dict):
            errors.append(f"feature #{idx} is not an object")
            continue

        feature_id = feature.get("id") or feature.get("name") or f"index-{idx}"
        status = (feature.get("status") or "").strip().lower()
        if status not in ALLOWED_STABILITY_STATUS:
            errors.append(f"{feature_id}: invalid status '{status}'")
            continue

        by_status[status] += 1

        if status in {"in_progress", "ready_for_stack", "stacked"} and args.require_finish_plan:
            if not feature.get("finish_plan"):
                errors.append(f"{feature_id}: missing finish_plan for status={status}")

        if status in {"ready_for_stack", "stacked", "ready_to_ship"} and not feature.get("stack_prs"):
            warnings.append(f"{feature_id}: stack_prs should be populated before merge sequencing")

        if feature.get("action") == "revert":
            errors.append(f"{feature_id}: action=revert is blocked under feature freeze policy")

        if args.main_is_prod and (feature.get("target_branch") or "main") not in {"main", "origin/main", "master", "origin/master"}:
            errors.append(f"{feature_id}: target_branch must be main for production-branch stabilization")

        if args.require_evidence and status in {"ready_to_ship", "merged"}:
            evidence = feature.get("evidence")
            if not evidence:
                errors.append(f"{feature_id}: evidence required for status={status}")

    total = len(features)
    complete = by_status.get("ready_to_ship", 0) + by_status.get("merged", 0)
    in_progress = by_status.get("in_progress", 0)

    report = {
        "validated_at": now_iso(),
        "manifest": args.manifest,
        "repo": payload.get("repo", "unknown"),
        "release": payload.get("release", "unknown"),
        "total_features": total,
        "complete_features": complete,
        "in_progress": in_progress,
        "status_counts": by_status,
        "warnings": warnings,
        "errors": errors,
        "freeze_ready": len(errors) == 0,
    }

    out = ARTIFACT_DIR / "stability" / f"{Path(args.manifest).stem}-gate.json"
    write_json(out, report)

    if errors and args.fail_on_unsafe:
        raise SystemExit(f"stability gate failed: {len(errors)} error(s), report={out}")

    print(json.dumps(report))


def parse_args(argv: List[str] | None = None):
    parser = argparse.ArgumentParser(description="Agentic governance command utilities")
    sub = parser.add_subparsers(dest="command", required=True)

    p_startup = sub.add_parser("startup", help="Emit startup policy traces and validate policy gates")
    p_startup.add_argument("--task-id", default="")
    p_startup.add_argument("--owner", default="")
    p_startup.add_argument("--trace-id", default="")
    p_startup.add_argument("--phase", default="plan")
    p_startup.add_argument("--risk", choices=["none", "low", "medium", "high"], default="medium")
    p_startup.add_argument("--policy-mode", default="safe")
    p_startup.add_argument("--session-id", default="")
    p_startup.add_argument("--require-approval", action="store_true")
    p_startup.add_argument("--approved-by", default="")
    p_startup.add_argument("--approval-note", default="")
    p_startup.add_argument("--force", action="store_true")
    p_startup.add_argument("--delete", action="store_true")
    p_startup.add_argument("--reset", action="store_true")
    p_startup.add_argument("--merge-chain", action="store_true")
    p_startup.set_defaults(func=cmd_startup)

    p_task = sub.add_parser("task-metadata", help="Validate automation task metadata JSON")
    p_task.add_argument("file")
    p_task.set_defaults(func=cmd_task_metadata)

    p_wt = sub.add_parser("worktree", help="Manage deterministic worktree namespaces")
    wt = p_wt.add_subparsers(dest="worktree_cmd", required=True)
    a_add = wt.add_parser("add")
    a_add.add_argument("task_id")
    a_add.add_argument("--owner", required=True)
    a_add.add_argument("--trace-id", required=True)
    a_add.add_argument("--phase", default="plan")
    a_add.add_argument("--namespace", default="")
    a_add.add_argument("--max-subagents", type=int, default=DEFAULT_MAX_SUBAGENTS)
    a_add.add_argument("--max-worktrees", type=int, default=DEFAULT_MAX_WORKTREES)
    a_add.set_defaults(func=cmd_worktree_add)

    a_list = wt.add_parser("list")
    a_list.set_defaults(func=cmd_worktree_list)
    a_remove = wt.add_parser("remove")
    a_remove.add_argument("--namespace", required=True)
    a_remove.set_defaults(func=cmd_worktree_remove)
    a_prune = wt.add_parser("prune")
    a_prune.add_argument("--stale-hours", type=int, default=72)
    a_prune.add_argument("--before", default="")
    a_prune.set_defaults(func=cmd_worktree_prune)

    p_app = sub.add_parser("approve", help="Write explicit approval artifact")
    p_app.add_argument("task_id")
    p_app.add_argument("--approved-by", required=True)
    p_app.add_argument("--approval-note", required=True)
    p_app.add_argument("--approved", action="store_true")
    p_app.set_defaults(func=cmd_approve)

    p_ck = sub.add_parser("checkpoint", help="Emit deterministic phase evidence files")
    p_ck.add_argument("task_id")
    p_ck.add_argument("--phase", choices=["plan", "spec", "execute", "review", "ship"], required=True)
    p_ck.add_argument("--timestamp", default=now_iso())
    p_ck.set_defaults(func=cmd_checkpoint)

    p_guard = sub.add_parser("pr-guard", help="Validate stacked-PR chain state")
    p_guard.add_argument("chain_file")
    p_guard.add_argument("--fail-on-error", action="store_true")
    p_guard.set_defaults(func=cmd_pr_guard)

    p_stability = sub.add_parser("stability-gate", help="Validate feature stabilization manifest before production merge")
    p_stability.add_argument("manifest")
    p_stability.add_argument("--main-is-prod", action="store_true")
    p_stability.add_argument("--require-finish-plan", action="store_true")
    p_stability.add_argument("--require-evidence", action="store_true")
    p_stability.add_argument("--fail-on-unsafe", action="store_true")
    p_stability.set_defaults(func=cmd_stability_gate)

    parsed = parser.parse_args(argv)
    parsed.args = argv

    # normalize for startup
    if parsed.command == "startup":
        parsed.extra_flags = []
        for flag in ("force", "delete", "reset", "merge_chain"):
            if getattr(parsed, flag):
                parsed.extra_flags.append(f"--{flag.replace('_', '-')}")
    return parsed


def main(argv=None) -> int:
    args = parse_args(argv)
    if args.command == "worktree" and getattr(args, "worktree_cmd", "") == "add":
        args.func(args)
    else:
        args.func(args)
    return 0


if __name__ == "__main__":
    sys.exit(main())
