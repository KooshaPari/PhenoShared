# hx fleet autolabel

Gives unnamed hc terminals a `name` label. Dry run unless `--apply` is passed.

Reads per terminal (`terminal.list {all:false}`): `--resume <session_id>` from
`foreground.argv`, then `argv`, then `title`. A name is chosen in this order:

1. `custom_title` for the session from `~/.kcode/session-metadata-v1.sqlite3`
   (read-only URI via `python -c`, never written)
2. the session id's animal segment in its repo context
   (`session_calf_...` in `Projects / Sloppa` -> `calf · Sloppa`)
3. the cleaned `title`, only if it passes the gate; otherwise the terminal is
   left unnamed.

## Gate

Rejected: `pwsh`, `powershell`, `cmd`, `bash`, `sh`, `shell`, `jcode`,
`jcode:client`, `kcode`, `node`, `python`, `agent`, `client`, `terminal`,
`sc`, plus the bare process titles `report`, `diagnose`, `build`; anything
under 3 characters, purely numeric, or without a letter. Matching is
case-insensitive and `.exe` does not smuggle a generic token through.

## Shape

- `jcode:c:<x>` (repeated prefixes included) collapses to `<x>`.
- Emoji, leading glyphs and the trailing ` · +N -M · work ~Xm` tail are stripped.
- Names truncate to 26 characters on a word boundary, never mid-word, and end
  without punctuation.
- Two terminals that resolve to the same name both get ` · <address>`, so a
  rerun reports them `unchanged`.

## Writes

Only with `--apply`: `terminal.label {terminal, labels}` with existing labels
merged plus `name` and `session`. Existing names are kept unless `--force`; a
rerun with nothing to change issues zero calls.

## Revert

`--revert` removes only names this tool recorded as autolabel-set in
`~/.kcode/state/autolabel.jsonl`. The latest successful record per address
decides ownership; a name a human changed since is left alone (`skip-renamed`),
and a name already gone is `skip-missing`. Removal is `name: ""`, which keeps
every other label. Reverting writes by default; add `--dry-run` to preview it.
A revert record is appended so a second `--revert` is a no-op.

## If-missing (periodic refresh)

`--if-missing` only names terminals that have no name yet. It never overwrites a
name, is incompatible with `--force`, and re-reads each terminal immediately
before writing so a name that appears mid-run is left alone. `--quiet` suppresses
per-terminal lines (the summary still prints). Use it for the scheduled refresh
described in [autolabel-schedule.md](autolabel-schedule.md).

Flags: `--dry-run` (default), `--apply`, `--revert`, `--if-missing`, `--force`,
`--only <address>`, `--quiet`, `--json`.
Audit: one JSONL line per change in `~/.kcode/state/autolabel.jsonl`.
