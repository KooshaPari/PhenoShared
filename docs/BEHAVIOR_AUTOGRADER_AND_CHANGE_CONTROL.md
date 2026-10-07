# Behavior-first execution and grading contract — GRAD-013

## The maze has an owner

The owner defines the desired outcome and constraints. Product interpretation turns that intent into explicit, reviewable behavior. Specifications and acceptance criteria define the maze. Verifiers measure whether an implementation stayed inside its walls. An implementation agent is not allowed to move a wall just because the current path is difficult.

This is a governance model, not a claim that a finite test suite can completely express human intent. Both the interpreter and the oracle can be wrong. The goal is to identify and correct those errors through a separate, evidence-backed change path before they become hidden product behavior. Freezing a hallucinated rule indefinitely would be as bad as letting an agent rewrite it casually.

## Authority and records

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

## Immutable layers and allowed changes

Behavioral acceptance vectors, security/financial invariants and the source requirement record are protected. Implementation unit tests may evolve with internal design, but may not replace protected externally observable acceptance. Interface adapters may change after an approved rename or version negotiation; behavior vectors remain stable when behavior is unchanged. Visual tests can change with reviewed UI design, but deleting a focus/accessibility check to accept a screenshot is a behavioral regression.

Every change request uses one of: **behavior change**, **interface-only change**, **oracle defect**, **fixture/source evolution**, **implementation refactor**, or **editorial correction**. Required fields are reason, source evidence, competing interpretations, affected requirements/tests/data/API/clients, expected before/after outcomes, migration/rollback and approvals. A price parser accepting commas without a locale model is a behavior change, not an editorial fix. Renaming an API can still be a breaking interface change even if the business rule is unchanged.

For a suspected oracle defect, the implementer supplies a minimal counterexample and stops only the dependent task. An independent reviewer decides whether the test or implementation is wrong. The old failed result stays in history. Research-driven semantics enter the specification first; tests follow the approved semantics; code then conforms. No automatic “repair tests” command is allowed on protected paths.

## Technical enforcement

`behavior/oracle.lock.json` pins the candidate acceptance content, protected reviewer suite and selected verifier inputs. `grader/run.py` recomputes hashes and checks current implementation receipts. This detects local drift; it does not create a trust root. If an agent can edit the lock, grader and tests together, it can forge a perfect score. Before autonomous consequential work, the owner places the expected lock digest and reviewer keys in a separately administered protected CI/repository configuration.

Use protected branches/rulesets with required independent reviews, code owners for oracle/spec changes, required checks, stale-review dismissal and restricted bypass. Do not run untrusted pull-request code with production signing secrets. Default CI permissions are read-only; deployment/signing environments have separate approvals. CODEOWNERS alone is not enforcement. A generated workflow is a template until an administrator actually applies and tests the rules. [S53, S54]

Signed attestations bind reviewer identity/role, scope, exact deployment or target-extension artifact manifest hash, reviewed and expiry times, independence and result. The offline kit contains no production private key and creates no human approval. The grader rejects missing trust roots, bad signatures, wrong artifact/scope, expired receipts and a declared non-pass. Signatures prove who endorsed a record, not that the record's semantics are true. SLSA-style provenance similarly needs a trusted builder/policy, not merely a SHA256 printed by the author. [S55]

## Grading profiles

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

## Test design and oracle independence

Use examples, properties, metamorphic cases, state-machine traces, cross-implementation conformance, fault injection and held-out source cases. For matching, include near negatives, quantity/region/condition contradictions and cluster consistency, not just easy identifier matches. For notifications, include duplicate/out-of-order observations, quiet-hour revalidation, unknown provider outcomes, same-price bounce, expiry edits, timezone changes and retry after crash. For money, include null values, exact minor units, unsupported currencies, gift-card consumption and future rewards. For acquisition, include rebinding, mapped IPv6, redirect downgrade, slow body, size limit and conflicting markup. Synthetic tests stay out of the shopper seed.

The deliverable's added acceptance checks expose known historical weaknesses: null becoming zero, first-offer selection, broad sold-out text, private profile leakage, project-code bundling and a fixed clock. Counterexamples demonstrate sensitivity to those shortcuts. They are not a complete mutation score or proof against a malicious implementer. A mature CI program adds targeted mutation testing and withheld adversarial fixtures whose expected labels the implementer cannot edit.

## Progress without score gaming

Report definition coverage, implementation existence, behavioral verification, integrated journey, external qualification and business readiness separately. Use the exact scope version as denominator. Do not score a requirement as shipped because its symbol name appears in a file. More tests can increase coverage without increasing customer capability; more requirements can increase the denominator without reducing delivered work. Record actual changes since the last report, not repeated unchanging trees.

The useful review is: what user outcome became possible, what safety or failure mode became controlled, what evidence changed, and which explicit gate remains blocked? An offline count is an engineering result. A shopper seeing a working save→exact observation→real alert loop is another kind of result. Owner use is not independent external validation. No one metric may erase those distinctions.

## Agent work packet and stop rules

Each packet includes release/profile, objective, exact allowed paths, protected paths, linked intents/requirements/oracles, expected artifacts, commands, negative cases, resource/network/spend limits, evidence format, rollback and escalation. Agents may parallelize disjoint implementation tasks against a frozen contract. They may not concurrently rewrite shared schemas or grade their own semantic changes as approved. Integration has one accountable owner.

On missing credentials, prohibited source access, budget exhaustion, ambiguous payment outcome, invalid oracle hash or leaked private data: stop the affected operation, retain a redacted receipt, and raise a named issue. Do not broaden privileges, purchase services, fabricate missing data or relax a criterion. Continue unrelated authorized tasks where their dependency gates remain true.

The current reference profile is separate from offline: administrator restrictions prevented actual-origin Chromium navigation, so offline and all dependent release profiles remain blocked. Native iOS has no delivered binary and cannot pass by hashing the web app. Firefox remains a secondary release scope rather than silently inheriting Chromium approval.

## Evidence binding

Signed review records bind the complete artifact manifest, the externally pinned oracle-lock digest, the exact evidence digests, authorized reviewer scope and expiry. A valid signature proves who endorsed the receipt, not that the underlying implementation is correct. The trusted runner must execute the protected checks itself. Grader self-test receipts bind the current grader source hash; stale receipts are rejected.
