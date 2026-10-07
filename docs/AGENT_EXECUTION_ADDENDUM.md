# Shopping Home — agent execution and founder-alpha addendum

**AH-1.0.0 | SH-KIT-2026.10.05.2 | Integrated baseline: SH-SPEC-1.3.0**

This addendum is the current execution overlay for the complete kit. It retains the original source PRD, all 228 integrated requirements, 61 verification plans, the existing behavioral baseline, the Drop application and unsigned extensions. It adds a full project trace, fast iteration commands, ready service acceptance scenarios and an executable route from the preview to a supervised founder alpha. It is not a claim that the missing service has been built.

## 1. The next result to produce

The next project result is a working, owner-controlled URL on the sibling's actual Apple devices, an authenticated shopping workspace, two qualified exact-variant source paths, and a correct notification delivered while the browser is closed. Run a separate bounded real-offer decision experiment in parallel. The first proves operating continuity; the second tests whether Shopping Home actually removes comparison work.

Do not replace this result with a larger requirement count, a more elaborate grader, another framework comparison or a broader store directory. The venture remains a Shopping Home: do the broad work internally and present a small set of trustworthy choices externally. A recommendation that confirms the usual merchant can succeed. A shorter search caused by false confidence fails.

The full system still includes category-extensible canonical products, variants, bundles, seller offers, market retrieval, pricing history and forecasts, promotions, personal benefits, a common route engine, external assistants and separately qualified transaction capabilities. V1 is the foundational operated loop, not the entire company. V2/V3 and qualified execution are not activated by this handoff.

## 2. What changes—and what does not

| Object | Status in this update |
|---|---|
| Source PRD | PRD-1.2 remains the sibling-authored source; all 39 numbered requirements retained. |
| Integrated specification | SPEC-1.3.0 remains the 140-page human-readable baseline, with unchanged native sources. |
| Public application | DROP-1.3.0 is unchanged. This is a private handoff update, not another claimed application release. |
| Protected behavior | BC-1.0.0 and its original lock are unchanged. Independent adoption is still required. |
| Extension packages | EXT-0.1.0 remains unsigned; Safari/Chromium/Firefox qualification is still separate. |
| Execution tooling | New AG-1.0.0 wrapper, complete matrix, scope routing, fresh evidence and verifier self-checks. |
| Service acceptance | New FA-0.1.0-candidate scenarios and black-box runner. No real service driver is supplied. |
| Distribution | SH-KIT-2026.10.05.2 replaces the previous outer kit. |

`release/current.json` controls the current distribution. The old `release/versions.json` is retained within the protected inherited baseline and identifies those components' original package. Do not globally replace “1.3” or treat every document, product phase and executable as one version stream. `docs/VERSION_ADDENDUM.md` records the distinction.

Original artifacts and failed runs remain historical evidence. The sibling's unique edits must be retained during any repository integration. The three current project-knowledge documents are complete generated views, not short summaries. The PDF and native engineering files remain available for different readers.

## 3. Ownership and the two views

The sibling owns the customer promise, product priorities, desired behavior and budget. A named technical owner owns integration, authorization, storage, source qualification, deployment and recovery. A separate reviewer controls protected semantics and security-sensitive release decisions. Counsel/regulated partners control legal and protection-product conclusions. Agents can prepare evidence; they cannot impersonate those roles.

The owner view should answer: what works, what changed, what is unavailable, which decision she must make, and who handles the problem. It should never force her to read a parser stack trace or decide whether an authorization failure is safe.

The engineering view links exact source intent to code and evidence. This view stays in the private kit, repository and control environment. Consumer shopping provenance—price age, source, selected variant and reason for an alert—remains appropriate in the shopper app. Requirement matrices, test counters, signing keys and reviewer records do not.

Low-touch operation requires explicit exceptions, not the absence of maintenance. A source redesign, expired credential, unknown send outcome or loss of the operator must have a safe state. The kit does not assume that another chat will arrive before an unsafe action.

## 4. Start once, then iterate in a small context

Before touching an existing application, inventory its current repository, branches, configuration, data migrations, deployments, tests and observed failures. Choose retain/adapt/replace at the component level. Do not create a competing application or overwrite unique source decisions because the kit is more extensive.

The root `AGENTS.md` is the primary agent instruction file. It directs the agent to the current manifest, relevant packet and exact trace rather than asking it to ingest 140 pages on every edit. The official Codex guidance describes using scoped AGENTS instructions; the kit uses that mechanism without assuming that an instruction file itself enforces filesystem or production access. [AS1]

```sh
python3 tools/agent_check.py doctor
python3 tools/agent_check.py run --tier fast
python3 tools/agent_check.py plan --packet P01
python3 tools/agent_check.py trace --requirement SF-05
```

The doctor checks tools, locks, source trace and known decisions. It installs nothing. The checked environment uses Node, a TypeScript compiler and Python. Fast checks additionally require the reviewed JSON Schema and cryptographic-test dependencies; full checks need pytest, PyYAML and Playwright/Chromium. `requirements-local.txt` records the inherited reproduction environment, not a production patch policy. Review dependencies in a disposable environment; never expose provider tokens to a build merely to make installation easier.

Official Codex security guidance separates sandbox and approval controls. This toolkit similarly assumes an independently configured sandbox. Sanitized environment variables and a temporary directory do not prevent hostile candidate code from reading accessible files or making network requests. [AS2]

## 5. The traceability matrix is complete; the implementation is not

`agent/traceability_matrix.json` and `.csv` contain exactly one row for each of the 228 integrated requirements. Each preserves the exact requirement wording, source ID/page/locator, applicability, interpretation status, verification plans, execution packets, existing work references, available code bindings and explicit evidence gaps.

Three case-link columns are intentionally separate:

| Column | Meaning |
|---|---|
| `case_ids` | Existing scoped preview/domain/packaging checks that exercise part of the requirement. |
| `reference_case_ids` | Reference-rule, schema, verifier or mutation-sensitivity checks. These are not an implemented live feature. |
| `service_case_ids` | Ready black-box integration scenarios that require an actual candidate service driver. |

Every row has its existing verification blueprint. Plans state setup, acceptance, negative cases and evidence. `PLAN_ONLY` is a real readiness state, not a missing value to fill with green. All baseline rows remain `NOT_QUALIFIED` for whole-requirement completion until their full applicable evidence exists.

`agent/test_catalog.json` indexes all currently collected reference cases as well as the new service and verifier cases. It does not equate every catalogue entry with one executed test. A parameterized schema case, a behavioral case, a physical-device plan and a customer interview are different evidence units. Count them separately.

Implementation symbol links prove only that a named portion exists. They do not establish transaction correctness, data isolation, API compatibility, real retailer support or production release. The fresh run manifest binds the exact files actually checked; older screenshots or passing reports are never silently used as the current run.

## 6. Fast feedback is an executable contract

```sh
python3 tools/agent_check.py run --tier fast
python3 tools/agent_check.py run --tier fast --requirement PE-02
python3 tools/agent_check.py run --tier fast --packet P06
python3 tools/agent_check.py run --tier fast --changed prototype/src/domain.ts
```

The unfiltered fast command verifies both protected baselines and the entire source trace, creates a disposable copy, compiles fresh TypeScript, runs the handoff's own tests and then the existing domain, parity, replay, acceptance, grader-self and public-package suites. It writes a unique `.agent-runs/<run-id>/` with logs and structured evidence. It never rebuilds or overwrites the shipped Drop ZIP.

Requirement/packet selection runs whole linked suites, not a hand-picked favorable test. Unknown IDs fail. Unknown changed paths conservatively select the full fast core. A future service path selects its integration obligation; without an actual driver that part remains BLOCKED. A scope containing only plans cannot obtain a zero-test pass.

Every suite must produce its required case identifiers. Duplicate IDs, missing cases, invalid counters, hidden failures, skips, XFAIL/XPASS outcomes, stale source hashes and zero-case results fail or block feedback. The four inherited acceptance cases explicitly delegated to grader self-tests are accepted only when the actual grader-self suite also runs successfully. They are not silently added to the behavioral pass count.

A source change during a run invalidates the result. The wrapper records input digests, locked expectations, the temporary build hash, candidate artifact hashes, commands, environment and case-level outcomes. The artifact hash identifies the newly tested temporary build, not an unchanged historical Drop. Default checks make no vendor calls and need no application credentials.

`PASS_LOCAL_FEEDBACK` means exactly that. It does not mean every requirement passed, the feature is integrated, the browser is Safari, the database is PostgreSQL, the email arrived or the product is ready for customers.

## 7. Full, origin and mutation checks

```sh
python3 tools/agent_check.py run --tier full
python3 tools/agent_check.py run --tier origin
python3 tools/agent_check.py run --tier full --service-driver agent-progress/local/driver.json
python3 tools/mutation_probe.py
```

A new `apps/web`, `apps/mobile` or `apps/extension` tree does not inherit the old preview's evidence. Full checks report BLOCKED until a reviewed action-level test binding exercises that new client against the protected semantics. This is verifier wiring, not permission to change the expected behavior.

Full is deliberately unfiltered. It adds the inherited specification's collected pytest cases, strict adapter type checks, loopback HTTP default checks and isolated Chromium DOM tests. A future operated-service tree also requires the separate service integration driver; full local tests are not a substitute for that tree's behavior.

Origin adds actual HTTP-origin browser persistence and CSP tests. A failure to launch/navigate must remain visible. Chromium actual-origin success, if obtained, still does not establish Safari, Firefox, Vercel routing, native iOS, installed extension behavior or store approval. A desktop WebKit test is not an iPhone qualification either.

The mutation probe changes four specific pieces of actual candidate code in temporary copies: missing price becoming zero, ignoring repeated-check staleness, re-alerting an unchanged price, and treating a Wallet rename as a new reminder schedule. It first requires an unmutated baseline pass. A mutant counts as killed only when it compiles and a relevant protected behavior test fails; syntax errors, lost receipts and missing tests do not count. It is a targeted sensitivity check, not a claim of complete mutation coverage.

Pytest documents distinct exit states and explicit skipped/expected-failure behavior. The wrapper therefore checks case records and JUnit output in addition to process status; a collection problem or expected failure is not accepted as proof that a missing capability works. [AS5]

## 8. Ready service acceptance: 55 scenarios, not 55 shipped features

`agent/alpha_scenarios.json` defines 55 candidate scenarios with 110 explicit assertions: 54 are V1 founder-alpha cases; the sidecar migration case is separately staged in P10/V2 and is not a V1 prerequisite. `agent/ALPHA_CASEBOOK.md` is the readable complete view. The associated fixture is synthetic, isolated and contains no real secret. `tools/alpha_acceptance.py` executes those assertions against a supplied driver.

The scenario groups cover account denial and ownership, command idempotency, optimistic concurrency, transactional crash boundaries, Wallet-secret response handling, deletion/restore, V1-to-V2 sidecar continuity, failed capture, exact-variant observation acceptance, public/private context separation, scheduling denominators, budgets, repeated/stale/out-of-order observations, episode/outbox behavior, provider uncertainty, quiet-hour revalidation, calendar reminders, partial Wallet use, sale duplication, attribution and operating stops.

```sh
python3 tools/alpha_acceptance.py --list --packet P05
python3 tools/alpha_acceptance.py --driver agent-progress/local/driver.json --packet P05
```

No driver is delivered because there is no real operated backend in this kit. The default `founder-alpha` profile has 54 cases; `--profile all-planned` includes the 55th V2 migration case. Missing driver returns all selected cases BLOCKED and exits 2. A skeleton that answers NOT_IMPLEMENTED is honest but not a feature. A second in-memory service written just to emit expected answers is not a PostgreSQL or notification implementation.

The JSONL protocol sends only actions and inputs to the driver. The verifier retains assertions. The driver maps test aliases to real IDs, calls actual service entry points, and exposes read-only normalized evidence. It must not directly insert approved observations after bypassing ingestion, write a note straight to the database rather than exercise the API, or manufacture provider receipts.

Test-only faults and reset facilities must stay in an isolated harness, never in a public production endpoint. The driver configuration declares its mode, but the release reviewer corroborates the database, process, transport and isolation evidence. The protocol's reset booleans are a guard, not proof of reality. Complete semantics for actions, clock, counters and projections are in `agent/DRIVER_PROTOCOL.md`.

## 9. Two actual contract defects must be resolved explicitly

The audit found two inherited request/response mismatches:

| Decision | Existing contract conflict | Affected work |
|---|---|---|
| CD-001 | WatchCreate/WatchPatch accept notes up to 5000 characters; Watch responses allow only 2048. | Long-note round-trip, validation, migration and UI error behavior. |
| CD-002 | WatchCreate.manual_title permits 2048 characters; Watch.title permits only 256. | Full source-title preservation versus display truncation and response validation. |

Neither is fixed by silently discarding content, broadening a response validator, or changing an expected test. The reviewer must align the limits or explicitly define a lossless full-source field plus a bounded display representation. Add boundary cases at limit minus one, limit, limit plus one, Unicode and round-trip. For existing stored data, define migration and export behavior.

`agent/contract_decisions.json` records the mismatch and options. The protected OpenAPI stays unchanged in this delivery. Ordinary short-input work can proceed; the affected long-input behavior/release claim is held. A check confirming the known mismatch is an audit check, not evidence that the product correctly handles long notes.

No other point is silently promoted from suggestion to source requirement. New service-case shapes are candidate acceptance details and must be reviewed before freezing a production behavior contract.

## 10. Work sequencing and parallel execution

| Packet | Concrete output | Principal dependency or gate |
|---|---|---|
| P01 | Verified current handoff, existing-code disposition, real owner/reviewer assignments. | Repository access and ownership facts when integrating existing work. |
| P02 | Independently adopted oracle, protected CI and attempted-bypass proof. | Administrator and reviewer; not the implementation agent's own approval. |
| P03 | Exact-byte hosted preview and actual Apple/Chromium behavior. | Authorized owner account/plan, device access, no private public bundle. |
| P04 | Explicit capture-to-review-to-save on Safari/Chromium; Firefox separately. | Device/signing/permission evidence; source code alone is insufficient. |
| P05 | Authenticated Node/PostgreSQL core with migration, isolation and recovery. | Reviewed service choices and the actual candidate integration driver. |
| P06 | Two exact-variant source paths, then F7/FS2 expansion. | Source policy and independent ground truth; Q5/Q10 remains separate. |
| P07 | Durable due checks, episodes, outbox, real authorized email and reconciliation. | Operated core/source paths, approved recipient and provider. |
| P08 | Supervised founder alpha, drills and qualified bounded beta. | Critical device, data, source, notification and independent review gates. |
| P09 | Native iOS client over stable contracts. | Actual signed device binary, secure storage/share/push/offline tests. |
| P10 | V2 canonical product/route and decision-compression layer. | Reviewed V2 scope, stable evidence, source rights and common pricing semantics. |
| P11 | A real augmentation/protection product with an obligor and funded process. | Counsel, partner and operational qualification. |
| P12 | A specific assisted/delegated/proxy route with exact authority and recovery. | Actual contracts, payments, return/refund support and separate approvals. |
| D01 | Bounded real-offer search-fatigue study. | Consent, real shopping need, named coverage and honest human-assistance accounting. |

These packets refine the existing W/B/X work; their effort is not added again. `agent/packets/` supplies linked requirements, allowed roots, blockers, tasks and evidence receipts. A root allowlist never overrides a protected file.

Parallelize disjoint implementation tasks against one reviewed contract: core/storage, source qualification, capture/device work and research instruments can proceed where their dependencies permit. Do not let several agents change the same schema, oracle or release manifest independently. One integration owner reconciles contracts and evidence. Separate worktrees reduce code conflicts, not semantic conflicts.

## 11. Founder alpha: prove continuity without staging fake success

The first operated loop is: save an exact item, persist under the right account, obtain qualified observations, schedule later checks, evaluate the protected rule, send a correct authorized notification, and return to the same shopping context. Test negative and recovery paths as part of that loop.

Use two named retailer paths with contrasting source behavior before claiming seven-store reliability. Preserve both the founding F7 list and FS2 seeds; do not count a directory entry as a monitoring adapter. Q5/Q10 stays a frozen, independent generalization exercise, not a convenient source of development examples.

A proposed seven-day supervised observation window measures all due windows, attempts, accepted observations, missed checks, source blocks, queued/delivered/unknown notifications and operator minutes. It is not evidence of long-term reliability. Source prices may remain unchanged; that is a legitimate result. Test synthetic drops only in a clearly isolated test tenant/provider and never insert them into genuine history.

A stopped or inaccessible source preserves the last accepted evidence with its age and limitation. A restart preserves ownership and idempotency. A provider timeout is reconciled or kept unknown, not treated as permission to send again. Loss of a technical owner or funding stops new risk-bearing activity while preserving appropriate user access and existing obligations.

## 12. D01 tests the venture, not merely the V1 utility

A perfect save-and-remind workflow would not establish that Shopping Home removes the decision cost behind default-vendor reliance. D01 therefore runs alongside the product build with real needs and bounded, named offers.

Record the usual merchant and why it is normally preferred before showing the recommendation. Collect exact variant, quantity, price/currency, shipping, tax completeness, delivery, returns, available benefits and source date. Human collection is allowed and labeled; its effort belongs in the record. Never turn a small checked set into “we searched everywhere.”

Present a recommended qualifying route, a materially different alternative and Show all. The participant should explain the recommendation and its uncertainty. Record active effort, extra checks, corrections, chosen route and reopening at the actual decision deadline. Existing vendor winning can be success. Less searching because copy concealed unknowns is failure.

The adjacent research templates are blank instruments, not completed customer research. Her feedback is important founding input; a later small outside cohort tests whether the same value appears beyond the family. Counts, evidence classes and correction reasons matter more than optimistic percentage summaries.

## 13. Safe code migration and platform evidence

The lifecycle architecture remains the previously researched family: Next/React DOM/PWA, WXT-managed extensions and later Expo/React Native iOS; shared TypeScript domain/contracts, Node control plane, PostgreSQL and isolated workers. This update does not reopen that matrix without evidence.

Reuse behavior, API meaning, source fixtures, money/identity semantics and acceptance vectors. Adapt or replace rendering, persistence, native extension targets and lifecycle integration deliberately. An agent-assisted translation is acceptable only if it passes the same behavior and the new platform's own constraints. Compilation and a Linux kernel benchmark do not predict Safari rendering, iOS background operation, WebView behavior or mobile battery use.

Safari on macOS and iOS and Chromium on macOS are first-class qualification targets. Firefox desktop and Windows are secondary, not secretly unsupported. Android web compatibility remains; native iOS precedes native Android. Do not turn the intended cohort into a claim that ordinary consumers do not use Android.

No new public app bytes are shipped by this update. The existing unsigned extensions and source APIs retain their known limits. Public deployment uses only the child Drop; an inaccessible project route is not sufficient privacy if its code remains in public assets, which is why physical bundle separation remains tested.

## 14. Commercial and financial features remain separate

Affiliate eligibility, data access, ranking and source truth are separate. Non-affiliate routes remain eligible. Future wallet value, consumed stored value and current cash due must never be collapsed into misleading “savings.” Preserve creator/portal attribution until an explicit authorized route choice, including a route that earns Shopping Home nothing.

Amenity parity is a vector: delivery, returns, warranty, seller authorization, refund process and cost. A reimbursement cannot make a late product arrive earlier or recreate manufacturer warranty eligibility. E0A route augmentation can exist without proxying, but only with qualified funding, terms, obligor, claims and support. E2–E4 purchase/proxy operations need distinct authority, reserves, reconciliation and customer responsibility. No test count or internal label “Route Protection” supplies legal permission.

This handoff does not newly research or reclassify those legal roles. The integrated baseline and its specialist gates remain controlling. All such operations stay disabled; their plans/tests are readiness work, not an offered product.

## 15. Protecting the grader without making iteration bureaucratic

An implementation agent can freely refactor inside its assigned code boundary while preserving observable behavior. It can add internal unit tests. It cannot unilaterally rewrite source requirements, protected oracle values, hard release gates or test expectations to excuse a failure.

Changes are classified as behavior, interface-only, oracle defect, source-fixture evolution, implementation refactor or editorial correction. For a suspected oracle defect, supply the smallest reproducer, original source, plausible alternatives, before/after outcome, impact and rollback. Stop the dependent task only. A reviewer updates the semantic/interface baseline first; the agent then implements it.

Do not create an approval dependency on every local test run. Independent adoption of the baseline and review of protected changes are distinct from routine coding feedback. Similarly, the full release attestation belongs at release, not inside every edit-build-test cycle.

The new local lock is still stored beside editable files. Before consequential autonomous work, a separately administered trust root must pin the expected digest, trusted verifier and reviewer authority. GitHub protected branches/rulesets support required reviews and checks, but administrator settings and denied-bypass tests establish enforcement; CODEOWNERS alone does not. [AS3]

Do not execute untrusted pull-request code in a privileged workflow or let candidate artifacts become privileged executable input. The CI guide deliberately avoids inventing action commit hashes or claiming a live repository configuration. [AS4]

## 16. Evidence, exit codes and owner reporting

| Result | Meaning and next action |
|---|---|
| `PASS_LOCAL_FEEDBACK` / exit 0 | All selected actual local suites passed. Full merge and applicable external gates remain. |
| `PASS_SCOPED_DRIVER` / exit 0 | Selected service assertions passed against the supplied driver; mode and independent reality still need corroboration. |
| `PASS_SENSITIVITY` / exit 0 | All declared targeted mutants were rejected by relevant behavior tests. Not overall correctness. |
| `FAIL` / exit 1 | A behavior, receipt or stability assertion failed. Preserve the run and fix implementation or request reviewed oracle correction. |
| `BLOCKED` / exit 2 | Missing implementation, required environment, protected integrity or authority. Do not relabel as skipped-success. |

Each unique run directory contains a human-readable command log, machine report, input hashes, exact case outcomes and limits. Fresh feedback is generated by executing the command, not by reading inherited evidence. Do not send raw stderr to customers: it may include local paths or diagnostics, even though the test corpus contains no real secrets.

The sibling's report should be short: what user action now works, which exception is controlled, what is still not built/qualified, and which owner decision is needed. The private technical receipt can remain detailed. A single progress percentage would conceal too much; use the separate defined/implemented/behavior-tested/integrated/device/live/business views already specified.

## 17. Current delivery boundary and acceptance of this handoff

This handoff is successful when an agent can identify the correct source, find the exact behavior and test obligation, run fast local feedback, select dependency-ready work, and report missing integration without inventing a pass. It is not successful merely because it contains more files.

The original consumer Drop and inherited protected files are byte-preserved. The full matrix and collected case catalog are checked for missing/duplicate IDs and broken paths. Candidate integration cases have protocol, setup, negative cases and expected outcomes; a real backend driver remains an explicit implementation task. The two contract defects remain decision records rather than hidden coercions.

Actual test results for this delivery are in `evidence/agent-handoff/` and the current readiness report. Historical reports elsewhere describe prior builds or environments. No hosting, real account, database, source permission, live exact-variant result, notification delivery, device signing, independent approval, payment or market-validation evidence is created by adding this tooling.

Use `operations/AGENT_START_PROMPT.md` to hand the work to the agents. The next milestone is an operated founder alpha plus a parallel bounded real-offer experiment—not another advisory document or a simulated production result.

## 18. Source and interpretation register

Inherited authority: the sibling's PRD-1.2; SH-SPEC-1.3.0 including sections 26–31; the unchanged protected behavior/source registers; and the owner's subsequent direction to prepare fast agent iteration and execute the founder-alpha path. New protocol/schema/test details are this addendum's candidate implementation design, not quotations from the original PRD or independent sign-off.

[AS1] OpenAI, AGENTS.md guidance. https://developers.openai.com/codex/guides/agents-md — consulted 2026-10-05; official guide redirects to the current agent-configuration documentation. Supports concise scoped agent instructions, not a security boundary.

[AS2] OpenAI, Codex security. https://developers.openai.com/codex/security — consulted 2026-10-05; official security guidance. Supports separate sandbox and approval controls; this kit does not assume any particular account or execution mode is already configured.

[AS3] GitHub, About protected branches. https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches — inherited primary reference; settings must be applied and verified in the actual repository.

[AS4] GitHub, Securely using pull_request_target. https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target — consulted 2026-10-05. Used for the privileged-workflow boundary, not as evidence that CI is deployed.

[AS5] pytest, Exit codes; How to use skip and xfail. https://docs.pytest.org/en/stable/reference/exit-codes.html and https://docs.pytest.org/en/stable/how-to/skipping.html — consulted 2026-10-05. Used to avoid confusing collection/skip/expected-failure behavior with completed acceptance.
