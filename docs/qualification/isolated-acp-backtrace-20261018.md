# One passive ACP backtrace diagnostic

> Rendered from `isolated-acp-backtrace-20261018.json`; both files committed together.

Generated: 2026-10-18T01:38:35.350286+00:00

Exactly one passive load was sent under the unchanged PR23 strict sandbox policy.
The only child environment addition was `RUST_BACKTRACE=1`. Six fresh actual OS
controls passed before launch. No prompts, controller grants, permission widening,
or implementation edits were made. Original and copied archive hashes remain unchanged.

Adapter initialize/close succeeded and adapter exited 0. Passive load failed with
JSON-RPC -32603 because the owned daemon exited101 before ready. The first relevant
application frame identifies KCode provider-core shared HTTP client construction,
called by ambient notification startup. No HarnessDesk application frame appears.

```text
0: std::panicking::begin_panic::<&str>
1: <system_configuration::dynamic_store::SCDynamicStore as core_foundation::base::TCFType>::wrap_under_create_rule
2: <system_configuration::dynamic_store::SCDynamicStore>::create
3: <system_configuration::dynamic_store::SCDynamicStoreBuilder<()>>::build
4: hyper_util::client::proxy::matcher::mac::with_system
7: <reqwest::proxy::Matcher>::system
8: <reqwest::async_impl::client::ClientBuilder>::build
9: jcode_provider_core::shared_http_client::{closure#0}
18: jcode_provider_core::shared_http_client
19: <jcode_app_core::notifications::NotificationDispatcher>::new
20: <jcode_app_core::ambient::runner::AmbientRunnerHandle>::new
21: <jcode_app_core::server::Server>::new_with_name
22: jcode::cli::dispatch::run_main::{closure#0}
23: jcode::cli::startup::run::{closure#0}
```

The chain reaches Reqwest system proxy discovery, hyper-util macOS matcher, then
SCDynamicStore creation and a NULL-object panic under the existing Mach denial.
This identifies KCode ownership of the startup repair; it does not authorize a
sandbox relaxation or establish successful replay.

Exact commands, source checkout/head, artifact hashes and per-dimension verdicts
are in the paired JSON. Raw private stdout/stderr remain under the owned run root;
the public receipt contains hashes and selected sanitized frames only.

```text
Passive load diagnostic
|-- Implementation: PASS - private diagnostic driver hash recorded above
|-- Usability: FAIL - session/load -32603; daemon exit101
|-- Validation: PASS - one actual request and fresh six-control witness in private receipt
|-- Assurance: UNKNOWN - independent review pending
```

Not run: runtime repair, model/control requests, native acceptance, or second diagnostic.
