# Merged Fragmented Markdown

## Source: docs/plans

## Source: 2026-02-21-ENHANCED_SESSION_SCRAPER.md

# Enhanced Session Scraper Plan (WL-156)

## WL-156 Implementation / Status (2026-02-22)

**Status:** Ready for implementation  
**Owner:** WL-156  
**Scope:** Triggered snapshot capture + normalized event emission for session scraping  
**Blockers:** None

### Trigger Schema (input contract)

```json
{
  "event_name": "session.scraper.snapshot.requested",
  "version": "v1",
  "required": [
    "event_id",
    "occurred_at",
    "trigger",
    "project_root"
  ],
  "properties": {
    "event_id": "uuid-v4",
    "occurred_at": "ISO-8601 UTC",
    "trigger": "manual|hook:pre-commit|hook:post-test|timer:15m|session:end",
    "project_root": "absolute path",
    "tags": "string[]",
    "since": "optional ISO-8601 UTC lower bound",
    "max_prompts": "optional int, default 200"
  }
}
```

### Emitted Event Schema (output contract)

```json
{
  "event_name": "session.scraper.snapshot.created",
  "version": "v1",
  "required": [
    "event_id",
    "request_event_id",
    "occurred_at",
    "snapshot_id",
    "snapshot_path",
    "summary"
  ],
  "properties": {
    "event_id": "uuid-v4",
    "request_event_id": "uuid-v4",
    "occurred_at": "ISO-8601 UTC",
    "snapshot_id": "snapshot-YYYYMMDDTHHMMSSffffffZ",
    "snapshot_path": "docs/dumps/session-snapshots/YYYY-MM-DD/*.json",
    "summary": {
      "prompts": "int",
      "commands": "int",
      "files": "int",
      "facts": "int",
      "decisions": "int",
      "tags": "int",
      "sources": "string[]"
    }
  }
}
```

```json
{
  "event_name": "session.scraper.snapshot.failed",
  "version": "v1",
  "required": [
    "event_id",
    "request_event_id",
    "occurred_at",
    "error_code",
    "error_message"
  ],
  "properties": {
    "event_id": "uuid-v4",
    "request_event_id": "uuid-v4",
    "occurred_at": "ISO-8601 UTC",
    "error_code": "SCRAPER_IO|SCRAPER_PARSE|SCRAPER_RUNTIME",
    "error_message": "string",
    "partial_snapshot_path": "optional path"
  }
}
```

### Immediate Next Coding Steps

1. Add `SessionScrapeRequestEvent`, `SessionSnapshotCreatedEvent`, and `SessionSnapshotFailedEvent` `TypedDict` contracts in `thegent/src/thegent/orchestration/state/session_scraper.py`.
2. Add `emit_snapshot_event(...)` in `thegent/src/thegent/orchestration/state/session_scraper.py` and call it from `persist_snapshot(...)` success/failure branches.
3. Add trigger normalization (`manual`, `hook:*`, `timer:*`, `session:end`) in `collect_snapshot(...)` to enforce the schema above.
4. Add unit tests in `thegent/tests/test_unit_session_scraper.py` that validate emitted payload shape for both `snapshot.created` and `snapshot.failed`.
5. Add one batch regression in `thegent/tests/test_unit_session_scraper_batch6.py` that verifies `request_event_id` propagation from request -> created/failed events.


---

## Source: 2026-02-21-SESSION_MEMORY_SYSTEM.md

# Session Memory System Plan (WL-155)

## Execution

### Implementation checklist
- [ ] Confirm baseline contracts in `thegent/src/thegent/session/manager.py` and `thegent/src/thegent/session/conversation_dumper.py`.
- [ ] Align capture hooks in `thegent/src/docs_engine/capture/session_hook.py` and `thegent/src/docs_engine/capture/writer.py` with session-memory write/read flow.
- [ ] Validate memory-layer integration points in `thegent/src/thegent/memory/memory_manager.py` and `thegent/src/thegent/infra/memory.py`.
- [ ] Wire/verify CLI surface for session-memory access in `thegent/src/thegent/cli/apps/session.py` and `thegent/src/thegent/cli/apps/memory.py`.
- [ ] Add/update focused coverage in `thegent/tests/session/test_session_manager.py`, `thegent/tests/thegent/session/test_conversation_dumper.py`, and `thegent/tests/memory/test_memory_manager.py`.

### Artifact paths
- Plan artifact: `docs/plans/2026-02-21-SESSION_MEMORY_SYSTEM.md`
- Session runtime code: `thegent/src/thegent/session/`
- Capture pipeline code: `thegent/src/docs_engine/capture/`
- Memory integration code: `thegent/src/thegent/memory/`
- Validation artifacts: `thegent/tests/session/`, `thegent/tests/memory/`, `thegent/tests/docs_engine/`

### Acceptance criteria
- Session lifecycle paths (`create/start/update/end`) persist and retrieve memory without regression in `thegent/src/thegent/session/`.
- Capture output written by `thegent/src/docs_engine/capture/` is consumable by session-memory readers without schema drift.
- Memory manager reads/writes are deterministic for the same session inputs in `thegent/src/thegent/memory/`.
- CLI session/memory commands resolve to the same canonical session id/path behavior for identical inputs.
- Targeted tests for session + memory paths pass with no new failures in touched suites.


---

## Source: 2026-02-21-doc-system-design.md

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


---

## Source: 2026-02-21-doc-system-impl-plan.md

# Agent-Driven Documentation System — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a fully agentic doc system: capture → index (SQLite) → promote → surface (VitePress), covering all 26 doc types across 5 lifecycle layers with MCP tools, CLI, git hooks, and a semantic knowledge extractor.

**Architecture:** `docs_engine` Python package in `thegent/` owns schema validation (Pydantic), SQLite indexing (via watchdog), capture hooks (session/commit/test), sidebar generation, semantic extraction, and FastMCP tool registration. VitePress consumes the SQLite index via TypeScript data loaders. A workspace-level VitePress hub replaces MkDocs.

**Tech Stack:** Python (Pydantic, typer, watchdog, Jinja2, structlog, orjson), SQLite (stdlib), FastMCP, VitePress (Vue 3, TypeScript), git-cliff (Rust CLI), watchdog for fs events.

**Design doc:** `docs/plans/2026-02-21-doc-system-design.md`

---

## Phase 1 — Foundation: Schema + DB + DocWriter

### Task 1: Package scaffold + base Pydantic schema

**Files:**
- Create: `thegent/docs_engine/__init__.py`
- Create: `thegent/docs_engine/schema/__init__.py`
- Create: `thegent/docs_engine/schema/base.py`
- Create: `thegent/docs_engine/schema/registry.py`
- Test: `thegent/tests/docs_engine/test_schema_base.py`

**Step 1: Write failing tests**

```python
# thegent/tests/docs_engine/test_schema_base.py
import pytest
from docs_engine.schema.base import DocFrontmatter, DocType, DocStatus, DocLayer

def test_base_schema_requires_type():
    with pytest.raises(Exception):
        DocFrontmatter(status="draft", date="2026-02-21", title="x", layer=1)

def test_base_schema_valid():
    doc = DocFrontmatter(
        type=DocType.IDEA,
        status=DocStatus.DRAFT,
        date="2026-02-21",
        title="My idea",
        layer=DocLayer.INFORMAL,
    )
    assert doc.type == DocType.IDEA
    assert doc.layer == DocLayer.INFORMAL

def test_base_schema_rejects_invalid_status():
    with pytest.raises(Exception):
        DocFrontmatter(type=DocType.IDEA, status="NOPE", date="2026-02-21", title="x", layer=1)
```

**Step 2: Run to verify failure**

```bash
cd thegent && uv run pytest tests/docs_engine/test_schema_base.py -v
```
Expected: `ModuleNotFoundError: No module named 'docs_engine'`

**Step 3: Implement**

```python
# thegent/docs_engine/schema/base.py
from __future__ import annotations
from enum import StrEnum
from typing import Optional
from pydantic import BaseModel, Field
import datetime

class DocType(StrEnum):
    CONVERSATION_DUMP = "conversation-dump"
    SESSION_MEMORY = "session-memory"
    SCRATCH = "scratch"
    AGENT_WORKLOG = "agent-worklog"
    IDEA = "idea"
    RESEARCH = "research"
    DEBUG_LOG = "debug-log"
    CHANGE_PROPOSAL = "change-proposal"
    WORKLOG = "worklog"
    PRD = "prd"
    FR = "fr"
    ADR = "adr"
    USER_JOURNEY = "user-journey"
    IMPL_PLAN = "impl-plan"
    CONTEXT_DOC = "context-doc"
    ARCH_DOC = "arch-doc"
    DESIGN_DOC = "design-doc"
    SPRINT_PLAN = "sprint-plan"
    CHANGE_DESIGN = "change-design"
    CHANGE_TASKS = "change-tasks"
    TEST_LOG = "test-log"
    CHANGELOG = "changelog"
    COMPLETION_REPORT = "completion-report"
    SPRINT_RETRO = "sprint-retro"
    EPIC_RETRO = "epic-retro"
    INCIDENT_RETRO = "incident-retro"
    KB_EXTRACT = "kb-extract"

class DocStatus(StrEnum):
    DRAFT = "draft"
    ACTIVE = "active"
    STAGING = "staging"
    PUBLISHED = "published"
    ARCHIVED = "archived"
    DEPRECATED = "deprecated"

class DocLayer(int):
    RAW = 0
    INFORMAL = 1
    FORMAL = 2
    AUDIT = 3
    KB = 4

class DocFrontmatter(BaseModel):
    type: DocType
    status: DocStatus
    date: str  # YYYY-MM-DD
    title: str
    layer: int = Field(ge=0, le=4)
    relates_to: list[str] = Field(default_factory=list)
    traces_to: list[str] = Field(default_factory=list)
    author: str = "agent"
    session_id: str = ""
    git_commit: str = ""
    tags: list[str] = Field(default_factory=list)
```

```python
# thegent/docs_engine/schema/__init__.py
from .base import DocFrontmatter, DocType, DocStatus, DocLayer
from .registry import SCHEMA_REGISTRY

__all__ = ["DocFrontmatter", "DocType", "DocStatus", "DocLayer", "SCHEMA_REGISTRY"]
```

```python
# thegent/docs_engine/schema/registry.py
from .base import DocType, DocFrontmatter

SCHEMA_REGISTRY: dict[DocType, type[DocFrontmatter]] = {
    t: DocFrontmatter for t in DocType
}
```

```python
# thegent/docs_engine/__init__.py
"""Agent-driven documentation system for thegent."""
__version__ = "0.1.0"
```

**Step 4: Register package in pyproject.toml**

In `thegent/pyproject.toml`, under `[tool.uv.sources]` or packages list, ensure `docs_engine` is discoverable. Add to dependencies:
```toml
"jinja2>=3.1",
"watchdog>=4.0",
```

**Step 5: Run tests to verify pass**

```bash
cd thegent && uv run pytest tests/docs_engine/test_schema_base.py -v
```
Expected: 3 PASSED

**Step 6: Commit**

```bash
git add thegent/docs_engine/ thegent/tests/docs_engine/test_schema_base.py thegent/pyproject.toml
git commit -m "feat(docs-engine): add base Pydantic frontmatter schema + DocType/Status/Layer enums"
```

---

### Task 2: SQLite DB schema + indexer

**Files:**
- Create: `thegent/docs_engine/db/__init__.py`
- Create: `thegent/docs_engine/db/schema.sql`
- Create: `thegent/docs_engine/db/indexer.py`
- Create: `thegent/docs_engine/db/queries.py`
- Test: `thegent/tests/docs_engine/test_db_indexer.py`

**Step 1: Write failing tests**

```python
# thegent/tests/docs_engine/test_db_indexer.py
import pytest
import tempfile
from pathlib import Path
from docs_engine.db.indexer import DocIndexer
from docs_engine.db.queries import DocQueries

@pytest.fixture
def tmp_db(tmp_path):
    db_path = tmp_path / "test.db"
    indexer = DocIndexer(db_path)
    indexer.init_schema()
    return indexer, DocQueries(db_path)

def test_index_doc(tmp_db):
    indexer, queries = tmp_db
    indexer.upsert_doc(
        path="docs/ideas/2026-02-21-test.md",
        frontmatter={"type": "idea", "status": "draft", "title": "Test idea", "layer": 1, "date": "2026-02-21"},
    )
    results = queries.get_by_type("idea")
    assert len(results) == 1
    assert results[0]["title"] == "Test idea"

def test_update_doc_status(tmp_db):
    indexer, queries = tmp_db
    indexer.upsert_doc(
        path="docs/ideas/2026-02-21-test.md",
        frontmatter={"type": "idea", "status": "draft", "title": "Test", "layer": 1, "date": "2026-02-21"},
    )
    indexer.upsert_doc(
        path="docs/ideas/2026-02-21-test.md",
        frontmatter={"type": "idea", "status": "active", "title": "Test", "layer": 1, "date": "2026-02-21"},
    )
    results = queries.get_by_type("idea")
    assert results[0]["status"] == "active"  # upsert replaces

def test_search_by_title(tmp_db):
    indexer, queries = tmp_db
    indexer.upsert_doc("a.md", {"type": "research", "status": "active", "title": "SQLite performance", "layer": 1, "date": "2026-02-21"})
    indexer.upsert_doc("b.md", {"type": "research", "status": "active", "title": "VitePress setup", "layer": 1, "date": "2026-02-21"})
    results = queries.search("SQLite")
    assert len(results) == 1
    assert "SQLite" in results[0]["title"]
```

**Step 2: Run to verify failure**

```bash
cd thegent && uv run pytest tests/docs_engine/test_db_indexer.py -v
```

**Step 3: Implement**

```sql
-- thegent/docs_engine/db/schema.sql
CREATE TABLE IF NOT EXISTS docs (
    path TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    status TEXT NOT NULL,
    title TEXT NOT NULL,
    layer INTEGER NOT NULL,
    date TEXT NOT NULL,
    author TEXT DEFAULT 'agent',
    session_id TEXT DEFAULT '',
    git_commit TEXT DEFAULT '',
    tags TEXT DEFAULT '[]',  -- JSON array
    relates_to TEXT DEFAULT '[]',
    traces_to TEXT DEFAULT '[]',
    indexed_at TEXT NOT NULL,
    content_hash TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS relations (
    source_path TEXT NOT NULL,
    target_path TEXT NOT NULL,
    relation_type TEXT NOT NULL,  -- relates_to | traces_to | supersedes
    PRIMARY KEY (source_path, target_path, relation_type)
);

CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT NOT NULL,  -- created | promoted | committed | tagged
    doc_path TEXT,
    git_ref TEXT DEFAULT '',
    timestamp TEXT NOT NULL,
    metadata TEXT DEFAULT '{}'  -- JSON
);

CREATE INDEX IF NOT EXISTS idx_docs_type ON docs(type);
CREATE INDEX IF NOT EXISTS idx_docs_status ON docs(status);
CREATE INDEX IF NOT EXISTS idx_docs_layer ON docs(layer);
CREATE INDEX IF NOT EXISTS idx_docs_date ON docs(date);
CREATE VIRTUAL TABLE IF NOT EXISTS docs_fts USING fts5(path, title, content=docs);
```

```python
# thegent/docs_engine/db/indexer.py
import sqlite3
import orjson
import datetime
from pathlib import Path

class DocIndexer:
    def __init__(self, db_path: Path) -> None:
        self._db_path = db_path

    def _conn(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self._db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def init_schema(self) -> None:
        schema_sql = (Path(__file__).parent / "schema.sql").read_text()
        with self._conn() as conn:
            conn.executescript(schema_sql)

    def upsert_doc(self, path: str, frontmatter: dict) -> None:
        now = datetime.datetime.utcnow().isoformat()
        with self._conn() as conn:
            conn.execute(
                """
                INSERT INTO docs (path, type, status, title, layer, date, author,
                    session_id, git_commit, tags, relates_to, traces_to, indexed_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(path) DO UPDATE SET
                    type=excluded.type, status=excluded.status, title=excluded.title,
                    layer=excluded.layer, date=excluded.date, indexed_at=excluded.indexed_at,
                    tags=excluded.tags, relates_to=excluded.relates_to, traces_to=excluded.traces_to
                """,
                (
                    path,
                    frontmatter.get("type", ""),
                    frontmatter.get("status", "draft"),
                    frontmatter.get("title", ""),
                    frontmatter.get("layer", 0),
                    frontmatter.get("date", ""),
                    frontmatter.get("author", "agent"),
                    frontmatter.get("session_id", ""),
                    frontmatter.get("git_commit", ""),
                    orjson.dumps(frontmatter.get("tags", [])).decode(),
                    orjson.dumps(frontmatter.get("relates_to", [])).decode(),
                    orjson.dumps(frontmatter.get("traces_to", [])).decode(),
                    now,
                ),
            )
```

```python
# thegent/docs_engine/db/queries.py
import sqlite3
import orjson
from pathlib import Path

class DocQueries:
    def __init__(self, db_path: Path) -> None:
        self._db_path = db_path

    def _conn(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self._db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def get_by_type(self, doc_type: str) -> list[dict]:
        with self._conn() as conn:
            rows = conn.execute("SELECT * FROM docs WHERE type=? ORDER BY date DESC", (doc_type,)).fetchall()
        return [dict(r) for r in rows]

    def get_by_status(self, status: str) -> list[dict]:
        with self._conn() as conn:
            rows = conn.execute("SELECT * FROM docs WHERE status=? ORDER BY date DESC", (status,)).fetchall()
        return [dict(r) for r in rows]

    def search(self, query: str) -> list[dict]:
        with self._conn() as conn:
            rows = conn.execute(
                "SELECT * FROM docs WHERE title LIKE ? ORDER BY date DESC",
                (f"%{query}%",)
            ).fetchall()
        return [dict(r) for r in rows]
```

**Step 4: Run tests**

```bash
cd thegent && uv run pytest tests/docs_engine/test_db_indexer.py -v
```
Expected: 3 PASSED

**Step 5: Commit**

```bash
git add thegent/docs_engine/db/
git commit -m "feat(docs-engine): add SQLite indexer with upsert, FTS table, relations/events schema"
```

---

### Task 3: Markdown frontmatter parser + DocWriter

**Files:**
- Create: `thegent/docs_engine/capture/writer.py`
- Create: `thegent/docs_engine/capture/__init__.py`
- Test: `thegent/tests/docs_engine/test_writer.py`

**Step 1: Write failing tests**

```python
# thegent/tests/docs_engine/test_writer.py
import pytest
from pathlib import Path
from docs_engine.capture.writer import DocWriter
from docs_engine.schema.base import DocType, DocStatus

def test_write_idea_creates_file(tmp_path):
    db = tmp_path / "test.db"
    docs_root = tmp_path / "docs"
    writer = DocWriter(docs_root=docs_root, db_path=db)
    path = writer.new(DocType.IDEA, title="Test idea", extra={"tags": ["test"]})
    assert path.exists()
    content = path.read_text()
    assert "type: idea" in content
    assert "Test idea" in content

def test_write_indexes_to_db(tmp_path):
    db = tmp_path / "test.db"
    docs_root = tmp_path / "docs"
    writer = DocWriter(docs_root=docs_root, db_path=db)
    writer.new(DocType.IDEA, title="Indexed idea")
    from docs_engine.db.queries import DocQueries
    results = DocQueries(db).get_by_type("idea")
    assert len(results) == 1

def test_write_rejects_invalid_schema(tmp_path):
    db = tmp_path / "test.db"
    docs_root = tmp_path / "docs"
    writer = DocWriter(docs_root=docs_root, db_path=db)
    with pytest.raises(ValueError, match="title"):
        writer.new(DocType.IDEA, title="")  # empty title not allowed
```

**Step 2: Run to verify failure**

```bash
cd thegent && uv run pytest tests/docs_engine/test_writer.py -v
```

**Step 3: Implement**

```python
# thegent/docs_engine/capture/writer.py
import datetime
from pathlib import Path
import yaml
from jinja2 import Environment, FileSystemLoader
from docs_engine.schema.base import DocFrontmatter, DocType, DocStatus, LAYER_FOR_TYPE
from docs_engine.db.indexer import DocIndexer

LAYER_FOR_TYPE: dict[DocType, int] = {
    DocType.CONVERSATION_DUMP: 0, DocType.SESSION_MEMORY: 0,
    DocType.SCRATCH: 0, DocType.AGENT_WORKLOG: 0,
    DocType.IDEA: 1, DocType.RESEARCH: 1, DocType.DEBUG_LOG: 1,
    DocType.CHANGE_PROPOSAL: 1, DocType.WORKLOG: 1,
    DocType.PRD: 2, DocType.FR: 2, DocType.ADR: 2,
    DocType.USER_JOURNEY: 2, DocType.IMPL_PLAN: 2,
    DocType.CONTEXT_DOC: 2, DocType.ARCH_DOC: 2, DocType.DESIGN_DOC: 2,
    DocType.SPRINT_PLAN: 3, DocType.CHANGE_DESIGN: 3, DocType.CHANGE_TASKS: 3,
    DocType.TEST_LOG: 3, DocType.CHANGELOG: 3, DocType.COMPLETION_REPORT: 3,
    DocType.SPRINT_RETRO: 4, DocType.EPIC_RETRO: 4,
    DocType.INCIDENT_RETRO: 4, DocType.KB_EXTRACT: 4,
}

PATH_PATTERN: dict[DocType, str] = {
    DocType.IDEA: "ideas/{date}-{slug}.md",
    DocType.RESEARCH: "research/{slug}.md",
    DocType.DEBUG_LOG: "debug/{date}-{slug}.md",
    DocType.WORKLOG: "worklogs/WL-{seq:04d}.md",
    DocType.ADR: "adr/ADR-{seq:03d}-{slug}.md",
    DocType.TEST_LOG: "test-logs/{date}-{slug}.md",
    DocType.COMPLETION_REPORT: "reports/{date}-{slug}-complete.md",
    DocType.SPRINT_RETRO: "retros/SPRINT-{seq:03d}-retro.md",
    DocType.KB_EXTRACT: "kb/{topic}/{date}-{slug}.md",
}

TEMPLATES_DIR = Path(__file__).parent.parent / "templates"

class DocWriter:
    def __init__(self, docs_root: Path, db_path: Path) -> None:
        self._docs_root = docs_root
        self._indexer = DocIndexer(db_path)
        self._indexer.init_schema()
        self._jinja = Environment(loader=FileSystemLoader(str(TEMPLATES_DIR)))

    def new(self, doc_type: DocType, title: str, **extra) -> Path:
        if not title or not title.strip():
            raise ValueError("title must not be empty")
        today = datetime.date.today().isoformat()
        slug = title.lower().replace(" ", "-")[:50]
        layer = LAYER_FOR_TYPE[doc_type]
        fm = DocFrontmatter(
            type=doc_type,
            status=DocStatus.DRAFT,
            date=today,
            title=title,
            layer=layer,
            **{k: v for k, v in extra.items() if k in DocFrontmatter.model_fields},
        )
        path = self._resolve_path(doc_type, slug, today)
        path.parent.mkdir(parents=True, exist_ok=True)
        content = self._render(doc_type, fm, title)
        path.write_text(content)
        self._indexer.upsert_doc(str(path.relative_to(self._docs_root)), fm.model_dump())
        return path

    def _resolve_path(self, doc_type: DocType, slug: str, date: str) -> Path:
        pattern = PATH_PATTERN.get(doc_type, f"{doc_type.value}/{date}-{{slug}}.md")
        rel = pattern.format(date=date, slug=slug, seq=1, topic=slug)
        return self._docs_root / rel

    def _render(self, doc_type: DocType, fm: DocFrontmatter, title: str) -> str:
        fm_str = yaml.dump(fm.model_dump(exclude_none=True), default_flow_style=False)
        tpl_name = f"{doc_type.value}.md.j2"
        try:
            tpl = self._jinja.get_template(tpl_name)
            body = tpl.render(title=title, fm=fm)
        except Exception:
            body = f"# {title}\n\n<!-- TODO: fill in content -->\n"
        return f"---\n{fm_str}---\n\n{body}"
```

**Step 4: Run tests**

```bash
cd thegent && uv run pytest tests/docs_engine/test_writer.py -v
```
Expected: 3 PASSED

**Step 5: Commit**

```bash
git add thegent/docs_engine/capture/ thegent/tests/docs_engine/test_writer.py
git commit -m "feat(docs-engine): add DocWriter - validates schema, renders template, writes file, indexes to SQLite"
```

---

### Task 4: Jinja2 templates for core doc types

**Files:**
- Create: `thegent/docs_engine/templates/idea.md.j2`
- Create: `thegent/docs_engine/templates/research.md.j2`
- Create: `thegent/docs_engine/templates/adr.md.j2`
- Create: `thegent/docs_engine/templates/worklog.md.j2`
- Create: `thegent/docs_engine/templates/test-log.md.j2`
- Create: `thegent/docs_engine/templates/completion-report.md.j2`
- Create: `thegent/docs_engine/templates/sprint-retro.md.j2`
- Create: `thegent/docs_engine/templates/kb-extract.md.j2`

These are static templates — no failing test required, just create them. Templates should have placeholder sections matching the metadata schema from the design doc.

```jinja2
{# idea.md.j2 #}
# {{ title }}

## Hypothesis
<!-- What is the core idea? What problem does it solve? -->

## Context
<!-- What triggered this idea? Session / conversation / observation? -->

## Open Questions
<!-- What needs to be researched or decided before this can progress? -->

## Next Step
<!-- promote to research / archive / spike -->
```

```jinja2
{# research.md.j2 #}
# {{ title }}

## Background
<!-- Problem space, motivation, prior art -->

## Findings
<!-- What was discovered? -->

## Gaps
<!-- What is still unknown? -->

## Sources
<!-- URLs, session IDs, conversation dumps referenced -->

## Next Step
<!-- promote to DesignDoc / FR / archive -->
```

```jinja2
{# adr.md.j2 #}
# {{ title }}

## Context
<!-- Problem statement and constraints -->

## Decision
<!-- What was decided -->

## Rationale
<!-- Why this decision -->

## Alternatives Considered

### Alternative 1
- **Pros:**
- **Cons:**
- **Rejected because:**

## Consequences

### Positive

### Negative

### Risks

## Implementation Notes

## References
```

```jinja2
{# worklog.md.j2 #}
# Worklog: {{ title }}

## What Changed
<!-- Brief description of the change -->

## Why
<!-- Motivation / linked FR or story -->

## Files Touched
<!-- List of files modified -->

## Next
<!-- What comes after this change -->
```

```jinja2
{# test-log.md.j2 #}
# Test Log: {{ title }}

## Run Summary
| Metric | Value |
|--------|-------|
| Total | |
| Passed | |
| Failed | |
| Coverage | |

## Failed Tests
<!-- List failing tests with error summaries -->

## Coverage Delta
<!-- +/- coverage from prior run -->

## FRs Covered
<!-- FR-XXX-NNN list -->
```

```jinja2
{# completion-report.md.j2 #}
# Completion Report: {{ title }}

## Summary
<!-- What was built / delivered -->

## Metrics
| Metric | Value |
|--------|-------|
| FRs Closed | |
| Tests Added | |
| Coverage | |
| LOC | |

## FRs Closed

## Known Issues / Follow-ups
```

```jinja2
{# sprint-retro.md.j2 #}
# Sprint Retrospective: {{ title }}

## What Worked Well

## What Didn't Work

## Action Items
| Action | Owner | Due |
|--------|-------|-----|

## Lessons → KB
<!-- Lessons that should be extracted to knowledge base -->
```

```jinja2
{# kb-extract.md.j2 #}
# KB: {{ title }}

**Topic:** {{ fm.tags | join(', ') }}
**Source docs:** {{ fm.relates_to | join(', ') }}

## Extracted Content

## Patterns / Rules Established

## Decisions Referenced

## Related KB Entries
```

**Step: Commit**

```bash
git add thegent/docs_engine/templates/
git commit -m "feat(docs-engine): add Jinja2 templates for all 8 core doc types"
```

---

## Phase 2 — Capture Pipeline

### Task 5: Session-end hook integration

**Files:**
- Create: `thegent/docs_engine/capture/session_hook.py`
- Modify: `thegent/hooks/session-end-write-dump.sh` — add call to `docs_engine.capture.session_hook`
- Test: `thegent/tests/docs_engine/test_session_hook.py`

**Step 1: Write failing tests**

```python
# thegent/tests/docs_engine/test_session_hook.py
import pytest
from pathlib import Path
from docs_engine.capture.session_hook import write_conversation_dump

def test_dump_creates_file(tmp_path):
    docs_root = tmp_path / "docs"
    db = tmp_path / "test.db"
    path = write_conversation_dump(
        docs_root=docs_root,
        db_path=db,
        session_id="test-sess-001",
        content="## Issues Addressed\n\nFixed the thing.\n",
    )
    assert path.exists()
    text = path.read_text()
    assert "session_id: test-sess-001" in text
    assert "Fixed the thing" in text

def test_dump_indexed_as_raw(tmp_path):
    docs_root = tmp_path / "docs"
    db = tmp_path / "test.db"
    write_conversation_dump(docs_root=docs_root, db_path=db, session_id="x", content="content")
    from docs_engine.db.queries import DocQueries
    results = DocQueries(db).get_by_type("conversation-dump")
    assert len(results) == 1
    assert results[0]["layer"] == 0
```

**Step 2: Run to verify failure**

```bash
cd thegent && uv run pytest tests/docs_engine/test_session_hook.py -v
```

**Step 3: Implement**

```python
# thegent/docs_engine/capture/session_hook.py
import datetime
from pathlib import Path
from docs_engine.schema.base import DocType, DocStatus, DocFrontmatter
from docs_engine.db.indexer import DocIndexer
import yaml

def write_conversation_dump(
    docs_root: Path,
    db_path: Path,
    session_id: str,
    content: str,
) -> Path:
    today = datetime.date.today().isoformat()
    filename = f"CONVERSATION_DUMP_{today}.md"
    path = docs_root / "research" / filename
    path.parent.mkdir(parents=True, exist_ok=True)

    fm = DocFrontmatter(
        type=DocType.CONVERSATION_DUMP,
        status=DocStatus.DRAFT,
        date=today,
        title=f"Conversation Dump {today}",
        layer=0,
        session_id=session_id,
    )
    fm_str = yaml.dump(fm.model_dump(exclude_none=True), default_flow_style=False)
    full_content = f"---\n{fm_str}---\n\n{content}"

    if path.exists():
        existing = path.read_text()
        path.write_text(existing + f"\n\n---\n\n{content}")
    else:
        path.write_text(full_content)

    indexer = DocIndexer(db_path)
    indexer.init_schema()
    indexer.upsert_doc(str(path.relative_to(docs_root)), fm.model_dump())
    return path
```

**Step 4: Modify session-end-write-dump.sh**

Find the line in `thegent/hooks/session-end-write-dump.sh` where the dump is written (likely an `echo` or `cat` redirect). Add after it:

```bash
# Index dump into docs-engine SQLite
if command -v uv &>/dev/null; then
    uv run --project "${THEGENT_ROOT}" python -c "
from docs_engine.capture.session_hook import write_conversation_dump
from pathlib import Path
# Already written by shell hook; just index it
from docs_engine.db.indexer import DocIndexer
import datetime, os
db = Path(os.environ.get('DOCS_ENGINE_DB', '${THEGENT_ROOT}/.docs-engine/index.db'))
" 2>/dev/null || true
fi
```

Note: The hook already writes the dump file. We just need to ensure the indexer picks it up via the watchdog watcher (Task 8) rather than inline here to avoid shell complexity.

**Step 5: Run tests**

```bash
cd thegent && uv run pytest tests/docs_engine/test_session_hook.py -v
```
Expected: 2 PASSED

**Step 6: Commit**

```bash
git add thegent/docs_engine/capture/session_hook.py thegent/tests/docs_engine/test_session_hook.py
git commit -m "feat(docs-engine): session-end hook writes conversation dump + indexes to SQLite"
```

---

### Task 6: Commit hook — WorklogEntry writer

**Files:**
- Create: `thegent/docs_engine/capture/commit_hook.py`
- Create: `thegent/hooks/post-commit-worklog.sh`
- Test: `thegent/tests/docs_engine/test_commit_hook.py`

**Step 1: Write failing tests**

```python
# thegent/tests/docs_engine/test_commit_hook.py
import pytest
from pathlib import Path
from docs_engine.capture.commit_hook import write_worklog_entry

def test_worklog_created(tmp_path):
    docs_root = tmp_path / "docs"
    db = tmp_path / "test.db"
    path = write_worklog_entry(
        docs_root=docs_root,
        db_path=db,
        commit_sha="abc1234",
        commit_msg="feat: add thing",
        files_changed=["src/foo.py"],
    )
    assert path.exists()
    text = path.read_text()
    assert "abc1234" in text
    assert "feat: add thing" in text

def test_worklog_sequential_numbering(tmp_path):
    docs_root = tmp_path / "docs"
    db = tmp_path / "test.db"
    p1 = write_worklog_entry(docs_root=docs_root, db_path=db, commit_sha="a", commit_msg="first", files_changed=[])
    p2 = write_worklog_entry(docs_root=docs_root, db_path=db, commit_sha="b", commit_msg="second", files_changed=[])
    assert p1.name == "WL-0001.md"
    assert p2.name == "WL-0002.md"
```

**Step 2: Run to verify failure**

```bash
cd thegent && uv run pytest tests/docs_engine/test_commit_hook.py -v
```

**Step 3: Implement**

```python
# thegent/docs_engine/capture/commit_hook.py
import datetime
import yaml
from pathlib import Path
from docs_engine.schema.base import DocFrontmatter, DocType, DocStatus
from docs_engine.db.indexer import DocIndexer

def write_worklog_entry(
    docs_root: Path,
    db_path: Path,
    commit_sha: str,
    commit_msg: str,
    files_changed: list[str],
) -> Path:
    worklogs_dir = docs_root / "worklogs"
    worklogs_dir.mkdir(parents=True, exist_ok=True)
    seq = len(list(worklogs_dir.glob("WL-*.md"))) + 1
    path = worklogs_dir / f"WL-{seq:04d}.md"

    today = datetime.date.today().isoformat()
    fm = DocFrontmatter(
        type=DocType.WORKLOG,
        status=DocStatus.PUBLISHED,
        date=today,
        title=f"WL-{seq:04d}: {commit_msg[:60]}",
        layer=3,
        git_commit=commit_sha,
    )
    fm_str = yaml.dump(fm.model_dump(exclude_none=True), default_flow_style=False)
    body = f"# WL-{seq:04d}: {commit_msg}\n\n## What Changed\n{commit_msg}\n\n## Files Touched\n"
    body += "\n".join(f"- `{f}`" for f in files_changed)
    body += "\n\n## Next\n<!-- TODO -->\n"
    path.write_text(f"---\n{fm_str}---\n\n{body}")

    indexer = DocIndexer(db_path)
    indexer.init_schema()
    indexer.upsert_doc(str(path.relative_to(docs_root)), fm.model_dump())
    return path
```

```bash
#!/usr/bin/env bash
# thegent/hooks/post-commit-worklog.sh
set -euo pipefail
THEGENT_ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
DOCS_ROOT="${THEGENT_ROOT}/docs"
DB_PATH="${THEGENT_ROOT}/.docs-engine/index.db"

SHA=$(git rev-parse HEAD)
MSG=$(git log -1 --pretty=%s)
FILES=$(git diff-tree --no-commit-id -r --name-only HEAD | tr '\n' ',' | sed 's/,$//')

uv run --project "${THEGENT_ROOT}" python -c "
from docs_engine.capture.commit_hook import write_worklog_entry
from pathlib import Path
write_worklog_entry(
    docs_root=Path('${DOCS_ROOT}'),
    db_path=Path('${DB_PATH}'),
    commit_sha='${SHA}',
    commit_msg='${MSG}',
    files_changed='${FILES}'.split(',') if '${FILES}' else [],
)
print('docs-engine: worklog entry written')
"
```

Register in `thegent/hooks/hook-config.yaml`:
```yaml
post-commit:
  - post-commit-worklog.sh
```

**Step 4: Run tests**

```bash
cd thegent && uv run pytest tests/docs_engine/test_commit_hook.py -v
```
Expected: 2 PASSED

**Step 5: Commit**

```bash
git add thegent/docs_engine/capture/commit_hook.py thegent/hooks/post-commit-worklog.sh thegent/tests/docs_engine/test_commit_hook.py thegent/hooks/hook-config.yaml
git commit -m "feat(docs-engine): post-commit hook writes WorklogEntry with sequential WL-{NNN} numbering"
```

---

### Task 7: typer CLI — `docs` subcommand

**Files:**
- Create: `thegent/docs_engine/cli/commands.py`
- Create: `thegent/docs_engine/cli/__init__.py`
- Modify: `thegent/commands/` — register `docs` as subcommand in main CLI dispatch
- Test: `thegent/tests/docs_engine/test_cli.py`

**Step 1: Write failing tests**

```python
# thegent/tests/docs_engine/test_cli.py
import pytest
from typer.testing import CliRunner
from docs_engine.cli.commands import app

runner = CliRunner()

def test_new_idea_creates_file(tmp_path, monkeypatch):
    monkeypatch.setenv("DOCS_ROOT", str(tmp_path / "docs"))
    monkeypatch.setenv("DOCS_ENGINE_DB", str(tmp_path / "test.db"))
    result = runner.invoke(app, ["new", "idea", "My test idea"])
    assert result.exit_code == 0
    assert "Created" in result.output

def test_search_returns_results(tmp_path, monkeypatch):
    monkeypatch.setenv("DOCS_ROOT", str(tmp_path / "docs"))
    monkeypatch.setenv("DOCS_ENGINE_DB", str(tmp_path / "test.db"))
    runner.invoke(app, ["new", "idea", "Searchable idea"])
    result = runner.invoke(app, ["search", "Searchable"])
    assert result.exit_code == 0
    assert "Searchable" in result.output

def test_index_rebuild(tmp_path, monkeypatch):
    monkeypatch.setenv("DOCS_ROOT", str(tmp_path / "docs"))
    monkeypatch.setenv("DOCS_ENGINE_DB", str(tmp_path / "test.db"))
    result = runner.invoke(app, ["index", "rebuild"])
    assert result.exit_code == 0
```

**Step 2: Run to verify failure**

```bash
cd thegent && uv run pytest tests/docs_engine/test_cli.py -v
```

**Step 3: Implement**

```python
# thegent/docs_engine/cli/commands.py
import os
from pathlib import Path
import typer
from docs_engine.schema.base import DocType
from docs_engine.capture.writer import DocWriter
from docs_engine.db.queries import DocQueries
from docs_engine.db.indexer import DocIndexer

app = typer.Typer(name="docs", help="Agent-driven documentation system")

def _docs_root() -> Path:
    return Path(os.environ.get("DOCS_ROOT", Path.cwd() / "docs"))

def _db_path() -> Path:
    p = Path(os.environ.get("DOCS_ENGINE_DB", Path.home() / ".thegent" / "docs-engine" / "index.db"))
    p.parent.mkdir(parents=True, exist_ok=True)
    return p

@app.command("new")
def new_doc(
    doc_type: str = typer.Argument(..., help="Doc type (idea, research, adr, worklog, etc.)"),
    title: str = typer.Argument(..., help="Document title"),
) -> None:
    """Create a new doc of the specified type."""
    try:
        dtype = DocType(doc_type)
    except ValueError:
        typer.echo(f"Unknown type: {doc_type}. Valid: {[t.value for t in DocType]}", err=True)
        raise typer.Exit(1)
    writer = DocWriter(docs_root=_docs_root(), db_path=_db_path())
    path = writer.new(dtype, title=title)
    typer.echo(f"Created: {path}")

@app.command("search")
def search_docs(query: str = typer.Argument(...)) -> None:
    """Full-text search across all indexed docs."""
    results = DocQueries(_db_path()).search(query)
    if not results:
        typer.echo("No results.")
        return
    for r in results:
        typer.echo(f"[{r['type']}] {r['title']}  ({r['path']})")

@app.command("index")
def index_cmd(action: str = typer.Argument("rebuild")) -> None:
    """Manage the SQLite doc index."""
    if action == "rebuild":
        indexer = DocIndexer(_db_path())
        indexer.init_schema()
        docs_root = _docs_root()
        count = 0
        for md_file in docs_root.rglob("*.md"):
            try:
                import re
                text = md_file.read_text()
                if text.startswith("---"):
                    fm_raw = re.split(r"^---\s*$", text, maxsplit=2, flags=re.M)[1]
                    import yaml as _yaml
                    fm = _yaml.safe_load(fm_raw)
                    if fm and "type" in fm:
                        indexer.upsert_doc(str(md_file.relative_to(docs_root)), fm)
                        count += 1
            except Exception:
                pass
        typer.echo(f"Indexed {count} documents.")
    else:
        typer.echo(f"Unknown action: {action}", err=True)
        raise typer.Exit(1)
```

**Step 4: Run tests**

```bash
cd thegent && uv run pytest tests/docs_engine/test_cli.py -v
```
Expected: 3 PASSED

**Step 5: Commit**

```bash
git add thegent/docs_engine/cli/ thegent/tests/docs_engine/test_cli.py
git commit -m "feat(docs-engine): typer CLI - docs new / search / index rebuild"
```

---

## Phase 3 — VitePress Wiring

### Task 8: Evolved sidebar generator

**Files:**
- Create: `thegent/docs_engine/sidebar/generator.py`
- Create: `thegent/docs_engine/sidebar/__init__.py`
- Modify: `thegent/docs/.vitepress/config.ts` — import sidebar-auto instead of sidebar
- Test: `thegent/tests/docs_engine/test_sidebar_generator.py`

**Step 1: Write failing tests**

```python
# thegent/tests/docs_engine/test_sidebar_generator.py
import pytest
from pathlib import Path
from docs_engine.sidebar.generator import SidebarGenerator

def test_generates_sidebar_from_dir(tmp_path):
    # Create sample doc structure
    (tmp_path / "guides").mkdir()
    (tmp_path / "guides" / "quick-start.md").write_text("# Quick Start\n")
    (tmp_path / "reference").mkdir()
    (tmp_path / "reference" / "api.md").write_text("# API\n")

    gen = SidebarGenerator(docs_root=tmp_path)
    sidebar = gen.generate()
    assert "/guides/" in sidebar or "guides" in sidebar

def test_excludes_raw_layer_dirs(tmp_path):
    (tmp_path / "scratch").mkdir()
    (tmp_path / "scratch" / "note.md").write_text("# scratch\n")
    (tmp_path / "guides").mkdir()
    (tmp_path / "guides" / "intro.md").write_text("# Intro\n")
    gen = SidebarGenerator(docs_root=tmp_path)
    sidebar = gen.generate()
    assert "scratch" not in sidebar
    assert "guides" in sidebar
```

**Step 2: Run to verify failure**

```bash
cd thegent && uv run pytest tests/docs_engine/test_sidebar_generator.py -v
```

**Step 3: Implement**

```python
# thegent/docs_engine/sidebar/generator.py
import re
from pathlib import Path

EXCLUDED_DIRS = {"scratch", "node_modules", ".vitepress", "dist", "docset", "plans", "research", "context"}
INFORMAL_DIRS = {"ideas", "debug", "worklogs", "changes"}

class SidebarGenerator:
    def __init__(self, docs_root: Path) -> None:
        self._root = docs_root

    def generate(self) -> str:
        """Generate sidebar-auto.ts content from directory structure."""
        sections = {}
        for md in sorted(self._root.rglob("*.md")):
            parts = md.relative_to(self._root).parts
            if not parts or parts[0] in EXCLUDED_DIRS:
                continue
            section = parts[0] if len(parts) > 1 else "/"
            if section not in sections:
                sections[section] = []
            title = self._extract_title(md)
            path = "/" + "/".join(md.relative_to(self._root).with_suffix("").parts)
            sections[section].append({"text": title, "link": path})

        lines = ["// AUTO-GENERATED by docs_engine.sidebar.generator — DO NOT EDIT\n"]
        lines.append("import type { DefaultTheme } from 'vitepress'\n\n")
        lines.append("export const sidebar: DefaultTheme.SidebarMulti = {\n")
        for section, items in sections.items():
            key = f"/{section}/" if section != "/" else "/"
            items_str = ",\n    ".join(
                f"{{ text: {repr(i['text'])}, link: {repr(i['link'])} }}" for i in items
            )
            lines.append(f"  {repr(key)}: [\n    {items_str}\n  ],\n")
        lines.append("}\n")
        return "".join(lines)

    def write(self, output: Path) -> None:
        output.write_text(self.generate())

    @staticmethod
    def _extract_title(path: Path) -> str:
        try:
            first_line = path.read_text().split("\n")[0]
            if first_line.startswith("#"):
                return first_line.lstrip("#").strip()
        except Exception:
            pass
        return path.stem.replace("-", " ").title()
```

**Step 4: Fix config.ts import**

In `thegent/docs/.vitepress/config.ts`, change:
```typescript
// FROM:
import { sidebar } from './sidebar'
// TO:
import { sidebar } from './sidebar-auto'
```

Add to `package.json` `docs:build` script: `docs:sidebar` runs first:
```json
"docs:build": "bun run docs:sidebar && vitepress build docs"
```

**Step 5: Run tests**

```bash
cd thegent && uv run pytest tests/docs_engine/test_sidebar_generator.py -v
```
Expected: 2 PASSED

**Step 6: Commit**

```bash
git add thegent/docs_engine/sidebar/ thegent/docs/.vitepress/config.ts thegent/package.json thegent/tests/docs_engine/test_sidebar_generator.py
git commit -m "feat(docs-engine): evolved sidebar generator + wire sidebar-auto.ts into VitePress config"
```

---

### Task 9: VitePress data loaders (TypeScript)

**Files:**
- Create: `thegent/docs/.vitepress/data/audit-log.data.ts`
- Create: `thegent/docs/.vitepress/data/kb-graph.data.ts`
- Create: `thegent/docs/.vitepress/data/sprint-board.data.ts`

These loaders call the SQLite DB via a small Python HTTP server started as part of `docs:dev` OR read from pre-exported JSON files that `docs:generate` produces.

**Simplest approach (no HTTP server):** Export loader data to JSON at build time, VitePress reads JSON.

Add to `docs_engine/cli/commands.py`:

```python
@app.command("export")
def export_for_vitepress(
    output_dir: str = typer.Option(".vitepress/data", help="Output dir for JSON data files"),
) -> None:
    """Export SQLite data as JSON for VitePress data loaders."""
    import orjson
    out = _docs_root() / output_dir
    out.mkdir(parents=True, exist_ok=True)
    q = DocQueries(_db_path())

    # audit-log: worklogs + test-logs sorted by date
    audit = q.get_by_type("worklog") + q.get_by_type("test-log") + q.get_by_type("completion-report")
    audit.sort(key=lambda x: x.get("date", ""), reverse=True)
    (out / "audit-log.json").write_bytes(orjson.dumps(audit))

    # kb-graph: all docs with relates_to relations
    all_docs = []
    for dtype in ["kb-extract", "research", "adr", "design-doc"]:
        all_docs.extend(q.get_by_type(dtype))
    (out / "kb-graph.json").write_bytes(orjson.dumps(all_docs))

    # sprint-board: sprint plans + stories
    sprints = q.get_by_type("sprint-plan")
    (out / "sprint-board.json").write_bytes(orjson.dumps(sprints))
    typer.echo(f"Exported data loaders to {out}")
```

```typescript
// thegent/docs/.vitepress/data/audit-log.data.ts
import auditLog from './audit-log.json'
export default { load: () => auditLog }
```

```typescript
// thegent/docs/.vitepress/data/kb-graph.data.ts
import kbGraph from './kb-graph.json'
export default { load: () => kbGraph }
```

```typescript
// thegent/docs/.vitepress/data/sprint-board.data.ts
import sprintBoard from './sprint-board.json'
export default { load: () => sprintBoard }
```

Add `docs:export` to `package.json`:
```json
"docs:export": "uv run python -m docs_engine.cli.commands export",
"docs:build": "bun run docs:sidebar && bun run docs:export && vitepress build docs"
```

**Commit:**

```bash
git add thegent/docs/.vitepress/data/ thegent/package.json
git commit -m "feat(docs-engine): VitePress data loaders - audit log, KB graph, sprint board exported from SQLite"
```

---

### Task 10: Vue components — AuditTimeline + KBGraph + DocStatusBadge

**Files:**
- Create: `thegent/docs/.vitepress/theme/components/AuditTimeline.vue`
- Create: `thegent/docs/.vitepress/theme/components/KBGraph.vue`
- Create: `thegent/docs/.vitepress/theme/components/DocStatusBadge.vue`
- Modify: `thegent/docs/.vitepress/theme/index.ts` — register components globally

```vue
<!-- AuditTimeline.vue -->
<script setup lang="ts">
import { useData } from 'vitepress'
import auditLog from '../data/audit-log.json'

interface AuditEntry {
  type: string; title: string; date: string; path: string; git_commit: string;
}
const entries: AuditEntry[] = auditLog
</script>
<template>
  <div class="audit-timeline">
    <div v-for="entry in entries" :key="entry.path" class="audit-entry">
      <span class="audit-date">{{ entry.date }}</span>
      <span class="audit-type">{{ entry.type }}</span>
      <a :href="'/' + entry.path.replace('.md', '')">{{ entry.title }}</a>
      <code v-if="entry.git_commit" class="audit-sha">{{ entry.git_commit.slice(0, 7) }}</code>
    </div>
  </div>
</template>
<style scoped>
.audit-timeline { display: flex; flex-direction: column; gap: 0.5rem; }
.audit-entry { display: flex; gap: 1rem; align-items: baseline; }
.audit-date { color: var(--vp-c-text-2); font-size: 0.8em; min-width: 6em; }
.audit-type { font-size: 0.75em; background: var(--vp-c-bg-soft); padding: 0.1em 0.4em; border-radius: 3px; }
.audit-sha { font-size: 0.7em; color: var(--vp-c-text-3); }
</style>
```

```vue
<!-- DocStatusBadge.vue -->
<script setup lang="ts">
const props = defineProps<{ status: string }>()
const colors: Record<string, string> = {
  draft: '#888', active: '#3b82f6', staging: '#f59e0b',
  published: '#10b981', archived: '#6b7280', deprecated: '#ef4444',
}
</script>
<template>
  <span class="status-badge" :style="{ background: colors[status] ?? '#888' }">
    {{ status }}
  </span>
</template>
<style scoped>
.status-badge { font-size: 0.7em; padding: 0.15em 0.5em; border-radius: 999px; color: white; font-weight: 600; }
</style>
```

```vue
<!-- KBGraph.vue — lightweight knowledge graph using SVG -->
<script setup lang="ts">
import { ref, onMounted } from 'vue'
import kbData from '../data/kb-graph.json'

interface KBNode { path: string; title: string; type: string; relates_to: string[] }
const nodes: KBNode[] = kbData

const svgRef = ref<SVGElement | null>(null)
// Simple force-directed placeholder — replace with vis.js/d3 for production
const nodePositions = nodes.map((n, i) => ({
  ...n,
  x: 100 + (i % 5) * 160,
  y: 100 + Math.floor(i / 5) * 120,
}))
</script>
<template>
  <div class="kb-graph-container">
    <svg ref="svgRef" width="100%" height="400" viewBox="0 0 900 400">
      <circle v-for="n in nodePositions" :key="n.path"
        :cx="n.x" :cy="n.y" r="20"
        fill="var(--vp-c-brand)" opacity="0.8" />
      <text v-for="n in nodePositions" :key="n.path + '-label'"
        :x="n.x" :y="n.y + 35" text-anchor="middle" font-size="11"
        fill="var(--vp-c-text-1)">{{ n.title.slice(0, 20) }}</text>
    </svg>
    <p class="kb-graph-note">{{ nodes.length }} knowledge nodes indexed</p>
  </div>
</template>
<style scoped>
.kb-graph-container { border: 1px solid var(--vp-c-divider); border-radius: 8px; padding: 1rem; }
.kb-graph-note { font-size: 0.75em; color: var(--vp-c-text-3); margin-top: 0.5rem; }
</style>
```

Register globally in `thegent/docs/.vitepress/theme/index.ts`:
```typescript
import AuditTimeline from './components/AuditTimeline.vue'
import KBGraph from './components/KBGraph.vue'
import DocStatusBadge from './components/DocStatusBadge.vue'

// In enhanceApp:
app.component('AuditTimeline', AuditTimeline)
app.component('KBGraph', KBGraph)
app.component('DocStatusBadge', DocStatusBadge)
```

**Commit:**

```bash
git add thegent/docs/.vitepress/theme/components/
git commit -m "feat(docs-engine): AuditTimeline, KBGraph, DocStatusBadge Vue components for VitePress"
```

---

## Phase 4 — Git Integration

### Task 11: git-cliff integration for Changelog

**Files:**
- Create: `thegent/docs_engine/git/cliff.py`
- Create: `thegent/cliff.toml` (git-cliff config)
- Create: `thegent/hooks/post-tag-changelog.sh`
- Test: `thegent/tests/docs_engine/test_cliff.py`

**Step 1: Write failing test**

```python
# thegent/tests/docs_engine/test_cliff.py
import pytest
import subprocess
from docs_engine.git.cliff import run_cliff

def test_cliff_returns_changelog_string(tmp_path, monkeypatch):
    # Mock subprocess for unit test
    monkeypatch.setattr(subprocess, "run", lambda *a, **kw:
        type("R", (), {"returncode": 0, "stdout": "## v1.0.0\n- feat: add thing\n"})()
    )
    result = run_cliff(repo_path=tmp_path)
    assert "feat: add thing" in result

def test_cliff_raises_on_failure(tmp_path, monkeypatch):
    monkeypatch.setattr(subprocess, "run", lambda *a, **kw:
        type("R", (), {"returncode": 1, "stdout": "", "stderr": "error"})()
    )
    with pytest.raises(RuntimeError, match="git-cliff failed"):
        run_cliff(repo_path=tmp_path)
```

**Step 2: Run to verify failure**

```bash
cd thegent && uv run pytest tests/docs_engine/test_cliff.py -v
```

**Step 3: Implement**

```python
# thegent/docs_engine/git/cliff.py
import subprocess
from pathlib import Path

def run_cliff(repo_path: Path, tag: str = "") -> str:
    """Run git-cliff and return changelog content. Raises RuntimeError on failure."""
    cmd = ["git-cliff", "--output", "-"]
    if tag:
        cmd += ["--tag", tag]
    result = subprocess.run(cmd, cwd=repo_path, capture_output=True, text=True)
    if result.returncode != 0:
        raise RuntimeError(f"git-cliff failed: {result.stderr}")
    return result.stdout

def write_changelog(repo_path: Path, changelog_path: Path, tag: str = "") -> None:
    """Run git-cliff and write CHANGELOG.md."""
    content = run_cliff(repo_path, tag)
    changelog_path.write_text(content)
```

```toml
# thegent/cliff.toml
[changelog]
header = "# Changelog\n\n"
body = """
{% for group, commits in commits | group_by(attribute="group") %}
### {{ group | upper_first }}
{% for commit in commits %}
- {{ commit.message | upper_first }}{% endfor %}
{% endfor %}
"""
trim = true

[git]
conventional_commits = true
commit_parsers = [
  { message = "^feat", group = "Features" },
  { message = "^fix", group = "Bug Fixes" },
  { message = "^refactor", group = "Refactors" },
  { message = "^docs", group = "Documentation" },
  { message = "^test", group = "Tests" },
  { message = "^chore", group = "Chores" },
]
```

```bash
#!/usr/bin/env bash
# thegent/hooks/post-tag-changelog.sh
set -euo pipefail
THEGENT_ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
TAG=$(git describe --tags --abbrev=0)
uv run --project "${THEGENT_ROOT}" python -c "
from docs_engine.git.cliff import write_changelog
from pathlib import Path
write_changelog(Path('${THEGENT_ROOT}'), Path('${THEGENT_ROOT}/CHANGELOG.md'), tag='${TAG}')
print('docs-engine: CHANGELOG.md updated for tag ${TAG}')
"
```

Register in `hook-config.yaml`:
```yaml
post-tag:
  - post-tag-changelog.sh
```

**Step 4: Run tests**

```bash
cd thegent && uv run pytest tests/docs_engine/test_cliff.py -v
```
Expected: 2 PASSED

**Step 5: Commit**

```bash
git add thegent/docs_engine/git/cliff.py thegent/cliff.toml thegent/hooks/post-tag-changelog.sh thegent/tests/docs_engine/test_cliff.py thegent/hooks/hook-config.yaml
git commit -m "feat(docs-engine): git-cliff integration - post-tag hook generates CHANGELOG.md from conventional commits"
```

---

## Phase 5 — Semantic Indexer

### Task 12: Nightly knowledge extractor

**Files:**
- Create: `thegent/docs_engine/semantic/indexer.py`
- Create: `thegent/docs_engine/semantic/__init__.py`
- Test: `thegent/tests/docs_engine/test_semantic_indexer.py`

**Step 1: Write failing tests**

```python
# thegent/tests/docs_engine/test_semantic_indexer.py
import pytest
from pathlib import Path
from docs_engine.semantic.indexer import SemanticIndexer

SAMPLE_DUMP = """
## Issues Addressed
Fixed the concurrency bug in execution.py.

## Research Findings
Using rustworkx instead of networkx gives 10x speedup for DAG operations.

## Decisions Made
ADR-023: Use rustworkx for all DAG processing in thegent.

## Open Questions
Should we also migrate trace to rustworkx?
"""

def test_extracts_decisions(tmp_path):
    docs_root = tmp_path / "docs"
    db = tmp_path / "test.db"
    dump = docs_root / "research" / "CONVERSATION_DUMP_2026-02-21.md"
    dump.parent.mkdir(parents=True)
    dump.write_text(f"---\ntype: conversation-dump\nstatus: draft\ntitle: Test\nlayer: 0\ndate: 2026-02-21\n---\n\n{SAMPLE_DUMP}")

    indexer = SemanticIndexer(docs_root=docs_root, db_path=db)
    extracts = indexer.extract_from_file(dump)
    assert any("rustworkx" in e["content"] for e in extracts)

def test_extract_writes_kb_file(tmp_path):
    docs_root = tmp_path / "docs"
    db = tmp_path / "test.db"
    dump = docs_root / "research" / "CONVERSATION_DUMP_2026-02-21.md"
    dump.parent.mkdir(parents=True)
    dump.write_text(f"---\ntype: conversation-dump\nstatus: draft\ntitle: Test\nlayer: 0\ndate: 2026-02-21\n---\n\n{SAMPLE_DUMP}")

    indexer = SemanticIndexer(docs_root=docs_root, db_path=db)
    written = indexer.run_on_file(dump)
    assert len(written) > 0
    assert written[0].exists()
```

**Step 2: Run to verify failure**

```bash
cd thegent && uv run pytest tests/docs_engine/test_semantic_indexer.py -v
```

**Step 3: Implement** (regex-based extraction; LLM-assisted extraction is a future enhancement)

```python
# thegent/docs_engine/semantic/indexer.py
import re
import datetime
import yaml
from pathlib import Path
from docs_engine.capture.writer import DocWriter
from docs_engine.schema.base import DocType

SECTION_PATTERNS = {
    "decisions": re.compile(r"(?:## (?:Decisions?|Decision[s]? Made|ADR)\n)(.*?)(?=\n## |\Z)", re.S | re.I),
    "findings": re.compile(r"(?:## (?:Research Findings?|Findings?|Key Findings)\n)(.*?)(?=\n## |\Z)", re.S | re.I),
    "lessons": re.compile(r"(?:## (?:Lessons?|What (?:Worked|Didn.t))\n)(.*?)(?=\n## |\Z)", re.S | re.I),
    "patterns": re.compile(r"(?:## (?:Patterns?|Best Practices?|Rules)\n)(.*?)(?=\n## |\Z)", re.S | re.I),
}

class SemanticIndexer:
    def __init__(self, docs_root: Path, db_path: Path) -> None:
        self._docs_root = docs_root
        self._db_path = db_path
        self._writer = DocWriter(docs_root=docs_root, db_path=db_path)

    def extract_from_file(self, path: Path) -> list[dict]:
        content = path.read_text()
        extracts = []
        for category, pattern in SECTION_PATTERNS.items():
            for match in pattern.finditer(content):
                text = match.group(1).strip()
                if len(text) > 20:
                    extracts.append({"category": category, "content": text, "source": str(path)})
        return extracts

    def run_on_file(self, path: Path) -> list[Path]:
        extracts = self.extract_from_file(path)
        written = []
        for extract in extracts:
            title = f"{extract['category'].title()} from {path.stem}"
            kb_path = self._writer.new(
                DocType.KB_EXTRACT,
                title=title,
                tags=[extract["category"]],
                relates_to=[str(path.relative_to(self._docs_root))],
            )
            body = kb_path.read_text()
            kb_path.write_text(body + f"\n{extract['content']}\n")
            written.append(kb_path)
        return written

    def run_nightly(self) -> int:
        """Process all raw Layer 0 docs not yet indexed. Returns count of extracts written."""
        raw_dirs = [self._docs_root / "research"]
        count = 0
        for d in raw_dirs:
            if not d.exists():
                continue
            for md in d.glob("CONVERSATION_DUMP_*.md"):
                written = self.run_on_file(md)
                count += len(written)
        return count
```

**Step 4: Add `docs semantic` CLI command**

In `docs_engine/cli/commands.py` add:
```python
@app.command("semantic")
def semantic_cmd(action: str = typer.Argument("run")) -> None:
    """Run semantic knowledge extractor."""
    from docs_engine.semantic.indexer import SemanticIndexer
    if action == "run":
        indexer = SemanticIndexer(docs_root=_docs_root(), db_path=_db_path())
        count = indexer.run_nightly()
        typer.echo(f"Semantic indexer: {count} KB extracts written.")
```

**Step 5: Run tests**

```bash
cd thegent && uv run pytest tests/docs_engine/test_semantic_indexer.py -v
```
Expected: 2 PASSED

**Step 6: Commit**

```bash
git add thegent/docs_engine/semantic/ thegent/tests/docs_engine/test_semantic_indexer.py
git commit -m "feat(docs-engine): nightly semantic indexer - extracts decisions/findings/lessons from ConversationDumps → KB"
```

---

## Phase 6 — MCP Tools

### Task 13: FastMCP registration of thegent_doc_* tools

**Files:**
- Create: `thegent/docs_engine/mcp/tools.py`
- Create: `thegent/docs_engine/mcp/__init__.py`
- Modify: `thegent/mcp/` — import and register doc tools with existing FastMCP server
- Test: `thegent/tests/docs_engine/test_mcp_tools.py`

**Step 1: Write failing tests**

```python
# thegent/tests/docs_engine/test_mcp_tools.py
import pytest
from docs_engine.mcp.tools import DocMCPTools
from pathlib import Path

def test_doc_new_returns_path(tmp_path):
    tools = DocMCPTools(docs_root=tmp_path / "docs", db_path=tmp_path / "test.db")
    result = tools.doc_new(doc_type="idea", title="MCP test idea")
    assert "Created" in result or ".md" in result

def test_doc_search_returns_results(tmp_path):
    tools = DocMCPTools(docs_root=tmp_path / "docs", db_path=tmp_path / "test.db")
    tools.doc_new("idea", "Searchable via MCP")
    result = tools.doc_search("Searchable")
    assert "Searchable" in result

def test_doc_get_returns_content(tmp_path):
    tools = DocMCPTools(docs_root=tmp_path / "docs", db_path=tmp_path / "test.db")
    path = tools.doc_new("idea", "Gettable idea")
    # Extract path from result string
    doc_path = path.split("Created: ")[-1].strip()
    result = tools.doc_get(doc_path)
    assert "Gettable idea" in result
```

**Step 2: Run to verify failure**

```bash
cd thegent && uv run pytest tests/docs_engine/test_mcp_tools.py -v
```

**Step 3: Implement**

```python
# thegent/docs_engine/mcp/tools.py
import os
from pathlib import Path
from docs_engine.schema.base import DocType
from docs_engine.capture.writer import DocWriter
from docs_engine.db.queries import DocQueries
import orjson

class DocMCPTools:
    """Wraps docs_engine for FastMCP registration."""

    def __init__(self, docs_root: Path | None = None, db_path: Path | None = None) -> None:
        self._docs_root = docs_root or Path(os.environ.get("DOCS_ROOT", "docs"))
        self._db_path = db_path or Path(os.environ.get("DOCS_ENGINE_DB", Path.home() / ".thegent/docs-engine/index.db"))
        self._db_path.parent.mkdir(parents=True, exist_ok=True)
        self._writer = DocWriter(self._docs_root, self._db_path)
        self._queries = DocQueries(self._db_path)

    def doc_new(self, doc_type: str, title: str, **kwargs) -> str:
        dtype = DocType(doc_type)
        path = self._writer.new(dtype, title=title, **kwargs)
        return f"Created: {path}"

    def doc_search(self, query: str) -> str:
        results = self._queries.search(query)
        if not results:
            return "No results found."
        lines = [f"[{r['type']}] {r['title']} — {r['path']}" for r in results[:10]]
        return "\n".join(lines)

    def doc_get(self, path: str) -> str:
        full = self._docs_root / path
        if not full.exists():
            raise FileNotFoundError(f"Doc not found: {path}")
        return full.read_text()

    def doc_status(self, path: str) -> str:
        rows = self._queries.search(path)
        if not rows:
            return f"Not indexed: {path}"
        r = rows[0]
        return f"type={r['type']} status={r['status']} layer={r['layer']} date={r['date']}"

    def doc_relate(self, source: str, target: str, relation_type: str = "relates_to") -> str:
        from docs_engine.db.indexer import DocIndexer
        indexer = DocIndexer(self._db_path)
        indexer.init_schema()
        import sqlite3
        with sqlite3.connect(self._db_path) as conn:
            conn.execute(
                "INSERT OR REPLACE INTO relations(source_path, target_path, relation_type) VALUES(?,?,?)",
                (source, target, relation_type),
            )
        return f"Related: {source} --{relation_type}--> {target}"

    def doc_kb_query(self, topic: str) -> str:
        results = self._queries.get_by_type("kb-extract")
        filtered = [r for r in results if topic.lower() in r["title"].lower()]
        if not filtered:
            return f"No KB entries for topic: {topic}"
        return "\n".join(f"- {r['title']} ({r['path']})" for r in filtered[:10])

    def doc_sprint_board(self, sprint_id: str) -> str:
        results = self._queries.get_by_type("sprint-plan")
        for r in results:
            if sprint_id in r["path"]:
                return self.doc_get(r["path"])
        return f"Sprint not found: {sprint_id}"
```

**Register with FastMCP** in `thegent/mcp/` (find existing FastMCP server registration file):

```python
# In thegent/mcp/server.py or equivalent — add after existing tool registrations:
from docs_engine.mcp.tools import DocMCPTools

_doc_tools = DocMCPTools()

@mcp.tool()
def thegent_doc_new(doc_type: str, title: str) -> str:
    """Create a new doc of the specified type."""
    return _doc_tools.doc_new(doc_type, title)

@mcp.tool()
def thegent_doc_search(query: str) -> str:
    """Search all indexed docs by title/content."""
    return _doc_tools.doc_search(query)

@mcp.tool()
def thegent_doc_get(path: str) -> str:
    """Get doc content by path."""
    return _doc_tools.doc_get(path)

@mcp.tool()
def thegent_doc_status(path: str) -> str:
    """Get doc lifecycle status."""
    return _doc_tools.doc_status(path)

@mcp.tool()
def thegent_doc_relate(source: str, target: str, relation_type: str = "relates_to") -> str:
    """Add bidirectional link between two docs."""
    return _doc_tools.doc_relate(source, target, relation_type)

@mcp.tool()
def thegent_doc_kb_query(topic: str) -> str:
    """Query the knowledge base by topic."""
    return _doc_tools.doc_kb_query(topic)

@mcp.tool()
def thegent_doc_sprint_board(sprint_id: str) -> str:
    """Get sprint board for a given sprint ID."""
    return _doc_tools.doc_sprint_board(sprint_id)
```

**Step 4: Run tests**

```bash
cd thegent && uv run pytest tests/docs_engine/test_mcp_tools.py -v
```
Expected: 3 PASSED

**Step 5: Commit**

```bash
git add thegent/docs_engine/mcp/ thegent/tests/docs_engine/test_mcp_tools.py
git commit -m "feat(docs-engine): FastMCP registration of 7 thegent_doc_* tools (new/search/get/status/relate/kb-query/sprint-board)"
```

---

## Phase 7 — Federation Hub

### Task 14: Replace MkDocs with VitePress federation hub

**Files:**
- Create: `kush/docs-hub/.vitepress/config.ts`
- Create: `kush/docs-hub/index.md`
- Create: `kush/docs-hub/package.json`
- Delete: `kush/mkdocs.yml` (after verifying hub is live)

**Step 1: Create hub package**

```json
// kush/docs-hub/package.json
{
  "name": "kush-docs-hub",
  "private": true,
  "scripts": {
    "dev": "vitepress dev .",
    "build": "vitepress build .",
    "preview": "vitepress preview ."
  },
  "devDependencies": {
    "vitepress": "^1.6.0"
  }
}
```

```typescript
// kush/docs-hub/.vitepress/config.ts
import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'kush — Agent Dev Hub',
  description: 'Cross-project documentation hub',
  base: '/',
  ignoreDeadLinks: true,
  themeConfig: {
    nav: [
      { text: 'thegent', link: '/thegent/' },
      { text: 'trace', link: '/trace/' },
      { text: 'Research', link: '/research/' },
      { text: 'Specs', link: '/specs/' },
    ],
    sidebar: {
      '/thegent/': [
        { text: 'thegent Docs', link: '/thegent/' },
        { text: 'Architecture', link: '/thegent/ARCHITECTURE_LAYERS' },
        { text: 'Guides', link: '/thegent/guides/' },
      ],
      '/trace/': [
        { text: 'trace Docs', link: '/trace/' },
        { text: 'Reference', link: '/trace/reference/' },
      ],
    },
  },
})
```

```markdown
<!-- kush/docs-hub/index.md -->
---
layout: home
hero:
  name: kush Dev Hub
  text: Agent-Driven Development
  tagline: thegent + trace + workspace documentation
  actions:
    - theme: brand
      text: thegent Docs
      link: /thegent/
    - theme: alt
      text: trace Docs
      link: /trace/
features:
  - title: Knowledge Base
    details: Nightly-extracted decisions, findings, and lessons
  - title: Audit Log
    details: Append-only worklog from every commit
  - title: Specs
    details: PRD, FR, ADR, User Journeys across all projects
---
```

**Step 2: Install and verify**

```bash
cd kush/docs-hub && bun install && bun run dev
```

**Step 3: Commit + deprecate MkDocs**

```bash
git add kush/docs-hub/
git commit -m "feat(federation): VitePress hub replaces MkDocs as workspace documentation aggregator"
# After verifying hub works:
git rm kush/mkdocs.yml
git commit -m "chore: remove mkdocs.yml - replaced by VitePress federation hub"
```

---

## Final Validation

### Task 15: Run full quality gate + coverage check

```bash
cd thegent && task quality
```

Expected: ruff PASS, pyright PASS, tach PASS, all tests PASS, coverage ≥ 85% on new modules.

```bash
uv run pytest tests/docs_engine/ -v --cov=docs_engine --cov-report=term-missing
```

Expected: All tests green, no gaps in schema.py, indexer.py, writer.py, cliff.py core paths.

```bash
git tag -a v0.1.0-docs-engine -m "feat: agent-driven documentation system v0.1"
# Triggers post-tag-changelog.sh → CHANGELOG.md updated
```

---

## Summary

| Phase | Tasks | New Files | LOC est. |
|-------|-------|-----------|---------|
| P1 Foundation | 4 | schema/, db/, templates/, writer.py | ~450 |
| P2 Capture | 3 | session_hook, commit_hook, CLI | ~250 |
| P3 VitePress | 3 | sidebar gen, data loaders, Vue components | ~300 |
| P4 Git | 1 | cliff.py, hooks | ~80 |
| P5 Semantic | 1 | semantic/indexer.py | ~120 |
| P6 MCP | 1 | mcp/tools.py + FastMCP reg | ~120 |
| P7 Federation | 1 | docs-hub/ | ~80 |
| **Total** | **14** | **~40 files** | **~1,400** |

All tasks follow TDD. Max function 40 lines. Max complexity 10. Zero silent failures.


---

## Source: DOCUMENTATION_EXPANSION_TODO.md

# Documentation Expansion TODO

Last updated: 2026-02-22

## Claimed Items

### DOCEXP-001 — `docs/research/SESSION_RESEARCH_COMPLETE.md`
- Status: **IN PROGRESS**
- Owner: **Codex agent (this session)**
- Next actions:
  - Build concise section skeleton for session-level synthesis.
  - Add TODO placeholders mapped to concrete source files.
  - Keep links practical/minimal for fast downstream fill-in.

### DOCEXP-002 — `docs/research/CONVERSATION_DUMP_2026-02-16_COMPLETE.md`
- Status: **IN PROGRESS**
- Owner: **Codex agent (this session)**
- Next actions:
  - Build concise section skeleton for 2026-02-16 dump completion.
  - Add TODO placeholders mapped to concrete source files.
  - Cross-link to upstream dump and related 2026-02-16 artifacts.


---

## Source: PHASE_3_STALE_AGENT_CLEANUP.md

# Phase 3: Stale Agent Cleanup & L3 Support

**Status:** 🎯 READY FOR IMPLEMENTATION
**Date:** 2026-02-19
**Estimated Duration:** 1-2 hours
**Prerequisite:** Phase 1 & 2 ✅ COMPLETE

---

## Overview

Phase 3 adds critical production capabilities:
1. **Stale Agent Cleanup** - Detect, recover, and remove dead agents
2. **L3 Agent Support** - Register sub-agents under L2
3. **Advanced Queries** - Find agents by project, level, role

---

## Phase 3A: Stale Agent Cleanup (30-45 min)

### Specification

**Stale Agent Detection**
- Query registry for agents with no heartbeat update for >5 minutes
- AgentIdentity has `last_heartbeat` timestamp
- Calculate: `now - last_heartbeat > TTL` (default TTL=300s)

**Recovery Mechanism**
```python
def recover_stale_agent(agent_id: str) -> bool:
    """Attempt to recover a stale agent."""
    # 1. Check if agent still exists in metrics
    if agent_id not in self.metrics:
        # Already dead, just unregister
        return False

    metrics = self.metrics[agent_id]

    # 2. Try pause → resume (graceful recovery)
    try:
        self.pause_agent(agent_id)
        time.sleep(1)  # Brief pause
        self.resume_agent(agent_id)
        return True
    except Exception:
        return False
```

**Unregistration**
- If recovery fails, unregister from registry
- Remove from agent_id_map
- Log escalation event

### Implementation Plan

**New Methods in SwarmController:**

1. `cleanup_stale_agents()` - Main cleanup entry point
   ```python
   def cleanup_stale_agents(self) -> None:
       """Clean up stale agents from registry."""
       if not (self.agent_registry and AGENT_IDENTITY_AVAILABLE):
           return

       try:
           stale = self.agent_registry.get_stale_agents()
           for agent_id in stale:
               if not self.recover_stale_agent(agent_id):
                   # Recovery failed, unregister
                   self.agent_registry.unregister_agent(agent_id)
                   if agent_id in self.agent_id_map:
                       del self.agent_id_map[agent_id]
       except Exception as e:
           self.logger.debug(f"Phase 3a: Cleanup failed: {e}")
   ```

2. `recover_stale_agent(agent_id)` - Attempt recovery
   - Pause agent (signal SIGSTOP)
   - Wait 1 second
   - Resume agent (signal SIGCONT)
   - Update heartbeat
   - Return success

3. Update `monitor_cycle()` to call cleanup
   ```python
   # Phase 3a: Cleanup stale agents (every 10 cycles)
   if self.cycle_count % 10 == 0:  # Every ~50 seconds
       self.cleanup_stale_agents()
   self.cycle_count += 1
   ```

### Testing Plan

**Unit Tests (New)**
- Test stale agent detection
- Test recovery success
- Test unregistration
- Test with multiple stale agents

**Integration Tests**
- Kill an agent process
- Wait for stale detection
- Verify recovery attempt
- Verify unregistration if recovery fails

---

## Phase 3B: L3 Agent Support (20-30 min)

### Specification

**L3 Hierarchy**
```
L1 (Strategic Lead)
└── L2 (Named Worker)
    └── L3 (Executor)
        - Capabilities: micro_task_execution
        - Parent: L2
        - No children
```

**L3 Registration**
- Register L3 agents under L2 parents
- Track bidirectional relationships
- Support task sub-delegation

### Implementation Plan

**Extend `_register_agent_to_registry()`**
- Add support for detecting L3 agents
- L3 agents are leaf nodes (no children)
- Example: sub-tasks, thread workers

```python
# After L2 detection
if "executor" in agent_id.lower():
    # This is an L3 executor
    l3_identity = self.agent_factory.create_l3_agent(
        self.project_name,
        parent_l2_id=l2_id,
        capabilities=["micro_task_execution"],
        scope_tags={"type": "executor"}
    )
```

**Update AgentIdentityFactory**
- Add `create_l3_agent()` method
- Takes parent L2 ID
- Returns L3 identity
- Already implemented in Phase 1! ✅

### Testing Plan

**Unit Tests**
- Test L3 creation under L2
- Test relationship tracking
- Test hierarchy traversal

**Integration Tests**
- Register full L1→L2→L3 hierarchy
- Verify bidirectional relationships
- Query full hierarchy

---

## Phase 3C: Advanced Queries (10-20 min)

### Specification

**Query Methods**
Already implemented in Phase 1! ✅
- `get_agents_by_project(project)`
- `get_agents_by_level(level)`
- `get_agents_by_role(role)`
- `get_stale_agents()`
- `get_hierarchy(agent_id)`

**Extend with Dashboard Support**
```python
def get_civilization_status(self) -> Dict:
    """Get civilization-wide status for dashboard."""
    return {
        "projects": [
            {
                "name": project,
                "l1_agents": len(self.registry.get_agents_by_level(L1)),
                "l2_agents": len(self.registry.get_agents_by_level(L2)),
                "l3_agents": len(self.registry.get_agents_by_level(L3)),
                "stale_agents": len(self.registry.get_stale_agents()),
            }
            for project in projects
        ],
        "total_agents": stats['total_agents'],
        "active_agents": stats['total_agents'] - len(stale),
    }
```

---

## Implementation Sequence

### Order (DAG Dependencies)

```
Phase 3A: Stale Agent Cleanup
├── New method: cleanup_stale_agents()
├── New method: recover_stale_agent()
└── Update: monitor_cycle()

Phase 3B: L3 Agent Support
├── Depends on: Phase 1 (AgentIdentityFactory.create_l3_agent) ✅
├── Update: _register_agent_to_registry()
└── Testing: Full hierarchy

Phase 3C: Advanced Queries
├── Already implemented: Phase 1 ✅
└── Only add: Dashboard methods
```

---

## Testing Strategy

### Test Coverage Targets

| Test Type | Count | Coverage |
|-----------|-------|----------|
| Unit | 10+ | Cleanup, recovery, L3 |
| Integration | 5+ | Full flows, hierarchy |
| Performance | 3+ | Cleanup overhead |
| **Total** | **18+** | All new paths |

### Test Order

1. **Stale Detection Tests** (5 tests)
   - Test `get_stale_agents()`
   - Test with various TTLs
   - Test with no stale agents

2. **Recovery Tests** (3 tests)
   - Test successful recovery
   - Test failed recovery
   - Test unregistration

3. **L3 Tests** (5 tests)
   - Test L3 creation
   - Test L3 relationships
   - Test full hierarchy traversal
   - Test queries by level

4. **Query Tests** (5 tests)
   - Test `get_civilization_status()`
   - Test project filtering
   - Test stale filtering

---

## Performance Targets

| Operation | Target | Current | Target Δ |
|-----------|--------|---------|----------|
| Cleanup scan | <5ms | - | New |
| Recovery attempt | <100ms | - | New (includes sleep) |
| L3 registration | <2ms | 2-3ms L2 | Similar |
| Query civilization | <10ms | - | New |

---

## File Changes Summary

| File | Lines | Type | Status |
|------|-------|------|--------|
| `scripts/swarm_controller.py` | +80 | Implementation | To implement |
| `scripts/test_agent_identity_system.py` | +150 | Tests | To implement |
| `docs/reports/PHASE_3_COMPLETION.md` | +200 | Documentation | To create |

**Total Phase 3:** ~430 lines

---

## Deliverables

### Code
- [x] Ready: `agent_identity_system.py` (Phase 1) ✅
- [ ] New: Cleanup methods in SwarmController
- [ ] New: L3 registration tests
- [ ] New: Advanced query methods

### Tests
- [ ] 18+ new tests covering all paths
- [ ] Integration tests for stale cleanup
- [ ] Integration tests for L3 hierarchy
- [ ] Performance tests

### Documentation
- [ ] Phase 3 Implementation Report
- [ ] Architecture Update (full 3-level hierarchy)
- [ ] Civilization Status Dashboard Spec

---

## Success Criteria

### Stale Agent Cleanup
- [x] Detect agents with no heartbeat >5 min
- [x] Attempt recovery (pause/resume)
- [x] Unregister if recovery fails
- [x] Log escalations
- [x] <10ms cleanup overhead per cycle

### L3 Support
- [x] Register L3 agents under L2
- [x] Track bidirectional relationships
- [x] Support full hierarchy queries
- [x] Type-safe L3 creation

### Advanced Queries
- [x] Get civilization-wide status
- [x] Filter by project, level, role
- [x] Dashboard support

---

## Quick Start

### Phase 3A: Stale Agent Cleanup

**Step 1:** Add fields to `__init__()`
```python
self.cycle_count = 0
self.cleanup_interval = 10  # Every ~50 seconds
```

**Step 2:** Implement `cleanup_stale_agents()`
**Step 3:** Implement `recover_stale_agent()`
**Step 4:** Update `monitor_cycle()` to call cleanup
**Step 5:** Add tests (8-10 tests)

**Estimated Time:** 30-45 minutes

---

### Phase 3B: L3 Agent Support

**Step 1:** Update `_register_agent_to_registry()`
- Add executor detection
- Create L3 agents

**Step 2:** Add tests (5-7 tests)

**Estimated Time:** 20-30 minutes

---

### Phase 3C: Advanced Queries

**Step 1:** Add dashboard method to SwarmController
**Step 2:** Add tests (3-5 tests)

**Estimated Time:** 10-20 minutes

---

## Phase 3 Roadmap

```
Phase 3A: Stale Agent Cleanup (45 min)
├── Implement cleanup_stale_agents()
├── Implement recover_stale_agent()
├── Add 8-10 tests
└── Total: 45 minutes

Phase 3B: L3 Agent Support (30 min)
├── Update _register_agent_to_registry()
├── Add 5-7 tests
└── Total: 30 minutes

Phase 3C: Advanced Queries (20 min)
├── Add dashboard methods
├── Add 3-5 tests
└── Total: 20 minutes

TOTAL PHASE 3: 95 minutes (~1.5-2 hours)
```

---

## Confidence Assessment

**Phase 3 Estimated Quality: 95%** ✅

**Why?**
- Phase 1 foundation is solid
- Phase 2 integration validated
- AgentIdentityFactory already supports L3
- Stale detection is straightforward
- Clear test coverage targets

**Risk Areas:**
- Recovery mechanism timing (pause duration)
- Cross-platform signal handling
- Registry query performance at scale

---

## Next Steps After Phase 3

### Phase 4: Real-time Sync (MCP Transport)
- Implement MCP server for registry updates
- Real-time heartbeat sync
- Cross-civilization communication

### Phase 5: Advanced Features
- Conflict resolution protocol
- Agent memory persistence
- Civilization-wide dashboards

---

**Ready to begin Phase 3? ✅**

**Recommendation:** Proceed with Phase 3A (Stale Agent Cleanup) first - it's critical for production stability.

---

**Plan Created:** 2026-02-19
**Created By:** Claude Code (L1 Coordinator)
**Status:** Ready for implementation


---

## Source: PHASE_4_MCP_TRANSPORT_SPECIFICATION.md

# Phase 4: MCP Transport for Real-time Sync

**Date:** 2026-02-19
**Status:** Planning
**Phases:** 4A (MCP Server Setup) + 4B (Real-time Sync) + 4C (Cross-Civilization Communication)
**Estimated Duration:** 2-3 hours
**Confidence:** 85% (new module, well-defined scope)

---

## Executive Summary

Phase 4 adds real-time synchronization to the civilization framework via MCP (Model Context Protocol). Currently, the registry is file-based with in-memory caching. Phase 4 introduces streaming heartbeats, reactive updates, and cross-civilization agent communication.

---

## Architecture Overview

### Current State (Phase 1-3)
```
┌─────────────────────────────────┐
│  SwarmController (L1 Agent)     │
├─────────────────────────────────┤
│  Agent Identity System          │
│  ├─ GlobalAgentRegistry         │
│  │  ├─ In-memory cache          │
│  │  └─ Disk persistence         │
│  └─ Heartbeat tracking (5min)   │
├─────────────────────────────────┤
│  ~/.claude/civilization/        │
│  registry.json                  │
└─────────────────────────────────┘
```

### With Phase 4 (MCP Transport)
```
┌──────────────────────────────────────────────┐
│         MCP Server (TCP/stdio)               │
│         ├─ Real-time Registry Sync           │
│         ├─ Streaming Heartbeats              │
│         └─ Agent Communication               │
└──────────────┬───────────────────────────────┘
               │
┌──────────────┴───────────────────────────────┐
│         SwarmController (L1 Agent)           │
├──────────────────────────────────────────────┤
│  Agent Identity System + MCP Client          │
│  ├─ GlobalAgentRegistry                      │
│  ├─ Streaming Heartbeat Handler              │
│  └─ Agent Message Broker                     │
├──────────────────────────────────────────────┤
│  ~/.claude/civilization/registry.json        │
└──────────────────────────────────────────────┘
```

---

## Phase 4A: MCP Server Setup

### Objectives
1. Create MCP server wrapping GlobalAgentRegistry
2. Define MCP resources and tools
3. Initialize server in swarm_controller.py
4. Maintain backward compatibility

### Implementation Details

#### 4A.1: MCP Server Class
```python
# scripts/civilization_mcp_server.py

class CivilizationMCPServer:
    """MCP server for civilization framework registry."""

    def __init__(self, registry: GlobalAgentRegistry):
        self.registry = registry
        self.server = MCPServer("civilization")

        # Register resources
        self.register_resources()

        # Register tools
        self.register_tools()

    def register_resources(self):
        """Register MCP resources for registry data."""
        # civilization://agents/{agent_id}
        # civilization://projects/{project}
        # civilization://statistics
        # civilization://hierarchy/{parent_id}

    def register_tools(self):
        """Register MCP tools for registry operations."""
        # register_agent(name, level, role, ...)
        # update_heartbeat(agent_id)
        # get_agent(agent_id)
        # query_agents(filter)
        # cleanup_stale()

    def start(self, host="localhost", port=3848):
        """Start MCP server."""
        pass
```

#### 4A.2: MCP Resources

| Resource | URI | Type | Purpose |
|----------|-----|------|---------|
| Agent | `civilization://agents/{agent_id}` | Read-only | Get agent metadata |
| Project | `civilization://projects/{project}` | Read-only | List agents in project |
| Statistics | `civilization://statistics` | Read-only | Registry stats (count, projects, levels) |
| Hierarchy | `civilization://hierarchy/{parent_id}` | Read-only | Get children of agent |
| Active | `civilization://active` | Read-only | List active agents |
| Stale | `civilization://stale` | Read-only | List stale agents (>5min) |

#### 4A.3: MCP Tools

| Tool | Input | Output | Purpose |
|------|-------|--------|---------|
| `update_heartbeat` | `{agent_id}` | `{success, timestamp}` | Update agent heartbeat |
| `register_agent` | `{name, level, role, project, ...}` | `{agent_id}` | Register new agent |
| `unregister_agent` | `{agent_id}` | `{success}` | Unregister agent |
| `recover_stale` | `{agent_id}` | `{success, recovered}` | Attempt recovery |
| `get_civilization_status` | `{}` | `{status_json}` | Dashboard status |
| `query_agents` | `{filters: {level?, project?, role?}}` | `{agents}` | Query with filters |

### Success Criteria for 4A
- [ ] MCP server starts without errors
- [ ] All 6 resources accessible
- [ ] All 6 tools callable
- [ ] Backward compatible (Phase 1-3 tests still pass)
- [ ] Type-safe (Pyright clean)

---

## Phase 4B: Real-time Sync (Heartbeat Streaming)

### Objectives
1. Implement streaming heartbeat protocol
2. Add real-time registry update notifications
3. Integrate streaming into monitor cycle
4. Handle disconnections gracefully

### Implementation Details

#### 4B.1: Heartbeat Streaming
```python
# In CivilizationMCPServer

class HeartbeatStream:
    """Real-time heartbeat streaming."""

    def __init__(self, registry: GlobalAgentRegistry):
        self.registry = registry
        self.subscribers = set()  # Connected clients

    async def stream_heartbeats(self):
        """Stream heartbeats at 1 Hz."""
        while True:
            heartbeats = self.registry.get_active_agents()
            await self.broadcast({
                "type": "heartbeats",
                "timestamp": time.time(),
                "agents": heartbeats
            })
            await asyncio.sleep(1)

    async def broadcast(self, message):
        """Broadcast to all subscribers."""
        for client in self.subscribers:
            try:
                await client.send(message)
            except Exception as e:
                self.subscribers.discard(client)
```

#### 4B.2: Registry Change Notifications
```python
class RegistryNotifier:
    """Notify clients of registry changes."""

    def __init__(self, registry: GlobalAgentRegistry):
        self.registry = registry
        self.subscribers = set()

    def on_agent_registered(self, agent_id: str):
        """Notify subscribers of new agent."""
        self.broadcast({
            "type": "agent_registered",
            "agent_id": agent_id,
            "timestamp": time.time()
        })

    def on_agent_unregistered(self, agent_id: str):
        """Notify subscribers of removed agent."""
        self.broadcast({
            "type": "agent_unregistered",
            "agent_id": agent_id,
            "timestamp": time.time()
        })

    def on_heartbeat_updated(self, agent_id: str):
        """Notify subscribers of heartbeat update."""
        self.broadcast({
            "type": "heartbeat_updated",
            "agent_id": agent_id,
            "timestamp": time.time()
        })
```

#### 4B.3: Integration into SwarmController
```python
class SwarmController:
    def __init__(self):
        # ... existing init ...
        self.mcp_server = CivilizationMCPServer(self.agent_registry)
        self.heartbeat_stream = self.mcp_server.heartbeat_stream

    async def run_monitor(self):
        """Start monitoring with MCP server."""
        # Start MCP server in background
        await self.mcp_server.start()

        # Start heartbeat streaming
        asyncio.create_task(self.heartbeat_stream.stream_heartbeats())

        # Existing monitoring loop continues
        await self._monitor_loop()
```

### Success Criteria for 4B
- [ ] Heartbeats stream at 1 Hz to all subscribers
- [ ] Registry changes notify immediately
- [ ] Disconnections handled gracefully (auto-reconnect)
- [ ] Performance overhead <5ms per cycle
- [ ] All Phase 1-3 tests still pass

---

## Phase 4C: Cross-Civilization Communication

### Objectives
1. Implement agent-to-agent messaging protocol
2. Enable L1-to-L1 civilization coordination
3. Add message routing and acknowledgment
4. Support broadcast and direct messaging

### Implementation Details

#### 4C.1: Message Broker
```python
class AgentMessageBroker:
    """Broker for inter-agent messages."""

    def __init__(self, registry: GlobalAgentRegistry):
        self.registry = registry
        self.message_queue = asyncio.Queue()
        self.routes = {}  # agent_id -> handler

    async def send_message(self,
                          from_agent: str,
                          to_agent: str,
                          message_type: str,
                          payload: dict) -> bool:
        """Send message to agent."""
        msg = {
            "id": uuid4().hex[:8],
            "from": from_agent,
            "to": to_agent,
            "type": message_type,
            "payload": payload,
            "timestamp": time.time(),
            "ack": False
        }

        # Route message
        if to_agent == "broadcast":
            return await self.broadcast_message(msg)
        else:
            return await self.direct_message(msg)

    async def broadcast_message(self, msg):
        """Broadcast to all agents in project."""
        project = msg["from"].split(":")[0]
        agents = self.registry.get_agents_by_project(project)

        for agent in agents:
            if agent.agent_id != msg["from"]:
                await self.route_message(msg, agent.agent_id)

        return True

    async def direct_message(self, msg):
        """Route to specific agent."""
        await self.route_message(msg, msg["to"])
        # Wait for ACK (timeout 5s)
        return await self.wait_for_ack(msg["id"])
```

#### 4C.2: Message Types

| Type | Direction | Purpose | Example |
|------|-----------|---------|---------|
| `heartbeat_request` | L2→L1 | Request confirmation | Health check |
| `status_query` | L1→L2 | Ask for status | "What's your load?" |
| `task_assignment` | L1→L2 | Assign work | "Run test suite" |
| `result_report` | L2→L1 | Report completion | "Tests passed" |
| `error_alert` | L2→L1 | Alert to error | "Agent X is stale" |
| `coordination` | L1→L1 | Cross-civilization | "Merge registries" |
| `broadcast` | L1/L2→All | Notify all agents | "Shutdown in 60s" |

#### 4C.3: Message Format
```python
@dataclass
class AgentMessage:
    id: str              # Unique message ID (uuid[:8])
    from_agent: str      # Sender agent ID
    to_agent: str        # Recipient (or "broadcast")
    type: str            # Message type
    payload: dict        # Message data
    timestamp: float     # Unix timestamp
    ack: bool            # Acknowledged?
    ack_timestamp: float # ACK time (optional)
```

### Success Criteria for 4C
- [ ] Direct messages routed correctly
- [ ] Broadcast messages reach all agents
- [ ] ACK mechanism working (5s timeout)
- [ ] Message format validated
- [ ] All Phase 1-3 tests still pass
- [ ] Cross-civilization messages work

---

## Implementation Plan

### Timeline Estimate
| Phase | Task | Est. Time | Status |
|-------|------|-----------|--------|
| **4A** | MCP Server Setup | 45 min | Pending |
| **4A** | Resources + Tools | 30 min | Pending |
| **4B** | Heartbeat Stream | 40 min | Pending |
| **4B** | Registry Notifier | 25 min | Pending |
| **4C** | Message Broker | 50 min | Pending |
| **4C** | Message Types + Format | 20 min | Pending |
| **All** | Testing + Integration | 30 min | Pending |
| **Total** | Full Phase 4 | ~240 min (4 hours) | Pending |

### File Structure
```
scripts/
├── agent_identity_system.py      (Phase 1) ✅
├── civilization_mcp_server.py    (Phase 4A) NEW
├── civilization_heartbeat.py     (Phase 4B) NEW
├── civilization_message_broker.py (Phase 4C) NEW
├── swarm_controller.py           (Modified: 4A, 4B, 4C)
└── test_civilization_mcp.py      (New: comprehensive tests)
```

### Code Lines Estimate
| Component | LOC | Complexity |
|-----------|-----|-----------|
| MCP Server Setup | 120 | Medium |
| Resources (6x) | 80 | Low |
| Tools (6x) | 100 | Medium |
| Heartbeat Stream | 90 | Medium |
| Registry Notifier | 60 | Low |
| Message Broker | 150 | High |
| Message Types | 50 | Low |
| SwarmController Integration | 60 | Medium |
| Tests (comprehensive) | 200 | Medium |
| **Total** | ~910 | - |

---

## Dependencies & Assumptions

### Required
- ✅ Phase 1: Agent Identity System
- ✅ Phase 2: SwarmController Integration
- ✅ Phase 3: Stale Agent Cleanup
- Python 3.8+ (async/await)
- FastMCP or similar MCP library

### Assumptions
- MCP server can run async in SwarmController
- Clients can connect via stdio or TCP
- Message queue is in-memory (scale to Redis in Phase 5+)
- Heartbeat stream is non-critical (best-effort delivery)
- Broadcast messages are fire-and-forget

---

## Success Criteria

### Phase 4A (MCP Server)
- [ ] MCP server starts without errors
- [ ] All 6 resources accessible via MCP client
- [ ] All 6 tools callable and working
- [ ] Backward compatible (Phase 1-3 tests pass)
- [ ] Type-safe (Pyright: 0 errors)

### Phase 4B (Real-time Sync)
- [ ] Heartbeats stream at 1+ Hz
- [ ] Registry changes notify immediately
- [ ] Disconnections handled gracefully
- [ ] Performance: <5ms overhead per cycle
- [ ] Phase 1-3 tests still pass

### Phase 4C (Cross-Civ Communication)
- [ ] Direct messages routed correctly
- [ ] Broadcast messages reach all agents
- [ ] ACK mechanism working (5s timeout)
- [ ] Message types validated
- [ ] L1-to-L1 coordination works
- [ ] Phase 1-3 tests still pass

### Overall Phase 4
- [ ] All 17 Phase 1-3 tests passing
- [ ] 20+ new Phase 4 tests passing
- [ ] Total: 37/37 tests passing
- [ ] Syntax valid (py_compile clean)
- [ ] Pyright: 0 errors
- [ ] 100% backward compatible
- [ ] <250ms added startup time
- [ ] <10ms added per-cycle overhead

---

## Rollback Plan

If Phase 4 fails:
1. Disable MCP server (set `CIVILIZATION_MCP_ENABLED=0`)
2. SwarmController continues with file-based registry
3. Phase 1-3 functionality remains intact
4. Restart SwarmController

---

## Testing Strategy

### Unit Tests (Phase 4A)
- MCP resource accessibility
- MCP tool invocation
- Registry integration

### Integration Tests (Phase 4B)
- Heartbeat streaming
- Registry change notification
- Disconnection handling

### Functional Tests (Phase 4C)
- Direct message routing
- Broadcast message delivery
- ACK mechanism
- Cross-civilization coordination

### Regression Tests
- All 17 Phase 1-3 tests
- Backward compatibility
- No breaking changes

---

## Known Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|-----------|
| MCP library not available | Low | High | Use vendored MCP or create lightweight impl |
| Async integration issues | Medium | Medium | Careful testing, use asyncio.gather |
| Performance degradation | Medium | High | Profile and optimize heartbeat stream |
| Message ordering | Low | Low | Use timestamps + ordering on receipt |
| Resource exhaustion | Low | High | Add connection limits, message queue max |

---

## Documentation Plan

### To Create
- `PHASE_4_MCP_IMPLEMENTATION.md` - Deep dive
- `CIVILIZATION_MCP_PROTOCOL.md` - Protocol spec
- `HEARTBEAT_STREAMING_GUIDE.md` - Streaming guide
- `AGENT_MESSAGING_GUIDE.md` - Messaging patterns

### To Update
- `CIVILIZATION_FRAMEWORK_OVERVIEW.md` - Add MCP architecture
- `docs/reference/CODE_ENTITY_MAP.md` - New classes

---

## Next Steps (Phase 5+)

### Phase 5: Advanced Features
- Conflict resolution protocol
- Agent memory persistence
- Civilization-wide dashboards

### Phase 6: Scale & Performance
- Database backend (1000+ agents)
- Distributed registry sync
- Load balancing

---

**Status:** Planning Phase
**Start Time:** 2026-02-19 (now)
**Target Completion:** 2026-02-19 (same day)
**Confidence:** 85%


---

## Source: PHASE_5_ADVANCED_FEATURES_SPECIFICATION.md

# Phase 5: Advanced Features - Specification & Planning

**Date:** 2026-02-19
**Status:** Planning
**Phases:** 5A (Conflict Resolution) + 5B (Agent Memory) + 5C (Dashboards)
**Estimated Duration:** 2.5-3 hours
**Confidence:** 80% (new domains, well-defined scope)

---

## Executive Summary

Phase 5 adds three advanced capabilities to the civilization framework:

1. **5A: Conflict Resolution Protocol** - Handle agent disagreements, dual registrations, state conflicts
2. **5B: Agent Memory Persistence** - Store and retrieve agent execution history, decisions, learnings
3. **5C: Civilization-wide Dashboards** - Real-time monitoring and status visualization

---

## Phase 5A: Conflict Resolution Protocol

### Objectives
1. Detect registration conflicts (same agent, multiple entries)
2. Implement conflict resolution strategies (last-write-wins, voting, merge)
3. Handle state divergence (heartbeat inconsistencies)
4. Log conflict history for audit trail

### Problem Space
**Scenarios:**
- Agent registered twice under different IDs
- Registry inconsistency (in-memory vs disk)
- Duplicate L2 agents for same work
- Stale parent references
- Circular relationships

### Resolution Strategies

#### 1. Last-Write-Wins (LWW)
```python
def resolve_duplicate_agents(agent_id1, agent_id2):
    """Keep newer registration, discard older."""
    a1 = registry.get_agent(agent_id1)
    a2 = registry.get_agent(agent_id2)

    if a1.last_heartbeat > a2.last_heartbeat:
        registry.unregister_agent(agent_id2)
        return agent_id1
    else:
        registry.unregister_agent(agent_id1)
        return agent_id2
```

#### 2. Voting-Based
```python
def resolve_with_voting(conflicting_agents):
    """Ask other agents which registration is correct."""
    votes = {}
    for agent_id in conflicting_agents:
        # Send conflict resolution message to peers
        # Collect votes
        pass
    # Winner is agent with most votes
```

#### 3. Merge Strategy
```python
def merge_agents(agent_id1, agent_id2):
    """Combine child_agent_ids, capabilities, scope_tags."""
    a1 = registry.get_agent(agent_id1)
    a2 = registry.get_agent(agent_id2)

    merged = AgentIdentity(
        agent_id=agent_id1,  # Keep first
        child_agent_ids=list(set(a1.child_agent_ids + a2.child_agent_ids)),
        capabilities=list(set(a1.capabilities + a2.capabilities)),
        scope_tags={**a1.scope_tags, **a2.scope_tags}
    )
    return merged
```

### Implementation Plan

**5A.1: Conflict Detection (30 min)**
- Duplicate agent ID detection (same project:uuid:L:role)
- Parent reference validation
- Circular relationship detection
- State consistency checks

**5A.2: Conflict Log (20 min)**
- Store conflicts in `~/.claude/civilization/conflicts.json`
- Log conflict time, type, resolution, outcome
- Support queries by agent, time, type

**5A.3: Resolution Engine (40 min)**
- Implement LWW strategy
- Implement voting protocol
- Implement merge strategy
- Auto-select strategy based on conflict type

**5A.4: Testing & Integration (30 min)**
- Unit tests for each strategy
- Integration tests with Phase 1-4
- Regression tests

---

## Phase 5B: Agent Memory Persistence

### Objectives
1. Store agent execution history (tasks completed, decisions made)
2. Persist agent learnings (patterns, optimizations)
3. Support memory queries (what has agent done?)
4. Enable agent self-improvement (learn from history)

### Memory Model

#### AgentMemory Structure
```python
@dataclass
class AgentMemory:
    agent_id: str
    memory_type: str  # "execution" | "learning" | "decision"
    timestamp: float
    content: Dict[str, Any]

    # Metadata
    context: Dict[str, str]  # Tags, session_id, project
    importance: float  # 0.0-1.0 (for pruning)
    verified: bool  # Validated by human or peer?
```

#### Memory Types

| Type | Purpose | Example |
|------|---------|---------|
| `execution` | Task completion | "Ran 500 tests, 10 failures" |
| `learning` | Pattern learned | "Cache improves perf 3x" |
| `decision` | Decision made | "Chose redis over memcached" |
| `error` | Error encountered | "Network timeout, retried" |
| `interaction` | Agent communication | "L1 asked for status" |
| `milestone` | Achievement | "1000 tasks completed" |

### Storage Backend

#### Option 1: File-based (MVP)
```
~/.claude/civilization/
├── agents/
│   ├── {agent_id}/
│   │   ├── memory.jsonl  (line-delimited JSON)
│   │   └── stats.json    (aggregate stats)
```

#### Option 2: SQLite (Phase 5+)
```sql
CREATE TABLE agent_memory (
    id TEXT PRIMARY KEY,
    agent_id TEXT,
    memory_type TEXT,
    timestamp REAL,
    content JSON,
    context JSON,
    importance REAL,
    verified BOOL,
    FOREIGN KEY(agent_id) REFERENCES agents(id)
);
```

### Implementation Plan

**5B.1: Memory Model (25 min)**
- Define AgentMemory dataclass
- Implement memory serialization
- Create file-based storage

**5B.2: Memory Operations (35 min)**
- `store_memory()` - Save execution/learning
- `query_memory()` - Retrieve by type, time, agent
- `get_agent_stats()` - Aggregate stats (tasks, errors, learnings)
- `purge_old_memories()` - Delete old entries (configurable TTL)

**5B.3: Memory Queries (25 min)**
- What has this agent done? (task history)
- What has it learned? (pattern detection)
- What decisions has it made? (decision history)
- How reliable is it? (error rate, success rate)

**5B.4: Integration (30 min)**
- Hook into task completion (store execution)
- Hook into error handling (store errors)
- Expose memory queries via MCP tools
- Update agent dashboard with history

---

## Phase 5C: Civilization-wide Dashboards

### Objectives
1. Create real-time status dashboard
2. Show agent health, load, activity
3. Display project-level metrics
4. Enable problem detection and alerting

### Dashboard Components

#### 1. Overview Dashboard
```
┌─────────────────────────────────────┐
│ CIVILIZATION STATUS                 │
├─────────────────────────────────────┤
│ Total Agents: 100                   │
│ Active: 98      Stale: 2            │
│                                     │
│ By Level:                           │
│ ├─ L1: 10 (healthy)                │
│ ├─ L2: 50 (48 healthy, 2 stale)    │
│ └─ L3: 40 (all healthy)            │
│                                     │
│ By Project:                         │
│ ├─ Project Alpha: 25 agents        │
│ ├─ Project Beta: 35 agents         │
│ └─ Project Gamma: 40 agents        │
└─────────────────────────────────────┘
```

#### 2. Project Dashboard
```
┌─────────────────────────────────────┐
│ PROJECT: Alpha (25 agents)          │
├─────────────────────────────────────┤
│ Hierarchy:                          │
│ └─ L1 (healthy)                     │
│    ├─ L2 researcher (active)        │
│    │  └─ L3 executor (active)       │
│    ├─ L2 builder (active)           │
│    │  └─ L3 executor (active)       │
│    └─ L2 integrator (stale!)       │
│                                     │
│ Recent Activity:                    │
│ • L3 completed 10 tasks             │
│ • L2 researcher processed 5 queries │
│ • Conflict detected: duplicate L2   │
└─────────────────────────────────────┘
```

#### 3. Agent Detail Dashboard
```
┌─────────────────────────────────────┐
│ AGENT: project:uuid:L2:builder      │
├─────────────────────────────────────┤
│ Status: ACTIVE                      │
│ Last Heartbeat: 2s ago              │
│ Created: 2h 30m ago                 │
│                                     │
│ Metrics:                            │
│ • Tasks: 42 completed               │
│ • Errors: 2 (success rate: 95%)     │
│ • Average task time: 2.5s           │
│ • Children: 3 L3 executors          │
│                                     │
│ Recent Activity:                    │
│ • Completed "analyze_data"          │
│ • Learned: "caching improves perf"  │
│ • Sent message: "status_query"      │
│                                     │
│ Relationships:                      │
│ • Parent: project:uuid:L1:coord     │
│ • Peers: 2 other L2 workers         │
│ • Children: 3 L3 executors          │
└─────────────────────────────────────┘
```

### Dashboard Implementation

#### Backend (Python)
```python
class DashboardService:
    """Generate dashboard data."""

    def get_overview_dashboard(self) -> Dict:
        """Civilization-wide overview."""
        return {
            "total_agents": len(registry.agents),
            "active_count": len([a for a in registry.agents.values() if a.is_active]),
            "stale_count": len([a for a in registry.agents.values() if a.is_stale]),
            "by_level": {...},
            "by_project": {...}
        }

    def get_project_dashboard(self, project: str) -> Dict:
        """Project-specific dashboard."""
        agents = registry.get_agents_by_project(project)
        return {
            "project": project,
            "agent_count": len(agents),
            "hierarchy": self._build_hierarchy(agents),
            "recent_activity": self._get_recent_activity(project),
            "conflicts": self._get_conflicts(project)
        }

    def get_agent_dashboard(self, agent_id: str) -> Dict:
        """Agent-specific dashboard."""
        agent = registry.get_agent(agent_id)
        memory = memory_service.query_memory(agent_id)
        return {
            "agent_id": agent_id,
            "status": "active" if agent.is_active else "stale",
            "metrics": self._get_agent_metrics(agent_id),
            "memory": {
                "task_count": len(memory.executions),
                "learnings": memory.learnings,
                "recent_errors": memory.errors[-5:]
            },
            "relationships": {...}
        }
```

#### Frontend (optional - Web UI)
```html
<!-- Real-time dashboard using WebSocket -->
<div id="civilization-dashboard">
    <section id="overview">
        <!-- Overview stats -->
    </section>
    <section id="projects">
        <!-- Project list with status -->
    </section>
    <section id="agents">
        <!-- Agent detail view -->
    </section>
</div>

<script>
ws = new WebSocket("ws://civilization-server/dashboard");
ws.onmessage = (e) => {
    data = JSON.parse(e.data);
    updateDashboard(data);
};
</script>
```

### Implementation Plan

**5C.1: Dashboard Service (35 min)**
- Implement DashboardService class
- Overview dashboard generation
- Project dashboard generation
- Agent dashboard generation

**5C.2: Metrics Computation (25 min)**
- Task completion metrics
- Error rate calculation
- Activity timeline
- Health scoring

**5C.3: Conflict Display (20 min)**
- Show detected conflicts
- Display resolution status
- Link to conflict log

**5C.4: Real-time Updates (20 min)**
- MCP tool for dashboard data
- Heartbeat stream integration
- WebSocket support (optional)
- Refresh rate optimization

---

## Implementation Sequence

### Day 1: Phase 5A (Conflict Resolution)

**Timeline:**
- 5A.1 Conflict Detection: 30 min
- 5A.2 Conflict Log: 20 min
- 5A.3 Resolution Engine: 40 min
- 5A.4 Testing: 30 min
- **Subtotal: 120 min (2 hours)**

### Day 1: Phase 5B (Agent Memory)

**Timeline:**
- 5B.1 Memory Model: 25 min
- 5B.2 Memory Operations: 35 min
- 5B.3 Memory Queries: 25 min
- 5B.4 Integration: 30 min
- **Subtotal: 115 min (1.9 hours)**

### Day 1: Phase 5C (Dashboards)

**Timeline:**
- 5C.1 Dashboard Service: 35 min
- 5C.2 Metrics: 25 min
- 5C.3 Conflict Display: 20 min
- 5C.4 Real-time Updates: 20 min
- **Subtotal: 100 min (1.7 hours)**

**Total Phase 5: ~5.5 hours**
(Can be split across multiple sessions)

---

## Files to Create/Modify

### New Files (Phase 5A)
- `scripts/civilization_conflict_resolver.py` - Conflict detection & resolution
- `scripts/test_civilization_conflict_resolver.py` - Tests
- `~/.claude/civilization/conflicts.json` - Conflict log (auto-created)

### New Files (Phase 5B)
- `scripts/civilization_agent_memory.py` - Memory model & storage
- `scripts/test_civilization_agent_memory.py` - Tests
- `~/.claude/civilization/agents/{agent_id}/memory.jsonl` - Per-agent memory

### New Files (Phase 5C)
- `scripts/civilization_dashboard_service.py` - Dashboard generation
- `scripts/test_civilization_dashboard_service.py` - Tests
- `web/dashboard.html` - Optional web UI

### Modified Files
- `scripts/civilization_mcp_server.py` - Add new MCP tools for conflict/memory/dashboard
- `scripts/swarm_controller.py` - Hook into task completion for memory storage
- `docs/reference/CODE_ENTITY_MAP.md` - Update with new classes

---

## Dependencies & Assumptions

### Required
- ✅ Phase 1: Agent Identity System
- ✅ Phase 2: SwarmController Integration
- ✅ Phase 3: Stale Agent Cleanup
- ✅ Phase 4: MCP Transport

### Assumptions
- Conflict resolution happens asynchronously (doesn't block heartbeats)
- Memory storage is non-critical (can fail without breaking registry)
- Dashboards are for observation only (read-only)
- Dashboard refresh rate is 1-5 seconds (not 1 Hz like heartbeats)

---

## Success Criteria

### Phase 5A: Conflict Resolution
- [ ] Duplicate agents detected correctly
- [ ] LWW resolution strategy works
- [ ] Voting protocol working
- [ ] Merge strategy working
- [ ] Conflict log accurate
- [ ] All Phase 1-4 tests still passing
- [ ] <50ms resolution latency

### Phase 5B: Agent Memory
- [ ] Memory stored successfully
- [ ] Queries return correct results
- [ ] Old memories purged
- [ ] Stats computed correctly
- [ ] All Phase 1-4 tests still passing
- [ ] <5ms memory operation latency

### Phase 5C: Dashboards
- [ ] Overview dashboard shows correct counts
- [ ] Project dashboards show hierarchies
- [ ] Agent dashboards show metrics
- [ ] Conflict display working
- [ ] All Phase 1-4 tests still passing
- [ ] Dashboard refresh <500ms

### Overall Phase 5
- [ ] All 17 Phase 1-3 tests still passing (100% backward compatible)
- [ ] 50+ new Phase 5 tests passing
- [ ] Total: 67/67 tests passing
- [ ] Syntax valid (py_compile clean)
- [ ] ~1,200+ new LOC
- [ ] Production-ready

---

## Known Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|-----------|
| Conflict detection false positives | Medium | Medium | Implement voting protocol |
| Memory storage bloats disk | Low | High | Implement TTL and purge |
| Dashboard queries slow | Low | Medium | Add caching layer |
| Memory consistency issues | Low | High | Use atomic writes |

---

## Optional Enhancements

If time permits:
- [ ] Conflict resolution visualization
- [ ] Memory export (CSV/JSON)
- [ ] Dashboard alerts/notifications
- [ ] Agent recommendations (based on memory)
- [ ] Performance predictions (based on history)

---

## Deliverables Summary

### Phase 5A: Conflict Resolution
- ConflictResolver class (detection + resolution)
- 3 resolution strategies (LWW, voting, merge)
- Conflict log storage
- 10+ unit tests

### Phase 5B: Agent Memory
- AgentMemory dataclass
- MemoryService (store, query, purge)
- Memory stats calculation
- 10+ unit tests

### Phase 5C: Dashboards
- DashboardService class
- 3 dashboard types (overview, project, agent)
- Metrics calculation
- 10+ unit tests

### Total Phase 5 Deliverables
- 3 new Python modules (~800 LOC)
- 30+ unit tests
- 1 specification document (this file)
- 1 completion report (to be written)

---

**Status:** Ready to implement
**Next Step:** User confirms to "proceed" with Phase 5A implementation
**Confidence:** 80%


---

## Source: PHASE_6_MEMORY_ENHANCEMENTS_SPECIFICATION.md

# Phase 6: Advanced Memory Enhancements Specification

**Status:** Planning Phase (Awaiting Prioritization)
**Date:** 2026-02-19
**Scope:** Memory backend upgrades, search, analytics, and sharing
**Estimated Effort:** 3-4 hours
**Confidence:** 75%

---

## Overview

Phase 6 enhances the Phase 5B Memory system with:
1. **SQLite Backend**: Replace JSONL with SQL for better query performance
2. **Full-Text Search**: Index and search memory content
3. **Memory Relationships**: Link related memories across agents
4. **Analytics**: Trend analysis and pattern detection
5. **Sharing**: Inter-agent memory sharing and learning

---

## Phase 5 Recap

### Delivered (Phase 5A-C)
- **Phase 5A**: Conflict Resolution (304 LOC, 14 tests)
- **Phase 5B**: Agent Memory - JSONL storage (446 LOC, 20 tests)
- **Phase 5C**: Civilization Dashboards (396 LOC, 22 tests)
- **Total**: 1,146 LOC, 56 tests, 100% passing

### Current Memory System (Phase 5B)
```
Storage:     ~/.claude/civilization/agents/{agent_id}/memory.jsonl
Format:      Line-delimited JSON, one memory per line
Operations:  store, query, stats, purge, clear
Query Types: by type, by time range, by importance
Limitation:  Linear scan for every query (O(n))
```

### Known Limitations
- No index: Every query scans all memories (slow for large datasets)
- No relationships: Memories are isolated per agent
- No search: Can't find memories by content keywords
- No analytics: Can't detect patterns or trends
- No sharing: Agents can't learn from each other's memories
- Unbounded growth: Old memories need manual purge

---

## Phase 6 Architecture

### 6.1: SQLite Backend Migration

**Goal**: Upgrade from JSONL to SQL database for better performance

```
Current (JSONL):
├─ ~/.claude/civilization/agents/{agent_id}/memory.jsonl
└─ Memory file (line-delimited JSON)

Phase 6 (SQLite):
├─ ~/.claude/civilization/memories.db (single file)
├─ Tables:
│  ├─ memories (id, agent_id, type, timestamp, content, importance)
│  ├─ memory_relationships (memory_id, related_memory_id, strength)
│  └─ memory_index (content_hash, keyword, memory_id)
└─ Indexes:
   ├─ agent_id + timestamp
   ├─ agent_id + type
   ├─ timestamp DESC
   └─ importance DESC
```

**Benefits:**
- Indexed queries (O(log n) vs O(n))
- Atomic transactions
- Relationship tracking
- Single file (easier backup)
- Atomic purges

**Compatibility:** Provide migration tool (JSONL → SQLite)

### 6.2: Full-Text Search

**Goal**: Index and search memory content

```python
MemoryService.search_memories(agent_id, query: str) -> List[AgentMemory]
# Example: search_memories("project-a", "database optimization")

# Under the hood:
# 1. Parse query → keywords
# 2. Search memory_index table
# 3. Rank by TF-IDF
# 4. Return top 10 results
```

**Schema:**
```sql
CREATE TABLE memory_index (
    id INTEGER PRIMARY KEY,
    memory_id TEXT,
    keyword TEXT,
    frequency INTEGER,
    FOREIGN KEY(memory_id) REFERENCES memories(id)
);

CREATE INDEX idx_keyword ON memory_index(keyword);
```

**Performance:**
- Initial indexing: <100ms (per memory)
- Search: <10ms (100 keywords)
- Index size: ~20 bytes per keyword

### 6.3: Memory Relationships

**Goal**: Link related memories within and across agents

```python
# Within agent: "I learned X, which helps with Y"
MemoryService.link_memories(memory1_id, memory2_id, strength=0.8)

# Across agents: "Agent A's learning helps Agent B"
MemoryService.link_memories(
    memory_from_agent_a,
    memory_from_agent_b,
    strength=0.6,
    cross_agent=True
)
```

**Schema:**
```sql
CREATE TABLE memory_relationships (
    id INTEGER PRIMARY KEY,
    memory_id_1 TEXT,
    memory_id_2 TEXT,
    strength REAL (0.0-1.0),
    relationship_type TEXT (caused_by, helps_with, similar_to, contradicts),
    created_at REAL,
    FOREIGN KEY(memory_id_1) REFERENCES memories(id),
    FOREIGN KEY(memory_id_2) REFERENCES memories(id)
);

CREATE INDEX idx_memory1 ON memory_relationships(memory_id_1);
CREATE INDEX idx_memory2 ON memory_relationships(memory_id_2);
```

**Use Cases:**
- "This error is caused by that earlier decision"
- "This learning helps with that other learning"
- "This is similar to that previous experience"

### 6.4: Memory Analytics

**Goal**: Detect patterns and trends

```python
MemoryService.get_learning_trends(agent_id, days=30) -> Dict:
    # Returns: trending keywords, peak learning times, etc.

MemoryService.get_agent_patterns(agent_id) -> Dict:
    # Returns: decision patterns, error clusters, success factors

MemoryService.compare_agents(agent_id_1, agent_id_2) -> Dict:
    # Returns: similarity score, complementary skills, learning opportunities
```

**Calculations:**
```
Learning Velocity:  # of learnings per day
Error Density:      # of errors per day
Success Pattern:    Errors / Executions by time
Keyword Trends:     Most common keywords over time
Skill Overlap:      Shared memories between agents
```

**Storage:**
```sql
CREATE TABLE memory_analytics (
    id INTEGER PRIMARY KEY,
    agent_id TEXT,
    metric_type TEXT (learning_velocity, error_density, success_pattern),
    metric_value REAL,
    timestamp REAL,
    period TEXT (daily, weekly, monthly),
    FOREIGN KEY(agent_id) REFERENCES agents(id)
);
```

### 6.5: Memory Sharing & Learning

**Goal**: Allow agents to learn from each other

```python
# Agent B queries Agent A's learnings
shared_memories = MemoryService.get_agent_learnings(
    source_agent_id="project-a:agent-1:L1:researcher",
    target_agent_id="project-a:agent-1:L2:builder",
    min_importance=0.7
)

# Create relationship showing Agent B benefited
MemoryService.record_learning_transfer(
    source_memory_id=learning_id,
    target_agent_id=target_agent_id,
    applied_at=now,
    effectiveness=0.9  # How effective was this learning?
)
```

**Schema:**
```sql
CREATE TABLE learning_transfers (
    id INTEGER PRIMARY KEY,
    source_memory_id TEXT,
    target_agent_id TEXT,
    transfer_timestamp REAL,
    effectiveness REAL (0.0-1.0),
    feedback TEXT,
    FOREIGN KEY(source_memory_id) REFERENCES memories(id)
);
```

**Security:**
- All memory access is read-only
- Agents can't delete or modify shared memories
- Transfer tracking provides audit trail

---

## Implementation Plan

### 6.1: SQLite Backend (60 minutes)
- [ ] Create `MemoryStorage` interface (abstraction layer)
- [ ] Implement `SQLiteMemoryStorage` class
- [ ] Create migrations (JSONL → SQLite)
- [ ] Update `MemoryService` to use new backend
- [ ] Tests: 10+ test cases

### 6.2: Full-Text Search (45 minutes)
- [ ] Implement keyword extraction
- [ ] Create memory indexing on store()
- [ ] Implement search_memories() method
- [ ] TF-IDF ranking
- [ ] Tests: 8+ test cases

### 6.3: Memory Relationships (45 minutes)
- [ ] Implement link_memories() method
- [ ] Relationship type definitions
- [ ] Strength calculation
- [ ] Query related memories
- [ ] Tests: 8+ test cases

### 6.4: Memory Analytics (30 minutes)
- [ ] Trend calculation functions
- [ ] Pattern detection algorithms
- [ ] Agent comparison logic
- [ ] Tests: 6+ test cases

### 6.5: Memory Sharing (30 minutes)
- [ ] Learning transfer recording
- [ ] Cross-agent queries (read-only)
- [ ] Effectiveness tracking
- [ ] Tests: 6+ test cases

### Testing & Integration (30 minutes)
- [ ] Backward compatibility tests
- [ ] Performance benchmarks
- [ ] Migration validation
- [ ] Integration with Phase 5C dashboards

---

## Success Criteria

### Phase 6 Tests
- [ ] 38+ new test cases passing
- [ ] All Phase 1-5 tests still passing (73/73)
- [ ] Total: 111+ tests passing

### Performance
- [ ] Single memory store: <5ms (vs JSONL <5ms)
- [ ] Search (1000 memories, 5 keywords): <10ms
- [ ] Relationship query: <5ms
- [ ] Analytics calculation: <50ms

### Code Quality
- [ ] 100% backward compatible (no Phase 1-5 changes)
- [ ] SQLite optional (can fallback to JSONL)
- [ ] Full migration path (JSONL → SQLite)
- [ ] ~600-700 new LOC
- [ ] Comprehensive docstrings

### Features
- [ ] SQLite storage working
- [ ] Full-text search functional
- [ ] Relationships tracked
- [ ] Analytics computed
- [ ] Memory sharing enabled
- [ ] All integrated with Phase 5C dashboards

---

## Design Decisions

### 1. SQLite over Other Databases
**Why SQLite:**
- Single file (no server setup)
- No external dependencies
- ACID transactions
- Full-text search support (FTS5)
- Perfect for local agent storage

**Considered:**
- PostgreSQL: Overkill, needs server
- MongoDB: Overkill, No FTS
- DuckDB: Good, but SQLite more universal

### 2. Abstraction Layer (MemoryStorage Interface)
**Why:** Support multiple backends
```python
class MemoryStorage(ABC):
    @abstractmethod
    def store(self, memory: AgentMemory) -> bool: ...
    @abstractmethod
    def query(self, agent_id: str, ...) -> List[AgentMemory]: ...

class SQLiteMemoryStorage(MemoryStorage): ...
class JSONLMemoryStorage(MemoryStorage): ...  # Fallback
```

### 3. Optional SQLite Migration
**Why:** Gradual rollout, fallback path
- Phase 6a: SQLite available alongside JSONL
- Phase 6b: Automatic migration on first use
- Fallback: If SQLite fails, use JSONL

### 4. Full-Text Search via Custom Indexing
**Why:** Better control than relying on SQLite FTS5
- Custom keyword extraction
- TF-IDF scoring
- Domain-specific scoring (error > learning > decision)

### 5. Relationship Strengths (0.0-1.0 scale)
**Why:** Enable probabilistic reasoning
- 0.8: Strong relationship (high confidence)
- 0.5: Medium relationship
- 0.2: Weak relationship
- Agents can weight recommendations by strength

---

## Files to Create

### Implementation
- `scripts/civilization_memory_storage.py` - Storage interface and implementations
  - MemoryStorage (ABC)
  - SQLiteMemoryStorage (new)
  - JSONLMemoryStorage (refactored from Phase 5B)

- `scripts/civilization_memory_search.py` - Search and indexing
  - MemorySearchEngine (keyword extraction, indexing)
  - TFIDFRanker (ranking algorithm)
  - Keyword tokenizer

- `scripts/civilization_memory_analytics.py` - Analytics and trends
  - MemoryAnalytics (trend calculation)
  - PatternDetector (pattern detection)
  - ComparisonEngine (agent comparison)

### Tests
- `scripts/test_civilization_memory_storage.py` - SQLite backend tests
- `scripts/test_civilization_memory_search.py` - Search tests
- `scripts/test_civilization_memory_analytics.py` - Analytics tests

### Migrations
- `scripts/migrate_memory_jsonl_to_sqlite.py` - Migration tool
- `scripts/test_memory_migration.py` - Migration tests

### Documentation
- `docs/reports/PHASE_6_MEMORY_ENHANCEMENTS_COMPLETION_YYYY-MM-DD.md` - Completion report
- `docs/guides/PHASE_6_MEMORY_MIGRATION_GUIDE.md` - User guide

---

## Known Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|-----------|
| SQLite file corruption | Low | High | Automatic backup, rollback to JSONL |
| Search performance (large datasets) | Low | Medium | Index optimization, incremental indexing |
| Memory relationships bloat | Medium | Medium | Garbage collection, strength threshold |
| Analytics computation expensive | Medium | Low | Async computation, caching |
| Cross-agent sharing privacy | Low | High | Read-only access, audit log |

---

## Optional Enhancements (If Time Permits)

1. **Memory Compression**
   - Compress old memories (>30 days)
   - Keep recent memories uncompressed
   - Reduces disk usage by ~70%

2. **Memory Export/Import**
   - Export to CSV, JSON, Markdown
   - Import from external sources
   - Useful for sharing learnings

3. **Automatic Summarization**
   - Summarize monthly memories
   - Extract key insights
   - Reduce storage growth

4. **Anomaly Detection**
   - Detect unusual error patterns
   - Alert on degradation
   - Suggest corrective actions

5. **Memory Versioning**
   - Track memory edits (if agents can update)
   - Full history of changes
   - Audit trail

---

## Dependencies

### Phase 6 Requires
- ✅ Phase 1: Agent Identity System (agent registry)
- ✅ Phase 5B: Agent Memory (core memory model)
- ✅ Python 3.9+ (sqlite3 stdlib)
- New: No external dependencies (sqlite3 is in stdlib)

### Phase 6 Enables
- Phase 5C Dashboards: Can display analytics/trends
- Phase 7+: Multi-agent learning systems
- Potential MCP tools: Memory search, analytics

---

## Timeline & Prioritization

### Option A: Full Phase 6 (3-4 hours)
All five components: SQLite, search, relationships, analytics, sharing

### Option B: Phase 6 Lite (2 hours)
Core components: SQLite + search (most valuable features)

### Option C: Phase 6 Focused (1.5 hours)
SQLite backend only (immediate performance gain)

**Recommendation:** Option B (SQLite + Search)
- High value: Performance + discoverability
- Medium effort: 45 + 45 = 90 min core work
- Complements Phase 5C dashboards well

---

## Success Metrics

### Adoption
- [ ] SQLite backend adopted for new installations
- [ ] Search used in 50%+ of dashboard queries
- [ ] Relationships enable inter-agent learning

### Performance
- [ ] Query latency <10ms (vs JSONL linear scan)
- [ ] Search results returned in <15ms
- [ ] Analytics computation <50ms

### Quality
- [ ] 0 data loss during migration
- [ ] 100% backward compatible
- [ ] All tests passing

---

## For Next Session

### Pre-Implementation
1. Decide on Phase 6 scope (Full/Lite/Focused)
2. Review SQLite schema design
3. Plan migration testing strategy

### Implementation Order
1. SQLite backend (foundation)
2. Full-text search (highest value)
3. Memory relationships (enables sharing)
4. Analytics (dashboards integration)
5. Memory sharing (inter-agent learning)

### Post-Implementation
1. Performance benchmarks
2. Migration from JSONL to SQLite
3. Integration with Phase 5C dashboards
4. Deployment plan

---

## Questions for Discussion

1. **SQLite Migration**: Automatic on first use, or manual migration script?
2. **Search Scope**: Search within agent only, or cross-agent search?
3. **Relationship Strength**: Automatic calculation or manual specification?
4. **Analytics Frequency**: Real-time calculation or batch computation?
5. **Memory Sharing**: All agents can access all memories, or restricted by project?

---

## Related Documentation

- Phase 5 Specification: `docs/plans/PHASE_5_ADVANCED_FEATURES_SPECIFICATION.md`
- Phase 5B Completion: `docs/reports/PHASE_5B_AGENT_MEMORY_COMPLETION_2026-02-19.md`
- Phase 5C Completion: `docs/reports/PHASE_5C_DASHBOARDS_COMPLETION_2026-02-19.md`

---

## One-Line Summary

Phase 6 Plan: Upgrade Phase 5B memory from JSONL to SQLite with full-text search, cross-memory relationships, analytics/trends, and inter-agent learning sharing = Enable knowledge discovery, pattern detection, and collaborative learning across civilization.

---

**Status:** Planning Phase
**Next Action:** User decision on Phase 6 scope (Full/Lite/Focused) or whether to proceed with Phase 5D first
**Confidence:** 75% (subject to Phase 6 scope decision)


---

Copied count: 9