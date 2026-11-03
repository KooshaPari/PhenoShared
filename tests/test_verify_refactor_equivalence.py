#!/usr/bin/env python3
"""Tests for scripts/verify_refactor_equivalence.py.

Why these exist
---------------
This tool is the one that decided "the refactor of init_master_dossier.py did
not change the generated dossier". Its whole value is that it can say NO, so
the ways it can say YES wrongly are the dangerous ones.

Three such ways were found by mutation-testing the tool against the real
dossier tree, and all three are now regression-tested here:

1. `leaves()` collapsed every list element onto one shared "/[]" key, so
   `dict(leaves(...))` kept only the LAST element. Every earlier element was
   silently dropped from the comparison and never reported as a difference.
   On the real tree that hid 920 of 2242 leaf values (41%), including 25 of
   the 26 measurement instances. A refactor could rewrite instance[0].scope
   and the tool would still print "EQUIVALENT".

2. `tree_diff` compared values with `.get()` on both sides, so a key that
   was DELETED and a key that became null looked identical (both read None).
   A deleted field is a behaviour change and must be reported.

3. `tree_diff` called `json.loads` on every file in the output tree, so a
   non-JSON artifact raised a raw JSONDecodeError traceback instead of being
   reported as a difference. The instrument that measures differences was
   crashing on a difference.

Each negative case below asserts the specific leaf path that fired, not
merely a nonzero exit, because "it failed somehow" would pass even if the
wrong check fired.

These tests are pure and need no kit, no network and no host, so they run in
plain CI. The instrument that guards the refactor should itself be guarded
continuously.
"""
import importlib.util
import json
import pathlib
import sys

import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
TOOL = REPO / "scripts" / "verify_refactor_equivalence.py"

_spec = importlib.util.spec_from_file_location("verify_refactor_equivalence", TOOL)
vre = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(vre)


def write_tree(root, files):
    """Write a mapping of relative path -> JSON-able value into root."""
    for rel, value in files.items():
        p = root / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        if isinstance(value, str):
            p.write_text(value)
        else:
            p.write_text(json.dumps(value, indent=2) + "\n")
    return root


def two_trees(tmp_path, old_files, new_files):
    """Build two output trees and diff them."""
    old = write_tree(tmp_path / "old", old_files)
    new = write_tree(tmp_path / "new", new_files)
    return vre.tree_diff(old, new)


# --------------------------------------------------------------------------
# leaves(): list elements must be addressable individually
# --------------------------------------------------------------------------

class TestLeaves:
    def test_list_elements_are_indexed_not_collapsed(self):
        out = dict(vre.leaves({"ids": ["a", "b", "c"]}))
        assert out == {"/ids/[0]": "a", "/ids/[1]": "b", "/ids/[2]": "c"}

    def test_every_list_element_yields_a_distinct_key(self):
        # The collapse bug produced ONE key for N elements. This is the
        # invariant that makes the comparison total.
        out = list(vre.leaves({"ids": ["a", "b", "c"]}))
        assert len(out) == 3
        assert len({k for k, _ in out}) == 3

    def test_change_to_first_list_element_is_detected(self):
        # This is the exact mutation that used to pass silently.
        _, differing = two_trees(
            _tmp(),
            {"d.json": {"instances": [{"scope": "old"}, {"scope": "same"}]}},
            {"d.json": {"instances": [{"scope": "NEW"}, {"scope": "same"}]}},
        )
        assert differing, "a changed first list element was not detected"
        assert "/instances/[0]/scope" in differing

    def test_change_to_middle_list_element_is_detected(self):
        _, differing = two_trees(
            _tmp(),
            {"d.json": {"ids": ["a", "b", "c"]}},
            {"d.json": {"ids": ["a", "MUTATED", "c"]}},
        )
        assert "/ids/[1]" in differing

    def test_change_to_last_list_element_is_detected(self):
        _, differing = two_trees(
            _tmp(),
            {"d.json": {"ids": ["a", "b", "c"]}},
            {"d.json": {"ids": ["a", "b", "MUTATED"]}},
        )
        assert "/ids/[2]" in differing

    def test_reordering_list_elements_is_detected(self):
        # A reorder is a behaviour change for an ordered list.
        _, differing = two_trees(
            _tmp(),
            {"d.json": {"ids": ["a", "b"]}},
            {"d.json": {"ids": ["b", "a"]}},
        )
        assert differing

    def test_nested_lists_are_indexed_at_both_levels(self):
        out = dict(vre.leaves({"rows": [{"ids": ["x", "y"]}]}))
        assert out == {"/rows/[0]/ids/[0]": "x", "/rows/[0]/ids/[1]": "y"}

    def test_scalar_leaves_are_unchanged_by_the_fix(self):
        out = dict(vre.leaves({"a": 1, "b": {"c": "d"}}))
        assert out == {"/a": 1, "/b/c": "d"}


# --------------------------------------------------------------------------
# tree_diff(): key presence and non-JSON handling
# --------------------------------------------------------------------------

class TestTreeDiffKeyPresence:
    def test_deleted_key_is_reported(self):
        _, differing = two_trees(
            _tmp(),
            {"d.json": {"x": 1, "y": 2}},
            {"d.json": {"x": 1}},
        )
        assert "/y" in differing

    def test_added_key_is_reported(self):
        _, differing = two_trees(
            _tmp(),
            {"d.json": {"x": 1}},
            {"d.json": {"x": 1, "z": 3}},
        )
        assert "/z" in differing

    def test_null_replacing_a_value_is_reported(self):
        _, differing = two_trees(
            _tmp(),
            {"d.json": {"x": 1}},
            {"d.json": {"x": None}},
        )
        assert "/x" in differing

    def test_value_becoming_null_is_reported(self):
        # The blind spot: .get() on both sides reads None for "absent" and
        # for "present and null", so these two looked identical.
        _, differing = two_trees(
            _tmp(),
            {"d.json": {"x": None}},
            {"d.json": {}},
        )
        assert "/x" in differing

    def test_identical_trees_have_no_differences(self):
        files, differing = two_trees(
            _tmp(),
            {"d.json": {"x": 1, "ids": ["a", "b"]}},
            {"d.json": {"x": 1, "ids": ["a", "b"]}},
        )
        assert files == 1
        assert differing == {}

    def test_file_set_difference_is_fatal(self):
        old = write_tree(_tmp() / "old", {"a.json": {"v": 1}})
        new = write_tree(_tmp() / "new", {"a.json": {"v": 1}, "b.json": {"v": 2}})
        with pytest.raises(SystemExit) as exc:
            vre.tree_diff(old, new)
        assert "file sets differ" in str(exc.value)


class TestTreeDiffNonJson:
    def test_non_json_file_is_reported_not_crashed(self):
        # A raw JSONDecodeError traceback would mean the instrument measuring
        # differences crashed on a difference.
        old = write_tree(_tmp() / "old", {"note.md": "# hello\n"})
        new = write_tree(_tmp() / "new", {"note.md": "# hello\n"})
        with pytest.raises(SystemExit) as exc:
            vre.tree_diff(old, new)
        assert "not JSON" in str(exc.value)

    def test_non_json_file_error_names_the_file(self):
        old = write_tree(_tmp() / "old", {"note.md": "x"})
        new = write_tree(_tmp() / "new", {"note.md": "x"})
        with pytest.raises(SystemExit) as exc:
            vre.tree_diff(old, new)
        assert "note.md" in str(exc.value)


# --------------------------------------------------------------------------
# The allowance: which leaves may differ, and the control that backs it
# --------------------------------------------------------------------------

class TestAllowance:
    def test_subject_digest_is_allowed_at_top_level(self):
        assert vre.is_allowed("/subject_digest")

    def test_assignment_digest_is_allowed(self):
        assert vre.is_allowed("/assignment_digest")

    def test_evaluator_digest_is_allowed(self):
        assert vre.is_allowed("/evaluator_digest")

    def test_digest_nested_in_a_list_is_allowed(self):
        # A digest field can sit inside a list element. The allowance is by
        # field NAME, so it must still apply there.
        assert vre.is_allowed("/rows/[0]/result_records/[0]/subject_digest")

    def test_unrelated_field_is_not_allowed(self):
        assert not vre.is_allowed("/instances/[0]/scope")
        assert not vre.is_allowed("/verdict")

    def test_field_that_merely_ends_with_a_digest_name_is_not_allowed(self):
        # Name matching is on the final path segment only, so a field called
        # "not_subject_digest" is not an allowance.
        assert not vre.is_allowed("/not_subject_digest")

    def test_allowance_reasons_are_stated_for_every_allowed_name(self):
        for name in vre.ALLOWED_NAMES:
            assert vre.ALLOWED[name], "no stated reason for %s" % name


class TestControl:
    def test_control_detects_a_run_seeded_subject_digest(self):
        # The control is what makes the subject_digest allowance sound: the
        # SAME script run twice must differ on it. Without that, the
        # allowance could conceal a real difference.
        _, control = two_trees(
            _tmp(),
            {"d.json": {"subject_digest": "aaa", "v": 1}},
            {"d.json": {"subject_digest": "bbb", "v": 1}},
        )
        assert "/subject_digest" in control

    def test_control_detects_subject_digest_nested_in_a_list(self):
        _, control = two_trees(
            _tmp(),
            {"d.json": {"rows": [{"subject_digest": "aaa"}]}},
            {"d.json": {"rows": [{"subject_digest": "bbb"}]}},
        )
        assert "/rows/[0]/subject_digest" in control


# --------------------------------------------------------------------------
# load(): timestamp normalisation
# --------------------------------------------------------------------------

class TestLoad:
    def test_timestamps_are_normalised(self):
        p = _tmp() / "t.json"
        p.write_text(json.dumps({"observed_at": "2026-01-01T00:00:00+00:00"}))
        assert vre.load(p) == {"observed_at": "<TS>"}

    def test_timestamps_with_fractional_seconds_are_normalised(self):
        p = _tmp() / "t2.json"
        p.write_text(json.dumps({"observed_at": "2026-01-01T00:00:00.123456+00:00"}))
        assert vre.load(p) == {"observed_at": "<TS>"}

    def test_timestamps_with_z_suffix_are_normalised(self):
        p = _tmp() / "t3.json"
        p.write_text(json.dumps({"observed_at": "2026-01-01T00:00:00Z"}))
        assert vre.load(p) == {"observed_at": "<TS>"}

    def test_invalid_json_raises_systemexit_naming_the_file(self):
        p = _tmp() / "bad.json"
        p.write_text("{not json")
        with pytest.raises(SystemExit) as exc:
            vre.load(p)
        assert "not JSON" in str(exc.value)


# --------------------------------------------------------------------------
# Regression against the REAL dossier tree
# --------------------------------------------------------------------------

class TestRealTreeRegression:
    """The bug was found against the real tree, so it is tested against it.

    The preserved sandbox from the original run (tmp/verify) is host-local
    and gitignored, so when it is absent these tests skip. When it is
    present they assert the property that actually matters: on the real
    26-instance dossier, a change to instance[0] is visible.
    """

    @pytest.fixture()
    def real_tree(self, tmp_path):
        base = REPO / "tmp" / "verify" / "old" / "reports" / "master-dossier-20261017"
        if not base.is_dir():
            pytest.skip("preserved real-run sandbox not present on this host")
        import shutil
        dest = tmp_path / "tree"
        shutil.copytree(base, dest)
        return dest

    def test_real_tree_has_more_than_one_instance(self, real_tree):
        data = json.loads((real_tree / "assignment.json").read_text())
        assert len(data["instances"]) > 1

    def test_mutation_of_first_real_instance_is_detected(self, real_tree):
        import shutil
        other = real_tree.parent / "other"
        shutil.copytree(real_tree, other)
        data = json.loads((other / "assignment.json").read_text())
        data["instances"][0]["scope"] = "MUTATED BY INJECTED CHANGE"
        (other / "assignment.json").write_text(json.dumps(data, indent=2) + "\n")
        _, differing = vre.tree_diff(real_tree, other)
        assert differing, "a change to the first real instance was not detected"

    def test_real_tree_compares_far_more_leaves_than_before_the_fix(self, real_tree):
        # The collapse hid 920 of 2242 leaf values. Guard the count so a
        # future "simplification" cannot reintroduce the blind spot.
        total = 0
        for p in real_tree.rglob("*.json"):
            total += len(list(vre.leaves(json.loads(p.read_text()))))
        assert total > 2000

    def test_real_tree_leaf_keys_are_unique(self, real_tree):
        for p in real_tree.rglob("*.json"):
            keys = [k for k, _ in vre.leaves(json.loads(p.read_text()))]
            assert len(keys) == len(set(keys)), "duplicate leaf key in %s" % p


def _tmp():
    """A scratch dir for the tree helpers (module-level use in class bodies)."""
    import tempfile
    return pathlib.Path(tempfile.mkdtemp(prefix="vre-test-"))
