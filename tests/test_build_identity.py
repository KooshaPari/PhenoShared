#!/usr/bin/env python3
"""Tests for scripts/build_identity.py.

Why these exist
---------------
This module records the commit that PRODUCED a generated artifact. That is a
provenance claim, and a fake provenance claim is worse than none: it would let a
stale artifact be presented as freshly built from a known commit.

Two failure modes matter and both are tested here:

  1. **Fabrication.** When git cannot answer, the module must say None. It must
     never guess a sha, never echo an empty string that reads as a value, and
     never raise (which would break the build).
  2. **Conflation.** `source_git_dirty` is tri-state. None means "git could not
     answer"; False means "git answered, tree was clean". Collapsing those would
     turn an unknown into a clean bill of health.

Everything runs against synthetic repos in tmp dirs. The one real-repo test
compares against an independent git call rather than trusting the module's own.
"""
import importlib.util
import pathlib
import subprocess

import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
SCRIPT = REPO / "scripts" / "build_identity.py"

spec = importlib.util.spec_from_file_location("build_identity", SCRIPT)
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)


def git_ok(*args, cwd):
    return subprocess.run(["git", *args], cwd=str(cwd),
                          capture_output=True, text=True)


@pytest.fixture()
def repo(tmp_path):
    """A real, minimal git repo."""
    git_ok("init", cwd=tmp_path)
    git_ok("config", "user.email", "t@example.invalid", cwd=tmp_path)
    git_ok("config", "user.name", "t", cwd=tmp_path)
    (tmp_path / "a.txt").write_text("a\n")
    git_ok("add", "a.txt", cwd=tmp_path)
    git_ok("commit", "-m", "init", cwd=tmp_path)
    return tmp_path


# ---------------------------------------------------------------- fail closed

def test_missing_git_returns_none_not_an_exception(tmp_path):
    """A directory that is not a repo must yield None, not a crash."""
    empty = tmp_path / "not-a-repo"
    empty.mkdir()
    ident = mod.build_identity(empty)
    assert ident["source_git_sha"] is None
    assert ident["source_git_short"] is None


def test_missing_git_dirty_is_none_not_false(tmp_path):
    """The critical distinction: unknown is not clean."""
    empty = tmp_path / "not-a-repo"
    empty.mkdir()
    ident = mod.build_identity(empty)
    assert ident["source_git_dirty"] is None
    assert ident["source_git_dirty"] is not False


def test_nonexistent_path_does_not_raise(tmp_path):
    ident = mod.build_identity(tmp_path / "does-not-exist")
    assert ident["source_git_sha"] is None
    assert ident["generated_at_utc"]


def test_git_helper_never_raises_on_bad_args(tmp_path):
    assert mod.git(["rev-parse", "NOT-A-REF"], tmp_path) is None


# ------------------------------------------------------------------- real repo

def test_records_the_actual_head(repo):
    ident = mod.build_identity(repo)
    expected = git_ok("rev-parse", "HEAD", cwd=repo).stdout.strip()
    assert ident["source_git_sha"] == expected
    assert len(ident["source_git_sha"]) == 40


def test_short_sha_is_a_prefix_of_full(repo):
    ident = mod.build_identity(repo)
    assert ident["source_git_sha"].startswith(ident["source_git_short"])


def test_clean_tree_reports_not_dirty(repo):
    ident = mod.build_identity(repo)
    assert ident["source_git_dirty"] is False


def test_dirty_tree_reports_dirty(repo):
    (repo / "a.txt").write_text("changed\n")
    ident = mod.build_identity(repo)
    assert ident["source_git_dirty"] is True


def test_untracked_file_also_counts_as_dirty(repo):
    (repo / "new.txt").write_text("x\n")
    ident = mod.build_identity(repo)
    assert ident["source_git_dirty"] is True


def test_timestamp_is_utc_iso(repo):
    ident = mod.build_identity(repo)
    ts = ident["generated_at_utc"]
    assert ts.endswith("+00:00"), ts
    assert "T" in ts


def test_head_changes_are_tracked(repo):
    """The recorded sha must follow the repo, not be cached from import."""
    first = mod.build_identity(repo)["source_git_sha"]
    (repo / "b.txt").write_text("b\n")
    git_ok("add", "b.txt", cwd=repo)
    git_ok("commit", "-m", "second", cwd=repo)
    second = mod.build_identity(repo)["source_git_sha"]
    assert first != second


# ------------------------------------------------------- against the real repo

def test_against_this_repository_matches_independent_git():
    ident = mod.build_identity(REPO)
    head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=REPO).decode().strip()
    assert ident["source_git_sha"] == head
