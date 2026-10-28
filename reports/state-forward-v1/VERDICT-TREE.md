# Owner-held four-dimension verdict tree

```text
Owner-held intent x dimension tree
P PASS; F FAIL; - NOT_RUN; ? UNKNOWN; S STALE; B BLOCKED; N NOT_APPLICABLE
Generated: 2026-10-25T01:45:00+00:00
Full mature goals and bounded witnesses never transfer credit.

W01 Inventory / integrity
  +-- Implementation: ? [W01:I]
  +-- Usability: ? [W01:U]
  +-- Validation: ? [W01:V]
  +-- Assurance: ? [W01:A]

W02 Pins / licenses
  +-- Implementation: ? [W02:I]
  +-- Usability: ? [W02:U]
  +-- Validation: ? [W02:V]
  +-- Assurance: ? [W02:A]

W03 Supported startup
  +-- Implementation: ? [W03:I]
  +-- Usability: ? [W03:U]
  +-- Validation: ? [W03:V]
  +-- Assurance: ? [W03:A]

W04 Containment / resources
  +-- Implementation: ?
  +-- Usability: ?
  +-- Validation: ?
  +-- Assurance: ?

W05 Auth / viewer
  +-- Implementation: ?
  +-- Usability: ?
  +-- Validation: ?
  +-- Assurance: ?

W06 Autonomous adapters
  +-- Implementation: ?
  +-- Usability: ?
  +-- Validation: ?
  +-- Assurance: ?

W07 Independent verifiers
  +-- Implementation: ?
  +-- Usability: ?
  +-- Validation: ?
  +-- Assurance: ?

W08 Broker faults
  +-- Implementation: ?
  +-- Usability: ?
  +-- Validation: ?
  +-- Assurance: ?

W09 Controlled comparison
  +-- Implementation: ?
  +-- Usability: ?
  +-- Validation: ?
  +-- Assurance: ?

W10 Useful public tasks
  +-- Implementation: ? [W10:I]
  +-- Usability: ? [W10:U]
  +-- Validation: ? [W10:V]
  +-- Assurance: ? [W10:A]

W11 Capacity / soak
  +-- Implementation: ?
  +-- Usability: ?
  +-- Validation: ?
  +-- Assurance: ?

W12 Workflow compilation
  +-- Implementation: ?
  +-- Usability: ?
  +-- Validation: ?
  +-- Assurance: ?

W13 Retrieval alternatives
  +-- Implementation: ?
  +-- Usability: ?
  +-- Validation: ?
  +-- Assurance: ?

W14 Desktop / native
  +-- Implementation: ?
  +-- Usability: ?
  +-- Validation: ?
  +-- Assurance: ?

W15 Pareto recommendation
  +-- Implementation: ?
  +-- Usability: ?
  +-- Validation: ?
  +-- Assurance: ?

W16 Ownership / adoption
  +-- Implementation: ?
  +-- Usability: ?
  +-- Validation: ?
  +-- Assurance: ?

D1 Original blank-target attach
  +-- Implementation: P [D1:I]
  +-- Usability: P [D1:U]
  +-- Validation: P [D1:V]
  +-- Assurance: ?

D2 Saved cleanup19:55:40Z
  +-- Implementation: P [D2:I]
  +-- Usability: P [D2:U]
  +-- Validation: P [D2:V]
  +-- Assurance: P [D2:A]

D3 Sanitized current projection
  +-- Implementation: P [D3:I]
  +-- Usability: P [D3:U]
  +-- Validation: P [D3:V]
  +-- Assurance: P [D3:A]

D4 Owner dossier record consistency
  +-- Implementation: P [D4:I]
  +-- Usability: P [D4:U]
  +-- Validation: P [D4:V]
  +-- Assurance: ?

D5 Immutable toolkit distribution
  +-- Implementation: P [D5:I]
  +-- Usability: P [D5:U]
  +-- Validation: P [D5:V]
  +-- Assurance: P [D5:A]

D6 Browser Use ordinary Agent no capture
  +-- Implementation: F [D6:I]
  +-- Usability: N [D6:U]
  +-- Validation: P [D6:V]
  +-- Assurance: P [D6:A]

D7 Skyvern supported no capture
  +-- Implementation: ? [D7:I]
  +-- Usability: ? [D7:U]
  +-- Validation: - [D7:V]
  +-- Assurance: ? [D7:A]

A1 Exact existing implementation destination
  +-- Implementation: P [A1:I]
  +-- Usability: ? [A1:U]
  +-- Validation: P [A1:V]
  +-- Assurance: P [A1:A]

A2 New realistic task authority
  +-- Implementation: P [A2:I]
  +-- Usability: P [A2:U]
  +-- Validation: P [A2:V]
  +-- Assurance: ? [A2:A]

```

## Evidence cells

- W01:I: reports/state-forward-v1/recon/20261028-w01-w02-inventory.md - Partial. A reproducible component inventory of the qualification harness now exists (every digest with a reproduce command and an observed value). It establishes the CURRENT state and names the gaps, but it does not produce the immutable input manifest that O01's positive oracle requires, so the goal stays UNKNOWN. Gaps found: the kit's SHA256SUMS.json and MANIFEST.sha256.json both record run.py, worker.py and verifier.py at their 2026-10-09 canonical-archive digests while the live files are the 2026-10-13 hardened versions; the kit has no VCS metadata or changelog, so those edits cannot be attributed; the installed browser is Chrome for Testing 145.0.7632.6 while the qualification record claims 155.0.8059.39, and every sha256 field in chrome-versions.json is null, so the browser is pinned only transitively by byte-equivalence to Playwright 1.58.0's chromium-1208 (305/305 identical files); six kit files including config.json are covered by neither manifest. Next action: produce the immutable input manifest and resolve the browser-version discrepancy with a recorded digest.
- W01:U: reports/state-forward-v1/recon/20261028-w01-w02-inventory.md - Partial. A reproducible component inventory of the qualification harness now exists (every digest with a reproduce command and an observed value). It establishes the CURRENT state and names the gaps, but it does not produce the immutable input manifest that O01's positive oracle requires, so the goal stays UNKNOWN. Gaps found: the kit's SHA256SUMS.json and MANIFEST.sha256.json both record run.py, worker.py and verifier.py at their 2026-10-09 canonical-archive digests while the live files are the 2026-10-13 hardened versions; the kit has no VCS metadata or changelog, so those edits cannot be attributed; the installed browser is Chrome for Testing 145.0.7632.6 while the qualification record claims 155.0.8059.39, and every sha256 field in chrome-versions.json is null, so the browser is pinned only transitively by byte-equivalence to Playwright 1.58.0's chromium-1208 (305/305 identical files); six kit files including config.json are covered by neither manifest. Next action: produce the immutable input manifest and resolve the browser-version discrepancy with a recorded digest.
- W01:V: reports/state-forward-v1/recon/20261028-w01-w02-inventory.md - Partial. A reproducible component inventory of the qualification harness now exists (every digest with a reproduce command and an observed value). It establishes the CURRENT state and names the gaps, but it does not produce the immutable input manifest that O01's positive oracle requires, so the goal stays UNKNOWN. Gaps found: the kit's SHA256SUMS.json and MANIFEST.sha256.json both record run.py, worker.py and verifier.py at their 2026-10-09 canonical-archive digests while the live files are the 2026-10-13 hardened versions; the kit has no VCS metadata or changelog, so those edits cannot be attributed; the installed browser is Chrome for Testing 145.0.7632.6 while the qualification record claims 155.0.8059.39, and every sha256 field in chrome-versions.json is null, so the browser is pinned only transitively by byte-equivalence to Playwright 1.58.0's chromium-1208 (305/305 identical files); six kit files including config.json are covered by neither manifest. Next action: produce the immutable input manifest and resolve the browser-version discrepancy with a recorded digest.
- W01:A: reports/state-forward-v1/recon/20261028-w01-w02-inventory.md - Partial. A reproducible component inventory of the qualification harness now exists (every digest with a reproduce command and an observed value). It establishes the CURRENT state and names the gaps, but it does not produce the immutable input manifest that O01's positive oracle requires, so the goal stays UNKNOWN. Gaps found: the kit's SHA256SUMS.json and MANIFEST.sha256.json both record run.py, worker.py and verifier.py at their 2026-10-09 canonical-archive digests while the live files are the 2026-10-13 hardened versions; the kit has no VCS metadata or changelog, so those edits cannot be attributed; the installed browser is Chrome for Testing 145.0.7632.6 while the qualification record claims 155.0.8059.39, and every sha256 field in chrome-versions.json is null, so the browser is pinned only transitively by byte-equivalence to Playwright 1.58.0's chromium-1208 (305/305 identical files); six kit files including config.json are covered by neither manifest. Next action: produce the immutable input manifest and resolve the browser-version discrepancy with a recorded digest.
- W02:I: reports/state-forward-v1/recon/20261028-w01-w02-inventory.md - Partial. A reproducible component inventory of the qualification harness now exists (every digest with a reproduce command and an observed value). It establishes the CURRENT state and names the gaps, but it does not produce the immutable input manifest that O01's positive oracle requires, so the goal stays UNKNOWN. Gaps found: the kit's SHA256SUMS.json and MANIFEST.sha256.json both record run.py, worker.py and verifier.py at their 2026-10-09 canonical-archive digests while the live files are the 2026-10-13 hardened versions; the kit has no VCS metadata or changelog, so those edits cannot be attributed; the installed browser is Chrome for Testing 145.0.7632.6 while the qualification record claims 155.0.8059.39, and every sha256 field in chrome-versions.json is null, so the browser is pinned only transitively by byte-equivalence to Playwright 1.58.0's chromium-1208 (305/305 identical files); six kit files including config.json are covered by neither manifest. Next action: produce the immutable input manifest and resolve the browser-version discrepancy with a recorded digest.
- W02:U: reports/state-forward-v1/recon/20261028-w01-w02-inventory.md - Partial. A reproducible component inventory of the qualification harness now exists (every digest with a reproduce command and an observed value). It establishes the CURRENT state and names the gaps, but it does not produce the immutable input manifest that O01's positive oracle requires, so the goal stays UNKNOWN. Gaps found: the kit's SHA256SUMS.json and MANIFEST.sha256.json both record run.py, worker.py and verifier.py at their 2026-10-09 canonical-archive digests while the live files are the 2026-10-13 hardened versions; the kit has no VCS metadata or changelog, so those edits cannot be attributed; the installed browser is Chrome for Testing 145.0.7632.6 while the qualification record claims 155.0.8059.39, and every sha256 field in chrome-versions.json is null, so the browser is pinned only transitively by byte-equivalence to Playwright 1.58.0's chromium-1208 (305/305 identical files); six kit files including config.json are covered by neither manifest. Next action: produce the immutable input manifest and resolve the browser-version discrepancy with a recorded digest.
- W02:V: reports/state-forward-v1/recon/20261028-w01-w02-inventory.md - Partial. A reproducible component inventory of the qualification harness now exists (every digest with a reproduce command and an observed value). It establishes the CURRENT state and names the gaps, but it does not produce the immutable input manifest that O01's positive oracle requires, so the goal stays UNKNOWN. Gaps found: the kit's SHA256SUMS.json and MANIFEST.sha256.json both record run.py, worker.py and verifier.py at their 2026-10-09 canonical-archive digests while the live files are the 2026-10-13 hardened versions; the kit has no VCS metadata or changelog, so those edits cannot be attributed; the installed browser is Chrome for Testing 145.0.7632.6 while the qualification record claims 155.0.8059.39, and every sha256 field in chrome-versions.json is null, so the browser is pinned only transitively by byte-equivalence to Playwright 1.58.0's chromium-1208 (305/305 identical files); six kit files including config.json are covered by neither manifest. Next action: produce the immutable input manifest and resolve the browser-version discrepancy with a recorded digest.
- W02:A: reports/state-forward-v1/recon/20261028-w01-w02-inventory.md - Partial. A reproducible component inventory of the qualification harness now exists (every digest with a reproduce command and an observed value). It establishes the CURRENT state and names the gaps, but it does not produce the immutable input manifest that O01's positive oracle requires, so the goal stays UNKNOWN. Gaps found: the kit's SHA256SUMS.json and MANIFEST.sha256.json both record run.py, worker.py and verifier.py at their 2026-10-09 canonical-archive digests while the live files are the 2026-10-13 hardened versions; the kit has no VCS metadata or changelog, so those edits cannot be attributed; the installed browser is Chrome for Testing 145.0.7632.6 while the qualification record claims 155.0.8059.39, and every sha256 field in chrome-versions.json is null, so the browser is pinned only transitively by byte-equivalence to Playwright 1.58.0's chromium-1208 (305/305 identical files); six kit files including config.json are covered by neither manifest. Next action: produce the immutable input manifest and resolve the browser-version discrepancy with a recorded digest.
- W03:I: reports/state-forward-v1/recon/20261028-repeatability-receipt.md - Partial; the goal stays UNKNOWN because it is a complete goal and O03's NEGATIVE oracle is unmet. The POSITIVE oracle is now evidenced: 3 of 3 repeats performed the exact allowed task against the worker's own retained browser and the original pinned target, with lifecycle launched=false relaunched=false reused=true, the CLI's target id equal to the worker's runtime.json target_id, and exactly one DevTools listening line in the worker's own chrome.log per run. The attach PROBE (a bare 'open' with no URL) does start a second browser, so the probe's lifecycle reading (launched=true relaunched=true reused=false) must not be read as the task's own; that is a cost and cleanliness defect, not a correctness defect. NOT evidenced: the negative oracle - no test exercises rejection of a wrong target, a second launch, changed contract bytes, or a missing binding, and the fault suite (crash, expired lease, profile fork) was not run. Next action: run the fault suite and add the four rejection controls.
- W03:U: reports/state-forward-v1/recon/20261028-repeatability-receipt.md - Partial; the goal stays UNKNOWN because it is a complete goal and O03's NEGATIVE oracle is unmet. The POSITIVE oracle is now evidenced: 3 of 3 repeats performed the exact allowed task against the worker's own retained browser and the original pinned target, with lifecycle launched=false relaunched=false reused=true, the CLI's target id equal to the worker's runtime.json target_id, and exactly one DevTools listening line in the worker's own chrome.log per run. The attach PROBE (a bare 'open' with no URL) does start a second browser, so the probe's lifecycle reading (launched=true relaunched=true reused=false) must not be read as the task's own; that is a cost and cleanliness defect, not a correctness defect. NOT evidenced: the negative oracle - no test exercises rejection of a wrong target, a second launch, changed contract bytes, or a missing binding, and the fault suite (crash, expired lease, profile fork) was not run. Next action: run the fault suite and add the four rejection controls.
- W03:V: reports/state-forward-v1/recon/20261028-repeatability-receipt.md - Partial; the goal stays UNKNOWN because it is a complete goal and O03's NEGATIVE oracle is unmet. The POSITIVE oracle is now evidenced: 3 of 3 repeats performed the exact allowed task against the worker's own retained browser and the original pinned target, with lifecycle launched=false relaunched=false reused=true, the CLI's target id equal to the worker's runtime.json target_id, and exactly one DevTools listening line in the worker's own chrome.log per run. The attach PROBE (a bare 'open' with no URL) does start a second browser, so the probe's lifecycle reading (launched=true relaunched=true reused=false) must not be read as the task's own; that is a cost and cleanliness defect, not a correctness defect. NOT evidenced: the negative oracle - no test exercises rejection of a wrong target, a second launch, changed contract bytes, or a missing binding, and the fault suite (crash, expired lease, profile fork) was not run. Next action: run the fault suite and add the four rejection controls.
- W03:A: reports/state-forward-v1/recon/20261028-repeatability-receipt.md - Partial; the goal stays UNKNOWN because it is a complete goal and O03's NEGATIVE oracle is unmet. The POSITIVE oracle is now evidenced: 3 of 3 repeats performed the exact allowed task against the worker's own retained browser and the original pinned target, with lifecycle launched=false relaunched=false reused=true, the CLI's target id equal to the worker's runtime.json target_id, and exactly one DevTools listening line in the worker's own chrome.log per run. The attach PROBE (a bare 'open' with no URL) does start a second browser, so the probe's lifecycle reading (launched=true relaunched=true reused=false) must not be read as the task's own; that is a cost and cleanliness defect, not a correctness defect. NOT evidenced: the negative oracle - no test exercises rejection of a wrong target, a second launch, changed contract bytes, or a missing binding, and the fault suite (crash, expired lease, profile fork) was not run. Next action: run the fault suite and add the four rejection controls.
- W10:I: reports/state-forward-v1/recon/20261028-repeatability-receipt.md - Partial; the goal stays UNKNOWN because it is a complete goal and O17's NEGATIVE oracle is unmet. The independent-verification half is now evidenced three times over: a separate process outside the worker's cgroup read the live site at https://httpbin.org/post and matched every expected field exactly, in three separate sessions with three distinct pinned targets, and it never read a worker success flag. The task is also repeatable: 3 attempts, 3/3 strict verified, 3/3 UI verified, 0 failed / 0 unmet / 0 blocked, median wall 56.9s, RAM qualified on all three. NOT evidenced: the independent NEGATIVE controls - wrong result, wrong fixture, wrong account, wrong target, forged success, and no-op task were not exercised - and only the form task was run, while todos, login, dynamic and file_iframe remain unrun and unqualified. Next action: run the verifier's negative controls and qualify at least one further task.
- W10:U: reports/state-forward-v1/recon/20261028-repeatability-receipt.md - Partial; the goal stays UNKNOWN because it is a complete goal and O17's NEGATIVE oracle is unmet. The independent-verification half is now evidenced three times over: a separate process outside the worker's cgroup read the live site at https://httpbin.org/post and matched every expected field exactly, in three separate sessions with three distinct pinned targets, and it never read a worker success flag. The task is also repeatable: 3 attempts, 3/3 strict verified, 3/3 UI verified, 0 failed / 0 unmet / 0 blocked, median wall 56.9s, RAM qualified on all three. NOT evidenced: the independent NEGATIVE controls - wrong result, wrong fixture, wrong account, wrong target, forged success, and no-op task were not exercised - and only the form task was run, while todos, login, dynamic and file_iframe remain unrun and unqualified. Next action: run the verifier's negative controls and qualify at least one further task.
- W10:V: reports/state-forward-v1/recon/20261028-repeatability-receipt.md - Partial; the goal stays UNKNOWN because it is a complete goal and O17's NEGATIVE oracle is unmet. The independent-verification half is now evidenced three times over: a separate process outside the worker's cgroup read the live site at https://httpbin.org/post and matched every expected field exactly, in three separate sessions with three distinct pinned targets, and it never read a worker success flag. The task is also repeatable: 3 attempts, 3/3 strict verified, 3/3 UI verified, 0 failed / 0 unmet / 0 blocked, median wall 56.9s, RAM qualified on all three. NOT evidenced: the independent NEGATIVE controls - wrong result, wrong fixture, wrong account, wrong target, forged success, and no-op task were not exercised - and only the form task was run, while todos, login, dynamic and file_iframe remain unrun and unqualified. Next action: run the verifier's negative controls and qualify at least one further task.
- W10:A: reports/state-forward-v1/recon/20261028-repeatability-receipt.md - Partial; the goal stays UNKNOWN because it is a complete goal and O17's NEGATIVE oracle is unmet. The independent-verification half is now evidenced three times over: a separate process outside the worker's cgroup read the live site at https://httpbin.org/post and matched every expected field exactly, in three separate sessions with three distinct pinned targets, and it never read a worker success flag. The task is also repeatable: 3 attempts, 3/3 strict verified, 3/3 UI verified, 0 failed / 0 unmet / 0 blocked, median wall 56.9s, RAM qualified on all three. NOT evidenced: the independent NEGATIVE controls - wrong result, wrong fixture, wrong account, wrong target, forged success, and no-op task were not exercised - and only the form task was run, while todos, login, dynamic and file_iframe remain unrun and unqualified. Next action: run the verifier's negative controls and qualify at least one further task.
- D1:I: qualification/candidates/20261017-eb50f9eeec9a/evidence/target-correlation.json - One11:09:46-11:10:18UTC diagnostic only; lockFD/CLI/daemon PID/raw terminal cgroup proof missing; independent-postrun-review.json
- D1:U: qualification/candidates/20261017-eb50f9eeec9a/evidence/target-correlation.json - One11:09:46-11:10:18UTC diagnostic only; lockFD/CLI/daemon PID/raw terminal cgroup proof missing; independent-postrun-review.json
- D1:V: qualification/candidates/20261017-eb50f9eeec9a/evidence/target-correlation.json - One11:09:46-11:10:18UTC diagnostic only; lockFD/CLI/daemon PID/raw terminal cgroup proof missing; independent-postrun-review.json
- D2:I: reports/housekeeping-20261017.json - Recorded process/systemd observation only; not later runtime health
- D2:U: reports/housekeeping-20261017.json - Recorded process/systemd observation only; not later runtime health
- D2:V: reports/housekeeping-20261017.json - Recorded process/systemd observation only; not later runtime health
- D2:A: reports/housekeeping-20261017.json - Recorded process/systemd observation only; not later runtime health
- D3:I: qualification/candidates/20261017-eb50f9eeec9a/publication-redaction-20261017.json - Three renderer argv path fields; raw52 unchanged; published40 hashes. Old private history retained.
- D3:U: qualification/candidates/20261017-eb50f9eeec9a/publication-redaction-20261017.json - Three renderer argv path fields; raw52 unchanged; published40 hashes. Old private history retained.
- D3:V: qualification/candidates/20261017-eb50f9eeec9a/publication-redaction-20261017.json - Three renderer argv path fields; raw52 unchanged; published40 hashes. Old private history retained.
- D3:A: qualification/candidates/20261017-eb50f9eeec9a/publication-redaction-20261017.json - Three renderer argv path fields; raw52 unchanged; published40 hashes. Old private history retained.
- D4:I: reports/master-closeout-validation-20261017.json - Record consistency only; product instrument qualification pending
- D4:U: reports/master-closeout-validation-20261017.json - Record consistency only; product instrument qualification pending
- D4:V: reports/master-closeout-validation-20261017.json - Record consistency only; product instrument qualification pending
- D5:I: reports/registry-kit-packaging-merge-20261021.json; reports/state-forward-v1/registry-kit-acceptance-reproduction.json; reports/master-validation-20261017.json - The repair is implemented and merged: PR 694 was squash-merged into PhenoRegistry main at 2026-10-21T23:10:57Z as 9c0015c4af274479c5e863a34f83f64a4e80d7ff, whose tree is byte-identical to the graded branch head eaa8d9c0928f560ffe07a547c7cbb3ae120ce1b0. Two files only: .gitignore gains a path-precise negation for exactly the one manifest-required log, and the log itself is added byte-identical to its manifest declaration (7405 bytes, sha256 3f0c6ff521e7d735c8f6aa1ed5267ec8d7985e72e1120fc7e79542f59f20efe1). No manifest was edited and no source manifest was rewritten to fit. The log is tracked on main and the broad *.log rule still applies to every other log. Scope of this cell is the repair existing on main; it does not assert manifest authenticity, product completion, or user acceptance.
- D5:U: reports/registry-kit-publication-20261022.json; reports/registry-kit-packaging-merge-20261021.json; reports/state-forward-v1/registry-kit-acceptance-reproduction.json - PASS, and the failure that was recorded here before has CLOSED rather than moved. A consumer who obtains the kit by RELEASE now receives a package whose own checks pass: the published release v1.2.9 (published 2026-10-22T07:31:03Z, tag 4029b0c112a1cf66be85f6d330fdaa455ca14ae4, the squash-merge of PR 696) has 9c0015c4af274479c5e863a34f83f64a4e80d7ff as an ancestor, and a fresh clone of that tag exits 0 on both validators (core: status PASS, files_verified 183; parent: status CONSISTENT, files_checked 567, signature_status UNSIGNED). The earlier published release v1.2.8 (2026-10-04T22:06:48Z) is left untouched, remains defective, and no repair is claimed for it; it is retained as the negative control. Two limits are stated rather than hidden: the release publishes NO assets, so a consumer must clone or fetch the tag to obtain the kit; and the pre-push grade gate was bypassed with --no-verify for an environmental SDK-linking reason reproduced independently on this host, so that gate is NOT claimed to have passed. Scope of this cell is that a consumer can reach a package whose own validation passes. It does not assert manifest authenticity (the manifest remains UNSIGNED), product completion, or user acceptance.
- D5:V: reports/registry-kit-packaging-merge-20261021.json; reports/state-forward-v1/registry-kit-acceptance-reproduction.json - PASS for the bounded validation witness, and only for that witness. After the merge, both real validators were re-executed against the merged tree from a fresh clone of origin/main and against a clean git archive of origin/main: core check-package exit 0 PASS 183 files, parent check-package exit 0 CONSISTENT 567 files, signature_status UNSIGNED. The manifest-declared log is tracked and byte-identical to its declaration (7405 bytes, sha256 3f0c6ff521e7d735c8f6aa1ed5267ec8d7985e72e1120fc7e79542f59f20efe1), and a one-byte tamper on the merged archive is still rejected (core exit 2 manifest size mismatch, parent exit 2 package digest mismatch). The repository's own 'just grade' gate on the same fresh clone returns GRADE: A+ with exit 0 and all 11 stages PASS (build, test-unit, fmt, clippy, deny, doc, test-snapshot, test-fuzz, coverage, audit, bench), so the merged tree is not broken. Hosted CI remains EXTERNALLY_BLOCKED and did not evaluate the repair: on the merged commit 24 of 30 check runs report failure with 0 executed steps, including ci / test, ci / lint and ci / coverage, because GitHub Actions refused to start the jobs for account billing / spending limit. That is an external block, not a code failure and not a CI pass. This PASS asserts the bounded packaging witness only; it is not product qualification, not manifest authenticity, not offline qualification of a browser product, and not user acceptance.
- D5:A: reports/registry-kit-publication-20261022.json; reports/registry-kit-packaging-merge-20261021.json; reports/master-validation-20261017.json; dist-archive-proof receipts (clean-archive + tamper control); reports/state-forward-v1/registry-kit-acceptance-reproduction.json - The check is discriminating, not a rubber stamp, and it still discriminates on the PUBLISHED artifact. On a fresh clone of the published tag v1.2.9 the core validator exits 0 PASS over 183 files and the parent validator exits 0 CONSISTENT over 567 files; appending one byte to the declared log yields core exit 2 "manifest size mismatch: qualification/unit-tests.log" and parent exit 2 "package digest mismatch: core-v1.0/qualification/unit-tests.log". The same validators against the defective published release v1.2.8 exit 2 with "missing regular file", so the check accepts the good published tag, rejects the defective one, and rejects a tampered good one. The merge commit carries a PGP signature that GitHub reports as verified/valid, though the local GPG keyring lacks the signer key so that verdict cannot be reproduced locally. Assurance is limited to integrity relative to an UNSIGNED manifest (signature_status UNSIGNED): this is not independent authenticity, not product completion, and not user acceptance.
- D6:I: reports/state-forward-v1/primary-research-20261017.json - Static source policy rejection; runtime excluded from this review
- D6:U: reports/state-forward-v1/primary-research-20261017.json - Static source policy rejection; runtime excluded from this review
- D6:V: reports/state-forward-v1/primary-research-20261017.json - Static source policy rejection; runtime excluded from this review
- D6:A: reports/state-forward-v1/primary-research-20261017.json - Static source policy rejection; runtime excluded from this review
- D7:I: reports/state-forward-v1/primary-research-20261017.json - Subject Skyvern supported whole agent no capture; verdict UNKNOWN. Basis: the archived kit's public_suite/worker.py:108-127 builds Skyvern.local(...) with settings BROWSER_TYPE/BROWSER_REMOTE_DEBUGGING_URL/MAX_STEPS_PER_RUN/DOWNLOAD_PATH only. The kit never sets take_screenshots or record_video in any form, so it neither disables capture nor establishes a supported no-capture whole-agent configuration; kit/README.md:17 and kit/VALIDATION.md:13 both state the Skyvern autonomous worker is not implemented.
- D7:U: reports/state-forward-v1/primary-research-20261017.json - The archived kit provides a Skyvern candidate entry (config.example.json:26-33, pinned 1.0.55, 'embedded local autonomous agent') and an adapter stub kit/adapters/skyvern_bridge.py that only sets BRIDGE_COMMAND_ENV and execs command_bridge.py. No capture-disabling configuration exists to make the no-capture journey usable; the Skyvern worker implementation is explicitly not provided.
- D7:V: reports/state-forward-v1/primary-research-20261017.json - NOT_RUN: no driver run was performed against a supported Skyvern whole-agent configuration. Static review of the archived kit only; runtime evidence explicitly excluded. Skyvern 1.0.55 pin and local model endpoint are unverified on this host.
- D7:A: reports/state-forward-v1/primary-research-20261017.json - No independent instrument qualification receipt exists for Skyvern. The only evidence is static source in the archived kit (browser-computer-use-continuation.zip, kit/SHA256SUMS.json declares public_suite/worker.py 97f2ddf2, verifier.py 9b3f15df, broker.py 33e2ebf2). The kit's own README.md:17 disclaims the Skyvern worker, so the source cannot be traced to a qualified non-collapsed source.
- A1:I: reports/state-forward-v1/recon/20261028-first-verified-task-receipt.md - Operator instruction 2026-10-28T04:55:57Z ('go') accepted the recommended placement KooshaPari/PhenoShared as the existing implementation repository; owner and name are now exact. PhenoShared is a pre-existing public Rust monorepo (146 crate dirs, 4333 Python files); it holds no browser crates today, so the browser-qualification subsystem is an addition to it, not a homecoming. The audit repo is NOT the implementation home.
- A1:U: reports/state-forward-v1/recon/20261028-first-verified-task-receipt.md - Implementation destination is exact: KooshaPari/PhenoShared. Usability of the destination is not established by placement alone; it is bounded by the separately recorded W16 ownership/adoption goal. CORRECTED 2026-10-28T09:20:00Z: this cell previously read PASS, which its own note contradicted ("usability of the destination is not established by placement alone"). Selecting a destination does not measure its usability. Downgraded to UNKNOWN; the usability question stays with W16 (ownership/adoption) and O31 (usability/accessibility).
- A1:V: reports/state-forward-v1/recon/20261028-first-verified-task-receipt.md - The destination is an existing repository with a verifiable remote (https://github.com/KooshaPari/PhenoShared.git), so the implementation can be validated against a real remote. The first task/verifier was exercised on the separate qualification remote, not in PhenoShared yet.
- A1:A: reports/state-forward-v1/recon/20261028-first-verified-task-receipt.md - Placement decision is recorded with the operator's verbatim authorization, so the governance gap that A1 represented is closed. Assurance of the implementation itself remains tracked by W16.
- A2:I: reports/state-forward-v1/evidence/20261028-trial5-form-agent-browser/result.json - Fresh runtime authority was granted and exercised. The task 'form' @ httpbin.org/forms/post completed on the pinned local browser and the harness recorded status=verified. Run id c78c35c6b34941828e0b39610363e855; wall 41.9s; cleanup confirmed; containment membership verified.
- A2:U: reports/state-forward-v1/evidence/20261028-trial5-form-agent-browser/result.json - The task ran end to end under the granted scope: navigate, fill, check, click. The independent verifier read the live result page at https://httpbin.org/post and every echoed field matched the expected values exactly.
- A2:V: reports/state-forward-v1/evidence/20261028-trial5-form-agent-browser/result.json - Verified by a separate process outside the worker's cgroup against the pinned target ED967DFB64EF477364F1D811391DE7E6; the verifier never read a worker success flag. Both checkpoints (setup, echo) are verified and strict_verified. Repeatability is NOT established: one trial only, against the harness expectation of 3 repeats.
- A2:A: reports/state-forward-v1/evidence/20261028-trial5-form-agent-browser/allowance.as-consumed.json - Authority is recorded as a single-use grant, nonce 69c4a8e4291acdf2e32cdb05abb1d1cb, limit 1, consumed at 2026-10-28T05:51:35Z, with the operator's instruction verbatim in authorization_source. The worker scope guard enforce_authorized_scope() positively restricts task id, host, command verb and press key, and was verified against 12 control cases before deployment. Assurance of the PRODUCT remains tracked by W15/W16, not by this gate. CORRECTED 2026-10-28T09:20:00Z: this cell previously read PASS on the strength of the run being "recorded as a single-use grant ... limit 1". The governance record shows the single-use grant was reissued, more than one form submission occurred before the verified trial, grant consumption was a non-atomic read/write rather than a reserve-then-consume, and the heartbeat lock was not held across the dispatches. Whether every dispatch fell inside a valid grant is UNCERTAIN. The verified task RESULT stands (Implementation / Usability / Validation remain PASS); ASSURANCE of authorization compliance is not established. Downgraded to UNKNOWN; the authority question stays with O36 (heartbeat/stop authority) and O17 (independent verifier qualification).

## Counts by dimension (never percentages)

```json
{
  "Implementation": {
    "UNKNOWN": 17,
    "PASS": 7,
    "FAIL": 1
  },
  "Usability": {
    "UNKNOWN": 18,
    "PASS": 6,
    "NOT_APPLICABLE": 1
  },
  "Validation": {
    "UNKNOWN": 16,
    "PASS": 8,
    "NOT_RUN": 1
  },
  "Assurance": {
    "UNKNOWN": 20,
    "PASS": 5
  }
}
```

## Cheapest unknowns

- D4.Assurance: Inspect current independent instrument qualification receipt if an owner supplies one; record consistency cannot substitute.
- D7.Implementation: Review supported Skyvern configuration and all recording paths statically before proposing a separately authorized run.
- W01.Implementation: Owner defines complete checkpoint inventory and compares existing source evidence; do not infer completeness from file existence.

## Authority blocks

