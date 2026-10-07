# Version audit and identity policy

The byte inventory is `evidence/input-artifact-audit.json`. The inspected local lineage is: initial business dossier 0.2; integrated SH-SPEC 1.0, 1.1, 1.2; early V1 demonstration, source-backed V1 build, then the Shopping Home Drop with `package.json` version **1.2.0**. The sibling's supplied product brief independently says **PRD V1.2**. The filename suffix `(7)` is an upload/copy label, not proof of PRD version 7.

A bounded Library search surfaced earlier `shopping-companion-prd(3)` through `(6)` references. It did not establish a later integrated Shopping Home specification. No claim is made about an uninspected cloud project, deleted snapshot, or differently named artifact. Several same-name intermediate uploads appear in conversation history; a timestamp or repeated filename alone cannot establish identical bytes or a new semantic release. Exact bytes, document identity and build hash control.

## This package

| Namespace | Version | Meaning |
|---|---|---|
| Source brief | PRD-1.2 | Immutable supplied brief; not edited or relabeled |
| Product phase | V1 | Capability scope, not a software version |
| Integrated specification | SH-SPEC-1.3.0 | This revised architecture, operating and verification baseline |
| Executable Drop | DROP-1.3.0 | Successor of the delivered package.json 1.2.0; not a production app |
| Behavioral oracle | BC-1.0.0 | First independently named frozen candidate; no independent approval claimed |
| Capture extension | EXT-0.1.0 | First packaged capture implementation; browser qualification is per target |
| Kit | SH-KIT-2026.10.05.1 | Atomic handoff release; all components resolve through versions.json |
| Production app | Unreleased | No misleading APP-1.0 or live launch claim |

The earlier assistant proposed `DROP-0.3.0`. That would unnecessarily regress an already delivered `1.2.0`; the proposal is withdrawn. A spec revision never automatically increments a Drop. Here both advance to 1.3.0 because both changed independently. Future versions may diverge.

A source hash identifies executable inputs; an artifact hash identifies exact output bytes. Neither is a Git commit or a signature. Do not overwrite a published ZIP with different bytes under the same version. Rebuilds with changed outputs receive a build identifier; externally delivered changes receive the appropriate new package release. API compatibility is versioned separately from business behavior: renaming a public method may be a breaking interface change even when acceptance scenarios remain unchanged.

The current kit replaces prior *generated* active instructions, not source originals. Archive the old files outside the active agent context. Do not merge old instructions into the new set by date or by headline. Before retiring an older file, preserve unique human edits and resolve them through a change record.
