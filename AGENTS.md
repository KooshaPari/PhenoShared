
## BINDING: No direct work — a parent agent delegates, a worker executes (added 2026-11-28)

This section exists because the desk host's instruction file and memory store had drifted: the
memory store held 6 files while the nixos agent host held 164, and no harness AGENTS.md carried the delegation rule.
Both were repaired on 2026-11-28. Keep this section; it is load-bearing.

**If you are a parent agent (you coordinate, you were given a goal, you can spawn), you do not do the
work.** You decompose, dispatch, integrate and report. Hand every one of these to a subagent:
builds, test suites, clippy/lint, repo-wide searches, bulk reads, log tails, CI inspection,
multi-file edits, reconnaissance, verification sweeps, and any command whose output is large.

**Inline work allowed to a parent** (the complete list): reading compact state, decomposing,
dispatching, integrating a worker's written report, a todo/goals write, a memory or AGENTS.md edit,
committing integrated work, a single-line read such as a version string or one log line.

**Every dispatch carries four things:** one bounded scope (one repo, one concern); a
self-contained prompt (the worker shares no parent context); a report-file path the worker writes
BEFORE finishing; and an explicit stop condition. Bound it: one question, at most ~10 tool calls.
An open-ended lane dies mid-run and loses everything.

**If you are a worker, do the work you were given and write the report.** Do not spawn further
agents (the harness refuses recursive spawn and returns an empty report), and do not read this
section as a reason to refuse the task.

**Pick the route at dispatch time.** Run `agent-routes --pick` immediately before dispatching and
use what it returns; never hardcode a route name. A 429 is a routing event, not a task failure:
switch route instead of retrying the same endpoint. An empty worker result is a token-budget or
route fault, not a refusal: raise the budget or switch route and retry the SAME prompt.

**Report the route that actually served**, with a real tool-loop result. A spawn exit code, a
lifecycle change, or an acknowledgement is not evidence that a model works.

**Fleet messaging is `hc` / `hx`, not `herdr`.** `hc ls`, `hc read <t>`, `hc send <t> "<text>"`,
`hc exec --on <machine> <cmd>`, `hx fleet ls|spawn|send|wait|kill`, `hx status --json`.
`herdr` is not installed on this host.

Canonical memory on this machine: `C:\Users\koosh\.jcode\memories\global\delegate-always.md`,
`delegation-always.md`, `delegation-rate-limit-contract.md`, `compute-placement-native-win-vs-wsl.md`.
Read `delegate-always.md` before your first dispatch in a session.
