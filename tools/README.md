# Offline evidence qualification tools

This directory supports the canonical audit. It is not adoption of the browser platform, a browser implementation, or a fork. Python 3.9+ standard library is sufficient; no packages, network, browser, SSH, secrets or imported kit code are used.

## Inspect a preserved attach evidence bundle

```sh
python3 tools/evidence_audit.py /absolute/path/to/bundle --output /absolute/path/outside-bundle/report.json
python3 -m unittest discover -s tests -v
```

The input contract is `RESULT-HASHES.json`, a nonempty object mapping relative regular-file paths to lowercase SHA256 values. Every listed record must match, and reservation, outcome and cleanup JSON must be present in that manifest. Paths containing `..`, absolute paths, and symlinks are rejected. The tool reads inputs only. Output must be outside the bundle both lexically and after resolution, and its path/components must not be symlinks; JSON is written atomically with flush/fsync before replacement. Exact manifest and input hashes, evaluator version, observation time and limitations are retained. The timestamp is observation metadata; the remaining result is deterministic for unchanged inputs.

Disposition is separate from cleanup and integrity:

| Disposition | Meaning | Exit |
| --- | --- | --- |
| NOT_INVOKED | Consumed allowance records zero invocations without a claimed CLI result | 0 |
| ATTACH_FAILED | One recorded CLI dispatch returned nonzero with consistent failed outcome | 1 |
| UNQUALIFIED_SUCCESS_EXIT | CLI returned zero; browser identity and full success remain unproven | 2 |
| UNKNOWN | Missing, malformed, changed, contradictory or incomplete evidence | 2 |

Exit 0 means an internally consistent no-invocation disposition, never browser success. Cleanup is `RECORDED_CONFIRMED` only when saved outcome and cleanup records agree, no cleanup errors remain, stop returned zero, and MainPID is zero in an inactive/failed service record. These are historical records, not live process inspection. Cgroup emptiness and browser shutdown must still be reviewed independently.

A local hash manifest is not signed provenance. A matching package hash does not establish binary/source equivalence, authentic execution, whole-browser containment, site-task success, current cleanup, or user value. Arbitrary successful binding objects never qualify success. The tool deliberately cannot dispatch or retry an attach and contains no approval bypass.

## Verified observation

The 2026-10-17 corrected candidate bundle `browser-replacement-attach-candidate-20261017-0405-d2491f5d` was inspected without runtime operations. All 29 manifest records matched; disposition was `ATTACH_FAILED`, with historical cleanup `RECORDED_CONFIRMED`. The explanatory source diagnosis is distinct from that recorded failure. Preserve the original evidence and treat any correction as a separately tested candidate.
