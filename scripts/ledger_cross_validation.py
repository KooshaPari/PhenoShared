#!/usr/bin/env python3
"""Cross-Validation: CIV Reserve vs Venture Ledger

ADR-003 Phase 4: Cross-validation audit task.
Compares CIV economy.transfer.v1 events against Venture ledger entries to detect
discrepancies in reserve balances.

Usage:
    python ledger_cross_validation.py --civ civ_transfers.json --venture venture_entries.json
    python ledger_cross_validation.py --civ civ_transfers.json --venture venture_entries.json --reserve-account reserve/central
"""

from __future__ import annotations

import argparse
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

cross_validate_civ_vs_venture = _audit_mod.cross_validate_civ_vs_venture

AccountingEntry = _events_mod.AccountingEntry
AuthorizationResult = _events_mod.AuthorizationResult
EntryDirection = _events_mod.EntryDirection
MoneyLedgerEntryV1 = _events_mod.MoneyLedgerEntryV1

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S",
)
logger = logging.getLogger("cross_validation")


# ---------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------


def _load_civ_events(path: Path) -> list[dict]:
    """Load CIV transfer events from a JSON file.

    Expected format:
        [{"from_account": "...", "to_account": "...", "amount_joules": int, "trace_id": "..."}, ...]
    """
    with open(path) as f:
        raw = json.load(f)
    return raw if isinstance(raw, list) else raw.get("events", [])


def _load_venture_entries(path: Path) -> list[MoneyLedgerEntryV1]:
    """Load Venture ledger entries from a JSON file."""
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


def _format_result(result) -> str:
    """Format CrossValidationResult as a human-readable report."""
    lines = [
        "=== Cross-Validation: CIV Reserve vs Venture Ledger ===",
        f"  Status:           {'MATCH' if result.is_valid else 'DISCREPANCY'} ({result.matched_entries}/{result.matched_entries + len(result.unmatched_entries)} matched)",
        f"  CIV total:        {result.civ_total_transfer_joules} J",
        f"  Venture total:    {result.venture_total_spend_joules} J",
        f"  Discrepancy:      {result.discrepancy_joules} J",
    ]
    if result.unmatched_entries:
        lines.append("  Unmatched entries:")
        for eid in result.unmatched_entries:
            lines.append(f"    - {eid}")
    lines.append(f"  Message: {result.message}")
    return "\n".join(lines)


# ---------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Cross-validate CIV reserve changes against Venture ledger entries.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument(
        "--civ",
        type=Path,
        required=True,
        help="Path to JSON file of CIV economy.transfer.v1 events.",
    )
    parser.add_argument(
        "--venture",
        type=Path,
        required=True,
        help="Path to JSON file of Venture ledger entries.",
    )
    parser.add_argument(
        "--reserve-account",
        type=str,
        default="reserve/central",
        help="Venture reserve account path (default: reserve/central).",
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

    civ_events = _load_civ_events(args.civ)
    venture_entries = _load_venture_entries(args.venture)

    logger.info(
        "Loaded %d CIV events and %d Venture entries for cross-validation",
        len(civ_events),
        len(venture_entries),
    )

    result = cross_validate_civ_vs_venture(
        civ_transfer_events=civ_events,
        venture_entries=venture_entries,
        reserve_account=args.reserve_account,
    )

    print(_format_result(result))

    if result.is_valid:
        logger.info(
            "Cross-validation PASSED: %d matched, discrepancy=%d J",
            result.matched_entries,
            result.discrepancy_joules,
        )
        return 0
    else:
        logger.error(
            "Cross-validation FAILED: discrepancy=%d J, %d unmatched entries",
            result.discrepancy_joules,
            len(result.unmatched_entries),
        )
        return 1


if __name__ == "__main__":
    sys.exit(main())
