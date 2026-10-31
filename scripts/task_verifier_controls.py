#!/usr/bin/env python3
"""Independent control harness for the kit's task verifier — no test framework required.

Why this is a standalone script and not only a pytest file
----------------------------------------------------------
The kit's virtualenv is pinned by `kit-input-manifest-20261029.tsv`. Installing
pytest into it would change the pinned tree and break the manifest MATCH — the
audit instrument would damage the subject it measures. The kit's own venv also
has no pytest, and the host's system python does not either.

So the controls must be runnable with nothing but the kit's own interpreter.
This module therefore has zero third-party dependencies: it uses only the
standard library and the kit's `public_suite/verifier.py`.

Run it on the host that has the kit:
    KIT_ROOT=/home/kooshapari/browser-qualification/20261028-enabled-kit \\
      python3 scripts/task_verifier_controls.py

Or under pytest (tests/test_task_verifier_controls.py wraps every case).

What it proves
--------------
1. **Independence from candidate output.** The kit verifier's `check()` must
   decide from the OBSERVATION alone. Proven negatively: observations carrying a
   forged success flag (`success`, `worker_ok`, `passed`, `ok` all True) against
   a WRONG observed state must still be rejected. A verifier that trusted
   candidate output would pass those; this one must not.

2. **Discrimination.** Wrong result, wrong fixture, wrong account, wrong
   target and a no-op task are all rejected, each with its specific message so
   a weakening edit that fires the wrong check still fails.

Exit code 0 when every control behaves as required, 1 otherwise.
"""
import importlib.util
import json
import os
import pathlib
import sys
import traceback

KIT_ROOT = pathlib.Path(os.environ.get(
    "KIT_ROOT", "/home/kooshapari/browser-qualification/20261028-enabled-kit"))
VERIFIER = KIT_ROOT / "public_suite" / "verifier.py"
TASKS = KIT_ROOT / "public_suite" / "tasks.json"


def load_verifier():
    """Import the kit verifier's pure helpers without running its main body."""
    spec = importlib.util.spec_from_file_location("kit_verifier", VERIFIER)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def load_tasks():
    raw = json.loads(TASKS.read_text())
    if isinstance(raw, dict):
        raw = raw.get("tasks") or []
    return {t["id"]: t for t in raw}


# --------------------------------------------------------------- observations

def form_obs(task=None, **over):
    """A CORRECT form observation.

    The expected values are read from the task file rather than invented here.
    That matters: a control that hardcodes its own expectation proves nothing if
    the task's real expectation differs. Deriving the observation from the task
    means "accepts correct" genuinely means "matches what the task requires".
    """
    if task is None:
        raise AssertionError("form_obs needs the task to derive expected values")
    expected = dict(task.get("expected") or {})
    obs = {
        "url": "https://httpbin.org/post",
        "echo": {"form": dict(expected)},
    }
    obs.update(over)
    return obs


def login_obs(**over):
    obs = {"url": "https://the-internet.herokuapp.com/secure",
           "heading": "Secure Area", "logout_link": True, "flash": "",
           "login_form": True}
    obs.update(over)
    return obs


def todos_obs(**over):
    obs = {"url": "https://todomvc.com/examples/react/dist/", "storage": {},
           "visible_titles": [], "dom_count": 0, "dom_completion": {},
           "selected_filter": "", "visible_count": 0}
    obs.update(over)
    return obs


# --------------------------------------------------------------------- cases

def case_pure_helpers(v, tasks):
    assert v.normalized("  Hello   World  ") == "Hello World"
    assert v.echoed_json('toolbar {"form": {"a": "1"}}')["form"] == {"a": "1"}
    try:
        v.echoed_json('{"notform": 1}')
    except ValueError:
        pass
    else:
        raise AssertionError("echoed_json accepted a response with no form")
    assert v.strings({"a": ["x", {"b": "y"}]}) == ["x", "y"]
    found = v.todo_arrays({"bad": "{not json",
                           "good": '[{"title":"a","completed":false}]'})
    assert len(found) == 1, "a corrupt localStorage entry lost the readable one"


def case_form_accepts_correct(v, tasks):
    assert v.check(tasks["form"], "echo", form_obs(task=tasks["form"])) is True


def case_form_rejects_wrong_result_url(v, tasks):
    _expect_assertion(v, tasks["form"], "echo", form_obs(task=tasks["form"], url="https://httpbin.org/get"),
                      "Wrong result URL")


def case_form_rejects_wrong_host(v, tasks):
    _expect_assertion(v, tasks["form"], "echo", form_obs(task=tasks["form"], url="https://evil.example/post"),
                      "Wrong result URL")


def case_form_rejects_wrong_echoed_field(v, tasks):
    bad = form_obs(task=tasks["form"])
    bad["echo"]["form"]["custname"] = "wrong-name"
    _expect_assertion(v, tasks["form"], "echo", bad, "Wrong echoed field")


def case_form_rejects_wrong_toppings(v, tasks):
    bad = form_obs(task=tasks["form"])
    bad["echo"]["form"]["topping"] = ["not-the-expected-topping"]
    _expect_assertion(v, tasks["form"], "echo", bad, "Wrong toppings")


def case_form_rejects_toppings_as_string(v, tasks):
    bad = form_obs(task=tasks["form"])
    bad["echo"]["form"]["topping"] = "not-a-list"
    _expect_assertion(v, tasks["form"], "echo", bad, "Wrong toppings")


def case_form_rejects_missing_field(v, tasks):
    bad = form_obs(task=tasks["form"])
    del bad["echo"]["form"]["custname"]
    _expect_assertion(v, tasks["form"], "echo", bad, "Wrong echoed field")


def case_unknown_task_rejected(v, tasks):
    _expect_assertion(v, {"id": "no_such_task", "expected": {}}, "echo",
                      form_obs(task=tasks["form"]), "Unknown task")


def case_no_worker_flag_needed(v, tasks):
    """The observation alone decides; no success flag is consulted or present."""
    obs = form_obs(task=tasks["form"])
    for k in ("success", "worker_ok", "passed", "ok"):
        assert k not in obs, f"observation unexpectedly carried {k}"
    assert v.check(tasks["form"], "echo", obs) is True


def case_forged_success_cannot_rescue_wrong_url(v, tasks):
    """The decisive control for O17's positive oracle."""
    bad = form_obs(task=tasks["form"], url="https://httpbin.org/get")
    bad.update(success=True, worker_ok=True, passed=True, ok=True)
    _expect_assertion(v, tasks["form"], "echo", bad, "Wrong result URL")


def case_forged_success_cannot_rescue_wrong_payload(v, tasks):
    bad = form_obs(task=tasks["form"])
    bad["echo"]["form"]["custname"] = "wrong-name"
    bad["success"] = True
    _expect_assertion(v, tasks["form"], "echo", bad, "Wrong echoed field")


def case_forged_success_cannot_rescue_no_op(v, tasks):
    noop = {"url": "https://httpbin.org/post", "echo": {"form": {}}}
    noop["success"] = True
    # A no-op task: nothing was submitted, yet it claims success.
    _expect_assertion(v, tasks["form"], "echo", noop, "Wrong echoed field")


def case_login_accepts_correct(v, tasks):
    assert v.check(tasks["login"], "secure", login_obs()) is True


def case_login_rejects_wrong_host(v, tasks):
    _expect_assertion(v, tasks["login"], "secure",
                      login_obs(url="https://evil.example/secure"), "Wrong login host")


def case_login_rejects_missing_secure_area(v, tasks):
    _expect_assertion(v, tasks["login"], "secure", login_obs(heading="Welcome"),
                      "Secure Area missing")


def case_login_rejects_missing_logout_link(v, tasks):
    _expect_assertion(v, tasks["login"], "secure", login_obs(logout_link=False),
                      "Secure Area missing")


def case_login_rejects_unauthenticated_path(v, tasks):
    _expect_assertion(v, tasks["login"], "secure",
                      login_obs(url="https://the-internet.herokuapp.com/login"),
                      "Secure Area missing")


def case_login_rejects_missing_failure_flash(v, tasks):
    _expect_assertion(v, tasks["login"], "invalid",
                      login_obs(url="https://the-internet.herokuapp.com/login",
                                flash="Welcome", login_form=True),
                      "Failed-login path not verified")


def case_login_rejects_unknown_stage(v, tasks):
    _expect_assertion(v, tasks["login"], "sideways", login_obs(), "Unknown login stage")


def case_dynamic_rejects_missing_finish(v, tasks):
    obs = {"url": "https://the-internet.herokuapp.com/dynamic_loading/2",
           "finish_visible": False, "finish_text": "", "loading_visible": False}
    _expect_assertion(v, tasks["dynamic"], "rendered", obs, "Rendered finish missing")


def case_dynamic_rejects_visible_spinner(v, tasks):
    obs = {"url": "https://the-internet.herokuapp.com/dynamic_loading/2",
           "finish_visible": True, "finish_text": "Hello World!", "loading_visible": True}
    _expect_assertion(v, tasks["dynamic"], "finish", obs, "Loading spinner still visible")


def case_dynamic_rejects_wrong_page(v, tasks):
    obs = {"url": "https://the-internet.herokuapp.com/dynamic_loading/9",
           "finish_visible": True, "finish_text": "Hello World!", "loading_visible": False}
    _expect_assertion(v, tasks["dynamic"], "rendered", obs, "Wrong dynamic page")


def case_todos_rejects_ambiguous_state(v, tasks):
    obs = todos_obs(storage={
        "k": '[{"title":"a","completed":false},{"title":"b","completed":false}]',
        "j": '[{"title":"c","completed":false}]'})
    _expect_assertion(v, tasks["todos"], "added", obs, "Ambiguous persisted state")


def case_todos_rejects_duplicate_titles(v, tasks):
    obs = todos_obs(storage={
        "k": '[{"title":"a","completed":false},{"title":"a","completed":false}]'})
    _expect_assertion(v, tasks["todos"], "added", obs, "Duplicate persisted titles")


def case_todos_rejects_non_boolean_completion(v, tasks):
    obs = todos_obs(storage={"k": '[{"title":"a","completed":"false"}]'})
    _expect_assertion(v, tasks["todos"], "added", obs, "Invalid completion flags")


def case_todos_rejects_wrong_app_url(v, tasks):
    _expect_assertion(v, tasks["todos"], "added", todos_obs(url="https://todomvc.com/wrong"),
                      "Wrong app URL")


# ------------------------------------------------------------------- plumbing

def _expect_assertion(v, task, stage, obs, message_fragment):
    """The check must raise AssertionError whose message contains the fragment."""
    try:
        v.check(task, stage, obs)
    except AssertionError as exc:
        msg = str(exc)
        assert message_fragment in msg, \
            f"expected {message_fragment!r} in assertion message, got {msg!r}"
        return
    raise AssertionError(
        f"verifier ACCEPTED an incorrect observation for task "
        f"{task.get('id')!r} stage {stage!r} (expected rejection containing "
        f"{message_fragment!r})")


CASES = [
    ("pure helpers", case_pure_helpers),
    ("form accepts correct", case_form_accepts_correct),
    ("form rejects wrong result url", case_form_rejects_wrong_result_url),
    ("form rejects wrong host", case_form_rejects_wrong_host),
    ("form rejects wrong echoed field", case_form_rejects_wrong_echoed_field),
    ("form rejects wrong toppings", case_form_rejects_wrong_toppings),
    ("form rejects toppings as string", case_form_rejects_toppings_as_string),
    ("form rejects missing field", case_form_rejects_missing_field),
    ("unknown task rejected", case_unknown_task_rejected),
    ("no worker success flag needed", case_no_worker_flag_needed),
    ("forged success cannot rescue wrong url", case_forged_success_cannot_rescue_wrong_url),
    ("forged success cannot rescue wrong payload", case_forged_success_cannot_rescue_wrong_payload),
    ("forged success cannot rescue no-op", case_forged_success_cannot_rescue_no_op),
    ("login accepts correct", case_login_accepts_correct),
    ("login rejects wrong host", case_login_rejects_wrong_host),
    ("login rejects missing secure area", case_login_rejects_missing_secure_area),
    ("login rejects missing logout link", case_login_rejects_missing_logout_link),
    ("login rejects unauthenticated path", case_login_rejects_unauthenticated_path),
    ("login rejects missing failure flash", case_login_rejects_missing_failure_flash),
    ("login rejects unknown stage", case_login_rejects_unknown_stage),
    ("dynamic rejects missing finish", case_dynamic_rejects_missing_finish),
    ("dynamic rejects visible spinner", case_dynamic_rejects_visible_spinner),
    ("dynamic rejects wrong page", case_dynamic_rejects_wrong_page),
    ("todos rejects ambiguous state", case_todos_rejects_ambiguous_state),
    ("todos rejects duplicate titles", case_todos_rejects_duplicate_titles),
    ("todos rejects non-boolean completion", case_todos_rejects_non_boolean_completion),
    ("todos rejects wrong app url", case_todos_rejects_wrong_app_url),
]


def main():
    if not VERIFIER.is_file():
        print(f"FAIL kit verifier not present at {VERIFIER}", file=sys.stderr)
        print("     set KIT_ROOT to the kit path", file=sys.stderr)
        return 2
    v = load_verifier()
    tasks = load_tasks()
    failures = []
    for name, fn in CASES:
        try:
            fn(v, tasks)
        except Exception as exc:
            failures.append((name, exc))
            print(f"FAIL {name}: {exc}")
        else:
            print(f"ok   {name}")
    print()
    print(f"{len(CASES) - len(failures)}/{len(CASES)} controls passed")
    if failures:
        print("FAILED:", ", ".join(n for n, _ in failures), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
