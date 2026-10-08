# Engineering-methods candidate receipt

Owner direction: implement strong BDD/SDD/CDD and related methods, and choose an architecture supporting federation. This receipt concerns an additive engineering slice; it does not claim the entire founder alpha is implemented.

## Changed behavior and architecture

Empty `cursor=` now returns typed 400 rather than reaching a PostgreSQL UUID conversion and returning internal 503. Empty `limit=` now returns 400 rather than silently selecting the default page. A Given/When/Then regression was executed red before the fix; its original failure log is preserved.

HTTP composition, application watch use cases, pure watch projection/canonicalization, and a PostgreSQL repository adapter are separated. The repository uses the same authenticated tenant transaction; forced RLS, audit and receipts are retained. The application imports neither SQL/database drivers nor HTTP-server code. Session authentication SQL remains at the trusted HTTP/transaction entry boundary.

ADR: `services/core/architecture/001-boundaries.md`. Source federation is a designed future boundary with variant/provenance/policy/audience requirements, not an implemented source executor. There is no claimed universally optimal architecture or new microservice/GraphQL rollout. The initial deployment remains a modular Node/PostgreSQL core.

Method/status matrix and reproduction: `services/core/quality/README.md`. Both interpretations of CDD are recorded. Practices with executable evidence are distinguished from planned design and unavailable qualification; no label retroactively claims all inherited development followed TDD.

## Fresh verification

- `agent-progress/runs/20261008T004258Z-methods/result.json`: inputs stable; service/BDD/architecture PASS (18 reported node tests including parent tests); schema PASS; mutation PASS; Alumnium BLOCKED. Overall BLOCKED, not skipped-success.
- Schema: Schemathesis 4.29.4, Hypothesis 6.168.5, fixed seed 20261008; 25 positive and 25 negative generated requests for each of four watch operations, 200 total. Checks include absence of server errors and documented status/content/schema. Random unknown identifiers mostly produce 404. This is shape/adversarial evidence, not 200 successful user journeys or whole-API qualification.
- Mutations: optimistic-version bypass and receipt-replay bypass were each rejected by the relevant actual HTTP/persistence behavior assertion. Baseline passed. Two targeted valid mutants, not complete mutation coverage.
- Alumnium 0.23.1 is installed and an exploration script is wired for the unchanged local preview with explicit storage assertions. It is NOT executed successfully: local Chromium is missing and no local Ollama model is configured under current $0 scope. No provider credential, screenshot upload, merchant call or paid model request was made.
- `agent-progress/runs/20261008-methods-protected/fast/result.json`: unfiltered PASS_LOCAL_FEEDBACK, all original fast suites pass.
- `agent-progress/runs/20261008-methods-protected/full/result.json`: unfiltered FAIL. Original specification/type/API/reference suites pass; browser DOM fails to launch because Chromium is absent. Full founder-alpha: 10 passed, 2 failed, 42 blocked, 54 total. FA-AUTH-06 and FA-DATA-05 remain failed because Wallet endpoints are unbuilt; unavailable actions remain blocked.
- Original delivered manifest: all 607 files byte-unchanged, no differences. Protected expectations, contracts, requirements and locks were not rewritten.

The first exploratory schema run checked only shapes and allowed documented 503s; it exposed two internal 503 responses. The strengthened lane added `not_a_server_error`, minimized `cursor=`, and led to the red regression and implementation fix. Final evidence comes from the strengthened lane. Do not use the initial shape-only diagnostic as broader qualification.

## Limits, rollout and next work

No migration, public Drop bytes, production deployment, provider connection or branch protection was changed by this slice. Native PostgreSQL role-login, distinct-connection races, crash/restore, secure onboarding/capture, Wallet/private secrets, service-backed client, qualified sources, durable workers and authorized notifications remain unbuilt or unqualified as recorded in the prior receipt. Existing two protected note/title mismatches remain CD-001/CD-002.

Candidate code and evidence go to the existing work branch and draft PR. Independent oracle administration and release review remain open. Rollback is reverting this additive candidate commit; the existing preview is unaffected.

Next implementation continues through the same bounded core: qualify an actual isolated native PostgreSQL runner, implement secure account/capture and Wallet paths, then integrate the client, two qualified source adapters and transactional background delivery. Each completed feature expands the same protected driver and method lanes. Tests do not grant source rights or convert undefined product intent into a decision.
