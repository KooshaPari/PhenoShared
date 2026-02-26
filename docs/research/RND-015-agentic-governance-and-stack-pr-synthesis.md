# RND-015: Agentic Governance Synthesis for CLI, Worktrees, and Stacked PR Workflows

## Date
2026-02-25

## Status
SYNTHESIS COMPLETE

## Sources
- https://deepwiki.com/shanraisshan/claude-code-best-practice/8.2-cli-startup-flags
- https://gist.github.com/tomfuertes/7be9cdb1db5c0fd5737698c270c103f2
- https://github.com/middle-finger-labs/forge
- https://github.com/josorio7122/pi-flow
- https://github.blog/ai-and-ml/automate-repository-tasks-with-github-agentic-workflows/
- https://www.nrmitchi.com/2025/10/using-git-worktrees-for-multi-feature-development-with-ai-agents/
- https://stacked-pr.github.io
- https://www.awesomecodereviews.com/best-practices/stacked-prs/
- https://graphite.com/blog/stacked-prs
- https://pullnotifier.com/tools/stacked-prs
- https://github.com/orgs/community/discussions/179403
- https://www.linkedin.com/pulse/stacked-prs-secret-weapon-enterprise-scale-krishna-xdooe/

## Synthesis

### 1) CLI startup behavior is policy surface
Across the CLI best-practice source, startup flags are treated as governance controls, not convenience options. Safe defaults, explicit risk flags, and reproducible startup context are central because they determine whether autonomous flows are observable and reversible.

Implication:
- define a stable startup contract in `heliosCLI` and project CLIs;
- expose high-risk operations as explicit flags with guardrails;
- emit startup state for reproducibility.

### 2) Task orchestration must be explicit and checkpointed
The best-performing agentic patterns (Gist workflows and GitHub Agentic Workflows) separate planning from execution and move only after approvals/checkpoints.

Implication:
- encode task states (`claim → in_progress → review → ship`);
- require task ownership and explicit next-step transitions;
- keep non-reversible actions behind confirmations and evidence checkpoints.

### 3) Worktree isolation is mandatory for parallel agent execution
`pi-flow`, `Forge`, and the worktree article all converge on one model: isolated contexts prevent agent-level interference.

Implication:
- one concurrent feature / one dedicated worktree;
- deterministic commands for add/list/remove/prune;
- cleanup automation to prevent branch/workspace drift.

### 4) Forge/`pi-flow` show end-to-end pipeline value
Pipeline-shaped CLIs (intake → spec → plan → execute → review → ship) outperform loose orchestration because they preserve continuity between agents and humans.

Implication:
- define pipeline stages in commands and config;
- persist provenance (`trace_id`, `workflow_id`) per stage;
- allow controlled handoff from automation to manual review.

### 5) Stacked PRs reduce serial delay but increase governance load
Stacked PR ecosystems and tools provide velocity gains, but merge ordering, dependency updates, and review choreography become harder at scale.

Implication:
- codify PR stack invariants (order, chain health, merge strategy);
- block invalid chain operations automatically;
- align CI and reviewers to bottom-up review order.

### 6) GitHub-level multi-agent prompts expose handoff risk
Discussion-based field examples show humans need explicit control points for subagent handoffs and worktree switching.

Implication:
- add explicit “agent handoff” checkpoints;
- log who can switch execution context and when;
- require policy before destructive operations.

### 7) Cross-project governance pattern
For `projects/workflows` and `heliosCLI`, the best pattern is a shared governance envelope:
- startup contract
- pipeline gating
- worktree boundaries
- evidence-first status tracking.

This matches existing parpour governance discipline by keeping governance artifacts explicit and spec-traceable.

## Recommended next action
Promote this synthesis into a 20-item backlog with owners and dependencies so it can be executed as a concrete governance wave inside `docs/reference/WORK_STREAM.md`.
