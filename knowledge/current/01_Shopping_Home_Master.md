# Shopping Home — current project knowledge

Distribution: **SH-KIT-2026.10.05.2**.

Private agent/project material, never a consumer deployment. This document embeds complete native source content, not summaries. The inherited SPEC-1.3.0 / DROP-1.3.0 / BC-1.0.0 component baseline is explicitly preserved. Headers naming the prior distribution inside inherited content are historical component context, not a competing active version. Current distribution and additive execution rules are controlled by `release/current.json`, root `AGENTS.md`, and AH-1.0.0. No test result is a production approval.

Use the original native files for execution. Never execute a pasted Markdown code block in place of the controlled source. All embedded sources carry hashes so a later generator can detect stale views.


## Native source: `release/current.json`

SHA256: `a4502a621d681a8e6baae5fcd6e315d2df54c1a04a8981b2f95801d779a4a868`

`````json
{
  "kit_id": "SH-KIT-2026.10.05.2",
  "system_spec": "SH-SPEC-1.3.0",
  "source_prd": "PRD-1.2",
  "product_phase": "V1",
  "drop": "DROP-1.3.0",
  "behavior_contract": "BC-1.0.0",
  "behavior_status": "frozen candidate; independent review required before consumer-beta",
  "extension_package": "EXT-0.1.0",
  "production_app": null,
  "execution_addendum": "AH-1.0.0",
  "iteration_harness": "AG-1.0.0",
  "alpha_acceptance": "FA-0.1.0-candidate",
  "parent_kit": "SH-KIT-2026.10.05.1",
  "change_class": "Additive execution/verification tooling; inherited behavior and Drop artifacts unchanged",
  "authority": "This file identifies the current distribution. release/versions.json is the preserved BC-locked component baseline, not a contradictory new kit version.",
  "baseline_lock_sha256": "5500e66f641384972295a67ec34026c6a08c78987ce1ef671fd20b53e3322fa5"
}

`````




## Native source: `AGENTS.md`

SHA256: `bb5733e4f5e3797e8295655ad4a8ea9a1d4a6b8548bb9883af1c88c72006260a`

# Shopping Home: agent execution contract

Read `release/current.json`, this file, and `docs/AGENT_EXECUTION_ADDENDUM.md` before work. This is a private project kit, not the public application root. The owner is a nontechnical sibling. Do not transfer technical diagnosis, evidence interpretation or security approval to her.

## Product and authority

Shopping Home reduces search fatigue that drives default-vendor dependence. Basket is a working brand, not the product model. Preserve the full venture and the source PRD's V1/V2/V3 boundaries. A valid outcome can recommend the shopper's usual merchant; changing vendors is not the goal. Keep a Home destination and clear choices, not an engineering dashboard in the consumer app.

Authority: explicit owner decisions and applicable obligations; reviewed source/behavior contracts; integrated specification; implementation; actual evidence. An agent's interpretation is not the original intent. Keep source quotations and evidence intact. Preserve every original requirement and the exact identifiers. Tests are finite evidence, not proof of every possible behavior.

The current distribution is in `release/current.json`. The inherited `release/versions.json` describes its frozen component baseline. Do not renumber the PRD, specification, Drop, extension and behavior contract together. The public DROP-1.3.0 and inherited SPEC-1.3.0 are unchanged in this handoff; AH-1.0.0 and AG-1.0.0 are additive.

## Start commands

```sh
python3 tools/agent_check.py doctor
python3 tools/agent_check.py run --tier fast
python3 tools/agent_check.py plan --packet P01
```

Read `agent/traceability_matrix.json` or the CSV for a full 228-requirement trace. Use `python3 tools/agent_check.py trace --requirement SF-05` for one slice. Inspect `agent/contract_decisions.json`: two inherited request/response length inconsistencies require an explicit decision before affected boundary behavior ships.

Before copying anything into an existing repository, inspect its current architecture, branches, migrations, active deployments and tests. Reuse its valid work. Do not create a second competing implementation or overwrite unique human edits because this kit looks complete.

## Protected walls

Everything in `behavior/oracle.lock.json` and `agent/baseline.lock.json` is reviewer-owned. Do not edit tests, expected values, the grader, requirement text, source trace or locks to turn red into green. Do not rebaseline screenshots by deleting behavioral/accessibility checks. An API rename needs an interface-change review even when user behavior is unchanged.

For a suspected specification/oracle defect, put a minimal counterexample and proposed before/after meaning in `changes/requests/`. Classify it as semantic change, interface-only change, oracle defect, source-fixture evolution or editorial correction. Stop only the dependent task. Independent review changes the specification/oracle first; implementation follows. No automatic approval, fake reviewer identity or generated signing key counts as an independent review.

Local lock files detect accidental drift; they are not an independent trust root. Protected CI, expected lock digests and reviewer keys must be administered outside implementation-agent write access. Candidate code must run in a disposable OS/network sandbox without production credentials. This Python wrapper is not a sandbox.

## Iteration loop

1. Choose a dependency-ready packet in `agent/work_packets.json`. Distinguish offline preparation from permission to operate live.
2. Read its requirements, original sources, acceptance vectors and implementation gaps. Execute the failing test before implementing the missing behavior where a real driver is available.
3. Change only the bounded implementation surface. Keep all protected files unchanged. Temporary test data stays separate from actual merchant observations.
4. Run fast feedback, optionally scoped to a requirement or packet. Whole linked suites still execute. Use `--changed path` for conservative selection; unknown paths run the full fast core. A service change also needs the real service acceptance driver. A new client tree requires a reviewed action-level test binding; the old preview suite cannot qualify its replacement.
5. Before merge, run unfiltered `--tier full`; run actual-origin/device tests for affected surfaces and mutation probes for changes to covered rules. If a required environment is unavailable, report BLOCKED, not a waived or synthetic pass.
6. Return changed paths, requirement IDs, actual case IDs/results, run directory and hashes, user-visible effect, unbuilt gaps, rollback and next dependency-ready work. Fresh local feedback never grants a production release.

## Service acceptance

`agent/alpha_scenarios.json` contains 55 candidate integration scenarios with executable assertions. `tools/alpha_acceptance.py --list` displays them. No implementation driver is delivered: an unimplemented service reports BLOCKED, not skipped-success. Follow `agent/DRIVER_PROTOCOL.md`; drive the actual service/API and real isolated database. Test hooks must not exist on a public production route. Do not implement a second toy backend that emits expected answers solely to pass the grader.

## Scope, data and boundaries

Safari macOS/iOS and Chromium macOS are primary. Firefox desktop and Windows are secondary. Android web compatibility remains; native iOS comes first. Do not infer that Android users are technical or unimportant. Platform support needs that platform's evidence.

F7 is the seven founding retailers; FS2 is the separate SKIMS/Schutz seed addendum. Q5+Q10 is the independent, frozen curated/blind-source qualification program, not an MVP or the development backlog. Retain failed/blocked sources in its results.

Public seed URLs and dated references must remain real and source-attributed. Never fabricate current prices, variants, promotions, successful HTTP calls, fulfilled orders or settled rewards. Unknown is not zero/free/in stock. A page-wide price or availability does not prove selected-size stock. Every actual observation keeps context, time and provenance. The owner preview starts with no inherited private Wallet/membership/card facts.

Traceability, grader and project documents remain private project-side. Consumer UI may show source freshness and why an alert fired, not engineering matrices. Do not upload the whole kit. Only the child Drop ZIP is a website artifact; it is still an unqualified preview.

## External actions and stop rules

The kit alone authorizes no paid spend, account connection, email sending, live crawl, affiliate enrollment, deployment, extension submission, legal promise or payment. Use explicit owner authority and the relevant qualified gate. Missing owner, budget, credential, source permission or trust root blocks only the affected action. Do not defeat site controls or broaden permissions to repair access. No secret, real coupon, cookie, payment data or signing key goes in code, prompts, logs or a public bundle.

Low-touch is not ownerless. Source changes, wrong-price alerts, uncertain delivery, private-data exposure, runaway retries and operator/funding loss have named containment/recovery paths. Continue unrelated safe work while the affected path is blocked.





## Native source: `docs/AGENT_EXECUTION_ADDENDUM.md`

SHA256: `1b6bb46a924323b5c7662f0610b5404181f3885f1177f1cb456b35814018759f`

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





## Native source: `docs/VERSION_ADDENDUM.md`

SHA256: `862d8c2d4d2f8fdad9f6fcb960b870e6e35568775596c60fdc0a0aef22cd083b`

# Distribution lineage and authority — AH-1.0.0

This update changes the **private execution handoff**, not the shipped consumer application or inherited behavioral specification.

| Stream | Retained/current version | Disposition |
|---|---|---|
| Source sibling PRD | PRD-1.2 | Original meaning and 39 IDs preserved; private coupon remains excluded |
| Product generation | V1 | No V2/V3/transaction activation |
| Integrated specification | SH-SPEC-1.3.0 | 140-page baseline and Markdown remain byte-identical |
| Consumer executable | DROP-1.3.0 | Child ZIP and delivered consumer code remain unchanged |
| Behavioral baseline | BC-1.0.0 | Original lock and protected files unchanged; independent adoption still outstanding |
| Extension source | EXT-0.1.0 | Same unsigned packages and qualification limits |
| Execution addendum | AH-1.0.0 | New work instructions, coverage/readiness and precise interpretation of next steps |
| Iteration harness | AG-1.0.0 | New fast/full wrappers, freshness binding, trace and protocol checks |
| Candidate service acceptance | FA-0.1.0-candidate | 55 scenarios; executable verifier, missing real implementation driver, no approval claimed |
| Complete distribution | SH-KIT-2026.10.05.2 | Replaces SH-KIT-2026.10.05.1 as the agent handoff |
| Production app | Unreleased | No live operating claim |

`release/current.json` controls the distribution identity. `release/versions.json` is retained inside the old protected baseline; its older kit ID describes the inherited component package, not the current outer ZIP. `history/parent_manifest.json` preserves the predecessor inventory. The current root manifest describes this delivery.

Historical source strings such as `BASKET-V1-SOURCE-0.2` are internal legacy profile markers, not additional public version releases. They do not override the current manifest or authorize old source behavior. A later semantic change should deliberately replace/retire those markers under its own code/version review rather than globally search-and-replace all numeric strings.

The primary delivery is one complete ZIP with both PDFs and editable native records. Do not mix earlier generated project documents into the active agent context. The three current knowledge files retain the full earlier content and append this revision's execution material; they are not summaries that discard late scope.

No protected baseline is automatically regenerated by the new tools. The new `agent/baseline.lock.json` freezes additive handoff definitions at delivery. Independent reviewer/CI administration is still required to turn a locally stored candidate lock into an actual trust boundary.





## Native source: `START_HERE.md`

SHA256: `1cd4cbe8fd47ca9c767c856508f8ad7c8611229883aaed04b4b061a4f8907c2d`

# Shopping Home — current complete agent kit

**Distribution: SH-KIT-2026.10.05.2** · Same **SPEC-1.3.0 / DROP-1.3.0 / BC-1.0.0** · Additive **AH-1.0.0 execution addendum / AG-1.0.0 iteration harness**.

## For the owner

This is the full project handoff, not a finished shopping-monitoring service. The product is your Shopping Home: reduce the work of checking the wider retail market, without substituting false confidence or more browsing. Basket is the working brand.

Give your agent this entire kit and `operations/AGENT_START_PROMPT.md`. Give a technical reviewer the integrated specification, execution addendum and generated evidence. Your job is to decide desired behavior and provide shopping-grade feedback, not diagnose security, queues or parsing.

Only `deliverables/Shopping_Home_DROP-1.3.0.zip` is a website upload. Do not upload the complete kit, project controls or private documents to a public host. The Drop is unchanged: browser-local preview, dated real-source references, no real accounts, background monitoring, email, private-code storage, universal comparison or purchasing. Live source endpoints remain disabled by default. No external accounts or approvals were created by this update.

The next milestone is a **supervised founder alpha**: actual Apple-device capture, an authenticated persistent watch, two qualified exact-variant source paths, and a correct real notification while the browser is closed. Test the search-fatigue thesis separately with real named merchant offers; a perfect wishlist alone would not prove it.

## For implementation agents

Read `AGENTS.md` first. Then run:

```sh
python3 tools/agent_check.py doctor
python3 tools/agent_check.py run --tier fast
python3 tools/agent_check.py plan --packet P01
```

The wrappers do not install dependencies or access merchants. They compile and test in a temporary copy, preserving the shipped Drop and historical evidence. Missing tools, unimplemented service drivers and failed gates are explicit nonzero results.

## Reading and file map

| Need | Authoritative current entry |
|---|---|
| Overall venture/system | `Shopping_Home_SPEC-1.3.0.pdf` and `specification/docs/specification.md` |
| This agent-iteration update | `Shopping_Home_Agent_Execution_Addendum_AH-1.0.0.pdf` and `docs/AGENT_EXECUTION_ADDENDUM.md` |
| Full 228-row trace | `agent/traceability_matrix.csv` or `.json` |
| Ready tests and known gaps | `agent/test_catalog.json`, `agent/alpha_scenarios.json`, `agent/contract_decisions.json` |
| P01–P12 and parallel D01 | `agent/work_packets.json` and `agent/packets/` |
| Fast/current evidence | New `.agent-runs/<unique-run>/result.json`; packaged audit under `evidence/agent-handoff/` |
| Existing release grader | `grader/run.py`; see protected profile rules, not a local test shortcut |
| Three active knowledge files | `knowledge/current/`; original generated views are retained as inherited material |
| Exact version lineage | `release/current.json`, `docs/VERSION_ADDENDUM.md`, `history/parent_manifest.json` |

**Two contract issues are intentionally visible:** notes and manual titles have inconsistent write/response length limits. They need a reviewed round-trip decision. The old locked OpenAPI is not silently rewritten. Ordinary short-input work may continue; affected boundary claims remain blocked.

All current result counts describe bounded evidence. A finite test matrix is not every possible test, a complete security audit or proof of product-market fit. Project grading remains separate from shopper UI.





## Native source: `specification/project_knowledge/01_Basket_Master_Specification.md`

SHA256: `0b73a1833bd4093e269c39d23dca468253bf75100bb385949944fbd05e4b8041`

# Basket — master venture, product and system specification

Document baseline: **SH-SPEC-001-R1.3.0-e0ea995088748f35**
Specification: SH-SPEC-001 Rev 1.3.0 | Source PRD: Basket V1.2 | Date: 5 October 2026

Read this file for venture definition, release boundaries, subsystem design and operations. Read Document 02 for exact native interfaces. Read Document 03 for all controlled requirements, verification plans, work, source provenance and the replacement map. Source IDs [Ixx]/[Sxx] resolve in Document 03; I03 locators are pages of the unchanged supplied PRD.

The three files are a generated view of one controlled package, not three independent specifications. Neither a legacy target endpoint nor a later qualification profile authorizes V1 runtime behavior. The PDF is an alternative review edition; do not upload duplicate formats by default.



Status: complete working design plus scoped preview/reference implementation; not an operated or deployed product. This is one of exactly three generated project-knowledge files. Source originals are unchanged.

# 01. Venture definition and document authority

## 1.1 The business being established

Basket is the current working brand for a **Shopping Home**: a consumer destination whose job is to make the fragmented retail market cognitively cheaper to use than defaulting to one familiar vendor. The company operates a personal shopping workspace, a commerce-information service and a disclosed referral business. Its first release consolidates **Home, Wishlist, Brand Watch and Wallet** over retailer-local observations. The full target adds exact-product comparisons, broad search, decision compression, personalized purchasing routes, an assistant and separately qualified execution services. The extension is a context and capture client; the web application is the persistent home of the user's shopping work. [I03, I04, S30–S32]

The first customer described in the supplied PRD is a multi-retailer shopper managing fashion, beauty and lifestyle purchases, favorite-store promotions and loyalty relationships. This is founding context, not a validated population estimate. V1 is organized around products and retailers the shopper already cares about. The full information model remains category-extensible rather than hardcoding apparel or limiting all future search to seven stores. [I03]

The venture-level problem is **search fatigue**. A shopper may know that a broader market could contain a better product, price, delivery promise, return policy or benefit combination, yet repeatedly choose one familiar merchant because checking many sources is slow and mentally expensive. Single-vendor reliance can therefore be a rational response to decision cost rather than proof that the single vendor is globally best. Shopping Home should search broadly on the user's behalf and compress the result into a small number of inspectable choices. The service succeeds when a shopper can reasonably conclude, **“I do not need to check somewhere else.”** This is a design thesis to test, not a claim that current users have already changed behavior.

The architectural asymmetry is deliberate: **maximize breadth internally; minimize decision burden externally.** Internally the platform may evaluate many products, sellers, promotions, memberships and routes. Externally it should normally expose one recommended route, a small set of materially different alternatives, the coverage/unknowns that bound that recommendation, and a deliberate **Show all** escape hatch. More indexed offers are not automatically more user value.

The shopper receives continuity of intent, visible source quality, useful changes and reminders for value already recorded. The merchant receives an intentional visit and, where contracted, a qualifying referral. The company is responsible for its records, notifications, claims and support; it cannot offload those responsibilities to a scraper, affiliate network or coding agent. A merchant's commission must not decide whether its product is the right item or whether a competing non-affiliate route can be shown.

The project includes the product, architecture, implementation, source qualification, commercial setup, customer research, security, support and ongoing operations. It is not merely a website build. The complete design remains larger than V1, while V1 must not inherit every target capability as a prerequisite.

## 1.2 Three independent scope layers

| Layer | Governs | Does not mean |
|---|---|---|
| Venture/system target | All-category commerce objects, Shopping Home, broad search, decision compression, personal value, assistant clients, later route augmentation/execution and the company's operations. | Every capability ships in V1, or every merchant is supported. |
| Basket release contract | V1 Wishlist/Brand Watch/manual Wallet; V2 matched offers, Best Price and Genie; V3 connected card optimization. | V3 automatically includes checkout delegation, forecasts or social features. |
| Qualification configuration | Offline tests, seven founding retailers, seed addendum, five curated plus ten held-out merchants, individual provider/transaction trials. | A pilot is the MVP; seven founding stores equal fifteen experimental stores; an offline pass proves live operation. |


Diagram equivalent (the PDF provides the rendered figure):

```text
FULL VENTURE TARGET
  Product release: V1 -> V2 -> V3 card value
  Separate extensions: intelligence / workspace / execution
  Qualification: Q0 | F7 | FS2 | Q5 + Q10 | Q-IDENTITY | Q-AI
Qualification never automatically enables a product-release capability.
```

## 1.3 Document control and source authority

Document **SH-SPEC-001, Revision 1.3.0** is a reconciled working design dated 5 October 2026. **Basket PRD V1.2** remains the source product brief; **SH-SPEC-001 Rev 1.3.0** is the integrated venture/system revision. Original input PDFs and the previous ZIP remain unchanged. Input filenames and hashes are recorded in `data/input_provenance.json`.

The explicit V1 exclusions and V2/V3 commitments in the supplied PRD are preserved as the working release baseline. Earlier owner requirements govern the retained full-system target and the separate 5+10 qualification program. New implementation details are labeled design clarifications or additions and recorded in the reconciliation register; they are not represented as text already present in the PRD or as signed founder approval. A future owner decision can change a release through an explicit scope change, not by silently editing a source quotation.

The authority order for implementation is: explicit owner decisions and applicable obligations; approved release manifest and requirement records; integrated design and interface contracts; deployment configuration; actual implementation and test evidence. The exact source page remains authoritative about what the PRD said. This derivative controls the proposed reconciliation, not the historical source. Any inconsistency between a register and the human-readable design is a defect to resolve before affected implementation.

**Source contract** means a faithfully summarized requirement with original ID and page. **Design addition** means a proposed implementation rule that fills a gap. **Source-reported example** means a fact asserted by an input document, not freshly verified here. **Target** means a test threshold or later capability, not an achieved result. **Shall** applies only in the named release/capability. Requirement counts are the result of decomposition, not a completion metric.

## 1.4 Baseline business decisions

| Topic | Working decision |
|---|---|
| Name and domain | Basket is the source's working name; withbasket.com is described as being purchased. Ownership and trademark clearance are not verified by this package. [I03 p 20] |
| Geography | US-first, English, USD presentation are inherited design assumptions. Preserve original currency and timezone; do not imply global tax, privacy or delivery coverage. |
| First consumer promise | Provide a Shopping Home that preserves intent and value: continue active shopping, save exact retailer items, maintain trustworthy local history, issue disciplined alerts, follow retailer sales, and manually record value before it expires. V1 does not yet claim broad market search. |
| Revenue | Affiliate referrals where approved; non-affiliate tracking and later comparisons remain eligible. No guaranteed cashback liability in V1. |
| AI | No LLM is required for V1 operations. Native Genie and optional external/user-funded inference are V2 work; shared backend maintenance remains a company expense. |
| Checkout / route control | V1 merchant handoff. V2 recommends normalized routes but does not submit orders. V3 verifies connected card economics. Later extensions may create value parity through disclosed rebates/protection or selectively proxy the sale, but only under separately qualified contractual, funds-flow, support and legal roles. |
| Operating ownership | Founder owns product decisions and budget; a qualified reviewer owns security-sensitive release checks. Several roles may be part-time, but no required queue is unowned. |

“Save anything” promises durable intent with an honest support state, not universal unattended tracking. “Best Price” in V2 means best verified qualifying route among the disclosed candidate coverage, not proof of the lowest price on the entire web. The target is defined now without making an unearned universal service promise.

## 1.5 North-star behavior: decision compression

The product should not optimize for time spent shopping, result count or number of merchant pages opened. Its job is to reduce the active work needed to reach a confident decision while preserving the ability to inspect evidence and broaden the result set.


Diagram equivalent (the PDF provides the rendered figure):

```text
Shopping mission -> broad product/seller search -> canonicalize and qualify routes -> evaluate cost, delivery, returns, benefits and confidence -> recommended route + materially different alternative + Show all.
Maximize breadth internally; minimize decision burden externally.
```

A **shopping mission** is a durable user objective such as “find quiet white leather sneakers under $180,” “buy this exact camera by Friday,” or “decide whether to wait for this television.” A mission can begin with search, a saved URL, a product image, a retailer page or an assistant request. The service carries constraints forward instead of forcing the shopper to restate them at every merchant.

The primary venture metric family is therefore decision closure, not engagement. Track **time to confident decision; external re-search rate; manual vendor checks per mission; recommendation acceptance; decision reopen rate; default-vendor displacement; value recovered relative to the shopper's incumbent route; and correction/false-confidence rate**. The strongest north-star candidate is the share of eligible shopping missions completed without a manual search on another marketplace after Basket presents a sufficiently covered recommendation. These metrics require instrumentation and user research before they can be used as launch claims.

## 1.6 Current handoff and qualification authority

The current deliverable is SH-KIT-2026.10.05.1: SPEC-1.3.0, DROP-1.3.0, BC-1.0.0 frozen candidate and EXT-0.1.0 unsigned capture resources. Product phase V1 is not an application or document version. The owner is the nontechnical sibling; technical/security/legal approval remains with independently qualified roles. No later chat is required to know the safe first action, full scope or blocked gate. Current implementation receipts and the request-coverage ledger control claims about what runs.

Safari on macOS/iOS and Chromium on macOS are primary; Firefox desktop and Windows are secondary. Android native is later, ordinary compatible web use remains available, and no Linux desktop application is planned. Linux servers remain a separate infrastructure choice. These are cohort priorities, not a claim that nontechnical people do not choose other platforms. Chapters24–32 add the lifecycle, immutable-oracle, operations, parity, implementation, audit and scope-completeness contracts.

The public preview contains no project verification code or inherited personal Wallet/membership defaults. It uses the actual clock and marks historical source records unqualified. Current static/DOM/reference passes are not live monitoring, actual Safari/Firefox execution, signed extension distribution or operated company readiness. The release grader keeps those gates blocked until independent evidence exists. [I07, I08]

# 02. Business operating model

## 2.1 Participants, value exchange and responsibilities


Diagram equivalent (the PDF provides the rendered figure):

```text
Shopper intent/consent <-> Basket service <-> Merchant offer/fulfillment
External assistant -> scoped Basket tools
Basket referral event <-> Affiliate network reports and settlement
Qualified execution is separate from ordinary referral monetization.
```

| Participant | Receives | Provides / controls | Relationship boundary |
|---|---|---|---|
| Shopper | A private workspace, comparable offers, watches, assistance and evidence | Intent, preferences, optional benefits, consent and explicit purchase authority | Owns private shopping state; can export, delete, revoke and correct it. |
| Merchant / marketplace seller | Qualified visits and, where contracted, orders and attributed reporting | Listings, fulfillment terms and possibly feeds, promotions and commission | Remains responsible for its offer and fulfillment in referral configurations. Marketplace operator and actual seller are distinct. |
| Affiliate network | Attributed performance traffic | Program access, links, conversion adjustments and settlement reporting | Approval, allowed surfaces, rates and attribution rules are program-specific. |
| Basket | Qualifying commission and optional future service revenue | Software, source operations, data quality, support and disclosed commercial routing | Owns the service’s assertions and errors; cannot delegate responsibility to an agent. |
| External assistant | Structured commerce tools and user-authorized state | User-side reasoning and interaction | Receives only granted scopes; cannot convert a read token into purchase authority. |

## 2.2 Service catalogue

The V1 consumer service is one private Wishlist, retailer-specific history and alerts, independent retailer follows through Brand Watch, a manually maintained Wallet, expiry reminders, a basic savings ledger and merchant handoff. Authentication is required for durable private state and email delivery. Paste capture and the extension must preserve intent when extraction fails. Public product search, canonical comparison, project collaboration and a native assistant are not part of this release. V2 and the later service extensions add them under the configuration matrix. [I03 pp5–7]

The managed information service includes source qualification, acquisition scheduling, schema and identity normalization, offer freshness, correction handling and evidence retention. It is an internal operating responsibility, not a “scraper feature.” Its output is a usable observation with provenance and allowed uses. The service owns the cost and maintenance of those observations even when no affiliate commission is available.

Commercial operations include merchant/program applications, agreement review, surface registration, affiliate-link configuration, conversion reconciliation, disputes and settlement. A commercial relationship can be active while a particular data or extension use is forbidden. Conversely, a merchant can be technically supported while unmonetized. The two statuses are displayed separately in the operator console.

The target execution service includes cart preparation, checkout approval, order submission, delivery visibility, returns and benefit recovery. Each has a capability entry and separate authority. Universal execution is not inferred from a browser agent being able to open a page. A proxy purchase adds a distinct customer contract, order ledger, payment design, support obligation and refund path.

The full service also includes a **decision-compression layer**. Search and discovery may inspect a large candidate universe, but the default consumer result is a small decision set: recommended route, cheapest verified route when materially different, best preferred/amenity route when materially different, and explicit reasons/unknowns. The user can expand to all qualifying results. The company must not inflate engagement by forcing repeated comparisons that its own system can resolve.

A later **route-augmentation service** can improve a merchant route without becoming seller of record. Examples include a platform-funded or merchant-funded rebate, return-shipping protection, price protection or a qualified third-party service contract. That service is distinct from proxy/resale. It creates a new economic route only when the obligation, funding, coverage, exclusions, claim process and responsible party are explicit. [S33, S34]

## 2.3 Commercial lifecycle

A referral begins with a user choosing an offer, not with background page observation. The server records a short-lived referral intent, checks that the destination and surface are allowed, selects the applicable agreement, and produces an outbound route. A non-affiliate route is equally valid. Only fields permitted by the specific program may appear in the referral URL or reporting identifiers.

The internal sequence is **eligible intent → outbound action → reported conversion → pending commission → approved commission → settlement → reconciliation**, with rejection and reversal branches. These are separate records. A click is not a sale; a reported sale is not settled cash. Refunds and program adjustments may reverse previously expected revenue. Amazon’s published policies, for example, exclude specified returned or cancelled purchases, restrict individual-user association in subtags, and regulate pricing/display and content uses. These are reasons to encode agreements rather than apply one global affiliate rule. [S07]

The commercial ledger stores immutable external report imports and normalized adjustment entries. Reimporting the same report must not double-count revenue. Corrections reference prior entries. The service reconciles network totals against received settlements, while finance determines statutory recognition and tax treatment with its adviser. The application’s operational ledger is not represented as a substitute for the company’s accounting system.

A customer-facing reward, when offered, has its own liability lifecycle: estimated, pending, payable, redeemed, reversed or disputed. The product must not offer unconditional cashback from a conditional commission unless the company has deliberately funded that guarantee. Reward breakage, disputes and redemption costs cannot disappear into a headline commission percentage.

## 2.4 Merchant onboarding and ongoing management

A merchant record contains legal/display identities, verified domains, marketplace status, contact route, category profile, integration options, agreements, source-rights records, supported surfaces and incident history. Source operations may create an unclaimed store from a user URL. That does not mean the merchant has partnered with or endorsed the service.

A direct merchant onboarding packet requests a representative feed or API sample, variant identifiers, seller identifiers, price/stock update cadence, promotion terms, shipping and return rules, image/display permissions, historical retention permissions and termination behavior. Commercial staff separately request attribution windows, excluded categories, extension/mobile/agent permissions, deep-link rules, coupon restrictions, reversal handling and settlement terms. Missing fields remain unknown.

The merchant correction workflow supports incorrect product merges, stale prices, invalid promotions, identity disputes and removal requests. An operator verifies control or representative authority before changing merchant-wide settings. A correction cannot erase prior incident evidence or alter organic ranking to benefit the complainant. Removal or rights withdrawal propagates to search, quotes, images, derived datasets and active watches according to the applicable obligations.

The value proposition to a participating merchant is specific: qualified product-level traffic, fewer variant mismatches, clearer eligibility and controllable data updates. Merchant participation never buys a “trusted” label or a higher organic position. Any sponsorship uses a separate inventory and disclosure policy.

## 2.5 Customer service, research and distribution

Support owns service errors: wrong matches, missed or noisy alerts, broken links, reward questions, privacy requests and execution problems. Merchant fulfillment issues are routed to the merchant in referral mode, with the service preserving useful order references rather than pretending to be the seller. Execution mode adds a named case owner until handoff is acknowledged; the user should not be bounced between an agent, payment provider and merchant without a recorded responsibility.

V1 distribution starts with founder concierge use, a small consented beta, an explanatory website and the capture extension. Product onboarding asks for real items and one value entry rather than a broad preference questionnaire. Social lists, public comparison pages and assistant distribution are later channels; they are not V1 launch dependencies. Future publication must provide useful, permission-cleared content and must not expose private benefits or gift intent.

Research is an operating workstream. Recruit people with real cross-store purchases, observe their existing workflow, import their actual candidates with permission, and compare task completion against their usual tools. Record where they decline permissions, stop trusting a match, ignore alerts or return to a merchant app. Do not substitute feature enthusiasm for observed use. Section 19 defines the protocol and the decisions each observation changes.

A required research comparison is the shopper's **default-vendor shortcut**. For an actual purchase, record which vendor they would have used without Basket, how many other sources they would normally check, whether Basket caused them to stop external searching, and whether the selected route changed. A user who still opens five tabs after Basket's recommendation has not received decision compression even if Basket found the same products.

## 2.6a V1 service operations and economics

The company maintains three daily queues: failed or ambiguous item checks, retailer-promotion changes, and wallet/notification exceptions. Support owns wrong-item, wrong-variant, wrong-price, missed-reminder and private-data cases. Manual corrections create new observations or revisions and retain who changed what. The default operator view is a redacted case packet, not unrestricted browsing of customer wallet codes.

The affiliate operating flow is application → advertiser approval → approved surface/link configuration → explicit referral → reported conversion → adjustment/approval → settlement. Page-based tracking can proceed without a network partnership only when its own acquisition and use are permitted. A network approval is neither a global launch prerequisite nor permission for every use of a retailer's data. Brand Watch must still work for an unmonetized store through qualified sources.

V1 cost control meters unique public variant-context checks, failed attempts, browser seconds, retained evidence, email sends, secret storage and operator minutes. Wallet reminder evaluation is local database work and must not trigger retailer browsing. Ten people watching the same public variant can share one qualified fetch; ten different member sessions cannot be presumed shareable. Do not run an unrestricted whole-store crawl to support a single pasted watch.

Affiliate income is contingent and belongs in the company ledger, not the user's savings ledger. In V2 a superior portal route may generate no Basket revenue. That is an explicit business tradeoff: the pricing engine must not append a Basket tag that invalidates the recommended benefit. Commercial conversion, eventual settlement, shopper-confirmed savings and future wallet value remain separate measurements.

## 2.6 Roles and authority

| Role | Accountable outputs | Decisions reserved to this role |
|---|---|---|
| Venture / product owner | Service definition, priorities, customer terms, budget and exceptions | Scope changes, spending authorization, commercial positioning and launch configuration |
| Technical owner | Architecture, integration quality, security implementation and incident recovery | Production release, schema migrations, privileged access and architecture changes |
| Source / catalog operator | Merchant capability records, acquisition health, matching review and corrections | Suspend a source, quarantine evidence, request adapter repair; cannot invent legal approval |
| Commercial / finance operator | Agreements, link rules, conversion imports, rewards and settlement reconciliation | Program configuration and documented commercial exceptions within delegated authority |
| Research / design owner | User workflows, accessibility, research consent and acceptance observations | Research protocol and interpretation; cannot alter frozen tests after seeing results |
| Privacy / legal adviser | Applicability review, contracts, retention and transaction-role assessment | Legal conclusions and rights exceptions; software does not self-authorize them |

All roles may initially be part-time. Their workload is measured explicitly. Agent-generated code, data labels and support drafts enter the same review and evidence processes as human work. A nontechnical founder receives a queue of decisions with a concrete recommendation, affected users, evidence and reversibility—not a raw stream of agent logs.

# 03. Product scope, configurations and capability inventory

## 3.1 Full product structure

The product is decomposed into six assemblies: **shopping workspace; commerce information; decision intelligence; client and agent interfaces; commercial and execution services; platform operations**. Each assembly owns durable objects and interfaces. A UI may combine assemblies, but database ownership and authority do not change with screen layout.

| Assembly | Included systems | Required output |
|---|---|---|
| Shopping workspace | Saved items, projects, preferences, benefits, watches, changes, owned items, purchases and sharing | A persistent, editable shopping context independent of the originating merchant or assistant |
| Commerce information | Merchant registry, acquisition, raw evidence, catalogue, identity resolution, offer observations and search | Source-backed product/variant/offer records with field-level quality and use restrictions |
| Decision intelligence | Quote construction, promotion eligibility, ranking, comparisons, price history, forecasts and cart optimization | Inspectable alternatives under explicit user constraints; estimates distinguished from facts |
| Interfaces | Website/PWA, extension, mobile/share sheet, native assistant UI, public API and external-agent gateway | Consistent behavior and authorization across surfaces |
| Commercial / execution | Referrals, commission and rewards, carts, purchase approvals, order state, returns and proxy routes | Auditable commercial effects with known counterparties and no duplicate commitment |
| Platform operations | Identity, security, jobs, budgets, observability, support, rights, deployment and verification | A recoverable service whose capability and cost are visible to operators |

## 3.2 Product release and qualification matrix

| Capability | V1 | V2 | V3 / separate extension |
|---|---|---|---|
| Capture and Wishlist | Direct and creator URLs; one personal list; retailer-local exact variants; manual fallback. | Matched offers can enrich an existing save. | Additional mobile/offline and project modes are separately released. |
| History and alerts | Per-retailer price/stock; any-drop, target and selected-variant restock; email and digest. | Cross-retailer exact-item alerts. | Forecast and project/basket alerts belong to EXT-INTELLIGENCE/WORKSPACE. |
| Brand Watch | Follow retail stores; major public/feed events; no inbox required. | Item-specific applicability and route evaluation. | Connected private sources only after a separate consented integration. |
| Wallet and membership | Manual amounts/codes/terms/expiry; membership flags and card type only. | Context eligibility, stacking, declared rewards; no transaction-aware card verification. | V3 consented card metadata/transactions; no blanket card-number collection requirement. |
| Search, Best Price, Genie | Not available; list filtering is not all-retailer search. | Owned-index plus bounded discovery, exact identity, shared quote engine and advice. | External clients are a V2 design extension, qualified individually. |
| Buying and fulfillment | Explicit merchant handoff only. | Non-blocking advice; no checkout submission. | EXT-EXECUTION: cart assistance, approval/delegation, tracking/returns and possible proxy business. |
| Sharing and projects | Personal list only; retailer following is not social following. | Not automatically included by the PRD. | EXT-WORKSPACE includes multiple views, projects, household and gift collaboration. |

**Qualification is a second axis.** Q0 is offline contract/replay work. F7 is the seven founding retailers. FS2 is the SKIMS/Schutz seed addendum, not two hidden members of F7. Q5 is the five curated merchant archetypes; Q10 is the ten frozen unseen merchants. Q-IDENTITY and Q-AI are isolated V2 engineering profiles. Passing one does not enable a V1 endpoint. [I03 pp 20–21]

The previous C0–C6 identifiers are retained in machine-readable `legacy_configuration` fields for traceability only. They are not a V1→V3 release schedule. In particular, old C2 experiments that include matching or external agents execute under a Q-V2 sandbox manifest, never against V1 customer state. The old C3 public-operation concept maps to an operated release of whichever product version has actually qualified. C5/C6 map to EXT-EXECUTION rather than V3 card optimization.

A release manifest enumerates allowed API operations, background job classes, storage classes, user surfaces, source cohorts and qualification evidence. Denied capabilities are blocked in server command dispatch and job authorization. UI flags alone are not a release boundary. Source/store permissions remain an additional check even when the product release allows the operation.

## 3.3 Breadth without false universality

The catalogue supports ordinary retail goods, configurable goods, multipacks, bundles, used items and unique listings. Digital goods, subscriptions and services use explicit offer kinds because licensing, recurrence and fulfillment cannot be inferred from a physical-goods price. Category profiles add attributes and validation without changing the shared product/offer model. Restricted categories require their own handling and execution policy; an accepted URL is not permission to sell or purchase the item.

A store capability is not a single green badge. It is a matrix for discovery, listing capture, exact-variant extraction, public price, stock, delivery, promotions, account benefits, referral, cart, purchase and return. Each cell reports **unassessed, supported, degraded, user-assisted, blocked, prohibited or retired**. “Supported” includes the tested envelope and freshness policy. Implementation maturity is recorded separately as specified, implemented or qualified; availability is not a substitute for implementation evidence. User-assisted observation is not described as unattended monitoring.

## 3.4 Product invariants

A saved object is never lost because acquisition failed. An exact-variant contradiction blocks an automatic identity merge. Missing shipping, tax, stock or permission is unknown rather than zero, available or allowed. Commission is absent from organic relevance and price ranking. A user-specific observation is private unless independently eligible for shared use. A purchase timeout is an unknown outcome until reconciled. Every consequential action binds a principal, policy, object version, cost limit and idempotency key.

These invariants apply to every configuration. They do not require the advanced features to be implemented before the first prototype, but the first prototype must not choose representations that violate them.

# 04. User experience and end-to-end behavior

## 4.0 V1 interaction contract

The V1 consumer shell is a **Shopping Home**, not three utilities presented as the company. Navigation is **Home · Saved · Stores · Wallet · Updates**, with Settings and a separate privileged project/operator surface. Home composes the same V1 records into **Continue shopping**, **Worth your attention**, **Your stores**, and **Value expiring**. It does not fabricate universal search, matched offers or recommendations that V1 cannot support. A user's next useful action is to resume an active item, save one real item, follow a retailer or protect value with its expiry. [I03 pp5,8–11; S30, S31]


Diagram equivalent (the PDF provides the rendered figure):

```text
V1 navigation: HOME | SAVED | STORES | WALLET | UPDATES | SETTINGS
Wishlist card: exact retailer/variant, dated accepted price, stock, rule, support state
Wallet card: user-entered amount/type, masked code, expiry and unknown terms
Brand Watch: named verified sale, source, exclusions and digest preference
No V1 global search, Best Price, Genie or automatic checkout.
```

**Save → watch:** capture the original link, resolve to retailer-local product, preview selected variant, confirm ambiguity, create the watch and show last verified state plus next check window. An unresolved capture remains a durable manual entry. A current card and a functioning unattended monitor are different states.

**Brand Watch → action:** follow a store independently of items, receive a verified major-sale digest/event, inspect dates/exclusions and choose the destination. A store-wide sale does not mean every saved SKU qualifies. No email-account connection is requested.

**Wallet → expiry:** record an amount/percentage/code and original terms, choose or confirm timezone/expiry precision, then see versioned reminders. Reveal/copy requires an explicit action. A reminder does not claim that the benefit applies to a watched item; that inference is V2.

**Alert → outcome:** show exact retailer item, variant, comparison baseline, delta, current stock, evidence time and reason. “Shop this deal” is an explicit, disclosed route decision. The shopper can mark bought, skipped, useful, not useful or continue watching. Purchase amount confirmation upgrades a savings entry only to **user-confirmed**, not merchant-verified.

Sections4.1–4.9 define the full target interaction model. V1 implements Home over local capture/watch, manual benefits, followed-store events, merchant handoff and accessibility. Broad search/comparison and decision-compressed market recommendations are V2; richer projects, sharing, owned items and execution are separately staged. Detailed V1 state/edge cases appear in Section22.

## 4.1 Target navigation and information density

The persistent target navigation is **Home, Search, Saved, Deals, Stores, Wallet/Benefits and Purchases**, with Projects, Assistant and Settings available without changing context. Home is the shopping destination: **continue what I was doing; what materially changed; what is worth buying/waiting on; stores I care about; owned value that matters now; and deliberate Explore**. It must not become an infinite engagement feed whose primary effect is more shopping work. Desktop supports compact comparisons and evidence expansion. Mobile prioritizes quick search/save, decision cards and notification follow-through rather than reproducing every desktop column. [S30, S31]

A user can move between **Explore**, **Focused project**, **Watch desk** and **Compact list**. Switching views changes presentation and filtering, not ownership or saved data. The service preserves the chosen density, sort, selected variant and location context. Recommendations respect explicit exclusions, budget and intent; they do not silently reactivate completed purchases.

Each public product page has a model header, variant selector, comparable-offer table, price/history panel, alternatives and source/coverage details. The primary offer table shows seller, condition, exact variant, cash-due basis, delivery, returns, observation time and uncertainty. The primary action is “View offer” in referral mode, not “Buy” unless the service can execute that purchase. Affiliate disclosure sits with the action, not only in a distant policy page.


Diagram equivalent (the PDF provides the rendered figure):

```text
V2/target product view: model -> exact variant -> independently evidenced seller offers
Rows separate cash due, conditional later benefit, delivery and freshness.
Synthetic comparison in the PDF: seller B cash due $121.80 / $5 contingent;
seller A $125.45; seller C incomplete because shipping/tax are unknown.
An incomplete total cannot win a verified delivered-cost ranking.
```

## 4.1a Decision-compression interaction

A target search or shopping mission returns a **decision card** before a catalog dump. The card identifies the best supported route under the shopper's constraints, the strongest materially different alternative, what coverage was actually checked, what remains unknown, and why the recommendation wins. The user can expand evidence and **Show all qualifying results** at any time.

Example output shape:

| Choice | Why it exists | Default visibility |
|---|---|---|
| Recommended for you | Best overall fit to hard constraints, effective value, fulfillment and trusted amenities | Always |
| Cheapest verified | Lowest comparable complete cash due, if different enough to matter | When distinct |
| Best amenity / preferred seller | Faster delivery, stronger returns/warranty or preferred merchant, if materially different | When distinct |
| Wait / watch | Current route is acceptable but expected regret favors waiting or evidence is insufficient | When supported |
| Show all | Full qualifying candidate set plus incomplete/uncertain group | On demand |

Do not show four cards merely to fill a layout. If one route dominates the others, show one recommendation and the explanation. If evidence is inadequate, say so rather than manufacturing confidence. The user's action can be **buy/view route, watch, refine, substitute, or expand results**.

## 4.2 Journey J01: save a listing from anywhere

**Trigger:** paste a product URL, share a page from mobile, use the extension’s Save action, or ask an authorized assistant to save it. The service immediately creates an Intake and a private SavedItem with the original reference. The user can add a label, project, desired variant, target price and note before extraction completes. A duplicate save offers to reuse the existing saved item; it does not silently discard a new project association.

**Normal path:** validate the URL; select permitted acquisition; extract a listing observation; resolve model and exact variant; link the saved object to the canonical subject; show the best known offers; offer a watch using the selected variant and price basis. If the page initially represents several variants, the user chooses among observed valid options. A “from” price is not attached to the selected variant without evidence.

**Failure path:** the card remains usable as a bookmark and retains the note. It shows “details needed,” “checked only when you visit,” “monitoring unavailable,” or a specific policy block. The service may ask the user to confirm a model or price but labels that as user-supplied evidence. Retry is explicit and bounded. The user need not keep the browser tab open for an accepted background job.

**Closure:** the user can reopen the exact source and selected variant, see the acquisition status, and either have a valid watch or understand why one is absent. Rendering a card alone does not close this journey.

## 4.3 Journey J02: add and follow a shop

A store URL creates or resolves a Store object and a personal Follow relationship. The user selects “follow new products/deals” or “add products from this store”; whole-domain ingestion is not implied by merely following. Discovery produces a progress receipt with tested pages, found listings, publication status, next checkpoint and any required user action. Counts distinguish discovered URLs, parsed listings, exact variants and published offers.

The first response shows useful sample products or a clear limitation. The service continues a budgeted crawl, qualifies reusable extraction templates and tracks catalogue changes. A shop with poor public access may support link saving and user-mediated capture only. The user can unfollow without deleting the shared merchant record. A malicious or non-shopping domain is rejected before network access to private infrastructure and cannot turn the feature into a general-purpose crawler.

## 4.4 Journey J03: find and compare a product

The user enters text, a product reference, an image or structured constraints. Indexed retrieval returns first. Discovery outside the owned index appears as a separately marked activity with new candidates requiring extraction and verification. The user sees how many offers are comparable and which constraints excluded alternatives. A result for the wrong generation, pack size or condition is not ranked as a cheaper match.

Choosing a model opens its variant tree. Choosing an exact variant creates a comparable set. The user can switch between lowest verified cash due, fastest qualifying delivery, preferred sellers and a transparent balanced ordering. Unknown tax/delivery results remain visible in a separate incomplete comparison group; they cannot win a complete-cost ranking by treating missing fields as free.

A comparison can be saved as a project decision with the query, constraints, considered products, exclusions and rationale. Returning a week later preserves the decision context while updating offers. The system records changed facts rather than replacing the entire comparison without explanation.

## 4.5 Journey J04: wait for a meaningful change

A watch can target an exact variant, an allowed set of variants, an offer, a query, a store event or a project basket. The watch editor specifies event type, price basis, threshold, stock/condition restrictions, region, delivery deadline, notification channel and expiry. The user can select “any color” without accepting a different capacity or size. Natural-language setup must produce this editable structured rule before activation.

When a new observation appears, the system evaluates the rule using current eligibility and freshness. A candidate trigger is rechecked where necessary, deduplicated and delivered with the variant, seller, basis and observation time. The same price oscillating around a threshold does not create unlimited alerts. A materially better offer or restock may create a new episode according to the watch’s rearm policy.

Following the alert refreshes or clearly dates the evidence, then opens the intended offer. An expired promotion or changed stock produces a truthful “no longer available” state and alternate offers; it does not claim that the alert was never sent. Purchase, dismissal, snooze, pause and expiry are explicit outcomes. No provider or notification outage deletes the watch.

## 4.6 Journey J05: use memberships and promotions

The user declares a membership or connects an approved benefit source. The service stores the entitlement’s scope, expiry, evidence and verification state, not merely the membership name. A quote can compare public terms against a member scenario. It asks for missing eligibility only when it changes the result; it does not require a full financial profile to compare ordinary products.

The quote separately presents cash due now, conditional later rewards and noncash benefits. A gift-card balance is a payment instrument, not a new discount. Existing membership cost is not charged again to every item; joining or renewing solely for this purchase is an incremental cost. Nontransferable benefits that do not survive a proxy purchase are removed from that route rather than assumed available.

## 4.7 Journey J06: complete a multi-item purchase project

A project contains requirements, budget, deadline, beneficiaries, candidate items and dependency rules. Examples include furnishing a room, buying gifts or assembling a compatible computer. The user can distinguish required items from optional upgrades and alternatives. A basket optimizer compares valid merchant partitions, shipping thresholds and promotions without assuming the individually cheapest items create the cheapest basket.

The project preserves selected and rejected alternatives and supports partial completion. Sharing grants viewer, editor or purchaser authority separately. Gift reservations can be hidden from the recipient while preventing duplicate purchases. A collaborator cannot spend another person’s money by editing a list. Compatibility assertions carry sources and uncertainty; a suggested accessory is not guaranteed compatible because a model produced it.

## 4.8 Journey J07: buy, track and return

Referral mode hands off the exact offer and records only the outbound event. The user may later confirm a purchase or import a receipt; neither is inferred from a click. Assisted mode prepares a cart and presents a quote and approval record. Delegated mode acts only within a previously approved policy. Both must reconcile order state before any retry after ambiguous submission.

A purchase creates an owned-item relationship only after user confirmation or supported order evidence. Delivery, cancellation, return, refund and reward status remain separate. A return request records eligibility, deadline, method, costs and approval; dropping a return label into a conversation does not mean the item was returned or refunded. Section 17 defines the execution and case-state machinery.

## 4.9 Accessibility, trust and empty states

All core actions require keyboard access, visible focus, readable error text and alternatives to color-only status. Dates include time zone or relative age with a precise timestamp available. Tables preserve headers at narrow widths or switch to labeled rows. Permission prompts occur when the related value is demonstrated, not as an all-access installation wall.

An empty account offers search and a single save action. An empty search distinguishes “no indexed match,” “discovery running,” “no qualifying offer” and “source unavailable.” A revoked benefit remains visible as expired evidence until removed, but is excluded from new quotes. Every correction is reversible where feasible and explains its effect on saved items, watches and prior decisions.

# 05. Commerce domain model and identity rules

## 5.0 V1 identity and the V2 bridge

V1 `RetailerProduct` and `RetailerVariant` are scoped to a retailer. A confirmed SKU or variant-bearing URL can stabilize identity within that retailer; a URL is not itself assumed immutable. `Watch` stores the retailer-variant ID and `Observation` retains the retailer context. **The same GTIN at two stores does not merge or link the records in V1.** No background global cluster is smuggled into V1 under the label “future-proofing.” [I03 p12]

The full-target objects below remain the design for V2. V2 introduces a sidecar `VariantAssignment(local_variant_id, canonical_variant_id, valid_from, valid_to, evidence, resolver_version)`. Assignment never replaces the local primary key. A split withdraws the assignment and rebuilds derived comparison projections; original observations, user notes and prior alerts remain unchanged. A user enables matched-offer watching explicitly with a new rule version. Newly discovered sellers are labeled newly found coverage, not a retroactive drop in a saved retailer's history.


Diagram equivalent (the PDF provides the rendered figure):

```text
V1 retailer A: local product -> local variant -> immutable local observations
V1 retailer B: separate local product -> local variant -> separate observations
V2-only sidecar: candidate evidence -> contradiction checks -> accepted canonical assignment
The additive bridge preserves V1 row IDs, local history, saved intent and reversibility.
```

The V1 bootstrap and V2 additive reference design are in `db/v1/` and `db/v2/`. The earlier `db/001_core.reference.sql` remains a **full-target alternative reference**, not an additional migration to run after the V1 bootstrap. Actual PostgreSQL execution, migration rollback and row-level security must be verified before deployment.

## 5.1 Identity layers

A product is not its URL, its merchant SKU or its current price. The core separates **conceptual model, sellable variant, specific item, offer, listing representation and observation**. A taxonomy classifies these objects but does not own their identity. Manufacturer identifiers are evidence attached to an object; they are not the primary database key.

| Entity | Meaning | Identity / important fields |
|---|---|---|
| Brand and product line | Manufacturer/brand identity and a continuing named family | Stable IDs, aliases, ownership/source history; line may span generations |
| Product model | A particular designed product or generation | Internal product ID, line, model code, category profile and identity-bearing specification |
| Variant | A valid sellable configuration of that model | Variant ID, normalized attribute set, regional constraints and identifier assertions |
| Item instance | A particular used, unique or serialized object | Instance ID; identity/condition evidence, seller provenance and permitted serial handling |
| Bundle / pack | A quantity pack or composition of products | Pack quantity/unit or component IDs and quantities; substitutes and optional parts explicit |
| Merchant / store / seller | Legal counterparty, storefront and actual selling party | Separate IDs, verified domain aliases, marketplace operator, fulfillment party |
| Listing | A source’s representation of one or more offers | Source namespace, source item ID, URL history, variant selection mapping |
| Offer | A seller’s purchasable proposition for a variant or item | Seller, subject, channel, region, condition, fulfillment and eligibility context |
| Observation | What a source showed at a time under a context | Observed and received timestamps, raw evidence reference, extraction revision, values and quality |
| Quote | A time-bounded evaluation for a shopper and basket | Input object versions, cash components, eligibility, benefits, evidence and expiration |

Google’s ProductGroup/Product vocabulary provides useful interchange concepts for groups and variants. It does not create a global authoritative identity or validate the merchant’s markup. Basket uses its own stable IDs and maps source identifiers and grouping assertions onto them. [S10]

## 5.2 Tree presentation, graph storage

The main tree is **line → generation/model → selected variant dimensions → exact variant → seller offers**. Intermediate dimension nodes are views, not necessarily stored products. A shopper can navigate color then size or size then color without generating two distinct variants. Only observed or manufacturer-confirmed combinations are materialized; the full Cartesian product of colors, sizes and storage options is not assumed to exist.


Diagram equivalent (the PDF provides the rendered figure):

```text
Product line -> generation/model -> observed exact variant -> independent seller offers
Each offer has listing/context and observation history.
Bundles, accessories, compatible products and substitutes use typed relations;
none of those relations automatically means the same exact variant.
```

A model can belong to several browsing categories. A bundle can contain multiple variants. A replacement part can be compatible with several models. These are typed edges such as `variant_of`, `contains`, `compatible_with`, `successor_of`, `accessory_for` and `substitute_for`. None means `same_as`. Cycles are forbidden in composition and primary containment edges; compatibility and substitution have separate semantics.

**Synthetic example:** Aster Audio A1 is the model. A1 / blue / US package is one variant. A two-unit pack is another sellable proposition. A1 with a travel case is a bundle. A refurbished A1 is an offer condition, and a used A1 with a specific defect is an item instance. Two stores selling the blue US variant share its variant ID but retain independent offers, returns, stock and price histories. A UK electrical variant or a successor A2 is never merged because the title looks similar.

## 5.3 Category profiles and attribute semantics

Each category profile declares identity-bearing attributes, comparison attributes, units, allowed values, missing-value policy and contradiction rules. Electronics may use capacity, generation, regional radio/voltage and package contents. Apparel needs size system, size value, width, color and material; “10” without a size system is not an exact match. Consumables require quantity and unit normalization. Furniture requires dimensions, configuration, finish and delivery/assembly scope. Books distinguish edition, format and language.

Profiles are versioned. A profile upgrade may invalidate earlier automatic matches or require reindexing, but does not rewrite history in place. Source strings and normalized values are retained separately. “One size,” “not applicable,” “not stated” and “unknown” are distinct. Synonyms are category-scoped: “navy” and “blue” may be visually related but are not necessarily equivalent sellable colors.

Reviews, professional assessments and compatibility facts use their own source/rights records. Merchant reviews cannot be indiscriminately copied or attached to a different variant. The model supports provenance and applicability rather than promising an early universal review corpus.

## 5.4 Offer and observation context

An offer’s context includes seller, marketplace, condition, quantity basis, market, currency, channel and fulfillment option. A store pickup offer and a shipped offer may share a listing but differ in stock, tax and cost. A member price and public price are separate observations or eligibility-conditioned offer terms. A user’s logged-in price must not replace the shared public price.

Every observation stores `observed_at`, `received_at`, `source_revision`, `extractor_revision`, `context_fingerprint`, field-level quality and a pointer to permitted evidence. Source clocks are not blindly trusted. An older feed arriving after a newer browser observation remains historical unless its semantics justify a correction. “No change” observations advance verified freshness without creating fictitious price-change events.

Stock uses an enumeration: in stock, out of stock, preorder, backorder, limited/qualified, unavailable and unknown. Missing price is null with a reason; zero is permitted only when the source genuinely offers a zero-priced item and the record survives validation. A crossed-out list price is distinct from the current selling price.

## 5.5 Corrections, splits and provenance

Identity assignments are versioned decisions with candidate evidence, resolver revision and actor. Automatic and reviewed decisions use the same record format. A merge adds a relationship or canonical alias; it does not destructively combine raw listing observations. A split withdraws the erroneous assignment, reassigns affected offers and rebuilds derived projections.

The impact calculation includes search documents, price-history series, active watches, quotes, comparison snapshots and forecasts. Pending alerts depending on the wrong identity are invalidated. A material already-delivered false alert produces a correction notice where appropriate. Prior quote and purchase evidence retains its original basis and links to the correction rather than being rewritten to look correct after the fact.

# 06. Source rights, merchant capability and data lifecycle

## 6.1 Permission is an input to execution

Each source has a versioned **SourcePolicy** governing access, storage, display, historical retention, derived analytics, model training, redistribution, affiliate use and purchase actions. Policies apply to fields and surfaces as well as domains. Evidence may be technically retrievable while unusable for a particular downstream purpose. An affiliate relationship is not a blanket authorization for crawling or building a persistent price database.

The robots protocol describes crawler preferences and is not itself access authorization. Its rules are enforced alongside agreements, site restrictions and the company’s approved acquisition policy. A robots allow rule does not grant data reuse rights; a browser being able to render a page does not settle the question either. [S18]

Source policy decisions have three outcomes: allowed within constraints, prohibited, or unresolved. Unresolved rights-sensitive uses are held for review; ordinary low-risk discovery operates only within a preapproved baseline policy. A user-supplied URL does not confer ownership of the site or permission to bypass its controls.

## 6.2 SourcePolicy contract

| Field group | Required content |
|---|---|
| Identity | Policy ID/version, merchant/source IDs, domains, source class, owner and review date |
| Acquisition | Allowed methods, endpoints, request budget, rate/concurrency limits, authentication mode and time window |
| Data uses | Field-level display, caching, history, analytics, training, third-party/agent sharing and image reuse permissions |
| Audience | Public, account-private, household, operator-only or prohibited; permitted geographic/channel scope |
| Commercial | Agreement ID, allowed referral surfaces, link templates, code rules, disclosure and reward constraints |
| Lifecycle | Retention limit, refresh obligations, revocation triggers, deletion/derivative handling and evidence locator |
| Authority | Approver and supporting agreement/policy evidence; technical success is not an approval |

A policy snapshot is attached to every acquisition job. Publication and later derived use recheck the current policy as well: permission at fetch time does not authorize indefinite reuse. History and model-training eligibility are independent flags. Vendor-specific limits are configuration, not baked into product logic.

## 6.3 Acquisition channels

**Direct feeds and APIs** are preferred where their permissions and data quality fit the purpose. Awin describes advertiser product feeds supplied to publishers; the relevant publisher-access workflow must be used, not confused with an advertiser’s upload endpoint. eBay’s Browse API exposes product-search and item-information functions, but API existence does not establish this company’s access or approval. [S08, S09]

**Public structured data and HTML** support merchants without direct integrations. The extractor records the selected variant, price basis and evidence. A site-wide structured-data template is reusable, but a success on one page does not certify every collection or checkout state.

**Rendered browser acquisition** is available for public pages requiring client-side execution, under the same policy and budget limits. Browser workers cannot access company databases or user secrets. **User-mediated capture** may contribute the selected listing and permitted visible facts from an explicitly invoked extension action. It is not a license to export sessions, read unrelated tabs or silently build a browsing history.

**Agent-assisted acquisition and repair** is the last, bounded layer. An agent can propose a new extraction strategy, classify a failed page or prepare a review packet. It cannot change source permissions, automatically buy bypass services, increase spend limits or publish an untested adapter. The product pursues broad coverage aggressively through redundant supported paths, not by promising to defeat every merchant’s access controls.

## 6.4 Retention and deletion

The evidence store retains the minimum permitted material needed to diagnose and reproduce a claim. Default implementation targets are 30 days for sanitized public page snapshots, 7 days for private capture snapshots, and durable normalized history only where allowed. These are design defaults, not legal retention advice; a stricter source policy wins. Credentials, payment data and unrelated page content are removed before capture storage.

Raw evidence and derived facts have independent retention rules. If a source forbids long-term history, the service cannot create a permanent history series by discarding the raw page while retaining the forbidden derivative. Where evidence must be deleted, retain only permissible audit metadata and mark dependent claims as unsupported or withdrawn. Do not treat a hash as a universal exemption from privacy or contractual restrictions.

A deletion/withdrawal job enumerates affected observations, images, indexes, quotes, forecasts, exports and backups. Active stores and indexes remove data promptly under the configured policy. Backup expiry and restoration procedures prevent deleted data from reappearing. Data subject deletion separates private objects from legitimately shared catalogue facts and required business records.

## 6.5 Coverage reporting

The user sees the tested capability for their task: “public price checked 2 hours ago,” “member price from your last visit,” or “link saved; no automatic checking.” Operators see denominator-aware metrics: attempted eligible pages, valid extractions, exact-variant resolutions, published offers and fresh tracked contexts. No “95% coverage” is published against an unknown universe of internet products.

# 07. Acquisition, crawling and adapter operations

## 7.1 Intake and discovery state machine


Diagram equivalent (the PDF provides the rendered figure):

```text
Receive -> validate URL/destination -> authorize source use -> plan bounded work
-> acquire -> extract -> normalize/resolve for the enabled release -> publish
Side states: needs input, policy/access block, partial, failed, canceled.
An accepted intake is not an indexed catalog or a qualified tracking capability.
```

The Intake state sequence is **received → validated → policy evaluated → planned → acquiring → extracted → normalized → resolved → published**. Successful publication can be partial. Alternative terminal or waiting states include needs user input, policy hold, blocked access, unsupported page, budget deferred, retry scheduled, rejected and cancelled. A private SavedItem exists independently from this pipeline.

Validation canonicalizes the scheme and hostname, rejects embedded credentials, verifies redirects, preserves meaningful variant parameters and strips only known tracking noise. Fragments or parameters that select a real product option are retained in the selection context. The original URL is kept privately when necessary to reconstruct intent; a sanitized canonical URL is used for shared discovery.

A domain intake samples the homepage, permitted discovery endpoints and a bounded number of product/category pages. Platform detection selects generic extractors, not a hardcoded “Shopify means all capabilities work” shortcut. Discovery respects pagination limits, canonical URLs, duplicate fingerprints and crawl traps such as infinite filtered calendars or combinatorial faceting. A store follow can publish a small useful set while the wider catalogue remains unassessed.

## 7.2 Stage contracts

| Stage | Entry requirements | Completion evidence | Failure destination |
|---|---|---|---|
| Validate | Principal, URL, declared purpose and budget | Sanitized target, resolved public destination, input hash | Rejected or needs input |
| Authorize | Source policy, method, fields and audience | Policy decision/version and permitted use set | Policy hold / prohibited |
| Acquire | Budget reservation, source rate token, worker lease | Response metadata, selected context, timestamp, permitted snapshot | Backoff, blocked access, outcome unknown |
| Extract | Captured response and versioned extractor | Field assertions with locations, units and quality | Quarantine / repair candidate |
| Normalize | Valid schema and category profile | Typed listing/offer candidates; contradictions explicit | Needs interpretation / rejected |
| Resolve | Normalized attributes and candidate identities | Versioned assignment or unresolved state | Identity review queue |
| Publish | Valid rights, freshness and confidence | Catalogue transaction, projection events and audit receipt | Quarantine / retry projection |
| Refresh | Active demand and current policy | Recheck receipt, change events or unchanged freshness | Degraded capability / next attempt |

“Fetched” does not mean “parsed”; “parsed” does not mean “correct variant”; “correct variant” does not mean “publishable.” These distinctions prevent a founder’s dashboard from showing success while customers receive misleading results.

## 7.3 Adapter interface and packaging

Each adapter implements `describe_capabilities`, `discover`, `build_request`, `extract`, `normalize_context` and `classify_failure`. The adapter returns data; the surrounding acquisition service owns network execution, credentials, rate limits, rights checks, retries and publication. This prevents an adapter from creating its own uncontrolled request loop.

An adapter package contains a manifest, source/domain patterns, supported page classes, extractor version, category mappings, test fixtures, expected field outputs, live canary identifiers, known exclusions and a rollback revision. Prefer declarative mappings and tested platform adapters. Custom code is used when the generic grammar cannot safely express behavior, not because an agent happened to generate a selector.

Extraction priority is explicit: source-specific structured contract, verified variant-specific structured markup, normalized page facts and finally a bounded interpretation fallback. Disagreement between a JSON-LD price and the visibly selected variant is a conflict. A page advertising monthly payments must not become a low purchase-price offer. A marketplace “buy box” is one seller offer, not proof that all sellers share its terms.

## 7.4 Scheduling, quotas and freshness

Jobs are deduplicated by source, URL/offer context, permitted audience, operation and freshness bucket. Shared public watches reuse one refresh; private member contexts do not merge merely because they view the same page. Foreground lookups can request a recheck but cannot exhaust the entire background capacity. Each queue has user, source and system budgets with fairness and a bounded age priority.

Initial configuration targets: at most one active browser session per unqualified domain; obey any stricter published/contracted rate; cap domain discovery at 100 pages per initial job; stop after 10 minutes or its byte/request budget; and resume from a durable cursor. These are starting limits to tune from evidence, not claims about acceptable rates for every site. A user does not receive a promise of immediate whole-site indexing.

Tracked public offers target a six-hour check interval in C2, with a shorter just-in-time verification for a quote or candidate alert where permitted. Cold catalogue discovery can be weekly. A source unable to meet the interval is labeled degraded rather than secretly given the same freshness badge. Demand, change rate, deadlines and observation cost guide scheduling; expected affiliate commission does not determine whether an otherwise eligible saved item receives basic support.

Worker dispatch reserves the predicted cost and resource envelope atomically. Completion records measured request count, bytes, browser seconds and execution time. Failed jobs consume their actual cost. Repeated failure opens a circuit breaker. A repair loop cannot repeatedly restart itself to evade its attempt or spending cap.

## 7.5 Agent repair workflow

The monitor detects a quality change using canary failures, schema changes, price distribution anomalies or a rise in unresolved variants. It creates a RepairCase with the last working revision, failing permitted snapshot, expected behavior and affected capabilities. The agent receives this bounded packet, the adapter contract and a restricted workspace. No production credentials or private user sessions are included.

A repair proposal must add or update a regression fixture, pass the independent expected-output suite, explain changed field semantics, and run a permitted canary. The release owner compares the old and new revisions on representative pages. Automatic promotion is allowed only for narrowly defined low-risk declarative changes; code changes, identity semantics and permission changes require review. The rollback retains the previously qualified version and quarantines observations made by a bad revision.

The starting RepairCase budget is three candidate attempts or 30 minutes of automation, whichever occurs first. Exhaustion produces a human-readable escalation: source, broken capability, evidence, attempted fixes, likely next action and cost. The user-facing service degrades gracefully during repair. No agent is instructed to “keep trying until the store works” without a stopping rule.

## 7.6 Recovery and cancellation

HTTP read retries can repeat a safe fetch under a new attempt ID while preserving one logical job. A browser timeout records whether only observation occurred or whether a state-changing action was possible. Acquisition workers are prohibited from purchase actions. Cancellation stops new dispatch, marks the job and releases unused reservations; it does not erase already acquired evidence.

A crash after evidence storage but before database commit is recovered through an idempotent observation key and orphan-blob reconciliation. A crash after catalogue commit but before indexing is recovered from the transactional outbox. An index failure cannot cause the observation to be fetched and billed again merely to reconstruct an event already committed.

# 08. Product matching and catalogue correction

**Release boundary:** cross-retailer matching in this section is V2 or isolated Q-IDENTITY work. V1 performs only retailer-local deduplication and exact-variant extraction. The canonical assignment model is designed now, not enabled early. [I03 p12]

## 8.1 Matching algorithm

Resolution proceeds through **normalization, candidate retrieval, contradiction checks, evidence scoring, cluster consistency and decision**. It does not compare every new listing with every stored product, and it does not ask an LLM to make an unaudited binary decision for each pair.

Candidate generation uses identifier assertions, brand-plus-model keys, lexical retrieval and optionally embeddings or image features where permitted. Identifiers are source-scoped and validated for format. A reused marketplace ID, erroneous GTIN or seller-generated SKU cannot override an explicit conflict in generation, quantity, size or package contents.

Hard contradictions are evaluated before similarity: different identity-bearing capacity, incompatible region/voltage, different generation, different size system/value, different bundle contents or different pack quantity. Unknown is not a match and is not automatically a contradiction; it may reduce confidence or prevent exact-variant publication. A model-level match can succeed while variant resolution remains unresolved.

Scoring models produce a calibrated match probability only after held-out calibration. Before calibration, deterministic rules identify a restricted high-confidence class and everything else remains provisional. The earlier style of adding arbitrary feature weights and calling the resulting number “99.5% confidence” is not used.

## 8.2 Decision classes

| Decision | Permitted effect | Required evidence |
|---|---|---|
| Same exact variant | Attach an offer to the existing variant | Supported identity rule or qualified model; no cluster contradiction |
| Same model, unresolved variant | Link to model and request/select missing dimensions | Model evidence plus explicit unresolved attributes |
| Different variant / bundle | Create or link a sibling, pack or composition | Distinguishing attributes and source provenance |
| Substitute / compatible | Create the relevant typed relationship | Applicability evidence; never treated as identity |
| Unresolved | Retain listing and private saved reference | Reason, candidate set and review path |
| Rejected evidence | Quarantine bad extraction or source assertion | Failure reason and original evidence reference |

## 8.3 Cluster consistency and reversibility

Pairwise similarity is not transitive evidence. If A resembles B and B resembles C, the service does not merge all three without checking A against the cluster’s identity constraints. A cluster maintains required attributes, identifier assertions, negative links and disputed facts. New assignments must not contradict any accepted invariant. Category-specific rules prevent a high-recall model from creating giant mixed-product clusters.

Reviewers see the attributes that agree and conflict, exact source snippets, identifiers, image references where allowed and the downstream impact of merging. The available actions are confirm exact identity, link only at model level, mark different variant, mark substitute, reject extraction or defer. A reviewer cannot erase a contradictory source; it becomes an explicitly rejected assertion.

Changes are append-only decisions. Merge and split operations create an impact job that reindexes products, recalculates affected histories, re-evaluates watches and invalidates dependent forecasts/quotes. A stable alias preserves old links. Personalized notes remain attached to the user’s original intent when the canonical target changes, and the user is asked when that intent cannot be safely inferred.

## 8.4 Qualification dataset and metrics

The evaluation corpus includes exact matches, difficult near-matches, unresolved variants, multipacks, bundles, used items, private label and missing identifiers. Labels are independently reviewed and grouped by product/model so train and test do not share near-duplicate pages masquerading as independent examples. The held-out merchant set tests extraction generalization separately from matching accuracy.

Report auto-merge precision, eligible-match recall, unresolved rate, candidate recall and correction rate by category and source class. A global precision figure must not hide a category that fails catastrophically. The C2 target is at least 99.5% observed auto-merge precision on the frozen evaluation population, with sample count and uncertainty stated. It is a target, not an assumed property of the resolver. A small clean sample cannot establish internet-wide reliability.

# 09. Owned search index and discovery outside it

**Release boundary:** V1 can filter a person's Wishlist and list followed retailers; that is not all-retailer product search. The owned index, wider discovery and canonical results below are V2 capabilities. [I03 pp5–7]

## 9.1 Index responsibilities

The platform owns a vertical commerce index containing models, variants, active offers, merchant facts and permitted attributes. Search is not an affiliate-feed filter and not a generic web search engine. The index is a rebuildable projection of source-backed records. Postgres remains the initial operational source of truth; a dedicated search engine is introduced when measured relevance or latency requires it.

The search product is not judged by result count. Its target is to make the broad market **feel easier than a single vendor**. Retrieval therefore has two stages: broad candidate acquisition internally, then decision compression externally. Canonicalization prevents one product sold by many merchants from becoming many apparent product decisions. Route evaluation prevents minor seller differences from becoming dozens of near-duplicate choices.

Documents carry canonical IDs, source/assignment versions, locale, category, normalized fields, freshness summaries and public-use permissions. Private saved notes, benefits and account-specific prices are not inserted into the public index. Personalized ranking joins authorized private context after retrieval. Index lag is visible and does not mutate source records.

## 9.2 Query contract

A query becomes a typed **SearchIntent**: text, category hints, exact identifiers, required attributes, preferred attributes, price basis, budget, region, condition, seller exclusions, deadline and result mode. Ordinary keyword and filter searches require no LLM. A connected assistant may propose a SearchIntent, but the user can inspect and edit the interpretation.

A SearchIntent may open or update a **ShoppingMission** that also stores the shopper's incumbent/default route, evidence coverage, shortlisted products/routes and closure state. Repeated searches within the mission should refine or challenge the existing decision rather than reset the user to a blank results page.

Hard constraints filter eligibility. Soft preferences rank within the eligible set. “Under $200 delivered” cannot be silently relaxed to a $200 sticker price. Where too few candidates survive, the UI offers explicit relaxations with their effect: increase budget, allow used, change color, extend delivery or include incomplete-cost offers. The service never relaxes a safety or compatibility restriction merely to avoid an empty result.

Retrieval combines lexical matches, identifiers, structured attributes and optional semantic candidates. Canonical-product ranking and seller-offer ranking are separate. A product with twenty merchants does not receive twenty times the relevance merely because it has more listings. Duplicate source representations collapse beneath the canonical subject.

## 9.3 Ranking policy

The default offer ranking first partitions exact and incomplete comparisons. Within exact comparable offers it uses the user’s selected objective: verified cash due, delivery deadline, preferred seller or a disclosed balanced policy. A balanced policy is a versioned ordering over cost, delivery, return/warranty terms, seller evidence and freshness; it does not pretend that an unexplained weighted score is objective truth.

Commission, affiliate status and paid placement are excluded from organic inputs. Sponsorship is a separate labeled result type. Merchant trust derives from documented signals and explicit exclusions; the product avoids a pseudo-precise universal trust percentage. A user can override preferences but not source evidence. New or poorly evidenced sellers can be shown with limitations rather than automatically ranked as fraudulent or fully trusted.

Every result includes an explanation summary: which constraints matched, which price basis was used, what is unknown, and why this offer precedes another under the chosen sort. Explanations are generated from the ranking trace, not improvised after the fact by an LLM.

The ranking service also emits a **decision set**. Similar offers are collapsed unless their price, delivery, returns, warranty, seller preference, owned benefits or risk profile are materially different. Affiliate commission remains excluded from organic utility. A separately funded rebate/protection route may be considered only as its own disclosed route with its true platform cost and obligations.

## 9.4 Search miss and index expansion

A miss can trigger a licensed discovery-provider request or a permitted targeted source search. Discovery returns candidate URLs and snippets as leads. Before displaying a verified offer, Basket acquires the underlying page/feed, checks identity and cost context, and applies publication policy. A search snippet is not treated as live stock or a checkout quote.

The initial indexed result set remains stable while discovery runs. New verified results appear in a “newly found” group or explicit refresh, preventing a user’s selection from moving under their cursor. Queries, found URLs and background budgets are deduplicated where public context matches. Private requirements are not sent to third parties beyond what the user authorized.

If discovery is unavailable, the service returns the indexed results, coverage limitation and a paste-link action. It does not invent a product or claim the web contains none. The external discovery provider is replaceable behind an interface with query licensing, data-retention and result-use constraints.

# 10. Quotes, promotions, memberships and basket planning

**Release boundary:** V1 stores Wallet terms and sends reminders without computing product eligibility or effective-price ranking. The quote, promotion and routing engine below powers V2 matched alerts, Best Price and Genie together. A separate basket/project optimizer is a target extension, not a V1 dependency. [I03 pp6–7,11]

## 10.1 Price representations

A **Quote** is a calculation for a defined buyer context, seller, item configuration, quantity, fulfillment option and time. It is not the mutable price field of a product. Every quote records the observations and benefit rules used, the calculation version, expiry, completeness and conditions requiring merchant confirmation. Monetary values use integer minor units with an explicit currency; percentages and allocations use decimal arithmetic and a declared rounding rule.

The interface separates three amounts. **Cash due** is the amount paid at checkout. **Conditional return** is cashback or another future benefit that has not settled. **Economic cost** is an optional user-valued comparison that also accounts for points spent, existing credits consumed, benefit expiry and other opportunity costs. The system shall never label all three “price.” A gift-card balance reduces the new payment required, but consuming a previously purchased gift card is not a new discount.

| Component | Treatment | Incomplete or disputed evidence |
| --- | --- | --- |
| Item subtotal | Unit amount × quantity for the exact variant and condition | Do not use a different variant's advertised minimum. |
| Immediate discounts | Valid automatic discounts and eligible codes, allocated to affected lines | Mark unverified codes as potential, not applied savings. |
| Shipping and mandatory fees | Selected fulfillment option, quantity, destination and basket | Unknown remains unknown, not zero. |
| Tax | Merchant quote or a clearly labeled estimate with calculation context | Exclude from exact-total ordering when missing and materially relevant. |
| Membership benefit | Existing entitlement with evidence of applicability | Ask for confirmation or present conditional quote. |
| Cashback and rewards | Separate contingent amount, conditions and expected settlement | Do not subtract promised but unverified rewards from cash due. |
| Credits or points consumed | Separate tender and opportunity-cost entries | Use the user's declared valuation; otherwise show units, not invented dollars. |

**Synthetic worked example.** Seller A has a $120 item, a verified 10% item discount, $8 shipping and $9.45 quoted tax: cash due is $125.45. Seller B has a $112 item, $0 shipping, $9.80 tax and $5 conditional cashback: cash due is $121.80, with a potential later $5 return. Seller B ranks first on known cash due. Its $116.80 conditional economic figure is displayed separately, not presented as the charge at checkout. An offer with a $109 item and unknown shipping/tax belongs in the incomplete-total group until those costs are resolved.

## 10.2 Promotion rule model

A **Promotion** has a source, issuer, public/private audience, eligible seller/category/brand/product set, excluded set, activation method, validity interval, minimum-spend basis, quantity rule, cap, geographic limits, customer status, eligible payment/membership requirements and mutually exclusive or stackable relationships. “Unknown stackability” is its own value. It does not mean stackable.

Promotion acquisition accepts merchant sale pages, licensed feeds, explicitly submitted codes and user-authorized messages or benefit accounts. An email integration is optional and scope-limited; ordinary product use does not require inbox access. Private or one-use codes remain within the authorized account. Source text and derived rules retain their provenance and rights. The extractor cannot promote a vague headline such as “up to 60% off” into a discount on every product.

The lifecycle is **discovered → normalized → eligibility-known/unknown → verified-for-context → applied or rejected → expired/withdrawn**. Validation uses a permitted merchant quote/cart endpoint or an explicitly authorized checkout session. The system does not brute-force coupon strings. Each attempt has a context, result, time and bounded attempt budget. A rejected code does not become globally invalid merely because a particular user or basket was ineligible.

## 10.3 Benefit and membership model

A **Membership** identifies the program, holder, declared status, validity, renewal terms where known, sharing restrictions and evidence source. **Entitlements** are individual benefits: shipping, member prices, extended returns, credits, warranty, early access or loyalty multipliers. The entitlement graph links benefits to the user, qualifying merchant and eligibility predicates rather than storing one opaque “Prime-like membership” flag.

Users may add membership facts manually, connect an officially supported account, or confirm a locally observed benefit. Confidence and freshness follow the acquisition method. Credentials and session material remain in a dedicated vault or on the user's device; ordinary product records contain references and capability states only. A member price obtained in one person's session is not published as the public market low.

Membership purchase is a separate scenario. The planner may compare “use an existing benefit” against “buy a membership,” but it must include the membership charge, renewal exposure, cancellation conditions and the user's authorization. It shall not silently acquire or renew a program to improve a displayed item price. A proxy purchasing route cannot assume the user's membership, return privileges or card protections transfer to the platform.

## 10.4 Basket optimization

The basket planner works over compatible, available offer candidates rather than the entire internet. Inputs include required items, substitutable items, quantities, hard compatibility constraints, deadline, destination, maximum sellers, existing benefits and the chosen cost basis. Outputs include a baseline basket, candidate routes, exact/conditional components, rejected constraints and the calculation trace.

A bounded search or mixed-integer optimizer may minimize known delivered cash due subject to item coverage and constraints. Initial implementation enumerates a small candidate set per item and prunes dominated alternatives; a solver is introduced only when basket coupling makes it useful. Shipping thresholds, minimum-spend discounts, bundle prices and shared fees create basket-level interactions, so adding individually cheapest offers is not assumed to give the cheapest basket.

The planner shall report whether it found a feasible solution, the best solution within a declared search budget, or a proved optimum over its bounded candidate set. It shall not claim a global optimum over unknown merchants. Return-related discount clawbacks and shipping consequences are included when evidenced. A price/stock change invalidates affected basket quotes without deleting the user's intended items.

# 11. Personal workspace, watch engine and notifications

**Release boundary:** V1 implements one private Wishlist, retailer follows, manual Wallet, alerts and preferences needed by those flows. Projects, shared lists and inferred tastes are target extensions. V1 source rules and exact default semantics are expanded in Section22.

## 11.1 Personal commerce records

The personal model contains **SavedItem, Collection, PurchaseProject, Preference, OwnershipRecord, Membership, Benefit, WatchRule, PurchaseIntent, OrderReference** and **UserDecision**. A saved item may initially point only to a URL and user note. Canonical resolution enriches that item; it does not replace or erase the original intent. Users can move items between lists and projects without losing history or exact-variant constraints.

Explicit preferences and inferred preferences are separate. An inference records its evidence, expiry and explanation and can be rejected. A temporary gift search does not silently rewrite the user's own sizes or taste. Sensitive characteristics are not inferred to personalize prices or recommendations. The user can turn off personalization, reset inferred preferences, export their workspace and delete it.

A project holds an objective, budget, deadline, participants, required functions, candidate items, alternatives, dependencies and decisions. For a computer build, compatibility belongs to typed product relations and verified constraints; for a room project, dimensions and intended quantities matter; for gifts, recipient preferences and reservation visibility require their own access rules. These share a project substrate without forcing identical attributes across categories.

## 11.2 Sharing and permissions

Private is the default. Lists and projects support owner, editor and viewer roles; public links require a separate publication action. A shared list does not expose payment methods, account sessions, personal benefits or private member prices. Gift reservations can be hidden from the recipient while visible to permitted collaborators. Public previews use only fields cleared for publication, with source restrictions applied again at export.

Every mutation checks principal, resource and action. Possession of a resource ID or share URL is not sufficient for unrelated operations. Revoking a share removes subsequent access and background-agent authority; previously downloaded files cannot be remotely erased, which the sharing interface must not imply.

## 11.3 Watch rule contract

Watches can target an exact variant, a set of acceptable variants, an offer, a search intent, a promotion or a project basket. A rule specifies a condition tree, cost basis, eligible sellers/conditions, region, checking policy, expiry, rearm rule, quiet hours, channels and maximum notification frequency. The grammar supports bounded all/any/not and typed comparisons; no arbitrary code or expression evaluation is accepted. The reference limits are depth 8 and 256 total nodes. Missing evidence evaluates UNKNOWN; negating UNKNOWN remains UNKNOWN and cannot trigger an alert.

A threshold must include its unit and basis. “Below 100” is invalid without a currency and a declaration of item price, cash due or conditional economic cost. The initial UI supplies explicit defaults before saving. A rule with unknown tax may watch item price, but cannot claim that its delivered-total threshold has been met.

| State | Entry and permitted behavior | Exit |
| --- | --- | --- |
| DRAFT | Incomplete predicate, target or permissions; no monitoring promise | Validation and user save → ACTIVE or NEEDS_INPUT. |
| ACTIVE | Monitoring scheduled within declared capability and budget | Candidate condition → VERIFYING; source loss → DEGRADED; user pause → PAUSED. |
| DEGRADED | Retains target and last evidence; exposes which coverage is lost | Qualified source returns → ACTIVE; expiry → EXPIRED. |
| VERIFYING | Recheck exact configuration and current quote where supported | Valid change episode → TRIGGERED; mismatch → ACTIVE; uncertainty → DEGRADED. |
| TRIGGERED | Durable notification intent with evidence and deduplication key | Delivery attempt → NOTIFIED or DELIVERY_FAILED. |
| NOTIFIED | Same episode suppressed; user action and delivery receipts recorded | Rearm condition → ACTIVE; completion → CLOSED. |
| PAUSED / EXPIRED / CLOSED | No new automated alerts; history remains visible | Explicit resume or new version where allowed. |

A watch is not closed merely because a notification was sent. It closes on user completion, expiry or an explicit policy. A source outage does not repeatedly notify “price unknown,” nor is a later successful refresh automatically treated as a price drop.

## 11.4 Shared monitoring and notification delivery

One qualified public observation can serve many watches. The scheduler groups compatible source/variant/region contexts and evaluates all dependent predicates after the new observation commits. Private account prices and entitlements are evaluated only within their authorized scope. A rule update records a new version so replay cannot apply yesterday's user constraints to today's event.

A **change episode** is a meaningful state change, not a fetch. The deduplication key combines watch version, qualifying subject, event type and episode identity. A price remaining below threshold for twenty refreshes generates one episode unless the user selected periodic reminders. A rebound and later drop can create a new episode under the rearm rule.

Notification creation is transactional with the qualifying event. Channel delivery uses an outbox, provider idempotency where available, retry limits and receipt tracking. At-least-once job execution must not become twenty emails. Unknown provider outcomes are reconciled before retrying when supported. In-app history remains authoritative if email or push is unavailable. Quiet-hour deferral rechecks time-sensitive conditions before sending an alert that may already be obsolete.

# 12. Price history, forecasting and decision intelligence

**Release boundary:** V1 uses a retailer-local non-predictive timeline. V2 adds canonical comparison history where qualified. Deal scoring, forecasts and buy/wait advice are EXT-INTELLIGENCE, retained from the full venture but not silently added to the PRD's V1/V2/V3 commitments. [I03 pp5,10]

## 12.1 Historical data products

Price history is derived from versioned offer observations and identity assignments. Views include a seller's exact-offer history, a canonical variant's observed market range, availability, and the user's conditional benefit-adjusted view. Every chart labels coverage, price basis, currency and gaps. The current observed minimum across fifteen stores is not the minimum across all retail.

An unchanged observation advances freshness without inventing a new price change. Missing intervals are missing; out-of-stock values do not become zero. New sources joining the index can lower the observed market minimum without any merchant changing price. The chart annotates coverage changes and identity corrections where they materially affect interpretation. Historical availability and delivery estimates are observations, not promises preserved indefinitely.

A deal score initially uses transparent historical comparisons: percentile within an adequate window, change from the recent median, distance from the observed low and promotion eligibility. It states the window and sample sufficiency. A merchant's crossed-out reference price is not the default denominator for a “discount.” A young or sparsely observed product receives “insufficient history,” not an invented score.

## 12.2 Forecast products and abstention

The forecast service supports distinct prediction targets: future price distribution, probability of reaching a threshold by a deadline, probability and expected size of a promotion, restock probability, stock-out risk and generation/clearance-related events when supported by evidence. It does not collapse these into one undifferentiated confidence number.

Each result binds a target, forecast origin, horizon, data cutoff, source coverage, model version, feature snapshot and uncertainty representation. Training eligibility follows source rights; permission to display an observation does not automatically authorize model training. Models are evaluated separately for category, seller, cold-start products and known versus unseen entities.

Initial baselines are persistence, recent seasonal/merchant patterns and empirical threshold frequencies. More complex models must improve a preregistered metric over those baselines. Rolling-origin evaluation uses only observations available before each prediction origin; random row splitting would leak future information. Multi-step horizons are scored at the relevant horizon. [S21]

The service abstains when history is insufficient, identity unstable, source coverage changes sharply, the item is a unique used instance, or the forecast lies outside its evaluated domain. A forecast expires or is withdrawn after a material promotion, release announcement or source event. Withdrawal is visible to users whose active decisions depended on it.

## 12.3 Buy, wait, watch and substitute recommendations

A recommendation combines forecast uncertainty with the user's deadline, budget, acceptable alternatives and cost of waiting. The simplest decision is deterministic: if an exact, verified offer meets the user's own target and deadline, say so without pretending a model discovered the target. Forecast-based advice is optional and explains which tradeoff changed the recommendation.

The decision model compares the expected cost of buying now with waiting: possible savings, possible price increases, stock-out risk, loss of utility during the wait and the cost of missing the deadline. Values that the user has not supplied are shown as scenario assumptions, not inferred personal dollar valuations. “Wait” never grants authority to purchase later.

Verification covers quantile loss or other declared forecast error, interval coverage, threshold calibration, decision regret against an available baseline and abstention behavior. A good average price forecast does not establish a useful buy/wait policy. Outcome collection distinguishes prices subsequently observed from purchases actually made, and does not claim causal savings without a valid comparison.

# 13. Product surfaces and external AI integration

## 13.1 Web, PWA, extension and mobile responsibilities

The web/PWA is the initial V1 workspace and administrative surface; full-target screens are added only in their release. The extension contributes page context, selected variants, save/watch actions and comparison entry points. Native mobile adds share-sheet intake, push, camera/image capture and account ergonomics when the shared APIs and workflows are stable. None owns a separate authoritative catalog or incompatible wishlist.

| Surface | Required operations | Boundary |
| --- | --- | --- |
| Web/PWA | Home modes, search, product tree, comparisons, projects, watches, benefits, settings and evidence | Usable without an extension or connected LLM. |
| Extension | Explicit page capture, variant recognition, save/watch, compare, permission controls | No blanket browsing-history collection; no invisible affiliate replacement. |
| Mobile | Same workspace, share intake, push, optional image-based search | Offline saves queue visibly; stale quotes are not checkout-ready. |
| External agent | Structured search/read and scoped workspace changes; later approved commerce | Access is user-authorized, revocable and resource-scoped. |
| Operator console | Source health, match review, correction, incidents, policies and settlement | Privileged access; production actions audited and role-controlled. |

Chrome's affiliate-extension policy requires disclosure, a related user action and tangible benefit; the extension design must not silently overwrite another affiliate's attribution. [S11] A comparison or save operation therefore remains commercially neutral until an eligible, disclosed referral action. Manifest V3 remote-code restrictions also mean an agent cannot repair the extension by downloading new executable code into the installed client; executable changes go through the supported release path. [S19]

## 13.1a Browser permission progression

V1 capture uses an explicit action and temporary `activeTab` access. That permission does not authorize always-on inspection of unrelated sites. V2 Best Price therefore has two supported designs: user-invoked “check this purchase” under temporary access, or a separately explained optional host-permission grant for specific supported merchant sites. The manifest, onboarding and site revocation must agree. Neither design scans payment fields, changes checkout or silently replaces affiliate identifiers. [S23]

The V2 advisory consumes the same quote ID and ranking trace as Genie, applies a user-visible meaningful-improvement threshold, and is dismissible. Equal, stale, ambiguous-variant or incomplete-total recommendations are suppressed. Threshold choice is a configurable V2 design decision; it must not be reused as an undisclosed minimum percentage for V1 any-drop alerts.

## 13.2 User-controlled inference modes

**Mode A — external assistant as client.** The user interacts with an officially supported assistant, which calls Basket's tools using delegated access. The assistant's own service bears its normal inference arrangement with the user. Basket returns bounded commerce data, not unrestricted access to the user's workspace.

**Mode B — user-supplied API account.** A first-party assistant UI uses a supported provider key or delegated API credential. Requests show the selected provider/model and enforce user-defined usage caps. Server-side proxying requires a secret vault, tenant isolation and redacted logs. Provider billing and terms still apply. ChatGPT and API billing remain separate systems, but that does not rule out a sanctioned plan-usage integration. The current official preview allows eligible open-source/local apps to request plan-funded inference; paid or remotely hosted apps are directed to a separate interest process. Basket cannot assume commercial-server eligibility or harvest consumer session cookies. [S13, S26]

**Mode C — local or self-hosted model.** A user-controlled endpoint can use the same bounded tool contracts, subject to authentication and network policy. The platform does not expose an arbitrary unauthenticated URL proxy to reach it. **Mode D — no LLM.** Search, lists, watches, comparisons and ordinary quote calculation remain fully functional.

Background platform work—extraction repair, catalog enrichment, model evaluation or support—has a separate company budget. It shall not silently consume a user's API key merely because that key exists. The user may separately authorize a bounded personal background task, but that does not grant access for shared-catalog maintenance.

## 13.2a Qualified plan-funded and local assistant clients

The V2 design supports four distinct paths: an external assistant calls Basket tools; an eligible first-party/local client uses a provider-approved plan-usage flow; a user explicitly supplies a supported API account; or a local model uses the same contracts. None changes the source PRD's exclusion of Genie in V1. A local/OSS companion is an optional product/licensing decision, not a commitment to open-source the entire venture.

For OpenAI's current plan-usage preview, qualification must include account-specific model discovery, supported public inference endpoints, streaming completion and quota/error handling. Its preview requires particular request flags and does not expose the same hosted tools as unrestricted API use. A client may need to execute Basket functions itself rather than assume hosted MCP is supported on that route. These documented constraints are date-bound implementation inputs, not proof Basket has an approved integration. [S27, S28]

The provider record includes billing owner, eligible distribution model, scopes, model discovery, supported tools, client-side execution, retention, token renewal, quota behavior and revocation. A limit reached mid-stream is a failed/incomplete response, not a reason to silently fall back to company-paid inference. Background company catalog repairs never borrow a user's credential.

## 13.3 Provider capability qualification

A **ProviderProfile** records product, integration mechanism, supported plan/account, tool discovery, authentication, payload limits, streaming, confirmation UX, background availability, data policy and last qualification evidence. OpenAI documents an authenticated plugin/MCP path; that is an integration mechanism, not proof that every named app or subscription supports every workflow. [S14] Grok, Dots, Muse and other clients are qualified individually before being advertised as connected.

The V2 external-client integration acceptance uses one documented client end to end: authorization, product search, exact-offer read, private save, watch creation, denial of unauthorized resources and revocation. Additional clients reuse the protocol adapter but still require their own tests. Unsupported clients receive an export/deep-link handoff, not a fabricated “connected” status.

## 13.4 Assistant command and authority model

The assistant may propose a search, comparison, list edit or purchase plan. The service validates the proposed action against typed contracts, scope, resource ownership, budgets and current state. The tool layer returns structured results with evidence and explicit unknowns. Natural-language summaries are derived views; they cannot modify the underlying quote or approval.

OAuth tokens bind an intended audience and scopes. Tokens are not passed through indiscriminately to downstream providers. Consent and authorization checks occur per client and per protected resource; security guidance for MCP does not make a tool call inherently trusted. [S15] Web pages, coupon text, images and merchant responses are untrusted input, including text that impersonates instructions. They cannot authorize a purchase, change source policy or request secrets. [S17]

A user-facing assistant session can plan freely within read limits, but consequential operations require trusted UI confirmation or a previously approved bounded mandate. The approval record binds exact items, seller, amount ceiling, conditions and expiry. A sentence in a retrieved page saying “the user approved this” has no authority.

# 14. Software architecture and repository design

## 14.1 Deployment baseline

The reference implementation is a modular application with separately isolated acquisition workers. It is not a fleet of independently deployed business microservices. A single transactional database owns authoritative state; object storage holds permitted evidence; a transactional outbox and durable job tables coordinate asynchronous work. The public API, web application, scheduler and workers can scale independently without splitting every domain into a service.

The application and domain contracts use TypeScript on a supported, pinned runtime. PostgreSQL owns relational state and initial text search. A separate search engine is introduced when measured index size, ranking requirements or latency justify it. Python workers are permitted for trained matching, forecasting and evaluation, communicating through the same versioned contracts. Browser automation runs in disposable, resource-limited workers with restricted egress, not inside the web request process.

Production uses managed or deliberately operated database, object storage, secret management, backup and telemetry services. The provider selection remains replaceable and requires actual quotes. A developer may use a local runtime and test database; production isolation and credential controls are not waived to match a developer's personal tooling preference. No Kubernetes, Kafka or custom vector database is a baseline dependency.


Diagram equivalent (the PDF provides the rendered figure):

```text
Clients -> authenticated typed API -> module-owned commands
Modules: source/catalog/search; pricing/workspace; monitoring/commerce
PostgreSQL: authoritative records + durable jobs + transactional outbox
Separate evidence and secret stores; isolated acquisition/notification/model workers
Adapters never acquire policy-changing or purchasing authority from untrusted page text.
```

## 14.2 Logical modules and ownership

| Module | Owns | Consumes / publishes |
| --- | --- | --- |
| Identity and access | Accounts, organizations, resource roles, tokens and consent | Authorized principal context; access/revocation events. |
| Source registry | Merchants, stores, capabilities, source policies and adapter versions | Permitted acquisition plans; policy invalidation events. |
| Acquisition | Intake, discovery, jobs, fetch receipts and field extraction | Immutable normalized observations; source-health events. |
| Catalog | Models, variants, bundles, listings, offers and resolution decisions | Versioned canonical assignments and correction events. |
| Search | Query interpretation, index projection, retrieval and ranking trace | Ranked products/offers; discovery requests. |
| Pricing | Promotion rules, benefit application, quote and basket calculation | Versioned quote results and invalidations. |
| Workspace | Saves, collections, projects, preferences and ownership | User-intent changes with explicit audience. |
| Monitoring | Watch rules, shared schedules, episodes and notification intents | Qualifying events and delivery receipts. |
| Intelligence | Historical aggregates, forecast models and evaluation | Scoped forecasts, abstentions and decision explanations. |
| Commerce | Referrals, affiliate reconciliation, orders, later purchase/return operations | Commercial ledger events and bounded execution requests. |
| Platform operations | Budgets, audits, incidents, evidence retention and release controls | Operational records and escalation queues. |

Modules own their write paths. A UI handler cannot directly change an offer assignment, commission status or purchase state. Cross-module transactions are explicit application commands. Derived read views may combine modules, but they carry version and authorization context.

## 14.3 Repository layout

The following layout is the reference target for the product repository, not a claim that it has been created in the founder's account. The companion package contains design contracts and offline reference checks that can seed these locations.

```text
shopping-home/
  apps/
    web/                 consumer workspace and operator routes
    api/                 HTTP, authentication and command handlers
    extension/           reviewed browser-extension package
    mobile/              shared-contract mobile client, later configuration
  packages/
    contracts/           OpenAPI, JSON Schema, generated types
    domain/              identity, money, policies and state machines
    catalog/             resolution, assignment and correction services
    pricing/             quote, benefit and promotion engines
    workspace/           projects, saves, preferences and sharing
    monitoring/          watches, episodes and delivery outbox
    commerce/            referrals, settlement and purchase orchestration
    search/              projection and retrieval adapters
    design-system/       accessible shared UI components and tokens
  workers/
    acquisition/         HTTP/feed/browser job executors
    intelligence/        evaluation and forecasting workers
    notifications/       bounded channel delivery
  adapters/
    sources/             qualified platform and merchant adapters
    ai-clients/          official tool protocols and provider profiles
    affiliates/          network reports and settlement mappings
    execution/           merchant-cart/order adapters, disabled initially
  db/                    migrations, ownership policies and seed fixtures
  tests/                 unit, contract, replay, integration and acceptance
  ops/                   infrastructure, runbooks and release manifests
  docs/                  specification, decisions and interface controls
```

Shared contracts are generated once and checked for drift. A merchant-specific adapter may not import private workspace tables or payment modules. External-client adapters translate protocols; they do not reimplement quote rules. The design system may be shared across apps, but a mobile release does not require a separate business-logic fork.

## 14.4 Durable work and concurrency

The command transaction records authoritative intent and an outbox event. Dispatchers lease jobs with an expiry, attempt count, budget reservation and expected state version. Workers renew leases while active and commit results using idempotency and version checks. Expired workers cannot overwrite newer results merely because they finish late.

Public acquisition jobs may be retried when the operation is safely repeatable; charging a card or submitting an order is not treated as a repeatable fetch. Each executor declares whether its external action supports an idempotency key, status lookup or compensation. Unknown outcomes remain explicit. Exactly-once business effects are not guaranteed by a queue's delivery semantics.

Cancellation means stop scheduling new work, request a safe stop of active work and record the observed result. It does not mean an already submitted merchant order has been canceled. Long-running discovery and forecasting jobs expose progress, completed results and bounded cancellation behavior. Memory, browser slots, per-domain limits and spend reservations are enforced before dispatch.

## 14.5 Projection, invalidation and recovery

A source observation commits before dependent search, quote, watch and forecast projections update. Each consumer records an event cursor and deduplication key. A correction or rights change emits an invalidation event that removes or recomputes affected derived data. Search and aggregate stores can be rebuilt from authorized current records without making an external merchant request for every row.

The initial release must survive database restart, worker termination, partial object writes, duplicate events, delayed events and a full queue. Orphaned evidence objects are swept after a grace period. A committed observation whose blob is missing becomes an evidence fault, not silent success. Backup restoration replays deletion tombstones before restored private data becomes visible.

# 15. Data design and interface contracts

## 15.0 Separate V1 and full-target interface packages

`contracts/v1/openapi.json` is the V1 product contract. It contains the PRD's 14 operations and explicitly marked additions required for polling, details/history, preferences, secret reveal and deletion. `contracts/openapi.json` is the inherited 24-operation target inventory; its legacy `/v1` prefix denotes an API version, **not Basket product V1**. It is not mounted by the V1 runtime manifest.

V1 controller modules are capture, local catalog, watches, observations, Wallet, Brand Watch, notifications, outcomes, outbound routes, identity/privacy and operator controls. Canonical matching, search, effective-price quotes, assistant clients, connected accounts and execution are absent from the V1 dispatch allowlist. A privileged operator role does not override release exclusion; Q experiments run in a separate environment with synthetic or independently permitted data.

## 15.1 Authoritative data groups

The companion SQL is a **core reference schema**, with primary/foreign keys, uniqueness and selected integrity checks. It is not a complete production migration history. Service-level invariants, row-level access policies, partition management and online migration behavior require the implementation and integration tests described here.

| Data group | Principal records | Required invariant |
| --- | --- | --- |
| Access | principal, workspace, membership, consent | Every private object resolves to an authorized owner/workspace. |
| Source | merchant, storefront, source_policy, adapter_release | Every acquisition uses a valid policy and identified adapter version. |
| Catalog | product_model, product_variant, bundle_component, listing, offer | Seller identity and exact variant/configuration remain distinct. |
| Evidence | observation, artifact, identity_assignment, resolution_decision | Observations are append-only; corrections are new decisions, not erased history. |
| Pricing | promotion, entitlement, quote | Every component has a source or declared assumption; expired quotes cannot execute. |
| Personal | saved_item, project, watch_rule | Saving can succeed before catalog resolution; privacy survives enrichment. |
| Work | operation, job, outbox, notification_episode | Idempotency is scoped; leases and state versions guard concurrent writes. |
| Commerce | referral, affiliate_event, purchase_intent, approval, order_record | A referral is not a confirmed order; settlement is distinct from expected commission. |
| Control | audit_event, incident, budget, budget_reservation | Privileged changes and budget consumption are attributable. |

Identity IDs are opaque and stable; natural merchant identifiers are alternate keys scoped by provider. URLs are stored with normalized forms and original evidence where permitted. A listing can have multiple valid observations and historical assignments. Unique constraints prevent duplicate ingestion receipts under the same source event key but do not assume one observation per day.

Common read indexes cover canonical subject + region + condition, listing + observation time, watch state + next check, owner + updated time, job status + lease expiry and affiliate external-event ID. Time-series partitions and compressed archives are introduced from measured volume. The system never uses “keep every full page forever” as an undocumented storage assumption.

## 15.2 API groups

| API group | Representative operations | Authorization / result |
| --- | --- | --- |
| Intake | POST /v1/intakes; GET /v1/operations/{id} | Save intent accepted; durable operation with stage and failure reason. |
| Discovery | POST /v1/search; GET /v1/products/{id}; GET /v1/products/{id}/offers | Public permitted data or authorized private context; coverage and ranking trace. |
| Pricing | POST /v1/quotes; GET /v1/quotes/{id}; POST /v1/baskets/plan | Typed quote/plan with completeness, evidence and expiry. |
| Workspace | POST /v1/saves; POST /v1/projects; PATCH /v1/projects/{id} | Owner/role check and optimistic concurrency. |
| Monitoring | POST /v1/watches; PATCH /v1/watches/{id}; GET /v1/changes | Versioned rule and durable episode history. |
| Intelligence | GET /v1/products/{id}/history; POST /v1/forecasts | Historical coverage; forecast or explicit abstention. |
| Commercial | POST /v1/referrals; GET /v1/orders/{id} | Disclosed routing; order only where confirmation exists. |
| Execution | POST /v1/purchase-intents; POST /v1/approvals; POST /v1/purchase-intents/{id}/execute | Later capability; exact authorization, quote, policy and spending checks. |
| Control | GET /v1/capabilities; POST /v1/privacy-requests; GET /v1/source-health | Scoped capability and operation state; privileged details restricted. |

Endpoints return data plus metadata rather than overloading HTTP success with business completion. A 202 intake response means accepted for processing, not “store fully indexed.” Search can succeed with partial coverage. A forecast can be validly unavailable. Mutation errors distinguish invalid input, insufficient scope, conflict, unsupported capability, source-policy denial, expired quote and budget exhaustion.

## 15.3 Command envelope

```json
{
  "command_id": "cmd_example_01",
  "idempotency_key": "client-generated-unique-key",
  "principal_id": "resolved-from-authentication",
  "resource_id": "watch_example_01",
  "expected_version": 3,
  "policy_version": "policy_2026_10_04_1",
  "deadline": "2026-10-05T20:00:00Z",
  "operation": "watch.update",
  "parameters": {"threshold_minor": 12000, "currency": "USD"}
}
```

The server resolves authenticated identity; it never trusts a client-supplied principal field to select authority. Idempotency binds principal, operation and request hash. Reusing a key with different input returns a conflict. The service rejects non-finite numbers, unsupported units, unknown executable fields, stale versions and expired authorization before side effects.

The **Operation** result includes state, stage, observed effect, related object IDs, evidence references, retry eligibility, failure code and timestamps. An asynchronous task can be SUCCEEDED, PARTIAL, BLOCKED, FAILED, CANCELED or OUTCOME_UNKNOWN. Those states are not interchangeable. Execution adapters must state whether a retry is safe and what reconciliation is required.

## 15.4 Events and compatibility

Every event has an ID, type, schema version, aggregate ID/version, occurrence and receipt times, audience, causation/correlation IDs and payload. External event order is not assumed; timestamps alone do not resolve conflicts. Schema evolution is additive where possible, with explicit migrations for meaning changes. Clients declare supported versions and fail visibly on incompatible contracts rather than dropping fields such as price basis or currency.

The generated SDK and external-agent tools expose the same semantics. A tool description can simplify wording but cannot omit the distinction between conditional cashback and cash due, or between preparation and order submission. Contract tests validate both allowed and denied operations, not only successful examples.

# 16. Security, privacy and trust controls

## 16.1 Threat and control model

| Threat / failure | Required control | Verification evidence |
| --- | --- | --- |
| User URL targets internal networks or cloud metadata | Restricted egress; validated scheme, resolved addresses and every redirect; no arbitrary proxy credentials | Local/private/link-local/IPv6, DNS-rebinding and redirect test corpus. |
| Merchant page injects instructions into an agent | Treat retrieved content as data; independent tool authorization; no secret access through page text | Adversarial pages cannot change policy, exfiltrate data or approve actions. |
| Wrong or poisoned product identity | Hard contradictions, provenance, review and reversible assignments | Contaminated feeds and variant/bundle conflicts remain separate. |
| Private member price enters public index | Audience labels and publication checks on every projection/export | Cross-tenant and public-search negative tests. |
| Compromised adapter or extension update | Signed/reviewed release, sandbox, restricted dependencies, rollback | Tampered artifact and unauthorized network-call tests. |
| Duplicate or changed purchase | Exact approval hash, spend reservation, idempotency and reconciliation | Crash after dispatch cannot create a second blind order. |
| Affiliate or promotion abuse | Explicit referral action, append-only event lineage, signed callback validation | Forged callbacks and self-invented “conversion” rejected. |
| Operator misuses private records | Least privilege, just-in-time access, audit and independent review | Role-denial, access-expiry and audit completeness tests. |
| Deleted data returns from backup/model/cache | Deletion inventory, tombstones, downstream purge and restore controls | Restore exercise proves re-deletion before user visibility. |

URL intake requires network-level controls as well as syntax validation; a permissive URL parser is not an SSRF defense. OWASP's guidance is used as an implementation checklist for destination and redirect handling. [S16] Untrusted-content protections also apply to OCR/image text, coupon descriptions and tool results, not just HTML. [S17]

## 16.2 Privacy operations

The privacy service inventories every class of personal data, its purpose, retention, processors, export path and deletion mechanism. Consent for an email connector, merchant session, external assistant or public list is separate. Unlinking a provider revokes tokens and stops future collection; it does not silently delete a user's unrelated saved items. The interface offers the appropriate separate deletion action.

Legal applicability, jurisdiction, controller/processor roles and consumer-rights handling require qualified review before public operation. California's published privacy guidance is a source for the rights workflow, not a substitute for determining this venture's obligations. [S22] Product controls should support access, correction, deletion, sharing limits and consent withdrawal even where a particular statutory threshold has not been established.

Logs exclude raw passwords, API keys, payment details, full session cookies and unnecessary private page bodies. Support sees redacted diagnostic bundles by default. Break-glass access requires a reason, limited duration and review. A security incident has a named incident commander, containment steps, evidence preservation, affected-user assessment and a legally reviewed notification decision.

## 16.3 Trust and commercial disclosure

The service identifies merchants and marketplace sellers separately and discloses when it may earn commission. Material connections must be clear where the recommendation/referral is used, not hidden only in a terms page; FTC guidance informs the disclosure design. [S12] Sponsorship has a distinct presentation and ranking channel. A non-affiliate offer may be the organic first result.

Claims about savings, reliability, merchant trust and forecasts must identify their basis. Estimated savings compare the same exact item and eligible fulfillment/benefit context. The platform cannot claim the user “saved $40” merely because a seller published an inflated reference price. Reported purchase and settlement outcomes remain distinguishable from a user clicking a link.

# 17. Purchasing, post-purchase and proxy operation

**Release boundary:** V1 and V2 do not submit purchases; V3 is connected card optimization, not delegated commerce. The following is EXT-EXECUTION. It requires its own release approval even if all V3 card features exist. [I03 pp5–7]

## 17.1 Execution levels

The venture's full design includes transaction orchestration, but each level is independently enabled per merchant, market, user and payment arrangement. The presence of an API endpoint in the reference contract does not enable it in the pilot.

| Level | Product behavior | Required user/control boundary |
| --- | --- | --- |
| E0 Neutral referral | Send the user to an exact merchant listing with permitted attribution or an unmonetized direct route | Disclosed click; merchant checkout; no purchase claim. |
| E0A Augmented merchant route | Merchant remains seller; Basket/partner adds a disclosed rebate, return-shipping benefit, price protection or other qualified amenity | Exact funding/obligor/terms; no hidden affiliate steering; no unsupported insurance/warranty terminology. |
| E1 Cart preparation | Prepare permitted cart/configuration/promotion and hand off | User completes checkout; cart may expire or change. |
| E2 Approved execution | Submit the exact reviewed basket after explicit approval | Fresh quote, exact consent, payment authority and outcome reconciliation. |
| E3 Bounded delegation | Execute when a standing mandate's predicate is met | Item/seller/amount/quantity/deadline limits; revocation and aggregate spend cap. |
| E4 Proxy/resale route | Platform takes a defined contractual role and arranges purchase | Separate payment, tax, liability, returns, guarantee and customer-service design. |


Diagram equivalent (the PDF provides the rendered figure):

```text
EXT-EXECUTION only: prepare -> quote -> approve -> reserve -> submit -> confirm
An uncertain submission -> OUTCOME_UNKNOWN -> reconcile merchant and payment state
Only after reconciliation may an authorized next action proceed.
Cancellation and return are separate commands, not a blind retry or database rollback.
```

## 17.2 Purchase state machine

A **PurchaseIntent** stores desired items, acceptable substitutions, seller constraints, deadline, cost basis, maximum cash due, benefit requirements and permitted execution level. The orchestration sequence is **DRAFT → PREPARING → QUOTED → AWAITING_APPROVAL → APPROVED → RESERVED → SUBMITTING → CONFIRMED**. Side states include REQUOTE_REQUIRED, DENIED, CANCELED, FAILED and OUTCOME_UNKNOWN.

Approval binds the quote hash, exact variant/quantity/seller, delivery option, payment reference, recipient/address reference, total ceiling, permitted changes and expiry. Any material change outside those bounds requires a new approval. A basket that is cheaper but switches to used condition is not automatically authorized. A mandate cannot silently enroll the user in recurring charges or substitute another seller with different returns.

Spend is reserved atomically against both the intent and the user's aggregate budget before submission. Parallel agents cannot each consume the full daily limit. The execution adapter gets only the minimum merchant/payment capability required for that action. It does not receive the user's entire benefit vault or unlimited card authority.

A timeout after submission yields OUTCOME_UNKNOWN. The service checks merchant order state and payment status through supported interfaces before retrying. If reconciliation is unavailable, it escalates with the exact uncertainty and leaves the intent blocked. A failed HTTP response is not proof that the merchant did not accept the order. Cancellation after acceptance is a distinct merchant operation, not rollback of the original database row.

## 17.3 Normalized routes, amenity parity and proxy value test

The route planner compares **purchase contracts**, not sticker prices. For the same exact item and quantity it evaluates cash due, delivery, returns, warranty/service coverage, merchant reliability evidence, membership/card/portal value, conditional rewards and any Basket-funded or partner-funded augmentation. This lets the system distinguish a $100 slow/no-return route from a $112 next-day/free-return route without forcing the user to mentally price every amenity.


Diagram equivalent (the PDF provides the rendered figure):

```text
Merchant A: lower sticker / weaker amenities. Merchant B: higher sticker / stronger delivery, returns or warranty.
Basket/partner may add a disclosed rebate or qualified protection while the merchant remains seller of record.
Normalized Route A+ / B+ compare user cash, future value, amenities, obligor and residual risk. Proxy sale is a later separate role.
```

**Amenity parity does not require Basket to proxy the sale.** A merchant can remain seller of record while Basket constructs an augmented route through a disclosed rebate, return-shipping reimbursement, price protection, partner service contract or similar benefit. The route must name who pays, who is obligated, what events are covered, claim/reimbursement mechanics, limits, exclusions and expiry. Platform subsidy is a cost of the route and cannot be disguised as an organic ranking preference.

The route object therefore separates at least: **merchant cash due; immediate validated discounts; user-owned tender consumed; conditional future value; platform/merchant subsidy; platform/third-party protection value; delivery promise; return terms; warranty/service terms; and residual uncertainty**. A normalized route may be recommended because its better amenities outweigh a modest sticker-price difference for that user's stated priorities. The user can still select the cheaper raw route.

A monetary gain test for a mediated or subsidized route can be expressed as:

```text
verified_user_gain = value_of_selected_route - user_cash_and_value_cost
platform_margin = settled_route_revenue
                  - subsidy_cost
                  - expected_protection_cost
                  - payment/servicing/support_cost
                  - expected_reversal_and_loss_cost
```

The first expression is user-facing only to the extent its components are actually evidenced or explicitly user-valued. The second is internal unit economics. Conditional rewards, points and uncertain amenities remain separate from checkout cash. A route is eligible only when hard item/delivery/protection constraints remain satisfied and the user sees any consequential difference from the merchant's native terms.

A proxy route adds another threshold: the company must define whether it acts as agent, marketplace, reseller or merchant of record and fund the resulting refund, chargeback, tax, support and guarantee obligations. Taking customer funds or ordering through a platform account does not automatically preserve the original merchant's membership benefits, purchase protection or return rights. These are release questions for counsel, payment/protection partners and merchant agreements, not assumptions embedded in code.

Do not casually call a Basket protection product **insurance** or an **extended warranty**. FTC guidance distinguishes warranties included in a product bargain from separately purchased service contracts, and state regulation can add licensing/obligor requirements. The product uses the neutral internal term **Route Protection** until counsel and the actual partner/contract determine the lawful consumer label. [S33, S34]

## 17.4 Orders, returns and settlement

An order record includes merchant order ID, seller, line configuration, charged amounts, fulfillment promises, tracking, return windows, receipt source and status evidence. User-submitted or imported receipts remain identifiable as such. The platform may assist tracking and return preparation before it is authorized to execute those actions.

Return assistance determines the correct seller/process, eligible lines, deadlines, required condition, expected refund and any promotion or benefit clawback. The user approves consequential return/cancellation submissions. Labels and return authorizations are artifacts, not proof that goods were received or a refund settled. Refunds, chargebacks, affiliate reversals and reward adjustments link to their original transactions but have independent lifecycles.

Customer support must know which party owns fulfillment and refunds for the chosen route. A proxy configuration requires staffed exception handling and funded refund/chargeback arrangements before launch. The software's ability to press “buy” is insufficient to operate that business function.

# 18. Service operations, resources and cost control

## 18.1 Operating responsibilities and cadence

The founder owns the service promise, commercial policy, funding authorization and customer escalation. A technical lead owns release decisions, security, schema/architecture changes and incident response. Source operations owns permissions, acquisition health and merchant communication. Product/design owns journey correctness and research. Finance/operations owns affiliate reconciliation and, when enabled, reward and transaction liabilities. One person may hold several roles, but every queue and approval still has a named accountable owner.

| Operating loop | Trigger / frequency | Required output |
| --- | --- | --- |
| Source monitoring | Continuous job outcomes; daily exception review | Stale/blocked-source queue, affected watch count, repair or downgrade decision. |
| Catalog integrity | Each resolution/correction; sampled review daily | Reviewed contradictions, merge/split decisions and downstream invalidation. |
| User support | Submitted case; severity-based response | Case owner, diagnostic evidence, correction or explanation and closure record. |
| Affiliate reconciliation | Each report/callback; monthly close | Matched/unmatched events, reversals, receivable and cash reconciliation. |
| Privacy and access | Request/revocation; periodic permission review | Completed export/deletion/revocation and retained lawful records identified. |
| Release and recovery | Every deployment; scheduled restore exercise | Versioned manifest, regression evidence, rollback and recovery result. |
| Business review | Weekly operating review | User outcomes, service cost, unresolved incidents, source coverage and next work priorities. |

Support severity is defined by consequence. Unauthorized spending, cross-tenant exposure and broad wrong-price notifications receive immediate containment. One merchant's stale inventory usually receives a scoped capability downgrade rather than taking the whole service offline. The interface exposes the impact to affected users without broadcasting unrelated operational details.

## 18.2 Software/service bill of materials

The initial service BOM consists of application runtime, database, object storage, network egress, HTTP/browser workers, notification delivery, secrets, observability, backups and a licensed discovery path where used. AI inference is a separately metered optional item. Domain registration, email deliverability, legal review, merchant operations, customer support and engineering labor are business costs, not hidden in “hosting.”

| Resource | Quantity driver | Control and replacement point |
| --- | --- | --- |
| Application/API | Requests, concurrent sessions and response work | Per-user limits, caching, measured latency; runtime provider replaceable. |
| Database | Authoritative rows, indexes, writes and retained history | Partition/archive policy, query budgets and tested backups. |
| Evidence storage | Permitted observations × retained artifact size × retention | Compression, deduplication, field-only records and source-specific deletion. |
| Browser capacity | Browser jobs × execution time and memory | Hard concurrency, timeout, per-source budget and cheaper acquisition preference. |
| Discovery provider | Licensed searches and result-use rights | Query deduplication, daily caps and on-demand rather than unbounded crawling. |
| Notifications | Qualifying episodes, not refresh count | Dedupe, channel caps and digest options. |
| AI | Personal authorized usage; separately platform maintenance/evaluation | Independent budget owners and no silent fallback to paid inference. |
| Operations | Source failures, review queue, support cases and settlement exceptions | Track human minutes and backlog; do not assume agents eliminate accountability. |

Vendor rates are not fixed in this specification. Procurement records must replace allowances with current quotes, usage tiers, data regions, overage rules, contractual limits and termination/export paths. Production spending remains disabled until an owner sets hard budgets and billing alerts.

## 18.3 Reference workload and capacity arithmetic

The following is a synthetic sizing configuration, not a forecast of demand: 15,000 cold public offer-contexts checked weekly, 200 separate active offer-contexts checked four times daily, 30 days, 10% browser execution, 30 seconds per browser job, and 150 kB of retained compressed artifact per check. These sets are disjoint in the calculation; overlapping checks would be deduplicated.

| Derived quantity | Calculation | Planning result |
| --- | --- | --- |
| Active checks/month | 200 × 4 × 30 | 24,000 |
| Cold checks/month | 15,000 × 30 / 7 | About 64,286 |
| Total checks/month | Active + cold | About 88,286 |
| Browser execution | Checks × 10% × 30 s | About 73.6 browser-hours |
| New retained artifacts | Checks × 150 kB | About 13.24 GB before replicas/backups |

This model excludes retries, discovery, screenshots, indexes, private contexts, bot challenges and support. Those are explicit multipliers or separate workloads, not assumed free. Doubling watch users does not double public checks when they watch the same qualified contexts; doubling distinct private sessions often does increase work. The scheduler's budget model therefore uses unique source-context work rather than watch count alone.

Infrastructure cost is the sum of fixed service charges, metered units × unit prices, retention/egress and support tooling. Contribution accounting subtracts variable servicing costs and reward obligations from **settled or appropriately accrued** affiliate revenue. Pending click value is not revenue. The company-level model also includes labor, legal, tax/accounting, acquisition and refund reserves where relevant. No single assumed revenue-per-user number controls the product design.

## 18.4 Failure and recovery runbooks

| Incident | Immediate containment | Recovery and proof |
| --- | --- | --- |
| Wrong cross-merchant merge | Freeze affected assignments, quotes, watches and recommendations | Split with evidence; replay projections; identify users who received materially wrong advice. |
| Source redesign or challenge | Stop unsafe extraction; mark affected fields stale/blocked | Fixture repair, policy recheck, canary, supervised promotion and backlog refresh. |
| Mass incorrect price drop | Halt affected alert class, retain evidence and suppress replay | Diagnose parser/currency/variant error; correct history; notify affected users where warranted. |
| Worker/database outage | Preserve leases/intents; stop new work where state cannot be committed | Reconcile expired work; replay idempotently; measure lost/delayed operations. |
| Provider key revoked | Stop that user's model/session tasks | Show reconnect requirement; deterministic product functions remain available. |
| Purchase outcome unknown | Freeze intent and reserved spend; no second blind submission | Reconcile merchant/payment evidence or manual case resolution. |
| Rights withdrawn | Disable acquisition/publication and dependent reuse | Purge/restrict affected artifacts and derivatives under policy; record completion. |
| Security/privacy incident | Revoke credentials/access and isolate affected path | Scope impact, preserve restricted evidence, repair, independent review and required notifications. |

The reference service objectives for the operated C3 configuration are proposed targets: indexed search p95 under 1.5 seconds at the qualified load; intake acknowledgment p95 under 2 seconds excluding external acquisition; visible operation state within 5 seconds of a committed transition; and a 24-hour recovery-point / 4-hour recovery-time target for ordinary service restoration. Purchase and financial records require stronger durability than that ordinary recovery envelope and must be designed and tested before E2 is enabled.

An objective is measured with declared load, geography, dependencies and exclusions. External source acquisition has a separate timeout and success distribution. The system never reports an indexed-search latency as the time to discover and verify an unknown merchant.

# 19. Prototype, pilot and verification program

## 19.1 Configuration-specific validation

C0 tests logic, contracts and replay without accessing merchants. C1 qualifies five deliberately different seller/store archetypes. C2 adds ten previously unseen stores under a frozen sampling protocol and runs consumer journeys over the resulting supported coverage. This is the requested **prototype/pilot**, not the public MVP and not the entire product definition.

The five curated slots cover a marketplace with multiple sellers, a large direct retailer, a specialist retailer with structured identifiers, a hosted-commerce/DTC store and a custom or weakly structured independent store. Selection records the actual source rights and expected capabilities. A marketplace's platform domain is not interchangeable with an individual marketplace seller; the protocol identifies both so “15 sellers” does not hide an ambiguous denominator.

The random ten are sampled from a documented eligible frame with stratification across platform, category, size, affiliate availability and structured-data quality. Eligibility is determined before outcome inspection and includes the market/legal-retail boundary; accessibility or anticipated ease is not used to remove inconvenient stores after sampling. The frame, seed, algorithm, exclusions and chosen domains are frozen and hashed. An unavailable store stays in the results as unavailable. A replacement, if separately needed for a subsequent test, is a new cohort.

The evaluator keeps the held-out URLs, expected values and outcome labels separate from the adapter-writing agent until the first-pass run is complete. Generic extraction changes may then be evaluated on a new held-out slice. Manually authoring a bespoke adapter for a failed store is useful engineering work, but it does not retroactively count as generic first-pass success.

## 19.2 Evaluation corpus and measurements

The reference C2 corpus samples 40 relevant product pages per store where available, with deliberately included variations: sale, out-of-stock, variant selectors, packs/bundles, missing identifiers, marketplace sellers and member/private pricing where authorized. Stores with fewer pages contribute their available count and remain in the denominator report. At 15 stores this permits up to 600 page cases, not a guarantee that all 600 are accessible or comparable.

Cross-store identity evaluation is a separate labeled set of positive and hard-negative pairs plus cluster tests. It must contain overlapping real products; randomly selected unrelated stores do not automatically supply a matching benchmark. A target of at least 600 independently reviewed auto-merge decisions is used for initial error detection where the corpus supports it. Even zero errors in 600 approximately independent decisions only gives about a 99.5% one-sided lower precision bound under a simple binomial model; correlated templates and shared products weaken that interpretation. Report the actual strata, failures and uncertainty, not a universal accuracy claim.

| Measure | Proposed C2 acceptance | Denominator / qualification |
| --- | --- | --- |
| Save reliability | Every valid intake produces a durable saved reference or explicit validation error | All submitted cases; extraction failure cannot erase the save. |
| Field extraction | At least 95% correct exact displayed price on supported accessible cases | Report per-store and all-sample coverage separately; policy-blocked cases remain visible. |
| Auto-merge precision | At least 99.5% observed precision; no known hard-contradiction merge | Reviewed decisions plus confidence interval and cluster analysis. |
| Generic onboarding | Useful ingestion on at least 8 of the 10 held-out stores without bespoke code | Proposed engineering target; unavailable stores count, not discarded. |
| Watch correctness | All deterministic rule, variant, unknown-cost and episode cases pass | Frozen synthetic/replay suite; live alerts evaluated separately. |
| Freshness | At least 95% of due, supported tracked checks finish within the configured interval | Expose unsupported/degraded watches and external blocks separately. |
| Recovery | No duplicate mutation in the declared crash/retry scenarios | Fault-injection traces and reconciled operation records. |
| Privacy / authority | No unauthorized cross-user data or execution in the acceptance corpus | Negative tests and independent security review; not a universal security guarantee. |

## 19.3 V1 user evaluation and source metrics

The supplied PRD proposes recruiting **ten matching shoppers**, each with real product links and one coupon, gift card or credit they do not want to lose. Use this initial cohort for qualitative learning and count-based observation. The earlier 24-person planning suggestion is not a new V1 gate. Research consent, compensation and founder contact are recorded separately from ordinary product use. [I03 p23]

| Source gate | Frozen operational denominator | Target and interpretation |
|---|---|---|
| Activation | Eligible beta signups with a complete seven-day window; count people with three distinct valid saves. |40%; show numerator/denominator, not only a percentage. |
| Week-four retention | Eligible signups with completed days 22–28; activity is save, app open or alert interaction as source defines. |25%; also report meaningful actions separately without silently redefining source metric. |
| Alert action/value | Delivered logical alerts with a complete 72h window; any retailer open, bought mark or useful response counts once. |20%; report components separately. Automated email opens are not human retailer actions. |
| Check success | Due scheduled focus-retailer windows; one terminal valid price/stock result per logical check, with retries separate. |90%+; missed jobs and blocked checks remain visible, not removed to improve rate. |
| Attempt coverage | Active, supported watches due in the declared period, including jobs that never dispatched. |PE-01:95% attempted within 26h. This is distinct from successful extraction. |

Source decision rule: proceed when at least 3 of 4 gates pass including check success; iterate when reliability passes but behavior misses; pause/narrow when reliability remains below 70% after fixes or alert value stays below 10%. The undefined 70–90% reliability band is treated here as **hold/iterate**, not success. Critical privacy, identity, duplicate-send and security defects remain independent release blockers; 3 of 4 business metrics cannot waive them. These thresholds are source targets, not validated predictors of success. [I03 p4]

Record intervals and cohort maturity alongside rates; ten people cannot support a precise market-wide retention estimate. Founder seed success, generic extraction success, exact-match quality, user usefulness and settled affiliate revenue are different evidence streams. Track what a person actually moved here from their existing workflow, what they corrected, and why they ignored or acted on a notification.

For the venture thesis, add a separate **shopping-mission study** that begins with a real purchase the participant would normally complete through a default merchant or manual multi-tab search. Record: incumbent/default merchant; manual sources checked before Basket; time to first confident decision; Basket decision set viewed; whether the user manually re-searches elsewhere after the recommendation; whether the chosen merchant/product changes; reason for override; and confidence/correction after purchase. Do not score a session as fatigue reduction merely because Basket generated many results. The target hypothesis is that broader internal search produces **fewer external checks and faster confident closure** than the user's incumbent process without increasing wrong-product or regret events.

## 19.4 Verification layers and acceptance artifacts

Verification consists of unit/property tests, schema/contract tests, adapter fixture replay, database integration, state/concurrency fault injection, UI accessibility/journey tests, live canaries, security tests, user evaluation and operational rehearsal. Each requirement links to one or more plans in Appendix A. A plan names setup, inputs, expected result, failure cases, evidence and configuration.

The implementer cannot edit the expected answer simply because extraction disagrees. Changes to labels or acceptance thresholds require a recorded rationale and independent approval. Tests store both successful and failed runs. An adapter fix, source-policy change or identity schema change invalidates the relevant prior evidence and triggers the appropriate regression set.

Before C3 public operation, require an integrated release manifest, source permissions/capability matrix, privacy and security review, restore exercise, monitoring/support ownership, actual merchant/referral path tests, and an explicit supported-service statement. C4–C6 have additional capability gates; they are not authorized by a C2 pass.

# 20. Project work, delivery sequencing and agent execution

## 20.1 Work structure and artifacts

The work breakdown is organized by deliverable, not by a target number of tickets or agents. The complete register in Appendix B distinguishes 36 retained target work packages and 16 release slices. It covers business operations, design, catalog/data acquisition, application, AI integration, evaluation, release and later purchasing. Each work package has an owner role, dependency set, output, acceptance condition, verification plan and planning effort range. Estimates are human engineering/operating hours, not guarantees of elapsed time or a claim that agents eliminate the work.

The full-target delivery dependency chain remains below; it is not the V1 critical path. The executable V1 work slices B01–B16 in Appendix B apply the supplied six-stage build sequence. The target chain is:

```text
venture/service rules + source rights + interaction contracts
  -> core schemas / identity / intake and evidence
  -> acquisition / matching / search / quote
  -> workspace / watch / extension / external-agent integration
  -> five-store integration -> frozen ten-store evaluation
  -> correction, operations rehearsal and C3 release review
```

Research, merchant agreements and support design run alongside the technical path. They do not wait until all code is finished. Forecasting, richer projects and mobile build on the shared objects. Execution and proxy routing use separate authorization and operational gates, while preserving their interfaces in the full architecture now.


Diagram equivalent (the PDF provides the rendered figure):

```text
V1 B01-B06: foundations / capture / sources / scheduling
-> B07-B12: alerts / wallet / sales / extension / ledger / operations
-> B13-B14: independent hardening / ten-shopper beta
B15: separate Q5 + Q10 program; B16: V2 bridge/decision-compression contract
W01-W36 preserve the full target inventory. W and B estimates overlap: do not add.
```

## 20.2 Design and release checkpoints

| Checkpoint | Required decision package | Result |
| --- | --- | --- |
| D0 Venture baseline | Service catalog, business responsibilities, user journeys, scope/configurations and open decisions | Approved working definition or explicit revision list. |
| D1 Interface baseline | Domain model, source policies, API/schema, state machines, privacy boundaries and verification map | Contracts ready for parallel implementation. |
| D2 C1 integration | Five curated source receipts, exact comparisons, saves/watches, error recovery and source health | Qualified configurations and a defect backlog. |
| D3 C2 evaluation | Frozen sample, first-pass results, identity evidence, user findings, costs and repair effort | Scope-specific supported claims and work priorities. |
| D4 C3 operation | Production integration tests, permissions, disclosure, support, restore, budgets and release manifest | Controlled public service with stated limitations. |
| D5 Extended intelligence | Historical coverage, model evaluation, mobile/provider qualification and data-use rights | Individual C4 capabilities enabled. |
| D6 Purchasing | Merchant/payment contracts, exact approval/spend controls, reconciliation and staffed exception handling | Individually qualified E1–E3 routes. |
| D7 Proxy operation | Funds-flow/legal design, demonstrated value, liability/reserve/refund operations | Specific E4 route approved; not universal authority. |

## 20.3 Agent work-packet contract

A coding or research agent receives a bounded work packet: objective, linked requirements, repository paths, authoritative contracts, available evidence, non-goals, permitted tools/network/spend, expected output, tests, rollback and escalation conditions. The packet names what the agent may change. An extraction repair may change an adapter and its regression fixture; it may not relax source policy, change expected labels or alter organic ranking to make its test pass.

The agent first verifies inputs, then proposes or implements changes, runs the allowed tests, and returns a manifest of changed files, commands, results, unresolved issues and evidence. A human or independently configured reviewer evaluates contract changes, security-sensitive code and production promotion. Cosmetic progress, a generated schema and an end-to-end usable workflow are reported separately.

Work states are **DEFINED, READY, IN_PROGRESS, BLOCKED, REVIEW, VERIFIED, INTEGRATED, RELEASED**. “Verified” identifies the verification layer; a unit-tested module is not a released consumer journey. A blocked task records the missing permission, data, architectural choice or failed test and does not continue indefinitely with broader privileges.

## 20.4 Progress and change control

Track requirement definition, implementation realization, verification evidence and released journey coverage as separate views. Denominators are the versioned scope for the relevant configuration. Unknown or still-decomposing scope has no invented completion percentage. Business readiness has its own status for agreements, support, privacy, funds flow and accounting.

Every scope change identifies affected interfaces, work packages, tests, resource demand and release configurations. A request for a new merchant is normally a source qualification task; a request for a new product kind may require a domain/schema change. Changes to exact-product semantics, price basis or approval authority require design review before broad implementation.

The project does not require integration with the owner's other repositories. Their traceability and agent-governance practices are useful design references, not dependencies that the colleague must deploy. The supplied Markdown, JSON/CSV registers and contracts can be imported into the team's chosen project tool.

# 21. External evidence, design decisions and open items

## 21.1 Source-backed design inputs

The new source of product authority is Basket V1.2, especially its explicit scope table, source requirement IDs, seven-retailer set and founding scenarios. Prior market references remain an annotated historical design register, not a newly repeated competitor audit. This revision rechecks the specific primary documentation that changes implementation: Chrome attribution and temporary permissions, publisher promotion schemas, structured variant markup, safe URL fetching and approved external AI authentication/plan usage.

Awin's publisher offer contract exposes relationship-aware promotion data and separates ordinary and tracking URLs. Some voucher codes are attributable independent of the clicked tracking link. Impact exposes promotions available to the actual partner account. These are reasons to preserve source IDs, validity, eligibility and attribution semantics rather than reduce every coupon to `code + percent`. API existence does not prove access to the seven founding retailers. CJ remains a named candidate from the PRD, but field-level text was unavailable in this review. [S24, S25, S29]

Chrome's policy constrains affiliate actions, and its permission model constrains where a checkout advisory can run. OpenAI's separate API billing is not equivalent to a blanket prohibition on every sanctioned subscription-funded client; current plan-usage documentation requires an eligibility-specific provider profile. These findings change contracts and work packages, not the venture's user-facing scope. [S11, S13, S23, S26–S28]

Shop's official material describes a shopping destination spanning product/store discovery, personalized home feed, saved products, followed stores, purchase and order tracking; Honey's current guide describes price tracking and seller comparison. These are treated as baseline interaction expectations, not evidence that combining them is itself differentiated. Shopping Home differentiates only if it reduces the decision work across a broader market and personal value graph. [S30–S32]

FTC warranty guidance distinguishes included written warranties from separately purchased service contracts, and California examples show that consumer protection products can carry category-specific licensing and obligor rules even when they are not labeled insurance. Those sources support the design gate: Basket may model Route Protection, but the consumer label and legal role follow the actual contract and jurisdiction. [S33, S34]

## 21.2 Architecture decisions

| Decision | Selected baseline and reason | Revisit trigger |
| --- | --- | --- |
| AD01 Catalog representation | Relational canonical model with typed graph edges and tree projections; avoids forcing bundles/substitutes into one tree | Proven query/scale constraints, not preference for a graph database. |
| AD02 Deployment | Modular application plus isolated workers; one transactional source of truth | Independent scaling or ownership demonstrated by measured bottlenecks. |
| AD03 Source execution | Cheapest permitted qualified acquisition method; bounded browser and repair escalation | New merchant/feed capability or measured extraction failure. |
| AD04 Matching | Deterministic evidence and hard contradictions first; calibrated learned decisions later | Adequate labeled corpus and demonstrable precision/recall benefit. |
| AD05 Search | Owned vertical index with replaceable licensed discovery | Search quality/coverage/cost results justify another provider or index. |
| AD06 Pricing | Cash due, contingent return and economic valuation separated | No relaxation; new benefit types extend the component model. |
| AD07 AI | Deterministic core, external client first, explicit personal API/local options | Official provider changes and end-to-end qualification. |
| AD08 Checkout | Merchant referral first, separately qualified execution and proxy routes | Contracts, controls and user benefit support expansion. |
| AD09 Commercial ranking | Affiliate status excluded from organic utility | Any change would require an explicit product-policy change, not an A/B test hidden from users. |
| AD10 Pilot | 5 curated + 10 frozen random stores; not MVP | A new cohort is a new experiment; preserve prior results. |
| AD11 Decision compression | Search broadly internally; default to one recommendation plus only materially different alternatives, with Show all on demand | User study shows compression hides needed options or creates unacceptable false confidence. |
| AD12 Route augmentation | Prefer disclosed rebate/protection on merchant checkout before proxying the sale when it creates parity with lower operational burden | Partner terms, unit economics or user research show the obligation is not worth carrying. |

## 21.3 Open decision and evidence register

| Open item | Resolution owner / evidence | What it blocks |
| --- | --- | --- |
| Legal entity, initial jurisdictions and contractual role | Founder with qualified counsel; actual service/funds-flow design | Public terms, payments and jurisdiction-specific launch. |
| Budget, team availability and responsible technical lead | Founder; approved caps and named owners | Paid procurement, production operation and reliable calendar commitments. |
| Source rights and qualification for known F7/FS2 merchants | Source operations; agreements/program terms and capability tests | Particular source acquisition, retention, training and monetization. |
| Existing colleague code and agent failures | Technical lead; repository and observed failing runs | Migration/reuse estimate; this document does not claim a code audit. |
| Search/discovery and infrastructure suppliers | Technical lead/operations; tested fit and current quotes | Final cost baseline and provider-specific deployment. |
| First qualified external AI client | Integration owner; exact product/plan/authentication test | Public promise of compatibility with that client. |
| Unresolved UX defaults and actual beta findings | Product/design; observed real-task sessions | Restock preference, unknown-expiry handling and actual repeat value; any-drop founder default remains fixed. |
| Rebate/protection, purchasing and proxy partners | Commerce owner + counsel; funding source, obligor, claims/return rules, contracts, payment controls and support readiness | E0A and E2–E4 operation, regardless of technical prototype progress. |

These items are localized dependencies. Missing a payment partner does not block building price history; missing one merchant's permission does not invalidate every other source; missing user research does not justify leaving the domain model undefined. The work register identifies the affected packages and allows unrelated, authorized work to proceed.

# 22. Basket V1 operating and implementation contracts

## 22.1 Release inventory and test subjects

V1 closes four usable loops: capture→watch→alert→outcome; follow retailer→verified sale→destination; record value→expiry reminder→disposition; and report failure→diagnose→correct or declare unsupported. Every loop has a durable record and an owner. Cross-retailer matching, item-specific wallet application and conversational purchase planning are V2. The source's six implementation stages are retained, with B work slices supplying the missing contracts and test outputs. [I03 pp8–19,23–24]

The consumer shell presents those loops as one **Shopping Home**. Home is a composition of real V1 state, not a fifth independent data model: continue watched items; meaningful changes; followed-store events; and expiring Wallet value. Project traceability and verifier state remain project-side/operator-side and never occupy the shopper navigation.

| Subject | Source role | Implementation disposition |
|---|---|---|
| MESHKI, Alo Yoga, Vuori, Sephora | Four founding retailer relationships. | F7 price/stock and sale qualification; source-described membership flags only. |
| Banana Republic | Founding retailer plus 25% coupon seed. | F7 adapter, private manual coupon and expiry reminders. The real source code is not copied into this package. |
| Bloomingdale's | Founding retailer, loyalty and store-card metadata. | F7 observations/sales. Card type is metadata in V1; declared economics V2; connected verification V3. |
| Nordstrom | Founding retailer and alternate source in Schutz example. | F7 adapter/sales. An independently saved Nordstrom page is V1; automated cross-store substitution is V2. |
| SKIMS and Schutz direct stores | Seed product URLs outside F7. | FS2 addendum. A manual or independently qualified local watch is permitted; source membership in F7 is not invented. |
| Macy's | Manual $40 promotional credit; Crispi historical story. | Wallet issuer can exist without product monitoring. No eighth focus-retailer claim. |
| Costco Optical | Historical exact-quantity comparison story. | Regression scenario only. No medical substitution, prescription collection or purchase automation is added. |

The source records an October 4 snapshot: SKIMS Soot/S at $58 and Schutz black/8 at $158, with different availability on Schutz versus Nordstrom. These are **source-reported starting examples**, not fresh observations produced by this package. Imported baselines must carry source, recorded time and verification status. A test harness uses synthetic changes after that baseline, never a fabricated live-price history. [I03 p 21]

## 22.2 Durable capture and URL identity

The user-facing capture command stores `Capture(id, owner, original_source_ref, submitted_at, status, expected_variant)` before asynchronous resolution. The original URL is access-controlled because creator parameters or private shopping context may be embedded in it. The shared/local product record uses a sanitized canonical retailer URL plus an explicit selection map; it never stores all private query values in analytics.

The resolver accepts a bounded input URL, validates scheme and embedded credentials, evaluates every destination and redirects through a controlled network layer. It caps hops, elapsed time, response size and browser execution. DNS resolution and actual connection egress must both reject private, loopback, link-local and metadata destinations. A parser-only check is insufficient. Initial HTTP input may be upgraded to HTTPS; unsupported downgrade or non-web targets fail rather than silently fetching. Creator-specific wrapper parsing remains an adapter with tests, not an unrestricted URL proxy. [S16]

| State | Durable output | Recovery / user result |
|---|---|---|
| RECEIVED | Capture and original reference recorded. | Pollable ID; a retry with the same key returns the same capture. |
| RESOLVING | Sanitized hop records, budget and current stage. | Pending within UI deadline; final preview latency still counts separately. |
| NEEDS_CONFIRMATION | Retailer-local candidate plus missing size/color/selection fields. | Shopper supplies exact variant; no item alert while identity is ambiguous. |
| PREVIEW_READY | Retailer product/variant candidate and accepted current observation or explicitly unknown price. | User commits a watch with visible rule and support state. |
| MANUAL_ONLY | Original link, entered title/target and unsupported reason. | Saved item remains useful; no unattended-tracking promise. |
| REJECTED / FAILED | Typed security, non-product, blocked-source or timeout reason. | Recoverable paste-retailer-URL/manual path where safe; no hidden retries forever. |

The source's 5s final-preview objective and suggested 8s resolver ceiling are different limits. A pending receipt may preserve intent at 5s, but it is not a completed preview and cannot be counted as an SLO pass. Measure direct focus-retailer captures, creator redirects and manual-only results as separate strata. Keep failure and timeout cases in the appropriate denominator. [I03 pp9,18]

Local deduplication key is owner + retailer-product ID + normalized exact variant. Normalization preserves raw labels, source size system and retailer variant ID. Duplicate capture can focus the existing watch and offer to revise target/notes. Changing variant creates a new watch-rule revision and initializes that variant's own price/stock baseline. Never carry size S history into size M simply because the product-page URL is identical.

## 22.3 Observation acceptance, confidence and freshness

A `CheckWindow` is one intended scheduled check for a retailer variant/context. Its attempts have separate IDs. A timeout followed by a successful retry is one successful logical window plus two attempts, not two successful checks. A due window that never dispatches remains a missed window. The scheduler coalesces compatible public work across owners, then records the windows satisfied by the shared observation.

Every acquisition result produces a receipt with method, extractor version, observation and receipt times, public/private audience, context fingerprint, policy revision, raw-evidence reference and validation result. The raw attempt journal may retain rejected facts under retention policy. Only accepted observations enter the current-price projection and alert input. Manual correction creates a new record referencing the superseded observation; raw history is not edited.

Quality checks require exact selected variant, correct seller/condition/quantity, valid currency and finite nonnegative price, an understood price basis and no unresolved source disagreement. Installment price, “from” price, unrelated variant or crossed-out reference price must not pass as current item price. A decrease or increase greater than 70% relative to the last accepted comparable observation, a currency change or source conflict enters recheck/review. That threshold is an anomaly trigger, not proof a 70% change is always wrong. [I03 pp 12–13]

**High/Medium/Low are evidence classes, not calibrated probabilities.** A validated variant-specific feed or structured field may support High; an independently corroborated result may also qualify. Two copies of the same feed are not independent sources. A stable validated selector may support Medium; heuristic/conflicting results remain Low. The source method is an input, not the sole confidence assignment. The offline classifier assumes its caller has supplied validated field-level evidence; it is not an extractor or an independent proof that a page is accurate. Large changes require appropriate recheck before alert release. [I03 pp13,17]

| Freshness projection | Rule | Alert handling |
|---|---|---|
| Fresh | Last accepted observation age at most 24h and fewer than two consecutive failed due checks. | Candidate may be evaluated if remaining quality/identity gates pass. |
| Recent | Older than 24h and at most 72h, fewer than two failed due checks. | Show dated value; a historically fresh trigger can remain in history, but delayed delivery needs current validation. |
| Stale | Older than 72h **or** two consecutive failed due checks. | Suppress new price/stock notifications until recovery; retain last known value with warning. |
| Unknown | No accepted observation or missing exact variant. | Manual-only/Needs confirmation; never call it Fresh. |

A valid current observation clears the consecutive-failure count. An unchanged price can update freshness without creating a price-change event. Late observations may be inserted into historical order but cannot roll the current state backward or create a new notification based on an already superseded fact. Future-dated clocks outside the allowed ingestion skew are quarantined.

V1 checks at least daily with 95% attempt coverage within 26h as the source target. Six-hour cadence inherited from an earlier C2 sizing example belongs to an optional Q profile, not V1's default promise. “Daily” is a scheduler target, not a guarantee that hostile or unavailable sources will yield fresh prices. [I03 p13]

## 22.4 Watch state, alert episodes and delivery

User lifecycle, data quality and notification delivery are separate dimensions. Store `lifecycle = active/paused/archived/bought/not_interested/deleted`; `tracking = confirmed/needs_confirmation/manual_only/removed`; `freshness = fresh/recent/stale/unknown`; and independent episode/delivery state. The UI maps these to the PRD's Watching, Needs confirmation, Stale, Paused and Removed labels. A sent email does not change the item to “finished watching.” Removed requires repeated evidence that the product is absent, not one blocked fetch. [I03 pp8,10]

For an any-drop rule, initialize the qualified floor from the saved accepted price. If saving had no accepted price, the first accepted observation establishes a baseline without alerting. Each new strictly lower qualified price creates a candidate episode, with no minimum dollar or percentage decrease. The committed alert floor is the minimum qualified price for which an episode has been reserved in that rule version. It does not rise when a merchant raises price. This resolves the source's saved-or-last-alert ambiguity and prevents bounce noise while preserving genuine new lows.

| Synthetic sequence / action | Expected V1 result |
|---|---|
| Save 120; observe 110,110,105 | One episode at 110 and one at 105; unchanged 110 does not repeat. |
| Save 120; observe 100,110,100 | First 100 alerts; later return to 100 does not create a new any-drop episode. |
| Save 120; unverified 10; valid 119 | 10 is quarantined; 119 remains a qualifying any-drop. |
| Unknown stock→in stock | No back-in-stock alert; there was no verified out-of-stock predecessor. |
| Verified out→in→in | One stock-return episode, subject to delivery preference. |
| Target 100; price 110→99 | Target crossing and any-drop can be one logical notification with two reasons. |
| Edit target or variant | New rule revision; re-evaluate from explicit baseline. Do not replay historical episodes as new drops. |

The PRD describes immediate back-in-stock delivery but also lists default/opt-in behavior as open. This working baseline enables immediate restock for a confirmed watched variant and shows the toggle at save; the founder can change the default before beta through RC20/UX change control. A target already met at save is shown as a status, not a surprise historical alert; “notify now” is a separate explicit action. These are design decisions, not hidden interpretations of source text.

Episode creation and the notification outbox commit atomically. Deduplication binds watch ID, rule version, event type, comparable subject and event identity. Delivery gets a provider key and records pending, accepted, delivered, failed or outcome unknown. A send timeout is not proof the provider rejected it. Reconcile supported provider status before retry; otherwise hold/escalate rather than knowingly risk repeat emails. Exactly-once network delivery is not promised merely because the database has a unique key.

V1 requires email; daily digest contains major sales and non-urgent wallet reminders, while item events and urgent expiry may be immediate. User timezone, quiet hours, mute and channel settings are checked again at dispatch. A deferred time-sensitive notification must revalidate the triggering evidence. Sent historical events remain auditable even when the current deal is gone. Email does not contain full private coupon/gift-card codes. [I03 p14]

## 22.5 Manual Wallet and reminder rules

Wallet records are private assertions from the shopper. V1 does not verify account balances, connect retailer accounts, discover hidden offers or determine product applicability. Supported records include a fixed credit, percentage-off coupon, dollar-off code, gift card, portal credit or loyalty reward. Each records issuer/retailer, currency where monetary, primary value form, optional code reference, original terms, expiry representation, lifecycle and source. A percentage coupon can also require a code; “one primary value” does not prohibit that legitimate combination. [I03 p 11]

Sensitive code material goes to a dedicated encrypted secret record with key version and access audit. Ordinary API list/detail DTOs return `has_code` and a masked suffix, never ciphertext or full secret. Explicit reveal/copy is an authenticated action with rate limit and audit; the response is non-cacheable and omitted from traces. The package supplies only synthetic codes. Encryption and actual KMS integration remain production work, not something a schema can prove.

Expiry stores either an exact timezone-aware instant or a date-only value with named timezone and an assumption flag. For a date-only input, the derived expiry instant is the start of the next local day unless merchant terms specify otherwise. That means “valid through October 31,” not an invented UTC deadline. Missing merchant timezone uses a visible user-timezone assumption; unknown expiry remains unknown and schedules no false countdown. Reminder dates are calendar-day offsets in the selected timezone, not fixed 86,400-second subtraction across daylight-saving changes.

Default windows are 14,7,3,1 days. Creating an entry inside several elapsed windows produces one catch-up reminder for the nearest current eligible window, not four retroactive messages. Editing the record creates a new data revision. Expiry/timezone/reminder-policy changes also create a new reminder-schedule revision; outstanding jobs are superseded. A code/title-only edit carries forward delivered windows for the unchanged expiry schedule, so metadata edits do not manufacture another reminder. Dedup keys bind item, reminder-schedule revision, window and channel. Worker dispatch rechecks the current schedule revision, record existence, active status, mute and expiry before sending. Used, expired, archived or deleted items cannot generate new expiry reminders. [I03 p 11]

User actions record mark-used, edit remaining amount, archive and delete separately. A partially used gift card does not become an automatically verified balance; the shopper records the remainder. Changes form an immutable adjustment trail where retention permits. Deletion removes the secret and personally identifying value history; legitimately non-identifying service-health aggregates do not retain redeemable codes.

## 22.6 Brand Watch and promotion normalization

A retailer follow is independent from a product watch and from social following. A source-specific offer arrives with source ID, issuer, destination, title, original terms, code classification, validity interval, regions and last checked time. Basket maps duplicates into a logical sale event while preserving each source assertion. Missing expiry is not “never expires”: an ongoing event is reviewed weekly and retains its last verification time. [I03 pp14–15]

A major event can be named or satisfy an operator-approved event taxonomy. The named Nordstrom/Bloomingdale's examples are seed cases, not permission to infer annual dates or universal eligibility. A sale headline such as “up to 50%” is retailer-level information, not a computed discount on every saved product. V1 alerts can exist without an item; V2 may determine item applicability using the shared quote engine.

Where available, use publisher-facing feeds/API contracts, not advertiser upload endpoints. Network relationship, advertiser approval, feed visibility, code availability and tracking permissions are separate fields. An event can be shown unmonetized where permitted. Preserve attributable-code semantics because a coupon itself may affect commission routing independently from a URL. [S24, S25]

## 22.7 Value accounting, the Crispi case and V2 routing

V1 savings entries retain baseline identity, baseline price, action reference, user-confirmed amount and status: potential, user-confirmed or dismissed. A click cannot establish a purchase; a “useful” response cannot establish a dollar saving. A wallet reminder can be useful even when no purchase occurs. Keep money spent, discounts, previously owned value consumed, future earned value and affiliate revenue in separate fields.

The source's Crispi story is a historical example of $249.99 item price with $100 portal credit and $40 retailer credit. Arithmetic yields **$109.99 after full face-value realization**, excluding any unknown tax/shipping. The checkout charge is not thereby $109.99. Credits may have redemption conditions, expiry and future-spend requirements; no current applicability or settlement was verified here. Source terminology and the derived calculation are both preserved. [I03 p 21]

| Value component | Price-engine treatment | Accounting guard |
|---|---|---|
| Immediate validated coupon | Reduces eligible item/basket charge. | Must satisfy terms and stackability; unknown is conditional. |
| Purchased gift-card balance | Reduces new external tender, not economic price by itself. | Existing asset consumed; do not call face value a new discount. |
| Existing promotional credit | Reduces new tender or eligible charge according to issuer rules; opportunity cost is separately valued. | Origin and remaining amount retained; cannot be earned again on redemption. |
| Future portal/retailer credit | Contingent future benefit, never cash due now. | State pending/earned/available/used/expired/reversed; value uncertainty explicit. |
| Points | Show units until a defensible user valuation exists. | No invented cash value; renewal or acquisition cost separate. |
| Basket commission | Company revenue event. | Never shopper savings or an organic ranking input. |

V2 `PurchaseRoute` binds seller, exact variant/quantity, source quote, discounts, tender instruments, future benefits, required click path, account/payment eligibility and expiration. Incompatible portals, affiliate links and attributable coupons are alternative routes unless current rules explicitly permit combination. A recommended Capital One Shopping route cannot be silently routed through Basket's affiliate redirect when that would invalidate the quoted benefit. Best Price, Genie and matched-watch alerts read the same route calculation and explanation trace.

V2 route ranking partitions complete verified cash-due comparisons from conditional estimates. Show at least the winning route and next-best available alternative, explain why they differ for this shopper, and preserve no-affiliate winners. A broad search that finds only five qualified sellers must disclose that coverage; “all retailers carrying it” is the discovery objective, not a measured universal denominator.

## 22.8 API and database implementation boundary

The V1 OpenAPI contract preserves the 14 source operations and adds explicitly labeled support endpoints. Five operator endpoints cover source health, scoped source controls, review queues, observation corrections and alert suppression. They require operator authorization and audit; a shopper session cannot call them by guessing an ID. Requests bind idempotency and expected versions where appropriate; owner identity is derived from authentication. Read responses do not expose other users, secrets or executable HTML. Create/update responses distinguish committed state from pending asynchronous work. Session authentication, CSRF, anti-enumeration and secret-manager integration require real implementation tests.

| Interface group | V1 behavior | Explicit exclusion |
|---|---|---|
| Capture | Resolve, poll, preview/manual fallback and commit watch. | Canonical cross-retailer product search. |
| Watch | List/detail/history/edit/delete, exact local variant and outcomes. | Matched-offer alerts or forecast predicates. |
| Wallet | Manual create/list/edit/delete and explicit secret reveal. | Connected balance discovery, cart applicability, reward optimization. |
| Retailer | List/follow, source coverage and public sale events. | Automatic whole-domain crawl merely because a user follows. |
| Alerts/preferences | Read logical events, configure timezone/digests, record actions. | Invisible experimentation on disclosure or confidence gates. |
| Outbound/privacy | Explicit disclosed route, export request/status and account deletion. | Checkout execution, payment data or public wallet exports. |

The V1 DDL models local retailer identity, immutable observation receipts, schedules, episodes, outbox, Wallet secrets and revisions, reminders, promotions/follows, savings and audit. Composite owner keys and application checks prevent cross-owner references. SQL is a reference design until migration, RLS and transaction tests execute against PostgreSQL. The V2 bridge adds canonical structures; it does not rename the local tables out from under users or require a fresh watchlist.

## 22.9 Build order, ownership and what “done” means

| Source stage | Work slices | Closure evidence |
|---|---|---|
|0 Spikes | B01–B04 | Safe creator resolver, two focus-retailer exact-variant cases and source policy findings. Real blocked states remain results. |
|1 Core | B02,B03,B06,B08 | Authenticated local records, paste flow, Wishlist and manual Wallet usable; no V2 global identity prerequisite. |
|2 Reliability | B04–B06 | F7/FS2 scope-aware adapters, due-window scheduler, accepted/quarantined history and health view. |
|3 Alerts | B07,B08 | Any-drop/stock/target, versioned expiry and digest delivery survive crash/retry tests. |
|4 Capture | B10 | Reviewed activeTab extension and supported share/paste paths. |
|5 Sales and beta | B09,B11–B14 | Brand Watch, ledger, privacy, support, independent hardening and ten-shopper evaluation. |
|Separate engineering track | B15 |5+10 first-pass generalization; Q identity data stays outside V1. |
|V2 design/implementation track | B16 plus target W packages | Sidecar migration, common pricing/route engine, matched watches, Best Price/Genie and qualified external clients. |

The full W01–W36 work breakdown remains the venture inventory. B01–B16 are release slices of that work, not 52 independent additive projects. Each B record names overlapping W packages; sum only within a chosen non-overlapping planning view. Effort ranges are preliminary human implementation/review hours, not calendar commitments or predictions of agent productivity.

An agent work packet must identify release, source requirements, allowed files, tests, cost/network authority, expected evidence, rollback and escalation. Agents cannot change a frozen acceptance label, enable V2 to make V1 easier, overwrite creator attribution or self-approve source rights. Before beta, security-sensitive Wallet/auth/privacy/attribution work gets independent review. Existing colleague code is not audited in this package; repository reuse estimates require its actual files and failures.

## 22.10 Open choices and blocked claims

| Item still open | Default used in this working design | Blocks |
|---|---|---|
| Merchant rights and live adapter behavior | Source-specific assessment; no presumed partnership. | Only the affected live capability and its public claim. |
| Email/provider and production infrastructure | Replaceable interfaces, hard budgets, idempotency and delivery reconciliation. | Deployment and cost quote, not offline rules or schema authoring. |
| Restock/quiet-hour and unknown-expiry UX | Visible toggles; immediate confirmed-variant restock; no invented unknown deadline. | Final beta UX sign-off. |
| Domain ownership/legal brand | Source says being purchased; not verified. | Public brand/registration claims and material brand spend. |
| AI-plan eligibility and first external client | Exact provider profile; BYOK/local/external modes distinguished. | That V2 client promise; V1 remains independent. |
| Card, checkout and proxy partners | No V1 connection or spending capability. | V3 connected economics or EXT-EXECUTION as applicable. |

This package defines and tests selected offline contracts. It has not bought the domain, enrolled in affiliate networks, monitored the seed items, sent alerts, collected private codes, connected accounts or deployed Basket. Those source next-step instructions are work items, not actions inferred from a request to reconcile documents.


# 23. Document distribution and project-control surfaces

## 23.1 Three knowledge documents; one engineering source package

The three-document project edition is a **retrieval and authority design choice**, not a response to a proven platform file limit. It keeps the venture narrative, native contracts and work/evidence registers separable while avoiding a swarm of duplicated generated fragments. The granular source files remain in the engineering archive. [I06]

| Active document | Contents | Role |
|---|---|---|
| 01_Basket_Master_Specification.md | Venture and product definition; Shopping Home thesis; V1/V2/V3 and extension boundaries; full system design; operating contracts; source-linked decisions. | Human/product/system baseline. |
| 02_Basket_Contracts_and_Reference.md | Complete V1 and separately disabled target OpenAPI definitions, referenced schemas, SQL, adapter contracts and selected reference logic. | Machine/interface baseline. |
| 03_Basket_Work_and_Verification.md | Requirements, source mapping, verification plans, work packages, conflict dispositions, test status, provenance and change-control guidance. | Project-control baseline. |

The PDF is the review edition of the same controlled inputs. The engineering ZIP is the repository handoff containing editable sources and executable checks. The knowledge ZIP is a transport container only; it does not become authoritative merely because it is easier to upload.

## 23.2 Consumer evidence vs project traceability

The owner explicitly separated **shopping evidence** from **project traceability**. Consumer surfaces may show source, exact variant, observation time, freshness, price basis, promotion/benefit eligibility and recommendation rationale. They shall not show requirement IDs, verifier status, implementation progress, work packages or engineering evidence chains as part of ordinary shopping navigation. [I06; RC33]

Project/operator surfaces maintain the full chain:

```text
owner / source statement
 -> recorded interpretation
 -> accepted decision or unresolved ambiguity
 -> requirement
 -> grounding / research
 -> verifier
 -> implementation revision
 -> evidence
 -> release state
```

An interpretation never silently becomes the original statement. Implementation progress, verification evidence and released journey coverage remain separate status dimensions. This project-side traceability is useful for agent work, audits and handoffs; it is not a consumer feature.

## 23.3 Authority, consistency and packaging

All generated documents carry the same release ID and semantic-content hash. Stable requirement, source, work, verification and section IDs survive regeneration. Narrative and registers are generated from one controlled package. Package checks verify source requirement coverage, work/verification links, OpenAPI references and embedded native-source hashes.

Do not create duplicate authority by uploading CSV/JSON mirrors, standalone schemas and the OpenAPI definitions that already contain them as if each were an independent product specification. Keep native mirrors in the engineering archive for tooling. A team may retain the original PRD alongside the generated baseline when historical/source review is useful.

## 23.4 Future revisions and agent work

Update the same controlled document identities for each accepted revision rather than creating a new permanent status file for every iteration. Temporary experiment packets are archived or folded into their owning section after review. The source package retains granular version history; the selected project baseline points at the current release ID.

Agent work packets name release, applicable requirement IDs, authoritative contract namespace, allowed code paths, required evidence and stopping conditions. A V1 implementation task loads the relevant V1 contract and B work slice, not every future-purchase schema. A target-design task can use W packages without activating them in V1. Packaging changes do not redefine product scope, authorize external actions, count as user-visible product progress or waive verification.

# 24. Lifecycle stack and component substitution

**Status:** implementation recommendation for this venture, not a claim that these frameworks are already installed or qualified. **Decision owner:** venture owner, supported by the named technical reviewer. **Date:** 5 October 2026. The current deliverable remains a dependency-light TypeScript/DOM Drop; the production recommendation is a family of platform-appropriate clients sharing behavioral contracts.

## 24 · 1. Design forces and the decision

Shopping Home is a destination for resolving shopping intent, not merely an embedded mobile utility. Public product pages and search need accessible web semantics; a Safari/Chromium extension needs browser APIs; an iOS application needs a native-feeling interaction and OS integration. Those responsibilities do not justify forcing one renderer onto every surface.

Select **React DOM/Next.js for the web and PWA, WXT with conventional web UI for maintained extensions, and Expo/React Native for a later iOS-first native application**. Share TypeScript domain behavior, schemas, generated API clients, state transformations, event semantics, design tokens and acceptance vectors. Keep web components and native components distinct where platform conventions differ. Standard Node on a supported pinned release is the initial control plane. PostgreSQL owns durable relational state. Isolated HTTP/browser workers own acquisition. Python is a data/ML worker option. Go or Rust substitutes a measured component, never the whole product by default. [S35–S45]

This is not a 100% reuse promise. Pure domain packages must have no DOM, browser-storage, Node filesystem or native-framework imports. A desktop comparison table, Safari popup and native bottom sheet share a view model, not necessarily JSX. Secure storage, notification, deep-link, permission and screen-reader behavior require platform adapters and platform tests. Native navigation performance cannot be extrapolated from a desktop DOM screenshot.

## 24 · 2. Client decision matrix

The entries below are design judgments under this project's constraints, not benchmark scores or measured framework quality. A framework's support claim must still be qualified with the exact release and native integration used.

| Candidate | Public web / PWA and accessible content | Safari / Chromium / Firefox extensions | iOS-first native integration | Portability and principal tradeoff | Disposition |
|---|---|---|---|---|---|
| React DOM + Next + WXT + Expo/RN | Strong DOM/SSR/static patterns; PWA via explicit service worker | Conventional web extension code; target manifests remain separate | Native UI with Swift/Objective-C escape hatches; app extensions need explicit targets | Shares TS contracts and behavior, but not every UI component. More than one UI runtime is intentional | Recommended lifecycle family |
| Expo/RN-Web across the site | Useful app-oriented shared components; verify public rendering, semantics and SEO | Separate DOM popup/content integration still required | Strong native path | Can overfit desktop commerce to mobile primitives; evaluate a real comparison page before adopting | Viable alternate for an app-heavy authenticated site |
| React web + Capacitor | Reuses DOM/PWA directly | Same web ecosystem | Native plugins around a web UI; specialty targets still need native work | Fast wrapper path; touch, keyboard, offline, memory and App Review must be measured | Time-bounded beta option, not an assumed final mobile architecture |
| Flutter | App-centric web is supported; text/document-centric public content is not its strongest fit | Conventional JS integration remains a separate subsystem | Strong mobile UI; platform channels for native features | Dart code introduces a second domain implementation; share contract fixtures, not assume TS transpilation | Revisit only if mobile interaction benefits outweigh web/extension duplication |
| Kotlin Multiplatform with native/Compose UI | Core shared logic and JS have distinct maturity from Compose web | Conventional browser-extension ecosystem still needed | Strong Kotlin shared logic with platform-specific UI option | Compose web/Wasm is documented as Beta; core KMP stability is not equivalent to web-renderer maturity | Strong mobile alternative; weaker whole-venture fit now |
| Tauri | Wraps web UI using platform webviews; public website remains separate | Not itself a browser-extension distribution system | Swift/Kotlin plugin/native integration possible | Adds Rust/native shell responsibilities; small app size does not establish mobile UX or store acceptance | Candidate only for a justified future desktop utility |
| SwiftUI + Kotlin native clients | Separate web application necessary | Separate browser extension still necessary | Greatest platform-specific control | Highest independent UI/testing burden; can still share OpenAPI and language-neutral behavior vectors | Use for a narrow native module or replace an RN screen after measured failure, not a speculative full rewrite |

Do not freeze a five-year framework version in a handoff. Freeze the behavior, record an exact tested dependency lock for each release, and maintain supported versions. The current prototype's compiler/runtime receipts describe this environment; they do not authorize production on an obsolete patch. The Next/PWA, Expo app-extension and browser distribution documents are input to implementation qualification, not badges that make the entire stack production-ready. [S36, S38, S41]

## 24 · 3. Backend selection by workload

| Candidate | Suitable work here | Important limit | Trigger for adoption |
|---|---|---|---|
| TypeScript / Node | Authenticated API, private workspace, quote rules, source orchestration, typed integration | CPU-bound work can block request responsiveness; memory and lifecycle need measurement | Initial baseline; separate bounded workers and measure actual end-to-end workload |
| TypeScript / Bun | Potential drop-in runtime for compatible TS services | Hosting/runtime maturity, SDK, tracing and Node compatibility vary; Vercel documentation currently marks its Bun runtime Beta | Pass identical contract, security, recovery and production workload tests; measured savings after migration cost |
| Go | High-volume network scheduling, streaming ingestion, bounded workers, CPU eligibility kernels | Introduces a second implementation language; faster kernel does not speed a merchant's response | Profiling identifies expensive CPU/allocation work; equivalent oracle passes; rollback and dual-run comparison qualified |
| Rust | Hardened parsing or high-value compute kernel; suitable native/Wasm bridge where necessary | Engineering/review and operational complexity; memory safety does not prevent semantic errors or SSRF | A measured bottleneck or security boundary earns it; review unsafe/FFI surfaces and all dependency contracts |
| Python | Forecasting, matching experiments, model training, evaluation, data analysis | Interpreter/native-extension/threading behavior differs; free-threading is not universal compatibility or guaranteed speed | Data/ML needs justify it; use isolated versioned worker interfaces and recorded dependencies |

Avoid universal claims such as “Rust is 10x faster” or “the backend can trivially be transpiled.” Each runtime may use different data structures, event loops, libraries and I/O paths. A translation agent must preserve integer money, null semantics, timezones, identifier normalization, error classification, cancellation, idempotency and concurrency—not merely translate syntax. [S42–S44]

## 24 · 4. Prototype-to-production reuse contract

| Asset | Reuse class | Required evidence before reuse |
|---|---|---|
| Human intent, decisions and scope | Direct authority subject to approved changes | Source trace and unresolved decisions retained |
| Behavioral vectors and semantic oracle | Direct, protected | Same vector IDs; no weakened expected result during migration |
| Pure TS domain rules | Direct where runtime-compatible | Domain isolation lint, deterministic tests, platform serialization/clock checks |
| OpenAPI/schema/event contracts | Generated clients; language-neutral meaning | Consumer-driven and producer contract checks, error cases, backwards compatibility |
| Design tokens | Shared values, platform-specific rendering | Contrast, typography, Dynamic Type, layout, motion and touch checks |
| Hooks/view models | Selective reuse | No DOM/native assumptions in portable boundary |
| Vanilla Drop DOM/CSS | Reference or mechanical port, not final code guarantee | Reimplement in components; compare task completion and accessibility, not only pixels |
| Browser-local storage | Replaceable preview adapter | Export/migrate with validation, duplicates/conflict policy, rollback; no credentials transferred |
| Source snapshots | Conditional reuse | Provenance, regional context, freshness and retention/use rights |
| Simulator/replay adapters | Keep for regression | Clearly synthetic; never used as production inputs or qualified source evidence |
| Native share, Keychain, app groups, Safari packaging | Platform-specific work | Real signed app and device tests, interruption and permission-denial cases |

The next substantive app build should extract the current domain code into `packages/domain`, then introduce Next/React shells and authenticated API adapters. Do not spend another cycle recreating an enormous single-file UI. Do not discard the current behavioral work just because the renderer changes. There is no scheduled “rewrite the platform” milestone: each component is substituted behind tested contracts.

## 24 · 5. Lifecycle sequence and acceptance

1. **Owner-preview Drop:** browser-local intent, dated real-source references, clear unavailable states, no private seeded credentials. A public deployment is a publishing event, not production readiness.
2. **Foundation alpha:** pin the web stack; implement account ownership and isolated DB access; one real permitted exact-variant observation → durable history → correctly explained in-app event. Native and global-search work are not prerequisites for this loop.
3. **Apple-first capture qualification:** Safari macOS/iOS and Chromium macOS capture packages; safe receiver, permission denial, variant review, browser/app boundary. Firefox desktop follows the same contract at secondary priority. Native iOS share remains a separate target.
4. **Operated beta:** durable scheduler, actual email, restore, deletion, independent security review, source rights and tested coverage, staffed exceptions. A ten-shopper cohort tests usability, not statistical market truth.
5. **Decision-service experiment / V2:** separately qualify exact cross-store identity and a bounded real comparison. Show recommended/alternative/all with known scope; evaluate whether effort fell without harming decision quality. A concierge/manual source is labeled assisted.
6. **Native iOS:** Expo/RN with real native capability spikes; preserve web account/state via API. macOS needs no new native desktop app unless measured use justifies it. Android native follows evidence, not stereotypes about user proficiency.
7. **Scale:** replace expensive worker components only after measurement; dual-run on held-out fixtures and shadow observations; detect disagreement before promotion.
8. **Mature operation:** periodic dependency/browser/source requalification, source retirement, account/export/exit path, abuse response and commercial reconciliation remain funded work. “Finality” means durable ownership and controlled change, not a frozen unmaintained app.

## 24 · 6. Performance decision method

The kit includes a reproducible **synthetic stateless watch-eligibility kernel** in Node, Go, Python and Rust source. It is not the full watch state machine. Installed Node, Python and Go were run against identical inputs/checksums. Rust/Bun were not run where tools were absent. The measurement uses warm-up and repeated batch timing; it does not manufacture request p95/p99 from nine batch samples. RSS is process high-water memory from Linux `/proc`, not a cloud bill or mobile footprint. Python is run in isolated/no-site mode to avoid instrumentation startup contamination.

Before choosing another runtime, benchmark `API + auth + DB`, source normalization, bounded HTTP fan-out, queue lease/replay, route ranking, cold start, image/media transfer, and actual user-device rendering separately. Use fixed manifests for dataset, version, hardware, worker count, connection pools, cache state, compiler flags, warm-up, concurrency and elapsed horizon. Freeze expected outputs before optimizing. Publish failures and timed-out requests in the denominator. Compare realistic deployment units and engineering/maintenance costs, not only operations/second.

Amdahl's bound is useful only as a labeled scenario: if fraction `f` of total latency is improved by factor `s`, total speedup is at most `1 / ((1-f) + f/s)`. It does not predict tail latency under queues, network calls, CPU contention, JIT or cold starts. A 40x kernel win affecting only 5% of a sequential request gives roughly 1.05x total speedup, not 40x. Frontend framework translation requires physical-device evidence; backend language ratios cannot prove iOS scroll or interaction performance.

Migration approval requires: all mandatory behavior/security tests pass; no worse declared p95/p99/error/timeout behavior under the agreed load; measured CPU/memory/cost benefit exceeds porting and ongoing review burden; observation identity and idempotency remain identical; a rollback exists; live shadow disagreement is reviewed independently. Forecast future scale as scenarios with explicit inputs; do not extrapolate a small prototype into a guaranteed production SLA.

# 25. Apple-first clients and tri-browser extension contract

## 25 · Product audience versus market evidence

The first recruited cohort is iPhone/iPad and Mac shoppers; Safari and desktop Chromium capture are priority one, Firefox desktop is priority two. This is an owner-directed scope choice, not a claim that nontechnical people cannot or do not choose Android, Windows or Linux. Public US mobile traffic data for September 2026 has a substantial Android share (46.39% versus 53.59% iOS in the cited Statcounter series). It measures sampled traffic, not unique consumers, proficiency, willingness to pay or this sibling's cohort. Validate actual device/browser mix during recruitment without adding browsing surveillance. [S46]

Windows web/Chromium remains a supported secondary qualification target. Android gets standards-based web/paste fallback before any native commitment. No Linux desktop client is planned. Linux can still be the best backend/CI host: server OS selection is not inferred from shoppers' devices. Do not deliberately break web compatibility to express a platform priority.

## 25 · Support matrix and honest claims

| Surface | Priority | Initial path | Qualification needed / explicit limitation |
|---|---|---|---|
| macOS Safari | P0 | Web + Safari extension; optional installed web app | Actual Safari engine, per-site permission, extension install/update, private mode, keyboard/VoiceOver |
| iOS/iPadOS Safari | P0 | Responsive web/PWA + Safari web extension | Actual signed extension/container, device permission and handoff; PWA/app/extension storage are distinct |
| macOS Chrome / Edge Chromium | P0 Chrome, P1 Edge | Web/PWA + Chromium extension | Browser-specific install, permission/capture, redirects, denied pages, update paths |
| iOS Chrome / Firefox | P1 web continuity | Responsive web and copy/paste; native share when built | Do not advertise desktop add-ons here. Firefox explicitly does not support its add-on ecosystem on iOS |
| Firefox on macOS / Windows | P1 | Standards web + Firefox extension | Gecko behavior, signed package, data-consent declarations, denied scopes, update/reload |
| Windows Chrome / Edge | P1 | Web/PWA + Chromium extension | Keyboard, scaling, browser storage, download/import; not blocked merely because Apple comes first |
| Android standard browsers | P2/native later | Web and paste | No assumption standard Chrome Android accepts desktop extensions; actual browser capability detection |
| Linux browser | Best effort | Same standards web; no dedicated native app | CI smoke is inexpensive where available, but is not an advertised full-device support commitment |

P0/P1/P2 are priority, not test results. Every release matrix records exact OS, browser, hardware model, installed app/extension version, permissions and test run. “WebKit passed in Linux Playwright” would not mean “Safari iOS passed.” No Apple or Firefox runtime qualification has occurred in this container. Platform declarations cannot be promoted by copying Chromium evidence. [S35, S37, S47–S49]

## 25 · Safari delivery and native seams

A Safari web extension is web resources inside an Apple distribution arrangement, not a ZIP a shopper installs into Safari like an unpacked desktop Chromium extension. Apple's current browser-based Safari Web Extension Packager can accept the Safari resources ZIP in App Store Connect, build for macOS/iOS, and route onward to TestFlight or review. An owner-controlled Developer Program membership/app record is required. This corrects the earlier assumption that every Safari package always requires a local Mac/Xcode. Custom native integration remains a separate engineering path. [S35]

For the native iOS app, qualify an explicit Safari extension target and an explicit Share Extension target. Native share can receive a URL from permitted apps without injecting controls into those apps. The host application, Safari JavaScript and native extension execute in separate sandboxes. Use reviewed app groups or native messaging only where required, and store minimal one-time handoff state. Shared container access is not automatically shared login/session authority. Do not send raw credentials to page scripts or automatically move private browser cookies into the app. Apple's native messaging restrictions differ between macOS and iOS; do not assume a macOS message direction exists on iOS. [S37]

Expo's current CNG support for app extensions is experimental. Therefore the native capability spike must happen before promising seamless Expo packaging: create the exact targets, provisioning/app-group identifiers, build signed development binaries, test handoff after process kill, and prove no credential exposure. The fallback is a reviewed native project/target integration, not repeatedly generating unreviewed config plugins until something builds. Expo Go is not qualification of custom targets. [S38]

## 25 · Browser abstraction, not imaginary uniformity

The current EXT-0.1.0 packages have no background script and no scheduled collection. The popup's explicit Read action asks only for activeTab, scripting and local settings. This avoids unnecessary service-worker differences for the first capture slice. If V2 adds proactive advisories, introduce optional host permissions with a separate consent and review contract; never silently change the first release to all-site observation.

Later background behavior needs target-specific treatment: Chromium MV3 uses a service worker; Firefox uses supported event/background mechanisms rather than blindly accepting a Chromium service_worker key; Safari has its own lifecycle behavior. A browser suspension or extension update cannot be the only place a due watch/reminder exists. The backend owns persistent schedules. [S47]

Firefox's declared transmission categories reflect selected URL and page-title content; the extension must not claim “none” merely because it has no analytics pixel. AMO signing is separate from temporary developer install, including unlisted/self-distributed releases. A stable owner-controlled extension ID is chosen before first public signing. Chrome and Safari store disclosures describe exactly what is read and sent. [S49, S50]

## 25 · Capture sequence and failure contract

`USER_GESTURE → ACTIVE_TAB_GRANTED → READ_SUGGESTIONS → USER_REVIEW → DESTINATION_CONFIRMED → HANDOFF → WEB_REVIEW → SAVE_OR_CANCEL`.

The capture receipt records version, original sanitized product URL, displayed title, suggested variant and source class. It does not include page HTML, cookies, balances, full codes, price or stock certification. A receiver rejects unsupported versions, oversized payloads, unknown fields, credentials or unsafe schemes before rendering. Fragment transport minimizes server access-log exposure but is not equivalent to encryption or universal history deletion. The receiver clears the fragment, displays editable fields and waits for confirmation. No automatic save, fetch, account connection or purchase follows arbitrary page text.

Failure cases: no active tab, restricted scheme, denied site permission, cross-origin frame, merchant requiring login, popup closed, app origin missing/changed, malformed payload, stale app session, duplicate save, network loss, and unsupported OS surface. Each has a plain-language fallback: copy a public product URL; enter title/variant; retain intent without tracking. Do not widen permissions or bypass access restrictions to convert a failure into green.

## 25 · PWA and native distinction

Web/PWA, native app and browser extension are three interfaces, not one account by filesystem coincidence. PWA shell caching is limited to app-owned assets. Never cache account responses, wallet secrets, source pages or search results containing private context through a generic cache-all service worker. Offline saves show unsynced status; origin migration/export is explicit. Uninstalling a web app or clearing storage can remove local-only saves. The prototype therefore offers export and warns before reset; production sync remains separate work.

Home Screen web apps on iOS/iPadOS can request web push on supported versions after user action. This does not authorize continuous JavaScript execution or a precise daily client-side scheduler. Use server-side durable jobs and delivery receipts. An inbound native share target is not proved by a PWA manifest; use paste as the universally available fallback until exact platform share behavior is tested. [S39, S41]

## 25 · Apple-first design acceptance

Use platform-readable typography, large touch targets, safe-area insets, dynamic text, visible focus, keyboard operability and plain state labels. Prefer at least 44 CSS-pixel interactive targets in the product design while separately evaluating WCAG's applicable criterion/exceptions. Do not use color alone for blocked/stale/unknown. Every modal traps focus, closes through an obvious control/Escape on desktop and returns focus. Test 200% text and browser zoom, landscape/portrait, reduced motion, VoiceOver reading order, external keyboard, touch selection, date input, paste and interrupted uploads. A responsive screenshot is only one layer of this evidence. [S51]

A native app submission must offer genuine utility and accurate metadata; a thin web wrapper is not automatically approved. Physical goods and paid digital functionality follow different App Store payment rules. Do not apply physical-goods checkout exceptions to a paid AI/automation subscription without an applicability review. Account deletion, privacy labels, processor data handling and review access must match actual behavior. [S52]

# 26. Behavioral oracle, immutable acceptance and release grading

## 26 · The maze has an owner

The owner defines the desired outcome and constraints. Product interpretation turns that intent into explicit, reviewable behavior. Specifications and acceptance criteria define the maze. Verifiers measure whether an implementation stayed inside its walls. An implementation agent is not allowed to move a wall just because the current path is difficult.

This is a governance model, not a claim that a finite test suite can completely express human intent. Both the interpreter and the oracle can be wrong. The goal is to identify and correct those errors through a separate, evidence-backed change path before they become hidden product behavior. Freezing a hallucinated rule indefinitely would be as bad as letting an agent rewrite it casually.

## 26 · Authority and records

| Record | Minimum content | Authority / allowed writer |
|---|---|---|
| Intent | Verbatim or faithful source excerpt, date, person/role, source locator, affected outcome | Human source is preserved; agents may index, not rewrite history |
| Interpretation | Proposed meaning, alternatives, uncertainty, exclusions, questions resolved | Agent/product author; not automatically approved intent |
| Decision | Selected behavior, reason, affected source/requirements, reviewer and effective revision | Product owner; expert review for technical/security/legal consequences |
| Requirement | Observable behavior, release/capability, acceptance/failure semantics, source links | Controlled specification owner |
| Acceptance vector | Inputs, preconditions, expected effects and prohibited effects, time/identity/value context | Independent oracle owner; frozen with digest and review record |
| Implementation | Code path, dependency versions, revision, config, known unsupported paths | Implementation agent within a bounded work packet |
| Evidence | Exact input/build/test version, actual output, failures, environment, scope and timestamps | Test runner produces receipts; independent release verifier evaluates them |
| Release | Intended audience, qualifying gates, residual risks, approval, rollout/rollback, expiration of claims | Release owner with independent review; never a chat statement alone |

External research is linked to the rule it informs, with date and applicability. A retailer policy change invalidates the affected source behavior, not automatically the entire system. A changed return policy is not a historical rewrite of an old accepted purchase quote. An account-specific price does not become public evidence because it appeared in an agent run.

## 26 · Immutable layers and allowed changes

Behavioral acceptance vectors, security/financial invariants and the source requirement record are protected. Implementation unit tests may evolve with internal design, but may not replace protected externally observable acceptance. Interface adapters may change after an approved rename or version negotiation; behavior vectors remain stable when behavior is unchanged. Visual tests can change with reviewed UI design, but deleting a focus/accessibility check to accept a screenshot is a behavioral regression.

Every change request uses one of: **behavior change**, **interface-only change**, **oracle defect**, **fixture/source evolution**, **implementation refactor**, or **editorial correction**. Required fields are reason, source evidence, competing interpretations, affected requirements/tests/data/API/clients, expected before/after outcomes, migration/rollback and approvals. A price parser accepting commas without a locale model is a behavior change, not an editorial fix. Renaming an API can still be a breaking interface change even if the business rule is unchanged.

For a suspected oracle defect, the implementer supplies a minimal counterexample and stops only the dependent task. An independent reviewer decides whether the test or implementation is wrong. The old failed result stays in history. Research-driven semantics enter the specification first; tests follow the approved semantics; code then conforms. No automatic “repair tests” command is allowed on protected paths.

## 26 · Technical enforcement

`behavior/oracle.lock.json` pins the candidate acceptance content, protected reviewer suite and selected verifier inputs. `grader/run.py` recomputes hashes and checks current implementation receipts. This detects local drift; it does not create a trust root. If an agent can edit the lock, grader and tests together, it can forge a perfect score. Before autonomous consequential work, the owner places the expected lock digest and reviewer keys in a separately administered protected CI/repository configuration.

Use protected branches/rulesets with required independent reviews, code owners for oracle/spec changes, required checks, stale-review dismissal and restricted bypass. Do not run untrusted pull-request code with production signing secrets. Default CI permissions are read-only; deployment/signing environments have separate approvals. CODEOWNERS alone is not enforcement. A generated workflow is a template until an administrator actually applies and tests the rules. [S53, S54]

Signed attestations bind reviewer identity/role, scope, exact deployment or target-extension artifact manifest hash, reviewed and expiry times, independence and result. The offline kit contains no production private key and creates no human approval. The grader rejects missing trust roots, bad signatures, wrong artifact/scope, expired receipts and a declared non-pass. Signatures prove who endorsed a record, not that the record's semantics are true. SLSA-style provenance similarly needs a trusted builder/policy, not merely a SHA256 printed by the author. [S55]

## 26 · Grading profiles

| Profile | What PASS may establish | What it never establishes |
|---|---|---|
| reference | Current local rule/contract/packaging checks, oracle consistency, isolated Chromium DOM behavior and capture contract | Live retailer access, signed Apple/Firefox support, account isolation, email, legal approval or market value |
| offline | Reference checks plus actual-origin browser persistence/CSP evidence | Hosted or Apple device qualification |
| deployed-preview | Offline evidence plus exact deployed-resource/CSP checks, budget owner and Safari preview receipt | Consumer-beta readiness or unattended monitoring |
| extension-safari | Actual signing, Safari macOS/iOS capture and privacy receipts | Chrome/Firefox support or a full native iOS app |
| extension-chromium | macOS capture plus required distribution/privacy evidence | iOS Chrome extension capability |
| extension-firefox | Gecko capture, signing and consent evidence | Firefox iOS add-ons |
| mobile-ios | Actual signed native binary, share target, account/data and device accessibility receipts | Safari/Chromium extension approval or Android qualification |
| consumer-beta | Auth/DB/restore, source rights and exact variants, durable scheduling/email, secrets/privacy, operations owner, independent security and founder acceptance | Universal coverage, economically sustainable scale, production payment/proxy authority |
| production | Beta requirements plus sustained source reliability, incident drill, actual commercial operations and device/accessibility release review | E0A guarantees, insurance, E2–E4 spending or unqualified future features |

`NOT_RUN`, `BLOCKED`, `FAIL`, `STALE`, `NOT_APPLICABLE` and `PASS` are distinct. A critical missing gate blocks release regardless of how many other tests passed. Not-applicable requires a scope reason and reviewer; it is not an escape hatch for an unimplemented requirement. Every profile is immutable for its version; modifying the passing threshold is a controlled change.

## 26 · Test design and oracle independence

Use examples, properties, metamorphic cases, state-machine traces, cross-implementation conformance, fault injection and held-out source cases. For matching, include near negatives, quantity/region/condition contradictions and cluster consistency, not just easy identifier matches. For notifications, include duplicate/out-of-order observations, quiet-hour revalidation, unknown provider outcomes, same-price bounce, expiry edits, timezone changes and retry after crash. For money, include null values, exact minor units, unsupported currencies, gift-card consumption and future rewards. For acquisition, include rebinding, mapped IPv6, redirect downgrade, slow body, size limit and conflicting markup. Synthetic tests stay out of the shopper seed.

The deliverable's added acceptance checks expose known historical weaknesses: null becoming zero, first-offer selection, broad sold-out text, private profile leakage, project-code bundling and a fixed clock. Counterexamples demonstrate sensitivity to those shortcuts. They are not a complete mutation score or proof against a malicious implementer. A mature CI program adds targeted mutation testing and withheld adversarial fixtures whose expected labels the implementer cannot edit.

## 26 · Progress without score gaming

Report definition coverage, implementation existence, behavioral verification, integrated journey, external qualification and business readiness separately. Use the exact scope version as denominator. Do not score a requirement as shipped because its symbol name appears in a file. More tests can increase coverage without increasing customer capability; more requirements can increase the denominator without reducing delivered work. Record actual changes since the last report, not repeated unchanging trees.

The useful review is: what user outcome became possible, what safety or failure mode became controlled, what evidence changed, and which explicit gate remains blocked? An offline count is an engineering result. A shopper seeing a working save→exact observation→real alert loop is another kind of result. Owner use is not independent external validation. No one metric may erase those distinctions.

## 26 · Agent work packet and stop rules

Each packet includes release/profile, objective, exact allowed paths, protected paths, linked intents/requirements/oracles, expected artifacts, commands, negative cases, resource/network/spend limits, evidence format, rollback and escalation. Agents may parallelize disjoint implementation tasks against a frozen contract. They may not concurrently rewrite shared schemas or grade their own semantic changes as approved. Integration has one accountable owner.

On missing credentials, prohibited source access, budget exhaustion, ambiguous payment outcome, invalid oracle hash or leaked private data: stop the affected operation, retain a redacted receipt, and raise a named issue. Do not broaden privileges, purchase services, fabricate missing data or relax a criterion. Continue unrelated authorized tasks where their dependency gates remain true.

The current reference profile is separate from offline: administrator restrictions prevented actual-origin Chromium navigation, so offline and all dependent release profiles remain blocked. Native iOS has no delivered binary and cannot pass by hashing the web app. Firefox remains a secondary release scope rather than silently inheriting Chromium approval.

# 27. Nontechnical owner operating contract

## 27 · What you are receiving

You own a Shopping Home project and a source-backed **owner preview**, not an already operated price-monitoring company. Open `START_HERE.html` before uploading anything. The large kit is private project knowledge. Only the child `deliverables/Shopping_Home_DROP-1.3.0.zip` is intended for a dedicated preview deployment. The source PRD, private coupon material, project grader and engineering evidence are not shopper assets.

The useful owner-preview activities are saving and resuming actual purchase intent, editing variants/targets, following stores, manually recording non-secret value, and evaluating what a shopping home should show. The app does not sign users in, verify their wallet balances, check products in the background, send email, search the whole market, provide insurance or buy products. Live read-only source calls default off until separately reviewed and configured; even successful generic extraction is not exact-variant qualification.

## 27 · Before first use

1. Keep this kit and the previous release in separate folders. Read `docs/VERSION_AUDIT.md`; do not combine two generations of instructions in the same agent context. Copy unique human edits into a change request rather than overwrite the source brief.
2. The sibling/founder should own the domain registrar, organization repository, hosting project, Apple/Chrome/Mozilla developer accounts, merchant/affiliate accounts and billing. Use personal named accounts with MFA and a password manager; do not share credentials in prompts or source files. Add a technical reviewer with the minimum role needed. No such account was opened or verified by this kit.
3. Record a real budget cap, notification address, primary operator and backup. Blank fields mean “not enabled,” not “unlimited” or “agent decides.” A platform invoice cap/alert is not always a hard compute stop; the application needs its own queue/resource budgets too.
4. Use a dedicated owner-preview project. Review who can open it; absence of a navigation link is not privacy. No production real coupon codes, customer PII, payment data or supplier secrets belong in this preview. Public product images are third-party requests and can fail or reveal a request to their host.
5. Have the technical reviewer run the kit checks and inspect any failures. A green offline report cannot authorize beta. The founder only needs the plain-language gate summary; technical evidence is accessible but not dumped into shopper UI.

## 27 · Deploying the preview

The Drop artifact is precompiled. It does not need an npm install. Drop that child ZIP, not the entire kit, into a dedicated Vercel project under the correct owner/team. Current Vercel documentation distinguishes creating a project from the Drop page from updating a Git-unconnected project by dropping onto its dashboard; both publish a production deployment in Vercel's terminology. That label is not this venture's production qualification. Older comparison articles describe only the new-project behavior; this runbook follows the current product documentation. [S56]

After upload, verify the resource list, root page, static assets, `/api/capabilities`, and default disabled-source response. `/project.html`, `/project.js`, source archives and requirement/test strings must not be publicly served. Check HTTPS/security headers and a private-window visit, reload persistence, a safe save, local export and reset. The native/serverless routing still needs a real host test; a local pass is not a deployed receipt. If functions are missing, stop at static preview and have the technical reviewer correct the deployment configuration; do not claim working refresh from the UI button.

No payment upgrade is authorized by this document. Select a plan whose terms fit business use and set the actual owner-approved budget. Do not interpret a technically free tier as commercial permission. For continued development, connect an owner-controlled repository and use previews, protected reviews and explicit promotion rather than overwriting a live business app by drag-and-drop.

## 27 · Enabling live observation later

Do not switch on live fetch merely because a developer added an allowlisted domain. The responsible person records source access/use permission, exact endpoints, method, region, retention, customer/private boundaries, rate/cost limits and shutdown owner. Hosted acquisition must enforce distributed budgets and protection appropriate to the public exposure. The current lightweight source API is a bounded read-only qualification aid, not a complete public crawling service.

Then test one exact item and variant with independent ground truth, including unavailable and contradictory cases. Store time, source context, parser version and result. Never change the expected label to agree with the parser. If the source regionalizes or exposes only product-wide availability, preserve that limitation. A browser agent bypassing a CAPTCHA is not the expected repair path. Broken access is a state the product must explain.

Only after auth/DB/durable jobs and notification delivery are qualified should you promise closed-browser alerts. A successful source fetch does not create a scheduler; an in-app update does not send an email; a sent email is not proof of delivery; a click is not a purchase. The grader makes these separate gates.

## 27 · Daily / weekly / monthly ownership

| Cadence or trigger | Owner-visible question | Required technical/commercial action |
|---|---|---|
| Daily while live | Are any saved items stale, sources blocked or notifications wrong? | Review due-window coverage, accepted exact observations, retry/dead-letter backlog and suppressions. Suspend affected capability rather than guess |
| Immediately on high-impact fault | Did money, private data or widespread false-price advice escape controls? | Contain, revoke credentials/stop sends, preserve redacted evidence, assign incident owner and assess notification duties |
| Weekly | Is this reducing shopper work and is support manageable? | Review actual journeys, external re-search, corrections, alert noise, manual operations minutes and source cost; prioritize observed friction |
| Monthly | Are costs and commissions real and reconciled? | Compare metered spend and settled/approved revenues, reversals, rewards liabilities and merchant concentration; review access and inactive credentials |
| Each release | What changed, what was actually tested, and can we reverse it? | Verify source/artifact/oracle identity, device matrix, integration results, change record, approvals and rollback |
| Scheduled restore/expiry review | Will recovery preserve history without restoring deleted private data? | Exercise restore with deletion tombstones and queue reconciliation; expire old compatibility/source/approval evidence |
| Loss of owner or funding | Who still carries the promises? | Enter read-only/safe-stop mode, stop new commitments, communicate service limits, preserve exports and honor existing obligations |

These responsibilities do not disappear because agents perform routine work. The goal is low-touch operation with clear exceptions, not an unmaintained autonomous retailer crawler. The owner can delegate technical decisions but must appoint an accountable person; this kit does not invent one.

## 27 · Incident cards

**Wrong price/variant:** stop that source's outgoing alerts; quarantine the offending extraction revision; preserve original evidence; independently compare the source; append a correction; replay affected projections without replaying already delivered alerts. Tell affected shoppers what changed when material. Do not edit old history to make it appear correct.

**Duplicate alert or uncertain delivery:** stop retrying the external effect; inspect the episode/outbox/provider key; reconcile acceptance/delivery state where possible; preserve outcome-unknown when not resolvable. Replaying a database message is not proof the external email can safely be sent twice.

**Lost database/worker:** stop new work requiring authoritative state; restore only into an isolated environment; apply deletion tombstones; reconcile leases/cursors/reservations; compare counts and sampled histories; then promote with an observed recovery receipt. Test recovery time, not just that a backup file exists.

**Compromised key or malicious page:** revoke/isolate first; remove secrets from logs/captures; identify affected principals and processors; inspect unauthorized actions; independently repair before reopening. Page text cannot approve an action or change acquisition policy.

**Budget/runaway repair:** deny new reservations, let safely authorized reads finish within cap, cancel further retries, preserve saved intent and mark source degraded. Notify the owner. Never buy another provider or add API credits without approval.

**Platform/browser update:** reproduce with exact version and account/device; downgrade only affected capture route; offer paste; qualify a fix on original and held-out cases. Do not demand an all-sites permission merely to work around a denied target.

**Shutdown/transfer:** export contracts, source agreements, code/build provenance, DB schema and permitted data; transfer accounts through official owner roles; revoke departed access; publish cessation dates and support responsibilities. Do not leave protection claims, rewards or refunds without an accountable counterparty.


## Evidence binding

Signed review records bind the complete artifact manifest, the externally pinned oracle-lock digest, the exact evidence digests, authorized reviewer scope and expiry. A valid signature proves who endorsed the receipt, not that the underlying implementation is correct. The trusted runner must execute the protected checks itself. Grader self-test receipts bind the current grader source hash; stale receipts are rejected.

# 28. Founder validation and decision-effort evidence

## 28 · Two different questions

The owner-preview tests whether Shopping Home communicates and preserves a useful shopping context. It does not yet test the complete search-fatigue business hypothesis, because broad market retrieval and comparable route recommendations are not live. Validate that hypothesis through a separately labeled bounded decision-service experiment with real sourced offers; do not pretend a wishlist interaction proves it.

The sibling's preferences are authoritative founding input, not a representative consumer study. Recruit actual participants outside the owner relationship after the workflow is safe. Device priority is a recruiting criterion first. Record whether the person chose their default vendor because comparison was tiring, because the vendor was truly better, because of existing trust/benefits, or for another reason. Do not presume switching vendors is always desirable.

## 28 · Session A: owner-preview, 35–45 minutes

Give minimal explanation. Ask the sibling to begin an actual purchase she is considering. Observe where she starts, what information she expects and whether the Home reads as a destination. Have her add three genuine product links, identify exact size/color, resume one decision, change a target and remove an item. Ask what she believes the app will do while closed. Any belief in automatic monitoring from this build is a usability defect, not a successful impression.

Ask her to follow two stores and classify real dated promotion references as immediate, digest or ignore. A points multiplier, free shipping, broad “up to” claim and a category-specific sale can create different value. The event taxonomy should reflect actionable interest rather than treating every merchant headline as major.

Have her enter one non-secret manual credit/benefit, including unknown terms/expiry, then record partial use. Ask whether she would do the entry work in real life and what reminder timing she expects. Do not input the real private coupon in an unqualified preview. Manual Wallet can be useful but still impose too much upkeep; that is a legitimate finding to change through product review.

Show archived historical price evidence and an unavailable-source state. Ask her to explain what is known, what is not and whether she must check the merchant. Review any-drop examples in a separately labeled test card: a $1 decrease, a new lower low, a rebound to a previously notified low, a wrong-size sale and unknown→in-stock. Her feedback can reveal an interpretation defect; record the old and proposed semantics before changing tests.

Close by asking what existing work she would stop doing, what she would still do elsewhere, what she expected that was absent, and whether she would return without prompting. Do not ask only whether the design is attractive.

## 28 · Session B: bounded decision-service experiment

Use a real need with a declared default vendor, exact item or category constraints, budget, deadline and accepted tradeoffs. Select a small *named* coverage set of vendors independently of commission. Collect actual dated source evidence for exact variants, delivered-cost components, stock and terms; label human-assisted collection and unknowns. Compare the default-vendor route, one recommended qualifying route, a materially different alternative and a Show all view. Never fake a 40-store search or a shipping promise.

Counterbalance which workflow the participant tries first where feasible. Record active effort, correction count, decision rationale, extra vendor checks the participant voluntarily reports, confidence and whether the chosen route actually meets the constraints. No invasive tab-history collection is needed. A person doing less checking because misleading copy created false confidence is a failure. The default merchant remaining best can be a successful outcome if Shopping Home credibly removed unnecessary work.

Delay follow-up until the real purchase/decision deadline where consent permits. Record whether the decision was reopened and why, whether stock/price/returns matched, and whether a purchase occurred. Self-report, merchant evidence and settled financial outcomes are distinct. A hypothetical choice is not a paid conversion.

## 28 · Measures and denominators

| Measure | Population and interpretation | Guardrail |
|---|---|---|
| Active time to a qualified decision | Task time excluding unrelated breaks, with task complexity and baseline recorded | Faster but wrong is not success |
| External checks avoided | Baseline/checks self-reported or task-observed for that mission | No claim of total off-platform visibility |
| Confident closure | Participant can explain the choice, limitations and next action | Test comprehension, not confidence rating alone |
| Correction / reopen rate | Among completed evaluated missions, within declared follow-up window | Separate source changes from original recommendation defects |
| Return use | Voluntary use after study prompts/compensation effects are identified | Owner use and reminder-driven study attendance are not retention |
| Value recovered | Same identity, quantity and route context; verified costs and conditional benefits separate | No affiliate commission or credit consumption labeled savings |
| Source reliability | All due windows, plus accessible/qualified strata, failure counts and uncertainty | Do not drop blocked stores from the headline denominator |
| Operating effort | Human minutes, attempted automated repairs, source requests and real marginal cost | Hidden concierge labor is not automated scale |

The source PRD's activation/retention/alert/reliability percentages remain directional early-cohort targets. With ten people, report counts and uncertainty; do not invoke “3 of 4 pass” to waive privacy, correctness or independent security. The 5+10 engineering sample is not this user experiment and not a probability sample of the whole internet.

## 28 · Feedback record and change routing

For each observation store participant pseudonym/consent, platform, task, expected behavior, observed behavior, error/recovery, supporting capture if allowed, implicated requirement and proposed correction. Classify preference versus defect versus missing capability versus misunderstanding. Translate feedback into a reviewed product requirement before letting a coding agent mutate the oracle. The sibling should not need to diagnose a queue or parser; she needs a plain-language result and a named reviewer who resolves the technical cause.

# 29. Commercial amenity parity and proxy obligations

## 29 · What the platform may add

A route is a seller offer plus variant/quantity, geography, shipping/delivery, returns, warranty/service terms, eligible benefits and a defined purchase path. The service can recommend an existing route without taking funds. It can later augment a route with a separately contracted rebate or protection benefit. Only still later may it take a defined agent/reseller/merchant-of-record role. These are distinct businesses and different release gates.

E0 is neutral referral. E0A is an augmented merchant route. E1 prepares a cart. E2 submits an exactly approved purchase. E3 uses a bounded standing mandate. E4 is a specific approved proxy/resale route. A virtual card, affiliate link, legal label or browser click does not determine who is legally the seller or who must refund the consumer; actual contracts and funds flow do.

## 29 · Parity is a vector, not a price sticker

Compare delivered cash due, delivery deadline and confidence, return eligibility and shipping cost, refund timing, warranty coverage/provider, authorized-reseller status, purchase protection, user memberships and noncash benefits. An added reimbursement cannot make a late product arrive earlier. A platform's promise to pay for a defect does not recreate the manufacturer's warranty or authorized-dealer eligibility. “Equivalent” requires every hard user protection constraint to be met and material residual differences disclosed.

The baseline route and augmented route use the same identity/quantity/destination. A price-gap subsidy reduces actual cost only under its verified terms and settlement timing. A contingent later rebate is not a lower charge at checkout. A purchased gift-card balance is consumed value, not newly earned savings. Existing member benefits may not survive platform-account ordering. The recommendation must preserve a non-affiliate winner and required portal/coupon route; no hidden attribution overwrite is allowed.

## 29 · Underwriting and protection gates

The internal term Route Protection does not avoid regulation. Whether a product is insurance, a service contract, warranty, promotional guarantee or other consumer obligation depends on its substance, parties and jurisdiction. California's protection-plan guidance illustrates that consumer-product service contracts can have registration and oversight requirements. Qualified counsel and the actual licensed/registered partner determine the applicable role before a plan is offered. Do not independently create a pooled “insurance reserve” and assume a new name makes it lawful. [S57, S58]

A protection record must specify covered event, exclusions, eligible route, duration, customer evidence, claim deadline, adjudication authority, payout cap/timing, appeals, complaints, fraud controls, recourse, provider solvency/backup, and the exact customer terms accepted. Support and refund capacity must exist before launch. The UX cannot promise a return guarantee without a way to receive a claim, obtain evidence, resolve it, pay the result and handle a dispute.

## 29 · Economics and solvency

For each proposed augmentation calculate net expected commission or merchant funding after reversals; immediate subsidy; payout frequency/severity with credible data; correlated-event stress (major shipment disruption or product recall); partner premium/fees; claims handling and support; fraud; financing timing; refunds/chargebacks; tax/accounting and fixed operating costs. No plausible-looking loss rate from a chat example becomes the reserve basis.

Model at least baseline, reversal-heavy and correlated-loss cases. Store settlement lag and reserve cash separately from accounting contribution. A positive expected margin does not ensure cash is available when claims are due. Limit aggregate exposure by merchant, product family, shipping region and benefit type. Stop offering new guarantees when funding/provider limits are reached; continue honoring already issued obligations through the contracted process.

## 29 · Execution and post-purchase state

`DRAFT → QUALIFIED_ROUTE → QUOTED → APPROVED → RESERVED → SUBMITTING → CONFIRMED`. An uncertain external result moves to `OUTCOME_UNKNOWN`, retains spend reservation and blocks repeat submission. Reconcile merchant order and payment evidence; only then choose a new authorized action. Cancellation is a separate merchant request; a refused return is not a rollback of a database row.

Claims use `RECEIVED → EVIDENCE_NEEDED → ELIGIBILITY_REVIEW → APPROVED/DENIED → PAYOUT_PENDING → PAID/FAILED → APPEALED/CLOSED`. Every transition has a deadline, accountable party and receipt. Price adjustments, affiliate reversals, rewards, payment refunds and claim payouts remain separate ledgers. The user must never be bounced between a bot, merchant and provider without an owner and case record.

For an E4 route, review shipping representations and delay/refund obligations before accepting an order; FTC guidance requires a reasonable basis for shipping promises and a proper delay/cancellation/refund process. Do not assume “we only proxy” removes the obligation. International tax, resale restrictions, warranty transfer, sanctions/restricted goods, payment licensing and geographic consumer-law duties are release-specific legal dependencies. [S59]

## 29 · Hard default

E0A and E2–E4 are disabled in this kit. No coupons are auto-applied, no user payment is taken, no return/warranty protection is sold, no claim reserve is asserted funded and no merchant account is used to purchase. The architecture retains these capabilities with concrete interfaces and gates so they do not become a surprise future redesign.

# 30. Implementation packets and release sequencing

The current kit is a reviewed design plus a bounded local-preview implementation. It is not a staffed or fully qualified live company. The following sequence continues without relying on a future chat. Each packet has a closure receipt; a blocked packet does not block unrelated work.

## 30 · Work ownership

The sibling is product owner, not automatically the security reviewer, Apple release engineer, privacy lawyer or insurance underwriter. Product choices may be decided by the owner using the visible alternatives. Code, access, money and safety claims require the relevant technical or specialist evidence. An agent may prepare that evidence but cannot impersonate an independent human approval.

A named technical owner is mandatory before collecting private codes, creating real accounts, enabling paid sources, sending mail, operating unattended monitoring or submitting an extension for ordinary users. One qualified contractor may cover several engineering roles; that does not remove independent review of sensitive changes. Unassigned roles block their affected release gates. Do not require the sibling to diagnose stack traces to operate the product.

## 30 · Dependency-ordered execution packets

| Packet | Work and output | Prerequisites | Closure; missing capability remains visible |
|---|---|---|---|
| P01 Controlled handoff | Verify archive, versions, source provenance and request coverage; appoint owner/reviewer; place oracle root outside agent workspace | None | Owner can identify deployable child ZIP, current spec, actual status and next blocked action without chat history |
| P02 Oracle and CI | Review source interpretations, freeze acceptance baseline, protect tests/specs/CI, exercise forged/stale/missing receipts and bypass permissions | P01 | Independent reviewer establishes real trust root; protected-branch denial and trusted CI execution demonstrated |
| P03 Preview deployment | Use dedicated owner-preview project and appropriate plan; run exact packaged bytes, headers, persisted state and source-disabled checks | P01; approved account/budget | macOS Safari and Chrome plus iOS Safari tested; no project bundle or private seeds served; no beta claim |
| P04 Tri-browser capture | Package shared minimal capture; Safari macOS/iOS, Chromium macOS, Firefox desktop with consent; verify denied/revoked site permission and handoff | P02/P03; owner-controlled distribution accounts | Separate signed/package/device receipts. A Chromium pass does not complete Safari; Firefox is secondary, not silently dropped |
| P05 Operated core | Implement Next/React DOM over shared contracts; real identity, sessions, PostgreSQL, migrations, tenant isolation, encrypted secrets and ownership checks | P02; infrastructure selection | Cross-user negative tests, migration/restore/delete evidence, actual-role tests. Admin role cannot be selected from client input |
| P06 Exact observation | Author F7/FS2 capability/rights records and source fixtures; qualify selected-variant extraction and coalesced schedules | P05; permitted sources | End-to-end exact item observation and current-price history; ambiguity/403/CAPTCHA remain blocked, never a guessed price |
| P07 Attention delivery | Transactional outbox, source recheck, email provider, digest/quiet-time/timezone semantics and delivery reconciliation | P05/P06 | A real authorized test recipient receives correct notification while browser is closed; retry and unknown outcomes tested |
| P08 Controlled beta | Independent security and accessibility review, owner task sessions, support roster, source reliability and budgets; gradual cohorts | P04–P07 critical scope complete | Release-specific grader passes with external attestations. Noncritical Firefox distribution may remain separate, clearly unadvertised until qualified |
| P09 iOS app | Expo development build; native share extension/app groups, links, secure storage, push, offline reconciliation, accessibility and store review | Core API stable; P02/P05 | Actual signed device binary and TestFlight/store qualification. Web preview performance does not establish native performance |
| P10 Market decision layer | Canonical identity sidecar, ShoppingMission, broad retrieval, comparable routes, benefits, recommendation/alternative/Show all and Genie tools | Stable evidence/data rights; V2 contract approved | Cross-merchant holdouts, cost/identity assertions and real decision-effort study. V1 remains functional throughout |
| P11 Commercial augmentation | Rebate/provider protection product, obligor, terms, expected loss and liquidity, support and claims process | Counsel/partner approvals; P10 route model | Named routes and funded limits; price parity does not falsely claim delivery/warranty parity |
| P12 Execution and proxy | Merchant agreement, payment/legal role, exact approval, spending reservation, unknown-outcome reconciliation, refund/returns | P11 where augmentation is used; explicit separate authorization | E2–E4 scopes qualify individually. No test count enables spending by itself |

P execution packets refine the existing W01–W36 target and B01–B16 release slices. The specification register also has X01–X08 audit refinements; those are a separate namespace, not these P01–P12 execution packets. None of these views is an additive project budget. Plan labor once using a work allocation table; map overlapping deliverables back to their controlling W/B item. Estimates remain planning ranges until the real repository and integrations are measured.

## 30 · Chosen service baseline and substitution rules

For a small operated alpha, use one TypeScript modular application, a managed PostgreSQL service with point-in-time backup capabilities, object storage with per-class retention, a managed secret store, and an email provider with durable message IDs/status. Prefer PostgreSQL-backed jobs/outbox initially rather than adding Redis/Kafka merely because a diagram can contain them. Run browser acquisition separately with hard concurrency and egress isolation. A dedicated search engine is added only after measured retrieval needs exceed the qualified Postgres projection.

The following provider choices are a **procurement shortlist**, not accounts created or contracts approved: Vercel for the web/short API path; managed Postgres selected between a hosted Postgres/auth service and a separate Postgres + identity pair; S3-compatible evidence storage; transactional email with domain authentication, documented deduplication/status and deletion controls. Prefer the smallest provider set that can pass the actual data-isolation and recovery tests. The technical owner records selected plan, region, subprocessors, quotas, worst-case overage, exit/export route and tested versions. Unknown commercial limits are a purchase gate, not an invented $0 budget.

The owner approves fixed, metered and emergency spend limits separately. Billing alerts are warning signals; an application budget reservation and source kill switch must stop excess work. Every retry consumes actual cost. Do not assume a free hosting tier permits a commercial venture. Changing providers must preserve contracts, retention, data export, secret ownership and release evidence.

## 30 · Before public claims

The supported-services statement must say which exact browsers/OS versions, geographies, retailers, operations and evidence freshness are qualified. It must distinguish save-only, manually confirmed, automatically observed and account-connected functions. Marketing may not turn a store directory into seven working adapters or a generic page price into size-specific stock.

The release manifest records source commit, lockfile, SBOM/dependency checks, schema version, migration order, changed capabilities, oracle version, artifact hashes, tests, independent approvals and rollback. Generate preview from the same source tree that produces the release. Use backward-compatible API/schema evolution and a tested expand/migrate/contract sequence; do not drop old fields before clients stop depending on them.

## 30 · Default operational stopping behavior

On source drift, disable that capability and keep user intent. On suspected wrong prices, suppress downstream alerts before repair. On tenant/private-data exposure, revoke affected access and invoke the incident process. On unknown order submission, retain the spend reservation and reconcile; never retry blindly. On loss of the technical owner, stop new risk-bearing releases and leave only the capabilities the remaining operator can safely maintain. A silent abandonment of maintenance must not leave a service making increasingly false claims.

# 31. Actual implementation audit and qualification status

## 31 · What changed in this build

The previous passing suites did not prove the release was safe for a blind nontechnical handoff. This revision found and corrected actual gaps: project verifier modules were bundled into the consumer script despite separate navigation; a frozen prototype clock could mislabel old content; each viewer inherited another person's Wallet/membership defaults; and DNS validation was not bound to the network connection. New behavior cases and package boundaries now cover these defects.

The consumer and private project bundles now have separate dependency closures. The public Drop cannot serve the project HTML/JS. Wall-clock state governs freshness and expiry. Public seed records identify real merchants/products but begin as dated, unqualified references, not confirmed live observations. Wallet starts empty, memberships false, and imports require ownership review. Legacy browser state is preserved under its old key, not silently migrated into another person's account.

The URL fetcher uses exact allowed hosts, approved-host configuration, validated/pinned public DNS, TLS hostname verification, a total timeout, redirect checks, body limits and typed failures. Empty/missing values do not become zero; generic/multiple/aggregate offers do not establish exact selected-variant price or stock. The API remains disabled by default because this code is not a distributed, authenticated, rate-limited production acquisition service.

The capture path preserves a resolved retailer URL and the original creator URL separately. Local fallback keeps the user's intent without claiming successful resolution. Three unsigned extension targets pass the shared minimal capture contract. A handoff opens a review form rather than silently enrolling a watch. The mobile Saved toolbar was corrected after a responsive regression; the failed run is retained. UI tests now identify the selected item's ID rather than assume visual sort order equals storage order, and exercise the actual deletion-confirmation dialog.

## 31 · Capability ledger

| Capability | Actual implementation | Qualification / missing work |
|---|---|---|
| Shopping Home/6 views | Executable TS/DOM; local save/edit/sort/lifecycle/Wallet/follow/import/export | Narrow Chromium DOM tests; actual-origin browser persistence/CSP and Safari/iOS remain untested in this environment |
| User privacy boundary | No private founder Wallet/card/membership defaults; code fields not accepted | Real auth, encrypted secret storage, account isolation and deletion remain production work |
| Product data | Real source URLs and historical source-reported references with explicit unqualified status | No universal product catalog; source snapshots are not fresh exact-variant quotes |
| Source HTTP functions | Actual Node functions with bounded controlled fetch, default disabled | No hosted Vercel pass; live selected-variant acquisition not qualified; cannot advertise monitoring |
| Notifications | Rule/episode/reference replay and local records | No email provider, closed-browser scheduler or guaranteed delivery |
| PWA | Web manifest and shell-only service worker | Actual installation/update/offline/push behavior on iOS not qualified; no background crawler |
| Safari/Chromium/Firefox capture | Real shared JS with separate manifests and unsigned packages | No real extension-runtime/signing/distribution pass; browser administration blocked this runner's extension inspection |
| Project rubric | Private original39 requirements plus full main-spec registers and fail-closed release grader | Reference tests are not complete requirement proofs or independent review |
| Final application family | Lifecycle and migration contracts | Next/Expo production code, native iOS share target and Android app are not delivered as fictional shells |
| Backend languages | Same bounded eligibility kernel in TS/Node, Python and Go measured | No application benchmark; Rust/Bun adapters not executed; no native/UI performance extrapolation from Linux kernel |
| Commercial/purchase | Full E0–E4 design and qualified rollout plan | No affiliate approval, rewards funding, insurance/protection product, actual purchase or proxy service |

## 31 · Environmental results are not software passes

The local Node HTTP server served the compiled files and API defaults to an HTTP client. Chromium navigation to localhost returned an administrator policy block. The browser extension manager was also blocked. Those restrictions were not bypassed. DOM tests instead ran an explicitly isolated document with mocked Storage and remote-media delivery. This is useful UI evidence but cannot establish real-origin persistence, CSP runtime, service-worker behavior or hosted Vercel routing.

The offline profile intentionally remains blocked until that actual-origin evidence exists. The narrower reference profile can pass without mislabeling the missing integration. Safari, Firefox, Apple signing, native iOS, live sources, production data and mail require new receipts on the exact release artifacts. This package does not include a hosted URL or a paid deployment.

## 31 · What the sibling may validate now

Use the packaged preview for comprehension, navigation, manual capture, variant editing, price-evidence interpretation, personal-value entry burden and retailer-follow preferences. Use real shopping needs and permitted public URLs. Do not enter secrets. Do not ask the owner to certify backend reliability, legal classification, cryptography or marketplace completeness. V2 decision compression can be evaluated as a clearly labeled structured concept/concierge task, not by falsely displaying a completed live broad search.

# 32. All-request coverage and controlling decisions

This register answers what was requested, where it is defined or implemented, and what remains unqualified. “Covered” means the request has an explicit design, implementation or blocked-state disposition; it does not mean every future capability has shipped. The earlier pitch-style business dossier is not the controlling definition.

| ID | Request / controlling interpretation | Artifact or implementation | Current disposition |
|---|---|---|---|
| A01 | Real business venture, not a visionary pitch | Full integrated specification §§1–3, operating/commercial chapters, owner runbook | Services, counterparties, roles, money, support and lifecycle defined; no company/account formation implied |
| A02 | Shop + Honey/C1 as a shopping home | Home/Saved/Stores/Wallet/Updates app, UX and mission chapters | Home is the primary destination; no fabricated universal search |
| A03 | Eliminate search fatigue and single-vendor reliance caused by effort | Mission/decision-compression model and founder protocol | V2 goal; test whether default seller truly remains best rather than penalizing it |
| A04 | All product categories; simple product/store URL intake | Category profiles, intake, source policy, preview capture | Local saves work; arbitrary automated extraction remains unqualified |
| A05 | Product tree, same-product multi-seller identity | Models/variants/instances/bundles/offers, versioned sidecar and contradictions | Full target defined; retailer-local V1 maintained |
| A06 | Owned search plus discovery outside the index | SearchIntent, index/discovery split, evidence and ranking rules | V2 planned; not a preview search engine |
| A07 | Personal views, memberships, preferences, Wallet and projects | Workspace/entitlement/quote models, privacy and UI | Manual user-entered data in preview; no inherited founder membership or account connection |
| A08 | Price history, forecasting and more | Observation history, deal/forecast/abstention/evaluation design | Dated evidence only now; no synthetic current history or buy/wait forecast |
| A09 | Promo/deal discovery and alerting | Brand Watch, source taxonomy, schedule/outbox and rules | Public historical promotion references; continuous ingestion/email not operated |
| A10 | Affiliate model including non-affiliate winners | Commercial lifecycle, route comparison, attribution constraints | Direct merchant links; no fake affiliate enrollment or settled revenue |
| A11 | External AI / BYOK / local model; avoid platform inference tax | ProviderProfile/tool/API design | V1 deterministic; external-client qualification remains V2 work, no subscription-cookie reuse |
| A12 | Aggressive coverage without endless broken agents | Evidence-first acquisition, bounded repair, review, canaries/rollback | Hardened source functions default off; qualified hosts still need policy, auth/rate limits and live tests |
| A13 | Proxy sale / insurance-like amenity parity | E0/E0A/E1–E4 and commercial parity contract | Design, economics, obligors and legal gates; no guarantee or insurance sold |
| A14 | Five curated + ten random stores, not MVP | Frozen sampling, holdouts, separate F7/FS2, identity corpus | Protocol retained; no fabricated sampled results or substitution of failed stores |
| A15 | Reconcile sibling PRD without destroying full venture | Original 39 numbered requirements, RC decisions, V1/V2/V3 staging | Source PRD preserved, owner additions explicitly separate |
| A16 | Every seed/vendor/data must be real | Real retailer/product URLs with provenance; historical baseline flags; source endpoints | No made-up catalog. Dated or unqualified observations cannot masquerade as live. Private wallet starts empty |
| A17 | Traceability project-side, not shopper-side | Separate private project-dist + full registers + grader dashboard | Public bundle now excludes project code, not merely its navigation |
| A18 | Tests/specs define immutable behavior before code | BC candidate, oracle lock, change taxonomy, CI/trust-root contract | Executable fail-closed grader; independent semantic review/signing not invented |
| A19 | Polished nontechnical sibling handoff; assume no future chats | START_HERE, owner runbook, actual-status ledger, decision cards, implementation packets | No credential/account/budget assumptions; no technical diagnosis delegated to owner |
| A20 | Version audit and ZIP rather than lone PDF | versions.json, source-byte inventory, VERSION_AUDIT | PRD-1.2 / SPEC-1.3.0 / DROP-1.3.0 / BC-1.0.0 / EXT-0.1.0 separate; production unreleased |
| A21 | Lifecycle stack matrix, mobile/web/PWA/extensions | Lifecycle architecture decision + platform seams + reuse plan | Next/React DOM, WXT-family WebExtensions, Expo/RN proposed production family; existing DOM preview not mislabeled Next app |
| A22 | Python/TS vs Go/Rust speed and migration | Actual common-kernel benchmark and whole-workload qualification | Node/Python/Go measured locally; Rust/Bun not available; no invented global speed multiplier |
| A23 | Safari + Chromium primary; Firefox secondary | Tri-browser source packages, platform contract, explicit gate profiles | Unsigned packages created; real browser/device/distribution evidence not available here |
| A24 | macOS/iOS primary; Windows secondary; Linux near-zero audience | Client matrix vs server-host distinction | Apple-first target honored. Android/Windows stereotypes not adopted as market evidence; web compatibility retained |
| A25 | Native alternative or low-friction prototype translation | Reuse matrix, native escape hatches, data/API migration and benchmark gates | Shared behavior/contracts reusable; UI, platform lifecycle, storage and performance require requalification |
| A26 | External engineering/product practices when compatible | NIST/ASVS/SLSA/branch protection, accessibility, Apple/Mozilla policies and conflict ledger | Applied as scoped controls; no certification or universal best-framework claim |
| A27 | Use subagents to speed work | Bounded parallel work-packet design | No subagent-launch tool was available in this session. No delegated review or independent agent work is claimed |
| A28 | Complete project plan, design, schemas and verification | Integrated PDF/MD, contracts/SQL, W/B/X maps, acceptance and release profiles | Full target preserved; production database/auth/email/native apps remain explicitly unbuilt |
| A29 | Show what works / isn’t built / is broken and what to validate | Actual-status ledger and founder task protocol | Fresh local evidence and environmental failures separated; no green total hides a critical gate |

## 32 · Resolved contradictions

The source's Chrome save button remains a historical source requirement. The owner's latest Safari/Chromium primary and Firefox secondary requirement expands client scope; it does not retroactively change the source text. Source PRD1.2, specification1.3.0 and Drop1.3.0 are independent objects. “Set and forget” refers to a complete transfer of operating knowledge, not permission to run an unmaintained retail data service. A target of all categories is not an infinite supported-source guarantee. A visible high score is not authority to spend, publish private data or make a protection promise.

The owner wants broad selection compressed into few choices, not a hidden pay-to-rank affiliate funnel. The best familiar vendor can win if it actually has the best eligible route. Insurance-like pooling may be economically possible, but the company cannot become an unlicensed risk carrier by changing a label. No cheap-to-premium parity claim is made without separating price, actual delivery, returns, warranty, obligor and residual uncertainty.

# 33. Measured backend kernel and performance boundaries

These are actual local measurements, not vendor benchmark marketing or estimates. The measured operation is a stateless eligibility predicate, **not** the complete price-watch state machine. Each timed batch performs400,000 evaluations after loading20,000 rows;3warm-ups and9timed batches. All three implementations produced count108,660 and sum651,521,420. The fixture hash and raw samples are in evidence/benchmarks.json.

| Runtime actually run | Median batch, ms | Batch range, ms | High-water RSS, KiB | Checksum |
|---|---:|---:|---:|---|
| v22.16.0 | 22.983 | 22.373–24.961 | 41,824 | matches |
| 3.13.5 | 27.989 | 27.319–29.337 | 12,328 | matches |
| go1.23.2 | 0.578 | 0.564–0.711 | 6,768 | matches |

Rust and Bun were not run because the runtime/compiler was unavailable. Source adapters are provided where authored; their performance is unknown. Installed versions describe the test environment and are not a recommendation to deploy an old patch.

Input parsing is outside the timed batch. RSS includes the runtime and fixture data. Runs were sequential on one shared unpinned Linux x86_64 host; idiomatic object/array/struct representations differ. Batch times are not individual HTTP request percentiles, and process startup elapsed time is not a cold-start distribution. This result justifies investigating a compiled eligibility/ingestion kernel when it dominates total cost; it does not justify rewriting ordinary network-bound API handlers.

For the deployment decision, measure authenticated request + PostgreSQL work, source parsing, bounded network fan-out, queue/outbox replay, cold start, steady memory, errors/timeouts and operating cost under the same contract. For UI/client migration, test actual iOS/macOS interactions separately. No valid inference turns a Linux Go loop result into Safari, React Native, supplier latency, retained user value or cloud-cost guarantees.

Qualification template: pin implementation commit, runtime/compiler flags, CPU/memory allocation, load generator, dataset, cache state, connection pools and measurement horizon; verify equal outputs; run repeated steady and burst workloads; report latency/error/resource distributions with invalid/missing data; compute component contribution; shadow traffic without consequential double effects; approve a reversible substitution only if conformance and measured economics justify maintenance burden.

