# Git authentication and Windows input investigation

## Confirmed changes and results

- GitHub and gist HTTPS credentials now use the existing GitHub CLI login through `gh auth setup-git --hostname github.com`.
- Active GitHub identity: KooshaPari.
- Authenticated read access to a private owned repository passed with interactive prompting disabled on November 3, 2026 at approximately 9:50 PM local time (UTC-08:00).
- GitHub reported admin and push permissions on the five owned repositories sampled. This is not a claim of unrestricted organization, enterprise, or account administration.
- Closed one orphaned `git-credential-manager get` process created at 4:34 PM on November 3. Its original caller was gone. No repository writes, token revocations, or permission expansion were performed.
- An earlier test failed at DNS resolution. A later DNS lookup and both public and private Git transport tests passed.

## Credential rollback

Before this investigation, the user-level `C:\Users\koosh\.gitconfig` file was absent and the system Git credential helper was `manager`. The setup added host-specific helper lists with an empty reset entry followed by the `gh` helper.

To revert only these helper settings, not other future Git configuration:

```powershell
git config --global --unset-all credential.https://github.com.helper
git config --global --unset-all credential.https://gist.github.com.helper
```

This restores the inherited GCM behavior, including its account-selection UI. Do not remove the entire Git configuration file or delete stored credentials.

## Mouse status: unresolved

Observed environment:

- Windows 11 Pro Insider Preview build 28120.
- Windows Terminal stable 1.24.11911.0 and Preview 1.25.1912.0 were running.
- NVIDIA Overlay, several PowerToys utilities, and Parsec were running. Their presence alone is not evidence of fault.
- Application event 1002 recorded Explorer hangs on November 3 at 3:55:33, 3:56:36, and 3:57:15 PM local time. Causation is not established.
- The first three-minute cross-window observation produced 69 snapshots with no sampled stuck mouse buttons, mouse capture, or hung windows. The user-reported failure was not reproduced.
- A longer read-only WinEvent trace observes foreground changes and mouse-capture start/end transitions, including window classes. It does not record keyboard input or window titles and does not intercept or modify mouse input.
- The initial event observer triggered an inactivity warning and was cancelled. Its partial trace is not a complete observation period. The observer was revised to use a dedicated message-pump thread, a thread-safe event queue, bounded pumping, and explicit stall detection. A 40-second timed run completed successfully, and a subsequent run captured real paired Edge mouse-capture events. A later warning occurred while observer threads remained alive and sleeping, with no new input events. An unchanged event-count heartbeat may be deduplicated by the task runner, so future heartbeats advance by elapsed seconds even during idle periods. The warnings alone do not establish that either observer actually hung.
- Completed ten-minute trace: 31 events, including 13 mouse-capture start/end pairs, all from Edge. The longest observed capture was approximately 254 milliseconds. No unmatched capture starts or Terminal/InputSite capture events were recorded. This observation did not reproduce the reported failure and does not establish a cause or a fix.
- A separate classic-console comparison window was launched with `conhost.exe`. Existing sessions and the Windows default terminal were not changed. This verifies the comparison host launches, not that the click issue is fixed.

Diagnostic scripts:

- `input-state.ps1`: foreground-only button and capture sampling.
- `window-input.ps1`: cross-window capture, hung-window, and pointer-owner sampling.
- `capture-events.ps1`: event-driven mouse-capture transition logging. Default duration is ten minutes.
- `investigate.ps1`: read-only Git, process, mouse-device, and application-event checks.
- `Start-ClassicConsole.cmd`: opens a separate classic-console PowerShell window for a controlled comparison. Close that window to undo the launch. No persistent terminal setting is modified.

All JSONL traces are local and excluded from version control. They contain process identities, window metadata, and timestamps. Do not upload them without review.

## Next discriminating checks

1. If clicks fail during capture tracing, preserve the timestamp and compare capture-start events against capture-end events. Check the process and window class responsible for any sustained capture.
2. If Terminal/InputSite owns the stuck capture, compare the same workload in an explicitly launched classic console host. Do not terminate active terminal sessions or change the system default terminal just to test this hypothesis.
3. If an overlay owns the blocking window or capture, disable only that implicated component for a controlled comparison and record how to re-enable it.
4. If the trace remains normal during failure, inspect the input-routing layer, mouse device events, and shell hangs rather than assuming an overlay caused it.

## Ledger boundary

A clean commit protects only content included in that repository and retained in accessible Git history. It does not back up ignored/untracked files, external databases, credentials, or remote administrative actions. Checkpoint applicable files and separately back up external state before destructive work. Do not interpret repository admin permissions as permission to force-push or delete repositories.
