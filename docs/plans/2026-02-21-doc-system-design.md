# Agent-Driven Documentation System — Design Doc

**Date:** 2026-02-21
**Status:** Approved — Implementation Ready
**Owner:** Agent (Claude)
**Scope:** thegent + trace + workspace (federation hub)

---

## Executive Summary

Build a fully agent-driven documentation system that covers the complete lifecycle: raw conversation dumps → idea notes → research → specs → worklogs → changelogs → retrospectives → knowledge base extracts. Zero human authoring required. All doc types indexed in SQLite for bidirectional traceability, queried by VitePress data loaders and FastMCP tools.

**Three outputs:**
1. **VitePress docsite** (thegent + trace, 5 views: lab / docs / kb / audit / pm-prep)
2. **SQLite doc index** (all frontmatter + relations, queried by MCP tools + sidebar generator)
3. **Federation hub** (workspace-level VitePress aggregating both projects, replacing MkDocs)

**Out of scope for this phase:** PM/Jira-like Kanban (trace future), companion Next.js app, Fumadocs migration.

---

## 1. Decisions

| # | Decision | Rationale |
|---|----------|-----------|
| D1 | VitePress stays as primary docsite (thegent + trace) | 6,000-line sidebar-auto.ts, 8 plugins, full enhancement plan already written — migration to Fumadocs discards all of it |
| D2 | MkDocs workspace hub migrates to VitePress federation hub | Single stack, cross-project-links plugin already works, consistent dev model |
| D3 | SQLite as doc index DB (phase 1) | Zero ops, ships with Python stdlib, embedded in docs-engine package, upgrade path to Postgres later |
| D4 | Fumadocs not adopted | VitePress + Vue components covers all needed surfaces; Next.js runtime not warranted now |
| D5 | docs-engine lives in thegent as Python package | Follows existing pattern (vitepress-agent-workflow.py, generate-sidebar.py, etc.) |
| D6 | Promotion is hybrid | Category auto-promote + frontmatter `status` field + agent-triggered rewrite |
| D7 | Raw Layer 0 docs excluded from VitePress build | Extends existing srcExclude in config.ts |

---

## 2. Doc Type Taxonomy (26 types, 5 layers)

### Layer 0 — Raw/Ephemeral (never built into VitePress)

| Type | File Pattern | Created By | Retention |
|------|-------------|------------|-----------|
| ConversationDump | `docs/research/CONVERSATION_DUMP_YYYY-MM-DD.md` | session-end hook | 90 days then archive |
| SessionMemory | `.claude/.../memory/MEMORY.md` | agent explicit | permanent |
| ScratchNote | `docs/scratch/YYYYMMDD-*.md` | any agent | 48h then auto-promote or discard |
| AgentWorklog | `docs/reference/WORK_STREAM.md` entries | claim/complete pattern | permanent |

### Layer 1 — Informal/Working (VitePress `/lab/` view only)

| Type | File Pattern | Created By | Promoted To |
|------|-------------|------------|-------------|
| IdeaNote | `docs/ideas/YYYY-MM-DD-{slug}.md` | any agent / `docs idea` CLI | ResearchDoc or DesignDoc |
| ResearchDoc | `docs/research/{TOPIC}.md` | research agent | DesignDoc or FR |
| DebugLog | `docs/debug/YYYY-MM-DD-{issue}.md` | any agent | IncidentRetro if significant |
| ChangeProposal | `docs/changes/{name}/proposal.md` | any agent | ChangeDesign |
| WorklogEntry | `docs/worklogs/WL-{NNN}.md` | post-commit hook | Promoted automatically (audit layer) |

### Layer 2 — Formal/Spec (VitePress `/docs/` view)

| Type | File Pattern | Created By | ID System |
|------|-------------|------------|-----------|
| PRD | `PRD.md` (root) | BMAD pm agent | E{n}.{m} epics |
| FunctionalRequirements | `FUNCTIONAL_REQUIREMENTS.md` (root) | BMAD analyst | FR-{CAT}-{NNN} |
| ADR | `docs/adr/ADR-{NNN}-{slug}.md` | BMAD architect | ADR-{NNN} |
| UserJourney | `USER_JOURNEYS.md` (root) | BMAD ux agent | UJ-{N} |
| ImplementationPlan | `PLAN.md` (root) | BMAD sm | P{n}.{m} tasks |
| ContextDoc | `docs/context/{technology}.md` | any agent | — |
| ArchitectureDoc | `docs/reference/ARCHITECTURE_*.md` | architect agent | — |
| DesignDoc | `docs/plans/YYYY-MM-DD-{topic}-design.md` | brainstorming skill | — |

### Layer 3 — Delivery/Audit (VitePress `/audit/` view, append-only)

| Type | File Pattern | Created By | Trigger |
|------|-------------|------------|---------|
| SprintPlan | `docs/sprints/SPRINT-{NNN}.md` | BMAD sm | sprint-planning workflow |
| ChangeDesign | `docs/changes/{name}/design.md` | architect agent | proposal approved |
| ChangeTasks | `docs/changes/{name}/tasks.md` | sm agent | design approved |
| TestLogEntry | `docs/test-logs/YYYY-MM-DD-{run}.md` | post-test hook | test suite completes |
| Changelog | `CHANGELOG.md` (root) | git-cliff | `git tag` |
| CompletionReport | `docs/reports/YYYY-MM-DD-{feature}-complete.md` | story-done workflow | BMAD story-done |

### Layer 4 — Retrospective/Knowledge (VitePress `/kb/` view)

| Type | File Pattern | Created By | Trigger |
|------|-------------|------------|---------|
| SprintRetro | `docs/retros/SPRINT-{NNN}-retro.md` | BMAD sm | retrospective workflow |
| EpicRetro | `docs/retros/EPIC-{id}-retro.md` | BMAD sm | epic complete |
| IncidentRetro | `docs/retros/INCIDENT-{id}-retro.md` | any agent | debug log promoted |
| KnowledgeExtract | `docs/kb/{topic}/{slug}.md` | semantic indexer | nightly run |

---

## 3. Universal Frontmatter Schema

All docs (except ConversationDump) use this base frontmatter:

```yaml
---
# Required
type: idea | research | debug | proposal | worklog | prd | fr | adr | journey | plan | context | arch | design | sprint | change-design | change-tasks | test-log | changelog | completion | retro | kb
status: draft | active | staging | published | archived | deprecated
date: YYYY-MM-DD
title: "Human-readable title"

# Traceability (fill what applies)
relates_to: []          # list of doc IDs or file paths
traces_to: []           # FR-XXX-NNN, ADR-NNN, E{n}.{m} IDs
author: agent           # "agent" or harness name
session_id: ""          # thegent session ID if applicable
git_commit: ""          # SHA if commit-linked

# Layer-specific
layer: 0 | 1 | 2 | 3 | 4
tags: []
---
```

**Pydantic enforcement:** `docs_engine.schema` validates every doc on write. Pre-write hook rejects docs missing required fields.

---

## 4. Idea → Retrospective Lifecycle

```
IDEATION ──────────────────────────────────────────────────────────────────────────────────
IdeaNote (draft)  ──agent promotes──►  ResearchDoc (active)  ──agent promotes──►  DesignDoc
     │                                        │                                       │
     └─ session hook captures it              └─ findings feed PRD/FR                 └─ brainstorming skill

SPECIFICATION ─────────────────────────────────────────────────────────────────────────────
DesignDoc (approved)  ──writing-plans──►  PLAN.md  ──BMAD pm/analyst──►  PRD + FR + ADR
                                              │
                                              └─ SprintPlan generated (BMAD sm)

EXECUTION ─────────────────────────────────────────────────────────────────────────────────
dev-story workflow  ──per commit──►  WorklogEntry  ──per story done──►  CompletionReport
                                                                              │
                                    TestLogEntry  ◄──post-test hook──────────┘

RELEASE ────────────────────────────────────────────────────────────────────────────────────
git tag  ──git-cliff──►  Changelog  ──semantic-release──►  version bump

LEARNING ───────────────────────────────────────────────────────────────────────────────────
retrospective workflow  ──►  SprintRetro / EpicRetro  ──nightly indexer──►  KnowledgeExtract
                                                                                  │
                                                        bidirectional links ◄─────┘
                                                        feeds /kb/ VitePress view
```

---

## 5. docs-engine Package Architecture

```
thegent/docs_engine/
├── __init__.py
├── schema/
│   ├── base.py                # DocFrontmatter (Pydantic BaseModel)
│   ├── registry.py            # type string → schema class mapping
│   ├── raw.py                 # Layer 0 schemas
│   ├── informal.py            # Layer 1 schemas
│   ├── formal.py              # Layer 2 schemas
│   ├── audit.py               # Layer 3 schemas
│   └── kb.py                  # Layer 4 schemas
│
├── templates/                 # Per-type markdown templates (Jinja2)
│   ├── idea.md.j2
│   ├── research.md.j2
│   ├── adr.md.j2              # MADR format (extends existing)
│   ├── worklog.md.j2
│   ├── test-log.md.j2
│   ├── completion.md.j2
│   ├── retro.md.j2
│   └── kb.md.j2
│
├── capture/
│   ├── writer.py              # DocWriter: validate schema → write file → index
│   ├── session_hook.py        # Integrates with session-end-write-dump.sh
│   ├── commit_hook.py         # post-commit → WorklogEntry
│   └── test_hook.py           # post-test → TestLogEntry
│
├── db/
│   ├── schema.sql             # CREATE TABLE docs, entities, relations, events
│   ├── indexer.py             # frontmatter → SQLite on file write (watchdog)
│   ├── queries.py             # get_by_type, get_by_status, get_relations, search
│   └── migrate.py             # schema version migrations
│
├── promote/
│   ├── rules.py               # PromotionRule per type (conditions → target status)
│   └── runner.py              # Batch promotion runner (nightly + on-demand)
│
├── sidebar/
│   ├── generator.py           # Evolved generate-sidebar.py → sidebar-auto.ts
│   └── watcher.py             # watchdog fs events → regenerate sidebar
│
├── semantic/
│   ├── indexer.py             # Nightly: extract decisions/lessons/FRs from raw docs
│   └── linker.py              # Build bidirectional relates_to in db
│
├── git/
│   ├── cliff.py               # git-cliff wrapper: post-tag → Changelog update
│   ├── worklog.py             # git log → WorklogEntry batch backfill
│   └── blame.py               # git blame → attribution in db.events
│
├── federation/
│   ├── hub_generator.py       # Generates workspace VitePress hub config
│   └── cross_project.py       # Extends existing cross-project-links.ts
│
├── mcp/
│   └── tools.py               # FastMCP registration of all thegent_doc_* tools
│
└── cli/
    └── commands.py            # typer CLI: docs new/promote/search/sprint/kb/index
```

**~1,400 LOC total.** No function exceeds 40 lines. All complexity <= 10.

---

## 6. MCP Tools (8 tools via FastMCP)

| Tool | Description |
|------|-------------|
| `thegent_doc_new` | Create a new doc of any type using template + schema validation |
| `thegent_doc_promote` | Promote a doc (layer N → N+1), rewrite if needed |
| `thegent_doc_search` | Full-text + frontmatter search across SQLite index |
| `thegent_doc_get` | Get doc by ID, type, or path — returns content + metadata |
| `thegent_doc_relate` | Add bidirectional link between two docs |
| `thegent_doc_status` | Get lifecycle status of a doc or sprint |
| `thegent_doc_sprint_board` | Get all stories for a sprint with statuses |
| `thegent_doc_kb_query` | Query knowledge base extracts by topic or tag |

---

## 7. CLI Commands (`docs` subcommand)

```bash
docs new idea "Some idea title"           # Create IdeaNote from template
docs new research "Topic"                 # Create ResearchDoc
docs new adr "Decision title"             # Create ADR with next sequential ID
docs new worklog --commit abc1234         # Create WorklogEntry from commit
docs promote docs/ideas/2026-02-21-x.md  # Promote to next layer
docs search "query string"               # Search SQLite index
docs index rebuild                        # Rebuild SQLite from all markdown files
docs sidebar regenerate                  # Regenerate sidebar-auto.ts
docs sprint new 042                       # Create SPRINT-042.md from template
docs kb query "topic"                    # Query knowledge base
docs federation sync                     # Sync hub VitePress config
```

---

## 8. VitePress Integration

### 8.1 Wire sidebar-auto.ts into config.ts (fix the gap)

`docs/.vitepress/config.ts` currently imports `sidebar` from `./sidebar` (4,132-line manual file).
**Change:** import from `./sidebar-auto` instead. Run `docs sidebar regenerate` before each build.

### 8.2 srcExclude expansion

```typescript
srcExclude: [
  'docset/**', 'plans/**', 'research/**',        // existing
  'reference/api/**', 'context/**',               // existing
  'scratch/**',                                   // Layer 0: scratch notes
  'ideas/**',                                     // Layer 1 raw ideas (included in /lab/ build separately)
  'debug/**',                                     // Layer 1 debug logs
]
```

### 8.3 New VitePress data loaders (`.vitepress/data/`)

```typescript
// docs/.vitepress/data/audit-log.data.ts
// Queries SQLite → returns ordered WorklogEntry + TestLog + Changelog events

// docs/.vitepress/data/kb-graph.data.ts
// Queries SQLite relations → returns nodes/edges for KBGraph.vue

// docs/.vitepress/data/sprint-board.data.ts
// Queries SQLite → returns sprint stories with statuses
```

### 8.4 New Vue components (`.vitepress/theme/components/`)

| Component | View | Purpose |
|-----------|------|---------|
| `AuditTimeline.vue` | `/audit/` | Chronological event timeline from audit log |
| `KBGraph.vue` | `/kb/` | Bidirectional link graph (vis.js/d3) |
| `DocStatusBadge.vue` | All | Frontmatter status display |
| `TraceabilityTable.vue` | FR/ADR pages | FR → code → test matrix inline |

### 8.5 Federation Hub (replace MkDocs)

New `docs-hub/` at workspace root:
```
/Users/<REDACTED>/temp-PRODVERCEL/485/kush/docs-hub/
├── .vitepress/
│   ├── config.ts          # Hub config with cross-project-links to thegent + trace
│   └── sidebar.ts         # Auto-generated from both project sidebars
└── index.md               # Hub landing page
```

---

## 9. Git Integration

| Git Event | Hook | Output |
|-----------|------|--------|
| `post-commit` | `hooks/post-commit-worklog.sh` | WorklogEntry written to `docs/worklogs/WL-{NNN}.md` |
| `post-merge` | `hooks/post-merge-story.sh` | Story status updated in SprintPlan |
| `post-tag` | `hooks/post-tag-changelog.sh` | git-cliff runs → CHANGELOG.md updated |
| `post-push` | `hooks/post-push-federation.sh` | Federation hub sidebar regenerated |

All hooks follow existing pattern: `hooks/<event>-<name>.sh` + registered in `hooks/hook-config.yaml`.

---

## 10. Promotion Rules

| Type | Auto-Promote Condition | Target Status |
|------|----------------------|---------------|
| ScratchNote | Age > 48h AND has title + body | `idea` → IdeaNote, else `archived` |
| IdeaNote | Agent calls `thegent_doc_promote` OR `status: ready` | `active` ResearchDoc |
| WorklogEntry | Always on write | `published` (audit layer, immutable) |
| TestLogEntry | Always on write | `published` (audit layer, immutable) |
| ConversationDump | Never | Stays `draft`, feeds semantic indexer only |
| ResearchDoc | `status: ready` in frontmatter | `staging` → triggers DesignDoc creation |
| ADR | `status: accepted` in frontmatter | Published to `/docs/` view |

---

## 11. Semantic Indexer (Nightly Agent)

**Trigger:** `post-session` hook OR nightly cron via `thegent plan loop`.

**Process:**
1. Scan `docs/research/`, `docs/retros/`, `CONVERSATION_DUMP_*.md` for new/changed docs since last run
2. Extract: decisions made, lessons learned, patterns established, FRs referenced, open questions
3. Write `KnowledgeExtract` to `docs/kb/{topic}/{YYYY-MM-DD}-{slug}.md`
4. Index into SQLite `relations` table: `source_doc` ↔ `kb_entry`
5. Update bidirectional `relates_to` in source doc frontmatter

**Output:** ~1 KB extract per session, fully indexed, queryable via `thegent_doc_kb_query`.

---

## 12. Implementation Phases

| Phase | Scope | Deliverables |
|-------|-------|-------------|
| **P1** | Foundation | schema/, templates/, db/ (SQLite), DocWriter, docs-engine package wired into thegent |
| **P2** | Capture pipeline | session hook integration, commit_hook, test_hook, `docs new` CLI |
| **P3** | VitePress wiring | sidebar-auto.ts fix, data loaders, AuditTimeline + KBGraph components |
| **P4** | Git integration | cliff.py, worklog.py, post-commit/tag hooks registered |
| **P5** | Semantic indexer | nightly extract agent, bidirectional linker |
| **P6** | MCP tools | FastMCP registration of all 8 tools |
| **P7** | Federation hub | docs-hub/ at workspace, MkDocs deprecated |

---

## 13. Files to Create/Modify

### Create (new)
- `thegent/docs_engine/` — full package (~1,400 LOC)
- `thegent/docs_engine/templates/*.md.j2` — 8 templates
- `thegent/docs_engine/db/schema.sql`
- `thegent/docs/.vitepress/data/audit-log.data.ts`
- `thegent/docs/.vitepress/data/kb-graph.data.ts`
- `thegent/docs/.vitepress/data/sprint-board.data.ts`
- `thegent/docs/.vitepress/theme/components/AuditTimeline.vue`
- `thegent/docs/.vitepress/theme/components/KBGraph.vue`
- `thegent/docs/.vitepress/theme/components/DocStatusBadge.vue`
- `thegent/docs/.vitepress/theme/components/TraceabilityTable.vue`
- `thegent/hooks/post-commit-worklog.sh`
- `thegent/hooks/post-tag-changelog.sh`
- `kush/docs-hub/.vitepress/config.ts` (federation hub)

### Modify (evolve existing)
- `thegent/docs/.vitepress/config.ts` — wire sidebar-auto.ts, add data loaders
- `thegent/scripts/generate-sidebar.py` → `docs_engine/sidebar/generator.py`
- `thegent/scripts/vitepress-agent-workflow.py` → integrate docs-engine
- `thegent/hooks/session-end-write-dump.sh` → call docs_engine.capture.session_hook
- `thegent/hooks/hook-config.yaml` — register new git hooks
- `thegent/pyproject.toml` — add docs_engine package + jinja2, watchdog deps
- `thegent/mcp/` — register thegent_doc_* tools via FastMCP

### Delete (after migration)
- `kush/mkdocs.yml` — replaced by docs-hub VitePress
- `thegent/docs/.vitepress/sidebar.ts` — replaced by sidebar-auto.ts
