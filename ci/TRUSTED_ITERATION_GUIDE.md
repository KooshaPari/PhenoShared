# Trusted grading is configured, not declared

This guide does not configure a repository, grant authority or install an action. P02 remains blocked until an administrator applies and tests the controls.

## Local agent feedback

Run `python3 tools/agent_check.py run --tier fast` in a reviewed disposable environment. It verifies candidate locks, copies the source into a temporary build tree, runs fresh checks and writes a unique evidence folder. This is useful low-latency feedback, not independent attestation. A candidate that can edit the wrapper and its lock can forge local grading; that is why protected CI is separate.

## Merge review

The protected branch/ruleset must require the full unfiltered suite and relevant integration/device checks. Dismiss stale approvals after material changes; restrict bypass and prevent the implementer from merging its own protected-oracle change. CODEOWNERS alone is not enforcement. [AS3]

Use a trusted base checkout and independently pinned lock digest to supply the verifier and acceptance expectations. Put candidate implementation in a separate workspace. Run candidate tests/builds without production secrets or write tokens. The trusted verifier validates case completeness, outcomes and artifact/input/evidence hashes. Never accept a candidate's supplied pass counter as the result of a trusted run.

Do not combine privileged `pull_request_target` execution with checkout/execution of untrusted pull-request code. Avoid privileged follow-up jobs that ingest arbitrary candidate artifacts as executable scripts. Pin reviewed CI dependencies to verified immutable revisions, fetched by the administrator; no invented action SHA is supplied here. [AS4]

## Change review

Protect both original `behavior/oracle.lock.json` contents and additive `agent/baseline.lock.json` contents. Changes go through an independently reviewed semantic/interface/oracle-change request. The reviewer may decide the frozen oracle is wrong; preserving a known incorrect oracle is not correctness. Keep the failed old run and bind the new approved expectation to a new baseline version.

## Release review

Use the inherited `grader/run.py` profiles only from an appropriately trusted runner with current profile-specific evidence and reviewer authority. The new fast harness never issues a release attestation. Live market data, source permissions, regulated protection, device signing and real customer outcomes cannot be synthesized by CI.

The current root `RELEASE_MANIFEST.json` checks this delivery snapshot. During ordinary coding it will intentionally show changed implementation files. Do not recalculate it to conceal changes, and do not treat that expected snapshot drift as authorization to alter protected behavior. Create a new release inventory only at a reviewed release cut.
