# Ephemeral qualification candidate integration, 2026-10-17

Candidate-only integration of PR21 into PR12. No default-branch merge, service
installation, deployment, GUI observation, or new runtime qualification.

## Pins and equivalence

- Candidate parent: `7d0aa28ca81bb10c3fa39fd4e245bfe47b781e0b`.
- PR21 reviewed implementation/test/build subject:
  `2f003c7b6e377aea181a62b6cf33dc294c0dd94f`.
- PR21 head: `2c2de3604625d784497062b5990b515ba1fc53b1`.
- Remote default HEAD observed before integration:
  `4cda9fc62d8fece1f28946ca89e2332a531104d2`.
- PR21 descends directly from the candidate parent. Ordinary no-ff merge was
  conflict-free; before adding this receipt its complete index tree equalled
  PR21 head. No source adaptation was necessary.
- Every tracked path outside `docs/`, including all product source, tests,
  manifests, project files and scripts, is byte/mode/path equivalent to both
  the reviewed implementation subject and PR21 head. SHA-256 of the ordered
  NUL-separated non-doc `git ls-tree -r` records: `9f9d9b15051e33c536aea70bae023ffa83a46f3c19171298bb3b875c385dc5e2`.
- Implementation subject to PR21 head differs only by
  `docs/qualification/ephemeral-native-launch-20261017.md` and `.json`.
  Integrated candidate to PR21 head differs only by this receipt.

## Inherited evidence; no green rerun

The source and test tree is unchanged from the reviewed, tested and built subject.
No tests or build were rerun for this history/documentation integration.
`BrowserEnvironmentTests`: 3 passed, 0 failed. CPU macOS Debug build passed.
Those results apply to source `2f003c7b6e377aea181a62b6cf33dc294c0dd94f`.
See [the native launch receipt](ephemeral-native-launch-20261017.md) and
[its artifact/hash record](ephemeral-native-launch-20261017.json).

The owned ad-hoc signed qualification copy had strict verification, positive
mode-marker, five-second owned-process survival, empty PID-scoped socket
snapshot, and TERM cleanup. These are historical observations for that artifact;
integration does not turn them into GUI, actual session, device, distribution
signing, release or user acceptance. Full product acceptance remains open.
PR19's experimental runner was not integrated.

## Preflight

At 2026-10-17 12:50 PDT, PR12 was OPEN draft and PR21 OPEN/MERGEABLE at the
pins above; candidate checkout was clean. Recent commits/open PRs were inspected,
open issues were empty, and Dependabot alerts returned zero. No callable
session_search tool was exposed; prior handoff and memory registry supplied
routing context, while current Git/GitHub state supplied integration authority.
