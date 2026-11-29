# Legacy preservation: retired herdr (herdr-legacy) migration inputs

Storage of record for inputs from the retired **legacy Herdr** product line, the post-retirement
removal evidence, and the research corpus gathered before the retirement.

**repository visibility: PRIVATE (KooshaPari/herdr-fleet); infrastructure identifiers committed unredacted by decision**

## Why this directory exists

Legacy Herdr was retired by operator directive on 2026-11-26 (see
`hosts/desk/legacy-migration-input/OPERATOR-DIRECTIVE-legacy-herdr-retired.md`). The directive
ordered legacy herdr removed from every device. Once removed, the migration inputs that
described the old fleet configuration would have existed only on machines that the operator
deletes files from without ceremony, and on scratch that is volatile by definition.

This directory is the durable answer to that. It holds the evidence that would otherwise be
unrecoverable, with per-file SHA-256 for every artifact so that integrity is checkable by a
future reader rather than merely asserted.

## Layout

| Path | What it is | Size | Storage |
| --- | --- | --- | --- |
| `desk/residue-tree/` | Byte-exact capture of the post-retirement Temp residue tree, 160 text files | 130,305 bytes | plain git blobs |
| `desk/residue-tree/README.md` | Per-file hash table and the manifest reference | text | plain git blob |
| `mac/archives/mac-legacy-herdr-config-20261126.tar.gz` | Mac legacy herdr config tree | 44,098,146 bytes | **not committed** (see below) |
| `nixos/archives/nixos-legacy-herdr-20261126.tar.gz` | NixOS legacy herdr config tree | 11,727,199 bytes | **not committed** (see below) |
| `research/herdr-research.bundle` | `herdr-research` corpus: 2 commits of research notes, full history | 282,668 bytes | **not committed** (see below) |
| `research/README.md` | The preservation verdict for `herdr-research` and its reasoning | text | plain git blob |
| `ARCHIVES.md` | Archive manifest with SHA-256 and member listings | text | plain git blob |

The removal evidence, the operator directive and the scheduled-task backup XMLs live under
`hosts/desk/legacy-migration-input/`; see that directory's own `README.md`.

## What is deliberately NOT here

| Artifact | Size | Why it is absent |
| --- | --- | --- |
| `C:\Users\koosh\.herdr` (removed 0.9.5 install) | 29,142,134 bytes | Explicit coordinator instruction: the payload is never committed. Manifest and tombstone text only. |
| `herdr-validator.exe` (residue tree) | 812,032 bytes | Explicit coordinator instruction: manifest entry and hash only, never the binary. |
| `herdr-lifecycle\server-hidden.vbs` (0.9.5 rewrite) | 159 bytes | The 159-byte file IS preserved, as text, inside the removal tombstone with its full hex. |

Every excluded artifact still has its exact SHA-256 recorded, so its absence is a decision that
is checkable rather than a gap.

## Why the tarballs and bundle are not committed

The two migration archives and the research bundle are **NOT committed to this repository**, as
plain blobs or as Git LFS objects. Policy forbids committing binary payloads, and they are not
text-only: the Mac archive contains third-party Mach-O executables (esbuild, rollup,
`fsevents.node`), the NixOS archive contains a real Windows PE (`herdr-annotate.exe`), and the
research bundle is a git packfile. Their SHA-256 values and complete member listings are recorded
in `ARCHIVES.md`, which is the durable inventory of record. The archive payloads remain on the
`E:` (`Data`) volume under `legacy/mac/archives/`, `legacy/nixos/archives/` and
`legacy/research/` and are re-derivable. There is nothing to `git lfs pull`; `git lfs ls-files`
reports nothing for these paths.

## Byte-exactness

`desk/residue-tree/` is a byte-exact capture. 9 of its files contain CRLF line endings and
several are `.toml`, so `.gitattributes` carries an explicit
`legacy/desk/residue-tree/** -text` rule. Without it, the repository-wide `*.toml text eol=lf`
rule would silently rewrite those files on commit and break the captured bytes. The per-file
hash table in `desk/residue-tree/README.md` lets any reader confirm the bytes independently.
