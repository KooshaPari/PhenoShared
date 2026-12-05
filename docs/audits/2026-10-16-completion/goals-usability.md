# Product goals and current usability

Each section distinguishes code inspected from acceptance not exercised. Line links pin the inspected commit, not a moving branch.

## SessionLedger: preserve and reuse agent sessions

**Intended user/outcome:** an operator captures an existing harness corpus, compiles a provenance-preserving OKF bundle, searches/replays it, archives/restores it and returns to useful work without losing session context.

**Substantive implementation:** daemon HTTP routes, ETL, archive and OKF export contain actual parsing/storage/serialization and error handling. The Dioxus viewer loads real desktop corpus state asynchronously and can query a daemon. This is much more than a README. The importer/daemon/viewer boundary and independent packaging still need exact artifact acceptance.

**Important distinction:** viewer web code branches explicitly between `DataSource::Mock` and daemon fetch. Mock fixtures are not proof the desktop is fake. However, native Settings selects a real menu action whose implementation is a coming-soon alert; it is a production UX stub. Source counts (851 imported files, 97 tests directory files) cannot certify lossless behavior or native usability.

**Entry/journey to qualify:** `SessionLedger/crates/sl-daemon/src/main.rs` and `sl-viewer/src/main.rs`; copied test corpus -> ingest -> restart -> search/replay -> archive/restore -> compare identifiers, ordering and content. Use copies, never mutate original harness records. Test malformed input, duplicate ingestion, interrupted write, missing daemon and unavailable custom path. CVP can exclude Settings if removed from advertised acceptance; full project must define supported settings and supported harness formats.

**State:** S/I, U. PR #167 has failing checks and carries much more than SessionLedger. No current packaging/install/runtime result is established here.

Evidence: [SessionLedger/crates/sl-viewer/src/app.rs:425](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/SessionLedger/crates/sl-viewer/src/app.rs#L425), [SessionLedger/crates/sl-viewer/src/app.rs:555](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/SessionLedger/crates/sl-viewer/src/app.rs#L555), [SessionLedger/crates/sl-daemon/src/http.rs:1](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/SessionLedger/crates/sl-daemon/src/http.rs#L1), [SessionLedger/crates/sl-daemon/tests/pipeline.rs:1](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/SessionLedger/crates/sl-daemon/tests/pipeline.rs#L1).

## ResearchLedger: local research vault with usable provenance

**Intended user/outcome:** choose a local Markdown/SQLite vault, import personally supplied or authorized sources, find them offline, retrieve grounded context with aligned citations, export/reopen without losing provenance.

**Substantive implementation:** Tauri registers backend commands for preferences, imports, search, export, consent and reference crawling. UI invokes those commands. SQLite storage and lexical retrieval exist. Retrieval calls actual loopback Ollama embeddings; vector or reranker failure falls back to deterministic lexical reranking. That is an implemented degraded mode, not a fabricated model response. Optional cross-encoder serving remains an external integration requiring engine-specific qualification.

**Scope honesty:** manual LinkedIn permalink/content import is a real supported path, not evidence of authenticated automated LinkedIn ingestion. Browser capture imports require the external authenticated provider and bundled/runtime tooling. The paused README remains a standing intent signal. PR #166 body records prior actual frontend/Rust passes but current-head acceptance is not implied by them; current review rollup includes failure.

**Entry/journey to qualify:** Tauri `run()`/registered commands and React `src/App.tsx`; new vault -> supplied document -> restart -> offline search -> citation-bearing context -> Markdown export -> reopen. Add absent model service, malformed capture, duplicate source, consent revoke, migration and unwritable vault cases. CVP is offline import/search/export with faithful provenance. Full project needs an explicit supported connector/model/crawl contract and data migration policy.

**State:** S/I; prior T reported in PR, current checks not all green; U.

Evidence: [ResearchLedger/apps/desktop/src-tauri/src/lib.rs:1026](https://github.com/KooshaPari/PhenoApps/blob/c86d5a3548c8f2197ee44ac7a8ea485286b48ee9/ResearchLedger/apps/desktop/src-tauri/src/lib.rs#L1026), [ResearchLedger/apps/desktop/src-tauri/src/embeddings.rs:16](https://github.com/KooshaPari/PhenoApps/blob/c86d5a3548c8f2197ee44ac7a8ea485286b48ee9/ResearchLedger/apps/desktop/src-tauri/src/embeddings.rs#L16), [ResearchLedger/apps/desktop/src-tauri/src/rag.rs:229](https://github.com/KooshaPari/PhenoApps/blob/c86d5a3548c8f2197ee44ac7a8ea485286b48ee9/ResearchLedger/apps/desktop/src-tauri/src/rag.rs#L229), [ResearchLedger/src/App.tsx:103](https://github.com/KooshaPari/PhenoApps/blob/c86d5a3548c8f2197ee44ac7a8ea485286b48ee9/ResearchLedger/src/App.tsx#L103).

## Pose Roulette: private pose practice and native original capture

**Intended user/outcome:** add personal pose references, spin a deterministic local wheel, follow a person/pose guide, take an original camera photograph or attach an existing original, save/share optionally rendered recap.

**Substantive implementation:** Flutter camera controller opens real native cameras, uses ML Kit pose/segmentation, handles generation cancellation and app lifecycle, and calls `takePicture`. Native channel checks confirmed save results and throws on missing mask/recap output. Swift recap renderer uses AVAssetWriter. Browser source separately handles workers, timeouts, lifecycle and person inference. These are real implementations, not readiness evidence.

**Gaps:** native and web branches have independent versions/acceptance; manifest version does not reconcile every PR title. Device model availability, downloaded assets, cold preparation, repeated camera pause/resume, orientation/mirroring, cancellation and exported artifact integrity need exact-head runtime/device proof. Existing issue #174 records hosted runner initialization trouble; provider setup failure is distinct from an application assertion failure.

**Entry/journey to qualify:** `lib/main.dart`, `web/public/index.html`, platform bridges. The policy for this audit forbids screen capture; future device qualification must remain text/log/file based unless operator policy changes. CVP needs deterministic reference selection + native original capture + explicit guide-unavailable behavior + verified original export. Full scope adds each promised model/guide/recap path with supported-device evidence.

**State:** S/I, U. Eight PRs must not be merged as interchangeable copies.

Evidence: [apps/pose-roulette/lib/capture.dart:41](https://github.com/KooshaPari/PhenoApps/blob/5a603d5aa9757c9626a1e2ae11fb4ec213d7963a/apps/pose-roulette/lib/capture.dart#L41), [apps/pose-roulette/lib/native.dart:4](https://github.com/KooshaPari/PhenoApps/blob/5a603d5aa9757c9626a1e2ae11fb4ec213d7963a/apps/pose-roulette/lib/native.dart#L4), [apps/pose-roulette/platform/ios/RecapRenderer.swift:232](https://github.com/KooshaPari/PhenoApps/blob/5a603d5aa9757c9626a1e2ae11fb4ec213d7963a/apps/pose-roulette/platform/ios/RecapRenderer.swift#L232), [apps/pose-roulette/test/domain_test.dart:1](https://github.com/KooshaPari/PhenoApps/blob/5a603d5aa9757c9626a1e2ae11fb4ec213d7963a/apps/pose-roulette/test/domain_test.dart#L1).

## FocalPoint: screen-time plans with actual enforcement

**Intended user/outcome:** a person configures rules/rituals, imports task/calendar/activity events, earns/spends rewards, and observes verifiable screen-time enforcement with an audit trail.

**Substantive implementation:** portable Rust policy engine and connector clients exist; GitHub connector uses actual HTTP and `wiremock` only under test configuration. A separately named `focus-connectors-mock-familycontrols` emits deterministic synthetic events and always reports healthy in mock mode: useful simulation, not Apple enforcement proof.

**Production gap:** `FocalPointToolsImpl.build_mcp_tools` registers task/rule/wallet/penalty tools whose synchronous calls return empty arrays/zero balance plus an async-context note. The STDIO server explicitly calls `build_mcp_tools`; an async bridge exists separately but these placeholder calls do not use it. This is not dismissed as harmless test-only mocking. Archived iOS folder contains only icons although README claims SwiftUI shipped. Default `archive/FocalPoint` is a gitlink, so recovery of that external commit's native source is a separate custody task, not absence proof.

**CVP:** choose one real event -> rule -> durable ledger -> actual device enforcement -> observed explanation/reversal journey, or explicitly scope a desktop planner without claiming enforcement. Never ship synthetic balances as actual state. **Full:** native source custody, supported connectors/OAuth, sync, entitlements/device acceptance, auditable rewards/penalties and onboarding. Existing archive/pause intent blocks automatic revival.

**State:** S; partial I, native source/U UNKNOWN; imported branch not release-ready.

Evidence: [crates/focus-mcp-server/src/tools.rs:29](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/crates/focus-mcp-server/src/tools.rs#L29), [crates/focus-mcp-server/src/tools.rs:175](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/crates/focus-mcp-server/src/tools.rs#L175), [crates/focus-connectors-mock-familycontrols/src/lib.rs:164](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/crates/focus-connectors-mock-familycontrols/src/lib.rs#L164), [crates/connector-github/src/lib.rs:205](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/crates/connector-github/src/lib.rs#L205).

## HeliosApp: desktop agent runtime and terminal sessions

**Intended user/outcome:** launch a real provider-backed terminal/session lane, send work, inspect output, approve an eligible request, restart and recover session/audit state.

**Substantive implementation:** runtime exports a local bus, boundary dispatcher, lifecycle/session/terminal registries, redaction and operation handlers. In-memory registries are explicit architectural choices and need separate restart durability proof. Approval panel renders supplied requests and calls approval/rejection callbacks; it is a UI component, not proof a harness blocks/resumes correctly. Audit sink attempts buffered durable persistence/retries.

**Concrete gap found:** audit sink `catch { ... ${err} }` references an unbound `err`; this is a static correctness finding, not a reproduced compiler result. Persist logic snapshots a buffer, awaits storage, then clears the full buffer; concurrent append safety needs a targeted test before accepting audit durability. No claim that this code is wired into every runtime profile.

**CVP:** one real terminal/provider path with cancellation, restart persistence and approval correlation. **Full:** every advertised adapter, recovery, multi-lane isolation, durable audit, cross-platform packaging and operator usability. Preserve independent identity from Phinbox: an embedded approval panel is not the Swift tray/inbox extension product.

**State:** S/I, U; stale dependency PR and old import branch, README/manifests disagree on version.

Evidence: [apps/helios-app/apps/runtime/src/index.ts:7](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/helios-app/apps/runtime/src/index.ts#L7), [apps/helios-app/apps/desktop/src/components/approval/ApprovalPanel.tsx:15](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/helios-app/apps/desktop/src/components/approval/ApprovalPanel.tsx#L15), [apps/helios-app/apps/runtime/src/audit/default-audit-sink.ts:84](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/helios-app/apps/runtime/src/audit/default-audit-sink.ts#L84), [apps/helios-app/apps/runtime/src/audit/default-audit-sink.ts:117](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/helios-app/apps/runtime/src/audit/default-audit-sink.ts#L117).

## Apisync: reusable API transport library

**Intended consumer/outcome:** embed one typed service behind REST, GraphQL and WebSocket adapters with shared routing/middleware behavior.

**Implementation:** GraphQL endpoint parses POST JSON, executes `async_graphql`, serializes results and rejects malformed methods/body. Hyper adapter and WebSocket loop have real handling/error paths. In-memory ItemStore examples demonstrate protocol behavior, not a durable sync engine. Integration tests exist; not rerun.

**CVP:** a downstream consumer can embed one real REST/GraphQL operation with validation/error propagation. **Full:** specify actual synchronization semantics (conflicts, retries, ordering, backpressure, persistence) before calling the toolkit a complete sync platform; qualify each adapter with negative controls.

**State:** S/I; library usefulness plausible, consumer/build/runtime acceptance UNKNOWN. Conflicting README percentages are discarded.

Evidence: [apps/apisync/src/adapters/graphql/server.rs:37](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/apisync/src/adapters/graphql/server.rs#L37), [apps/apisync/src/adapters/rest/hyper_server.rs:1](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/apisync/src/adapters/rest/hyper_server.rs#L1), [apps/apisync/tests/rest_integration_tests.rs:1](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/apisync/tests/rest_integration_tests.rs#L1).

## Conft: layered TypeScript configuration

**Intended consumer/outcome:** read configuration with deterministic source precedence and typed validation; persist through the highest-priority writable adapter with secrets redacted in memory.

**Implementation:** ConfigManager walks sources and directs writes; FileConfigSource performs actual fs reads/JSON parsing/writes, caches data and deduplicates concurrent loads. `hydrate` is an intentional injection helper; its presence does not make production reads fake. Unit tests exercise precedence and writes. `set` updates entries before awaiting persistence, so failed-write/cache consistency and concurrent writes warrant acceptance cases.

**CVP:** import package into one real Node/Bun consumer, prove env-over-file precedence, typed missing/invalid errors, durable writes and secret rejection. **Full:** documented concurrency, packaging/version and consumer migration contract. Remove tracked dependencies only through an explicitly scoped preservation-safe cleanup, not this audit.

**State:** S/I, U. 13,797 tracked node_modules files inflate the old tree; 36 own files remain after excluding dependencies.

Evidence: [apps/conft/src/services/config-manager.ts:126](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/conft/src/services/config-manager.ts#L126), [apps/conft/src/adapters/file-adapter.ts:102](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/conft/src/adapters/file-adapter.ts#L102), [apps/conft/src/services/config-manager.test.ts:1](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/conft/src/services/config-manager.test.ts#L1).

## Tracely: small logging/tracing facade

**Intended consumer/outcome:** initialize logging/tracing and pass correlation/trace identifiers consistently.

**Implementation:** crate root exposes only logging/tracing. Logging initializes env_logger formatting, JSON macro creates JSON payload, tracing installs a fmt subscriber with EnvFilter. Trace/span identifiers are UUIDs. These sources do not implement the README's broad metrics/OTLP/Prometheus/Jaeger/Zipkin promises. Logger config fields for timestamps/location/correlation are present but inspected formatter does not apply them; this needs either implementation or narrower supported API.

**CVP:** consumer receives defined log records/correlation and repeat-init behavior. **Full:** decide whether retain a focused facade or use canonical shared observability; implement/export only selected contracts with consumer proof. A mock-free implementation can still be much narrower than its marketing.

**State:** S/I, U. Archived import/provenance from helix-logging and helix-tracing is retained.

Evidence: [apps/tracely/crates/tracely-core/src/lib.rs:23](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/tracely/crates/tracely-core/src/lib.rs#L23), [apps/tracely/crates/tracely-core/src/logging.rs:35](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/tracely/crates/tracely-core/src/logging.rs#L35), [apps/tracely/crates/tracely-core/src/tracing.rs:73](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/tracely/crates/tracely-core/src/tracing.rs#L73).

## Bifrost Extensions: gateway extensions, not a newly invented fork

**Intended consumer/outcome:** consume upstream Bifrost Go modules, add provider/plugin/control-plane capabilities and operate a routed inference request with authentic status/errors.

**Implementation:** agentcli and OAuth proxy providers contain real request forwarding/error mapping. GraphQL resolvers guard absent stores and delegate configured stores. However, server agent handlers return hard-coded stable status, empty messages and `sent` acknowledgement without integrating the client; SSE only emits initial connected state then waits. These production handlers cannot prove completed work. `server_stub.go` says smoke-build stub; exact build selection needs validation before drawing a compile conclusion.

**CVP:** one pinned upstream module + provider request + truthful failure/cancellation/status and zero invented sends. **Full:** supported routing/control-plane/plugin/store contracts, security boundaries, observability and deploy profile. Prefer maintained upstream module composition where semantics fit; fork only if a demonstrated patch cannot remain an extension. No upstream publishing authorized.

**State:** S/I, U, lives on old nondefault `main`.

Evidence: [server/handlers.go:14](https://github.com/KooshaPari/PhenoApps/blob/6a41bf015b9b4a333d2a2efd8d1f8670706a7a06/server/handlers.go#L14), [providers/agentcli/provider.go:125](https://github.com/KooshaPari/PhenoApps/blob/6a41bf015b9b4a333d2a2efd8d1f8670706a7a06/providers/agentcli/provider.go#L125), [api/graphql/resolvers/query.go:60](https://github.com/KooshaPari/PhenoApps/blob/6a41bf015b9b4a333d2a2efd8d1f8670706a7a06/api/graphql/resolvers/query.go#L60), [cmd/bifrost/cli/server_stub.go:5](https://github.com/KooshaPari/PhenoApps/blob/6a41bf015b9b4a333d2a2efd8d1f8670706a7a06/cmd/bifrost/cli/server_stub.go#L5).

## Archived infrastructure and planning/reference projects

PhenoInfra snapshot contains actual config loading, policy evaluation and OCI/Tailscale operational code; it is not merely documentation. But archive workspace points to missing `tests` member. `iac/phenotype-logging-stub` is a working local tracing initializer with an explicitly deferred shared-tracing migration; it is not a fake result. Library mocks in test-infra and contracts tests are legitimate test infrastructure.

For PhenoInfra/infrakit/sites/packages/retired BytePort and academic/reference copies, the useful accepted outcome is custody + honest successor routing. Building every historical project is not a completion requirement. Future reuse requires selecting a consumer, verifying license/provenance, adapting only required semantics and proving that consumer. Parpoura contains extensive plans and tests/scripts; this is not operational venture/economic acceptance. Existing pause mandates are preserved.
