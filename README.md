# koosh.quota-guard

A Herdr plugin that watches **shared API quotas** and does three things:

1. badges the current pane with `quota=<pct>%` and `reset=<window>` metadata,
2. raises a herdr notification when a window crosses **70% (warn)** or **90% (hard)**,
3. renders a compact read-only table in an overlay pane.

It is deliberately boring. It only reads local files and asks `jcode` what it already knows.

```
herdr-plugin.toml     manifest (startup + 2 actions + 1 pane)
src/quota.mjs         sources, parsing, thresholds, herdr calls, CLI
src/state.mjs         seen.json + optional budget.json, atomic writes
test/self-check.mjs   21 assertions, fixtures only, no herdr required
test/fixtures/        small, secret-free JSON/JSONL samples
```

Node 24+ ESM in practice; `package.json` declares `engines.node >= 20`. **Zero npm dependencies.**
Windows-first (`platforms = ["windows"]`, `min_herdr_version = "0.9.5"`).

---

## The guarantee: this plugin never spends quota

* **No network access of its own.** No `fetch`, no `http`/`https`, no sockets, no DNS.
* **No model API call.** Nothing here talks to OpenAI, Anthropic, Google, MiniMax or OpenCode.
* **No `codex` and no `opencode` invocation.** Not even `--version`.
* The **only** subprocesses are:
  * `jcode usage --json` - jcode's own local status command. It reports window
    percentages and reset times and **does not spend generation quota**.
  * `herdr pane report-metadata ...` and `herdr notification show ...` - argv-only,
    spawned with a 2 s cap, failures swallowed, no retries.
* Every source is wrapped in `try`/`catch`. A missing or malformed source degrades to a
  recorded status; it never aborts the run and never throws into herdr.

If you want to prove it yourself: `grep -nE "fetch\(|node:https?|node:net|node:dgram|XMLHttpRequest" src/*.mjs`
returns nothing, every `import` in `src/` is a `node:` builtin, and
`node src/quota.mjs --status` works with the network adapter disabled.

---

## Data sources

Each source records a status of `ok`, `missing`, or `parse-error` in `--status` output.

| key | source | what is read |
|---|---|---|
| `jcode` | `jcode usage --json` (if the binary resolves) | `providers[].{provider_name,limits[],banked_reset,error}` and `limits[].{name,usage_percent,resets_at,reset_in}` |
| `codex-rollout` | newest `%USERPROFILE%\.codex\sessions\**\rollout-*.jsonl` | the newest line whose `payload.rate_limits.primary` is non-null (`primary`/`secondary`, `used_percent`, `window_minutes`, `resets_at`, `plan_type`) |
| `provider-activity` | `%USERPROFILE%\.jcode\provider_activity.json` | `entries.*.spend.{day_date,day_usd,month_usd,all_time_usd}` |
| `openai-usage` | `%USERPROFILE%\.jcode\openai_oauth_usage.json` | `accounts.*.lifetime.*` and `accounts.*.days.*` (display only) |

Notes that cost someone an hour already:

* `jcode usage --json` on this host prints **`{"providers":[...]}`**, while older notes show a
  flattened single-provider object. Both shapes are supported and both are covered by fixtures.
* Newest Codex rollouts write `"primary":null,"secondary":null`. The reader therefore walks
  files newest-to-oldest and lines bottom-up and keeps the newest **non-null** `primary`.
* Only ~12 newest rollout files and their last 256 KiB are read. The sessions directory is
  2+ GB; reading it whole would be absurd.
* `openai_oauth_usage.json` has no percentage and no reset time. It is a spend/token display,
  never a threshold input.
* `provider_activity.json` has spend but no percentage. It only produces a window when you
  configure a daily budget (see below).

### Merging

The same `(provider, window)` from several sources is collapsed to one window.
`jcode` wins over `codex-rollout`; otherwise the higher percentage wins. Providers are
canonicalised (`OpenAI (ChatGPT) (x***@y)` and `OpenAI (Codex)` both become `openai`), and
windows are canonicalised (`7-day window` and `window_minutes: 10080` both become `7d`).

---

## Modes and exit codes

```
node src/quota.mjs --startup             one quiet check (runs at herdr server start)
node src/quota.mjs --check               check now, notify on crossings, refresh badge
node src/quota.mjs --status              print state, never notifies, needs no herdr env
node src/quota.mjs --watch --interval N  pane table; refresh every N s (min 5); q / Esc quits
```

Options: `--state-dir DIR`, `--dry-run` (no herdr calls, no state write), `--json`, `--verbose`.

Exit codes for `--check` and `--status`:

| code | meaning |
|---|---|
| `0` | every source is `ok` |
| `1` | partial: at least one source `ok`, at least one not |
| `2` | nothing could be read at all |

`--startup` also returns those codes but prints nothing unless the code is `2`.
`--status` and `--check` work outside herdr with no `HERDR_*` variables set.
`QUOTA_GUARD_WATCH_ONCE=1` makes `--watch` render exactly one frame and exit, which is how the
pane renderer is exercised without a TTY.

---

## Thresholds and the "one notification" rule

Thresholds are `warn = 70`, `hard = 90`, evaluated per `(provider, window, resets_at)`.

State lives in `$HERDR_PLUGIN_STATE_DIR\seen.json` (fallbacks: `QUOTA_GUARD_STATE_DIR`, then
`%LOCALAPPDATA%\herdr-quota-guard\state`, then `~/.local/state/herdr-quota-guard`; never the
plugin root). It records the highest level already announced per window key.

A notification fires only when the level **rises**:

* `0 -> warn` fires once,
* `warn -> hard` fires once (a genuine escalation means something different from warn),
* observing the same level again fires **nothing**,
* a new `resets_at` (window rolled over) is a new key and fires again.

A transient source outage does not re-notify: entries for absent windows are retained until
their reset time passes (plus a 60 s grace) or they are older than 30 days.

Writes are atomic: temp file in the same directory, `fsync`, then `rename` over
`seen.json`. A corrupt `seen.json` degrades to empty rather than crashing.

Notification shape:

```
herdr notification show "Quota 92% - OpenAI 7d" \
  --body "resets in 3h 51m" --position top-right --sound request
```

---

## Pane badge

When `HERDR_PANE_ID` is set:

```
"$HERDR_BIN_PATH" pane report-metadata <pane> \
  --source koosh:quota \
  --token quota=<pct>% \
  --token reset=<compact-reset-in> \
  --ttl-ms 900000
```

The top (highest percentage) window is used. `--source koosh:quota` is a metadata source, not
a lifecycle source, so it can never shadow jcode's own `source=jcode` reporter. Token values are
whitespace-squashed and capped at 80 chars; there are 2 tokens, far under herdr's 16-token cap.
Badge TTL is 15 minutes, so a dead plugin silently expires rather than lying.

---

## Optional daily budget for spend-only providers

Create `<state dir>/budget.json`:

```json
{ "budgets": { "opencode-go": 10 } }
```

Then a `provider_activity.json` day spend of `$0.85` becomes `85%` of a `daily budget` window
with `resets_at` at local midnight, and participates in the same thresholds. Remove the file
to go back to spend-only display. This is the only way a source without a percentage can ever
notify.

---

## Install / link

```powershell
herdr plugin link 'E:\koosh\CodeProjects\herdr-plugins\quota-guard'
herdr plugin list --json
herdr plugin action list --plugin koosh.quota-guard
```

Manifest extras (optional keybinding):

```toml
[[keys.command]]
key = "prefix+shift+y"
type = "plugin_action"
command = "koosh.quota-guard.check"
description = "check quota now"
```

There is intentionally **no `[[events]]` block**: the event name for an agent-status change is
unverified, so the design uses `--startup` + the pane's 180 s poll + the manual action instead of
guessing an event id.

---

## Limitations / unverified

* `rate_limits.secondary` shape in Codex rollouts was never observed populated on this host.
  The parser reads it if present (`used_percent`, `window_minutes`, `resets_at`) but only
  `primary` is proven.
* `opencode stats` output is unused (help text only). OpenCode spend comes from
  `provider_activity.json`.
* Herdr popup placement (`popup`) has no pane id and therefore no badge. The pane uses
  `overlay`, which is a normal pane with `HERDR_PANE_ID`.
* `--watch` needs a TTY for `q`-to-quit; without one it refreshes until killed.
