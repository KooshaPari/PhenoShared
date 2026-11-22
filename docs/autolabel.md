# hx fleet autolabel

Gives unnamed hc terminals a `name` label. Dry run unless `--apply` is passed.

Reads per terminal (`terminal.list {all:false}`): `--resume <session_id>` from
`foreground.argv`, then `argv`, then `title`; then `custom_title` for that
session from `~/.kcode/session-metadata-v1.sqlite3` (read-only URI via
`python -c`, never written); else the `title` with a leading glyph and trailing
` · +N -M · work ~1m` segments stripped; else the session id's animal segment.

Writes, only with `--apply`: `terminal.label {terminal, labels}` with existing
labels merged plus `name` and `session`. Existing names are kept unless
`--force`; a rerun with nothing to change issues zero calls.

Flags: `--dry-run` (default), `--apply`, `--force`, `--only <address>`, `--json`.
Audit: one JSONL line per change in `~/.kcode/state/autolabel.jsonl`.
Reverse: rerun with the old names, or `hx fleet label <address> name= session=`.
