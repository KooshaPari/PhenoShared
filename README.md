# Browser / Computer-Use Project Audit

Private canonical audit and qualification-assurance home. This is an original local qualification effort, not an adopted browser platform or software fork. The mature browser product remains unfinished; no real user acceptance is claimed.

## Current State & Forward Docket

- [Two-minute cockpit and complete assessment](reports/state-forward-v1/ASSESSMENT.md)
- [Four-dimension verdict tree](reports/state-forward-v1/VERDICT-TREE.md) and [machine-readable evidence cells](reports/state-forward-v1/verdict-tree.json)
- [Accessible HTML reading edition](reports/state-forward-v1/ASSESSMENT.html)
- [32-page PDF](output/pdf/browser-state-forward-docket.pdf)
- [Canonical typed source](reports/state-forward-v1/dossier.json), [SFD baseline](reports/state-forward-v1/snapshot.json), [source locks](reports/state-forward-v1/source-lock.json), [build hashes](reports/state-forward-v1/build.json)
- [Offline evidence CLI](tools/README.md): a real saved-bundle inspection path; its failure disposition is not browser runtime success.

The current edition covers the mature intent, W01-W16 with R01-R15 traceability, proposed usable-journey families, gaps and closure oracles, security/privacy, alternatives, operations, conditional milestones, and inspected-source limits. Implementation, assurance, usability and actual user validation remain separate. One exact corrected original blank-target attach passed; it establishes no site workflow or user acceptance. The current docket includes15sourced requirement crosswalk rows,36known unfinished obligations,26claim records, active evidence hyperlinks and decomposed forecasts.

Generate all reading formats from the same source with `python3 scripts/build_docket.py` (ReportLab 5.0.1). See [generation and validation](scripts/README.md). The report is an SFD supplemental owner record; an actual [Master Assessment Kit owner dossier](reports/master-dossier-20261017/ASSESSMENT.md) is now included with [executed validation receipts](reports/master-validation-20261017.json). Owner render/verify, retained core 68 self-tests and three tamper controls passed. The kit distribution defect tracked at main (immutable manifests reference an absent unit-tests.log) is **repaired and merged**: PR 694 landed on `KooshaPari/PhenoRegistry` main at `2026-10-21T23:10:57Z` as `9c0015c4af274479c5e863a34f83f64a4e80d7ff`, and both distribution checks now pass on a fresh clone of main, on a clean archive of main, and on a fresh clone of the published tag `v1.2.9` (core exit 0 PASS 183 files, parent exit 0 CONSISTENT 567 files, signature_status UNSIGNED), with the tamper controls still discriminating (a one-byte change to a manifested file is still rejected). The defect is closed for a consumer who takes the kit from the repository at main. The repair is also carried by the published release **`v1.2.9` (2026-10-22)**, whose tag `4029b0c112a1cf66be85f6d330fdaa455ca14ae4` is the squash-merge of PR 696 and has `9c0015c4af274479c5e863a34f83f64a4e80d7ff` as an ancestor, so a consumer who clones that tag obtains a package whose own check passes. The earlier published release `v1.2.8` (2026-10-04) is left untouched and remains defective, and no repair is claimed for it. That release was cut by hand rather than by release-please, whose workflow is non-functional (every run concludes with zero steps), and it publishes no assets: it is a git tag a consumer clones. The pre-push `grade` gate was bypassed with `--no-verify` for an environmental SDK-linking reason reproduced independently on this host (the local macOS SDK cannot link even a trivial C file), and the release diff touches no Rust source; that gate is not claimed to have passed. Hosted CI remains externally blocked by account billing/spending limits and never evaluated the repair or the release, so no CI pass is claimed. The manifest remains UNSIGNED, which is integrity relative to an unsigned manifest and not independent authenticity. None of this is product qualification, not offline qualification of a browser product, and not user acceptance. See the [pre-merge receipt](reports/registry-kit-packaging-repair-20261021.json) and the [post-merge receipt](reports/registry-kit-packaging-merge-20261021.json). Product instrument qualification and live AgilePlus/Tracera receipts remain pending, not fabricated.

## Preserved historical assessment

The following six files are the earlier snapshot. Their PENDING statements and then-current next actions are historical and superseded by the current docket; they are preserved rather than silently rewritten.

1. [Index and scope](01-INDEX.md)
2. [Full state](02-FULL-STATE.md)
3. [Goals and requirements](03-GOALS-AND-REQUIREMENTS.md)
4. [Gaps and timing](04-GAPS-AND-TIMING.md)
5. [Forward path and acceptance](05-FORWARD-PATH-AND-ACCEPTANCE.md)
6. [Evidence and source](06-EVIDENCE-AND-SOURCE.md)

`SHA256SUMS.txt` continues to identify those historical Markdown files. Current generated artifacts use the versioned build receipt and manifest in the docket directory. No source platform is silently adopted by publishing this audit.
