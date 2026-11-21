# koosh.fanout - Worktree Fanout

Give herdr a list of tasks. This plugin creates one git worktree and one agent
pane per task, then sends each agent its prompt. Failures are isolated per task:
one bad branch does not abort the rest of the batch.

## Usage

Always dry run first. Dry run prints the exact `herdr` argv for every step and
writes no state.

```
node src/fanout.mjs --dry-run --tasks tasks.json
node src/fanout.mjs --run --tasks tasks.json --max-parallel 4
```

Optional flags: `--repo PATH` (defaults to `HERDR_PLUGIN_CONTEXT_JSON` cwd, else
the current directory), `--base REF`, `--timeout MS` (default 30000 per call).

Each task needs `id`, `branch`, `kind`, and `prompt`; see `tasks.example.json`.
Steps per task: `worktree create` -> `pane split` -> `agent start` ->
`agent wait --until idle` -> `pane send-text`.

## Safety preflights

Before anything runs, the batch is rejected if:

- the repo has uncommitted changes (`git status --porcelain` is non-empty),
- any task branch already exists locally,
- the worktree root resolves to `C:` (put it on a data drive via
  `worktrees.directory`, `HERDR_WORKTREE_ROOT`, or your herdr config),
- a task `kind` is not in the allowed agent list.

## jcode is not a kind

`jcode` is deliberately not an accepted `kind`. `herdr agent start` has no jcode
driver, so the preflight rejects it with a hint to use
`herdr pane run <pane> "jcode --resume <id>"` instead. Do not add it to the
allowlist unless herdr grows native jcode support.

## State

Progress is stored as JSON at `HERDR_PLUGIN_STATE_DIR` if set, otherwise
`<plugin>/.state/state.json`. Re-running resumes: existing worktrees, panes, and
started agents are reused instead of duplicated. The state directory is
gitignored.

## Status pane

`node src/status.mjs --interval 3` polls `herdr api snapshot` (falling back to
`herdr agent list`), renders a sticky agent table, and quits on `q`. Use
`--once` for a single render.

## Environment

- `HERDR_BIN_PATH` - path to the herdr binary (default `herdr`).
- `HERDR_PLUGIN_STATE_DIR` - override the state directory.
- `HERDR_WORKTREE_ROOT` - override the worktree root.
