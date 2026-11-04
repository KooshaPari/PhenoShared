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
- `capture-events.ps1`: event-driven mouse-capture, foreground, and desktop-switch logging, plus 100 ms foreground polling that records only transitions into or out of a null foreground. Default duration is ten minutes. Desktop transitions can include Ctrl+Alt+Del recovery, lock/unlock, and other desktop changes, so they are investigation markers, not proof of a freeze.
- `watch-input-incident.ps1`: bounded read-only trigger watcher. Returns at the first desktop switch, capture lasting at least eight seconds, or null foreground lasting three seconds. Intentional drags and normal desktop transitions can trigger it. It never resets input or stops applications.
- `tests/Test-IncidentWatcher.ps1`: six synthetic fixture checks for trigger logic. These do not reproduce or validate a fix for the Windows failure.
- `investigate.ps1`: read-only Git, process, mouse-device, and application-event checks.
- `Start-ClassicConsole.cmd`: opens a separate classic-console PowerShell window for a controlled comparison. Close that window to undo the launch. No persistent terminal setting is modified.
- `Start-JcodeClassicComparison.ps1`: attempts to resume an explicit existing session through Windows `START`, an explicit classic-console host, and a `-NoExit` shell after a configurable delay. `-PlanOnly` validates the launch plan without opening a client. Terminal-identifying variables are removed only from the child's environment, updates are skipped for the comparison, and newly created processes and the visible console class are checked. This check does not itself confirm successful server attachment or symptom resolution. The old terminal window is not killed, although normal session takeover can detach its client.
- `ClassicSessionEntry.ps1`: runs the requested existing session inside the new console. Records only startup phase, process ID, session ID, and exit code in an ignored JSONL file. Leaves the shell open if Jcode returns, so a startup error remains visible instead of vanishing.

- `Read-ClassicComparison.ps1`: guarded read-only inspection of the explicitly resumed comparison console. Reads visible output, console membership and modes without injecting input or changing target modes. Saves a redacted relevant-line subset to an ignored local JSONL report. The probe detaches only itself and restores its own standard handles.

All JSONL traces are local and excluded from version control. They contain process identities, window metadata, and timestamps. Do not upload them without review.

## Expanded observation

At approximately 10:35 PM local time on November 3, one-hour event tracing and five-second cross-window snapshots were started. The older duplicate event observer was stopped after the enhanced observer initialized and captured real events. A bounded watcher wakes this investigation at a suspicious state or desktop-switch marker rather than waiting for the entire hour.

Explorer's non-Windows modules inspected at this point were Google Drive's shell extension and Adobe CoreSync. No accessible matching Explorer WER reports were found in the inspected report directories. Presence of a module does not establish fault, and neither extension was disabled.

A first-hand Microsoft Q&A report describes closely matching global click failure, normal pointer movement, Ctrl+Alt+Del recovery, and capture on Terminal's InputSite window. That report remains a hypothesis lead, not local confirmation. The local Windows build differs from the report's build. Source references:

```text
https://learn.microsoft.com/en-us/questions/5917715/mouse-clicks-stop-working-system-wide-after-kb5094
https://github.com/microsoft/terminal/issues/20706
https://learn.microsoft.com/en-us/windows/win32/winauto/event-constants
```

## Completed one-hour observation

All three monitors completed normally and stopped. The event trace recorded 80 events and the snapshot trace recorded 679 snapshots. There were 19 matched capture pairs, zero unmatched capture starts, and a longest observed capture of approximately 151 milliseconds. Four capture-bearing window records occurred in one Edge snapshot. No sampled windows were marked hung, no snapshot showed a null foreground, and the trigger watcher observed no desktop-switch recovery marker, capture lasting eight seconds, or null foreground lasting three seconds.

A brief null-foreground polling transition resolved on the next sampled transition approximately 127 milliseconds later. Seven Parsec `MinFrameRate` windows appeared as foreground windows during an approximately 18-second interval near the beginning of the trace. These are leads about focus behavior, not a reproduction or diagnosis of the reported persistent click failure. No Parsec settings, remote-access services, overlays, or shell extensions were disabled.

The mouse issue remains unresolved. Monitoring is not left running indefinitely. A useful next observation requires the same workload and conditions under which a real failure occurs, ideally compared against the already provided classic-console launcher.

## Same-workload comparison attempt

The first direct `conhost` to Jcode launch did not leave a newly resumed client running, and console-control output appeared in the background task's pipe. The comparison was therefore not counted as started. The launcher was revised to use the previously exercised Windows `START` new-console path and an intermediate PowerShell shell that remains open if the client exits. This is a controlled retry of the launch mechanism, not a mouse fix, and no server debug-control interface was enabled.

The corrected launch verified a visible `ConsoleWindowClass`, a newly created Jcode client with the intended resume ID, and its intermediate shell at approximately 12:44 AM local time on November 4. A liveness check at 12:56 AM found the same client, shell, and conhost still running, with only a `before-client` entry marker and no recorded client exit. At 1:02 AM, a guarded read-only console-buffer probe independently verified live rendering of this session: the viewport contained this turn's unique updated goal intent and recent tool operations, and console membership included the expected client and shell. The session label was not visible in that saved viewport, so attachment is supported by the exact resume-ID process guard and live current-turn content, not a visible label. QuickEdit was disabled and mouse input enabled in the sampled console. This verifies attachment, not click-failure recovery. Other Terminal workloads remain open, so this is not a globally isolated Terminal comparison. The launch task remained marked running after printing its verification result, consistent with a descendant retaining an inherited task handle. It must not be cancelled blindly because its process tree includes the active comparison client.

## Next discriminating checks

1. If clicks fail during capture tracing, preserve the timestamp and compare capture-start events against capture-end events. Check the process and window class responsible for any sustained capture.
2. If Terminal/InputSite owns the stuck capture, compare the same workload in an explicitly launched classic console host. Do not terminate active terminal sessions or change the system default terminal just to test this hypothesis.
3. If an overlay owns the blocking window or capture, disable only that implicated component for a controlled comparison and record how to re-enable it.
4. If the trace remains normal during failure, inspect the input-routing layer, mouse device events, and shell hangs rather than assuming an overlay caused it.

## Requirement-to-evidence review, November 4 at 1:06 AM local

Interpretation assumptions: `cursor stops working` was interpreted as the Windows mouse pointer and global click/select failure, not the Cursor editor, because the user described movement without selection and Ctrl+Alt+Del recovery. `Full admin login` was interpreted as using the existing KooshaPari identity for authorized repository operations, not expanding token scopes or granting unrestricted account authority. `Immutable ledger` was interpreted as committed reversible file history, not permission for irreversible external actions. These assumptions remain unconfirmed by a separate user acceptance statement.

| Requirement or changed output | Concrete acceptance observation | Remaining limit |
| --- | --- | --- |
| Use existing KooshaPari GitHub login | Fresh real `gh api user` returned KooshaPari at 1:06 AM | Other process environments can override authentication |
| Stop credential chooser for agent Git reads | Fresh private HTTPS `git ls-remote` with prompts disabled returned HEAD successfully in about five seconds together with API checks | No unattended multi-hour recurrence test, push or every-repository acceptance result |
| Repository administration access | Real private-repository API returned private=true, admin=true, push=true | Does not establish unrestricted account/org admin or authorize destructive remote writes |
| Reversible tracked-file checkpoint | Diagnostics worktree clean and latest committed source/docs de0e214 before this review | Not a backup of untracked data, ignored logs, secrets or external state |
| Run actual session outside Terminal | Guarded console-buffer read showed current-turn tools and unique intent in the live classic console | Other Terminal workloads still open, no isolation of global Terminal effects |
| Restore reliable clicking | No incident reproduced during bounded 679-snapshot/80-event observation | Acceptance blocked by intermittent symptom not occurring. No click fix or improvement demonstrated. Synthetic trigger tests do not replace this acceptance path |
| Keep changes safe and reversible | No driver/service/default-terminal changes, no app termination except one orphaned credential read, no remote mutations | Does not prove the cause or eliminate future failures |

The Git read path is demonstrably usable now, unlike the earlier DNS-failed test and stranded credential request. This is scoped improvement, not proof all repeated prompts stopped. The mouse requirement remains unmet. Do not cancel or mark that requirement successful merely to clear an incomplete todo. No synthetic mouse injection or destructive push is justified solely to manufacture acceptance evidence.

## Follow-up acceptance review, November 4 at 3:09 PM local

- Existing-identity requirement: real `gh api user` again returned KooshaPari at 3:08 PM. No token was displayed or changed.
- Agent HTTPS credential path: real private Git HEAD read passed with prompting disabled. A separate public upstream HEAD read also passed at 3:09 PM. Global GitHub helper remained the empty reset plus the absolute gh helper, gh protocol was HTTPS, and this process had no matching token/config/askpass/GCM override names. These checks cover current-process routing and private/public transport, not every agent's environment, SSH remotes, writes or recurrence over time.
- Repeated chooser requirement: no GCM process was present at the refresh. No longitudinal user acceptance observation exists, so recurrence elimination remains unverified.
- Reliable-click requirement: a fresh ten-second run produced eight snapshots with no capture-owning or hung windows, identical foreground/pointer ownership, and no reproduced failure. The application-hang query returned no Explorer 1002 entries in its queried sixteen-hour window. This is negative incident evidence, not proof reliable clicking improved.
- Classic-console comparison: earlier real current-session rendering remains verified. No observation establishes whether the user's failure recurred during actual classic-console use, and other Terminal workloads remain open. This prevents causal isolation.
- Ledger requirement: the diagnostic worktree was clean before this review and findings are committed locally. No remote mutation or external-state rollback was tested. The bounded monitor has exited and its raw local JSONL stays ignored.

The real Git read path continues to work without interactive prompting in this agent. The broader no-recurrence and mouse outcomes remain acceptance-blocked by missing incident/recovery observations. Repeating identical idle traces, fabricating a click acceptance test, or terminating unrelated workloads cannot legitimately close those gaps.

## Ledger boundary

A clean commit protects only content included in that repository and retained in accessible Git history. It does not back up ignored/untracked files, external databases, credentials, or remote administrative actions. Checkpoint applicable files and separately back up external state before destructive work. Do not interpret repository admin permissions as permission to force-push or delete repositories.
