# Round-2 resume checkpoint, 2026-11-25

## Adoption state

The five round-2 scripts named in the resume request were already tracked and committed before this
resume. No uncommitted script content from the stopped workers remained in the worktree:

- `pipeline/round2_hash_2026_11_25.py`
- `pipeline/round2_probe_2026_11_25.py`
- `pipeline/round2_probe_dihedral_2026_11_25.py`
- `pipeline/round2_recheck_shipped_2026_11_25.py`
- `pipeline/round2_verify_2026_11_25.py`

HEAD at adoption: `cc726b8` (`Round 2: spot-check the shipped renders with the same harness`).
Remote: `origin https://github.com/KooshaPari/cs2-decimation-proof.git`, branch `master`.

## First re-check performed

Command:

```cmd
C:\Users\koosh\AppData\Local\Programs\Python\Python311\python.exe pipeline\round2_verify_2026_11_25.py
```

Result: exit 0. Every re-rendered HIGH view matched both the archived HIGH and the
pre-fix baseline HIGH with IoU `1.000000`, PSNR `99.00`, and max pixel difference `0` on all four
views. The 34front HIGH luma measured `0.2407`, matching the archived metrics. Count cross-check
over all round-2 manifest entries was `True`. Regenerated `logs/round2_verify.txt` and
`out/t72b/round2/verify_round2.json` hashed to the same blobs already committed in `b68a459`, so
this step produced no new diff.

C: free space measured 567,805,255,680 bytes (above the 500,000,000,000-byte policy threshold);
E: is the `Data` volume with 3,260,204,597,248 bytes free. This work remains under
`E:\koosh\Agents\scratch\cs2-decimation-proof`.
