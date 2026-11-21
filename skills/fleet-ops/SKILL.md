---
name: fleet-ops
description: >-
  Run and supervise parallel coding agents as hc terminals through `hx fleet`:
  spawn, read, wait, steer, label and stop panes without idle stalls.
when-to-use: >-
  Use when more than one agent or long command should run at once, when a
  parallel pane looks stuck, or when a fleet task must be waited on, steered,
  renamed or killed.
---

# fleet-ops

`hx` is a thin client over the hc (herdr-core) JSON-RPC API. Every agent lives
in a terminal hc owns; `hx fleet` is the typed accessor. Heed hc's rule: read a
pane before you judge it.

## 0. Preconditions (always first)

```sh
hx doctor                 # harness, hc binary, transport, server, session
hx status                 # compact table: address, state, age, status, labels
hx fleet ls --json        # machine-readable; use for scripts
```

- `hx doctor` exits 0 even when degraded. Read the checks, not the exit code.
- If transport says `none`, stop: fix hc discovery before spawning. Common fix
  is running inside a pane (hc sets `HC_TERMINAL_SOCKET` and `HC_TERMINAL_ID`)
  or exporting `HERDR_CORE_SOCKET` / `HC_SOCKET`.
- Exit codes: 0 ok, 1 runtime/transport error, 2 usage. `hc unavailable` lists
  every transport candidate it tried.

## 1. Spawn

The verified verbs in this build are `ls spawn get read send keys wait kill
rm label`. `spawn` is a thin wrapper over `terminal.run`; the result contains
the `address` (`t7` style) that every other command takes.

```sh
hx fleet spawn --name myrepo:impl-auth \
  --label repo=myrepo --label role=impl --label branch=feat-auth \
  --cwd 'E:\koosh\CodeProjects\myrepo' --no-parent --keep \
  -- codex --model gpt-6-luna exec 'TASK TEXT'
```

Flags come first; everything after `--` is the program and its arguments, so
`--json` must be given before `--`. Use `--line "<shell command>"` instead of
`-- argv...` when a shell line is more natural. `--wait` blocks for the first
turn. `hx fleet rm <address>` deletes a finished terminal; `kill` only ends
its program.

For anything the wrapper does not cover, call `terminal.run` directly. The
result contains the same `address`:

```sh
hx rpc terminal.run '{
  "argv": ["codex", "--model", "gpt-6-luna", "exec", "TASK TEXT"],
  "cwd": "E:\\koosh\\CodeProjects\\myrepo",
  "name": "myrepo:impl-auth",
  "labels": {"repo": "myrepo", "role": "impl", "branch": "feat-auth"},
  "keep": true
}'
```

Rules for a spawnable pane:

1. One terminal per unit of work. Never two agents in one pane.
2. Always set `name` and labels (`repo`, `role`, `branch`). Unlabelled panes
   are unattributable ten minutes later.
3. `cwd` is an absolute path. It is the agent's world, so it must already be
   the worktree (see `worktree-hygiene`).
4. `keep: true` lets a lost program be replaced by a shell in place instead of
   the terminal dying; omit it for fire-and-forget commands.
5. Capture the returned `address` in your notes/ledger immediately.

`hx fleet help` prints the surface your binary actually has; prefer the typed
verbs and never guess flags.

## 2. Read (before every decision)

```sh
hx fleet read t7                    # current screen, plain text
hx fleet read t7 --lines 120        # screen plus 120 lines of scrollback
hx fleet get t7 --json              # state, foreground, cwd, exit_code, labels
hx fleet ls --json                  # all panes: state, turn, status.state
```

`--lines N` adds N lines of history *above* the screen; it is not a tail
length. Omit it to read exactly what the pane shows now.

`terminal.get` is cheap and is the truth for "is it alive, what is it running,
did it exit". Use `read` for content, `get` for state.

## 3. Wait without stalling

`wait` blocks until the program stops working, so it is the only correct sleep
in a fleet.

```sh
hx fleet wait t7 --timeout 300       # ends on idle, exit, timeout or blocked
hx fleet wait t7 --timeout 300 --json
```

Output: `<t7> ended (exit: 0, turn 4)` or `<t7> still running (timeout, turn 4)`.
A timeout is a check-in, not a failure: read the pane, then wait again with a
fresh timeout. Never `sleep` in a loop without reading; that is how fleets burn
an hour on a pane that asked a question 40 minutes ago.

For many panes:

```sh
hx watch --json                      # stream every event, one JSON line each
hx watch t7 --json                   # one terminal only
```

`hx watch` prints a header on stderr ("watching N terminal(s) from seq M") and
one event per line on stdout, so `hx watch --json | jq .params.type` works.
Filter with `--label repo=myrepo`. Ctrl-C unsubscribes and exits 0.

Wait discipline:

- Wait on the pane that must finish, not on the whole fleet.
- Give long builds a large timeout (600-1800 s) rather than 30 polls of 60 s.
- If `status.state` is `blocked` or `permission`, waiting will never finish.
  Read the tail and answer the question.

## 4. Steer

```sh
hx fleet send t7 "continue with the second test" --wait --timeout 900
hx fleet keys t7 Enter                        # accept a prompt
hx fleet keys t7 C-c                          # interrupt
hx fleet keys t7 Escape
hx fleet label t7 role=review reviewer=koosh   # relabel in place
```

`send` returns the turn the text went in; `--wait` adds the `WaitResult` for
that turn. `--force` bypasses hc's guard (use only when you have read the pane
and know the prompt is already accepted). `send` does not append a newline
unless your text ends with one, so send text first and press `Enter` with
`hx fleet keys` when the program needs a separate confirmation.

Steering protocol:

1. Read the screen plus ~80 lines of scrollback.
2. Restate the exact goal, the last known state, and the next single action.
3. Send once. Do not send the same instruction to a pane that is working.
4. `--wait` and read again.

## 5. Stop

```sh
hx fleet get t7 --json          # confirm address, state, foreground
hx fleet kill t7                # ends the program
hx fleet rm t7                  # deletes the finished terminal (needed to clean up)
```

Triage order for a stuck pane (cheapest first):

| symptom | check | action |
|---|---|---|
| `status.state=blocked`, `status.kind=permission` | `hx fleet read t7 --lines 60` | answer the prompt (`send`/`keys`) |
| `status.state=blocked`, `status.kind=question` | read the screen | answer, or `keys C-c` to abort |
| `working` for a long time, no output change | `hx fleet get t7` twice, `hx fleet read` | wait once more with a big timeout |
| `working`, CPU idle, no new turn | read; check for a shell prompt | `hx rpc terminal.interrupt '{"terminal":"t7"}'` |
| wedged TUI, keys ignored | read | `hx fleet kill t7`, respawn in a fresh worktree |
| pane gone (`not_found`) | `hx fleet ls --all` | treat as ended; inspect exit via ledger, do not reuse the address |

Never kill a pane you did not label and read. Never reuse an address after
`kill`; addresses are not recycled to you.

## 6. Reporting

For each pane record: address, name, labels, cwd/worktree, branch, spawn argv
model, last turn, exit code. Write it into the handoff record (see
`session-handoff`) or the hook ledger so a successor does not have to guess
which `t7` was which.
