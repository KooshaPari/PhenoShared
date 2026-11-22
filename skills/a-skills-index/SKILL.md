---
name: a-skills-index
description: Index of the harness-plumbing operator skills. Use when you need fleet control, worktree hygiene, session handoff, cost discipline, placement rules or guardrails, but the skill you want is not advertised in your catalog.
---

# harness-plumbing skill index

This file exists because Codex caps its model-visible skill catalog (~339 of ~1436
skills on this machine, cutting alphabetically at `dispatch`). Skills whose names sort
after that boundary are on disk but never advertised. The `a-` prefix puts this index
inside the advertised set, so it can point at the rest.

Naming a skill explicitly makes the harness read its `SKILL.md` even when it is not
advertised. Write, for example: `Use the $worktree-hygiene skill:` and then the task.

## The six operator skills

| Skill | Use it when |
|---|---|
| `$fleet-ops` | spawning, reading, waiting on, steering or killing parallel agents via `hx fleet` |
| `$worktree-hygiene` | one worktree per agent, cleanup, never leaving uncommitted work |
| `$session-handoff` | capturing session id, resume command and ledger path for another agent |
| `$cost-discipline` | choosing models under quota pressure, reading token counters |
| `$placement-policy` | deciding C: versus E:, the 500e9 threshold, scratch roots |
| `$guardrails` | what the opt-in pre-tool guard blocks and how to react |

## Where they live

- Jcode / KCode: `~/.jcode/skills/<name>/SKILL.md`
- Codex: `~/.codex/skills/<name>/SKILL.md`
- OpenCode: `%APPDATA%\opencode\skills\<name>\SKILL.md`

If a named skill still does not resolve, check that file exists before assuming the
harness is broken.
