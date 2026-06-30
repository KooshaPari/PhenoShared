# Changelog

All notable changes to this project will be documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [Unreleased]

### Changed
- Replace 78 hardcoded emoji in `src/` with `sym()` helper gated on `NO_COLOR`/`CI`/non-TTY — fixes Phenotype house-style violation (L36).
- Re-enable CI coverage gate at 40% line floor (`--fail-under-lines 40`) after it was removed.
- Harden `cargo-deny` CI step: `licenses` and `bans` checks now fail the pipeline; advisory check remains informational.

## [0.3.0] - 2026-06-26

### Added
- OSSF Scorecard workflow (`scorecard.yml`) with pinned `ossf/scorecard-action@v2.4.3`.
- Release attestation workflow (`release-attestation.yml`) for artifact signing.
- CODEOWNERS and SECURITY.md for governance baseline.
- `cargo-deny` and `cargo-audit` integration in CI supply-chain job.
- SBOM artifacts (`*.cdx.json`) emitted per crate and workspace root.

### Fixed
- Scorecard-action SHA pinning to `v2.4.3` after repeated stale-SHA CI failures.
- CI compilation: suppressed `dead_code` warnings in CLI adapter crates.
- `deny.toml`: removed deprecated `LGPL-2.1` SPDX identifier; added `NCSA` and `LicenseRef-UFL-1.0`.
- `actions/checkout` bumped to `v4.3.1`; `upload-artifact` to `v4.2.6`.

## [0.2.0] - 2026-06-10

### Added
- Hexagonal workspace refactor: `kmobile-core` ports layer (`crates/kmobile-core`), `kmobile-cli`, `kmobile-mcp`, `kmobile-api` workspace crates.
- Hardware emulator subsystem (`src/hardware_emulator.rs`) — sensor/battery/audio/GPS simulation.
- Desktop integration crates: Xcode integration, Android Studio integration, computer vision, audio routing, TUI.
- `justfile` and `Taskfile.yml` for development task automation.
- `cliff.toml` for git-cliff CHANGELOG generation.
- `llms.txt` for LLM agent discoverability.
- SSOT.md and STATUS.md governance documents.

### Changed
- Consolidated fragmented desktop and CLI projects into unified workspace.
- Unified architecture: all surface crates (`cli`, `mcp`, `api`) thin-wrap `kmobile-core` ports.
- Import ordering normalised across 10 files (`cargo fmt`).

### Fixed
- CI system dependencies: ALSA, GUI, speech-dispatcher, and font libraries added for Ubuntu runners.
- Config: closed unclosed `impl Config` block.
- Release workflow: correct artifact file paths and add debugging.

## [0.1.0] - 2026-05-01

### Added
- Initial KMobile implementation: device management, simulator control, project scaffold, test runner, MCP server.
- CLI entry point with `clap` derive macros.
- `kmobile-core` hexagonal ports: `DeviceManager`, `SimulatorManager`, `ProjectManager`, `TestRunner`.
- Async runtime with Tokio; tracing with `tracing-subscriber`.
- `deny.toml` for license/dependency governance.
- MIT + Apache-2.0 dual license.

[Unreleased]: https://github.com/KooshaPari/kmobile/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/KooshaPari/kmobile/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/KooshaPari/kmobile/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/KooshaPari/kmobile/releases/tag/v0.1.0
