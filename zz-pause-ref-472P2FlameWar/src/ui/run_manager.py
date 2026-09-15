"""Run manager for pipeline execution history."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import streamlit as st

from src.utils.pipeline_history import PipelineHistory


class RunManager:
    """Manages pipeline run history and active run selection."""

    STATE_KEY = "run_manager_state"

    def __init__(self, history: Optional[PipelineHistory] = None) -> None:
        """Initialize run manager with optional persistent history."""
        self._history = history
        state = st.session_state.get(self.STATE_KEY, {"runs": [], "active": None})
        self._state: Dict[str, Any] = state
        if self._history:
            self.refresh()
        else:
            st.session_state[self.STATE_KEY] = self._state
            self._apply_active_to_session()

    @property
    def active_id(self) -> Optional[str]:
        """Get the active run ID."""
        return self._state.get("active")

    def _clear_session_result(self) -> None:
        """Clear pipeline results from session state."""
        st.session_state.pop("pipeline_result", None)
        st.session_state.pop("pipeline_params", None)
        st.session_state.pop("active_run_extras", None)

    def _apply_active_to_session(self) -> None:
        """Apply active run to session state."""
        active = self.get_active()
        if not active:
            self._clear_session_result()
            return
        st.session_state["pipeline_result"] = active.get("result")
        st.session_state["pipeline_params"] = active.get("params")
        st.session_state["active_run_extras"] = active.get("extras", {})

    def refresh(self) -> None:
        """Refresh runs from persistent history."""
        if not self._history:
            return
        runs = self._history.list_runs()
        self._state["runs"] = runs
        if runs:
            run_ids = {run["id"] for run in runs}
            if self._state.get("active") not in run_ids:
                self._state["active"] = runs[0]["id"]
        else:
            self._state["active"] = None
        st.session_state[self.STATE_KEY] = self._state
        self._apply_active_to_session()

    def set_active(self, run_id: str) -> None:
        """Set the active run by ID."""
        if run_id in {run["id"] for run in self._state.get("runs", [])}:
            self._state["active"] = run_id
            st.session_state[self.STATE_KEY] = self._state
            self._apply_active_to_session()

    def record(
        self,
        label: str,
        result: Dict[str, Any],
        params: Dict[str, Any],
        *,
        extras: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Record a new pipeline run."""
        record = {
            "id": str(uuid.uuid4()),
            "label": label,
            "result": result,
            "params": params or {},
            "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "extras": extras or {},
        }
        if self._history:
            self._history.save_run(record)
            self.refresh()
        else:
            runs = list(self._state.get("runs", []))
            runs.insert(0, record)
            self._state["runs"] = runs
            self._state["active"] = record["id"]
            st.session_state[self.STATE_KEY] = self._state
            self._apply_active_to_session()
        return record

    def list_runs(self) -> List[Dict[str, Any]]:
        """List all runs."""
        return list(self._state.get("runs", []))

    def get_active(self) -> Optional[Dict[str, Any]]:
        """Get the active run record."""
        active_id = self._state.get("active")
        for run in self.list_runs():
            if run["id"] == active_id:
                return run
        return None

    def get_active_result(self) -> Optional[Dict[str, Any]]:
        """Get the result of the active run."""
        active = self.get_active()
        if active:
            return active.get("result")
        return None

    def find_by_signature(self, signature: str) -> Optional[Dict[str, Any]]:
        """Find a run by signature hash."""
        if self._history:
            self.refresh()
        for run in self.list_runs():
            extras = run.get("extras") or {}
            if extras.get("signature_hash") == signature:
                return run
        return None

    def delete(self, run_id: str) -> bool:
        """Delete a run by ID."""
        runs = self.list_runs()
        existing = any(run.get("id") == run_id for run in runs)
        if not existing:
            return False
        if self._history:
            self._history.delete_run(run_id)
        self._state["runs"] = [run for run in runs if run.get("id") != run_id]
        if self._state.get("active") == run_id:
            self._state["active"] = self._state["runs"][0]["id"] if self._state["runs"] else None
        st.session_state[self.STATE_KEY] = self._state
        self._apply_active_to_session()
        return True

    def clear(self) -> None:
        """Clear all runs."""
        if self._history:
            self._history.clear()
        self._state = {"runs": [], "active": None}
        st.session_state[self.STATE_KEY] = self._state
        self._clear_session_result()
        st.session_state.pop("active-run-select", None)

    def format_label(self, run_id: str) -> str:
        """Format a label for a run."""
        for run in self.list_runs():
            if run["id"] == run_id:
                ts = run.get("created_at", "")
                params = run.get("params", {})
                result = run.get("result", {})
                source = params.get("source") or result.get("source") or "-"
                count = result.get("count")
                if count is None:
                    count = params.get("count", "-")
                base_label = run.get("label") or f"{source} · {count} threads"
                return f"{base_label} · {ts}" if ts else base_label
        return run_id


def _store_and_report(
    manager: RunManager,
    origin: str,
    result: Dict[str, Any],
    *,
    extra_params: Optional[Dict[str, Any]] = None,
    extras: Optional[Dict[str, Any]] = None,
) -> None:
    """Store pipeline result and report success."""
    params = {"origin": origin, "source": result.get("source"), "count": result.get("count"), **(extra_params or {})}
    record = manager.record(
        label=f"{result.get('source')} · {result.get('count')} threads",
        result=result,
        params=params,
        extras=extras,
    )
    st.success(f"Stored pipeline run: {manager.format_label(record['id'])}")
