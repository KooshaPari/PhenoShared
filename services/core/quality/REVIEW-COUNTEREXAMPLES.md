# Pending review bundle: CR-003, CR004, CD-001 and CD-002

Status: PROPOSED. This is implementation-owned review preparation; no independent approval or trusted signature is supplied. Protected schemas, original requests and lock files remain unchanged. Three executable audit tests are in `contract-counterexamples.test.mjs`; a PASS establishes the documented mismatch, not compliant product behavior.

| Record | Exact counterexample | Required reviewer decision |
|---|---|---|
| CD-001 | `WatchCreate.notes` and `WatchPatch.notes` accept 2049 Unicode codepoints; `Watch.notes` rejects the identical string because its maximum is 2048. Both plain ASCII and astral Unicode demonstrate the contradiction. | Align lossless request/persisted/response semantics at an explicitly approved limit, or define a full-note source field and bounded display field. Never silently truncate. |
| CD-002 | `WatchCreate.manual_title` accepts 257 Unicode codepoints; `Watch.title` rejects the identical string because its maximum is 256. | Align limits or explicitly separate full source title from display title with lossless retrieval/export. |
| CR-003 | Two persisted follow records differing only in version/sale delivery have the same legal `Retailer` representation. A second device cannot recover the required next `FollowRequest.expected_version` after another writer or lost response. Adding fields unilaterally violates `additionalProperties:false`. | Expose a reviewed versioned follow DTO or new follow endpoint, with absent-record version zero and increment/replay semantics. Keep the write route held until the contract is adopted. |
| CR004 | An inherited prototype browser PASS says nothing about `apps/web`: a pending owner-A response can arrive after owner-B reconnection; an old preview store may pass while actual core persistence, scoped idempotency, conflict drafts or refresh credential loss fail. | Adopt independently controlled action-level bindings against the existing service semantics. Pin actual candidate inputs and expected IDs; require browser/native/device receipts for the surfaces claimed. |

Before/after evidence required for CD-001/002: limits minus one, limit, plus one, ASCII/astral/combining characters, unchanged round trip, existing-record migration, export, rejected-input nonmutation, and version/idempotency behavior. Alternatives and impacted requirement IDs remain in `agent/contract_decisions.json`; this bundle does not pick arbitrary replacement numbers.

CR-003 review needs two actual clients, concurrent version conflict and lost-response retry against the reviewed DTO, including delivery choice recovery. A client-local version counter does not resolve the counterexample.

CR004 review needs actual browser → gateway → core → database, including explicit review/save, manual-only unknown evidence, preserved URL/variant provenance, stale conflict with local draft, owner reconnect while requests are pending, refresh losing bearer credentials, session revocation, output schema validation, and no token in bundle/log/storage. Candidate tests are finite evidence. Native PostgreSQL, Safari/iOS and independent binding approval remain separate obligations.

Affected semantics are held; ordinary bounded inputs and unrelated work continue. Rollback retains the protected baseline and disabled affected actions. Independent interface/behavior and security reviewers must decide and administer any adopted contract/binding changes. No implementation-agent signature substitutes for those roles.
