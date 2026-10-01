# Hosted qualification boundary

The manual `qualification.yml` workflow contains one standard `ubuntu-24.04`
job, bounded to20minutes, running locked bridge tests with two Cargo jobs.
Checkout is SHA-pinned and credentials are not persisted. Permissions are
read-only. There are no secrets, cache/artifact uploads, push/PR triggers,
schedules, deployment actions or larger/paid runner labels.

## Free-tier policy

HarnessDesk is private. Standard Ubuntu jobs also consume the owner's included
allowance; the runner label alone does not guarantee a zero bill. GitHub states
that private repositories receive plan-dependent included usage and excess usage
can be billed when payment/budget settings allow it. Included usage exhaustion
must stop this qualification; never add funds or change budget settings to run it.

This workflow was prepared but **not dispatched**. The available CLI credential
could not read billing usage (HTTP404; user scope missing). No scope refresh,
zero-spend assumption or billing change was made. Before any dispatch, establish
included headroom and enforced zero paid spending through existing authorized
account evidence. The workflow must also exist on the default branch before
GitHub accepts a workflow_dispatch event; no bootstrap push/PR trigger is added.

Sources checked October1:

- [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
- [Workflow dispatch](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_dispatch)

## Gate mapping

| Gate | Execution | Evidence state |
|---|---|---|
| Rust bridge suite | Manual standard Ubuntu, locked dependencies | Prepared; not run |
| Swift package suite | Apple platform required: package imports SwiftUI/AppKit | Existing local evidence; hosted pending |
| Unsigned macOS app | Apple Xcode runner/local Mac | Existing local build evidence; current hosted pending |
| Unsigned iOS simulator app | Apple Xcode runner/local Mac | Existing local build evidence; current hosted pending |
| Real adapter/native model | Isolated qualified artifacts/fixtures | Separate receipts; excluded from workflow |
| Signing, APNs, install/device/UI | Dedicated qualification | Excluded; entitlement files unchanged |

Apple runner work was deliberately omitted after the no-metered-macOS direction.
Local disk last observed277MiB also prevents a fresh local build at this stage.
No Linux Swift test claim is made: the shared package is an Apple UI package.
Future Apple build commands must retain `CODE_SIGNING_ALLOWED=NO` and the known
CPU SwiftTerm workaround `EXCLUDED_SOURCE_FILE_NAMES=Shaders.metal`; neither
constitutes installed-device or APNs acceptance.


## Updated operator authorization

The operator subsequently explicitly authorized billed standard runners.
Superseding the hold above: run one bounded Ubuntu job and a separate standard
`macos-26` job. No larger runners, secrets, artifacts or caches are configured.
Opt-in PR labels `qualify-bridge` and `qualify-apple` permit first-run qualification
before workflow_dispatch is available on the default branch. No synchronize or
push triggers rerun jobs automatically. Apple job caps at40minutes; bridge20.
Swift package tests omit opt-in real-actor fixtures. Unsigned app builds do not
claim simulator launch or device/UI/APNs acceptance. These launch paths remain
separate because earlier local unsigned simulator launch attempts timed out.
