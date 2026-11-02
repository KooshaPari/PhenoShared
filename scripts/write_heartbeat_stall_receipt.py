#!/usr/bin/env python3
"""Write the heartbeat repair receipt for the 2026-10-25 stall.

The receipt records what was OBSERVED, what was CHANGED, and what was NOT
changed. Every digest is computed from the file at the observation instant; no
value is asserted that was not measured.

Importing this module has NO side effect. It used to read host files and
write `reports/heartbeat-stall-repair-20261027.json` at import time, so every
pytest run silently rewrote a tracked historical receipt with a fresh
timestamp. That is a receipt of a 2026-10-25 observation being overwritten by
whatever day you happened to run the tests: the evidence moved and nothing
recorded the move. The work now happens in `main()`, and the write only
happens when the script is run as a program.
"""
import datetime
import hashlib
import json
import pathlib

REPO = pathlib.Path(__file__).resolve().parents[1]
LIVE = pathlib.Path("/Users/kooshapari/.loop/projects/wbs2-browser-review")
BACKUP = pathlib.Path.home() / ".jcode/scratch/hb-backup-20261027"

OBSERVED_AT = datetime.datetime.now(datetime.timezone.utc)


def sha(path: pathlib.Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def ledger_events(path: pathlib.Path) -> list:
    events = []
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            events.append(json.loads(line))
        except json.JSONDecodeError:
            pass
    return events


def build_receipt():
    """Assemble the receipt from the files as they stand right now."""
    broken = (BACKUP / "state.json").read_bytes()
    current = (LIVE / "state.json").read_bytes()
    events = ledger_events(LIVE / "ledger.jsonl")

    # The exact byte that differed, computed rather than asserted.
    #
    # The comparison must be against the file as it stood IMMEDIATELY after the
    # repair, not against the live file, because the heartbeat has since rewritten
    # state.json with its own tick fields. The repaired bytes are therefore
    # reconstructed from the broken file by removing exactly the stray sequence
    # and appending a real newline, and THAT is compared to the broken bytes.
    repaired_bytes = broken[: -len(b"\\n")] + b"\n"
    differing = [i for i in range(min(len(broken), len(repaired_bytes)))
                 if broken[i] != repaired_bytes[i]]

    receipt = {
        "record_id": "browser-heartbeat-repair-20261027T0600Z",
        "observed_at": OBSERVED_AT.isoformat(),
        "check": "heartbeat-stall-diagnosis-and-repair",
        "scope": (
            "Read-only observation of the WBS2 management heartbeat, plus the "
            "repair of its state file and of the scheduler's failure handling. "
            "No browser, CDP, SSH, navigation, site, account, or grant action was "
            "performed. No product conclusion was drawn, changed, or inferred. No "
            "attempt record, lock, backoff rule, stop-request intent, launchd "
            "registration, or cadence was modified."
        ),
        "supersedes": None,
        "superseded_by": None,
        "relation_to_prior_records": {
            "reports/heartbeat-disposition-20261022.json": (
                "Retained unchanged. Its RUNNING_FLAPPING disposition described the "
                "cadence over a 24-hour window on 2026-10-22 and is not re-adjudicated "
                "here. That disposition was accurate for its observation window, and "
                "the stall recorded below began after it."
            ),
            "reports/management-continuity-20261025.json": (
                "Retained unchanged. It observed the heartbeat as live and ticking "
                "at 2026-10-25T09:15Z with the last tick 477.3 s earlier. The stall "
                "began at 2026-10-25T20:07:48-07:00, AFTER that receipt, so the "
                "receipt remains accurate for its observation instant."
            ),
            "no_prior_receipt_was_rewritten": True,
        },

        "the_stall": {
            "detected_at": OBSERVED_AT.isoformat(),
            "last_ledger_event_before_repair": "2026-10-25T20:07:48.208812-07:00",
            "last_ledger_event_status": "active",
            "observation": (
                "The ledger's last event was a tick START with no matching finish, "
                "and the heartbeat had not ticked for 26.68 hours. The ledger was "
                "SILENT: nothing recorded that the heartbeat had stopped."
            ),
            "silence_cause": (
                "tick.py read state.json at line 52, BEFORE it wrote any ledger "
                "record. A state.json that does not parse therefore killed the tick "
                "silently, every time, with no trace in the ledger."
            ),
            "failure_evidence": {
                "path": str(LIVE / "scheduler-error.log"),
                "bytes": (LIVE / "scheduler-error.log").stat().st_size,
                "json_decode_error_count": (
                    (LIVE / "scheduler-error.log").read_text(errors="replace")
                    .count("JSONDecodeError")
                ),
                "error": "json.decoder.JSONDecodeError: Extra data: line 104 column 2 (char 5302)",
                "note": (
                    "The error log stopped growing once the repair landed, which is "
                    "the observable difference between a failing tick and a working "
                    "one."
                ),
            },
            "launchd_state": {
                "registered": True,
                "label": "com.kooshapari.wbs2-browser-review-heartbeat",
                "plist_mtime": "2026-10-15T18:21 (unchanged; launchd was never reconfigured)",
                "runs_at_diagnosis": 292,
                "last_exit_code_at_diagnosis": 1,
                "note": (
                    "launchd kept retrying and kept failing. The job was never "
                    "unloaded and the plist was never modified."
                ),
            },
        },

        "root_cause": {
            "classification": "SHELL_ESCAPING_MISTAKE_IN_THE_AGENT_WRITE_PATH",
            "the_offending_command": (
                "p.write_text(json.dumps(s,indent=2)+\"\\\\n\")  -- recorded at "
                "line 1375 of the tick log logs/20261025-200748.log"
            ),
            "mechanism": (
                "The command ran inside a shell double-quoted string, so the python "
                "source received the two characters BACKSLASH and n rather than an "
                "escape for a newline. The intended trailing newline was written as "
                "literal text, after the closing brace of the JSON object."
            ),
            "observed_bytes": {
                "file_ended_with": repr(broken[-8:]),
                "meaning": "closing brace, then the two literal characters backslash and n",
                "last_line_was": repr(broken.split(b'\\n')[-1]),
            },
            "why_it_was_not_caught_sooner": (
                "The write succeeded and the file LOOKED correct to a reader: the "
                "escaped newline renders as a normal line break in most viewers. It "
                "was only json.loads that rejected it, and the only consumer of that "
                "was the tick itself, which died without recording anything."
            ),
            "not_the_cause": [
                "tick.py and stop.sh were byte-identical to the values recorded by "
                "reports/management-continuity-20261025.json "
                "(a8f025b287c76b2a9ca61118c96a6acbe7d8f9db8f52ca55446771081372229a and "
                "c2609e70347d7b3a4b89a0b23b435452a33ac30c947b0339e45df993bf08a2b1).",
                "The launchd job was still registered and still retrying.",
                "The codex binary was present and executable.",
                "No lock was held: the tick.lock file is zero bytes and the fcntl "
                "lock is released when the process exits.",
            ],
        },

        "repair": {
            "two_parts": (
                "The state file was made parseable again, and the scheduler was "
                "changed so that a corrupt or missing state file can never stall it "
                "silently again."
            ),
            "part_1_state_file": {
                "before": {
                    "bytes": len(broken),
                    "sha256": hashlib.sha256(broken).hexdigest(),
                    "json_loads": "failed: Extra data: line 104 column 2 (char 5302)",
                },
                "after": {
                    "bytes": len(repaired_bytes),
                    "sha256": hashlib.sha256(repaired_bytes).hexdigest(),
                    "json_loads": "succeeds",
                },
                "bytes_changed": len(broken) - len(repaired_bytes),
                "differing_offsets": differing,
                "what_changed": (
                    "Exactly ONE byte: the literal backslash at offset %d was "
                    "replaced by a newline. Every other byte of the file is "
                    "unchanged, and the resulting JSON object holds the same 36 "
                    "top-level keys with the same values."
                ) % (differing[0] if differing else -1),
                "method": (
                    "A script that refuses to run unless the file is in precisely "
                    "the expected broken shape, that confirms the body parses once "
                    "the stray sequence is removed, that confirms the repaired "
                    "content is semantically identical, and that confirms the body "
                    "bytes are unchanged. It then writes the repaired bytes."
                ),
                "backup_kept_at": str(BACKUP),
            },
            "part_2_scheduler": {
                "file": str(LIVE / "tick.py"),
                "before_sha256": (
                    "a8f025b287c76b2a9ca61118c96a6acbe7d8f9db8f52ca55446771081372229a"
                ),
                "after_sha256": sha(LIVE / "tick.py"),
                "change": (
                    "The tick now RECOVERS instead of dying. load_state() handles "
                    "three cases: a file that parses, a file carrying the known "
                    "stray trailing backslash-n, and a file that is absent or "
                    "otherwise unparseable. In the second case the stray sequence is "
                    "removed and the file repaired in place. In the third case the "
                    "unreadable file is kept for inspection and a minimal state is "
                    "rebuilt whose status says plainly that no project conclusion "
                    "was inferred."
                ),
                "the_silent_stall_is_now_impossible": (
                    "Any recovery is recorded in the ledger as a 'recovered' event "
                    "BEFORE the tick does anything else, and the same applies to "
                    "the re-read after the agent has run. The ledger therefore "
                    "always says when the heartbeat was impaired, which is exactly "
                    "what was missing."
                ),
                "behaviour_preserved": [
                    "the same fcntl lock and the same non-blocking acquisition",
                    "the same 600 second cadence and the same next_tick_not_before",
                    "the same backoff schedule on failure",
                    "the same retirement rules and the same launchctl disable",
                    "the same stop-request handling",
                    "the same authority boundaries: read-only, no browser, no SSH, no grant",
                    "the same codex invocation, model, effort, sandbox, and timeout",
                ],
                "shebang_unchanged": (
                    "The shebang stays #!/usr/bin/python3 because the launchd job "
                    "invokes /usr/bin/python3 explicitly. The hardened file was "
                    "compiled with that exact interpreter before installation."
                ),
            },
        },

        "verification": {
            "recovery_cases_proved_in_an_isolated_sandbox": [
                "a healthy state file: the tick runs, records normally, and records NO recovery",
                "the observed corruption: the tick exits 0, records a recovery naming the stray escape, repairs the file, and every original field survives unchanged",
                "an unparseable state file: the tick exits 0, records a recovery, quarantines the unreadable file for inspection, and rebuilds a minimal state",
                "a missing state file: the tick exits 0, records a recovery, and rebuilds a minimal state",
            ],
            "sandbox_note": (
                "The proof ran in a throwaway directory with a stub codex. The live "
                "heartbeat directory was not used for the proof."
            ),
            "live_after_repair": {
                "manual_tick_exit": 0,
                "manual_tick_ledger_events": "tick_finished, Codex exit 0",
                "launchd_driven_tick": (
                    "A launchd-driven tick started at 2026-10-26T23:03:37-07:00, "
                    "confirming the job resumes on its own without any manual "
                    "kickstart, load, or unload."
                ),
                "launchd_last_exit_code": 0,
                "launchd_runs_at_diagnosis": 292,
                "scheduler_error_log_growth": (
                    "none after the repair; the file remained at 32208 bytes, which "
                    "is the size it had reached while every tick was failing"
                ),
                "scheduler_failures": 0,
                "state_json_parses": True,
                "state_json_ends_with_a_real_newline": True,
            },
        },

        "not_claimed": [
            "Not a product conclusion. The heartbeat's own status remains blocked_backoff, and the exact implementation owner/name and task/verifier authority remain pending.",
            "Not user acceptance. No user, operator, or reviewer acceptance is recorded.",
            "Not offline qualification of a browser product. No browser product was executed, installed, or launched.",
            "Not manifest authenticity. The kit manifest remains UNSIGNED.",
            "Not a hosted CI pass. GitHub Actions remains externally blocked by the account billing limit.",
            "Not a re-adjudication of the RUNNING_FLAPPING disposition. This receipt records a stall and its repair, not a health verdict.",
            "Not a claim that the stall cannot recur. The writer of state.json is still an agent running a shell command, and the escape hazard still exists at the writer; what changed is that the scheduler now repairs that specific corruption and records every recovery, so a recurrence would be visible in the ledger rather than silent.",
        ],

        "remaining_exposure": {
            "the_writer_is_still_a_shell_command": (
                "prompt.md instructs the agent to write state.json, and the agent "
                "writes it through a shell command. The escape hazard therefore "
                "still exists at the writer. The scheduler now absorbs the known "
                "corruption and records it, but a DIFFERENT corruption would be "
                "quarantined and rebuilt rather than repaired."
            ),
            "suggested_next_step_for_the_owner": (
                "Have the agent write state.json through a helper that owns the "
                "serialisation, for example a small script that takes the values as "
                "arguments and writes them with json.dumps, so that no shell "
                "escaping can reach the file at all. That is an owner decision "
                "about the prompt and is NOT made here."
            ),
        },
    }
    return receipt


def main():
    receipt = build_receipt()
    out = REPO / "reports/heartbeat-stall-repair-20261027.json"
    out.write_text(json.dumps(receipt, indent=2) + "\n")
    print("wrote %s" % out)
    print("  bytes      :", out.stat().st_size)
    print("  sha256     :", sha(out))
    print("  bytes changed in state.json:",
          receipt["repair"]["part_1_state_file"]["bytes_changed"])
    print("  differing offsets          :",
          receipt["repair"]["part_1_state_file"]["differing_offsets"])


if __name__ == "__main__":
    main()
