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


def iframe_obs(live_text="Benchmark iframe body", candidate=None, **over):
    """A file_iframe / iframe-stage observation.

    `candidate` is the answer the worker returned (read from iframe-answer.json on
    the real run). The verifier compares it against LIVE frame text, so the
    default here is a candidate that agrees with the live text.
    """
    obs = {"url": "https://the-internet.herokuapp.com/iframe",
           "frame_count": 1,
           "iframe_text": live_text,
           "candidate_read": candidate if candidate is not None else live_text}
    obs.update(over)
    return obs


def download_obs(files=None, partial=None, **over):
    obs = {"url": "https://the-internet.herokuapp.com/download",
           "files": files if files is not None else [],
           "partial_files": partial if partial is not None else []}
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


def case_iframe_accepts_matching_read(v, tasks):
    """The iframe oracle is LIVE frame text; the candidate must agree with it."""
    assert v.check(tasks["file_iframe"], "iframe", iframe_obs()) is True


def case_iframe_rejects_a_forged_read(v, tasks):
    """A candidate answer that does not match the live frame must be rejected.

    This is O17's positive oracle for the iframe stage: truth comes from the
    live frame, not from the candidate's claim.
    """
    obs = iframe_obs(live_text="the real editor contents",
                     candidate="something the worker made up entirely")
    _expect_assertion(v, tasks["file_iframe"], "iframe", obs,
                      "Candidate read does not match live iframe text")


def case_iframe_rejects_empty_live_text(v, tasks):
    obs = iframe_obs(live_text="   ", candidate="anything")
    _expect_assertion(v, tasks["file_iframe"], "iframe", obs,
                      "Embedded editor unavailable")


def case_iframe_rejects_no_frame(v, tasks):
    obs = iframe_obs(frame_count=0)
    _expect_assertion(v, tasks["file_iframe"], "iframe", obs,
                      "Embedded editor unavailable")


def case_iframe_rejects_wrong_page(v, tasks):
    obs = iframe_obs(url="https://the-internet.herokuapp.com/download")
    _expect_assertion(v, tasks["file_iframe"], "iframe", obs, "Wrong iframe page")


def case_iframe_rejects_wrong_host(v, tasks):
    obs = iframe_obs(url="https://evil.example/iframe")
    _expect_assertion(v, tasks["file_iframe"], "iframe", obs, "Wrong file/iframe host")


def case_iframe_read_is_compared_whitespace_insensitively(v, tasks):
    """normalized() collapses runs of whitespace, so reflowed text still matches."""
    obs = iframe_obs(live_text="line one   line two",
                     candidate="line one\nline two")
    assert v.check(tasks["file_iframe"], "iframe", obs) is True


def case_download_rejects_partial_files_present(v, tasks):
    obs = download_obs(partial=["report.pdf.crdownload"])
    _expect_assertion(v, tasks["file_iframe"], "download", obs,
                      "Partial download remains")


def case_download_rejects_the_wrong_page(v, tasks):
    obs = download_obs(url="https://the-internet.herokuapp.com/iframe")
    _expect_assertion(v, tasks["file_iframe"], "download", obs, "Wrong download page")


def case_download_requires_the_locked_reference(v, tasks):
    """KNOWN DEFECT: the task set defines no download_sha256/download_size.

    verifier.check() reads task['download_sha256'] and task['download_size'] for
    the download stage, but public_suite/tasks.json's file_iframe entry defines
    neither (nor download_name, which its goal text leaves as an unsubstituted
    {download_name} placeholder). So the download stage raises KeyError for every
    observation, correct or not.

    Why this is worth a test rather than a comment: main() catches broad
    Exception and retries every 0.1 s until the stage timeout (300 s here), and
    it writes the KeyError into the SAME `error` field it uses for transient
    observation problems. A permanent configuration defect is therefore
    indistinguishable in the receipt from a timing issue, and it burns the full
    timeout discovering that.

    This test asserts the defect is still present. When the task gains the
    missing keys, this test WILL fail - which is the signal to delete it and
    replace it with the positive control below.
    """
    obs = download_obs(files=[{"name": "x.txt", "size": 1, "sha256": "a" * 64}])
    try:
        v.check(tasks["file_iframe"], "download", obs)
    except KeyError as exc:
        assert "download_sha256" in str(exc) or "download_size" in str(exc), exc
        return
    except AssertionError:
        # If check() starts raising the intended assertion instead, the defect is
        # fixed in a different way; surface it rather than silently passing.
        raise AssertionError(
            "download stage now raises AssertionError - the missing-keys defect "
            "appears fixed; replace this test with a positive control")
    raise AssertionError(
        "download stage did not raise - either the defect was fixed (delete this "
        "test and add a positive control) or the check was weakened")


def case_download_defect_is_not_an_assertion(v, tasks):
    """Pin the failure CLASS: a data defect must not masquerade as a verdict.

    AssertionError means 'the observed state is wrong'. KeyError means 'the
    verifier cannot evaluate this'. Collapsing them in the receipt is the bug.
    """
    obs = download_obs(files=[{"name": "x.txt", "size": 1, "sha256": "a" * 64}])
    try:
        v.check(tasks["file_iframe"], "download", obs)
    except AssertionError:
        raise AssertionError("download raised AssertionError, not KeyError - defect state changed")
    except KeyError:
        return
    raise AssertionError("download stage neither passed nor failed")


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
    ("iframe accepts matching read", case_iframe_accepts_matching_read),
    ("iframe rejects a forged read", case_iframe_rejects_a_forged_read),
    ("iframe rejects empty live text", case_iframe_rejects_empty_live_text),
    ("iframe rejects no frame", case_iframe_rejects_no_frame),
    ("iframe rejects wrong page", case_iframe_rejects_wrong_page),
    ("iframe rejects wrong host", case_iframe_rejects_wrong_host),
    ("iframe read is whitespace-insensitive", case_iframe_read_is_compared_whitespace_insensitively),
    ("download rejects partial files present", case_download_rejects_partial_files_present),
    ("download rejects the wrong page", case_download_rejects_the_wrong_page),
    ("download missing-keys defect (tracked)", case_download_requires_the_locked_reference),
    ("download defect is not an assertion", case_download_defect_is_not_an_assertion),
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
