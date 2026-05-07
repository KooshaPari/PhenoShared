#!/usr/bin/env python3
"""Nightly Conservation Invariant Checker

ADR-003 Phase 4: Nightly audit task.
Reads ledger entries from the events table (or a JSON dump) and verifies:
  1. Conservation invariant: sum(agent balances) <= reserve at every step
  2. Checksum chain: every entry's checksum links correctly
  3. Double-entry balance: every entry's debit == credit

Usage:
    python nightly_conservation_check.py --entries entries.json --reserve 10000 --agents '{"agent-1": 5000}'
    python nightly_conservation_check.py --db-url postgresql://... --check-id nightly-2026-05-05
    python nightly_conservation_check.py  # reads from VENTURE_LEDGER_ENTRIES env var JSON
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import logging
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

# Allow running as script from repo root or as module
_root = str(Path(__file__).parent.parent)
sys.path.insert(0, _root)


def _import_direct(module_path: Path):
    """Import a Python module directly from a file path, bypassing package __init__."""
    spec = importlib.util.spec_from_file_location(module_path.stem, module_path)
    if spec is None or spec.loader is None:
        raise ImportError(f"Cannot load spec for {module_path}")
    module = importlib.util.module_from_spec(spec)
    sys.modules[module_path.stem] = module
    spec.loader.exec_module(module)
    return module


# Import events first (no external deps), then audit.
_ledger_dir = _root + "/venture/ledger"
_events_mod = _import_direct(Path(_ledger_dir + "/events.py"))
# Pre-register events into sys.modules so audit.py's import of it succeeds.
sys.modules["venture.ledger.events"] = _events_mod
_audit_mod = _import_direct(Path(_ledger_dir + "/audit.py"))

NightlyInvariantCheck = _audit_mod.NightlyInvariantCheck
ReplayHarness = _audit_mod.ReplayHarness
run_nightly_conservation_check = _audit_mod.run_nightly_conservation_check

AccountingEntry = _events_mod.AccountingEntry
AuthorizationResult = _events_mod.AuthorizationResult
EntryDirection = _events_mod.EntryDirection
MoneyLedgerEntryV1 = _events_mod.MoneyLedgerEntryV1

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S",
)
logger = logging.getLogger("nightly_conservation_check")


# ---------------------------------------------------------------------
# CLI entry point
# ---------------------------------------------------------------------


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Nightly conservation invariant checker for Venture ledger.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument(
        "--entries",
        type=Path,
        default=None,
        help="Path to JSON file containing a list of ledger entries.",
    )
    parser.add_argument(
        "--reserve",
        type=int,
        required=True,
        help="Initial reserve balance in joules.",
    )
    parser.add_argument(
        "--agents",
        type=str,
        default="{}",
        help="JSON dict of agent ID -> initial balance in joules.",
    )
    parser.add_argument(
        "--check-id",
        type=str,
        default=None,
        help="Unique identifier for this check run.",
    )
    parser.add_argument(
        "--db-url",
        type=str,
        default=None,
        help="PostgreSQL connection URL (not yet implemented; use --entries).",
    )
    parser.add_argument(
        "--verbose",
        "-v",
        action="store_true",
        help="Enable verbose output.",
    )
    return parser.parse_args()


def _load_entries_from_file(path: Path) -> list[MoneyLedgerEntryV1]:
    """Load and deserialize ledger entries from a JSON file."""
    with open(path) as f:
        raw = json.load(f)

    if isinstance(raw, dict) and "entries" in raw:
        raw = raw["entries"]

    entries: list[MoneyLedgerEntryV1] = []
    for item in raw:
        accounting = [
            AccountingEntry(
                account=e["account"],
                direction=EntryDirection(e["direction"]),
                amount_joules=e["amount_joules"],
                category=e.get("category"),
            )
            for e in item.get("accounting_entries", [])
        ]
        entry = MoneyLedgerEntryV1(
            ledger_entry_id=item["ledger_entry_id"],
            trace_id=item.get("trace_id", "unknown"),
            accounting_entries=accounting,
            authorization_result=AuthorizationResult(
                item.get("authorization_result", "APPROVED")
            ),
            checksum=item.get("checksum"),
        )
        entries.append(entry)

    logger.info("Loaded %d entries from %s", len(entries), path)
    return entries


def _format_result(check: NightlyInvariantCheck) -> str:
    """Format the check result as a human-readable report."""
    lines = [
        f"=== Nightly Conservation Check: {check.check_id} ===",
        f"  Ran at:     {check.ran_at.isoformat()}",
        f"  Entries:    {check.entries_checked}",
        f"  Status:     {check.status}",
        f"  Conservation: {'PASS' if check.conservation_valid else 'FAIL'}",
        f"  Checksum chain: {'PASS' if check.checksum_chain_valid else 'FAIL'}",
        f"  Final reserve:  {check.final_reserve} J",
        f"  Final total agents: {check.final_total_agents} J",
    ]
    if check.violations:
        lines.append("  Violations:")
        for v in check.violations:
            lines.append(f"    - {v}")
    lines.append(f"  Message: {check.message}")
    return "\n".join(lines)


def main() -> int:
    args = _parse_args()

    if args.verbose:
        logging.getLogger().setLevel(logging.DEBUG)

    # Load entries
    if args.entries:
        entries = _load_entries_from_file(args.entries)
    elif entries_json := os.environ.get("VENTURE_LEDGER_ENTRIES"):
        raw = json.loads(entries_json)
        entries = [
            MoneyLedgerEntryV1.model_validate(e)
            for e in (raw.get("entries", raw) if isinstance(raw, dict) else raw)
        ]
        logger.info(
            "Loaded %d entries from VENTURE_LEDGER_ENTRIES env var", len(entries)
        )
    else:
        logger.error(
            "No entries source provided. Use --entries or VENTURE_LEDGER_ENTRIES."
        )
        return 1

    # Parse agent balances
    try:
        agent_balances = json.loads(args.agents)
    except json.JSONDecodeError as exc:
        logger.error("Invalid --agents JSON: %s", exc)
        return 1

    check_id = (
        args.check_id or f"nightly-{datetime.now(timezone.utc).strftime('%Y%m%d')}"
    )

    logger.info("Starting nightly conservation check %s", check_id)
    check = run_nightly_conservation_check(
        ledger_entries=entries,
        initial_reserve=args.reserve,
        initial_agent_balances=agent_balances,
        check_id=check_id,
    )

    print(_format_result(check))

    if check.status == "FAIL":
        logger.error("Nightly check FAILED: %d violations", len(check.violations))
        return 1
    elif check.status == "WARNING":
        logger.warning("Nightly check WARNING: %s", check.message)
        return 2
    else:
        logger.info("Nightly check PASSED")
        return 0


if __name__ == "__main__":
    sys.exit(main())
