"""Step-by-step pipeline state management for Streamlit."""
from __future__ import annotations

from typing import Dict, Any, List, Optional
from datetime import datetime, timezone

try:
    import streamlit as st
except ImportError:
    st = None  # type: ignore


class PipelineStepState:
    """
    Manage step-by-step pipeline state in Streamlit session.

    Tracks:
    - Current result for each step
    - History of all runs per step
    - Configuration used for each run
    - Dependencies between steps
    """

    STEP_ORDER = ["detection", "emotion", "mediation", "evaluation"]

    STEP_DEPENDENCIES = {
        "detection": [],
        "emotion": ["detection"],
        "mediation": ["detection"],
        "evaluation": ["mediation"]
    }

    def __init__(self):
        if st and "pipeline_steps" not in st.session_state:
            st.session_state["pipeline_steps"] = {}

    def get_thread_state(self, thread_id: str) -> Dict[str, Any]:
        """Get state for a specific thread."""
        if not st:
            return {}
        return st.session_state.get("pipeline_steps", {}).get(thread_id, {})

    def initialize_thread(self, thread_id: str, thread_data: Dict[str, Any]):
        """Initialize state for a new thread."""
        if not st:
            return

        if thread_id not in st.session_state["pipeline_steps"]:
            st.session_state["pipeline_steps"][thread_id] = {
                "thread": thread_data,
                "steps": {},
                "current_step": None,
                "created_at": datetime.now(timezone.utc).isoformat()
            }

    def set_step_result(
        self,
        thread_id: str,
        step_name: str,
        result: Dict[str, Any],
        config: Dict[str, Any]
    ):
        """Store result for a pipeline step."""
        if not st:
            return

        self.initialize_thread(thread_id, {})

        thread_state = st.session_state["pipeline_steps"][thread_id]

        if step_name not in thread_state["steps"]:
            thread_state["steps"][step_name] = {"runs": [], "current": None}

        # Add to run history
        run_entry = {
            "result": result,
            "config": config,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "run_id": len(thread_state["steps"][step_name]["runs"]) + 1
        }

        thread_state["steps"][step_name]["runs"].append(run_entry)

        # Set as current
        thread_state["steps"][step_name]["current"] = result
        thread_state["current_step"] = step_name

    def get_step_result(self, thread_id: str, step_name: str) -> Optional[Dict[str, Any]]:
        """Get current result for a step."""
        thread_state = self.get_thread_state(thread_id)
        step_data = thread_state.get("steps", {}).get(step_name, {})
        return step_data.get("current")

    def get_step_history(self, thread_id: str, step_name: str) -> List[Dict[str, Any]]:
        """Get all runs for a step."""
        thread_state = self.get_thread_state(thread_id)
        step_data = thread_state.get("steps", {}).get(step_name, {})
        return step_data.get("runs", [])

    def can_run_step(self, thread_id: str, step_name: str) -> tuple[bool, str]:
        """Check if step can run (dependencies satisfied)."""
        if step_name not in self.STEP_DEPENDENCIES:
            return False, f"Unknown step: {step_name}"

        for dep in self.STEP_DEPENDENCIES[step_name]:
            if not self.get_step_result(thread_id, dep):
                return False, f"Run {dep} first"

        return True, "Ready"

    def get_step_status(self, thread_id: str, step_name: str) -> str:
        """Get status of a step (not_run, ready, complete)."""
        result = self.get_step_result(thread_id, step_name)
        if result:
            return "complete"

        can_run, _ = self.can_run_step(thread_id, step_name)
        if can_run:
            return "ready"

        return "blocked"

    def clear_downstream_steps(self, thread_id: str, step_name: str):
        """
        Clear steps that depend on this step (when re-running).

        Example: Re-running detection clears emotion, mediation, evaluation
        """
        if not st:
            return

        thread_state = self.get_thread_state(thread_id)
        if not thread_state:
            return

        # Find all steps that transitively depend on this step
        to_clear = set()

        def find_dependents(step):
            for other_step, deps in self.STEP_DEPENDENCIES.items():
                if step in deps:
                    to_clear.add(other_step)
                    find_dependents(other_step)

        find_dependents(step_name)

        # Clear them
        for step_to_clear in to_clear:
            if step_to_clear in thread_state.get("steps", {}):
                thread_state["steps"][step_to_clear]["current"] = None

    def get_all_threads(self) -> List[str]:
        """Get list of all thread IDs with state."""
        if not st:
            return []
        return list(st.session_state.get("pipeline_steps", {}).keys())
