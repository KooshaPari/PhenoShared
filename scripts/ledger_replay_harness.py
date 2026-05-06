#!/usr/bin/env python3
"""Ledger Replay Harness CLI

ADR-003 Phase 4: Replay harness for ledger entry order.
Replays all ledger entries in sequence and verifies the checksum chain
and conservation invariant at every step.

Usage:
    python ledger_replay_harness.py --entries entries.json --reserve 10000 --agents '{"agent-1": 0}'
    python ledger_replay_harness.py --entries entries.json --verify-only
"""

from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import logging
import sys
from pathlib import Path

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


_ledger_dir = _root + "/venture/ledger"
_events_mod = _import_direct(Path(_ledger_dir + "/events.py"))
sys.modules["venture.ledger.events"] = _events_mod
_audit_mod = _import_direct(Path(_ledger_dir + "/audit.py"))

ReplayHarness = _audit_mod.ReplayHarness

AccountingEntry = _events_mod.AccountingEntry
AuthorizationResult = _events_mod.AuthorizationResult
EntryDirection = _events_mod.EntryDirection
MoneyLedgerEntryV1 = _events_mod.MoneyLedgerEntryV1

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S",
)
logger = logging.getLogger("replay_harness")


# ---------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------


def _compute_checksum(entry: MoneyLedgerEntryV1) -> str:
    """Compute BLAKE2s checksum (matches LedgerService._compute_checksum)."""
    canonical = entry.model_dump_json(exclude={"checksum"})
    return hashlib.blake2s(canonical.encode(), digest_size=32).hexdigest()


def _load_entries(path: Path) -> list[MoneyLedgerEntryV1]:
    """Load ledger entries from a JSON file."""
    with open(path) as f:
        raw = json.load(f)
    items = raw if isinstance(raw, list) else raw.get("entries", [])

    entries: list[MoneyLedgerEntryV1] = []
    for item in items:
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
    return entries


def _entry_to_dict(entry: MoneyLedgerEntryV1) -> dict:
    """Serialize a MoneyLedgerEntryV1 to a JSON-serializable dict."""
    return {
        "ledger_entry_id": entry.ledger_entry_id,
        "trace_id": entry.trace_id,
        "accounting_entries": [
            {
                "account": e.account,
                "direction": e.direction.value,
                "amount_joules": e.amount_joules,
                "category": e.category.value if e.category else None,
            }
            for e in entry.accounting_entries
        ],
        "authorization_result": entry.authorization_result.value,
        "checksum": entry.checksum,
    }


# ---------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Replay harness for Venture ledger entries.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument(
        "--entries",
        type=Path,
        required=True,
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
        "--verify-only",
        action="store_true",
        help="Run full validation and exit with non-zero on failure.",
    )
    parser.add_argument(
        "--verbose",
        "-v",
        action="store_true",
        help="Enable verbose output.",
    )
    return parser.parse_args()


def main() -> int:
    args = _parse_args()

    if args.verbose:
        logging.getLogger().setLevel(logging.DEBUG)

    try:
        agent_balances = json.loads(args.agents)
    except json.JSONDecodeError as exc:
        logger.error("Invalid --agents JSON: %s", exc)
        return 1

    entries = _load_entries(args.entries)
    if not entries:
        logger.warning("No entries loaded from %s", args.entries)
        return 0

    logger.info("Loaded %d entries from %s", len(entries), args.entries)

    harness = ReplayHarness()
    for entry in entries:
        harness.ingest(entry)

    all_valid = True
    failures = 0

    print(f"\n{'=' * 70}")
    print(f"  Ledger Replay: {len(entries)} entries")
    print(f"  Initial reserve: {args.reserve} J  |  Agents: {agent_balances}")
    print(f"{'=' * 70}")

    for replay_entry, valid, message in harness.replay_with_validation(
        initial_reserve=args.reserve,
        initial_agent_balances=agent_balances,
    ):
        status_icon = "PASS" if valid else "FAIL"
        print(f"  [{replay_entry.sequence:04d}] {status_icon}: {message}")
        if not valid:
            all_valid = False
            failures += 1

    print(f"{'=' * 70}")

    if args.verify_only:
        if all_valid:
            logger.info("All %d entries passed validation.", len(entries))
            return 0
        else:
            logger.error(
                "Replay verification failed: %d/%d entries invalid.",
                failures,
                len(entries),
            )
            return 1

    # Default: print summary
    if all_valid:
        print(f"\n  Replay complete: ALL {len(entries)} entries VALID.")
        return 0
    else:
        print(f"\n  Replay complete: {failures}/{len(entries)} entries FAILED.")
        return 1


if __name__ == "__main__":
    sys.exit(main())
