"""Durable append-only evidence ledger for economic-organism-000."""

from __future__ import annotations

import fcntl
import hashlib
import json
import os
import tempfile
import time
from pathlib import Path
from typing import Any

from .projector import project_context

GENESIS = "0" * 64


class LedgerError(ValueError):
    pass


def canonical(value: Any) -> bytes:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()


def digest(value: Any) -> str:
    return hashlib.sha256(canonical(value)).hexdigest()


class Ledger:
    def __init__(self, root: str | Path):
        self.root = Path(root)
        self.root.mkdir(parents=True, exist_ok=True)
        self.path = self.root / "ledger.jsonl"
        self.lock_path = self.root / ".ledger.lock"
        self.projection_path = self.root / "restart.json"

    def read(self) -> list[dict[str, Any]]:
        if not self.path.exists():
            return []
        rows = []
        previous = GENESIS
        seen = set()
        with self.path.open("rb") as stream:
            for number, line in enumerate(stream, 1):
                try:
                    row = json.loads(line)
                    body = {k: v for k, v in row.items() if k not in ("hash", "prev_hash")}
                    if row["prev_hash"] != previous or row["hash"] != digest({"prev_hash": previous, **body}):
                        raise LedgerError(f"ledger hash chain invalid at line {number}")
                    if row["event_id"] in seen:
                        raise LedgerError(f"duplicate event id at line {number}")
                except (json.JSONDecodeError, KeyError, TypeError) as exc:
                    raise LedgerError(f"invalid ledger line {number}: {exc}") from exc
                rows.append(row)
                previous = row["hash"]
                seen.add(row["event_id"])
        return rows

    def append(self, kind: str, data: dict[str, Any], event_id: str) -> dict[str, Any]:
        if not kind or not event_id:
            raise LedgerError("kind and event id are required")
        with self.lock_path.open("a+b") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            rows = self.read()
            for row in rows:
                if row["event_id"] == event_id:
                    if row["kind"] == kind and row["data"] == data:
                        return row
                    raise LedgerError("event id already used with different content")
            if kind != "initialized" and not any(r["kind"] == "initialized" for r in rows):
                raise LedgerError("initialize ledger before recording events")
            self.validate(kind, data, rows)
            previous = rows[-1]["hash"] if rows else GENESIS
            body = {"event_id": event_id, "kind": kind, "data": data, "time_ns": time.time_ns()}
            row = {"prev_hash": previous, **body}
            row["hash"] = digest({"prev_hash": previous, **body})
            self.project(rows + [row])
            fd = os.open(self.path, os.O_CREAT | os.O_WRONLY | os.O_APPEND, 0o600)
            try:
                payload = canonical(row) + b"\n"
                original_size = os.fstat(fd).st_size
                offset = 0
                try:
                    while offset < len(payload):
                        written = os.write(fd, payload[offset:])
                        if written <= 0:
                            raise OSError("ledger append made no progress")
                        offset += written
                    os.fsync(fd)
                except OSError:
                    os.ftruncate(fd, original_size)
                    os.fsync(fd)
                    raise
            finally:
                os.close(fd)
            self.project(rows + [row])
            return row

    def validate(self, kind: str, data: dict[str, Any], rows: list[dict[str, Any]]) -> None:
        allowed = {"public_observation", "initialized", "owner_seed_proposal", "resource", "liability",
                   "liability_settled", "hypothesis", "evidence", "decision", "owner_minutes",
                   "minutes", "freeze", "allocation_funded", "allocation_reversed",
                   "expense", "cash_received"}
        if kind not in allowed or not isinstance(data, dict):
            raise LedgerError("unsupported event kind or data")
        schemas = {
            "initialized": {"currency": str, "initial_cash_cents": int, "proposed_owner_seed_cents": int,
                            "seed_received": bool, "owner_stated_ai_subsidy_cents_per_30d": int,
                            "resilient_target_cents_per_30d": int},
            "owner_seed_proposal": {"proposed_cents": int, "received": bool},
            "resource": {"name": str, "status": str},
            "liability": {"cents": int, "status": str},
            "hypothesis": {"text": str, "downside": str, "owner_minutes": int},
            "evidence": {"source": str, "sha256": str, "class": str, "description": str},
            "decision": {"choice": str, "hypothesis": str, "evidence": str, "reason": str},
            "minutes": {"minutes": int, "category": str},
            "owner_minutes": {"minutes": int, "category": str},
            "freeze": {"frozen": bool, "reason": str},
            "allocation_funded": {"cents": int, "hypothesis": str, "decision": str, "evidence": str},
            "allocation_reversed": {"cents": int, "allocation": str, "hypothesis": str, "evidence": str},
            "expense": {"cents": int, "allocation": str},
            "public_observation": {"source": str, "final_url": str, "http_status": int,
                                   "observed_at": str, "sha256": str, "bytes_observed": int,
                                   "truncated": bool, "hash_scope": str, "class": str,
                                   "wall_time_ms": int},
        }
        if kind == "liability_settled":
            raise LedgerError("liability settlement disabled: trusted obligation importer absent")
        for field, field_type in schemas.get(kind, {}).items():
            if type(data.get(field)) is not field_type:
                raise LedgerError(f"{kind} requires typed {field}")
            if field_type is str and not data[field]:
                raise LedgerError(f"{field} cannot be empty")
        optional = {
            "resource": {"stated_cents", "period_days", "units", "unit", "marginal_cost_cents",
                         "observation", "owner_minutes", "cost_status"},
            "evidence": {"claimed_class"},
            "expense": {"decision"},
            "public_observation": {"partial_error", "test_only"},
            "minutes": {"evidence", "hourly_rate_cents", "started_at", "ended_at"},
            "owner_minutes": {"evidence", "hourly_rate_cents", "started_at", "ended_at"},
        }
        known_fields = set(schemas.get(kind, {})) | optional.get(kind, set())
        if kind in schemas and set(data) - known_fields:
            raise LedgerError("unexpected event fields")
        if kind == "public_observation":
            if data.get("test_only") is not False:
                raise LedgerError("fixture observations cannot enter operational ledger")
            if data.get("partial_error") is not None and type(data["partial_error"]) is not str:
                raise LedgerError("partial_error must be null or a string")
            if data["class"] != "unverified":
                raise LedgerError("public observations cannot establish verified economics")
        if kind == "freeze" and not data["frozen"]:
            raise LedgerError("owner thaw authority is not configured")
        if kind == "decision" and data["choice"] not in ("hold", "fund", "reject", "reverse"):
            raise LedgerError("unsupported decision")
        for key in ("cents", "proposed_cents", "stated_cents", "minutes", "owner_minutes"):
            if key in data and (type(data[key]) is not int or data[key] < 0):
                raise LedgerError(f"{key} must be a non-negative integer")
        economic = {"liability", "liability_settled", "allocation_funded",
                    "allocation_reversed", "expense", "cash_received"}
        if kind in economic and (type(data.get("cents")) is not int or data["cents"] <= 0):
            raise LedgerError("economic cents must be a positive integer")
        if kind == "cash_received":
            raise LedgerError("cash settlement disabled: no authenticated verifier configured")
        if kind == "evidence" and data.get("class") == "independent_external":
            raise LedgerError("agent evidence labels cannot establish independent verification")
        state = self.project(rows)
        if kind == "freeze" and type(data.get("frozen")) is not bool:
            raise LedgerError("freeze requires a boolean")
        if kind in ("allocation_funded", "expense") and state["frozen"]:
            raise LedgerError("freeze blocks new commitments")
        if kind == "allocation_funded":
            decisions = [r for r in rows if r["kind"] == "decision" and
                         r["data"].get("hypothesis") == data.get("hypothesis")]
            if not decisions or decisions[-1]["data"].get("choice") != "fund":
                raise LedgerError("latest decision must authorize funding")
            if data.get("decision") != decisions[-1]["event_id"]:
                raise LedgerError("funding must reference latest decision id")
            if data["cents"] > state["available_cents"]:
                raise LedgerError("allocation exceeds available cash")
        if kind in ("expense", "allocation_reversed"):
            allocations = [r for r in rows if r["kind"] == "allocation_funded" and
                           r["event_id"] == data.get("allocation")]
            if not allocations:
                raise LedgerError("event must reference a funded allocation")
            allocation = allocations[0]
            spent = sum(r["data"]["cents"] for r in rows
                        if r["kind"] in ("expense", "allocation_reversed") and
                        r["data"].get("allocation") == allocation["event_id"])
            if data["cents"] > allocation["data"]["cents"] - spent:
                raise LedgerError("event exceeds remaining allocation")
            decisions = [r for r in rows if r["kind"] == "decision" and
                         r["data"].get("hypothesis") == allocation["data"].get("hypothesis")]
            expected = "fund" if kind == "expense" else "reverse"
            if not decisions or decisions[-1]["data"].get("choice") != expected:
                raise LedgerError(f"latest decision must authorize {expected}")
            if kind == "expense" and "decision" in data:
                if type(data["decision"]) is not str or data["decision"] != decisions[-1]["event_id"]:
                    raise LedgerError("expense must reference latest funding decision")
            if kind == "expense" and data["cents"] > state["cash_cents"]:
                raise LedgerError("expense exceeds recorded cash")
        if kind == "liability_settled" and data["cents"] > state["liabilities_cents"]:
            raise LedgerError("settlement exceeds liabilities")

    def project(self, rows: list[dict[str, Any]] | None = None) -> dict[str, Any]:
        rows = self.read() if rows is None else rows
        cash = 0
        revenue = 0
        owner_capital = 0
        liabilities = 0
        owner_minutes = 0
        frozen = False
        reserved = 0
        for row in rows:
            data = row["data"]
            kind = row["kind"]
            if kind == "cash_received":
                cash += data["cents"]
                if data["source"] == "owner":
                    owner_capital += data["cents"]
                if data["source"] == "customer" and data.get("evidence_class") == "independent_external":
                    revenue += data["cents"]
            elif kind == "expense":
                cash -= data["cents"]
                reserved -= data["cents"]
            elif kind == "allocation_funded":
                reserved += data["cents"]
            elif kind == "allocation_reversed":
                reserved -= data["cents"]
            elif kind == "liability":
                liabilities += data["cents"]
            elif kind == "liability_settled":
                liabilities -= data["cents"]
            elif kind in ("owner_minutes", "minutes"):
                owner_minutes += data["minutes"]
            elif kind == "freeze":
                frozen = data["frozen"]
        return {"cash_cents": cash, "available_cents": cash - reserved,
                "reserved_cents": reserved, "received_owner_capital_cents": owner_capital,
                "verified_external_revenue_cents": revenue, "liabilities_cents": liabilities,
                "owner_minutes": owner_minutes, "frozen": frozen,
                "projection_version": 1, "authority_source": "ledger.jsonl",
                "last_hash": rows[-1]["hash"] if rows else GENESIS,
                "event_count": len(rows), "next_safe_action": "hold" if frozen else "local-read-only",
                "context": project_context(rows)}

    def save_projection(self) -> dict[str, Any]:
        with self.lock_path.open("a+b") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            return self._save_projection_locked()

    def _save_projection_locked(self) -> dict[str, Any]:
        value = self.project()
        fd, temp_name = tempfile.mkstemp(dir=self.root, prefix=".restart-")
        try:
            with os.fdopen(fd, "wb") as stream:
                stream.write(canonical(value) + b"\n")
                stream.flush()
                os.fsync(stream.fileno())
            os.replace(temp_name, self.projection_path)
            dir_fd = os.open(self.root, os.O_RDONLY)
            try:
                os.fsync(dir_fd)
            finally:
                os.close(dir_fd)
        finally:
            if os.path.exists(temp_name):
                os.unlink(temp_name)
        return value

    def initialize(self) -> dict[str, Any]:
        if not any(row["kind"] == "initialized" for row in self.read()):
            self.append("initialized", {"currency": "USD", "initial_cash_cents": 0,
                         "proposed_owner_seed_cents": 5000, "seed_received": False,
                         "owner_stated_ai_subsidy_cents_per_30d": 38000,
                         "resilient_target_cents_per_30d": 60000}, "initialize-v1")
        return self.save_projection()

    def public_read(self) -> dict[str, Any]:
        state = self.project()
        return {key: state[key] for key in ("cash_cents", "verified_external_revenue_cents",
                "liabilities_cents", "owner_minutes", "frozen", "event_count", "next_safe_action")}
