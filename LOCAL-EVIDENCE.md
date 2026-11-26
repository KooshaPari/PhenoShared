# Local evidence - Remember hook JSON candidate

Captured 2026-11-05, Pacific time. Scope: isolated worktree `C:/Users/koosh/remember-json-escape-work`. Changes remain uncommitted. No HOME or CODEX_HOME overrides, live config changes, screenshots, or publication were used.

## Current status

BLOCKED for publication: the byte-preserving parser adds a substantial measured hot-path cost, the exact process budget has not been established, failure reporting remains best effort, and review/actual-ref packaging are incomplete. `scripts/hook-json-fields.py` is an earlier unused untracked prototype; `scripts/hook-json-byte-prototype.py` is the current parser.

## Current native warm path

On native Windows Git Bash with Python, six warm PostToolUse samples per tree were interleaved after warmup. Each used an isolated project, a real 10-line transcript, a high save threshold, and checked for a transcript-scan sidecar after every invocation. Sidecar presence does not establish each invocation rewrote it.

| Tree | Median | Minimum | Maximum | Samples |
|---|---:|---:|---:|---:|
| Baseline | 412.80 ms | 302.52 ms | 679.03 ms | 6 |
| Current candidate | 1098.22 ms | 814.29 ms | 1329.51 ms | 6 |

Candidate is approximately 2.66 times baseline in this small, variable sample. No actual live harness event was exercised. Windows Git strace, invoked on a disposable Bash `true` process, returned 3221225477 (0xC0000005); exact process counts remain UNKNOWN. WSL `strace` was unavailable.

## Byte-reading and parser alternatives

WSL Bash `read -d '' -n 8` preserved a literal LF and stopped at NUL in small direct probes, whereas the existing `read -N` drops NUL. Native Git Bash reading a 64 KiB pipe, three samples: delimiter-aware `read -n` median 2643.80 ms, max 2746.73 ms; existing `read -N` median 81.68 ms, max 231.37 ms. These timings exclude JSON lexing. This is not evidence of a viable fork-free parser.

Native jq and Python direct startup with a small JSON input, six samples each: jq median 317.01 ms, max 538.47 ms; Python median 288.80 ms, max 469.00 ms. This is not a whole-hook comparison and jq duplicate-key/byte semantics were not validated. Inspected hook manifests and docs expose stdin; no existing long-lived parser integration was established.

## Verification

- WSL focused suite: 158 passed before the latest doctor no-read refinement; five later marker-focused tests passed after that refinement.
- WSL actual `doctor.sh` invocation in an isolated project reported the host-level marker with exit 0; no HOME override. This verified diagnostic visibility, not live product health.
- WSL detached SessionEnd exercised the real save-session.sh through the existing fixture with a stubbed pipeline; extraction and stub summarizer calls passed. This is not live model summarization.
- Native Git Bash isolated witness passed 13 earlier full-entry cases including valid escaped Unicode, raw LF/NUL negatives, detached parent/child input and valid 40 KiB SessionStart. The revised fixed-marker native detached witness passed 2/2 before the latest wording-only doctor refinement. This is not an actual harness event.
- Fresh interpreter selection probes with stdin redirected from /dev/null. A consuming-interpreter shim negative control passed: no retry on the consumed stream and no project store creation.
- Synthetic release assembly from an LF-normalized archive plus WIP files included parser/helper/doctor and passed check_release_tree (87 files, 720089 bytes). It is not built from an actual commit/ref; scanner emitted REVIEW warnings for eval in the helper and compiled hooks.

## Remaining limitations

- Detached diagnostics use a fixed TMPDIR marker, created once with noclobber and mode 0600 on POSIX. Doctor does not open/read it and describes it as possibly incomplete, historical, or from another project. First creation can mask later failures; inaccessible or different TMPDIR can suppress reporting; marker persists and is not automatically deleted. Native mode/ownership and actual host lifecycle require review.
- Missing interpreter, read timeout, invalid input, or payload above the 8 MiB bound prevents a SessionEnd flush. This fails closed but does not establish no data loss.
- Python startup and version probing add process cost on synchronous hooks. Native fork budget and full CI are UNEXECUTED.
- SessionStart preserves its 32 KiB listener cap while accepting tested valid 40 KiB JSON, subject to the new 8 MiB parse cap.
- The synthetic release assembly and compiled-hook witness are not actual release/CI proof. No independent final approval, commit, push, PR, merge, deployment, or release was performed.

## Follow-up: process-scoped WSL trace

A Fedora strace package was downloaded and extracted into `/tmp/remember-strace-package-LsbJuwzP` with a task-local DNF cache; it was not installed system-wide. Three warm PostToolUse runs per tree used a valid isolated transcript and verified sidecar presence. Baseline produced 3 traced task files per run, with no observed CLONE_THREAD line. Candidate produced 8 per run, including one observed CLONE_THREAD, consistent with 3 baseline processes versus 7 candidate processes plus one candidate thread. The counts include the initial traced hook process. This is a bounded WSL fixture, not the repository's complete release-comparison process gate or a native Windows fork count. It supersedes the earlier note that WSL strace was unavailable.

`save-session.sh` itself requires Python for transcript extraction, prompt construction, model invocation and position saving. A Python-free last flush requires an alternate save pipeline, not just an input decoder. The current fail-closed input path and marker do not preserve or replay a dropped flush.

Latest follow-up: WSL focused parser/marker suite passed 157/157. In the process trace, the baseline fixture execed Bash, tail and wc; the candidate additionally execed Python twice (interpreter probe and parser), alongside shell/task overhead and a Python reader thread. These are fixture-specific observations, not native Windows process counts or full CI proof.

Further detached transport witness: a test host wrote one byte, waited for the SessionEnd parent to exit, sent the remainder, and observed child project-store creation. Passed in WSL and native Windows Git Bash (one test each). This is a simulated process host, not an actual coding-harness event. A WSL no-Python detached test with only Bash/nohup available passed and recorded the generic failure marker, but did not recover the flush.
