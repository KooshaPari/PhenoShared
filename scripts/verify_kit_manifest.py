#!/usr/bin/env python3
"""Verify a kit tree against its recorded input manifest.

The manifest exists so a rebuild can be checked, not admired. Without this
script it would be a list of hashes nobody ever compares against anything.

Manifest format, one line per entry, tab separated, no header so that the file's
own sha256 stays meaningful. Two kinds of entry:

    <sha256>\t<size-bytes>\t<path>          regular file
    LINK:<target>\t0\t<path>                symlink, recording its target

Symlinks are recorded rather than ignored. An earlier version excluded them, and
the result was a manifest that reported drift against the very tree it was built
from, because the generator used `find -type f` while the verifier counted
symlinks as files. A swapped link target is also a real way to change behaviour
without changing any file content, so dropping them would have hidden it.

Reading is deliberately strict, because a manifest that silently tolerates
malformed lines is worse than no manifest:

* a line without exactly three tab-separated fields is an error, not skipped
* a path that would escape the root (`..`, absolute) is an error
* bytecode caches are excluded on BOTH sides, so a tree that has been run once
  does not report false drift

Exit codes, chosen so a caller can distinguish failure from breakage:
    0  every recorded file present with the recorded digest, nothing extra
    1  drift: a missing file, a wrong digest, a wrong size, or an extra file
    2  the manifest itself could not be read or is malformed

Usage:
    python3 scripts/verify_kit_manifest.py <kit-root> <manifest.tsv> [--allow-extra]
"""
import argparse
import hashlib
import pathlib
import sys

SKIP_DIR_NAMES = {'__pycache__'}
SKIP_SUFFIXES = {'.pyc'}


def digest(path, chunk=1 << 20):
    h = hashlib.sha256()
    with open(path, 'rb') as fh:
        while True:
            b = fh.read(chunk)
            if not b:
                break
            h.update(b)
    return h.hexdigest()


def load_manifest(path):
    entries, errors = {}, []
    for lineno, raw in enumerate(path.read_text().splitlines(), 1):
        if not raw.strip():
            continue
        parts = raw.split('\t')
        if len(parts) != 3:
            errors.append('line %d: expected 3 tab-separated fields, got %d'
                          % (lineno, len(parts)))
            continue
        sha, size, rel = parts
        is_link = sha.startswith('LINK:')
        if not is_link and len(sha) != 64:
            errors.append('line %d: sha256 is not 64 hex chars and not a '
                          'LINK: entry' % lineno)
            continue
        p = pathlib.PurePosixPath(rel)
        if p.is_absolute() or '..' in p.parts:
            errors.append('line %d: path escapes the root: %r' % (lineno, rel))
            continue
        if not size.isdigit():
            errors.append('line %d: size is not a number: %r' % (lineno, size))
            continue
        entries[rel] = (sha, int(size), is_link)
    return entries, errors


def walk(root):
    found = {}
    for p in root.rglob('*'):
        # Symlinks must be counted here or a LINK: entry can never be matched.
        # rglob does not follow directory symlinks, so this cannot loop.
        if not (p.is_file() or p.is_symlink()):
            continue
        rel = p.relative_to(root).as_posix()
        parts = set(pathlib.PurePosixPath(rel).parts)
        if parts & SKIP_DIR_NAMES:
            continue
        if p.suffix in SKIP_SUFFIXES:
            continue
        found[rel] = p
    return found


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('root')
    ap.add_argument('manifest')
    ap.add_argument('--allow-extra', action='store_true',
                    help='do not fail on files present but not recorded')
    a = ap.parse_args(argv)

    root = pathlib.Path(a.root)
    if not root.is_dir():
        print('FATAL: kit root is not a directory: %s' % root, file=sys.stderr)
        return 2
    mpath = pathlib.Path(a.manifest)
    if not mpath.is_file():
        print('FATAL: manifest not found: %s' % mpath, file=sys.stderr)
        return 2

    entries, errors = load_manifest(mpath)
    if errors:
        print('FATAL: manifest is malformed:', file=sys.stderr)
        for e in errors[:20]:
            print('  ' + e, file=sys.stderr)
        return 2
    if not entries:
        print('FATAL: manifest records no files', file=sys.stderr)
        return 2

    found = walk(root)
    missing, wrong, sized, kind = [], [], [], []
    for rel, (want_sha, want_size, is_link) in sorted(entries.items()):
        p = found.get(rel)
        if p is None:
            missing.append(rel)
            continue
        if is_link:
            if not p.is_symlink():
                kind.append('%s (manifest says symlink, tree says regular)'
                            % rel)
                continue
            got = p.readlink().as_posix()
            want = want_sha[len('LINK:'):]
            if got != want:
                wrong.append('%s (link target %r, recorded %r)' % (rel, got, want))
            continue
        if p.is_symlink():
            kind.append('%s (manifest says regular, tree says symlink)' % rel)
            continue
        got_size = p.stat().st_size
        if got_size != want_size:
            sized.append((rel, want_size, got_size))
            continue
        if digest(p) != want_sha:
            wrong.append(rel)

    extra = sorted(set(found) - set(entries))

    print('manifest files : %d' % len(entries))
    print('tree files     : %d' % len(found))
    print('missing        : %d' % len(missing))
    print('size mismatch  : %d' % len(sized))
    print('digest mismatch: %d' % len(wrong))
    print('kind mismatch  : %d' % len(kind))
    print('unrecorded     : %d' % len(extra))

    for label, rows in (('MISSING', missing[:15]),
                        ('SIZE', ['%s (want %d, got %d)' % r for r in sized[:15]]),
                        ('DIGEST', wrong[:15]),
                        ('KIND', kind[:15]),
                        ('EXTRA', extra[:15] if not a.allow_extra else [])):
        if rows:
            print('\n%s:' % label)
            for r in rows:
                print('  ' + r)

    ok = not missing and not sized and not wrong and not kind
    if extra and not a.allow_extra:
        ok = False
    print('\n%s' % ('MATCH' if ok else 'DRIFT'))
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
