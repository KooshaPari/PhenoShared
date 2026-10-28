# Engineering methods with evidence

These are implementation practices, not a declaration that every possible methodology is followed or that all product work is finished.

| Practice | Concrete application | Current limitation |
|---|---|---|
| BDD / acceptance-driven | Executable Given/When/Then HTTP journeys plus unchanged FA assertions | Only implemented watch/access slice |
| Specification-driven (SDD) | Protected PRD/spec/schema/trace authority, preserve IDs and exact bytes | Contract decisions require independent review |
| Contract-driven (CDD) | AJV request/response validation and Schemathesis positive/negative generated HTTP cases | Watch operations, manual captures and Wallet reads; documented 503 is not capability success |
| Component-driven (CDD) | Transport/application/domain/PostgreSQL boundaries and dependency checks | React service-backed client is unbuilt |
| Test-driven (TDD) | Run discovered empty-cursor regression red, fix it, rerun green | Not retroactively claimed for every inherited line |
| Domain-driven (DDD) | Named contexts, explicit unknown/provenance/ownership semantics, pure watch projection | Strategic boundaries are candidates; full domain model unbuilt |
| Security/privacy-driven | Least privilege, forced RLS, owner/session isolation, redacted errors, no public hooks | Native role-login, secret lifecycle and Wallet still need work |
| Property-based | Seeded generated requests from unchanged OpenAPI | Bounded examples, not exhaustive proof |
| Mutation testing | Valid optimistic-version, receipt-replay and metadata-rescheduling deletion-owner-context and operation-explanation and preferences-version and retailer-cursor mutants against real behavior tests | Seven targeted mutations, not complete mutation coverage |
| Architecture-driven | ADR, inward dependencies, no cycles/core SQL/test imports | Fitness checks do not replace review |
| Reliability-driven | Atomic receipt/write and rollback; next outbox/reconciliation boundary specified | Process crash, restore and durable workers unbuilt |
| Observability-driven | Source-bound evidence receipts, statuses and explicit coverage denominators | Production metrics and tracing unbuilt |
| Risk-driven / threat modeling | Cross-owner writes, forged ownership, revocation, malformed input, retries, stale edits | Wider threat model and external review pending |
| Evidence-driven delivery | Full protected suite retains failed/blocked cases; $0 and source authority boundaries | No green local result authorizes release |
| Accessibility / user-centered | Existing protected keyboard/layout checks; native Apple qualification retained | Current browser runtime and device lane unavailable |
| AI-assisted exploration | Alumnium + explicit independent storage assertions on local synthetic preview | Browser and configured local model required; not new-client acceptance |

## Commands

```sh
cd services/core
npm ci --ignore-scripts
npm test
python3 -m venv /tmp/shopping-home-qa
/tmp/shopping-home-qa/bin/pip install -r quality/requirements.txt
/tmp/shopping-home-qa/bin/python quality/run.py
```

`quality/run.py` runs deterministic service/architecture/BDD tests, schema generation, targeted mutations, native PostgreSQL smoke and Alumnium exploration. It emits a timestamped input-hashed receipt under private `agent-progress/runs/`. Missing native DB or exploration prerequisites produce BLOCKED and a nonzero final status, never a skipped-success. Generated requests remain in an exclusively synthetic loopback database. No merchant calls, email sends or cloud resources are provisioned.

The schema lane validates documented statuses, content types, response schemas and absence of server errors. It retains generated paths/headers/query/body. Most random IDs will produce a legitimate 404; BDD and protected scenarios exercise known owned resources. Generated negative acceptance is not universally rejected by these checks: semantic negative invariants remain in BDD/FA. Known unbuilt capabilities are evaluated by the full protected corpus.

Alumnium exploration uses the existing Drop preview on its actual local HTTP server, with external HTTPS blocked. It must use an explicitly configured local `ALUMNIUM_MODEL=ollama/...` to stay within current $0 authorization. Model availability is checked by the actual attempt; no cloud credential/session is reused. Screenshot hosting and debug environment logging are disabled. An AI assertion is supplementary; explicit storage assertions check the result. This lane does NOT establish authenticated UI-to-service behavior, because that client is not built.

Install QA in a separate disposable environment on new runners. Exact top-level QA versions are pinned; `environment.freeze.txt` records this run's resolved environment for reproduction, not a security support policy. Dependency auditing, protected external CI configuration, independently controlled oracle adoption and real device/native PostgreSQL qualification remain open obligations. No CI admin protection is claimed from repository files.

Private embedded-database test files run with Node test concurrency 1, including the mutation baseline. This bounds cold PGlite memory under the 8 GiB work environment; it does not serialize the within-test concurrent HTTP commands or replace the native multi-connection lane. Each valid mutant then runs its named relevant test file after the full mutation baseline. The initial two unexplained test-process exits and cgroup OOM counters are retained in the retailer diagnostic receipts.
