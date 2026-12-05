# Pose Roulette — versioning and release-note policy

Effective 2026-09-29. **The current migration baseline is v0.5.0, previously called v5.0.**

## One product version, explicit availability

Use Semantic Versioning `MAJOR.MINOR.PATCH` for new released packages. `0.5` is shorthand; files, manifests and release records use **0.5.0**. The major-zero series is early development, not a claim of a finished product. A version number is not a readiness percentage.

The product’s compatibility contract covers documented deck import/export, reference/mask persistence, saved-photo and draw associations, supported documented integration inputs/outputs, and the upgrade behavior described in release notes. A release must say when saved data, supported clients, or a documented workflow changes incompatibly.

While below 1.0, apply this explicit project convention:

| Change | Example | Required disclosure |
|---|---|---|
| Backward-compatible repair or small polish | 0.5.0 → 0.5.1 | What changed for the user and what was actually checked. |
| New user capability or substantial new workflow | 0.5.x → 0.6.0 | What is new, supported platforms, limitations and upgrade needs. |
| Breaking change before 1.0 | 0.5.x → 0.6.0 | Prominent “Breaking / action needed,” migration/backup plan and affected clients. |
| Test build for the next milestone | 0.6.0-alpha.1 → 0.6.0-beta.1 → 0.6.0-rc.1 | Only use each label after its actual testing gate; these are examples, not promised releases. |
| First qualified stable product contract | 1.0.0 | Explicit approval and release gates, not a calendar or chat-count milestone. |
| Breaking change after 1.0 | 1.x.y → 2.0.0 | Major increase and migration instructions. |

SemVer permits instability during 0.y.z; the stricter rules above are our project policy, not a claim that old labels already followed SemVer. Normal bug fixes and polish must not advance the minor number merely because a chat turn happened.

Use optional build metadata for diagnosis, not feature precedence. Native platform build counters are separate monotonic integers chosen when actual binaries are built. They do not replace the product version or establish native feature parity. No APK/IPA currently exists for this migration release.

## Historical conversion: lookup, not rewritten history

The user’s requested scale reset is **v5.0 → v0.5.0**. Recent old labels can be looked up as v4.9 → 0.4.9, v4.8 → 0.4.8, and so on. These are navigation aliases, not arithmetic on decimal numbers, newly published historical tags, or compatibility claims.

The changelog preserves the original historical labels beside their entries. Early camera-v1.3 and v3.0.1 were overlapping bundles and are not silently collapsed into one release. The three-part old label v3.0.1 stays intact instead of inventing a division rule. Source checkpoints v4.0 and v4.6 are not upgraded to “released.” Missing historical versions are not filled with fictional entries.

Do not overwrite or rename old ZIPs, retag old commits, infer release times from file modification times, or hide a later-discovered regression. `releases/legacy-version-map.csv` and `evidence-versioning/history-provenance.json` retain the lookup and evidence.

## Source of truth and generated outputs

The build-tool paths below refer to the distributed **web source ZIP**. Product and engineering notes are mirrored in the native repository; that does not mean the native-only tree contains the complete current web checkout or has native binaries. Run the web commands from the web source bundle until source unification is completed.

- `VERSION`: product version used for this web package.
- `releases/current.json`: product version, release date, channel, legacy baseline, platform availability and original artifact hashes.
- `releases/history.json`: reviewed release entries. Newest first; includes user impact, limits, evidence and engineering detail.
- `CHANGELOG.md`: default product-facing changelog, generated from the reviewed entries.
- `CHANGELOG.engineering.md`: supporting technical record, not the default chat announcement.
- `public/changelog.html`: self-contained, searchable in-app history, generated from the same entries.
- `releases/CHAT-RELEASE-TEMPLATE.md`: required format for a release handoff in this chat.

Run `python build_web.py` to regenerate metadata and release notes from the current public/ app. Run `python tools/validate_release.py` before packaging. Neither command downloads models, changes user photos, changes the deck schema, or builds native apps.

Never run a historical rewrite/patch script to recreate the current app. Earlier experimental generators remain archived for archaeology only. The old root generator referenced a different machine-local camera-v1.2 folder and could recreate an obsolete app.

## Keep the data contract separate from the app version

For this migration, keep deck export schema `1`, preprocessing token `4.9.0-human-aware-preprocess`, browser storage identity, and the existing model-asset cache identity unchanged. Those strings are data/model schema identifiers, not stale user-facing app versions. Changing a marketing/app number must not force all photos to prepare again or discard a local deck.

The service worker’s app-shell cache gets the new app version, while the AI model cache remains reusable. Keep the same deployment URL/browser and export a backup before upgrades; this change does not promise migration across different origins or web/native storage.

## Every actual release handoff in this chat

Lead with the version and an outcome-oriented title. Link the package and product-facing change entry. Say what users can now do, what became easier, what was repaired, and what remains limited. Include availability and any action needed. Compare against the previous delivered version; also state the legacy baseline on the first SemVer release.

A new message, benchmark, source commit or progress spreadsheet is not automatically a product release. If only source/docs changed, say that. Do not attach a new version number to promises. Keep future work under Unreleased/backlog until it exists in a package; show experimental features as experimental.

Engineering notes must retain scope IDs, source hashes/commits, tests and their limitations, data/schema changes, third-party notices and open regressions. A retrospective correction to the changelog is allowed, with its date/reason noted; an already released package’s contents are immutable. Subsequent changed package bytes need a new release version.

The change-history page is available by an explicit “What’s new” link, not a forced modal over the camera. Published notes must distinguish web package / deployed / native source / compiled / installed / accepted states.

## Release gate

1. Review the user-facing entry and supported-platform claims.
2. Confirm VERSION, manifest, app/help/diagnostics, worker app-shell version and artifact filenames agree.
3. Validate history/provenance references and preserve existing data identifiers.
4. Run actual relevant tests; say which are static, mocked, neural or physical-device checks.
5. Produce checksums and immutable ZIPs. A source ZIP is not an APK/IPA.
6. Use an app-scoped Git tag such as `pose-roulette/v0.5.1` only when that exact release is committed; never tag unrelated PhenoApps content as an entire-org release. No tag is fabricated by this policy document.
7. Keep stable-release approval separate from automated prerelease packaging. Signing/release actions still require the relevant authorization.

## References

- Semantic Versioning 2.0.0: https://semver.org/
- Keep a Changelog 1.1.0: https://keepachangelog.com/en/1.1.0/

This project uses a curated, human-facing Keep a Changelog-style history. It is not a dump of commit titles.
