# CR-003 — Follow version is not observable

State: PROPOSED; no reviewer approval. Category: interface-only candidate correction, with possible source-semantic impact requiring review.

Source: protected V1 OpenAPI PUT /retailers/{id}/follow, FollowRequest, Retailer and RetailerPage schemas; BK-API-001 owner/version invariant. FollowRequest requires expected_version >= 0. The retailer response has following, membership_declared and card_type_declared, but neither the persisted retailer_follow.version nor sale_delivery. There is no separate follow read endpoint in this baseline.

Minimal counterexample: a follow record is changed on device A from version 1 to 2. Device B reloads GET /retailers. Its response cannot distinguish follow versions 1 and 2 or recover the selected sale_delivery. Guessing or disabling version checks would defeat conflict protection. A client counter works only without another writer or a lost response; it is not sufficient concurrency evidence.

Current candidate: follow write route remains release_disabled (503). Retailer catalogue reads can independently expose existing reviewed fields; they do not invent a version field.

Proposed behavior: expose the follow version and sale delivery in a reviewed follow DTO, either embedded in retailer responses or through a separately reviewed follow endpoint. Define missing-record version 0 and increment semantics explicitly. Alternatives: add fields to Retailer (simpler client, broader DTO change); dedicated follow resource (clear version ownership, new endpoint); retain the block until a contract revision. Neither blind retries nor removing expected_version is acceptable implementation without changing the requirement.

Impact: protected schemas/OpenAPI, client refresh/conflict flow, request/response fixtures and test expectations; persisted retailer_follow already has the required fields. Original contracts remain unchanged. Reviewer: independent API/behavior owner. Migration: none expected for existing fields; any DTO change needs the new independent interface baseline. Rollback: retain old interface and disabled write route. No claimed source monitoring or notification qualification.
