---
name: session-handoff
description: >-
  Capture a resumable handoff - session id, harness, resume command, ledger and
  snapshot paths, worktree, branch and next action - so another agent can
  continue without re-discovery.
when-to-use: >-
  Use before ending a session, when context is nearly full, when rotating to a
  fresh agent, or when picking up work someone else left behind.
---

# session-handoff

A handoff is a file another agent can execute, not a summary. Capture facts
that cost money to rediscover: session id, resume command, cwd, branch,
commands that worked, what is next, what is blocked.

## 1. Where the state already lives

The harness hooks (`hooks/state/agent-state.ps1` and `.sh`) own the ledger:

```
~/.jcode/state/agent-ledger.jsonl          # append-only, one JSON object per event
~/.jcode/state/current/<session>.json      # latest snapshot: state, turn, tokens, resume
```

Override the root with `JCODE_STATE_DIR`. Do not write to either path by hand:
the hooks append there. Read them instead.

For the human handoff, write your own note in the repository (`.hx/` is
gitignored here):

```
<repo>/.hx/handoff/<session-id>.md
<repo>/.hx/handoff/<session-id>.json   # optional structured copy
```

Never put secrets in a handoff.

## 2. Capture the session id and resume command

The hook record already contains both:

```sh
tail -n 20 ~/.jcode/state/agent-ledger.jsonl
cat ~/.jcode/state/current/<session>.json
```

Fields that matter:

```json
{
  "session_id": "session_dolphin_1795231553691_5287d355e7f7c967",
  "harness": "jcode",
  "hc_terminal_id": "t1y",
  "hc_socket": "\\\\.\\pipe\\herdr-core-koosh-default.sock",
  "cwd": "E:\\koosh\\CodeProjects\\example",
  "model": "gpt-6-luna",
  "tokens": { "input": 100, "output": 40, "cache_read": 10, "cache_write": 5, "prompt": 80 },
  "resume": "jcode --resume session_dolphin_1795231553691_5287d355e7f7c967"
}
```

`resume` is written by the hook; copy it verbatim. Also capture
`HC_TERMINAL_ID` / `HC_TERMINAL_SOCKET` if the ledger is empty. If no session
id is available, record `unknown` plus the time window; do not guess.

Resume commands (record the hook's `resume` value first):

| harness | resume |
|---|---|
| Jcode / KCode | `jcode --resume <session-id>` (no id lists sessions) |
| Codex | `codex resume <session-id>` |
| OpenCode | `opencode --session <session-id>` |
| others | the harness's own documented flag; do not invent one |

A terminal pane is not resumed by the model: inspect it with
`hx fleet get <address>` and read it with `hx fleet read <address> --lines 80`.
If the pane is gone, spawn a fresh one in the same worktree and paste the
`resume` command. `hx fleet kill` is not a resume mechanism.

## 3. Required handoff fields

```json
{
  "ts": "2026-11-21T11:04:00Z",
  "session_id": "session_dolphin_1795231553691_5287d355e7f7c967",
  "harness": "jcode",
  "resume": "jcode --resume session_dolphin_1795231553691_5287d355e7f7c967",
  "terminal": "t1y",
  "ledger": "C:\\Users\\koosh\\.jcode\\state\\agent-ledger.jsonl",
  "snapshot": "C:\\Users\\koosh\\.jcode\\state\\current\\<session>.json",
  "repo": "harness-plumbing",
  "worktree": "C:\\Users\\koosh\\Agents\\worktrees\\harness-plumbing\\docs-install",
  "branch": "docs-install",
  "head": "79e6bb5",
  "uncommitted": [],
  "next": ["write docs/install.md", "run install.ps1 -DryRun"],
  "blocked": [],
  "notes": "skills + installers done; src owned by another agent"
}
```

Minimum viable handoff: session id, `resume`, absolute worktree path, branch,
HEAD, and one concrete next action. Everything else is a bonus.

Build it with PowerShell (no writes to the hook ledger):

```powershell
$session = (Get-Content (Get-ChildItem "$env:USERPROFILE\.jcode\state\current\*.json" |
  Sort-Object LastWriteTime | Select-Object -Last 1).FullName -Raw | ConvertFrom-Json)
$handoff = [ordered]@{
  ts        = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
  session_id = $session.session_id
  harness    = $session.harness
  resume     = $session.resume
  terminal   = $session.hc_terminal_id
  worktree   = (Get-Location).Path
  branch     = (git rev-parse --abbrev-ref HEAD)
  head       = (git rev-parse --short HEAD)
  next       = @('<next action>')
  blocked    = @()
}
New-Item -ItemType Directory -Force .hx\handoff | Out-Null
$handoff | ConvertTo-Json -Depth 4 |
  Set-Content -LiteralPath ".hx\handoff\$($handoff.session_id).json" -Encoding ASCII
```

POSIX equivalent: read the newest snapshot with `ls -t`, extract fields with
`python3 -c` or `jq`, and write `.hx/handoff/<id>.json`.

## 4. Write the human handoff

```markdown
# Handoff <session-id>
- harness / resume: jcode / `jcode --resume <id>`
- ledger: ~/.jcode/state/agent-ledger.jsonl; snapshot: ~/.jcode/state/current/<id>.json
- cwd, worktree, branch, HEAD
- commands verified working (copy-paste ready)
- files changed / committed (hash + subject)
- decision log: what was tried, what was rejected and why
- next three actions, in order
- blockers that need an operator
- last ledger event read (ts + event)
```

Commit nothing in `.hx/` (it is ignored). Include the handoff path in your final
message. "Continue the work" is not a handoff.

## 5. On pickup

1. `cd` to the recorded worktree; `git status -sb`; verify branch and HEAD.
2. `hx doctor`; `hx fleet ls --json`; look for the recorded terminal.
3. Read the snapshot path from the handoff, then the tail of the global ledger.
4. Re-read the pane (`hx fleet read <addr> --lines 80`) before sending anything.
5. If the worktree or branch is missing, stop and report the mismatch instead
   of silently starting over from main.
