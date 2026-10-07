# CI and independent oracle enforcement

These files are implementation templates, not proof repository protection is enabled. No remote repository was modified in this delivery.

1. Technical owner imports the kit into an owner-controlled repository; preserve imported source hashes and history.
2. Independent reviewer reads BC, source interpretations, negative cases and unresolved scope. Reviewer controls `behavior/`, protected acceptance adapters, grader code and the trusted CI workflow. Pin oracle lock digest outside the implementation workspace.
3. Configure rulesets requiring these reviews, required checks, stale approval dismissal and restricted bypass. Protect the ruleset, CODEOWNERS and workflow paths. List only real owner identities; do not leave placeholders and assume they enforce anything.
4. Untrusted PR jobs receive read-only repository access, no deployment/cloud/signing/email credentials and a bounded isolated runner. Do not use pull_request_target to execute untrusted branch code with privileged tokens.
5. A trusted base-branch verifier checks the pinned oracle and reruns acceptance against the candidate implementation. Never trust a candidate-provided JSON report without independently running/validating it. Keep the verifier and expected fixtures read-only or outside the candidate checkout; a local hash check alone is not this boundary.
6. Approval/signing jobs execute separately after required tests. Pin third-party actions to reviewed commit digests and dependencies to reviewed lockfiles. Generate an SBOM and provenance tied to the exact artifact. Scan secrets, dependencies and licenses; a tool's green output is scoped evidence, not a blanket certification.
7. A release attestation contains the entire consumer deployment manifest digest or exact extension/binary digest, scope and expiry. Reviewer public keys have explicit allowed scopes. A source-rights reviewer does not acquire authority to approve cryptography or insurance merely by having a key.
8. Verify an intentionally failing PR, a modified oracle, altered report, missing receipt and stale binary are blocked. Keep that denial evidence. The owner can read PASS/BLOCKED but cannot self-certify the missing technical gate.

Use `python grader/run.py --profile reference` for local reference status. `offline` additionally demands actual-origin browser evidence. Higher profiles require independent external attestations. Expected missing evidence exits2; failing test execution exitsnonzero. Never use `|| true` to pass a deployment pipeline. A reporting job may collect a blocked report while preserving the failing status.
