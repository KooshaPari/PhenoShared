# CR005 — Wallet title action lacks a contract representation

State: **PROPOSED**. No independent reviewer approval.
Category: interface/source-fixture alignment; a title field changes the service interface and requires independent contract review.

## Source and smallest counterexample

WA-02 and BK-WAL-002 require metadata-only edits to preserve schedule revision and delivered expiry windows. `agent/DRIVER_PROTOCOL.md` states that title/code metadata does not change schedule revision. Protected FA-WALLET-01 schedules a reminder, then sends `wallet_edit {wallet:"wallet-a",title:"Renamed value"}`, then schedules at the same clock and expects one reminder overall.

Protected `WalletPatch.schema.json` has `additionalProperties:false` and no `title` property. `Wallet.schema.json`, `WalletCreate.schema.json` and foundation `wallet_item` likewise have no title field. A valid API request `{expected_version:1,title:"Renamed value"}` fails schema validation; moving title into `terms.redemption_notes` would silently change the requested meaning. The current driver correctly returns NOT_IMPLEMENTED for this action, so FA-WALLET-01 remains BLOCKED despite worker evidence that metadata versions preserve delivered windows.

## Proposed reviewed choice

Preferred option for review: introduce an optional bounded shopper title consistently in independently versioned WalletCreate/WalletPatch/Wallet DTO and an additive nullable database field. Specify the default label for old records, full round-trip length/Unicode behavior, privacy/export/deletion, optimistic versioning and a redacted revision trail. Title edits increment item version but preserve `reminder_schedule_revision`; they cannot generate another delivered window.

The reviewer must choose the actual field name, limits and response behavior. This request does not introduce an executable field or invent approval. The implementation follows only after the independent service/interface baseline is issued.

Alternative: independently change the candidate scenario to use an already represented metadata field such as `terms.redemption_notes`, retaining the same reminder invariant but explicitly recognizing that it no longer verifies renaming. Retaining the current mismatch leaves FA-WALLET-01 blocked. Silently remapping title, widening validators without review, editing oracle expectations or claiming that a worker-only test qualified the missing API action are rejected alternatives.

## Impact and rollback

Affected protected contracts: WalletCreate, WalletPatch, Wallet DTO/OpenAPI; candidate scenario FA-WALLET-01; any future client label/edit UI; core Wallet storage/revisions/export and shared driver. Existing reminder uniqueness and schedule semantics stay unchanged. Add independent boundary and rename-after-delivery cases when reviewed.

Before: requested rename has no valid service representation.
After reviewed implementation: real owner-authenticated HTTP rename round-trips and preserves delivered windows with the same schedule revision.

Migration is additive and preserves existing Wallet records. Rollback disables the new title action while preserving stored values for export; it must not erase user titles or rewrite historical reminders. Independent reviewer roles: source/behavior owner plus service-contract/security reviewer. Decision: pending; no signer, decision time or approval supplied by implementation agents.
