"""Tests page for system validation."""
from __future__ import annotations

from typing import Dict, List

import subprocess

import streamlit as st



def _render_tests() -> None:
    st.header("Automated Tests")
    st.markdown("Select focused test clusters or run the entire suite.")

    TEST_GROUPS: Dict[str, List[str]] = {
        "Pipeline": ["tests/test_pipeline.py", "tests/test_pipeline_orchestrator.py"],
        "API": ["tests/test_api_endpoints.py", "tests/test_health.py", "tests/test_health_details.py"],
        "Detection": [
            "tests/test_detect.py",
            "tests/test_detection_heuristics.py",
            "tests/test_detection_llm.py",
        ],
        "Data": ["tests/test_data_adapters.py"],
    }

    selected_groups = st.multiselect("Test groups", options=list(TEST_GROUPS.keys()), default=["Pipeline"])
    if st.button("Run pytest"):
        files: List[str] = []
        for group in selected_groups:
            files.extend(TEST_GROUPS[group])
        cmd = ["pytest", "-q", *files] if files else ["pytest", "-q"]
        st.write({"command": " ".join(cmd)})
        try:
            with st.spinner("Running tests. This may take a moment..."):
                completed = subprocess.run(cmd, capture_output=True, text=True, check=False)
        except Exception as exc:  # pragma: no cover - interactive
            st.error(f"Failed to execute pytest: {exc}")
        else:
            st.success(f"Pytest finished with exit code {completed.returncode}")
            if completed.stdout:
                st.markdown("**stdout**")
                st.code(completed.stdout)
            if completed.stderr:
                st.markdown("**stderr**")
                st.code(completed.stderr)

