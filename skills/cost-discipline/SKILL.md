---
name: cost-discipline
description: >-
  Quota-aware model routing and token accounting: pick the cheapest capable
  route, cap each lane, and read usage counters from the harness ledger.
when-to-use: >-
  Use when spawning any agent or subtask, when a run feels expensive, when a
  quota or budget is at risk, or when asked what a session or work unit cost.
---

# cost-discipline

Route by capability, not by vibes. Every model choice must name a route that is
actually configured. Never invent model names, and never print API keys.

## 1. Allowed routes (in order)

| # | model | route | use for |
|---|---|---|---|
| 1 | `gpt-6-luna` (low reasoning) | OpenAI Codex OAuth | default for implementation, file edits, test runs |
| 2 | `MiniMax-M3.1-Flash` | MiniMax API | fallback when route 1 is unavailable or rate-limited |
| 3 | `deepseek-v4.1-flash` | OpenCode Go | last resort: it consumes most of the usage budget |

Free OpenCode Go models when a paid route fails: `beam-free`,
`hy4-flash-free`, `iceman-contributor-free` (retry it before reaching for
`deepseek-v4.1-flash`).

Hard limits:

- Do not select Anthropic models, unlisted models, or a model that merely looks
  stronger.
- `LongCat 2.5 Free` is not configured here; it cannot be selected.
- Do not reach for a premium route because a task feels hard. Rephrase the
  task, add context, or split it.

## 2. Route by task shape

| task | route | why |
|---|---|---|
| bulk read, grep, summarise, rename, changelog | cheapest available; effort none/low | output is mechanical |
| write / edit code against a known spec | `gpt-6-luna` low | strong enough, cheapest paid default |
| design, debugging, review, verification | `gpt-6-luna` default effort | needs reasoning; still route 1 |
| repetitive fan-out over N files | route 1 with `effort: low`; batch, do not parallelise blindly | coordination cost exceeds model cost |
| long autonomous loop | route 1, hard max turns | loops are where budgets die |

Rules that matter more than the table:

1. Fetch context with the cheapest model. Never use a reasoning-heavy call to
   read five files.
2. One strong pass beats three cheap passes that each miss the point.
3. Failed cheap attempts are not free: count retries. Switch route after two
   identical failures, and say which fallback you used.
4. Do not spawn a fleet for work that fits in one pane; each pane has startup
   and supervision cost.

## 3. Ledger and counters

The hooks own the counters. Ledger: `~/.jcode/state/agent-ledger.jsonl`
(override the root with `JCODE_STATE_DIR`). Snapshot per session:
`~/.jcode/state/current/<session>.json`. One JSON object per event:

```json
{"ts":"2026-11-21T11:10:00.000Z","event":"turn_end","harness":"jcode",
 "session_id":"session_dolphin_...","hc_terminal_id":"t1y","model":"gpt-6-luna",
 "status":"ok","duration_ms":1200,
 "tokens":{"input":41230,"output":3102,"cache_read":12000,
           "cache_write":800,"prompt":33960},
 "resume":"jcode --resume session_dolphin_..."}
```

Token fields are `null` when the harness does not supply them. There is no
cost field: do not invent USD. If you need money, apply pricing yourself to
`tokens` and say which prices you used.

Read it:

```sh
tail -n 50 ~/.jcode/state/agent-ledger.jsonl
cat ~/.jcode/state/current/<session>.json        # cumulative for one session
```

Totals per session:

```sh
jq -s 'map(select(.tokens != null))
       | group_by(.session_id)
       | map({session: .[0].session_id,
              models: (map(.model) | unique),
              input: (map(.tokens.input // 0) | add),
              output: (map(.tokens.output // 0) | add),
              cache_read: (map(.tokens.cache_read // 0) | add),
              cache_write: (map(.tokens.cache_write // 0) | add)})' \
  ~/.jcode/state/agent-ledger.jsonl
```

Windows PowerShell equivalent (no jq required):

```powershell
Get-Content "$env:USERPROFILE\.jcode\state\agent-ledger.jsonl" |
  ForEach-Object { $_ | ConvertFrom-Json } |
  Where-Object { $null -ne $_.tokens } |
  Group-Object session_id | ForEach-Object {
    [pscustomobject]@{
      Session     = $_.Name
      Input       = ($_.Group | ForEach-Object { $_.tokens.input })       | Measure-Object -Sum | Select-Object -Expand Sum
      Output      = ($_.Group | ForEach-Object { $_.tokens.output })      | Measure-Object -Sum | Select-Object -Expand Sum
      CacheRead   = ($_.Group | ForEach-Object { $_.tokens.cache_read })  | Measure-Object -Sum | Select-Object -Expand Sum
      CacheWrite  = ($_.Group | ForEach-Object { $_.tokens.cache_write }) | Measure-Object -Sum | Select-Object -Expand Sum
    }
  }
```

Prefer the snapshot's cumulative numbers for "what did this session cost so
far". If a token field is `null`, report it as unknown; never estimate from
message counts.

## 4. Per-lane caps

Set the cap before spawning; enforce it when the lane returns.

- Small task (one file, one test): ~50k input, ~5k output tokens.
- Medium task (feature slice): ~250k input, ~30k output tokens.
- Investigation with no clear end: stop at 2x the medium cap and hand off.
- When a cap is hit: commit what exists, write the handoff, stop the pane
  (`hx fleet kill`) instead of letting it drift.

Never let an unattended loop run without a turn cap. A loop that cannot state
its stopping condition is a quota leak.

## 5. Escalation

Escalate only when:

1. route 1 and route 2 both failed for the same concrete reason, and
2. the task cannot be split, and
3. the expected value exceeds the route-3 cost.

Then say so once, name the route, and record it in the ledger. Do not silently
switch to an expensive route.
