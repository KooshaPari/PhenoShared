# phenoDesign · Visual production v2

This expands the frontend/3D kit into a cross-media authoring, delivery and verification package. It is a **local integration overlay and agent handoff**, not a remotely committed implementation. Browse `index.html` for tools and skills.

## Contents

- `skills/`: 26 new workflows spanning raster, vector, typography, characters, animation, motion/video, generative media, native hosts, spatial work and E2E verification.
- `reference/frontend-3d-agent-kit/`: the complete original kit, including its 18 original skills, one upstream Anthropic skill, procedural trainer asset and web demos. Its evidence is historical and does not qualify this extension.
- `phenoDesign-overlay/`: a new private integration-primitives package and guarded replacements for PR87's Remotion staging, source geometry and timing components.
- `worker-recipes/`: native Illustrator, Photoshop and After Effects authoring canaries, plus Rive instructions. These are worker-side recipes, not a second engine under phenoDesign/engine.
- `scripts/`: environment probe, guarded overlay installer, Illustrator data compiler, media checks and skill activation.
- `examples/`: vector interaction canary, data jobs and source/acceptance examples.
- `resources/`: annotated source catalog and upstream skill acquisition references.
- `docs/`: ownership, actual repository audit, complete workflow and implementation backlog.
- `evidence/`: actual checks and explicitly labeled environment limitations from package preparation.

## Run locally

```sh
python scripts/probe_tools.py
node --test phenoDesign-overlay/packages/visual-production/test/*.test.mjs
python -m unittest discover -s tests -p 'test_*.py'
python scripts/apply_overlay.py --repo /path/to/PhenoDesign
```

## Handoff State

From `AGENT-HANDOFF.md` — the required scope is **all major visual forms**: frontend layout/type, vector illustration, raster/compositing, icons/identity, characters, frame animation, rigged interactive 2D, 2.5D, 3D objects/scenes/materials, procedural graphics, video/audio/captions, diagrams/data stories, editorial/print and spatial delivery. The product must support creation, iteration, export, actual consumption and E2E validation—not only screenshots or a renderer catalog.

**Intent and authority**: PhenoDesign is the coherent design-facing entry point. Reuse its accepted tokens/themes and the partially absorbed journey viewer/recorder/Remotion packages. Complete the user-requested breadth without building a second registry, graphics SDK or scheduler. Where asset-engine currently owns headless execution, expose it through phenoDesign or intentionally migrate ownership with source custody and consumer updates; do not maintain parallel owners. The user's current desired breadth supersedes a stale “tokens only” interpretation.

**Start from actual code**: Inspect current heads and working changes. The inspected snapshot was main `d11733b1525cb97e045dc7f8d67a05df5501f6c1`; PR87 head `6c99a15337505b55f46a9f576465db5e4053b416` on `absorb-phenojourneys-vue`. At inspection the PR was open/unmerged. Read the current migration and exact source before applying the supplied guarded overlay. Retain newer valid fixes.

**Required fixes and acceptance**:
1. Run `scripts/probe_tools.py`, inspect `docs/REPOSITORY-AUDIT.md`, and run overlay dry-run. Resolve missing migration prerequisites rather than recreating packages. Apply reviewed changes in an owned worktree. Preserve tokens/theme/public exports, tests and unrelated work.
2. Run the dependency-free regression suite, then actual workspace typechecks and target tests. Add Remotion to the workspace and align dependencies/lockfile using the locally installed toolchain. Test real SSR rendering; a `.mjs` syntax check is not that test.
3. Qualify the user's installed Illustrator and Photoshop on dedicated native hosts. Start from `worker-recipes/`. Run the create → editable save → close → cold reopen → structural inspection → export → independent pixel inspection journey. Resolve the script/plugin version, file-grant and session adapter gaps. Automate through the existing journey/native worker machinery; no foreground focus theft.
4. Prove one complete vector/raster/3D/motion product story in an actual consuming page. The story must contain real authored sources and useful interaction; it must not be a dashboard of placeholder shapes. The included dial/trainer are plumbing canaries only. Build and critique the final visual quality for the real subject.
5. Expand by capability demand. Use relevant skills, qualify/acquire missing tools through official sources, retain rights/provenance and complete the same E2E loop for each enabled adapter. Rive CLI, Lottie, Remotion, AE, Krita or Blender are choices, not mandatory installations.

Read the dry-run output. Reconcile PR87 and any changed heads first; the installer refuses to pretend absent migration files exist. Apply only on the intended owned worktree:

```sh
python scripts/apply_overlay.py --repo /path/to/PhenoDesign --apply
python scripts/activate_skills.py --repo /path/to/PhenoDesign --harness codex
```

Skill activation is another dry-run by default; add `--apply` after review. Forge uses `--harness forge`. Existing harness policy files are never replaced. Keep this extracted kit in a stable directory: inherited skills receive its actual absolute reference-kit path, so their original scripts and resources remain resolvable. Native recipes are not silently copied into a second render engine. After integration, align Remotion dependency versions and regenerate the actual Bun lockfile on device; no guessed lockfile is included.

## Boundaries

“Workflow coverage” does not mean every application, plugin and target has passed on-device E2E. Read `evidence/VALIDATION.md`. Native Adobe, Blender, Rive and complete Remotion rendering were not executed in this environment. The included technical shapes are canaries, not finished identity or character art. No Adobe binaries, proprietary fonts, purchased assets or credentials are included.
