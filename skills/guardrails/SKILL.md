---
name: guardrails
description: >-
  What the opt-in pre-tool guard actually blocks (nine rule ids, exit 2), how a
  deny arrives, and the correct reaction: change the action, never bypass it.
when-to-use: >-
  Use when a tool call is blocked by the pre-tool guard, before issuing an
  infrastructure or lifecycle command, or when deciding whether to enable the
  guard.
---

# guardrails

`hooks/guard/pre-tool-guard.ps1` is an **opt-in** Jcode `pre_tool` hook. It is
not wired by default. When enabled it is deliberately narrow and fail-open:
anything it cannot parse is allowed.

Contract:

- The harness runs it before a tool call, passing the tool input JSON on stdin
  (env `JCODE_HOOK_TOOL_INPUT` is a bounded fallback) and
  `JCODE_HOOK_TOOL_NAME` in the environment.
- Exit `0` allows. Exit `2` blocks: the tool does not run and stderr is
  returned to you as `blocked by pre-tool-guard: <rule-id>: <reason>`.
- It never echoes the command text, so secrets in a blocked command are not
  reflected back.
- It only inspects `command`, `cmd`, `line`, `script`, and `argv` fields.

## 1. Exactly what it blocks

| rule id | matched shape |
|---|---|
| `hc-lifecycle` | `hc stop` or `hc restart` |
| `herdr-lifecycle` | `herdr` / `herdr-core` with `stop`, `kill`, `restart`, `shutdown` |
| `kill-hc` | `taskkill`, `Stop-Process`, `kill`, `pkill` targeting `hc`, `herdr`, `herdr-core` |
| `stop-service` | `Stop-Service`, `sc stop`, `net stop` targeting `herdr` or `hc` |
| `root-rm` | `rm -rf /` (with `/` as the final target) |
| `format-volume` | `format X:` |
| `diskpart` | any `diskpart` invocation |
| `shutdown` | `shutdown`, `Restart-Computer`, `Stop-Computer` |
| `jcode-state-wipe` | `Remove-Item` with `-Recurse`/`-Force` against `.jcode/state` |

That is the whole list. In particular the guard does **not** block ordinary
file deletes, `git push --force`, `git reset --hard`, package installs, config
edits, `hx fleet kill <terminal>`, or payments. Those remain your
responsibility under the rules in section 2.

## 2. Rules that still apply when the guard is off or does not match

The guard is a last line, not the policy. Always:

| class | rule |
|---|---|
| destructive git | inspect before `reset --hard`, `clean -fdx`, `branch -D`, force-push; never discard work you did not make |
| destructive fs | never recursive-delete a non-scratch path; quarantine to `E:\koosh\Agents\scratch\quarantine\<date>\` instead |
| protected config | never edit `~/.jcode/config.toml`, any `mcp.json`, credentials, or `.ssh` |
| secrets | never print, commit, or paste keys or tokens; redact as `***` |
| network installs | no `curl \| sh`, no global package installs without operator approval |
| irreversible external effects | sending mail/messages, payments, deleting a database or bucket: operator approval first |
| scope | edit only paths you own; hand cross-owner changes to the owner |
| bulky writes | apply `placement-policy`; state size and target before anything over 5 GB |
| lifecycle | `hc stop/restart`, `herdr` lifecycle, host shutdown and disk operations are operator-only |

`hx fleet kill` kills a *terminal*, not the hc core, so it is not a forbidden
lifecycle command. Do not confuse the two.

## 3. Reaction protocol

1. **Stop.** Do not retry the same call, and do not rephrase it to slip past the
   pattern. Retrying a blocked action is how a guard becomes an incident.
2. **Read the rule id.** It names the exact reason (the stderr line contains
   `<rule-id>: <reason>`).
3. **Choose the safe path:**
   - `hc-lifecycle`, `herdr-lifecycle`, `kill-hc`, `stop-service`: this is
     operator-only. Do not restart hc to "fix" a connection; run `hx doctor`,
     report the transport failure, and continue read-only.
   - `shutdown`: never. Report the blocker.
   - `format-volume`, `diskpart`: never from an agent. Report the blocker.
   - `root-rm`: use a specific path under a declared scratch root, or do not
     delete.
   - `jcode-state-wipe`: the hook ledger is not agent-writable this way. Move a
     copy to scratch if you need to inspect or archive it.
4. **Record** the block and your substitute so false positives are visible:
   append a line to `.hx/handoff/<session-id>.json` or note it in the handoff.
5. **Escalate** only if no safe substitute exists. State the blocked action,
   the rule id, and the single decision you need.

Never ask to disable the guard; the answer is no. Never route around it with
`cmd /c`, `sudo`, base64/`eval`, or a different harness.

## 4. False positives

The patterns are regex-based and intentionally narrow; a legitimate read-only
command can still match (for example a `git log` message containing the word
`shutdown`). Do not weaken or bypass the guard from the command line. Report the
exact tool input and rule id to the operator, and continue with another safe
action. A false positive is a policy bug in `hooks/`, not a permission.

## 5. Enabling (operator side, reference only)

Enabling is a config decision the operator makes by adding a `pre_tool` entry
that runs `hooks/guard/pre-tool-guard.ps1` with PowerShell. This skill never
enables, disables, or edits the hook. `hooks/state/*` observers are separate and
non-blocking; `JCODE_HOOKS_DISABLED=1` makes them no-ops for nested runs.

## 6. Never

- Never bypass with `--no-verify`, `-Force`, `sudo`, shell wrapping, encoded
  payloads, or a different harness.
- Never delete or rewrite a blocked target to "make room".
- Never print or commit a secret to prove it was blocked.
- Never modify `~/.jcode/config.toml` or any `mcp.json` to turn the guard off.
