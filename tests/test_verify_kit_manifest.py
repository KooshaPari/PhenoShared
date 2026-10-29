#!/usr/bin/env python3
"""Tests for scripts/verify_kit_manifest.py.

Why these exist
---------------
The verifier was proven against the real kit by hand: MATCH on the real pair,
and DRIFT for a corrupted digest, an altered symlink target and a recorded-but-
absent path. That is a one-time observation. Without these tests the next edit
to the verifier could quietly weaken it and nothing would notice.

Everything here runs on synthetic trees in a tmp dir, so it needs no kit, no
network and no host. That keeps it runnable in CI, which is the whole point:
the instrument that guards the kit should itself be guarded continuously.

Each negative case asserts the specific counter, not merely a nonzero exit,
because "it failed somehow" would pass even if the wrong check fired.
"""
import pathlib
import re
import subprocess
import sys

import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
VERIFIER = REPO / 'scripts' / 'verify_kit_manifest.py'


def counter(stdout, label):
    """Read a counter from the report regardless of column padding."""
    m = re.search(r'^%s\s*:\s*(\d+)$' % re.escape(label), stdout, re.M)
    return int(m.group(1)) if m else None


def run(root, manifest, *extra):
    return subprocess.run(
        [sys.executable, str(VERIFIER), str(root), str(manifest), *extra],
        capture_output=True, text=True)


def build_tree(root):
    """A small tree with regular files, a subdir, a symlink and a cache."""
    (root / 'sub').mkdir(parents=True)
    (root / 'a.txt').write_text('alpha\n')
    (root / 'sub' / 'b.txt').write_text('beta\n')
    (root / 'bin').mkdir()
    (root / 'bin' / 'tool').write_text('#!/bin/sh\n')
    (root / 'bin' / 'alias').symlink_to('tool')
    # Bytecode caches must be invisible on BOTH sides, or a tree that has been
    # imported once reports drift that is not real drift.
    (root / '__pycache__').mkdir()
    (root / '__pycache__' / 'x.pyc').write_bytes(b'\x00\x01')
    return root


def manifest_for(root, path):
    """Write a manifest the same way the tool expects to read one."""
    import hashlib
    lines = []
    for p in sorted(root.rglob('*')):
        rel = p.relative_to(root).as_posix()
        if '__pycache__' in rel.split('/') or rel.endswith('.pyc'):
            continue
        if p.is_symlink():
            lines.append('LINK:%s\t0\t%s' % (p.readlink().as_posix(), rel))
        elif p.is_file():
            lines.append('%s\t%d\t%s' % (
                hashlib.sha256(p.read_bytes()).hexdigest(), p.stat().st_size, rel))
    path.write_text('\n'.join(lines) + '\n')
    return path


@pytest.fixture()
def kit(tmp_path):
    root = build_tree(tmp_path / 'kit')
    man = manifest_for(root, tmp_path / 'm.tsv')
    return root, man


def test_clean_tree_matches(kit):
    root, man = kit
    r = run(root, man)
    assert r.returncode == 0, r.stdout + r.stderr
    assert 'MATCH' in r.stdout


def test_pycache_is_ignored_on_both_sides(kit):
    root, man = kit
    # A fresh cache appearing must not count as drift.
    (root / 'pkg').mkdir()
    (root / 'pkg' / '__pycache__').mkdir()
    (root / 'pkg' / '__pycache__' / 'y.pyc').write_bytes(b'\x02')
    r = run(root, man)
    assert r.returncode == 0, r.stdout
    assert counter(r.stdout, 'unrecorded') == 0


def test_corrupted_digest_is_detected(kit):
    root, man = kit
    lines = man.read_text().splitlines()
    sha, size, rel = lines[0].split('\t')
    lines[0] = '%s\t%s\t%s' % ('0' * 64, size, rel)
    man.write_text('\n'.join(lines) + '\n')
    r = run(root, man)
    assert r.returncode == 1
    assert counter(r.stdout, 'digest mismatch') == 1


def test_size_change_is_detected(kit):
    root, man = kit
    (root / 'a.txt').write_text('alpha and more\n')
    r = run(root, man)
    assert r.returncode == 1
    assert counter(r.stdout, 'size mismatch') == 1


def test_deleted_file_is_detected(kit):
    root, man = kit
    (root / 'sub' / 'b.txt').unlink()
    r = run(root, man)
    assert r.returncode == 1
    assert counter(r.stdout, 'missing') == 1


def test_extra_file_is_detected(kit):
    root, man = kit
    (root / 'sneaked.txt').write_text('x')
    r = run(root, man)
    assert r.returncode == 1
    assert counter(r.stdout, 'unrecorded') == 1


def test_extra_file_allowed_when_asked(kit):
    root, man = kit
    (root / 'sneaked.txt').write_text('x')
    r = run(root, man, '--allow-extra')
    assert r.returncode == 0, r.stdout


def test_changed_symlink_target_is_detected(kit):
    root, man = kit
    (root / 'bin' / 'alias').unlink()
    (root / 'bin' / 'alias').symlink_to('a-different-target')
    r = run(root, man)
    assert r.returncode == 1
    assert counter(r.stdout, 'digest mismatch') == 1


def test_regular_file_replaced_by_symlink_is_detected(kit):
    root, man = kit
    (root / 'a.txt').unlink()
    (root / 'a.txt').symlink_to('sub/b.txt')
    r = run(root, man)
    assert r.returncode == 1
    assert counter(r.stdout, 'kind mismatch') == 1


def test_malformed_manifest_is_fatal_not_drift(kit):
    root, _ = kit
    bad = root.parent / 'bad.tsv'
    bad.write_text('this is not a manifest line\n')
    r = run(root, bad)
    # 2, not 1: a broken instrument must not be reported as a broken subject.
    assert r.returncode == 2
    assert 'malformed' in r.stderr


def test_missing_manifest_is_fatal(kit):
    root, _ = kit
    r = run(root, root.parent / 'nope.tsv')
    assert r.returncode == 2
    assert 'not found' in r.stderr


def test_missing_kit_root_is_fatal(kit):
    _, man = kit
    r = run(man.parent / 'no-such-kit', man)
    assert r.returncode == 2
    assert 'not a directory' in r.stderr


def test_path_escape_is_rejected(kit):
    root, man = kit
    man.write_text('%s\t1\t../escaped.txt\n' % ('a' * 64))
    r = run(root, man)
    assert r.returncode == 2
    assert 'escapes the root' in r.stderr


def test_short_sha_is_rejected(kit):
    root, man = kit
    man.write_text('deadbeef\t1\ta.txt\n')
    r = run(root, man)
    assert r.returncode == 2
    assert 'not 64 hex chars' in r.stderr
