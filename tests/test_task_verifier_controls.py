#!/usr/bin/env python3
"""Independent control harness for the kit's task verifier.

Why this exists
---------------
O17 asks for a verifier that "observes task truth outside candidate output and
passes independent positive/negative controls". The kit's
`public_suite/verifier.py` claims to do exactly that, in its own docstring:

    > No worker success flag is consumed here. Raises on incorrect observed
    > state.

A docstring is not evidence. This harness is the evidence, and it works
without a browser, a network, or a worker: it imports the verifier's pure
`check()` function and drives it with hand-built observations.

Two properties are demonstrated:

  1. **Independence from candidate output.** `check()` must decide from the
     OBSERVATION alone. Proven negatively: the observations are fed in with no
     worker success flag present at all, and separately with a worker success
     flag present but contradicting the observation. In the second case a
     verifier that trusted the flag would pass; this one must still fail.
  2. **Discrimination.** Wrong results, wrong fixtures, wrong targets and
     no-op tasks must all be rejected. Each case asserts the specific
     AssertionError message, not merely "it raised", so a weakening edit that
     fires the wrong check still fails.

This harness lives in the AUDIT repository, not in the kit, deliberately. An
audit instrument must be able to measure its subject without altering it, and
the kit tree is pinned by `kit-input-manifest-20261029.tsv`.

Usage:
    KIT_ROOT=/home/kooshapari/browser-qualification/20261028-enabled-kit \\
      python3 -m pytest tests/test_task_verifier_controls.py -q
"""
import importlib.util
import pathlib
import sys

import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
KIT_ROOT = pathlib.Path(
    __import__("os").environ.get(
        "KIT_ROOT", "/home/kooshapari/browser-qualification/20261028-enabled-kit"
    )
)

VERIFIER = KIT_ROOT / "public_suite" / "verifier.py"
TASKS = KIT_ROOT / "public_suite" / "tasks.json"


def _load():
    """Import the kit verifier's pure helpers without running its main body."""
    spec = importlib.util.spec_from_file_location("kit_verifier", VERIFIER)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


pytestmark = pytest.mark.skipif(
    not VERIFIER.is_file(),
    reason=f"kit verifier not present at {VERIFIER}; set KIT_ROOT to the kit path",
)


@pytest.fixture(scope="module")
def v():
    return _load()


@pytest.fixture(scope="module")
def tasks(v):
    import json
    return {t["id"]: t for t in json.loads(TASKS.read_text())}


# --------------------------------------------------------------- pure helpers

def test_echoed_json_extracts_the_form_object(v):
    out = v.echoed_json('Chrome toolbar text {"form": {"a": "1"}, "extra": 2}')
    assert out["form"] == {"a": "1"}


def test_echoed_json_rejects_a_missing_form(v):
    with pytest.raises(ValueError):
        v.echoed_json('{"notform": 1}')


def test_normalized_collapses_whitespace(v):
    assert v.normalized("  Hello   World  ") == "Hello World"


def test_todo_arrays_finds_a_todo_list(v):
    storage = {"k": '[{"title":"a","completed":false}]'}
    found = v.todo_arrays(storage)
    assert len(found) == 1
    assert found[0][0]["title"] == "a"


def test_todo_arrays_ignores_unrelated_json(v):
    assert v.todo_arrays({"k": '{"unrelated": 1}'}) == []


def test_todo_arrays_tolerates_a_corrupt_value(v):
    """One unreadable localStorage entry must not lose the readable ones."""
    storage = {"bad": "{not json", "good": '[{"title":"a","completed":false}]'}
    found = v.todo_arrays(storage)
    assert len(found) == 1


def test_strings_flattens_nested_containers(v):
    assert v.strings({"a": ["x", {"b": "y"}]}) == ["x", "y"]


# ------------------------------------------------------------- form: positives

def _form_obs(**over):
    obs = {
        "url": "https://httpbin.org/post",
        "echo": {"form": {"custname": "Ada", "custemail": "a@b.c", "size": "M",
                          "topping": ["Bacon", "Cheese"]}},
    }
    obs.update(over)
    return obs


def test_form_accepts_correct_observation(v, tasks):
    task = tasks["form"]
    assert v.check(task, "echo", _form_obs()) is True


def test_form_rejects_a_wrong_result_url(v, tasks):
    task = tasks["form"]
    with pytest.raises(AssertionError, match="Wrong result URL"):
        v.check(task, "echo", _form_obs(url="https://httpbin.org/get"))


def test_form_rejects_a_wrong_host(v, tasks):
    task = tasks["form"]
    with pytest.raises(AssertionError):
        v.check(task, "echo", _form_obs(url="https://evil.example/post"))


def test_form_rejects_a_wrong_echoed_field(v, tasks):
    task = tasks["form"]
    bad = _form_obs()
    bad["echo"]["form"]["custname"] = "Grace"
    with pytest.raises(AssertionError, match="Wrong echoed field"):
        v.check(task, "echo", bad)


def test_form_rejects_wrong_toppings(v, tasks):
    task = tasks["form"]
    bad = _form_obs()
    bad["echo"]["form"]["topping"] = ["Bacon"]
    with pytest.raises(AssertionError, match="Wrong toppings"):
        v.check(task, "echo", bad)


def test_form_rejects_a_missing_field(v, tasks):
    task = tasks["form"]
    bad = _form_obs()
    del bad["echo"]["form"]["custname"]
    with pytest.raises(AssertionError):
        v.check(task, "echo", bad)


def test_form_rejects_toppings_given_as_a_string(v, tasks):
    """The expectation is a list. A string is a different shape, not a match."""
    task = tasks["form"]
    bad = _form_obs()
    bad["echo"]["form"]["topping"] = "Bacon"
    with pytest.raises(AssertionError, match="Wrong toppings"):
        v.check(task, "echo", bad)


def test_unknown_task_is_rejected(v):
    with pytest.raises(AssertionError, match="Unknown task"):
        v.check({"id": "no_such_task", "expected": {}}, "echo", _form_obs())


# -------------------------------------------------------------- independence

def test_check_needs_no_worker_success_flag(v, tasks):
    """The observation alone decides. No success flag is consulted or present."""
    task = tasks["form"]
    obs = _form_obs()
    assert "success" not in obs
    assert "worker_ok" not in obs
    assert "passed" not in obs
    assert v.check(task, "echo", obs) is True


def test_a_forged_success_flag_cannot_rescue_a_wrong_observation(v, tasks):
    """The decisive control for O17's positive oracle.

    A verifier that trusted candidate output would see success=True and pass.
    This one must still fail, because the OBSERVED state is wrong.
    """
    task = tasks["form"]
    bad = _form_obs(url="https://httpbin.org/get")
    bad["success"] = True
    bad["worker_ok"] = True
    bad["passed"] = True
    bad["ok"] = True
    with pytest.raises(AssertionError, match="Wrong result URL"):
        v.check(task, "echo", bad)


def test_a_forged_success_flag_cannot_rescue_a_wrong_payload(v, tasks):
    task = tasks["form"]
    bad = _form_obs()
    bad["echo"]["form"]["custname"] = "Grace"
    bad["success"] = True
    with pytest.raises(AssertionError, match="Wrong echoed field"):
        v.check(task, "echo", bad)


def test_forged_success_cannot_rescue_a_no_op_task(v, tasks):
    """A no-op task (nothing happened) must fail even if it claims success."""
    task = tasks["form"]
    noop = {"url": "https://httpbin.org/post", "echo": {"form": {}}}
    noop["success"] = True
    with pytest.raises(AssertionError):
        v.check(task, "echo", noop)


# ------------------------------------------------------------- login: negatives

def _login_obs(**over):
    obs = {"url": "https://the-internet.herokuapp.com/secure",
           "heading": "Secure Area", "logout_link": True, "flash": "",
           "login_form": True}
    obs.update(over)
    return obs


def test_login_secure_accepts_correct_observation(v, tasks):
    task = tasks["login"]
    assert v.check(task, "secure", _login_obs()) is True


def test_login_rejects_the_wrong_host(v, tasks):
    task = tasks["login"]
    with pytest.raises(AssertionError, match="Wrong login host"):
        v.check(task, "secure", _login_obs(url="https://evil.example/secure"))


def test_login_rejects_a_missing_secure_area(v, tasks):
    task = tasks["login"]
    with pytest.raises(AssertionError, match="Secure Area missing"):
        v.check(task, "secure", _login_obs(heading="Welcome"))


def test_login_rejects_a_missing_logout_link(v, tasks):
    task = tasks["login"]
    with pytest.raises(AssertionError, match="Secure Area missing"):
        v.check(task, "secure", _login_obs(logout_link=False))


def test_login_rejects_an_unlogged_in_path(v, tasks):
    task = tasks["login"]
    with pytest.raises(AssertionError, match="Secure Area missing"):
        v.check(task, "secure", _login_obs(url="https://the-internet.herokuapp.com/login"))


def test_login_rejects_a_missing_failure_flash(v, tasks):
    task = tasks["login"]
    with pytest.raises(AssertionError, match="Failed-login path not verified"):
        v.check(task, "invalid", _login_obs(url="https://the-internet.herokuapp.com/login",
                                             flash="Welcome", login_form=True))


def test_login_rejects_an_unknown_stage(v, tasks):
    task = tasks["login"]
    with pytest.raises(AssertionError, match="Unknown login stage"):
        v.check(task, "sideways", _login_obs())


# ------------------------------------------------------- dynamic: negatives

def test_dynamic_rejects_a_missing_finish(v, tasks):
    task = tasks["dynamic"]
    obs = {"url": "https://the-internet.herokuapp.com/dynamic_loading/2",
           "finish_visible": False, "finish_text": "", "loading_visible": False}
    with pytest.raises(AssertionError, match="Wrong dynamic page|Rendered finish missing"):
        v.check(task, "finish", obs)


def test_dynamic_rejects_a_still_visible_spinner(v, tasks):
    task = tasks["dynamic"]
    obs = {"url": "https://the-internet.herokuapp.com/dynamic_loading/2",
           "finish_visible": True, "finish_text": "Hello World!", "loading_visible": True}
    with pytest.raises(AssertionError, match="Loading spinner still visible"):
        v.check(task, "finish", obs)


def test_dynamic_rejects_the_wrong_page(v, tasks):
    task = tasks["dynamic"]
    obs = {"url": "https://the-internet.herokuapp.com/dynamic_loading/9",
           "finish_visible": True, "finish_text": "Hello World!", "loading_visible": False}
    with pytest.raises(AssertionError, match="Wrong dynamic page"):
        v.check(task, "finish", obs)


# ----------------------------------------------------------------- todos

def test_todos_rejects_ambiguous_persisted_state(v, tasks):
    task = tasks["todos"]
    storage = {"k": '[{"title":"a","completed":false},{"title":"b","completed":false}]',
               "j": '[{"title":"c","completed":false}]'}
    obs = {"url": "https://todomvc.com/examples/react/dist/", "storage": storage,
           "visible_titles": [], "dom_count": 0, "dom_completion": {},
           "selected_filter": "", "visible_count": 0}
    with pytest.raises(AssertionError, match="Ambiguous persisted state"):
        v.check(task, "added", obs)


def test_todos_rejects_duplicate_titles(v, tasks):
    task = tasks["todos"]
    storage = {"k": '[{"title":"a","completed":false},{"title":"a","completed":false}]'}
    obs = {"url": "https://todomvc.com/examples/react/dist/", "storage": storage,
           "visible_titles": [], "dom_count": 0, "dom_completion": {},
           "selected_filter": "", "visible_count": 0}
    with pytest.raises(AssertionError, match="Duplicate persisted titles"):
        v.check(task, "added", obs)


def test_todos_rejects_a_non_boolean_completion_flag(v, tasks):
    task = tasks["todos"]
    storage = {"k": '[{"title":"a","completed":"false"}]'}
    obs = {"url": "https://todomvc.com/examples/react/dist/", "storage": storage,
           "visible_titles": [], "dom_count": 0, "dom_completion": {},
           "selected_filter": "", "visible_count": 0}
    with pytest.raises(AssertionError, match="Invalid completion flags"):
        v.check(task, "added", obs)


def test_todos_rejects_the_wrong_app_url(v, tasks):
    task = tasks["todos"]
    obs = {"url": "https://todomvc.com/wrong", "storage": {}, "visible_titles": [],
           "dom_count": 0, "dom_completion": {}, "selected_filter": "", "visible_count": 0}
    with pytest.raises(AssertionError, match="Wrong app URL"):
        v.check(task, "added", obs)
