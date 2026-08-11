# Linux canary and PR gate refresh

Refreshed 2026-08-10 04:31 UTC. Read-only refresh; no refs, services, or source were changed.

## Decision

**Not ready to merge or claim a Linux canary.** `19028bc95e9b982f66b0d31a1af75be50c0c0c1b`
is the live remote head of `fix/linux-uninstall-ordering-20260809` and is directly
one commit ahead of live `main` (`1f789a1a579d68448861ed6c5bec5519ee68b843`). There is
no GitHub PR for the branch and GitHub reports no check runs or commit statuses for
that SHA. The only hosted run is scorecard `31339696557`, a `push` event that failed
at creation with zero jobs; it is not evidence for either protected check.

## Exact change scope

```
internal/service/linux_uninstall_test.go  added
internal/service/ownership.go             added
internal/service/ownership_test.go        added
internal/service/service.go               modified
```

## Current preservation and workspace condition

The remote branch still resolves to the candidate SHA, and the GitHub comparison
against the live remote base reports `ahead_by=1`, `behind_by=0`. The previously
recorded dedicated worktree path
`/private/tmp/airlock-linux-uninstall-ordering-20260809` is absent; Git retains only
a prunable linked-worktree record for that path. No worktree was recreated, removed,
or repaired during this refresh. The canonical checkout is independently dirty and
diverged (`main` ahead 3, behind 16), so it was not reconciled or used as canary input.

## Hosted gate

`main` requires one approving review, strict up-to-date status, `ci / lint`, and
`ci / test`; force-pushes and deletions are disabled and linear history is required.
Open a normal PR from this unchanged remote branch, wait for the named checks and
approval, then use protected auto-merge if all gates pass. A PR, green CI, and a
successful disposable canary remain separate requirements.

## Disposable Linux canary prerequisites

1. A non-production Linux account/VM with a working per-user systemd manager
   (`systemctl --user` and its D-Bus session), no existing Airlock state/service,
   and no user data that may be removed.
2. A clean checkout pinned to the SHA above; Go 1.23 and the usual CI tools
   (`git`, `curl`, `systemctl`) available.
3. Before install, capture `systemctl --user status airlock.service` and verify
   that `~/.config/systemd/user/airlock.service` and `~/.airlock/` are absent or
   explicitly disposable.
4. Build and exercise install/status/health, then run `airlock uninstall-service`.
   Verify the service is disabled and inactive, the unit file is removed, and no
   unrelated user unit or data changed. Keep command output and the before/after
   unit/data inventory as evidence.

### Local availability check

This host is macOS/Darwin and has no `systemctl`, so it cannot supply the required
systemd-user evidence. `lima` is installed but has no `default` instance; `colima`
and its Docker socket are stopped. Although Docker and Go 1.23.4 binaries are present,
there is no running local Linux engine to use without starting new infrastructure.
Starting a VM/container or invoking a live service is outside this read-only refresh.

## Exact next action and blockers

With explicit publication authority, open a normal PR from the unchanged remote
branch and wait for `ci / lint`, `ci / test`, one approval, resolved conversations,
and protected auto-merge eligibility. Separately, provide or authorize a disposable
Linux systemd-user host/VM; run the canary there from a clean SHA-pinned checkout and
attach before/after lifecycle evidence. The missing historical local worktree is not
a blocker because the remote branch remains complete and reachable; the absent PR,
absent required checks, and absent real systemd-user environment are the blockers.

The repository CI already runs tests on `ubuntu-latest` and cross-compiles both
`linux/amd64` and `linux/arm64`; it does not prove a real systemd-user lifecycle.
