# PhenoApps goals, usability and completion audit

Observed 2026-10-16 Pacific. Documentation-only assessment; no product state changed.

PhenoApps holds several incompatible source lineages. Its default is an archive shelf, while substantial applications survive on older branches and open PRs. An absent default-branch directory does not prove that an application never existed. Conversely, retained source and passing historical tests do not establish an installed, working application.

| Read | Purpose |
|---|---|
| [Goals and usability](goals-usability.md) | Nine product journeys, concrete implementation, mock/stub distinctions and missing acceptance |
| [Component matrix](component-matrix.md) | Every holding group, its goal, source custody, disposition and next decision |
| [Branch reconciliation](branch-custody.md) | Source identities, gitlinks, open imports and hosted status |
| [Completion DAG and effort](completion-plan.md) | Useful CVP gates, full-project boundaries, dependencies and conditional estimates |
| [Manifest appendix A](manifests-a.md) / [B](manifests-b.md) | All 231 unique manifest paths mapped to parent products, metadata and structural source/test evidence |
| [Evidence](evidence.md) | Immutable source links, examined implementation files, coverage limits and verification |

## Assessment contract

- **CVP** means a complete valuable product journey for a named user, with errors/recovery and durable output; it is not permission to ship a placeholder.
- **S**: source observed. **I**: relevant integration observed statically. **T**: historical/current hosted evidence identified. **U**: installed/runtime acceptance UNKNOWN. No product receives an unqualified usable/complete label here.
- Mock data behind explicit fixtures/test features is legitimate test support. A production handler returning invented success/data is a product gap. HTML input `placeholder` attributes and template substitution are not implementation stubs.
- Source/test counts in appendices measure structural presence, not coverage or passing tests. Nested workspace counts overlap and must not be summed as independent products.
- Existing paused/archive decisions remain in force. Suggested future work is conditional analysis, not revival, migration, release or deletion authorization.
- Fork only where custody and upstream lineage support it. Bifrost source explicitly consumes upstream; this audit does not invent upstream/fork relationships for original projects.

## Scope and placement

One repository, KooshaPari/PhenoApps. Local metadata/read-only source review plus GitHub reads; docs created in a fresh worktree from remote `apps-extract`. No heavy compute, builds, app launches, screenshot/recording, CI reruns, external publishing or data mutation. Original ahead-two README commits and untracked documentation remain untouched.

Controlling dossier: `~/CodeProjects/docs/docs-5/products/PhenoApps/DOSSIER.md`. It describes a conditional collection, requires FocalPoint/Localbase/RIPFitnessApp disposition separately, and rejects shared-folder-as-shared-product assumptions. It does not authorize revival or migration. Localbase and RIPFitnessApp were not present in inspected branch trees; external custody remains UNKNOWN.
