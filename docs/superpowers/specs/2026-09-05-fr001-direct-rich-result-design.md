# FR-001 direct rich result design

Status: approved bounded design for test-only implementation. No new runtime
semantics are selected. Scope is the existing direct `Agent::run` contract,
not AgentExecutor conversion, session state or dependency dispatch.

## Requirements

Extend `tests/test_agent_dispatch.rs` with a controlled Agent that returns
Text, Json and Error content, a tool record and all four nonzero metrics.
Call it through `&dyn Agent` with a fixed Context; assert each field against
independent constants, not another output produced by the same fixture.
Include a domain Err case and assert its exact variant/message.

Use the existing domain types in `src/domain/context/mod.rs` and trait in
`src/domain/agents/mod.rs`. Output lacks PartialEq, so compare content by
matching variants and compare records/metrics field by field. Do not change
production types solely for test convenience.

## Verification

Run default-feature root-package `test_agent_dispatch` with installed Rust
1.95.0, offline and locked. First demonstrate assertion sensitivity with a
deliberately wrong fixture metric, then correct that fixture and obtain a
passing run. This is test-only negative-control validation of an existing
contract, not evidence of a newly repaired production defect.

Retain all existing tests and user changes. Only the test file may change at
execution time. No source, manifests, locks, registry or forensic evidence
edits; no network/install in the deterministic acceptance run. A failure requiring broader work is reported, not
silently repaired. Passing establishes only the covered direct contract and
default-feature test target, not wrapper parity or full workspace acceptance.

## Live-model qualification requirements

Live-model qualification is a separately reported companion to the exact direct
result oracle, not a substitute for it. The deterministic fixture cannot be
reported as a model call, and model-generated text cannot establish exact
producer-record or metric preservation by itself.

Credentials must be supplied only through environment variables. Never write
their values into source, commands, logs, fixtures, reports or commits. Discover
the available model dynamically from the configured endpoint; do not hard-code
a model ID or infer availability from an older result. Prefer an available
approximately 1-2B model with a free-capable route. If discovery cannot establish
the model size or free route, report that qualification as unknown rather than
silently substituting a paid/larger model.

Remote timeout, missing credentials, unavailable endpoint/model and failed
discovery are test precondition failures, not FR-001 assertion failures or
passes. Bound any remote request timeout explicitly before execution. Endpoint,
environment-variable names, supported discovery API and timeout configuration
must be verified from the actual provider adapter before a live run; this
planning change supplies no credentials, selects no endpoint and authorizes no
installation or paid call.

Resume remains excluded. No screenshot or full desktop capture is allowed.
No UI is needed for direct tests or endpoint calls; if a later independently
authorized step requires UI, restrict it to the focused foreground window/process
inside an isolated container or virtual-user context. Never capture unrelated
windows, desktop state or credentials.
