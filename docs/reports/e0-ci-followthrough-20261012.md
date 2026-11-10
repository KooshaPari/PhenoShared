# PR 287 CI continuation — verified 2026-10-12 UTC

## Current evidence

Read-only head: `21fd111d3670880e2447f3f176acd75670928e9a`. Root AGENTS.md/CLAUDE.md read. No remote mutations, workflow reruns, credentials viewed, secrets retrieved or debug artifacts downloaded.

| Prior repair | Hosted result | Actual supported conclusion |
|---|---|---|
| Five missing docs evidence embeds replaced by pending captures | Docs Site run38204435404/job114664671237 SUCCESS; Quality run38204435439/job114664671463 SUCCESS; both actual docs-build steps succeed | The asset-resolution failure is repaired at this head. |
| ShellCheck dependency source | Security Guard run38204435433/job114664671492 SUCCESS; logs initialize shellcheck-py successfully | Dependency source resolves. All file hooks were skipped, so scanner/lint success is NOT established. |
| Infisical secret dump/artifact removal | Infisical run38204435497 QUEUED | No hosted authentication/execution verdict yet; no unsafe diagnostics rerun. |

Security Guard log at this head shows all file-oriented hooks, including `security-guard pre-commit/pre-push`, skipped with `(no files to check)`. Current command provides neither `--all-files` nor comparison refs. Its reported green is not scan evidence. Trunk run38204435528/job114664671694 still fails during action resolution on nonexistent d90b916 SHA.

## Prepared replacements

Full path/content/original blob SHA in `patches.json`; separate original/patched trees and per-file unified diffs. Parent must compare each original blob SHA before apply.

### 1. .github/workflows/trunk-check.yml

- Verified immutable current v1 action SHA: `04ba50e7658c81db7356da96657e6e77f220bfa3`.
- Replace unsupported scheduled `trunk-args: --upgrade` plus duplicate action with one normal lint action using supported `post-init`.
- On schedule only, execute documented `"${TRUNK_PATH}" upgrade` after action installation/init and before lint.
- Normal PR/push checks remain active. Upstream determine_check_mode.sh selects `all` for schedule, so upgraded tools are immediately checked.
- Explicit `contents: read` and `checks: write`, documented annotation prerequisite; no repository contents/PR write permission added.
- Failures in upgrade or check remain failures. No commit/PR for upgrade is generated: this upgrades the disposable scheduled checkout, matching prior workflow's transient intent.

**Important remaining configuration issue:** repo contains root `trunk.yaml` rather than `.trunk/trunk.yaml`; root uses unverified legacy schema `linters` / `formatters`. Current upstream action initializes an absent canonical config. This restores action machinery and automatically detected lint but **does not prove the intended root linter roster is active**. Migration of that roster requires schema/version verification and checks; it is not silently declared complete. Existing root config unchanged. No finding suppression introduced.

### 2. .github/workflows/security-guard.yml

- Add `--all-files` so tracked files actually reach pre-commit hooks.
- Install official ggshield pinned1.55.0 (official latest release verified).
- Bind documented `GITGUARDIAN_API_KEY` repository secret, with a separate missing-key preflight that exits1 without printing values.
- Force `GITGUARDIAN_EXIT_ZERO=false` and `GITGUARDIAN_FAIL_ON_SERVER_ERROR=true`; scans may not claim green on detections or unavailable service.
- Retain existing pre-commit hooks and stage, history checkout and fail-on-diff command.

Credential availability remains unknown: accessible connector excludes secrets APIs. This patch **may expose missing authentication as a real required gate failure**. Fork PRs lacking secrets will fail clearly rather than silently skip; no privileged `pull_request_target` or secret forwarding is added.

### 3. .github/scripts/security-guard.sh

- On GitHub Actions, require API key and use `ggshield secret scan ci --fail-on-server-error`; official CI mode scans pushed/PR commit range from platform metadata, rather than local staged changes which are empty in a clean checkout.
- Keep original local `secret scan pre-commit` behavior.
- Preserve scanner exit codes; no detection bypass or ignore directive.
- No `--show-secrets`, debug mode, environment dump or secret artifact upload added. Official default output hides secret values. Existing optional codespell behavior remains unchanged.

## Validation actually executed

Command: `python /workspace/scratch/073c2e90e4fe/ci-next/validate.py`

Passed:
- YAML parse for both workflows.
- Action input shape contains supported `post-init`, not ignored `trunk-args`.
- Bash syntax of schedule hook/preflight/security script.
- Mock schedule executes exactly `upgrade`; PR/push do not upgrade.
- Mock upgrade failure37 propagates.
- All-file hook selection and strict GitGuardian env flags.
- Missing scanner API key rejects before scanner invocation.
- Mock CI scanner receives `secret scan ci --fail-on-server-error`.
- Mock scanner failure42 propagates.
- Local scanner still receives `secret scan pre-commit`.
- Synthetic key is absent from captured stdout/stderr.

**Not run:** actual ggshield install/auth/API scan, full pre-commit lint across repository, actual Trunk CLI check or upgrade, hosted run on proposed patch, root Trunk config migration. Tests use controlled mocks and prove wiring/control flow; they do not establish scan accuracy, code cleanliness or credential readiness.

## Remaining gates

- Existing `Quality Gate` masks lint/test with continue-on-error and shell `|| true`; actual package.json only defines docs:build. Do not invent scripts or call that green result test certification.
- Shared hook audit workflow still fails before allocating jobs; another lane must verify successor/ref/contracts.
- Infisical runner queued at observed snapshot.
- After all-file selection, preexisting formatting/lint failures will surface and must be repaired rather than disabled.
- Root Trunk linter configuration needs canonical migration before claiming its intended roster enforced.

## Primary evidence

- https://github.com/KooshaPari/zz-pause-inc-Parpoura/actions/runs/38204435404
- https://github.com/KooshaPari/zz-pause-inc-Parpoura/actions/runs/38204435439
- https://github.com/KooshaPari/zz-pause-inc-Parpoura/actions/runs/38204435433
- https://github.com/KooshaPari/zz-pause-inc-Parpoura/actions/runs/38204435528
- https://github.com/trunk-io/trunk-action/blob/04ba50e7658c81db7356da96657e6e77f220bfa3/action.yaml
- https://github.com/trunk-io/trunk-action/blob/04ba50e7658c81db7356da96657e6e77f220bfa3/determine_check_mode.sh
- https://github.com/trunk-io/trunk-action (official documented upgrade and permissions)
- https://docs.gitguardian.com/ggshield-docs/integrations/cicd-integrations/github-actions
- https://github.com/GitGuardian/ggshield/releases/tag/v1.55.0
- https://github.com/GitGuardian/ggshield/blob/v1.55.0/ggshield/cmd/utils/common_decorators.py
- https://github.com/GitGuardian/ggshield/blob/v1.55.0/ggshield/cmd/utils/common_options.py
- https://github.com/GitGuardian/ggshield/blob/v1.55.0/ggshield/cmd/secret/scan/secret_scan_common_options.py


## October 14 current-head check observation

At PR #287 head `75271935df959143a33fda1bb6c1fa35fbea6679`, a cluster of GitHub Actions checks reported failure before any recorded step ran. Direct jobs API reads show empty runner names and zero steps, jobs ending roughly two seconds after start; job log downloads return `BlobNotFound` 404. The previous head's Docs Site check had checkout/install/build steps and succeeded. A workflow-level Quality Gate success is inconsistent with its failed gate job. This is an inconclusive pre-runner state, not evidence of failing project lint/test/docs commands. No workflow gate or source patch was made in response. Recheck via rerun or account Actions/incident diagnostics before certifying the new head; hosted CI remains unresolved.
