#!/usr/bin/env python3
"""Re-pin selected source-lock entries after an intentional source change.

The source lock pins the evidence the docket cites. Each entry carries a
`lock_class` that decides whether a digest mismatch is a defect or an
expected observation:

  STRICT (default)          the digest is an invariant; a mismatch is drift
  GENERATED_ARTIFACT        derived from dossier.json; re-pinned after a
                            dossier edit
  OBSERVED_EVIDENCE_RECEIPT a point-in-time receipt; re-pinned when re-observed
  LIVE_STATE_EXPECTED_TO_DRIFT  mutated by a running loop; recorded as an
                            observation, never validated as an invariant

Re-pinning the wrong class silently converts an observation into a fake
invariant. A LIVE_STATE_EXPECTED_TO_DRIFT entry exists precisely to hold a
STALE digest as evidence that the live file was observed to drift; refreshing
it to the current digest destroys that evidence and hides the drift.

This tool therefore refuses to re-pin a LIVE_STATE_EXPECTED_TO_DRIFT entry at
all. There is no override flag: the guard is an invariant, not a default. An
entry whose class is LIVE_STATE_EXPECTED_TO_DRIFT keeps its committed digest
byte for byte, forever, under every invocation of this tool.

Usage:
    python3 scripts/relock_source_lock.py --path <path> [--path <path> ...]
    python3 scripts/relock_source_lock.py --all-repinable
    python3 scripts/relock_source_lock.py --dry-run --all-repinable
    python3 scripts/relock_source_lock.py --add <path> --lock-class <CLASS> \
        --lock-note <TEXT> [--source-revision <REV>]

Only the named entries are rewritten. Every other entry, including the
LIVE_STATE_EXPECTED_TO_DRIFT ones, keeps its committed digest byte for byte.

--add registers a NEW entry. It is the only way a path enters the lock, so it
carries the same guard as the re-pin path: a LIVE_STATE_EXPECTED_TO_DRIFT
class cannot be introduced, because that class exists to record an observed
drift of a file a running loop already rewrites, and inventing one would
fabricate drift evidence rather than record it. --add also refuses a path that
is already locked (use --path to re-pin it) and requires a lock note, so every
entry states why it is pinned.

Exit codes:
    0  the lock was updated (or would be, with --dry-run)
    2  usage error: bad arguments, unknown path, or a refused re-pin
    3  a named path does not exist on disk
"""
import argparse
import hashlib
import json
import pathlib
import sys
from typing import Optional

ROOT = pathlib.Path(__file__).resolve().parents[1]
LOCK = ROOT / 'reports/state-forward-v1/source-lock.json'

# The class whose digest is an observation, not an invariant.
LIVE_DRIFT_CLASS = 'LIVE_STATE_EXPECTED_TO_DRIFT'

# Classes this tool is allowed to refresh.
REPINABLE_CLASSES = ('STRICT', 'GENERATED_ARTIFACT', 'OBSERVED_EVIDENCE_RECEIPT')


def sha(path: pathlib.Path) -> str:
    """Return the hex SHA-256 digest of a file."""
    digest = hashlib.sha256()
    with path.open('rb') as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b''):
            digest.update(chunk)
    return digest.hexdigest()


def resolve(entry_path: str) -> Optional[pathlib.Path]:
    """Resolve a lock entry path to a file on disk, or None if absent.

    Entries may be repo-relative or absolute local evidence pointers.
    """
    candidate = pathlib.Path(entry_path)
    if candidate.exists():
        return candidate
    relative = ROOT / entry_path.lstrip('/')
    if relative.exists():
        return relative
    return None


def parse_args(argv: list[str]) -> argparse.Namespace:
    """Parse and validate arguments."""
    parser = argparse.ArgumentParser(
        description='Re-pin selected source-lock entries without touching '
                    'LIVE_STATE_EXPECTED_TO_DRIFT entries.')
    parser.add_argument('--path', action='append', default=[], metavar='PATH',
                        help='lock entry path to re-pin; repeatable')
    parser.add_argument('--all-repinable', action='store_true',
                        help='re-pin every entry whose class is re-pinnable')
    parser.add_argument('--dry-run', action='store_true',
                        help='report the changes without writing')
    parser.add_argument('--add', metavar='PATH',
                        help='register a new lock entry for PATH; the file must '
                             'exist on disk and must not already be locked')
    parser.add_argument('--lock-class', metavar='CLASS',
                        help='lock_class for an --add entry; one of '
                             + ', '.join(REPINABLE_CLASSES))
    parser.add_argument('--lock-note', metavar='TEXT',
                        help='why this entry is pinned, stored on the entry')
    parser.add_argument('--source-revision', metavar='REV',
                        help='source_revision recorded on an --add entry')
    args = parser.parse_args(argv)
    if not args.path and not args.all_repinable and not args.add:
        parser.error('name at least one --path, --all-repinable, or --add')
    if args.path and args.all_repinable:
        parser.error('--path and --all-repinable are mutually exclusive')
    if args.add and (args.path or args.all_repinable):
        parser.error('--add cannot be combined with --path or --all-repinable')
    if args.add:
        if not args.lock_class:
            parser.error('--add requires --lock-class')
        if args.lock_class not in REPINABLE_CLASSES:
            parser.error(
                '--lock-class must be one of ' + ', '.join(REPINABLE_CLASSES)
                + '; ' + LIVE_DRIFT_CLASS + ' cannot be introduced')
        if not args.lock_note:
            parser.error('--add requires --lock-note')
    else:
        if args.lock_class or args.lock_note or args.source_revision:
            parser.error('--lock-class, --lock-note and --source-revision '
                         'are only valid with --add')
    return args


def add_entry(lock: dict, args: argparse.Namespace) -> int:
    """Register a new lock entry for a file that exists on disk.

    The entry's digest is computed from the file, never copied from anywhere
    else, so the lock records what the bytes actually are at registration
    time. The LIVE_STATE_EXPECTED_TO_DRIFT class cannot be introduced: that
    class exists to record an observed drift of a file a running loop already
    rewrites, and creating one here would assert drift that was never
    observed.
    """
    path = args.add
    for entry in lock['files']:
        if entry['path'] == path:
            print(f'error: {path!r} is already locked; use --path to re-pin it',
                  file=sys.stderr)
            return 2
    on_disk = resolve(path)
    if on_disk is None:
        print(f'error: path does not exist on disk: {path}', file=sys.stderr)
        return 3
    entry = {
        'path': path,
        'sha256': sha(on_disk),
        'bytes': on_disk.stat().st_size,
        'source_revision': args.source_revision,
        'lock_class': args.lock_class,
        'lock_note': args.lock_note,
    }
    if args.dry_run:
        print(f'would add  {path}  [{args.lock_class}]  '
              f'{entry["sha256"][:12]}  {entry["bytes"]} bytes')
        print('dry run: nothing written')
        return 0
    lock['files'].append(entry)
    LOCK.write_text(json.dumps(lock, indent=2) + '\n')
    print(f'added {path}: [{args.lock_class}] sha256 {entry["sha256"]} '
          f'({entry["bytes"]} bytes)')
    print('re-run scripts/refresh_validation_receipts.py to regenerate the '
          'derived receipts')
    return 0


def main(argv: list[str]) -> int:
    """Re-pin the selected lock entries and report what changed."""
    args = parse_args(argv)
    lock = json.loads(LOCK.read_text())
    entries = lock['files']
    by_path = {f['path']: f for f in entries}

    if args.add:
        return add_entry(lock, args)

    if args.all_repinable:
        selected = [f for f in entries
                    if f.get('lock_class', 'STRICT') in REPINABLE_CLASSES]
    else:
        selected = []
        for requested in args.path:
            entry = by_path.get(requested)
            if entry is None:
                print(f'error: no source-lock entry with path {requested!r}',
                      file=sys.stderr)
                return 2
            selected.append(entry)

    # A live-drift entry is never re-pinned. This is an invariant, not a
    # default that a flag can relax: its stale digest IS the evidence that the
    # live file was observed to drift.
    refusals = []
    for entry in selected:
        if entry.get('lock_class', 'STRICT') != LIVE_DRIFT_CLASS:
            continue
        refusals.append(
            f'{entry["path"]}: class is {LIVE_DRIFT_CLASS}; its digest is an '
            f'observation of drift, not an invariant. Re-pinning it would '
            f'hide real drift. This tool never re-pins this class.')

    if refusals:
        for line in refusals:
            print(f'refused: {line}', file=sys.stderr)
        return 2

    changes = []
    for entry in selected:
        on_disk = resolve(entry['path'])
        if on_disk is None:
            print(f'error: pinned path does not exist on disk: {entry["path"]}',
                  file=sys.stderr)
            return 3
        actual = sha(on_disk)
        size = on_disk.stat().st_size
        cls = entry.get('lock_class', 'STRICT')
        if actual == entry['sha256'] and size == entry['bytes']:
            changes.append((entry, actual, size, False))
            continue
        changes.append((entry, actual, size, True))

    for entry, actual, size, changed in changes:
        marker = 'CHANGED' if changed else 'unchanged'
        print(f'{marker:>9}  {entry["path"]}  '
              f'[{entry.get("lock_class", "STRICT")}]  '
              f'{entry["sha256"][:12]} -> {actual[:12]}  {entry["bytes"]} -> {size}')

    if args.dry_run:
        print(f'dry run: {len(changes)} entries inspected, nothing written')
        return 0

    for entry, actual, size, _ in changes:
        entry['sha256'] = actual
        entry['bytes'] = size

    LOCK.write_text(json.dumps(lock, indent=2) + '\n')
    pinned = sum(1 for _, _, _, changed in changes if changed)
    print(f'wrote {LOCK.relative_to(ROOT)}: {pinned} of {len(changes)} entries '
          f're-pinned')
    print('re-run scripts/refresh_validation_receipts.py to regenerate the '
          'derived receipts')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
