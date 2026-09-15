"""UI pages for Streamlit dashboard."""
from src.ui.pages.config import _render_config
from src.ui.pages.system import _render_system
from src.ui.pages.tests import _render_tests

__all__ = [
    "_render_config",
    "_render_system",
    "_render_tests",
]
