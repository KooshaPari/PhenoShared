# Alumnium preview QA delta

Candidate harness update, 2026-10-08. This changes no product source, protected test, oracle, money expectation or release gate.

## Actual failure and limits

GitHub run `37761984112`, job `113260365238`, reached a real local Ollama inference session and returned from the compound `Alumni.do()` and natural-language `Alumni.check()`. The independent storage assertion then failed. That combined assertion checked exact synthetic title, one match, target `9999`, `manual_only` tracking and empty history. Prior artifacts retained only a generic `AssertionError`, not form values, saved values or executed actions. Therefore it is not established whether the model omitted a field, submitted the wrong form, lost the save, or falsely accepted its own check. An unsupported root-cause claim would exceed the evidence.

The old instruction bundled opening, four fields and submit into one model task. It also reloaded immediately after the library return, without waiting for the actual asynchronous browser save. The updated harness waits for the real saved state before reload and verifies each field immediately after its model action. This resolves a concrete race in the harness and narrows model failures; it does not presume those changes cure the observed run.

## New proof obligations

The AI lane performs six bounded model action calls: open form, URL, title, variant, target, submit. Each has an independent observed postcondition and before/after form, synthetic storage, accessibility tree and screenshot evidence. No deterministic fill or click repairs the AI lane. Exact URL and variant are additionally checked. The original `9999`, `manual_only` and empty-history assertions remain required before and after reload. A final AI assertion is accepted only together with actual visible title evidence. Every completed case records its ID; a failing stage cannot become a green library-return count.

A separate deterministic Chromium control lane exercises actual origin save, reload, duplicate rejection, paused edit and monetary target preservation, separate browser-context isolation, and deletion after reload. These six controls are not six additional Alumnium successes and do not satisfy protected alpha scenarios. They distinguish browser implementation behavior from the AI task execution path.

Network routes block every non-local HTTP(S) request across the fresh context including popups, source resolution remains disabled, service workers are blocked, and all input is synthetic. Ollama must be loopback HTTP with an explicitly `ollama/` model. No cloud model credential, merchant crawl or paid fallback is configured. The workflow remains on the work branch with read-only GitHub contents permission, pinned actions and a verified Ollama archive. Cache reuse is disabled; local debug logs have optional environment payloads disabled. Evidence retention remains seven days.

The control lane is bounded to 90 seconds; AI inference remains bounded to 480 seconds and the overall job to 15 minutes. A deadline remains BLOCKED. Model/action retries remain one; failures are preserved, not rerun until one passes.

## Validation at preparation time

- Python compilation passed with Python 3.12.
- Actual local control execution returned BLOCKED, no cases executed: Chromium runtime is absent in this restored workspace.
- No corrected AI-run pass has been obtained yet. Run the prepared workflow on the batched candidate commit and inspect the per-stage evidence.
- The old run's independent assertion failure remains historical FAIL.
- This is only the browser-local Drop preview. Authenticated service/UI integration, Safari and Apple device qualification, independent review and the blocked alpha cases remain separate obligations.

## First expanded-control cloud run

Run `37852171642`, job `113567510652`, built fresh preview `drop-1.3.0-33e033104031`. `CONTROL-01-save` and `CONTROL-02-reload` passed actual Chromium origin/storage assertions. `CONTROL-03-duplicate` failed in the new harness because its `wait_for_function` argument was an expression string; Playwright evaluated that string with `eval`, correctly denied by the preview CSP (`script-src 'self'`, no `unsafe-eval`). This is a harness invocation defect, not evidence that duplicate rejection failed. The predicate is now an explicit `() => ...` function, consistent with the already successful save predicate. CSP and protected product bytes are unchanged. Subsequent controls and AI inference were not executed on that run. Artifact `11582171856` preserves eleven diagnostic files (SHA256 `51772068ca939e51b5a33de9eeebfb34c9cedd414f4ceab4f6f87bef15a10555`). The historical run remains FAIL; the corrected candidate needs another actual run.

Static review of remaining controls found that `CONTROL-04-edit` intentionally pauses the item and reloads, while the preview resets its current filter to Active saves on each load. `CONTROL-06-delete` now explicitly selects the existing All items tab before opening the paused item. This follows the real UI and preserves the paused-state assertion; it does not change product behavior or synthesize state.

Run `37852702729`, job `113569388313`, then corroborated the static filter finding: actual save, reload, duplicate rejection, paused edit persistence and separate-context isolation all passed; `CONTROL-06-delete` timed out looking for the paused title in the default Active saves view. The already prepared All items navigation fixes this concrete harness precondition. Subsequent model steps were skipped. Artifact `11583405300` preserves twenty-three files (SHA256 `5123becbe91409ebd65dfa49c2d1ac9e3997f23595fe1e7594c94c0b143ddb78`). This run remains FAIL; five passing controls are not an Alumnium result.

## Expanded controls pass; pinned CLI configuration failure

Run `37853099642`, job `113570730048`, executed all six deterministic controls successfully, including deletion after reload. Ollama archive verification, version `0.40.1` and local model pull succeeded. The AI lane failed at `Alumni(page)` daemon startup with `CalledProcessError`; no model action completed. Artifact `11582424030` preserves thirty-three files (SHA256 `c7686da977c045ba25b5f562c1ca843200db5a8b21482989e6aeced03d963174`). This is not an AI task/assertion result.

The exact pinned Alumnium `0.23.1` primary source (`packages/typescript/src/Env.ts`, Git ref `0.23.1`) validates `ALUMNIUM_CACHE` as the enum `sqlite`/`filesystem` or `z.stringbool()`. The newly added string `none`, although described by current public reference prose, is incompatible with this pinned implementation. It is replaced by the supported boolean string `false`, retaining disabled cache semantics. Log level `debug` is validated against the pinned logger enum; blank optional debug-extra is treated as unset by `envVar(envVal || undefined)`. No model, money expectation or retry limit changes. Before daemon creation the report now names `AI-server-start`; successful reports put the completed stage in `last_completed_stage` rather than leaving a misleading `failure_stage`. Python compilation passed. A new actual AI run is required.

## Actual model action evidence on corrected pinned configuration

Run `37853599187`, job `113572362869`, candidate `3344fd7a9cf05463b51e242ffce8f12cc29764a0`, again passed all six deterministic controls. Verified Ollama/model setup passed and the Alumnium daemon started. `AI-01-open` returned `DoResult` and passed the independent visible capture-form postcondition: this is an actual successful AI-driven browser action. `AI-02-fill-url` then failed with a Python `ReadTimeout` talking to the loopback Alumnium daemon (`read timeout=120`). No later field/save/reload/visible-check stage completed, and no synthetic value was repaired. The AI lane is FAIL, not full qualification and not an independent persistence assertion failure on this run. The observed runtime was about 288 seconds, below the global 480-second stop. Artifact `11583615804` retains forty-two files (SHA256 `1bc72750bc0c693f38286905f52e0af2d1c0f1bc19f96e61dc6daf37a844f32e`). The prior failures remain retained.

Pinned primary Python source `packages/python/src/alumnium/clients/http_client.py` at Git ref `0.23.1` hard-codes `timeout=120` for planning, action execution and retrieval HTTP calls. That independent client transport bound is shorter than this workflow's configured 180-second model timeout. Therefore the observed URL-fill failure is specifically the SDK transport deadline on the bounded local CPU configuration; it does not prove that the field was filled incorrectly or that Alumnium generally cannot perform the workflow. No third-party SDK patch, timeout extension, paid fallback or automatic successful-retry selection was applied. A future performance experiment should explicitly select its model/device/planning configuration and report that as a separate lane, retaining this failed run.
