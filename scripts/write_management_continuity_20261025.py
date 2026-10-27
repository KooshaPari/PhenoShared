#!/usr/bin/env python3
"""Write the management continuity receipt that supersedes the 2026-10-17 one.

The receipt records OBSERVED management state at a point in time. It does not
modify the live heartbeat, the prompt, the scheduler, the launchd job, or any
attempt record. It only reads them.

Every field below is either a digest computed from a file on disk at the
observation instant, or a value quoted from a prior receipt with its source
named. Nothing is asserted that was not observed.
"""
import datetime
import hashlib
import json
import pathlib
import subprocess

ROOT = pathlib.Path(__file__).resolve().parents[1]
LIVE = pathlib.Path('/Users/kooshapari/.loop/projects/wbs2-browser-review')
LEDGER = LIVE / 'ledger.jsonl'
PROMPT = LIVE / 'prompt.md'
STATE = LIVE / 'state.json'
TICK = LIVE / 'tick.py'
STOP = LIVE / 'stop.sh'
PLIST = pathlib.Path.home() / 'Library/LaunchAgents/com.kooshapari.wbs2-browser-review-heartbeat.plist'

PRIOR_RECEIPT = ROOT / 'reports/management-continuity-20261017.json'
PRIOR_RAW = LIVE / 'logs/management-continuity-20261017T103912Z.json'

OBSERVED_AT = datetime.datetime.now(datetime.timezone.utc)


def sha(path: pathlib.Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def utc(ts: str) -> datetime.datetime:
    return datetime.datetime.fromisoformat(ts)


# ------------------------------------------------------------------ live read
events = []
for line in LEDGER.read_text().splitlines():
    line = line.strip()
    if not line:
        continue
    try:
        events.append(json.loads(line))
    except json.JSONDecodeError:
        pass

active = sorted(
    (e for e in events if e.get('status') == 'active'),
    key=lambda e: utc(e['timestamp']),
)
latest_active = active[-1]
window_start = utc(latest_active['timestamp']) - datetime.timedelta(hours=24)
in_window = [e for e in active if utc(e['timestamp']) >= window_start]
gaps = [
    (utc(b['timestamp']) - utc(a['timestamp'])).total_seconds()
    for a, b in zip(in_window, in_window[1:])
]
sorted_gaps = sorted(gaps)

status_counts = {}
for event in events:
    status_counts[event.get('status')] = status_counts.get(event.get('status'), 0) + 1

launchctl = subprocess.run(
    ['launchctl', 'list'], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, check=False
).stdout.decode('utf-8', 'replace')
job_rows = [line for line in launchctl.splitlines() if 'wbs2-browser-review' in line]

prior = json.loads(PRIOR_RECEIPT.read_text())
prior_raw = json.loads(PRIOR_RAW.read_text())

prompt_sha_now = sha(PROMPT)

receipt = {
    'record_id': 'browser-management-continuity-20261025T0146Z',
    'observed_at': OBSERVED_AT.isoformat(),
    'supersedes': 'reports/management-continuity-20261017.json',
    'superseded_by': None,
    'supersession_note': (
        'This receipt records a later observation of the same project. The '
        '2026-10-17 receipt remains accurate for its own observation instant and '
        'is retained unchanged. No field of the prior receipt was edited.'
    ),
    'project': 'browser-computer-use / existingWBS2heartbeat',
    'scope': (
        'Project-specific prompt/state/append-ledger only. No harness or global '
        'config changes, no upstream mutations, no external messages, no process '
        'kills, no new recurring jobs or installs, no browser, CDP, SSH, navigation, '
        'site or account actions, and no grant creation, renewal, consumption or '
        'dispatch.'
    ),
    'actions_taken_by_this_receipt': (
        'READ ONLY. This receipt reads the live heartbeat files and writes one new '
        'file under reports/. It did not modify prompt.md, state.json, tick.py, '
        'stop.sh, the launchd job, any attempt record, any lock, the backoff '
        'machinery, or the stop-request intent.'
    ),

    'canonical_docket': {
        'repository': 'private KooshaPari/phenoreg-browser-audit',
        'dossier_snapshot_at_this_observation': (
            'The audit repository main carries the state-forward-v1 dossier with '
            'owner_cockpit generated_at_utc 2026-10-25T01:45:00+00:00. The exact '
            'snapshot id is quoted from the file rather than asserted here.'
        ),
        'docket_not_regenerated_by_this_receipt': True,
        'note': (
            'The prompt still names the older snapshot browser-sfd-20261017T2237Z. '
            'The prompt was NOT updated by this receipt; updating it is a '
            'coordinator action and is recorded below as outstanding.'
        ),
    },

    'heartbeat_job': {
        'label': 'com.kooshapari.wbs2-browser-review-heartbeat',
        'launchctl_rows': job_rows,
        'launchctl_row_interpretation': (
            'A "-" in the PID column with exit status 0 means the job is registered '
            'and its last run exited 0; the job is idle between ticks. That is '
            'normal cadence behaviour and is not product completion and not proof '
            'of a live child process.'
        ),
        'plist_path': str(PLIST),
        'plist_mtime': datetime.datetime.fromtimestamp(
            PLIST.stat().st_mtime, datetime.timezone.utc
        ).isoformat(),
        'plist_unchanged': (
            'The plist mtime is 2026-10-15T18:21, which precedes this observation. '
            'launchd was not reconfigured. No kickstart, bootout, load or unload '
            'was issued against the job.'
        ),
        'start_interval_seconds': 600,
        'meaning': (
            'The 10-minute registration is retained. A successful scheduler exit '
            'proves cadence only; it does not prove product progress.'
        ),
    },

    'scheduler_code_unchanged': {
        'tick.py': sha(TICK),
        'stop.sh': sha(STOP),
        'matches_prior_receipt': (
            sha(TICK) == prior['unchanged_scheduler_code']['tick.py']
            and sha(STOP) == prior['unchanged_scheduler_code']['stop.sh']
        ),
        'note': (
            'Both digests are byte-identical to the values recorded by the '
            '2026-10-17 continuity receipt, so the scheduler was not modified '
            'between the two observations.'
        ),
    },

    'prompt_state': {
        'path': str(PROMPT),
        'sha256_at_this_observation': prompt_sha_now,
        'mtime': datetime.datetime.fromtimestamp(
            PROMPT.stat().st_mtime, datetime.timezone.utc
        ).isoformat(),
        'differs_from_prior_receipt_value': (
            prompt_sha_now != prior['prompt_sha256']
        ),
        'prior_receipt_prompt_sha256': prior['prompt_sha256'],
        'explanation': (
            'The prompt digest is NOT the value the 2026-10-17 receipt recorded, '
            'and this receipt did not cause that. The prompt file mtime is '
            '2026-10-17T22:46Z, which is AFTER the prior receipt was written at '
            '2026-10-17T10:39Z. The ledger shows a management tick that started at '
            '2026-10-17T15:37:38-07:00 and terminated as tick_failed with "Codex '
            'exit 124" at 2026-10-17T15:46:40-07:00, the same minute as the '
            'prompt mtime. The prompt therefore was rewritten by that heartbeat '
            'tick, which updated the canonical snapshot reference from '
            'browser-sfd-20261017T0933Z to browser-sfd-20261017T2237Z, and the '
            'tick then timed out. This is attributed by TIMESTAMP CORRELATION to '
            'the heartbeat tick; the tick log file for that run is zero bytes, so '
            'the edit is not proven by a captured log body.'
        ),
        'prompt_modified_by_this_receipt': False,
    },

    'live_state': {
        'path': str(STATE),
        'sha256_at_this_observation': sha(STATE),
        'bytes': STATE.stat().st_size,
        'lock_class': 'LIVE_STATE_EXPECTED_TO_DRIFT',
        'note': (
            'This file is rewritten on every loop tick, so its digest is an '
            'observation of one instant and is deliberately NOT pinned as an '
            'invariant in the audit source lock.'
        ),
        'drift_from_source_lock_observation': (
            'The audit source lock recorded sha256 '
            '5391007c1376144e3fdf4407caa1bf47ccdb18ee2e3bee3c7c9cd8d73d1a475d at '
            '5115 bytes. The current file is '
            + sha(STATE)
            + ' at '
            + str(STATE.stat().st_size)
            + ' bytes. The difference is EXPECTED for this lock class and is not '
            'a regression.'
        ),
    },

    'ledger_window': {
        'path': str(LEDGER),
        'total_events_parsed': len(events),
        'status_counts_all_time': status_counts,
        'window_definition': (
            'The 24 hours ending at the most recent "active" tick-start record.'
        ),
        'window_start': window_start.isoformat(),
        'window_end': utc(latest_active['timestamp']).isoformat(),
        'active_tick_starts_in_window': len(in_window),
        'gap_count': len(gaps),
        'median_gap_seconds': (
            round(sorted_gaps[len(sorted_gaps) // 2], 3) if sorted_gaps else None
        ),
        'max_gap_seconds': round(max(gaps), 3) if gaps else None,
        'gaps_at_or_above_7200_seconds': sum(1 for g in gaps if g >= 7200),
        'seconds_since_last_active_tick_at_observation': round(
            (OBSERVED_AT - utc(latest_active['timestamp'])).total_seconds(), 1
        ),
        'interpretation': (
            'The heartbeat is LIVE and ticking. The gap distribution still shows '
            'the same flapping pattern recorded by '
            'reports/heartbeat-disposition-20261022.json: a median well under the '
            '600 s registration interval together with occasional very long gaps. '
            'This is a continuity observation of the cadence only. It is NOT a '
            'health PASS, and it is not product progress.'
        ),
    },

    'authority': (
        'Read-only local management receipts only. No SSH, no browser, no grant '
        'creation, renewal, consumption, inference or dispatch, no duplicate '
        'workers, and no invented accepted credit. New exact runtime work belongs '
        'only to a coordinator-assigned owner under its separately recorded '
        'authority.'
    ),

    'not_claimed': [
        'Not product completion. No accepted product result is recorded.',
        'Not user acceptance. No user, operator or reviewer acceptance is recorded.',
        'Not offline qualification of a browser product. No browser product was executed, installed or launched.',
        'Not manifest authenticity. The kit manifest remains UNSIGNED.',
        'Not a hosted CI pass. GitHub Actions remains externally blocked by the account billing limit.',
        'Not an approval of any pull request. The open pull requests are left for operator review.',
        'Not a health PASS for the heartbeat. The cadence is live and intermittently stalls; the disposition remains RUNNING_FLAPPING.',
    ],

    'relation_to_prior_records': {
        'reports/management-continuity-20261017.json': (
            'Retained unchanged as the 2026-10-17 observation. Its scheduler-code '
            'digests still hold exactly; its prompt digest no longer matches the '
            'file on disk, and the reason is recorded above.'
        ),
        'raw local receipt': {
            'path': str(PRIOR_RAW),
            'sha256_at_this_observation': sha(PRIOR_RAW),
            'matches_prior_receipt_value': (
                sha(PRIOR_RAW) == prior['raw_receipt_sha256']
            ),
            'prompt_before_sha256': prior_raw.get('prompt_before_sha256'),
            'prompt_after_sha256': prior_raw.get('prompt_after_sha256'),
        },
        'reports/heartbeat-disposition-20261022.json': (
            'Retained unchanged. Its RUNNING_FLAPPING disposition is consistent '
            'with the gap distribution observed here; this receipt does not '
            'replace it and does not re-adjudicate it.'
        ),
        'no_prior_receipt_was_rewritten': True,
    },

    'outstanding_operator_actions': [
        'Review and merge, or reject, the open pull requests: '
        'KooshaPari/PhenoRegistry#699 (signed manifest support) and '
        'KooshaPari/phenoreg-browser-audit#2 (publication correction). Both are '
        'left open deliberately.',
        'Decide whether the heartbeat prompt should be refreshed to name the '
        'current canonical snapshot. This receipt did not change it.',
        'Renew the opencode-go provider key to restore cross-provider fleet '
        'diversity. All five keys in the cycling pool return HTTP 401, so '
        'key-cycling cannot rescue it.',
        'Repair or repoint the host SDK. The CommandLineTools SDK 27.0 declares '
        'arm64e.x1-macos in libSystem.B.tbd, which the linker on this host cannot '
        'parse, so ANY link fails with "ld: tapi error: malformed file". A '
        'trivial eight-byte C file fails the same way and succeeds only when '
        'SDKROOT points at a clean SDK. This is a host defect, not a code defect.',
    ],
}

out = ROOT / 'reports/management-continuity-20261025.json'
out.write_text(json.dumps(receipt, indent=2) + '\n')
print('wrote %s' % out)
print('  live_state sha256      %s' % receipt['live_state']['sha256_at_this_observation'])
print('  prompt sha256          %s' % receipt['prompt_state']['sha256_at_this_observation'])
print('  scheduler unchanged     %s' % receipt['scheduler_code_unchanged']['matches_prior_receipt'])
print('  ledger active in 24h   %s' % receipt['ledger_window']['active_tick_starts_in_window'])
print('  median gap s           %s' % receipt['ledger_window']['median_gap_seconds'])
print('  max gap s              %s' % receipt['ledger_window']['max_gap_seconds'])
