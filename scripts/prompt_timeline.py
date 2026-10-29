#!/usr/bin/env python3
"""Read the operator's prompt timeline from this session's own record.

Why this exists
---------------
The walkthrough already carries a *session* timeline: git commits and evidence
artifacts. That answers "what did the work do". It does not answer "what did
the operator actually ask for, in what order", which is the question a reader
needs to judge whether the work answered the request.

This module reads the jcode session JSON and returns the operator's prompts in
order. It is deliberately strict about provenance:

* Only messages whose content blocks are ALL of type ``text`` are prompts.
  Tool results share the ``user`` role, so a naive role filter reports
  thousands of fake "prompts" that are really command output.
* Harness-generated nudges ("[auto] ...", "You have N incomplete todos ...",
  swarm completion notices, context-check notices, background-task stall
  reports) are tagged ``auto`` and are never counted as operator intent.
* Operator intent that reaches the session THROUGH ANOTHER LANE (a standing
  order relayed by a fleet lane) is tagged ``relayed``: the operator really
  did give that instruction, but did not type it here, so calling it
  "the operator typed this" would be false.
* A bare "." or "go" is tagged ``nudge``: it is a continuation, not a new
  instruction, and must not be read as approval of a specific action.
* Nothing is inferred. If the session file cannot be read, the caller gets an
  empty list and an error string, and the page renders that honestly.

Scope: an explicitly named SET of session records. The host runs hundreds of
concurrent agent sessions, and a server reload rotates the record into a new
file that is not linked by ``parent_id``, so this conversation's prompts end up
spread across more than one file. There is no reliable automatic way to claim
"all of this conversation" without also adopting other lanes' prompts, and
guessing would be worse than being narrow.

So the caller names the files:

  1. ``WALKTHROUGH_PROMPT_SESSION`` (comma-separated ids or paths), else
  2. ``JCODE_SESSION_ID`` alone.

Every prompt keeps the session it came from, and the page prints each file's
own last-write time, so a reader can see exactly how far the record reaches and
that it is not one continuous file.

Rejected design, recorded so nobody retries it: growing the set by
exact-prompt overlap. That chain reached 2,598 files, because generic prompts
like "." and "go" appear in nearly every session, which would attribute other
lanes' prompts to this one. A narrow, labelled record beats a wide, wrong one.
"""
import json
import os
import pathlib
import re
from datetime import datetime, timedelta, timezone

SESSIONS = pathlib.Path(os.path.expanduser('~/.jcode/sessions'))

# Harness-authored nudge, not an operator instruction.
AUTO_PATTERNS = (
    'You have ', 'Continue working, or update the todo tool',
    '[auto]', 'Swarm await', 'New MCP tools are available',
    'Session Context', 'DM from ',
    # Observed in this lane's record: the harness posts a compaction prompt
    # and a background-task stall report into the user channel. Both are
    # tooling's voice, not the operator's.
    'Context check:', 'Background task stalled',
    # Also observed: the second compaction notice, a file-activity notice,
    # a seed-continuation instruction, a duplex status line, and a fleet
    # lane-status dump. Each of these arrives as plain text in the user
    # channel and would otherwise read as something the operator typed.
    'Status check:', 'File activity:', 'Continue from the seed above.',
    'DUPLEX STATUS ', '10m DIED',
)

# A fleet lane-status dump: "2.1 Lane A -- ... 10m DIED ...". Machine
# written, so it is harness traffic even though it arrives as plain text
# with no display_role marker.
LANE_REPORT_RE = re.compile(r'^\d+\.\d+\s+Lane\s+[A-Z]')

# Another lane's self-report, delivered into this channel. These are
# written in an agent's own voice ("SESSION B ... IS DONE", "CORRECTION to
# my SESSION B summary"), so calling them operator instructions would
# attribute a machine statement to the operator.
LANE_SELF_REPORT_RES = (
    re.compile(r'^SESSION\s+[A-Z]\b'),
    re.compile(r'^CORRECTION to my\b'),
)

# Operator intent that arrived through another lane rather than being typed
# here. It is a real instruction, so it is not "harness noise", but the
# operator did not type it into this session either.
RELAY_PATTERNS = (
    'Standing order from the user',
    'relayed by the',
)

NUDGE_WORDS = {'.', 'go', 'ok', 'continue', 'k', 'y', 'yes', 'next', 'and?', '?'}


def _blocks_text(content):
    """Return (text, all_text_blocks) for a message content value."""
    if isinstance(content, str):
        return content, True
    if not isinstance(content, list):
        if isinstance(content, dict):
            return str(content.get('text') or ''), True
        return '', False
    parts, all_text = [], True
    for b in content:
        if isinstance(b, dict):
            if b.get('type') != 'text':
                all_text = False
            parts.append(str(b.get('text') or ''))
        elif isinstance(b, str):
            parts.append(b)
        else:
            all_text = False
    return ' '.join(parts), all_text


def classify(text, display_role=None):
    """Tag a prompt by who produced it and what it does.

    ``display_role`` is the record's own marker for injected traffic
    (``system``, ``background_task``). It is a structural fact, so it is
    read before any wording heuristic: a message the harness marks as
    injected is never the operator's.
    """
    if display_role:
        return 'auto'
    if any(p in text for p in AUTO_PATTERNS):
        return 'auto'
    if LANE_REPORT_RE.match(text.strip()):
        return 'auto'
    if any(rx.match(text.strip()) for rx in LANE_SELF_REPORT_RES):
        return 'auto'
    if any(p in text for p in RELAY_PATTERNS):
        return 'relayed'
    if text.strip().lower() in NUDGE_WORDS:
        return 'nudge'
    return 'operator'


def _prompts_in(doc):
    """Real prompts from one session document."""
    out = []
    for m in doc.get('messages', []):
        if m.get('role') != 'user':
            continue
        text, all_text = _blocks_text(m.get('content'))
        if not all_text:
            continue                               # tool result, not a prompt
        s = ' '.join(text.split())
        if not s:
            continue
        out.append({'at': (m.get('timestamp') or '')[:19], 'text': s,
                    'display_role': m.get('display_role')})
    return out


def _load(f):
    try:
        doc = json.loads(f.read_text())
    except Exception:                              # noqa: BLE001 - skip noisy
        return None, None
    return (doc.get('id') or f.stem), _prompts_in(doc)


def resolve(explicit=None):
    """Resolve the session files to read.

    Returns ([(path, id)], error). Accepts a list, or one comma-separated
    string, or falls back to JCODE_SESSION_ID alone.
    """
    if isinstance(explicit, (list, tuple)):
        raws = [str(x) for x in explicit if str(x).strip()]
    else:
        raw = (explicit or os.environ.get('WALKTHROUGH_PROMPT_SESSION')
               or os.environ.get('JCODE_SESSION_ID') or '')
        raws = [x.strip() for x in raw.split(',') if x.strip()]
    if not raws:
        return [], ('no session named: set WALKTHROUGH_PROMPT_SESSION or '
                    'JCODE_SESSION_ID')
    out, missing = [], []
    for raw in raws:
        p = pathlib.Path(raw)
        if p.suffix != '.json':
            p = SESSIONS / ('%s.json' % raw)
        if p.exists():
            out.append((p, raw))
        else:
            missing.append(raw)
    return out, (('missing: %s' % ', '.join(missing)) if missing else None)


def operator_prompts(window_hours=None, limit=None, explicit=None,
                     full_sessions=None, filter_keywords=None):
    """Operator prompts from the resolved session records.

    Returns ``(prompts, meta)``. meta carries the sources read (with each
    file's own last write), the newest prompt time, and any warning.

    Two selection modes, both declared on the page rather than hidden:

    * ``full_sessions`` - session ids taken WHOLE, uncurated.
    * everything else - taken only if the prompt mentions one of
      ``filter_keywords``, and each such row is marked ``filtered=True`` so a
      reader can see it was selected by keyword, not by completeness.
    """
    files, err = resolve(explicit)
    if not files:
        return [], {'error': err, 'sources': [], 'last_prompt': None}

    whole = set(full_sessions or [])
    kws = [k.lower() for k in (filter_keywords or [])]
    merged, sources = {}, []
    for path, sid in files:
        try:
            doc = json.loads(path.read_text())
        except Exception as exc:                   # noqa: BLE001 - report it
            sources.append({'session': sid, 'path': str(path),
                            'error': 'unparseable: %s' % exc})
            continue
        prompts = _prompts_in(doc)
        is_whole = (not whole) or (sid in whole)
        kept, skipped = 0, 0
        for p in prompts:
            if not p['at']:
                continue
            if not is_whole:
                low = p['text'].lower()
                if not any(k in low for k in kws):
                    skipped += 1
                    continue
            kept += 1
            merged[(p['at'], p['text'])] = {
                'at': p['at'], 'text': p['text'],
                'kind': classify(p['text'], p.get('display_role')),
                'chars': len(p['text']), 'session': sid,
                'filtered': not is_whole,
            }
        sources.append({
            'session': sid, 'path': str(path),
            'mode': 'whole' if is_whole else 'keyword-filtered',
            'kept': kept, 'skipped': skipped,
            'last_write': (doc.get('updated_at') or '')[:19],
            'prompts': len(prompts), 'error': None,
        })
    out = [merged[k] for k in sorted(merged)]
    meta = {
        'sources': sources,
        'error': err,
        'last_prompt': out[-1]['at'] if out else None,
        'filter_keywords': kws,
    }
    if window_hours:
        cut = datetime.now(timezone.utc) - timedelta(hours=window_hours)
        keep = []
        for p in out:
            try:
                t = datetime.fromisoformat(p['at']).replace(tzinfo=timezone.utc)
            except ValueError:
                continue
            if t >= cut:
                keep.append(p)
        out = keep
    if limit:
        out = out[-limit:]
    return out, meta


def counts(prompts):
    """Prompt counts by kind, for the at-a-glance strip."""
    c = {'operator': 0, 'nudge': 0, 'auto': 0, 'relayed': 0}
    for p in prompts:
        c[p['kind']] = c.get(p['kind'], 0) + 1
    return c


if __name__ == '__main__':
    ps, e = operator_prompts()
    if e:
        print('ERROR:', e)
    else:
        c = counts(ps)
        print('prompts=%d operator=%d nudge=%d auto=%d'
              % (len(ps), c['operator'], c['nudge'], c['auto']))
        for p in ps[-6:]:
            print('  %s %-8s %s' % (p['at'], p['kind'], p['text'][:90]))
