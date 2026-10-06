"""Local CLI; external action and publishing adapters are intentionally absent."""

from __future__ import annotations

import argparse
import json
import re
import sys
import uuid
from pathlib import Path
from typing import Any

from .ledger import Ledger, LedgerError


def cents(value: str) -> int:
    if not re.fullmatch(r"\d+(?:\.\d{1,2})?", value):
        raise argparse.ArgumentTypeError("amount must be non-negative USD with at most 2 decimals")
    whole, _, fraction = value.partition(".")
    return int(whole) * 100 + int((fraction + "00")[:2])


def event_id(value: str | None) -> str:
    return value or str(uuid.uuid4())


def output(value: Any) -> None:
    print(json.dumps(value, sort_keys=True, indent=2))


def parser() -> argparse.ArgumentParser:
    root = argparse.ArgumentParser(prog="economic-organism")
    root.add_argument("--data", default=".economic-organism-000")
    sub = root.add_subparsers(dest="command", required=True)
    sub.add_parser("init")
    sub.add_parser("status")
    sub.add_parser("public-read")
    sub.add_parser("verify")
    observation = sub.add_parser("observe-public")
    observation.add_argument("url")
    observation.add_argument("--id")
    observation.add_argument("--timeout", type=float, default=10)
    observation.add_argument("--max-bytes", type=int, default=262144)
    for name in ("owner-seed-proposal", "resource", "liability", "hypothesis", "evidence", "decision", "minutes", "intervention", "fund", "reverse", "expense", "revenue", "freeze"):
        cmd = sub.add_parser(name)
        cmd.add_argument("--id")
        if name == "owner-seed-proposal":
            cmd.add_argument("--cents", type=int, default=5000)
        elif name == "resource":
            cmd.add_argument("--name", required=True)
            cmd.add_argument("--stated-cents", required=True, type=int)
            cmd.add_argument("--period-days", type=int, default=30)
            cmd.add_argument("--status", default="owner_stated_unverified")
        elif name in ("liability", "fund", "reverse", "expense", "revenue"):
            if name != "reverse":
                cmd.add_argument("--cents", type=int, required=True)
            if name == "expense":
                cmd.add_argument("--allocation", required=True)
                cmd.add_argument("--decision", required=True)
            if name in ("fund", "reverse"):
                cmd.add_argument("--hypothesis", required=True)
                cmd.add_argument("--evidence", required=True)
            if name == "reverse":
                cmd.add_argument("--allocation", required=True)
            if name == "revenue":
                cmd.add_argument("--evidence", required=True)
        elif name == "hypothesis":
            cmd.add_argument("--text", required=True)
            cmd.add_argument("--downside", required=True)
            cmd.add_argument("--owner-minutes", required=True, type=int)
        elif name == "evidence":
            cmd.add_argument("--source", required=True)
            cmd.add_argument("--sha256", required=True)
            cmd.add_argument("--class", dest="evidence_class", choices=("independent_external", "owner_report", "internal"), required=True)
            cmd.add_argument("--description", required=True)
        elif name == "decision":
            cmd.add_argument("--choice", choices=("hold", "fund", "reject", "reverse"), required=True)
            cmd.add_argument("--hypothesis", required=True)
            cmd.add_argument("--evidence", required=True)
            cmd.add_argument("--reason", required=True)
        elif name in ("minutes", "intervention"):
            cmd.add_argument("--minutes", type=int, required=True)
            cmd.add_argument("--category", required=True)
            cmd.add_argument("--evidence")
            cmd.add_argument("--hourly-rate-cents", type=int)
        elif name == "freeze":
            cmd.add_argument("--reason", required=True)
            cmd.add_argument("--clear", action="store_true")
    return root


def run(args: argparse.Namespace) -> Any:
    ledger = Ledger(Path(args.data))
    if args.command == "observe-public":
        from .adapters import observe
        identifier = event_id(args.id)
        existing = next((r for r in ledger.read() if r["event_id"] == identifier), None)
        if existing:
            if existing["kind"] != "public_observation" or existing["data"]["source"] != args.url:
                raise LedgerError("observation id already used")
        data = existing["data"] if existing else observe(args.url, args.timeout, args.max_bytes)
        result = existing or ledger.append("public_observation", data, identifier)
        resource = {"name": "public observation wall time", "unit": "milliseconds",
                    "status": "unknown", "observation": identifier}
        if data.get("wall_time_ms") is not None:
            resource.update(units=data["wall_time_ms"], status="measured")
        ledger.append("resource", resource, identifier + "-resource")
        return result
    if args.command == "init":
        return ledger.initialize()
    if args.command in ("status", "public-read"):
        return ledger.public_read() if args.command == "public-read" else ledger.save_projection()
    if args.command == "verify":
        rows = ledger.read()
        projection = ledger.project(rows)
        return {"valid": True, "events": len(rows), "state": projection,
                "live_economic_success": False, "economic_gates": "UNMET_UNLESS_INDEPENDENT_LIVE_EVIDENCE"}
    kind = args.command
    data: dict[str, Any]
    if kind == "owner-seed-proposal":
        data = {"proposed_cents": args.cents, "received": False}
        kind = "owner_seed_proposal"
    elif kind == "resource":
        data = {"name": args.name, "stated_cents": args.stated_cents,
                "period_days": args.period_days, "status": args.status}
    elif kind == "liability":
        data = {"cents": args.cents, "status": "outstanding"}
    elif kind == "hypothesis":
        data = {"text": args.text, "downside": args.downside, "owner_minutes": args.owner_minutes}
    elif kind == "evidence":
        if not re.fullmatch(r"[0-9a-fA-F]{64}", args.sha256):
            raise LedgerError("evidence sha256 must be 64 hex characters")
        data = {"source": args.source, "sha256": args.sha256.lower(),
                "class": "unverified", "claimed_class": args.evidence_class,
                "description": args.description}
    elif kind == "decision":
        data = {"choice": args.choice, "hypothesis": args.hypothesis,
                "evidence": args.evidence, "reason": args.reason}
    elif kind in ("minutes", "intervention"):
        if args.minutes < 0:
            raise LedgerError("minutes must be non-negative")
        data = {"minutes": args.minutes, "category": args.category, "evidence": args.evidence}
        if args.hourly_rate_cents is not None:
            if args.hourly_rate_cents < 0:
                raise LedgerError("hourly rate must be non-negative")
            data["hourly_rate_cents"] = args.hourly_rate_cents
        kind = "minutes"
    elif kind == "freeze":
        data = {"frozen": not args.clear, "reason": args.reason}
    elif kind == "fund":
        _require_external_evidence(ledger, args.evidence)
        decision = _decision(ledger, args.hypothesis, ("fund",))
        state = ledger.project()
        if state["frozen"]:
            raise LedgerError("freeze blocks allocation")
        if args.cents <= 0 or args.cents > state["available_cents"]:
            raise LedgerError("allocation exceeds available cash")
        data = {"cents": args.cents, "hypothesis": args.hypothesis,
                "decision": decision["event_id"], "evidence": args.evidence}
        kind = "allocation_funded"
    elif kind == "reverse":
        _require_external_evidence(ledger, args.evidence)
        _decision(ledger, args.hypothesis, ("reverse",))
        allocations = [r for r in ledger.read() if r["event_id"] == args.allocation and
                       r["kind"] == "allocation_funded" and r["data"]["hypothesis"] == args.hypothesis]
        if not allocations:
            raise LedgerError("reversal must identify funded allocation for this hypothesis")
        spent = sum(r["data"]["cents"] for r in ledger.read()
                    if r["kind"] == "expense" and r["data"]["allocation"] == args.allocation)
        reversed_cents = sum(r["data"]["cents"] for r in ledger.read()
                             if r["kind"] == "allocation_reversed" and r["data"]["allocation"] == args.allocation)
        remaining = allocations[0]["data"]["cents"] - spent - reversed_cents
        if remaining <= 0:
            raise LedgerError("allocation has no remaining funds to reverse")
        data = {"cents": remaining, "allocation": args.allocation,
                "hypothesis": args.hypothesis, "evidence": args.evidence}
        kind = "allocation_reversed"
    elif kind == "expense":
        if args.cents <= 0:
            raise LedgerError("expense must be positive cents")
        if ledger.project()["frozen"]:
            raise LedgerError("freeze blocks new spending")
        allocation = [r for r in ledger.read() if r["event_id"] == args.allocation and r["kind"] == "allocation_funded"]
        if not allocation:
            raise LedgerError("expense must reference a funded allocation")
        spent = sum(r["data"]["cents"] for r in ledger.read()
                    if r["kind"] == "expense" and r["data"]["allocation"] == args.allocation)
        reversed_cents = sum(r["data"]["cents"] for r in ledger.read()
                             if r["kind"] == "allocation_reversed" and r["data"]["allocation"] == args.allocation)
        if args.cents > allocation[0]["data"]["cents"] - spent - reversed_cents:
            raise LedgerError("expense exceeds the allocation's reserved balance")
        decisions = [r for r in ledger.read() if r["kind"] == "decision" and
                     r["data"]["hypothesis"] == allocation[0]["data"]["hypothesis"]]
        if not decisions or decisions[-1]["event_id"] != args.decision or decisions[-1]["data"]["choice"] != "fund":
            raise LedgerError("expense requires latest funding decision id")
        data = {"cents": args.cents, "allocation": args.allocation, "decision": args.decision}
    elif kind == "revenue":
        if args.cents <= 0:
            raise LedgerError("revenue must be positive cents")
        _require_external_evidence(ledger, args.evidence)
        data = {"cents": args.cents, "source": "customer", "evidence": args.evidence,
                "evidence_class": "independent_external"}
        kind = "cash_received"
    else:
        raise LedgerError("unsupported command")
    return ledger.append(kind, data, event_id(args.id))


def _require_external_evidence(ledger: Ledger, evidence_id: str) -> None:
    raise LedgerError("verified settlement/evidence unavailable: no authenticated verifier configured")


def _decision(ledger: Ledger, hypothesis: str, choices: tuple[str, ...]) -> dict[str, Any]:
    decisions = [r for r in ledger.read() if r["kind"] == "decision" and
                 r["data"]["hypothesis"] == hypothesis and r["data"]["choice"] in choices]
    if not decisions:
        raise LedgerError(f"hypothesis requires a recorded {', '.join(choices)} decision")
    return decisions[-1]


def main() -> None:
    try:
        output(run(parser().parse_args()))
    except (LedgerError, OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        raise SystemExit(2) from exc


if __name__ == "__main__":
    main()
