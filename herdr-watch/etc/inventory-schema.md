# inventory-schema — per-item state for the 600s heartbeat

Each item in the inventory has a stable id of the form `<kind>:<id>` and a
durable state JSON file at `~/.config/herdr-watch/state/items/<id>.json`.

## Per-item schema

| Field | Type | Notes |
|---|---|---|
| `id` | string | `<kind>:<id>` e.g. `herdr_pane:w7:p1K` |
| `kind` | string | one of: `herdr_pane`, `paperclip_agent`, `authorized_task` |
| `pane_id` | string | (herdr_pane only) the live herdr pane id |
| `label` | string | human label, used for paperclip-by-label resolution |
| `owner.pane_id` | string|null | verified parent pane id (or null) |
| `owner.paperclip_id` | string|null | verified paperclip agent id (or null) |
| `owner.paperclip_name` | string|null | matched paperclip agent name |
| `owner.verified` | bool | true iff both name match AND live status observable |
| `owner.verify_state` | string | `VERIFIED` or `UNOWNED` |
| `owner.verify_blocker` | string | reason for UNOWNED, empty if VERIFIED |
| `state` | string | `active` \| `unowned` \| `blocked` \| `completed` \| `sunset-pending` \| `sunset` |
| `previous_state` | string | state observed in prior tick |
| `next_action` | string | human-readable hint for what the responsible manager should do next |
| `last_evidence_at` | string (ISO8601) | when the most recent evidence was gathered |
| `last_evidence_source` | string | `paperclip_api` \| `herdr_snapshot` \| `none_unowned` \| `operator_written` |
| `blockers` | array of strings | concrete reasons the item is not advancing |
| `do_not` | bool | operator- or supervisor-set gate; if true, never dispatch to this item |
| `lifecycle.completed_at` | string (ISO8601)\|null | first evidence of completion |
| `lifecycle.sunset_pending_at` | string (ISO8601)\|null | second observation, sunset candidate |
| `lifecycle.sunset_at` | string (ISO8601)\|null | third observation, sunset confirmed |
| `lifecycle.evidence_for_terminal` | string | the concrete evidence that gated the transition |
| `last_tick_at` | string (ISO8601) | when the heartbeat last touched this item |
| `last_dispatch_action` | string | `observed` \| `observed_unowned_no_dispatch` \| `observed_no_dispatch_observe_only` \| `skipped_focused` \| `skipped_donot` \| `skipped_cooldown` \| `dispatched` |

## Lifecycle transitions (evidence-gated, non-destructive)

```
active -> completed       requires: owner.verified=true AND live paperclip
                           status=idle AND no authorized_task references for
                           this pane within the last 24h
completed -> sunset-pending
                           requires: second observation 24h later with no
                           resurrection signal (new heartbeat, new task, new
                           message in the pane log)
sunset-pending -> sunset   requires: third observation 24h later with no
                           resurrection signal
```

`unowned` and `blocked` items do NOT transition. They remain in their state
until a verified owner appears or a blocker is removed.

**No data is deleted at any transition.** The supervisor only writes state
JSON and appends to the heartbeat log. It never invokes `paperclipai service
uninstall`, `launchctl unload` of unrelated agents, `herdr pane close`,
`rm -rf` of any state, etc.

## Per-tick summary (heartbeat.last.json)

| Field | Type |
|---|---|
| `started_at` | ISO8601 |
| `finished_at` | ISO8601 |
| `duration_seconds` | int |
| `observe_only` | bool |
| `focused_pane` | string\|null |
| `focused_pane_safe_skip_count` | int |
| `paperclip_reachable` | bool |
| `items_total` | int |
| `items_active` | int |
| `items_unowned` | int |
| `items_blocked` | int |
| `items_completed` | int |
| `items_sunset_pending` | int |
| `items_sunset` | int |
| `items_with_evidence` | int |
| `items_without_evidence` | int |
| `dispatches_attempted` | int |
| `dispatches_skipped_focused` | int |
| `dispatches_skipped_cooldown` | int |
| `dispatches_skipped_donot` | int |
| `dispatches_completed` | int |
| `errors` | int |
| `missing_mappings` | array of strings (precise blockers for the next operator signal) |
