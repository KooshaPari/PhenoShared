# inventory-schema — per-item state for the 600s heartbeat

Each item in the inventory has a stable id of the form `<kind>:<id>` and a
durable state JSON file at `~/.config/herdr-watch/state/items/<id>.json`.

## Per-item schema

| Field | Type | Notes |
|---|---|---|
| `id` | string | `<kind>:<id>` e.g. `herdr_pane:w7:p1K` |
| `kind` | string | one of: `herdr_pane`, `paperclip_agent`, `paperclip_project`, `paperclip_issue`, `org_membership`, `authorized_task` |
| `pane_id` | string | (herdr_pane only) the live herdr pane id |
| `label` | string | human label, used for paperclip-by-label resolution |
| `owner.pane_id` | string|null | verified parent pane id (or null) |
| `owner.paperclip_id` | string|null | verified paperclip agent id (or null) |
| `owner.paperclip_name` | string|null | matched paperclip agent name |
| `owner.verified` | bool | true iff both name match AND live status observable |
| `owner.verify_state` | string | `VERIFIED` or `UNOWNED` |
| `owner.verify_blocker` | string | reason for UNOWNED, empty if VERIFIED |
| `state` | string | `active` \| `dormant` \| `unowned` \| `blocked` \| `completed` \| `sunset-pending` \| `sunset` |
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

## Inventory kinds (per operator directive 2026-10-16 01:14Z)

The inventory is broader than panes/agents/tasks. It must also include
the project and org-membership views, scoped to the operator-declared
paperclip org.

| `kind` | Discovery source | Per-item id |
|---|---|---|
| `herdr_pane` | `herdr api snapshot` | `<pane_id>` |
| `paperclip_agent` | `GET /api/companies/<org>/agents` (paginated) | `<agent_id>` |
| `paperclip_project` | `GET /api/companies/<org>/projects` (paginated) | `<project_id>` |
| `paperclip_issue` | `GET /api/companies/<org>/issues` (paginated) | `<issue_id>` |
| `org_membership` | derived: agent `reportsTo` + project membership | `<agent_id>:<project_id>` |
| `authorized_task` | per-pane scan of `~/.jcode/scratch/herdr-watch/` | `<task_id>` |

`HERDR_WATCH_COMPANY_ID` env var defaults to
`80f9a008-58f8-46e1-ae2e-c06c3cd06c9b` (Phenotype). Operators can scope
to a different org by setting this env var before the launchd load.

### Paperclip discovery rules (fail-closed, paginated, complete)

For every paperclip list endpoint (agents, projects, memberships):

1. **Paginate to completion**: follow the API's pagination contract
   (cursor or `next` field) until the API reports `done: true` or
   returns an empty page. Do NOT stop at the first page.
2. **Fail-closed on missing data**: any 5xx, network error, partial
   JSON, or unparseable response halts the inventory for that
   endpoint. Items in that endpoint's scope are marked
   `verify_state=UNOWNED` with `verify_blocker=pagination_incomplete`
   or `verify_blocker=api_error=<status>`. They are NEVER silently
   dropped or treated as "no such items".
3. **No synthetic data**: items must come from the API. If the API
   does not return an item, that item does not exist in the
   inventory for this tick. It is not "missing" — it is absent.
4. **Unknowns are preserved**: when an item's owner, project, or
   membership cannot be determined, it stays `verify_state=UNOWNED`
   with a precise blocker. Unknowns are never replaced with guesses.

## Owner verification rules (per operator directive 2026-10-16 01:14Z)

A name match + liveness is NOT a verified ownership relation.

`owner.verified = true` requires ALL of the following to hold in the
current paperclip snapshot for the operator-scoped org:

1. **ID match OR explicit assignment**: the herdr pane's known
   `paperclip_id` (from prior `pane.paperclip_id` mapping) matches an
   agent's `id` field, OR a paperclip assignment record
   (`/api/companies/<org>/assignments`) maps the agent to a project
   whose name matches the pane's project label.
2. **reportsTo chain live**: the agent's `reportsTo` field is
   non-null AND the parent agent also exists in the same org snapshot.
3. **Status observable**: paperclip returns 2xx for the agent
   endpoint; `status` field is one of the known values (e.g.,
   `idle`, `busy`, `error`, `paused`).

If ANY of (1), (2), (3) is false, the item is `UNOWNED` with a
precise `verify_blocker`:

- `no_paperclip_id_mapping` if (1) fails
- `reportsTo_missing_or_unknown` if (2) fails
- `paperclip_unreachable_or_unknown_status` if (3) fails

A label-only match is `verify_blocker=label_match_only_not_assignment`.

These are the ONLY ways an item becomes VERIFIED. A name that looks
similar is never sufficient.

## Lifecycle transitions (evidence-gated, non-destructive)

Completion CANNOT be inferred from silence or inactivity. Per operator
directive 2026-10-16 01:14Z, the only acceptable evidence for `active ->
completed` is:

  1. EXPLICIT paperclip-side completion evidence: a paperclip task or
     project for this owner is in a terminal `completed`/`closed`/`done`
     state, AND the operator or a parent manager has accepted it.
  2. OPERATOR DECLARATION: an operator-written entry in
     `~/.config/herdr-watch/operator-declarations/<item-id>.json` with
     `{"declared_state": "completed", "evidence": "..."}`.
  3. PARENT-AGENT ACCEPTANCE: the owner's `reportsTo` parent has
     reported completion in paperclip (e.g., parent task status
     contains a child-completion reference).

Silently idle agents, missing tasks, or 24h of inactivity are NOT
completion. They are `dormant` or `stale`, never `completed` or
`sunset`. Two later observations of dormancy cannot manufacture
completion either.

```
active -> completed       requires ONE OF:
                           (a) paperclip task/project in terminal completed
                               state + operator/parent acceptance evidence, OR
                           (b) operator declaration file present
```
`active -> dormant`        automatic: no authorized task references and no
                           verified paperclip activity for >24h. Dormant is
                           NOT terminal; it can return to `active` at any
                           tick that observes new evidence.
`active -> blocked`        requires: paperclip 200 OK AND agent
                           errorReason is set, OR operator sets blocker.
`dormant -> active`        requires: new authorized task, new paperclip
                           activity, or operator declaration.
`blocked -> active`        requires: errorReason cleared, OR operator clears.

`unowned` items do NOT transition. They remain UNOWNED until a
VERIFIED owner appears (see Owner verification rules below).

**No data is deleted at any transition.** The supervisor only writes
state JSON and appends to the heartbeat log. It never invokes
`paperclipai service uninstall`, `launchctl unload` of unrelated
agents, `herdr pane close`, `rm -rf` of any state, etc.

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
