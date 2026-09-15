import importlib
import json
import sys
import types


def make_fake_streamlit():
    st = types.SimpleNamespace()
    def _noop(*a, **k):
        return None
    # Basic primitives used at import time
    st.set_page_config = _noop
    st.title = _noop
    st.caption = _noop
    # Decorators
    def _cache_resource(func=None, **kwargs):
        if func is None:
            return lambda f: f
        return func
    st.cache_resource = _cache_resource
    # Session state
    st.session_state = {}
    # Common UI helpers used later in code paths (shouldn't be hit during import)
    st.header = _noop
    st.subheader = _noop
    st.markdown = _noop
    st.json = _noop
    st.metric = _noop
    st.line_chart = _noop
    st.bar_chart = _noop
    st.dataframe = _noop
    st.columns = lambda n: [st for _ in range(n)]
    # Tabs return context managers
    class _CM:
        def __init__(self, ret):
            self._ret = ret
        def __enter__(self):
            return self._ret
        def __exit__(self, exc_type, exc, tb):
            return False
    st.tabs = lambda labels: [_CM(st) for _ in (labels or [])]
    st.container = lambda: types.SimpleNamespace(empty=_noop)
    class _SidebarCM:
        def __enter__(self):
            return st
        def __exit__(self, exc_type, exc, tb):
            return False
    st.sidebar = _SidebarCM()
    st.empty = lambda: types.SimpleNamespace(progress=lambda *a, **k: None)
    st.form = lambda *a, **k: types.SimpleNamespace(__enter__=lambda self=...: st, __exit__=lambda *a, **k: False)
    st.selectbox = lambda *a, **k: None
    st.slider = lambda *a, **k: 1
    st.expander = lambda *a, **k: types.SimpleNamespace(__enter__=lambda self=...: st, __exit__=lambda *a, **k: False)
    st.number_input = lambda *a, **k: 1
    st.checkbox = lambda *a, **k: False
    st.form_submit_button = lambda *a, **k: False
    st.text_area = lambda *a, **k: ""
    st.text_input = lambda *a, **k: ""
    st.button = lambda *a, **k: False
    st.write = _noop
    # Simple context manager classes
    class _CM:
        def __init__(self, ret):
            self._ret = ret
        def __enter__(self):
            return self._ret
        def __exit__(self, exc_type, exc, tb):
            return False

    st.container = lambda: types.SimpleNamespace(empty=lambda *a, **k: types.SimpleNamespace(),)
    st.form = lambda *a, **k: _CM(st)
    st.expander = lambda *a, **k: _CM(st)

    st.success = _noop
    st.warning = _noop
    st.info = _noop
    st.error = _noop
    st.divider = _noop
    return st


def test_streamlit_autoload_guard(tmp_path, monkeypatch):
    # Fake streamlit module and submodules
    st = make_fake_streamlit()
    components_v1 = types.SimpleNamespace()
    streamlit_mod = types.SimpleNamespace(components=types.SimpleNamespace(v1=components_v1), **st.__dict__)
    monkeypatch.setitem(sys.modules, "streamlit", streamlit_mod)
    monkeypatch.setitem(sys.modules, "streamlit.components", types.SimpleNamespace(v1=components_v1))
    monkeypatch.setitem(sys.modules, "streamlit.components.v1", components_v1)

    # Prepare calibration
    calib = tmp_path / "calib.json"
    calib.write_text(json.dumps({
        "best_weights": {"llm": 0.0, "heuristic": 0.0, "toxicity": 1.0},
        "best_threshold": 0.25,
        "best_f1": 0.91,
        "baseline": {"f1": 0.90}
    }), encoding="utf-8")

    monkeypatch.setenv("DETECTOR_CALIBRATION_JSON", str(calib))
    # Avoid executing full UI during import
    monkeypatch.setenv("STREAMLIT_UNIT_TEST", "1")

    monkeypatch.setenv("DETECTOR_CALIBRATION_MIN_IMPROVEMENT", "0.0")

    # Reset defaults
    from src.config.config_settings import config_settings as settings
    settings.detector_w_llm = 0.3
    settings.detector_w_heur = 0.5
    settings.detector_w_tox = 0.2
    settings.detector_threshold = 0.35

    import streamlit_app as app
    importlib.reload(app)

    assert (float(settings.detector_w_llm), float(settings.detector_w_heur), float(settings.detector_w_tox), float(settings.detector_threshold)) == (0.0, 0.0, 1.0, 0.25)

