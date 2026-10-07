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
