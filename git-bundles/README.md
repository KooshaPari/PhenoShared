# Git bundles and bare-repo tarballs

`Sidekick-rb.git.tar.gz` and `Tasken-rb.git.tar.gz` are tarballs of the repaired
bare repositories, including their `shallow` boundary file.

They are here as a second, independent copy. The **primary** copy is the
dedicated repository:

- https://github.com/KooshaPari/Sidekick-rb-archive-20261108
- https://github.com/KooshaPari/Tasken-rb-archive-20261108

Those repositories were rebuilt with `git fast-export --full-tree` and
`git fast-import`, which severs the unrecoverable shallow-boundary parent link.
The rebuild changed commit SHAs but preserved every tree exactly, including the
work branches `pr-work` and `pr-99-work`. See
`../forensics/shallow-rebuild-20261108.md` for the method and the old -> new SHA map.

## There is deliberately no `.bundle` file here

An earlier version of this archive carried `Sidekick-rb.bundle` and
`Tasken-rb.bundle`. Both passed `git bundle verify` and both **failed
`git clone` with exit 128**. The bundle format carries no shallow boundary, so
a bundle of a shallow repo is not restorable. A bundle that does not clone is
worse than no bundle, because it looks like a working artifact.

The same defect applies to the twelve bundles in
`https://github.com/KooshaPari/work-archive-20251105`. They are retained there
for provenance, but they are not restorable either. See
`../forensics/bundle-recovery-verdict.md`.

## Restoring a tarball

```bash
tar -xzf Sidekick-rb.git.tar.gz
git clone Sidekick-rb.git Sidekick-rb
```
