# Hermes hook adapter — staged, no supported host on this desk

Status: **adapter complete; deliberately not wired.** Hermes is invoked on this desk via
`C:\Users\koosh\bin\hermes.cmd`, which runs `/root/.local/bin/hermes` inside the WSL
distro `FedoraLinux-Desk`. WSL is **deprecated by operator policy** (NixOS is meant to
absorb it), so wiring a hook into WSL would put new work on a surface that is being
retired. That is a scope decision, not a technical blocker.

The remaining option is a non-WSL Linux host. `nixos` is registered in hc but returned
`no answer within 20 s` when probed, so it could not be checked or used either.

Consequence: Hermes sessions on this desk do **not** appear in the shared ledger, and
that is acceptable while WSL is on its way out. Keep this adapter for the host that
replaces it.

## What Hermes actually provides (verified from `hermes --help` / `hermes hooks --help`)

- `hermes hooks {list,test,revoke,remove,doctor}` — shell-script hooks declared in
  `~/.hermes/config.yaml`, with a matcher and per-hook timeout.
- A **first-use consent allowlist** at `~/.hermes/shell-hooks-allowlist.json`. Hooks that
  have not been accepted do not run, and there is no loud failure — the ledger simply
  stays empty. Accept with one of:
  - `hermes --accept-hooks` on a run,
  - `HERMES_ACCEPT_HOOKS=1`,
  - `hooks_auto_accept: true` in `config.yaml`.
- `hermes hooks doctor` checks exec bit, allowlist, mtime drift, JSON validity and timing.
- `hermes hooks test <event>` fires configured hooks against a synthetic payload, which is
  the cheapest way to prove the adapter without starting a session.

## The adapter

`hermes-state.sh` (POSIX sh, because Hermes is the WSL-side harness) reads the JSON
payload on stdin and appends one record to the same ledger the Jcode, Codex and OpenCode
adapters write:

```
C:\Users\koosh\.jcode\state\agent-ledger.jsonl   (= /mnt/c/... from inside WSL)
```

Fields match the shared schema: `ts, event, harness ("hermes"), session_id,
session_id_source, hc_terminal_id, cwd, model, status, tool, tokens, resume`. It also
writes `state/current/<session>.json` so the pane state is readable without hc.
It exits 0 unconditionally; a hook must never break a session.

## Remaining steps, once a supported Linux host exists

These are the same steps whether the host is NixOS, a future replacement VM, or a
container — nothing here depends on WSL specifically.

```sh
# 1. copy the adapter in
install -m 755 hermes-state.sh /root/.hermes/hooks/hermes-state.sh

# 2. declare it in /root/.hermes/config.yaml
#    hooks:
#      session_start:
#        - matcher: ".*"
#          command: /root/.hermes/hooks/hermes-state.sh session_start
#          timeout: 5
#      turn_end:
#        - matcher: ".*"
#          command: /root/.hermes/hooks/hermes-state.sh turn_end
#          timeout: 5

# 3. accept the hook, then prove it
hermes hooks doctor
hermes hooks test session_start
tail -n 3 /mnt/c/Users/koosh/.jcode/state/agent-ledger.jsonl   # expect harness=hermes
```

Do not consider Hermes done until that last `tail` shows a `"harness":"hermes"` line.
