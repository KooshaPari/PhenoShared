# Exact agent identity on native Windows HC — evidence (2026-11-23T23:56Z)

The question this answers: after Herdr Core on native Windows brings a pane back to its shell, can
the restore restart the **same** conversation, for both jcode and kcode, with the identity read from
the harness itself and **no `--resume` in the argv at save time**?

Answer: **yes, measured.** `VERDICT ... PASS= True` from `hc-ids.py` (kept beside this file) against
core `0.1.22` on the desk, over `\\.\pipe\herdr-core-koosh-default.sock`.

Two scratch terminals were created for the run and killed at the end; the 30 live panes were never
addressed. Only HC APIs were used: `terminal.run`, `terminal.send`, `terminal.get`, `terminal.kill`,
`machine.exec` (to stop a leftover agent), plus reads of the harnesses' own store files on disk. No
screen of the operator's was captured.

## The run (`hc-ids9.log`)

```
STEP4b_IDS  ids-j t7m pid 43260 session_vole_1795478078363_e5fd0e23054bce85
            ids-k t7n pid 37216 session_mizaru_1795478078301_c9adf68a9dc438fd
            (both derived from client_sessions/<pid>; neither argv carries --resume)

STEP5c_EXACT ids-j saved_with_this_id=1 kind=agent agent=jcode
             executable=C:\Users\koosh\AppData\Local\jcode\bin\jcode.exe
STEP5c_EXACT ids-k saved_with_this_id=1 kind=agent agent=kcode
             executable=C:\Users\koosh\w6-install\bin\kcode.exe

STEP6_QUIT  ids-j jcode.exe still up -> STEP6_KILL (taskkill /T /F)
            ids-k back at pwsh.exe
STEP6b_STORE ids-j persisted .jcode\sessions\session_vole_….json
             ids-k persisted .kcode\sessions\session_mizaru_….json
STEP7_IDLE  both panes foreground == pane root (pwsh.exe) -> IDLE_SHELL=True

STEP9  restore rc=0, sent:
       t7m  & C:\Users\koosh\AppData\Local\jcode\bin\jcode.exe --resume session_vole_…
       t7n  & C:\Users\koosh\w6-install\bin\kcode.exe          --resume session_mizaru_…

STEP10_AFTER ids-j fg jcode.exe pid 7724  (was 43260)
             argv [ …\jcode.exe, --resume, session_vole_… ]  EXACT_ID_IN_ARGV=True
             DERIVED_AFTER (jcode, session_vole_…)           SAME_SESSION=True
STEP10_AFTER ids-k fg kcode.exe pid 25444 (was 37216)
             argv [ …\kcode.exe, --resume, session_mizaru_… ] EXACT_ID_IN_ARGV=True
             DERIVED_AFTER (kcode, session_mizaru_…)          SAME_SESSION=True

VERDICT restored_with_exact_id=['ids-j','ids-k'] PASS=True
```

`SAME_SESSION` is not the argv repeating itself: after the restore the harness wrote a *new*
`client_sessions/<new pid>` file, and that file holds the same id. The pane's new pid, its argv and
the harness's own pid→session record all agree.

## Three defects this run exposed, and what fixed them

1. **A pane root named only by `argv` looked like a running agent.** `is_pane_shell` and the HC idle
   rule tested `name`/`argv0` only, so a `terminal.run(argv=[pwsh.exe])` pane was read as busy, the
   idle wait never satisfied, and the desk suite failed with `TEST_EXIT=101` while its tail showed
   only passing lines. Both now fall back to `argv.first()`. Desk `cargo test --lib`: 63 passed,
   0 failed.
2. **A bare quoted path is not a command to PowerShell.** `"C:\…\jcode.exe" --resume <id>` typed
   into `pwsh` is a string expression that is *printed*; measured directly on a scratch pane, the
   line appeared on screen and nothing started. `winapp::shell_line` now prefixes `& ` for
   `pwsh`/`powershell` only (`model::is_powershell_name`); `cmd.exe` and POSIX shells are byte-for-byte
   unchanged, because `&` at the start of a `cmd.exe` line is a syntax error.
3. **An agent killing itself leaves nothing to resume.** `--resume <id>` against a session the
   harness never wrote answers `No session found matching '<id>'` (measured, same pane). When each
   harness writes `sessions/<id>.json` is its own business and was measured later, not assumed:
   `kcode` holds one while it runs, `jcode` did not hold one a minute into a session but held one
   later, and `kcode` also keeps a `<id>.bak` beside it. See `RESUMABILITY.md` in this folder, whose
   first version of this claim ("jcode writes it when the TUI quits, kcode only after a completed
   turn") was falsified by a probe.

## Open, honestly

1. **A session killed without a graceful quit is not resumable, and the restore now refuses it
   rather than concealing it.** `session_store::missing_record` checks the harness's own store at
   restore time: when the store holds no record for the id, the pane is pushed into `refused` with
   the store and the id named, and nothing is typed. Save time warns the same way instead of staying
   silent. Proven on the desk by `hc-durable4.py` (`VERDICT ... PASS= True`); the remaining
   unknowns, including a crash before the first write and `jcode` under the same probe, are listed
   in `RESUMABILITY.md`.
2. **`terminal.send` with `if: idle` was not exercised here.** Both panes were silent shells and took
   the ungated path. The gated path is covered by the three `send_params` unit tests only.
3. **Only these two programs were proven.** `allowed_programs` naming `jcode.exe`/`kcode.exe`; other
   agents (claude/codex/gemini) are derived by the same code but were not run on the desk.

## Reproduce

```
ssh desk
# build and run the probe (both .bat files must already be on the desk)
C:\Users\koosh\rundesk.bat      # cargo build --release -> PROBE_EXIT
python C:\Users\koosh\hc-ids.py # writes C:\Users\koosh\hc-ids9.log
```
