"""Tests for the `sub` guard used by apply_*_correction scripts.

The scripts mutate real dossier.json at import time, so they must NOT be
imported. Instead the `def sub` FunctionDef is isolated from each script's
source via ast and exec'd in a fresh namespace.
"""

import ast
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parent.parent / "scripts"

CANDIDATE_SCRIPTS = [
    "apply_a1a2_verdict_correction_20261028.py",
    "apply_authority_resolution_20261028.py",
    "apply_post_merge_packaging_correction.py",
    "apply_publication_correction.py",
    "apply_repeatability_findings_20261028.py",
    "apply_w01_w02_findings_20261028.py",
]

EXPECTED_SIGNATURE = ["container", "key", "old", "new", "label"]


def _find_sub_functions():
    found = []
    for name in CANDIDATE_SCRIPTS:
        path = SCRIPTS_DIR / name
        if not path.exists():
            continue
        tree = ast.parse(path.read_text())
        for node in ast.walk(tree):
            if isinstance(node, ast.FunctionDef) and node.name == "sub":
                args = [a.arg for a in node.args.args]
                if args == EXPECTED_SIGNATURE:
                    found.append((name, node))
    return found


def _extract_sub(script_name):
    path = SCRIPTS_DIR / script_name
    tree = ast.parse(path.read_text())
    matches = [
        n for n in ast.walk(tree)
        if isinstance(n, ast.FunctionDef) and n.name == "sub"
        and [a.arg for a in n.args.args] == EXPECTED_SIGNATURE
    ]
    assert matches, f"no identical sub in {script_name}"
    node = matches[0]
    ns = {"changes": []}
    code = compile(ast.Module([node], type_ignores=[]), script_name, "exec")
    exec(code, ns)
    return ns["sub"], ns["changes"]


SUB_SCRIPTS = [s for s, _ in _find_sub_functions()]


def test_inventory_reports_sub_scripts():
    # Read-only inventory: only these two scripts define an identical sub.
    assert set(SUB_SCRIPTS) == {
        "apply_post_merge_packaging_correction.py",
        "apply_publication_correction.py",
    }, SUB_SCRIPTS


import pytest

@pytest.mark.parametrize("script", SUB_SCRIPTS)
def test_string_one_occurrence_replaces(script):
    sub, changes = _extract_sub(script)
    container = {"text": "alpha OLD beta"}
    label = "lbl.one"
    sub(container, "text", "OLD", "NEW", label)
    assert container["text"] == "alpha NEW beta"
    assert label in changes


@pytest.mark.parametrize("script", SUB_SCRIPTS)
def test_string_zero_occurrences_raises(script):
    sub, changes = _extract_sub(script)
    container = {"text": "alpha beta"}
    label = "lbl.zero"
    with pytest.raises(SystemExit) as exc:
        sub(container, "text", "OLD", "NEW", label)
    assert label in str(exc.value)


@pytest.mark.parametrize("script", SUB_SCRIPTS)
def test_string_two_occurrences_raises(script):
    sub, changes = _extract_sub(script)
    container = {"text": "OLD and OLD"}
    label = "lbl.two"
    with pytest.raises(SystemExit) as exc:
        sub(container, "text", "OLD", "NEW", label)
    assert label in str(exc.value)


@pytest.mark.parametrize("script", SUB_SCRIPTS)
def test_list_one_total_hit_replaces_only_that_element(script):
    sub, changes = _extract_sub(script)
    container = {"items": ["no hit here", "has OLD token", "also none"]}
    label = "lbl.listone"
    sub(container, "items", "OLD", "NEW", label)
    assert container["items"] == ["no hit here", "has NEW token", "also none"]
    assert label in changes


@pytest.mark.parametrize("script", SUB_SCRIPTS)
def test_list_two_hits_raises(script):
    sub, changes = _extract_sub(script)
    container = {"items": ["OLD one", "OLD two"]}
    label = "lbl.listtwo"
    with pytest.raises(SystemExit) as exc:
        sub(container, "items", "OLD", "NEW", label)
    assert label in str(exc.value)
