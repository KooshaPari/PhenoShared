# Evidence and review limits

## Source coverage

All 20 branch trees were enumerated without truncation. All 231 unique package/build manifest paths were fetched for declared metadata and mapped to parent products. 59 selected implementation/test files were downloaded for the nine product journey samples. This is deep sampled implementation review plus exhaustive structural inventory; it is not a line-by-line correctness proof for every archived module, external gitlink or historical commit. Any uncovered consumer, packaging, external provider or native runtime acceptance remains UNKNOWN.

The parent audit separated PhenoShared into another lane; this repository document must not assert findings about its live Swift Phinbox from absence here. External repos were referenced but not audited. The source snapshot is dated 2026-10-16 Pacific; future branch/check state may drift.

## Selected implementation/test source examined

| Exact source | Lines in file | What this can establish |
|---|---:|---|
| [SessionLedger/crates/sl-daemon/src/http.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/SessionLedger/crates/sl-daemon/src/http.rs) | 2274 | Static source/test presence; behavior discussed in product audit, no test replay |
| [SessionLedger/crates/sl-daemon/src/main.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/SessionLedger/crates/sl-daemon/src/main.rs) | 1447 | Static source/test presence; behavior discussed in product audit, no test replay |
| [SessionLedger/crates/sl-daemon/src/archive.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/SessionLedger/crates/sl-daemon/src/archive.rs) | 427 | Static source/test presence; behavior discussed in product audit, no test replay |
| [SessionLedger/crates/sl-daemon/src/etl.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/SessionLedger/crates/sl-daemon/src/etl.rs) | 322 | Static source/test presence; behavior discussed in product audit, no test replay |
| [SessionLedger/crates/sl-viewer/src/main.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/SessionLedger/crates/sl-viewer/src/main.rs) | 58 | Static source/test presence; behavior discussed in product audit, no test replay |
| [SessionLedger/crates/sl-viewer/src/app.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/SessionLedger/crates/sl-viewer/src/app.rs) | 1721 | Static source/test presence; behavior discussed in product audit, no test replay |
| [SessionLedger/src/export/okf.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/SessionLedger/src/export/okf.rs) | 378 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/apisync/src/lib.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/apisync/src/lib.rs) | 43 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/apisync/src/adapters/graphql/server.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/apisync/src/adapters/graphql/server.rs) | 174 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/apisync/src/adapters/websocket/server.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/apisync/src/adapters/websocket/server.rs) | 635 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/apisync/src/adapters/rest/hyper_server.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/apisync/src/adapters/rest/hyper_server.rs) | 710 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/apisync/src/application/router.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/apisync/src/application/router.rs) | 88 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/tracely/crates/tracely-core/src/lib.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/tracely/crates/tracely-core/src/lib.rs) | 28 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/tracely/crates/tracely-core/src/tracing.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/tracely/crates/tracely-core/src/tracing.rs) | 219 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/tracely/crates/tracely-core/src/logging.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/tracely/crates/tracely-core/src/logging.rs) | 119 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/conft/src/services/config-manager.ts](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/conft/src/services/config-manager.ts) | 163 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/conft/src/adapters/file-adapter.ts](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/conft/src/adapters/file-adapter.ts) | 167 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/conft/src/services/config-manager.test.ts](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/conft/src/services/config-manager.test.ts) | 200 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/helios-app/apps/runtime/src/index.ts](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/helios-app/apps/runtime/src/index.ts) | 747 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/helios-app/apps/desktop/src/init.ts](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/helios-app/apps/desktop/src/init.ts) | 7 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/helios-app/apps/desktop/src/components/approval/ApprovalPanel.tsx](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/helios-app/apps/desktop/src/components/approval/ApprovalPanel.tsx) | 235 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/helios-app/apps/runtime/src/audit/default-audit-sink.ts](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/helios-app/apps/runtime/src/audit/default-audit-sink.ts) | 180 | Static source/test presence; behavior discussed in product audit, no test replay |
| [crates/focus-policy/src/lib.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/crates/focus-policy/src/lib.rs) | 686 | Static source/test presence; behavior discussed in product audit, no test replay |
| [crates/focus-mcp-server/src/tools.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/crates/focus-mcp-server/src/tools.rs) | 1294 | Static source/test presence; behavior discussed in product audit, no test replay |
| [crates/focus-connectors-mock-familycontrols/src/lib.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/crates/focus-connectors-mock-familycontrols/src/lib.rs) | 318 | Static source/test presence; behavior discussed in product audit, no test replay |
| [crates/connector-gcal/src/lib.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/crates/connector-gcal/src/lib.rs) | 319 | Static source/test presence; behavior discussed in product audit, no test replay |
| [crates/connector-github/src/lib.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/crates/connector-github/src/lib.rs) | 358 | Static source/test presence; behavior discussed in product audit, no test replay |
| [ResearchLedger/apps/desktop/src-tauri/src/lib.rs](https://github.com/KooshaPari/PhenoApps/blob/c86d5a3548c8f2197ee44ac7a8ea485286b48ee9/ResearchLedger/apps/desktop/src-tauri/src/lib.rs) | 1989 | Static source/test presence; behavior discussed in product audit, no test replay |
| [ResearchLedger/apps/desktop/src-tauri/src/commands.rs](https://github.com/KooshaPari/PhenoApps/blob/c86d5a3548c8f2197ee44ac7a8ea485286b48ee9/ResearchLedger/apps/desktop/src-tauri/src/commands.rs) | 279 | Static source/test presence; behavior discussed in product audit, no test replay |
| [ResearchLedger/apps/desktop/src-tauri/src/rag.rs](https://github.com/KooshaPari/PhenoApps/blob/c86d5a3548c8f2197ee44ac7a8ea485286b48ee9/ResearchLedger/apps/desktop/src-tauri/src/rag.rs) | 436 | Static source/test presence; behavior discussed in product audit, no test replay |
| [ResearchLedger/apps/desktop/src-tauri/src/embeddings.rs](https://github.com/KooshaPari/PhenoApps/blob/c86d5a3548c8f2197ee44ac7a8ea485286b48ee9/ResearchLedger/apps/desktop/src-tauri/src/embeddings.rs) | 420 | Static source/test presence; behavior discussed in product audit, no test replay |
| [ResearchLedger/apps/desktop/src-tauri/src/github.rs](https://github.com/KooshaPari/PhenoApps/blob/c86d5a3548c8f2197ee44ac7a8ea485286b48ee9/ResearchLedger/apps/desktop/src-tauri/src/github.rs) | 155 | Static source/test presence; behavior discussed in product audit, no test replay |
| [ResearchLedger/src/App.tsx](https://github.com/KooshaPari/PhenoApps/blob/c86d5a3548c8f2197ee44ac7a8ea485286b48ee9/ResearchLedger/src/App.tsx) | 1179 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/pose-roulette/lib/main.dart](https://github.com/KooshaPari/PhenoApps/blob/5a603d5aa9757c9626a1e2ae11fb4ec213d7963a/apps/pose-roulette/lib/main.dart) | 247 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/pose-roulette/lib/capture.dart](https://github.com/KooshaPari/PhenoApps/blob/5a603d5aa9757c9626a1e2ae11fb4ec213d7963a/apps/pose-roulette/lib/capture.dart) | 418 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/pose-roulette/lib/native.dart](https://github.com/KooshaPari/PhenoApps/blob/5a603d5aa9757c9626a1e2ae11fb4ec213d7963a/apps/pose-roulette/lib/native.dart) | 30 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/pose-roulette/lib/pose_fit.dart](https://github.com/KooshaPari/PhenoApps/blob/5a603d5aa9757c9626a1e2ae11fb4ec213d7963a/apps/pose-roulette/lib/pose_fit.dart) | 152 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/pose-roulette/test/domain_test.dart](https://github.com/KooshaPari/PhenoApps/blob/5a603d5aa9757c9626a1e2ae11fb4ec213d7963a/apps/pose-roulette/test/domain_test.dart) | 9 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/pose-roulette/platform/ios/RecapRenderer.swift](https://github.com/KooshaPari/PhenoApps/blob/5a603d5aa9757c9626a1e2ae11fb4ec213d7963a/apps/pose-roulette/platform/ios/RecapRenderer.swift) | 286 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/pose-roulette/web/public/job-lifecycle.js](https://github.com/KooshaPari/PhenoApps/blob/5a603d5aa9757c9626a1e2ae11fb4ec213d7963a/apps/pose-roulette/web/public/job-lifecycle.js) | 17 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/pose-roulette/web/public/person-engine.js](https://github.com/KooshaPari/PhenoApps/blob/5a603d5aa9757c9626a1e2ae11fb4ec213d7963a/apps/pose-roulette/web/public/person-engine.js) | 42 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/pose-roulette/web/public/README.md](https://github.com/KooshaPari/PhenoApps/blob/5a603d5aa9757c9626a1e2ae11fb4ec213d7963a/apps/pose-roulette/web/public/README.md) | 41 | Static source/test presence; behavior discussed in product audit, no test replay |
| [cmd/bifrost/cli/server.go](https://github.com/KooshaPari/PhenoApps/blob/6a41bf015b9b4a333d2a2efd8d1f8670706a7a06/cmd/bifrost/cli/server.go) | 161 | Static source/test presence; behavior discussed in product audit, no test replay |
| [cmd/bifrost/cli/server_stub.go](https://github.com/KooshaPari/PhenoApps/blob/6a41bf015b9b4a333d2a2efd8d1f8670706a7a06/cmd/bifrost/cli/server_stub.go) | 9 | Static source/test presence; behavior discussed in product audit, no test replay |
| [server/handlers.go](https://github.com/KooshaPari/PhenoApps/blob/6a41bf015b9b4a333d2a2efd8d1f8670706a7a06/server/handlers.go) | 188 | Static source/test presence; behavior discussed in product audit, no test replay |
| [api/graphql/resolvers/query.go](https://github.com/KooshaPari/PhenoApps/blob/6a41bf015b9b4a333d2a2efd8d1f8670706a7a06/api/graphql/resolvers/query.go) | 208 | Static source/test presence; behavior discussed in product audit, no test replay |
| [api/graphql/resolvers/mutation.go](https://github.com/KooshaPari/PhenoApps/blob/6a41bf015b9b4a333d2a2efd8d1f8670706a7a06/api/graphql/resolvers/mutation.go) | 151 | Static source/test presence; behavior discussed in product audit, no test replay |
| [providers/agentcli/provider.go](https://github.com/KooshaPari/PhenoApps/blob/6a41bf015b9b4a333d2a2efd8d1f8670706a7a06/providers/agentcli/provider.go) | 185 | Static source/test presence; behavior discussed in product audit, no test replay |
| [providers/oauthproxy/provider.go](https://github.com/KooshaPari/PhenoApps/blob/6a41bf015b9b4a333d2a2efd8d1f8670706a7a06/providers/oauthproxy/provider.go) | 192 | Static source/test presence; behavior discussed in product audit, no test replay |
| [services/researchintel/pipeline.py](https://github.com/KooshaPari/PhenoApps/blob/6a41bf015b9b4a333d2a2efd8d1f8670706a7a06/services/researchintel/pipeline.py) | 306 | Static source/test presence; behavior discussed in product audit, no test replay |
| [services/promptadapter/adapter.py](https://github.com/KooshaPari/PhenoApps/blob/6a41bf015b9b4a333d2a2efd8d1f8670706a7a06/services/promptadapter/adapter.py) | 351 | Static source/test presence; behavior discussed in product audit, no test replay |
| [SessionLedger/crates/sl-viewer/src/daemon_source.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/SessionLedger/crates/sl-viewer/src/daemon_source.rs) | 150 | Static source/test presence; behavior discussed in product audit, no test replay |
| [SessionLedger/crates/sl-daemon/tests/pipeline.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/SessionLedger/crates/sl-daemon/tests/pipeline.rs) | 104 | Static source/test presence; behavior discussed in product audit, no test replay |
| [crates/focus-mcp-server/src/server.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/crates/focus-mcp-server/src/server.rs) | 28 | Static source/test presence; behavior discussed in product audit, no test replay |
| [crates/focus-mcp-server/src/async_bridge.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/crates/focus-mcp-server/src/async_bridge.rs) | 59 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/helios-app/apps/runtime/src/policy/approval-queue.ts](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/helios-app/apps/runtime/src/policy/approval-queue.ts) | 149 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/helios-app/apps/runtime/src/providers/adapter.ts](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/helios-app/apps/runtime/src/providers/adapter.ts) | 234 | Static source/test presence; behavior discussed in product audit, no test replay |
| [apps/apisync/tests/rest_integration_tests.rs](https://github.com/KooshaPari/PhenoApps/blob/65a8c80d357ccb37b0f7c25555279ba4bcbc261c/apps/apisync/tests/rest_integration_tests.rs) | 227 | Static source/test presence; behavior discussed in product audit, no test replay |
| [ResearchLedger/apps/desktop/src-tauri/src/storage.rs](https://github.com/KooshaPari/PhenoApps/blob/c86d5a3548c8f2197ee44ac7a8ea485286b48ee9/ResearchLedger/apps/desktop/src-tauri/src/storage.rs) | 1530 | Static source/test presence; behavior discussed in product audit, no test replay |

## Local archived source samples

| File in default archive | Evidence |
|---|---|
| `archive/PhenoInfra/crates/pheno-config/src/lib.rs:1` | Actual Figment/default/file/env config implementation, domain resource types |
| `archive/PhenoInfra/infrakit/crates/phenotype-policy-engine/src/lib.rs:1` | Real module exports/context/rule evaluation facade; no claim all consumers qualify |
| `archive/PhenoInfra/iac/oci-lottery/src/main.rs:115` | Operational async CLI/backoff and fixture/unit tests |
| `archive/PhenoInfra/iac/oci-post-acquire/src/main.rs:75` | Explicit dry-run mutation skip contract |
| `archive/PhenoInfra/iac/tailscale/tailscale-keygen/src/main.rs` | Real operational key minting entrypoint; no API call executed |
| `archive/PhenoInfra/iac/phenotype-logging-stub/src/lib.rs:1` | Working local tracing shim and deferred migration explanation |
| `archive/PhenoInfra/infrakit/crates/phenotype-test-infra/src/fixtures.rs:1` | Mocks are intentional test infrastructure |
| `archive/PhenoInfra/Cargo.toml:20` | Declared workspace has missing `tests` member; manifest presence != compile proof |

## Production gaps vs test support

| Finding | Classification | Why |
|---|---|---|
| FocalPoint zero wallet/empty task MCP responses | Production placeholder | Registered Tools implementation emits synthetic values; STDIO server calls build_mcp_tools; async bridge exists separately |
| FocalPoint mock FamilyControls crate | Explicit simulation | Deliberately named mock connector, deterministic synthetic events; not real device enforcement |
| GitHub connector wiremock | Test mock | Under test module, real HTTP client exists outside |
| SessionLedger Settings alert | Production UX stub | Native menu claims settings but displays coming-soon text |
| SessionLedger mock source | Explicit fixture/data-source branch | Other branch fetches daemon sessions; not all native data mocked |
| Helios ApprovalPanel props/callbacks | UI implementation, integration unproven | Component itself cannot prove real harness permission round trip |
| Bifrost hard-coded agent status/send/messages | Production placeholder | TODO client integration; success acknowledged without sending |
| Bifrost server_stub.go | Build-profile uncertainty | Source describes smoke-build replacement; actual selection not compiled here |
| ResearchLedger lexical fallback | Implemented degraded mode | Preserves citation context when optional local model unavailable; not fake embeddings |
| IaC logging-stub | Limited working adapter | Actually installs tracing subscriber; promised future export migration is separate |
| HTML placeholders / template substitutions | Not implementation stubs | Input hints and template parameters carry no invented user result |

## Read-only hosted receipts

PR [#166](https://github.com/KooshaPari/PhenoApps/pull/166), [#167](https://github.com/KooshaPari/PhenoApps/pull/167), [#181](https://github.com/KooshaPari/PhenoApps/pull/181) head/check rollups were read. [Branch/custody](branch-custody.md) records exact head SHAs and observed statuses. Prior run URLs described in #166 body are historical evidence, not current-head test replay. No CI run was started and no paid runner dependency proposed.

## Documentation verification and delivery

Expected verification is docs-only: every relative Markdown link resolves, all listed source links have known commit/path provenance from cached nontruncated trees, manifest rows equal 231 unique discovered paths, no authored file exceeds 500 lines, diff contains only this audit directory, no whitespace errors, original checkout remains untouched. Commit metadata must include `tx-agent: codex` and `tx-validated: manual`. Final delivery reports actual commit/branch/PR rather than claiming merge/runtime acceptance.

No credentials, transcripts, user data, raw screenshots or recordings are included. These documents contain source paths, implementation findings, intent decisions and reviewable planning only. Detailed temporary raw metadata was retained under `/tmp/phenoapps-deep-evidence-20261016` during audit; repository Markdown remains the durable review artifact.
