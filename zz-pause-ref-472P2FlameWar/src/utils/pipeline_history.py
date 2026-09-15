"""Persistent pipeline history storage backed by sqlitedict."""

from __future__ import annotations

import os
import threading
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlitedict import SqliteDict


class PipelineHistory:
    """Simple persistence layer for pipeline runs using sqlitedict."""

    def __init__(self, db_path: str) -> None:
        self.db_path = db_path
        os.makedirs(os.path.dirname(os.path.abspath(db_path)) or ".", exist_ok=True)
        self._lock = threading.Lock()
        self._store = SqliteDict(self.db_path, autocommit=True)

    def list_runs(self) -> List[Dict[str, Any]]:
        runs: List[Dict[str, Any]] = []
        with self._lock:
            items = list(self._store.items())
        for run_id, payload in sorted(items, key=lambda item: item[1].get("stored_at", 0), reverse=True):
            runs.append(
                {
                    "id": run_id,
                    "label": payload.get("label"),
                    "params": payload.get("params", {}),
                    "result": payload.get("result", {}),
                    "extras": payload.get("extras", {}),
                    "created_at": payload.get("created_at"),
                }
            )
        return runs

    def get_run(self, run_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            payload = self._store.get(run_id)
        if not payload:
            return None
        return {
            "id": run_id,
            "label": payload.get("label"),
            "params": payload.get("params", {}),
            "result": payload.get("result", {}),
            "extras": payload.get("extras", {}),
            "created_at": payload.get("created_at"),
        }

    def save_run(self, record: Dict[str, Any]) -> None:
        run_id = record.get("id")
        if not run_id:
            raise ValueError("Record must include an 'id' field.")
        payload = dict(record)
        payload.setdefault("params", {})
        payload.setdefault("result", {})
        payload.setdefault("extras", {})
        payload["created_at"] = payload.get("created_at") or datetime.now(timezone.utc).isoformat(timespec="seconds")
        payload["stored_at"] = datetime.now(timezone.utc).timestamp()
        with self._lock:
            self._store[run_id] = payload

    def delete_run(self, run_id: str) -> None:
        with self._lock:
            try:
                del self._store[run_id]
            except KeyError:
                pass

    def clear(self) -> None:
        with self._lock:
            self._store.clear()

    def close(self) -> None:
        with self._lock:
            self._store.close()
