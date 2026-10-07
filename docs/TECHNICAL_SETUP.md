# Technical setup — explicit local workflow

This page is for the technical owner. It does not authorize paid services, vendor accounts, public operation, database migration or signing. The compiled preview can be read without installing development tools. Keep the delivered ZIP unchanged and work in an extracted copy.

## macOS local review and reproduction

Use a supported, patched Node installation and Python environment under your team's approved installation process. The original test versions are recorded in `evidence/toolchain.json`; they are observations, not an instruction to run an old patch in production forever. TypeScript5.8.3 is the tested compiler. The Drop has no third-party runtime JavaScript dependencies. Its compiler/development dependencies are separate from the five platform/browser applications planned for production.

In Terminal, change to the extracted kit directory. Create a virtual environment outside the kit so developer packages do not accidentally enter the distribution:

```sh
python3 -m venv ../shopping-home-venv
source ../shopping-home-venv/bin/activate
python -m pip install -r requirements-local.txt
cd prototype
npm install --ignore-scripts
cd ..
```

These commands access the Python/npm package registries; inspect dependency versions and provenance first. The Python version pins reproduce the recorded environment, subject to platform wheel availability. `npm install --ignore-scripts` avoids package lifecycle scripts, but installing software is still a trust decision. Preserve/review the generated lockfile for the actual platform and commit it before production work. A production supply-chain lock and SBOM are not claimed by this preview archive.

Use an installed Chrome browser through Playwright, without modifying test expectations:

```sh
export PLAYWRIGHT_CHROMIUM_EXECUTABLE="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
python tools/check_local.py --profile reference
python tools/check_local.py --profile offline
```

Alternatively, a reviewer may explicitly install Playwright's Chromium (`python -m playwright install chromium`) and leave the executable variable unset. This downloads a browser; the kit never silently downloads it or circumvents an administrative block. Local selection also supports `CHROMIUM_PATH`. The actual-origin suite is currently blocked on the authoring environment; a successful isolated DOM run is not its replacement.

On Windows, the consumer web/Chromium path is secondary. The local test runner can discover installed Chrome or use the explicit executable variable; Windows build/test tooling itself has not been qualified here. Do not report a Windows pass from this Linux run. On Linux, the headless test runtime is a development/server environment, not a promise of a dedicated consumer Linux app.

## Run the local preview server

```sh
cd prototype
node scripts/serve.mjs
```

Read the console's local address. The server is for local review. The exact same `dist/` supplies the Drop child ZIP. Source APIs remain disabled unless a separately reviewed live configuration is provided; do not enable them to make a missing-capability UI disappear. The private project app is under `project-dist/` and is not served with consumer files.

## Rebuild the integrated documents

The PDF and three knowledge files are already provided. A document maintainer can regenerate native mirrors and knowledge using `specification/tools/sync_data.py` and `build_knowledge.py`, then run the specification tests. Regenerating a protected behavioral specification is a controlled change, not an implementation workaround. The ReportLab PDF renderer additionally uses Lato and DejaVu fonts installed in the authoring environment under standard Linux font paths. No font files are distributed. On a Mac, the document maintainer must configure appropriately licensed local font paths or render in the documented environment and inspect the output. PDF generation is not required to run the app or grader.

## Secrets and hosted work

No `.env` with credentials, private signing key, coupon code, payment token, Apple account or vendor enrollment is supplied. Owner inputs belong in the designated secret/identity systems, not inside this archive. `operations/OWNER_DECISIONS.json` records unresolved responsibility and authorization. Templates have no approval effect until the real owner and independently authorized reviewer complete them.
