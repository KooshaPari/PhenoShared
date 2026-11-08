## ⛔ FORBIDDEN: Killing Agent or Terminal Processes

- **NEVER attempt to kill, terminate, or force-quit any agent processes, terminal sessions, or background workers.**
- **NEVER attempt to shut down, restart, or reboot the system or any services.**
- **NEVER attempt to kill terminal processes or close terminal windows.**
- If a process appears stuck, report it and wait for human intervention.

## ⛔ FORBIDDEN: Fallbacks, Legacy Compatibility, and Silent Failures

- **Do not degrade to shell scripts when Python/Bash/TypeScript is available.**
- **Do not fall back to simpler implementations when the spec requires a more robust approach.**
- **Always use the project's established tools and conventions.**

## Session prompt timelines (promptscrape)

Do not reconstruct what the operator asked from memory or from a compaction summary. Get the
verbatim prompts:

- MCP tool `promptscrape` → `scrape_prompts(session?, html?, cwd?, format?)` / `find_session(...)`
- or CLI: `promptscrape scrape --session <id> --show-source`
- or from a state/walkthrough HTML: `promptscrape scrape <path.html>` (the id is read out of it)

Use it before writing a handoff, when a session summary looks lossy, or when you need the real
intent chain. Short prompts like `go` or `.` are genuine operator messages — report the ratio
instead of filtering them.
