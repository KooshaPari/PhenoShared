# CR004 — authenticated React DOM action binding

State: **PROPOSED**, no independent reviewer approval.
Category: interface-only candidate verifier binding; no protected semantics/oracle edits.

## Source and current counterexample

AGENTS.md iteration step 4 and AH-1.0.0 §7 require a reviewed action-level binding for every new client tree. P04/P05 and SF-05/SF-06, WL-01/WL-05, SH-INT-001/004/006, SH-SEC-001/002/003, SH-DAT-003/006, BK-API-001, SH-STACK-001/004 govern this slice.

Minimal counterexample: `prototype` Chromium checks can pass while `apps/web` never sends a reviewed save action to core, loses credentials improperly, silently overwrites a stale item, or calls a fake browser store. Passing the preview cannot qualify the new client.

Current behavior: protected runner reports the new tree BLOCKED, as required. New candidate tests are implementation-owned and give finite evidence only.

## Proposed independently reviewed binding

Keep existing expected behavior and locks unchanged. An independent reviewer should bind actual React actions to controlled API/state assertions: connect pre-provisioned owner; Home owned list; paste public URL retaining variant/creator parameters; review shows manual-only and unknown evidence with zero watch commits; explicit save POST commits once; detail edit PATCH uses expected_version and scoped key; competing edit yields 409 with local draft retained; reconnect owner B hides owner A; refresh forgets bearer credential and rendered state; sign-out DELETE revokes session.

Candidate executable: `apps/web/tests/browser.mjs` CLIENT-DOM-01…08, actual browser → private same-origin gateway → existing core HTTP → isolated PGlite SQL. Its test-environment setup is private and synthetic, not a public reset endpoint. Native PostgreSQL and actual Apple device corroboration need separately bound receipts. Candidate HTTP/security tests CLIENT-01…08 and CLIENT-HTTP-01 supplement, not replace browser evidence.

Before: zero reviewed authenticated-client action cases; inherited preview passes remain unrelated.
After approval: reviewer-administered bindings run these candidate actions against unchanged oracle semantics and independently pinned trusted harness, with expected test IDs/counters, source digests and receipts. Missing browser/device/native environment remains BLOCKED. No claim to whole requirement completion, production auth, monitoring or reviewer independence is created by merging this request.

Alternatives: retain original preview only (cannot test authenticated operation); import all old rendering/state unchanged (incorrect browser-local authority); redefine old expectations to accept new tree (rejected). Adapt rendering and reuse core/contracts is the proposed bounded path.

## Impact, migration and rollback

Affected candidate surfaces: apps/web React DOM rendering, memory-only development session, explicit allowlisted loopback gateway, tests/README. Protected contracts, source requirements, prototype, public Drop ZIP, database schema, CI trust root and release versions unchanged. No persisted browser-state migration: original Drop data is not silently imported or uploaded. No existing server data migration. Long-input behavior remains held under CD-001/CD-002.

Reviewer roles: independent behavior/interface reviewer and separate security release reviewer. The implementation agent cannot supply a signature or approval identity. Reviewer must check CSP, no bundle/log/token leakage, cross-session asynchronous responses, exact provenance, stale-conflict draft behavior, unknown source copy, page refresh/revocation and actual platform boundary. Auth onboarding/secure production token lifecycle is a separate dependency.

Rollback: remove the new tree; preserve original Drop and core. Proposed bindings can be rejected without invalidating inherited preview evidence. Local browser launch is currently BLOCKED and must remain in evidence until actual execution succeeds.
