# PR Visual Proof (pilot)

Every PR that changes UI, backend/API, or CLI code must carry self-contained evidence of the change working: annotated PNG, GIF, and MP4 (plus terminal casts for CLI/backend). Reviewers should not need to check out or run the app.

## Files

- `.github/workflows/pr-visual-proof.yml` -- detects change kinds from `git diff`, installs toolchain, runs guarded capture hooks, redaction gate, evidence verification, artifact upload, and sticky PR comment (`<!-- visual-proof -->`).
- `scripts/proof/annotate.sh <dir> [label] [sha]` -- ImageMagick footer bar (label + sha) on PNGs; ffmpeg `palettegen`/`paletteuse` GIF and H.264 MP4 transcode.
- `scripts/proof/redact-gate.sh <dir>` -- tesseract OCR + regex deny-list for tokens, emails, private hostnames; masks MEDIUM in text artifacts, fails closed on HIGH.
- `scripts/proof/verify-proof.sh <changes-file> [dir] [run-url]` -- fail-closed required-file check by change kind; writes `proof-comment.md` with embedded PNG/GIF markdown and run artifact link.
- `scripts/proof/proof-cli.sh [out-dir]` -- records `scripts/proof-cli-entry.sh` via asciinema and renders `command.png`/`command.gif`/`command.mp4` with exit-code footer; no-op if no CLI entrypoint or cast.

## Required per-repo hooks

The generic workflow drives repo-specific capture hooks; each repo adopting it supplies:

1. `scripts/proof-ui.mjs` -- Playwright script accepting `--out <dir> --label BEFORE|AFTER`, using `BASE_URL`, deterministic seed/viewport, `expect(...)` assertions, writing `before.png`, `after.png`, and `flow.webm` (or `raw-flow.gif`).
2. `scripts/proof-api.sh` -- starts a local ephemeral service + fixture DB (never production), runs `curl -w 'HTTP %{http_code} %{time_total}s\n'`, writes `request-response.png`, `session.gif` (or `session.webm`), and `timing.png`.
3. `scripts/proof-cli-entry.sh` (optional, executable) -- deterministic CLI command whose stdout/stderr and `exit code: N` line are captured into `command.cast`.

Without these hooks, `verify-proof.sh` fails closed rather than posting an empty proof.

## Evidence rules

| Kind | Required files in `proof/out/` |
|---|---|
| UI | `before.png`, `after.png`, `flow.gif`, `flow.mp4` |
| Backend/API | `request-response.png`, `session.gif`, `timing.png` |
| CLI | `command.gif`, `command.mp4` |

Size budget: GIF < 8 MB, MP4 < 25 MB, PNG < 2 MB each; total < 50 MB. No hard-coded secrets, no network calls to paid services.

## Enabling required check

1. Merge this workflow into the target repo.
2. Add the per-repo hooks above.
3. In Settings > Branches > Branch protection rules, enable **Require status checks to pass before merging** and select `visual-proof`.
4. Repo-scope always-on third-party GitHub Apps first so review/scan bots do not pile onto the same PR.
