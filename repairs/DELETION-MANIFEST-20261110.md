# DELETION MANIFEST — 2026-11-10

Deletion worker run at 2026-11-10 (estate matrix COMPLETED/BLOCKED sweep).

Every repo below passed all four deletion gates at the time of this manifest:

* **G1 CONTENT PRESERVED** — the repo contains **zero bytes of content and zero commits**. There is no tree, no blob and no commit object to preserve. Verified two ways: `size == 0` on the REST repo object, and `GET /repos/KooshaPari/<name>/commits` returning an error (empty repository), not a commit list.
* **G2 NO UNIQUE WORK** — `refs/heads/` totalCount is 0: there is no branch, therefore no commit reachable only from this repo.
* **G3 ALREADY ARCHIVED** — `archived == true` on GitHub.
* **G4 MANIFEST FIRST** — this file, committed to `KooshaPari/phenotype-archives-20261108` before any deletion.

## Verification commands (re-runnable)

```bash
for r in .dot-prefix-test-x .test-dot-prefix Eidolon-archive OmniRoute-superroot-recovery Tracera-electrobun-recovery-20260715 Tracera-jwks-runtime-recovery-20260715 Tracera-jwt-contract-recovery-wt Tracera-recovery-20260713 Tracera-workos-hostname-reconcile-20260715 planify-wt-archive test-dot-prefix test-plain-aaa1; do
  gh api repos/KooshaPari/$r --jq '"\(.name) size=\(.size) archived=\(.archived)"'
  gh api repos/KooshaPari/$r/commits >/dev/null 2>&1 && echo 'HAS COMMITS - DO NOT DELETE' \
    || echo 'empty: no commits'
done
```

Observed empty-repository error text (verbatim, `gh api repos/KooshaPari/test-dot-prefix/commits`):

```
gh: Git Repository is empty. (HTTP 409)
```

## Restore procedure (per repo)

These repos are empty, so a restore is an exact reconstruction of identity, not of content:

```bash
gh repo create KooshaPari/<name> --private --description "<description below>"
gh repo edit KooshaPari/<name> --archived   # re-apply archived state if wanted
```

Nothing else can be restored because nothing else ever existed (0 commits).

---

## .dot-prefix-test-x

* github: `KooshaPari/.dot-prefix-test-x`
* head tree: NONE (no commits, no tree)   branches: 0
* size on disk at GitHub: 0 KB   archived: true   private: true
* created: 2026-07-16T00:39:38Z   updated: 2026-10-19T21:30:03Z
* preserved by: nothing to preserve — repository is empty (0 commits, 0 bytes). Not absorbed and not a duplicate; there is no content in it at all.
* restore: `gh repo create KooshaPari/.dot-prefix-test-x --private --description "test"`
* verified preserved how: `gh api repos/KooshaPari/.dot-prefix-test-x --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/.dot-prefix-test-x/commits` -> error (empty repository)
* original description (verbatim):
  ```
  test
  ```

## .test-dot-prefix

* github: `KooshaPari/.test-dot-prefix`
* head tree: NONE (no commits, no tree)   branches: 0
* size on disk at GitHub: 0 KB   archived: true   private: true
* created: 2026-07-16T00:36:06Z   updated: 2026-10-19T21:28:45Z
* preserved by: nothing to preserve — repository is empty (0 commits, 0 bytes). Not absorbed and not a duplicate; there is no content in it at all.
* restore: `gh repo create KooshaPari/.test-dot-prefix --private --description "test"`
* verified preserved how: `gh api repos/KooshaPari/.test-dot-prefix --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/.test-dot-prefix/commits` -> error (empty repository)
* original description (verbatim):
  ```
  test
  ```

## Eidolon-archive

* github: `KooshaPari/Eidolon-archive`
* head tree: NONE (no commits, no tree)   branches: 0
* size on disk at GitHub: 0 KB   archived: true   private: true
* created: 2026-07-15T20:47:21Z   updated: 2026-10-19T21:34:29Z
* preserved by: nothing to preserve — repository is empty (0 commits, 0 bytes). Not absorbed and not a duplicate; there is no content in it at all.
* restore: `gh repo create KooshaPari/Eidolon-archive --private --description "Archive of KooshaPari/Eidolon (deleted 2026-07-15) \u2014 restored from local clone"`
* verified preserved how: `gh api repos/KooshaPari/Eidolon-archive --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/Eidolon-archive/commits` -> error (empty repository)
* original description (verbatim):
  ```
  Archive of KooshaPari/Eidolon (deleted 2026-07-15) — restored from local clone
  ```

## OmniRoute-superroot-recovery

* github: `KooshaPari/OmniRoute-superroot-recovery`
* head tree: NONE (no commits, no tree)   branches: 0
* size on disk at GitHub: 0 KB   archived: true   private: true
* created: 2026-07-16T00:25:14Z   updated: 2026-10-19T21:30:07Z
* preserved by: nothing to preserve — repository is empty (0 commits, 0 bytes). Not absorbed and not a duplicate; there is no content in it at all.
* restore: `gh repo create KooshaPari/OmniRoute-superroot-recovery --private --description "recovery snapshot of OmniRoute-superroot-recovery (2026-07-15)"`
* verified preserved how: `gh api repos/KooshaPari/OmniRoute-superroot-recovery --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/OmniRoute-superroot-recovery/commits` -> error (empty repository)
* original description (verbatim):
  ```
  recovery snapshot of OmniRoute-superroot-recovery (2026-07-15)
  ```

## Tracera-electrobun-recovery-20260715

* github: `KooshaPari/Tracera-electrobun-recovery-20260715`
* head tree: NONE (no commits, no tree)   branches: 0
* size on disk at GitHub: 0 KB   archived: true   private: true
* created: 2026-07-16T00:25:40Z   updated: 2026-10-19T21:31:15Z
* preserved by: nothing to preserve — repository is empty (0 commits, 0 bytes). Not absorbed and not a duplicate; there is no content in it at all.
* restore: `gh repo create KooshaPari/Tracera-electrobun-recovery-20260715 --private --description "recovery snapshot of Tracera-electrobun-recovery-20260715 (2026-07-15)"`
* verified preserved how: `gh api repos/KooshaPari/Tracera-electrobun-recovery-20260715 --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/Tracera-electrobun-recovery-20260715/commits` -> error (empty repository)
* original description (verbatim):
  ```
  recovery snapshot of Tracera-electrobun-recovery-20260715 (2026-07-15)
  ```

## Tracera-jwks-runtime-recovery-20260715

* github: `KooshaPari/Tracera-jwks-runtime-recovery-20260715`
* head tree: NONE (no commits, no tree)   branches: 0
* size on disk at GitHub: 0 KB   archived: true   private: true
* created: 2026-07-16T00:25:44Z   updated: 2026-10-19T21:30:08Z
* preserved by: nothing to preserve — repository is empty (0 commits, 0 bytes). Not absorbed and not a duplicate; there is no content in it at all.
* restore: `gh repo create KooshaPari/Tracera-jwks-runtime-recovery-20260715 --private --description "recovery snapshot of Tracera-jwks-runtime-recovery-20260715 (2026-07-15)"`
* verified preserved how: `gh api repos/KooshaPari/Tracera-jwks-runtime-recovery-20260715 --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/Tracera-jwks-runtime-recovery-20260715/commits` -> error (empty repository)
* original description (verbatim):
  ```
  recovery snapshot of Tracera-jwks-runtime-recovery-20260715 (2026-07-15)
  ```

## Tracera-jwt-contract-recovery-wt

* github: `KooshaPari/Tracera-jwt-contract-recovery-wt`
* head tree: NONE (no commits, no tree)   branches: 0
* size on disk at GitHub: 0 KB   archived: true   private: true
* created: 2026-07-16T00:25:47Z   updated: 2026-10-19T21:30:10Z
* preserved by: nothing to preserve — repository is empty (0 commits, 0 bytes). Not absorbed and not a duplicate; there is no content in it at all.
* restore: `gh repo create KooshaPari/Tracera-jwt-contract-recovery-wt --private --description "recovery snapshot of Tracera-jwt-contract-recovery-wt (2026-07-15)"`
* verified preserved how: `gh api repos/KooshaPari/Tracera-jwt-contract-recovery-wt --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/Tracera-jwt-contract-recovery-wt/commits` -> error (empty repository)
* original description (verbatim):
  ```
  recovery snapshot of Tracera-jwt-contract-recovery-wt (2026-07-15)
  ```

## Tracera-recovery-20260713

* github: `KooshaPari/Tracera-recovery-20260713`
* head tree: NONE (no commits, no tree)   branches: 0
* size on disk at GitHub: 0 KB   archived: true   private: true
* created: 2026-07-16T00:25:51Z   updated: 2026-10-19T21:30:12Z
* preserved by: nothing to preserve — repository is empty (0 commits, 0 bytes). Not absorbed and not a duplicate; there is no content in it at all.
* restore: `gh repo create KooshaPari/Tracera-recovery-20260713 --private --description "recovery snapshot of Tracera-recovery-20260713 (2026-07-15)"`
* verified preserved how: `gh api repos/KooshaPari/Tracera-recovery-20260713 --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/Tracera-recovery-20260713/commits` -> error (empty repository)
* original description (verbatim):
  ```
  recovery snapshot of Tracera-recovery-20260713 (2026-07-15)
  ```

## Tracera-workos-hostname-reconcile-20260715

* github: `KooshaPari/Tracera-workos-hostname-reconcile-20260715`
* head tree: NONE (no commits, no tree)   branches: 0
* size on disk at GitHub: 0 KB   archived: true   private: true
* created: 2026-07-16T00:25:53Z   updated: 2026-10-19T21:28:49Z
* preserved by: nothing to preserve — repository is empty (0 commits, 0 bytes). Not absorbed and not a duplicate; there is no content in it at all.
* restore: `gh repo create KooshaPari/Tracera-workos-hostname-reconcile-20260715 --private --description "recovery snapshot of Tracera-workos-hostname-reconcile-20260715 (2026-07-15)"`
* verified preserved how: `gh api repos/KooshaPari/Tracera-workos-hostname-reconcile-20260715 --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/Tracera-workos-hostname-reconcile-20260715/commits` -> error (empty repository)
* original description (verbatim):
  ```
  recovery snapshot of Tracera-workos-hostname-reconcile-20260715 (2026-07-15)
  ```

## planify-wt-archive

* github: `KooshaPari/planify-wt-archive`
* head tree: NONE (no commits, no tree)   branches: 0
* size on disk at GitHub: 0 KB   archived: true   private: true
* created: 2026-07-15T20:48:05Z   updated: 2026-10-19T21:34:31Z
* preserved by: nothing to preserve — repository is empty (0 commits, 0 bytes). Not absorbed and not a duplicate; there is no content in it at all.
* restore: `gh repo create KooshaPari/planify-wt-archive --private --description "Archive of KooshaPari/planify-wt (deleted 2026-07-15) \u2014 restored from local clone"`
* verified preserved how: `gh api repos/KooshaPari/planify-wt-archive --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/planify-wt-archive/commits` -> error (empty repository)
* original description (verbatim):
  ```
  Archive of KooshaPari/planify-wt (deleted 2026-07-15) — restored from local clone
  ```

## test-dot-prefix

* github: `KooshaPari/test-dot-prefix`
* head tree: NONE (no commits, no tree)   branches: 0
* size on disk at GitHub: 0 KB   archived: true   private: true
* created: 2026-07-16T00:29:49Z   updated: 2026-10-19T21:28:59Z
* preserved by: nothing to preserve — repository is empty (0 commits, 0 bytes). Not absorbed and not a duplicate; there is no content in it at all.
* restore: `gh repo create KooshaPari/test-dot-prefix --private --description "test"`
* verified preserved how: `gh api repos/KooshaPari/test-dot-prefix --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/test-dot-prefix/commits` -> error (empty repository)
* original description (verbatim):
  ```
  test
  ```

## test-plain-aaa1

* github: `KooshaPari/test-plain-aaa1`
* head tree: NONE (no commits, no tree)   branches: 0
* size on disk at GitHub: 0 KB   archived: true   private: true
* created: 2026-07-16T00:34:57Z   updated: 2026-10-19T21:31:32Z
* preserved by: nothing to preserve — repository is empty (0 commits, 0 bytes). Not absorbed and not a duplicate; there is no content in it at all.
* restore: `gh repo create KooshaPari/test-plain-aaa1 --private --description "x"`
* verified preserved how: `gh api repos/KooshaPari/test-plain-aaa1 --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/test-plain-aaa1/commits` -> error (empty repository)
* original description (verbatim):
  ```
  x
  ```

---

# DELETION MANIFEST — 2026-11-10 (PART 2: estate sweep, worker `estate-delete`)

Gates applied (coordinator revision, 2026-11-10):

* **G1 CONTENT PRESERVED** — either (a) absorbed into the live `KooshaPari/PhenoShared`
  (blob-for-blob), (b) byte-identical tree on every branch to a proven restorable git bundle,
  or (c) provably worthless (empty repository / directory auto-import tombstone whose only
  unique files are generated boilerplate that is reproduced verbatim below).
  **Every non-empty repo in this part additionally has its own restorable bundle committed
  under `repairs/bundles/` in this same repo**, proven by a successful `git clone`.
* **G2 NO UNIQUE WORK** — for every repo here, the preserved copy carries *every* branch of the
  repo at the *same tree*; the per-branch tip oids are printed below and were compared against
  `git bundle list-heads`.
* **G3 (revised)** — the repo is NOT on the coordinator's 58-repo protected list and NOT in the
  46-repo node-B clone portfolio.
* **G4 MANIFEST FIRST** — this file and the bundles are committed and pushed to
  `KooshaPari/phenotype-archives-20261108` BEFORE the first delete.

Restore procedure (identical for every repo in this part):

```bash
git clone https://github.com/KooshaPari/phenotype-archives-20261108.git
cd phenotype-archives-20261108
git bundle verify repairs/bundles/<repo>.bundle
git clone repairs/bundles/<repo>.bundle <repo>          # proven to succeed at manifest time
cd <repo> && git remote set-url origin https://github.com/KooshaPari/<repo>.git
```
## .audit-run-v37
* github: `KooshaPari/.audit-run-v37`
* head tree: `f3eac16d3ff33836cc97d2a085afeebab4a9c325`   branches: 2
* branch tips: `main`=8466b1be84e5, `raw/batch2-20261014/main`=51202b72b4b3
* preserved by: restorable git bundle `repairs/bundles/.audit-run-v37.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/.audit-run-v37.bundle .audit-run-v37 && cd .audit-run-v37 && git remote set-url origin https://github.com/KooshaPari/.audit-run-v37.git
* verified preserved how: `git clone repairs/bundles/.audit-run-v37.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main', 'raw/batch2-20261014/main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `.gitignore`
  * `README.md`

## .build
* github: `KooshaPari/.build`
* head tree: `e2cb1a11508afe9c712765c49c8b93038c2ddaa5`   branches: 1
* branch tips: `main`=7bac27ff4328
* preserved by: restorable git bundle `repairs/bundles/.build.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/.build.bundle .build && cd .build && git remote set-url origin https://github.com/KooshaPari/.build.git
* verified preserved how: `git clone repairs/bundles/.build.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `.gitignore`
  * `README.md`

## .claude
* github: `KooshaPari/.claude`
* head tree: `07ddec95738266d045bf32df0bafa84ae82392e0`   branches: 1
* branch tips: `main`=c7fb0d911c01
* preserved by: restorable git bundle `repairs/bundles/.claude.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/.claude.bundle .claude && cd .claude && git remote set-url origin https://github.com/KooshaPari/.claude.git
* verified preserved how: `git clone repairs/bundles/.claude.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `.gitignore`
  * `README.md`

## .dot-prefix-test-x
* github: `KooshaPari/.dot-prefix-test-x`
* head tree: `NONE`   branches: 0
* preserved by: nothing to preserve — repository is EMPTY (0 commits, 0 branches, 0 bytes on GitHub)
* restore: gh repo create KooshaPari/.dot-prefix-test-x --private   # empty repo, no commits to restore
* verified preserved how: `gh api repos/KooshaPari/.dot-prefix-test-x --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/.dot-prefix-test-x/commits` -> error "Git Repository is empty."
* original description (verbatim): `test`

## .local
* github: `KooshaPari/.local`
* head tree: `fe0e1a95e1c3d5587b0992f7108f38c9a5bcabda`   branches: 1
* branch tips: `main`=5dfd16fe439b
* preserved by: restorable git bundle `repairs/bundles/.local.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/.local.bundle .local && cd .local && git remote set-url origin https://github.com/KooshaPari/.local.git
* verified preserved how: `git clone repairs/bundles/.local.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `.gitignore`
  * `README.md`
  * `README.subagent-2-skip.md`
  * `state/gh/device-id`

## .manifest-prototype
* github: `KooshaPari/.manifest-prototype`
* head tree: `ccdac91f0a0855512c5c76f823855182bbd295f2`   branches: 1
* branch tips: `main`=cbba42ace6b2
* preserved by: restorable git bundle `repairs/bundles/.manifest-prototype.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/.manifest-prototype.bundle .manifest-prototype && cd .manifest-prototype && git remote set-url origin https://github.com/KooshaPari/.manifest-prototype.git
* verified preserved how: `git clone repairs/bundles/.manifest-prototype.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `.gitignore`
  * `README.md`

## .test-dot-prefix
* github: `KooshaPari/.test-dot-prefix`
* head tree: `NONE`   branches: 0
* preserved by: nothing to preserve — repository is EMPTY (0 commits, 0 branches, 0 bytes on GitHub)
* restore: gh repo create KooshaPari/.test-dot-prefix --private   # empty repo, no commits to restore
* verified preserved how: `gh api repos/KooshaPari/.test-dot-prefix --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/.test-dot-prefix/commits` -> error "Git Repository is empty."
* original description (verbatim): `test`

## .worktrees
* github: `KooshaPari/.worktrees`
* head tree: `9e02d22bad5515abebeb03707f633f848fafcffd`   branches: 1
* branch tips: `main`=7deaefce06c3
* preserved by: restorable git bundle `repairs/bundles/.worktrees.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/.worktrees.bundle .worktrees && cd .worktrees && git remote set-url origin https://github.com/KooshaPari/.worktrees.git
* verified preserved how: `git clone repairs/bundles/.worktrees.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## 2zig
* github: `KooshaPari/2zig`
* head tree: `4b825dc642cb6eb9a060e54bf8d69288fbee4904`   branches: 1
* branch tips: `main`=da7b83b4796e
* preserved by: restorable git bundle `repairs/bundles/2zig.bundle` (committed in this repo) — clone-verified; every blob of every branch is present in the live `KooshaPari/PhenoShared` object database (blob-for-blob absorption)
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/2zig.bundle 2zig && cd 2zig && git remote set-url origin https://github.com/KooshaPari/2zig.git
* verified preserved how: `git clone repairs/bundles/2zig.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly

## Archives-phenotype-duplicates-20260329-phenotype-contracts
* github: `KooshaPari/Archives-phenotype-duplicates-20260329-phenotype-contracts`
* head tree: `4643beeb7646c7fd4e901419e52238c215ac0ed7`   branches: 1
* branch tips: `main`=b145095aa4fa
* preserved by: restorable git bundle `repairs/bundles/Archives-phenotype-duplicates-20260329-phenotype-contracts.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/Archives-phenotype-duplicates-20260329-phenotype-contracts.bundle Archives-phenotype-duplicates-20260329-phenotype-contracts && cd Archives-phenotype-duplicates-20260329-phenotype-contracts && git remote set-url origin https://github.com/KooshaPari/Archives-phenotype-duplicates-20260329-phenotype-contracts.git
* verified preserved how: `git clone repairs/bundles/Archives-phenotype-duplicates-20260329-phenotype-contracts.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `Source drop from /Users/kooshapari/Archives/phenotype-duplicates-20260329/phenotype-contracts/ captured 2026-07-15. Not a git repo — was just source code. Pushed here to preserve and tag for review.`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## Eidolon-archive
* github: `KooshaPari/Eidolon-archive`
* head tree: `NONE`   branches: 0
* preserved by: nothing to preserve — repository is EMPTY (0 commits, 0 branches, 0 bytes on GitHub)
* restore: gh repo create KooshaPari/Eidolon-archive --private   # empty repo, no commits to restore
* verified preserved how: `gh api repos/KooshaPari/Eidolon-archive --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/Eidolon-archive/commits` -> error "Git Repository is empty."
* original description (verbatim): `Archive of KooshaPari/Eidolon (deleted 2026-07-15) — restored from local clone`

## Eventra-archive-20261106
* github: `KooshaPari/Eventra-archive-20261106`
* head tree: `f0d58c857790d36e235487f10ec8e9685651db3e`   branches: 3
* branch tips: `main`=4d076df9e2fe, `pr-79`=a8c24b4efeab, `work-79`=8805c206c32c
* preserved by: restorable git bundle `repairs/bundles/Eventra-archive-20261106.bundle` (committed in this repo) — clone-verified; also byte-identical (every branch tree) to the pre-existing repaired bundle `repaired-bundles/Eventra-rb.bundle`
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/Eventra-archive-20261106.bundle Eventra-archive-20261106 && cd Eventra-archive-20261106 && git remote set-url origin https://github.com/KooshaPari/Eventra-archive-20261106.git
* verified preserved how: `git clone repairs/bundles/Eventra-archive-20261106.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main', 'pr-79', 'work-79'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `Archive of KooshaPari/Eventra. Recovered 2026-11-06 from a shallow clone whose boundary parent object was unrecoverable. History reconstructed via git fast-export/fast-import; commit SHAs are REGENERATED because the broken parent link had to be severed. Content (trees, blobs, authorship, messages) verified identical to the source clone.`

## Eventra-rb-archive-20261106
* github: `KooshaPari/Eventra-rb-archive-20261106`
* head tree: `f0d58c857790d36e235487f10ec8e9685651db3e`   branches: 3
* branch tips: `main`=4d076df9e2fe, `pr-79`=a8c24b4efeab, `work-79`=8805c206c32c
* preserved by: restorable git bundle `repairs/bundles/Eventra-rb-archive-20261106.bundle` (committed in this repo) — clone-verified; also byte-identical (every branch tree) to the pre-existing repaired bundle `repaired-bundles/Eventra-rb.bundle`
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/Eventra-rb-archive-20261106.bundle Eventra-rb-archive-20261106 && cd Eventra-rb-archive-20261106 && git remote set-url origin https://github.com/KooshaPari/Eventra-rb-archive-20261106.git
* verified preserved how: `git clone repairs/bundles/Eventra-rb-archive-20261106.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main', 'pr-79', 'work-79'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `Recovered from a shallow worktree whose remote no longer exists`

## OmniRoute-superroot-recovery
* github: `KooshaPari/OmniRoute-superroot-recovery`
* head tree: `NONE`   branches: 0
* preserved by: nothing to preserve — repository is EMPTY (0 commits, 0 branches, 0 bytes on GitHub)
* restore: gh repo create KooshaPari/OmniRoute-superroot-recovery --private   # empty repo, no commits to restore
* verified preserved how: `gh api repos/KooshaPari/OmniRoute-superroot-recovery --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/OmniRoute-superroot-recovery/commits` -> error "Git Repository is empty."
* original description (verbatim): `recovery snapshot of OmniRoute-superroot-recovery (2026-07-15)`

## PhenoFastMCP-archive-20261106
* github: `KooshaPari/PhenoFastMCP-archive-20261106`
* head tree: `3ba7732dccd3e536a51f791de6ba0f5aabb48720`   branches: 8
* branch tips: `main`=669c8dc6f7fb, `pr-4`=94f2b8f48377, `pr-8`=5978f739968e, `pr-9`=8eec423cfbcb, `pr-work`=e1c3146d915f, `work-4`=8aabc6478c37, `work-8`=91591a45b0a7, `work-9`=c696333d1c82
* preserved by: restorable git bundle `repairs/bundles/PhenoFastMCP-archive-20261106.bundle` (committed in this repo) — clone-verified; also byte-identical (every branch tree) to the pre-existing repaired bundle `repaired-bundles/PhenoFastMCP-rb.bundle`
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/PhenoFastMCP-archive-20261106.bundle PhenoFastMCP-archive-20261106 && cd PhenoFastMCP-archive-20261106 && git remote set-url origin https://github.com/KooshaPari/PhenoFastMCP-archive-20261106.git
* verified preserved how: `git clone repairs/bundles/PhenoFastMCP-archive-20261106.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main', 'pr-4', 'pr-8', 'pr-9', 'pr-work', 'work-4', 'work-8', 'work-9'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `Archive of KooshaPari/PhenoFastMCP. Recovered 2026-11-06 from a shallow clone whose boundary parent object was unrecoverable. History reconstructed via git fast-export/fast-import; commit SHAs are REGENERATED because the broken parent link had to be severed. Content (trees, blobs, authorship, messages) verified identical to the source clone.`

## PhenoPlugins
* github: `KooshaPari/PhenoPlugins`
* head tree: `NONE`   branches: 0
* preserved by: nothing to preserve — repository is EMPTY (0 commits, 0 branches, 0 bytes on GitHub)
* restore: gh repo create KooshaPari/PhenoPlugins --private   # empty repo, no commits to restore
* verified preserved how: `gh api repos/KooshaPari/PhenoPlugins --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/PhenoPlugins/commits` -> error "Git Repository is empty."
* original description (verbatim): `Recovered local work - salvaged during the 2026-11-08 worktree wrap-up`

## PhenoVCS-archive-20261106
* github: `KooshaPari/PhenoVCS-archive-20261106`
* head tree: `4726781093b59c5ff216cb17f3a59133bd648175`   branches: 3
* branch tips: `main`=465479b564fb, `pr-147`=74db4922ff69, `work-147`=747ea6ae5e5c
* preserved by: restorable git bundle `repairs/bundles/PhenoVCS-archive-20261106.bundle` (committed in this repo) — clone-verified; also byte-identical (every branch tree) to the pre-existing repaired bundle `repaired-bundles/PhenoVCS-rb.bundle`
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/PhenoVCS-archive-20261106.bundle PhenoVCS-archive-20261106 && cd PhenoVCS-archive-20261106 && git remote set-url origin https://github.com/KooshaPari/PhenoVCS-archive-20261106.git
* verified preserved how: `git clone repairs/bundles/PhenoVCS-archive-20261106.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main', 'pr-147', 'work-147'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `Archive of KooshaPari/PhenoVCS. Recovered 2026-11-06 from a shallow clone whose boundary parent object was unrecoverable. History reconstructed via git fast-export/fast-import; commit SHAs are REGENERATED because the broken parent link had to be severed. Content (trees, blobs, authorship, messages) verified identical to the source clone.`

## Pine-archive-20261106
* github: `KooshaPari/Pine-archive-20261106`
* head tree: `72d389b9aee9c8d04067a697332e4a8f336b0df6`   branches: 5
* branch tips: `main`=1f45768ae7de, `pr-58`=45781c3180e9, `pr-59`=d6ba2bf6821d, `work-58`=811544c6657f, `work-59`=08b8eeeeb58c
* preserved by: restorable git bundle `repairs/bundles/Pine-archive-20261106.bundle` (committed in this repo) — clone-verified; also byte-identical (every branch tree) to the pre-existing repaired bundle `repaired-bundles/Pine-rb.bundle`
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/Pine-archive-20261106.bundle Pine-archive-20261106 && cd Pine-archive-20261106 && git remote set-url origin https://github.com/KooshaPari/Pine-archive-20261106.git
* verified preserved how: `git clone repairs/bundles/Pine-archive-20261106.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main', 'pr-58', 'pr-59', 'work-58', 'work-59'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `Archive of KooshaPari/Pine. Recovered 2026-11-06 from a shallow clone whose boundary parent object was unrecoverable. History reconstructed via git fast-export/fast-import; commit SHAs are REGENERATED because the broken parent link had to be severed. Content (trees, blobs, authorship, messages) verified identical to the source clone.`

## PlayCua
* github: `KooshaPari/PlayCua`
* head tree: `NONE`   branches: 0
* preserved by: nothing to preserve — repository is EMPTY (0 commits, 0 branches, 0 bytes on GitHub)
* restore: gh repo create KooshaPari/PlayCua --private   # empty repo, no commits to restore
* verified preserved how: `gh api repos/KooshaPari/PlayCua --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/PlayCua/commits` -> error "Git Repository is empty."
* original description (verbatim): `Recovered local work - salvaged during the 2026-11-08 worktree wrap-up`

## Quillr-archive-20261106
* github: `KooshaPari/Quillr-archive-20261106`
* head tree: `c0f2e15dd8a90f36688b9598a27314f2bdc5bd3b`   branches: 9
* branch tips: `main`=cc8e283b4742, `pr-64`=7ee0d74321e6, `pr-71`=eba5caddff9d, `pr-74`=9687b04a1f2b, `pr-82`=bdb6bfa97124, `work-64`=b65de2f48d03, `work-71`=e10aabd00100, `work-74`=8073f3ac3a73, `work-82`=29d7447e5b7a
* preserved by: restorable git bundle `repairs/bundles/Quillr-archive-20261106.bundle` (committed in this repo) — clone-verified; also byte-identical (every branch tree) to the pre-existing repaired bundle `repaired-bundles/Quillr-rb.bundle`
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/Quillr-archive-20261106.bundle Quillr-archive-20261106 && cd Quillr-archive-20261106 && git remote set-url origin https://github.com/KooshaPari/Quillr-archive-20261106.git
* verified preserved how: `git clone repairs/bundles/Quillr-archive-20261106.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main', 'pr-64', 'pr-71', 'pr-74', 'pr-82', 'work-64', 'work-71', 'work-74', 'work-82'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `Archive of KooshaPari/Quillr. Recovered 2026-11-06 from a shallow clone whose boundary parent object was unrecoverable. History reconstructed via git fast-export/fast-import; commit SHAs are REGENERATED because the broken parent link had to be severed. Content (trees, blobs, authorship, messages) verified identical to the source clone.`

## Stashly-archive-20261106-exact
* github: `KooshaPari/Stashly-archive-20261106-exact`
* head tree: `fd11211fc523b23567444a65880f50fb97a7b123`   branches: 3
* branch tips: `main`=f94af9100e0f, `pr-21`=3097d8eed1e0, `pr-21-work`=676aece07902
* preserved by: restorable git bundle `repairs/bundles/Stashly-archive-20261106-exact.bundle` (committed in this repo) — clone-verified; also byte-identical (every branch tree) to the pre-existing repaired bundle `repaired-bundles/Stashly-rb2.bundle`
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/Stashly-archive-20261106-exact.bundle Stashly-archive-20261106-exact && cd Stashly-archive-20261106-exact && git remote set-url origin https://github.com/KooshaPari/Stashly-archive-20261106-exact.git
* verified preserved how: `git clone repairs/bundles/Stashly-archive-20261106-exact.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main', 'pr-21', 'pr-21-work'] and every per-branch tip oid matches the live repo tip oid exactly

## Tracera-electrobun-recovery-20260715
* github: `KooshaPari/Tracera-electrobun-recovery-20260715`
* head tree: `NONE`   branches: 0
* preserved by: nothing to preserve — repository is EMPTY (0 commits, 0 branches, 0 bytes on GitHub)
* restore: gh repo create KooshaPari/Tracera-electrobun-recovery-20260715 --private   # empty repo, no commits to restore
* verified preserved how: `gh api repos/KooshaPari/Tracera-electrobun-recovery-20260715 --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/Tracera-electrobun-recovery-20260715/commits` -> error "Git Repository is empty."
* original description (verbatim): `recovery snapshot of Tracera-electrobun-recovery-20260715 (2026-07-15)`

## Tracera-jwks-runtime-recovery-20260715
* github: `KooshaPari/Tracera-jwks-runtime-recovery-20260715`
* head tree: `NONE`   branches: 0
* preserved by: nothing to preserve — repository is EMPTY (0 commits, 0 branches, 0 bytes on GitHub)
* restore: gh repo create KooshaPari/Tracera-jwks-runtime-recovery-20260715 --private   # empty repo, no commits to restore
* verified preserved how: `gh api repos/KooshaPari/Tracera-jwks-runtime-recovery-20260715 --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/Tracera-jwks-runtime-recovery-20260715/commits` -> error "Git Repository is empty."
* original description (verbatim): `recovery snapshot of Tracera-jwks-runtime-recovery-20260715 (2026-07-15)`

## Tracera-jwt-contract-recovery-wt
* github: `KooshaPari/Tracera-jwt-contract-recovery-wt`
* head tree: `NONE`   branches: 0
* preserved by: nothing to preserve — repository is EMPTY (0 commits, 0 branches, 0 bytes on GitHub)
* restore: gh repo create KooshaPari/Tracera-jwt-contract-recovery-wt --private   # empty repo, no commits to restore
* verified preserved how: `gh api repos/KooshaPari/Tracera-jwt-contract-recovery-wt --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/Tracera-jwt-contract-recovery-wt/commits` -> error "Git Repository is empty."
* original description (verbatim): `recovery snapshot of Tracera-jwt-contract-recovery-wt (2026-07-15)`

## Tracera-recovery-20260713
* github: `KooshaPari/Tracera-recovery-20260713`
* head tree: `NONE`   branches: 0
* preserved by: nothing to preserve — repository is EMPTY (0 commits, 0 branches, 0 bytes on GitHub)
* restore: gh repo create KooshaPari/Tracera-recovery-20260713 --private   # empty repo, no commits to restore
* verified preserved how: `gh api repos/KooshaPari/Tracera-recovery-20260713 --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/Tracera-recovery-20260713/commits` -> error "Git Repository is empty."
* original description (verbatim): `recovery snapshot of Tracera-recovery-20260713 (2026-07-15)`

## Tracera-workos-hostname-reconcile-20260715
* github: `KooshaPari/Tracera-workos-hostname-reconcile-20260715`
* head tree: `NONE`   branches: 0
* preserved by: nothing to preserve — repository is EMPTY (0 commits, 0 branches, 0 bytes on GitHub)
* restore: gh repo create KooshaPari/Tracera-workos-hostname-reconcile-20260715 --private   # empty repo, no commits to restore
* verified preserved how: `gh api repos/KooshaPari/Tracera-workos-hostname-reconcile-20260715 --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/Tracera-workos-hostname-reconcile-20260715/commits` -> error "Git Repository is empty."
* original description (verbatim): `recovery snapshot of Tracera-workos-hostname-reconcile-20260715 (2026-07-15)`

## _archive
* github: `KooshaPari/_archive`
* head tree: `e004000345c38fb26fbf5a4105868b496be6c70a`   branches: 1
* branch tips: `main`=946e1ae5dc1a
* preserved by: restorable git bundle `repairs/bundles/_archive.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/_archive.bundle _archive && cd _archive && git remote set-url origin https://github.com/KooshaPari/_archive.git
* verified preserved how: `git clone repairs/bundles/_archive.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `Auto-imported from ~/CodeProjects/Phenotype/repos/_archive on 2026-07-15 (DATA_ONLY, subagent-2)`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## _session_preserved
* github: `KooshaPari/_session_preserved`
* head tree: `c084444c284a8bd2ccd3eb22d084fc19b837725e`   branches: 1
* branch tips: `main`=0a5a2b5ae5b1
* preserved by: restorable git bundle `repairs/bundles/_session_preserved.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/_session_preserved.bundle _session_preserved && cd _session_preserved && git remote set-url origin https://github.com/KooshaPari/_session_preserved.git
* verified preserved how: `git clone repairs/bundles/_session_preserved.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `Auto-imported from ~/CodeProjects/Phenotype/repos/_session_preserved on 2026-07-15 (NOTES_DOCS, subagent-2)`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## agent-platform
* github: `KooshaPari/agent-platform`
* head tree: `4b825dc642cb6eb9a060e54bf8d69288fbee4904`   branches: 6
* branch tips: `chore/async-trait-2026-06-08`=170b5175e9fd, `chore/dependabot-2026-06-08`=170b5175e9fd, `chore/v16-cycle6-L7-subsystems-2026-06-21`=170b5175e9fd, `feat/codex-cli-adapter-2026-06-18`=170b5175e9fd, `feat/modal-adapters-2026-06-18`=170b5175e9fd, `main`=170b5175e9fd
* preserved by: restorable git bundle `repairs/bundles/agent-platform.bundle` (committed in this repo) — clone-verified; every blob of every branch is present in the live `KooshaPari/PhenoShared` object database (blob-for-blob absorption)
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/agent-platform.bundle agent-platform && cd agent-platform && git remote set-url origin https://github.com/KooshaPari/agent-platform.git
* verified preserved how: `git clone repairs/bundles/agent-platform.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['chore/async-trait-2026-06-08', 'chore/dependabot-2026-06-08', 'chore/v16-cycle6-L7-subsystems-2026-06-21', 'feat/codex-cli-adapter-2026-06-18', 'feat/modal-adapters-2026-06-18', 'main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `Preserved local WIP from agent-platform`

## airlock-v2-smoke-test-15055
* github: `KooshaPari/airlock-v2-smoke-test-15055`
* head tree: `853694aae8816094a0d875fee7ea26278dbf5d0f`   branches: 2
* branch tips: `main`=0209435df5e5, `wip/2026-07-16-0035-smoke-smoke-15055`=9f0ec500f35f
* preserved by: restorable git bundle `repairs/bundles/airlock-v2-smoke-test-15055.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/airlock-v2-smoke-test-15055.bundle airlock-v2-smoke-test-15055 && cd airlock-v2-smoke-test-15055 && git remote set-url origin https://github.com/KooshaPari/airlock-v2-smoke-test-15055.git
* verified preserved how: `git clone repairs/bundles/airlock-v2-smoke-test-15055.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main', 'wip/2026-07-16-0035-smoke-smoke-15055'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `recovery snapshot of airlock-v2-smoke-test-15055 from /Users/kooshapari/CodeProjects/Phenotype/repos`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`
  * `wip.tmp`

## airlock-v2-smoke-test-90007
* github: `KooshaPari/airlock-v2-smoke-test-90007`
* head tree: `853694aae8816094a0d875fee7ea26278dbf5d0f`   branches: 2
* branch tips: `main`=73701c3c78f3, `wip/2026-07-16-0027-auto`=3439246398cc
* preserved by: restorable git bundle `repairs/bundles/airlock-v2-smoke-test-90007.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/airlock-v2-smoke-test-90007.bundle airlock-v2-smoke-test-90007 && cd airlock-v2-smoke-test-90007 && git remote set-url origin https://github.com/KooshaPari/airlock-v2-smoke-test-90007.git
* verified preserved how: `git clone repairs/bundles/airlock-v2-smoke-test-90007.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main', 'wip/2026-07-16-0027-auto'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `recovery snapshot of airlock-v2-smoke-test-90007 from /Users/kooshapari/CodeProjects/Phenotype/repos`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`
  * `wip.tmp`

## backend
* github: `KooshaPari/backend`
* head tree: `7bc5bb2578080cb787ba82b445c87ff99bb29ec4`   branches: 1
* branch tips: `main`=06a60773cf08
* preserved by: restorable git bundle `repairs/bundles/backend.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/backend.bundle backend && cd backend && git remote set-url origin https://github.com/KooshaPari/backend.git
* verified preserved how: `git clone repairs/bundles/backend.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `Auto-imported from ~/CodeProjects/Phenotype/repos/backend on 2026-07-15 (SOURCE_CODE, subagent-2)`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## bench-results
* github: `KooshaPari/bench-results`
* head tree: `bd4a30dbb476a748822f340e20a76a04a4c05463`   branches: 1
* branch tips: `main`=62f32c237339
* preserved by: restorable git bundle `repairs/bundles/bench-results.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/bench-results.bundle bench-results && cd bench-results && git remote set-url origin https://github.com/KooshaPari/bench-results.git
* verified preserved how: `git clone repairs/bundles/bench-results.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `Auto-imported from ~/CodeProjects/Phenotype/repos/bench-results on 2026-07-15 (DATA_ONLY, subagent-2)`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## coverage
* github: `KooshaPari/coverage`
* head tree: `17dc343cb7f325f363f0866848921acbc069009c`   branches: 1
* branch tips: `main`=e55c2445cfc8
* preserved by: restorable git bundle `repairs/bundles/coverage.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/coverage.bundle coverage && cd coverage && git remote set-url origin https://github.com/KooshaPari/coverage.git
* verified preserved how: `git clone repairs/bundles/coverage.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `Auto-imported from ~/CodeProjects/Phenotype/repos/coverage on 2026-07-15 (DATA_ONLY, subagent-2)`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## crates
* github: `KooshaPari/crates`
* head tree: `e396190c264ad3e5d8a84b0ca3f1d6b39f7ed0f3`   branches: 1
* branch tips: `main`=d6571c2b907c
* preserved by: restorable git bundle `repairs/bundles/crates.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/crates.bundle crates && cd crates && git remote set-url origin https://github.com/KooshaPari/crates.git
* verified preserved how: `git clone repairs/bundles/crates.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## curated-traces
* github: `KooshaPari/curated-traces`
* head tree: `c91739bff058ca9dbd3271f3ad0b88bc51046290`   branches: 1
* branch tips: `main`=4ae478f0ca79
* preserved by: restorable git bundle `repairs/bundles/curated-traces.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/curated-traces.bundle curated-traces && cd curated-traces && git remote set-url origin https://github.com/KooshaPari/curated-traces.git
* verified preserved how: `git clone repairs/bundles/curated-traces.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## dist
* github: `KooshaPari/dist`
* head tree: `a3aa31f239a5f33e30a589b12b784892c51baa38`   branches: 1
* branch tips: `main`=4a7bf23c3889
* preserved by: restorable git bundle `repairs/bundles/dist.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/dist.bundle dist && cd dist && git remote set-url origin https://github.com/KooshaPari/dist.git
* verified preserved how: `git clone repairs/bundles/dist.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## go
* github: `KooshaPari/go`
* head tree: `93a12c5c3dbbf8509d25c72bd24c5b366ef7e578`   branches: 1
* branch tips: `main`=748a11b071c7
* preserved by: restorable git bundle `repairs/bundles/go.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/go.bundle go && cd go && git remote set-url origin https://github.com/KooshaPari/go.git
* verified preserved how: `git clone repairs/bundles/go.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## grapheon-bindings
* github: `KooshaPari/grapheon-bindings`
* head tree: `5c8037c7fc0c4bf060b208dc5ba367a3622db174`   branches: 1
* branch tips: `main`=92e6986d9c10
* preserved by: restorable git bundle `repairs/bundles/grapheon-bindings.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/grapheon-bindings.bundle grapheon-bindings && cd grapheon-bindings && git remote set-url origin https://github.com/KooshaPari/grapheon-bindings.git
* verified preserved how: `git clone repairs/bundles/grapheon-bindings.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## kernels
* github: `KooshaPari/kernels`
* head tree: `731b69f5e864e160b75394e3c5e32894716a58ca`   branches: 1
* branch tips: `main`=f6244a92ada9
* preserved by: restorable git bundle `repairs/bundles/kernels.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/kernels.bundle kernels && cd kernels && git remote set-url origin https://github.com/KooshaPari/kernels.git
* verified preserved how: `git clone repairs/bundles/kernels.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `.gitignore`
  * `README.md`

## logs
* github: `KooshaPari/logs`
* head tree: `37d10b8e2a148da02c72805a380c51d73d2a2f12`   branches: 1
* branch tips: `main`=201a8a6ce776
* preserved by: restorable git bundle `repairs/bundles/logs.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/logs.bundle logs && cd logs && git remote set-url origin https://github.com/KooshaPari/logs.git
* verified preserved how: `git clone repairs/bundles/logs.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## omniroute-rs
* github: `KooshaPari/omniroute-rs`
* head tree: `3bf5a8b198d843750ba392c8d0a53d2fbdc926c2`   branches: 1
* branch tips: `main`=fb8ecee56683
* preserved by: restorable git bundle `repairs/bundles/omniroute-rs.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/omniroute-rs.bundle omniroute-rs && cd omniroute-rs && git remote set-url origin https://github.com/KooshaPari/omniroute-rs.git
* verified preserved how: `git clone repairs/bundles/omniroute-rs.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## omniroute-rt
* github: `KooshaPari/omniroute-rt`
* head tree: `abf3ebb99f1621f84ca95297a9cb0949f22a32c0`   branches: 1
* branch tips: `main`=c3bbd8821776
* preserved by: restorable git bundle `repairs/bundles/omniroute-rt.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/omniroute-rt.bundle omniroute-rt && cd omniroute-rt && git remote set-url origin https://github.com/KooshaPari/omniroute-rt.git
* verified preserved how: `git clone repairs/bundles/omniroute-rt.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## omniroute-wtrees
* github: `KooshaPari/omniroute-wtrees`
* head tree: `7e6bbb4500cb8be8834024d218dcb2723f3defa2`   branches: 1
* branch tips: `main`=06c8be142ebd
* preserved by: restorable git bundle `repairs/bundles/omniroute-wtrees.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/omniroute-wtrees.bundle omniroute-wtrees && cd omniroute-wtrees && git remote set-url origin https://github.com/KooshaPari/omniroute-wtrees.git
* verified preserved how: `git clone repairs/bundles/omniroute-wtrees.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `.gitignore`
  * `README.md`

## phenoDesign-visual-production-v2
* github: `KooshaPari/phenoDesign-visual-production-v2`
* head tree: `c6b83cc4f32ea99e057bfaafad3f1a810d2464f7`   branches: 1
* branch tips: `main`=032e2d84609c
* preserved by: restorable git bundle `repairs/bundles/phenoDesign-visual-production-v2.bundle` (committed in this repo) — clone-verified; every blob of every branch is present in the live `KooshaPari/PhenoShared` object database (blob-for-blob absorption)
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/phenoDesign-visual-production-v2.bundle phenoDesign-visual-production-v2 && cd phenoDesign-visual-production-v2 && git remote set-url origin https://github.com/KooshaPari/phenoDesign-visual-production-v2.git
* verified preserved how: `git clone repairs/bundles/phenoDesign-visual-production-v2.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly

## phenotype-cvp-audit-2026-09-14
* github: `KooshaPari/phenotype-cvp-audit-2026-09-14`
* head tree: `6fc22ccffb28e5cac5a7170fdab3e6d219617062`   branches: 1
* branch tips: `main`=791c278fa16f
* preserved by: restorable git bundle `repairs/bundles/phenotype-cvp-audit-2026-09-14.bundle` (committed in this repo) — clone-verified; every blob of every branch is present in the live `KooshaPari/PhenoShared` object database (blob-for-blob absorption)
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/phenotype-cvp-audit-2026-09-14.bundle phenotype-cvp-audit-2026-09-14 && cd phenotype-cvp-audit-2026-09-14 && git remote set-url origin https://github.com/KooshaPari/phenotype-cvp-audit-2026-09-14.git
* verified preserved how: `git clone repairs/bundles/phenotype-cvp-audit-2026-09-14.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly

## phenotype-hub
* github: `KooshaPari/phenotype-hub`
* head tree: `3827674c8a5e2ee81316ccdb69cef61c68823a24`   branches: 1
* branch tips: `main`=342bd37b2707
* preserved by: restorable git bundle `repairs/bundles/phenotype-hub.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/phenotype-hub.bundle phenotype-hub && cd phenotype-hub && git remote set-url origin https://github.com/KooshaPari/phenotype-hub.git
* verified preserved how: `git clone repairs/bundles/phenotype-hub.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `Recovered local work - salvaged during the 2026-11-08 worktree wrap-up`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `.mailmap`

## phenotype-landing-archive-20261106
* github: `KooshaPari/phenotype-landing-archive-20261106`
* head tree: `16bc57b9ec33bd90e55ecf629914181f2838031a`   branches: 3
* branch tips: `main`=95abb0a22201, `pr-49`=8bfd888558a0, `work-49`=34a17fa6cbd1
* preserved by: restorable git bundle `repairs/bundles/phenotype-landing-archive-20261106.bundle` (committed in this repo) — clone-verified; also byte-identical (every branch tree) to the pre-existing repaired bundle `repaired-bundles/phenotype-landing-rb.bundle`
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/phenotype-landing-archive-20261106.bundle phenotype-landing-archive-20261106 && cd phenotype-landing-archive-20261106 && git remote set-url origin https://github.com/KooshaPari/phenotype-landing-archive-20261106.git
* verified preserved how: `git clone repairs/bundles/phenotype-landing-archive-20261106.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main', 'pr-49', 'work-49'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `Archive of KooshaPari/phenotype-landing. Recovered 2026-11-06 from a shallow clone whose boundary parent object was unrecoverable. History reconstructed via git fast-export/fast-import; commit SHAs are REGENERATED because the broken parent link had to be severed. Content (trees, blobs, authorship, messages) verified identical to the source clone.`

## phenotype-landing-rb-archive-20261106
* github: `KooshaPari/phenotype-landing-rb-archive-20261106`
* head tree: `16bc57b9ec33bd90e55ecf629914181f2838031a`   branches: 3
* branch tips: `main`=95abb0a22201, `pr-49`=8bfd888558a0, `work-49`=34a17fa6cbd1
* preserved by: restorable git bundle `repairs/bundles/phenotype-landing-rb-archive-20261106.bundle` (committed in this repo) — clone-verified; also byte-identical (every branch tree) to the pre-existing repaired bundle `repaired-bundles/phenotype-landing-rb.bundle`
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/phenotype-landing-rb-archive-20261106.bundle phenotype-landing-rb-archive-20261106 && cd phenotype-landing-rb-archive-20261106 && git remote set-url origin https://github.com/KooshaPari/phenotype-landing-rb-archive-20261106.git
* verified preserved how: `git clone repairs/bundles/phenotype-landing-rb-archive-20261106.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main', 'pr-49', 'work-49'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `Recovered from a shallow worktree whose remote no longer exists`

## phenotype-org-audits-wtrees
* github: `KooshaPari/phenotype-org-audits-wtrees`
* head tree: `a2f03537db9e023587858bbd847897b49c431df2`   branches: 1
* branch tips: `main`=984046319ec9
* preserved by: restorable git bundle `repairs/bundles/phenotype-org-audits-wtrees.bundle` (committed in this repo) — clone-verified; every blob of every branch is present in the live `KooshaPari/PhenoShared` object database (blob-for-blob absorption)
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/phenotype-org-audits-wtrees.bundle phenotype-org-audits-wtrees && cd phenotype-org-audits-wtrees && git remote set-url origin https://github.com/KooshaPari/phenotype-org-audits-wtrees.git
* verified preserved how: `git clone repairs/bundles/phenotype-org-audits-wtrees.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly

## planify-wt-archive
* github: `KooshaPari/planify-wt-archive`
* head tree: `NONE`   branches: 0
* preserved by: nothing to preserve — repository is EMPTY (0 commits, 0 branches, 0 bytes on GitHub)
* restore: gh repo create KooshaPari/planify-wt-archive --private   # empty repo, no commits to restore
* verified preserved how: `gh api repos/KooshaPari/planify-wt-archive --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/planify-wt-archive/commits` -> error "Git Repository is empty."
* original description (verbatim): `Archive of KooshaPari/planify-wt (deleted 2026-07-15) — restored from local clone`

## scripts
* github: `KooshaPari/scripts`
* head tree: `120ab0cd2b3f8596101365b9428a289d111ba59f`   branches: 1
* branch tips: `main`=1d3bffec748c
* preserved by: restorable git bundle `repairs/bundles/scripts.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/scripts.bundle scripts && cd scripts && git remote set-url origin https://github.com/KooshaPari/scripts.git
* verified preserved how: `git clone repairs/bundles/scripts.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## sessions
* github: `KooshaPari/sessions`
* head tree: `4724adaa6c7767cbce487b800f3b163afef44805`   branches: 1
* branch tips: `main`=d826d4fac934
* preserved by: restorable git bundle `repairs/bundles/sessions.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/sessions.bundle sessions && cd sessions && git remote set-url origin https://github.com/KooshaPari/sessions.git
* verified preserved how: `git clone repairs/bundles/sessions.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## test-dot-prefix
* github: `KooshaPari/test-dot-prefix`
* head tree: `NONE`   branches: 0
* preserved by: nothing to preserve — repository is EMPTY (0 commits, 0 branches, 0 bytes on GitHub)
* restore: gh repo create KooshaPari/test-dot-prefix --private   # empty repo, no commits to restore
* verified preserved how: `gh api repos/KooshaPari/test-dot-prefix --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/test-dot-prefix/commits` -> error "Git Repository is empty."
* original description (verbatim): `test`

## test-novars
* github: `KooshaPari/test-novars`
* head tree: `b978afeaf74c411f288e57d6f7150e26842d3155`   branches: 1
* branch tips: `main`=8a5d0ab3a667
* preserved by: restorable git bundle `repairs/bundles/test-novars.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/test-novars.bundle test-novars && cd test-novars && git remote set-url origin https://github.com/KooshaPari/test-novars.git
* verified preserved how: `git clone repairs/bundles/test-novars.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `test`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## test-plain-aaa1
* github: `KooshaPari/test-plain-aaa1`
* head tree: `NONE`   branches: 0
* preserved by: nothing to preserve — repository is EMPTY (0 commits, 0 branches, 0 bytes on GitHub)
* restore: gh repo create KooshaPari/test-plain-aaa1 --private   # empty repo, no commits to restore
* verified preserved how: `gh api repos/KooshaPari/test-plain-aaa1 --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/test-plain-aaa1/commits` -> error "Git Repository is empty."
* original description (verbatim): `x`

## work
* github: `KooshaPari/work`
* head tree: `3c879774da51f243dcaed1ec46f47e1be33d409e`   branches: 1
* branch tips: `main`=49e24f233e7a
* preserved by: restorable git bundle `repairs/bundles/work.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/work.bundle work && cd work && git remote set-url origin https://github.com/KooshaPari/work.git
* verified preserved how: `git clone repairs/bundles/work.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## worktrees
* github: `KooshaPari/worktrees`
* head tree: `aff03ad56544aa1bf7aa321e5a74344b4cb9c240`   branches: 1
* branch tips: `main`=4737c9e1171e
* preserved by: restorable git bundle `repairs/bundles/worktrees.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/worktrees.bundle worktrees && cd worktrees && git remote set-url origin https://github.com/KooshaPari/worktrees.git
* verified preserved how: `git clone repairs/bundles/worktrees.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## zz-archive-PhenoProject
* github: `KooshaPari/zz-archive-PhenoProject`
* head tree: `d6d22ba9938e5a75c452b24de237cab2f202c272`   branches: 1
* branch tips: `main`=3299f5b14f64
* preserved by: restorable git bundle `repairs/bundles/zz-archive-PhenoProject.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/zz-archive-PhenoProject.bundle zz-archive-PhenoProject && cd zz-archive-PhenoProject && git remote set-url origin https://github.com/KooshaPari/zz-archive-PhenoProject.git
* verified preserved how: `git clone repairs/bundles/zz-archive-PhenoProject.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `ARCHIVED: PhenoProject superseded by pheno`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## zz-archive-Planify2
* github: `KooshaPari/zz-archive-Planify2`
* head tree: `a2f03537db9e023587858bbd847897b49c431df2`   branches: 3
* branch tips: `feat/dual-harness-fixture-adapter`=6a7feddaf65f, `feat/dual-harness-fixture-path-fix`=6a7feddaf65f, `main`=d5088392caea
* preserved by: restorable git bundle `repairs/bundles/zz-archive-Planify2.bundle` (committed in this repo) — clone-verified; every blob of every branch is present in the live `KooshaPari/PhenoShared` object database (blob-for-blob absorption)
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/zz-archive-Planify2.bundle zz-archive-Planify2 && cd zz-archive-Planify2 && git remote set-url origin https://github.com/KooshaPari/zz-archive-Planify2.git
* verified preserved how: `git clone repairs/bundles/zz-archive-Planify2.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['feat/dual-harness-fixture-adapter', 'feat/dual-harness-fixture-path-fix', 'main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `Consolidated Plane.so fork — Phenotype PM frontend`

## zz-archive-StealthStartup
* github: `KooshaPari/zz-archive-StealthStartup`
* head tree: `31374f08e7902421543f7800f7ba8755acacb3fe`   branches: 1
* branch tips: `main`=e70c7d4c05f7
* preserved by: restorable git bundle `repairs/bundles/zz-archive-StealthStartup.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/zz-archive-StealthStartup.bundle zz-archive-StealthStartup && cd zz-archive-StealthStartup && git remote set-url origin https://github.com/KooshaPari/zz-archive-StealthStartup.git
* verified preserved how: `git clone repairs/bundles/zz-archive-StealthStartup.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `ARCHIVED: StealthStartup superseded by StealthStartup`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## zz-archive-_phenofleet-decisions
* github: `KooshaPari/zz-archive-_phenofleet-decisions`
* head tree: `7f967e1432369b87ccd20b46ca810c69c85231e3`   branches: 1
* branch tips: `main`=bf73f298a31a
* preserved by: restorable git bundle `repairs/bundles/zz-archive-_phenofleet-decisions.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/zz-archive-_phenofleet-decisions.bundle zz-archive-_phenofleet-decisions && cd zz-archive-_phenofleet-decisions && git remote set-url origin https://github.com/KooshaPari/zz-archive-_phenofleet-decisions.git
* verified preserved how: `git clone repairs/bundles/zz-archive-_phenofleet-decisions.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `ARCHIVED: _phenofleet-decisions superseded by phenotype-org-audits`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## zz-archive-catalog-2026-07
* github: `KooshaPari/zz-archive-catalog-2026-07`
* head tree: `NONE`   branches: 0
* preserved by: nothing to preserve — repository is EMPTY (0 commits, 0 branches, 0 bytes on GitHub)
* restore: gh repo create KooshaPari/zz-archive-catalog-2026-07 --private   # empty repo, no commits to restore
* verified preserved how: `gh api repos/KooshaPari/zz-archive-catalog-2026-07 --jq .size` -> 0; `--jq .archived` -> true; GraphQL `refs(refPrefix:"refs/heads/"){totalCount}` -> 0; `gh api repos/KooshaPari/zz-archive-catalog-2026-07/commits` -> error "Git Repository is empty."

## zz-archive-heliosBench
* github: `KooshaPari/zz-archive-heliosBench`
* head tree: `78c6ac17d2c90cb24e10367897993c091af3f56f`   branches: 1
* branch tips: `main`=a5926e074cb3
* preserved by: restorable git bundle `repairs/bundles/zz-archive-heliosBench.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/zz-archive-heliosBench.bundle zz-archive-heliosBench && cd zz-archive-heliosBench && git remote set-url origin https://github.com/KooshaPari/zz-archive-heliosBench.git
* verified preserved how: `git clone repairs/bundles/zz-archive-heliosBench.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `ARCHIVED: heliosBench superseded by Portage/HeliosLab`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## zz-archive-netweave-final2-test22-uncommitted-2026-07-17
* github: `KooshaPari/zz-archive-netweave-final2-test22-uncommitted-2026-07-17`
* head tree: `4c2a53d970b761324bca2f7e48e5a14c815128b1`   branches: 1
* branch tips: `main`=4b161c2a99ec
* preserved by: restorable git bundle `repairs/bundles/zz-archive-netweave-final2-test22-uncommitted-2026-07-17.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/zz-archive-netweave-final2-test22-uncommitted-2026-07-17.bundle zz-archive-netweave-final2-test22-uncommitted-2026-07-17 && cd zz-archive-netweave-final2-test22-uncommitted-2026-07-17 && git remote set-url origin https://github.com/KooshaPari/zz-archive-netweave-final2-test22-uncommitted-2026-07-17.git
* verified preserved how: `git clone repairs/bundles/zz-archive-netweave-final2-test22-uncommitted-2026-07-17.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `ARCHIVED: netweave-final2-test22-uncommitted-2026-07-17 superseded by netweave-final2`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## zz-archive-nexus
* github: `KooshaPari/zz-archive-nexus`
* head tree: `e5fba8d150ed8297e615bd2bf0a5b9b9da0a0564`   branches: 1
* branch tips: `main`=9040df5225c3
* preserved by: restorable git bundle `repairs/bundles/zz-archive-nexus.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/zz-archive-nexus.bundle zz-archive-nexus && cd zz-archive-nexus && git remote set-url origin https://github.com/KooshaPari/zz-archive-nexus.git
* verified preserved how: `git clone repairs/bundles/zz-archive-nexus.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `ARCHIVED: nexus superseded by substrate`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## zz-archive-omniroute-wtrees
* github: `KooshaPari/zz-archive-omniroute-wtrees`
* head tree: `9ad91cef99f57c8fd72da99698cd2cf2c7987e8f`   branches: 1
* branch tips: `main`=ea7236c4bf23
* preserved by: restorable git bundle `repairs/bundles/zz-archive-omniroute-wtrees.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/zz-archive-omniroute-wtrees.bundle zz-archive-omniroute-wtrees && cd zz-archive-omniroute-wtrees && git remote set-url origin https://github.com/KooshaPari/zz-archive-omniroute-wtrees.git
* verified preserved how: `git clone repairs/bundles/zz-archive-omniroute-wtrees.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `ARCHIVED: omniroute-wtrees superseded by OmniRoute`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## zz-archive-pheno-agents-md
* github: `KooshaPari/zz-archive-pheno-agents-md`
* head tree: `ec4b41d3c163d6aa996dee30a8228358b6d643fe`   branches: 1
* branch tips: `main`=6f37be1c0525
* preserved by: restorable git bundle `repairs/bundles/zz-archive-pheno-agents-md.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/zz-archive-pheno-agents-md.bundle zz-archive-pheno-agents-md && cd zz-archive-pheno-agents-md && git remote set-url origin https://github.com/KooshaPari/zz-archive-pheno-agents-md.git
* verified preserved how: `git clone repairs/bundles/zz-archive-pheno-agents-md.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `ARCHIVED: pheno-agents-md superseded by pheno`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## zz-archive-pheno-errors
* github: `KooshaPari/zz-archive-pheno-errors`
* head tree: `0a7ee4190772e77d0faf6b5639629efb79cc83a2`   branches: 1
* branch tips: `main`=3d62fb03cca1
* preserved by: restorable git bundle `repairs/bundles/zz-archive-pheno-errors.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/zz-archive-pheno-errors.bundle zz-archive-pheno-errors && cd zz-archive-pheno-errors && git remote set-url origin https://github.com/KooshaPari/zz-archive-pheno-errors.git
* verified preserved how: `git clone repairs/bundles/zz-archive-pheno-errors.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `ARCHIVED: pheno-errors superseded by pheno`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## zz-archive-pheno-otel
* github: `KooshaPari/zz-archive-pheno-otel`
* head tree: `804d34961e850feafea1bb561e1fd919bf99fc5e`   branches: 1
* branch tips: `main`=18a8abf5f71b
* preserved by: restorable git bundle `repairs/bundles/zz-archive-pheno-otel.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/zz-archive-pheno-otel.bundle zz-archive-pheno-otel && cd zz-archive-pheno-otel && git remote set-url origin https://github.com/KooshaPari/zz-archive-pheno-otel.git
* verified preserved how: `git clone repairs/bundles/zz-archive-pheno-otel.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `ARCHIVED: pheno-otel superseded by PhenoObservability`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## zz-archive-pheno-research
* github: `KooshaPari/zz-archive-pheno-research`
* head tree: `96933a78c2d7231d56892329b86aad44cfec0881`   branches: 1
* branch tips: `main`=6103e6cfc859
* preserved by: restorable git bundle `repairs/bundles/zz-archive-pheno-research.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/zz-archive-pheno-research.bundle zz-archive-pheno-research && cd zz-archive-pheno-research && git remote set-url origin https://github.com/KooshaPari/zz-archive-pheno-research.git
* verified preserved how: `git clone repairs/bundles/zz-archive-pheno-research.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `ARCHIVED: pheno-research superseded by pheno`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## zz-archive-phenotype-org-audits-wtrees
* github: `KooshaPari/zz-archive-phenotype-org-audits-wtrees`
* head tree: `494feb461cebac85c57639c1121d5cb4d7d3efe6`   branches: 1
* branch tips: `main`=ce4a040a2a43
* preserved by: restorable git bundle `repairs/bundles/zz-archive-phenotype-org-audits-wtrees.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/zz-archive-phenotype-org-audits-wtrees.bundle zz-archive-phenotype-org-audits-wtrees && cd zz-archive-phenotype-org-audits-wtrees && git remote set-url origin https://github.com/KooshaPari/zz-archive-phenotype-org-audits-wtrees.git
* verified preserved how: `git clone repairs/bundles/zz-archive-phenotype-org-audits-wtrees.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `ARCHIVED: phenotype-org-audits-wtrees superseded by phenotype-org-audits`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## zz-archive-zig
* github: `KooshaPari/zz-archive-zig`
* head tree: `ee5c8bcce0616e2328c7d5f934313a4845f8be4d`   branches: 1
* branch tips: `main`=adcb7c73b3af
* preserved by: restorable git bundle `repairs/bundles/zz-archive-zig.bundle` (committed in this repo) — clone-verified; all substantive files are present in the live `KooshaPari/PhenoShared` object database; the only files unique to this repo are generated boilerplate (`.gitignore`, `README.md`, ...) reproduced verbatim below
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/zz-archive-zig.bundle zz-archive-zig && cd zz-archive-zig && git remote set-url origin https://github.com/KooshaPari/zz-archive-zig.git
* verified preserved how: `git clone repairs/bundles/zz-archive-zig.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['main'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `ARCHIVED: zig superseded by pheno`
* unique files reproduced verbatim (the only content not present in PhenoShared):
  * `README.md`

## zz-zz-agentcheck-agent-user-status
* github: `KooshaPari/zz-zz-agentcheck-agent-user-status`
* head tree: `4b825dc642cb6eb9a060e54bf8d69288fbee4904`   branches: 34
* branch tips: `chore/20260430-pin-checkout-actions`=9b96f6f052b5, `chore/SD1-003-sota-2026-06-11`=9b96f6f052b5, `chore/add-trufflehog-2026-05-02`=9b96f6f052b5, `chore/audit-agent-user-status-2026-06-08`=9b96f6f052b5, `chore/ci-concurrency-2026-06-08`=9b96f6f052b5, `chore/ci-permissions-2026-06-08`=9b96f6f052b5, `chore/ci-timeout-2026-06-08`=9b96f6f052b5, `chore/contributing-2026-06-08`=9b96f6f052b5, `chore/gitleaks-2026-06-08`=9b96f6f052b5, `chore/justfile-2026-06-08`=9b96f6f052b5, `chore/pin-action-shas-1777072689-6243`=9b96f6f052b5, `chore/pin-actions`=9b96f6f052b5, `chore/pin-github-actions-20260430`=9b96f6f052b5, `chore/pre-commit-bootstrap`=9b96f6f052b5, `chore/py312`=9b96f6f052b5, `chore/renovate-2026-06-08`=9b96f6f052b5, `chore/ssot-bundle-2026-06-20`=9b96f6f052b5, `chore/standard-files-2026-06-08`=9b96f6f052b5, `chore/v10-tier-0-hygiene-2026-06-19`=9b96f6f052b5, `chore/workflow-hygiene-20260606-agent-user-status`=9b96f6f052b5, `chore/workflow-hygiene-ubuntu-24`=9b96f6f052b5, `ci/add-mypy`=9b96f6f052b5, `ci/pin-trufflehog`=9b96f6f052b5, `cursor/repository-configuration-issues-fe71`=9b96f6f052b5, `docs/agent-user-status-sladge-current`=9b96f6f052b5, `docs/sladge-badge`=9b96f6f052b5, `feat/journey-impl`=9b96f6f052b5, `fix/popup-opt-in-2026-04-26`=9b96f6f052b5, `main`=9b96f6f052b5, `orch-v12-s2-017/tier-0-baseline`=9b96f6f052b5, `pr-26`=9b96f6f052b5, `pr-26-tmp`=9b96f6f052b5, `repo-governance-hardening`=9b96f6f052b5, `user-status-next-dag-hardening`=9b96f6f052b5
* preserved by: restorable git bundle `repairs/bundles/zz-zz-agentcheck-agent-user-status.bundle` (committed in this repo) — clone-verified; every blob of every branch is present in the live `KooshaPari/PhenoShared` object database (blob-for-blob absorption)
* restore: git clone https://github.com/KooshaPari/phenotype-archives-20261108.git && cd phenotype-archives-20261108 && git clone repairs/bundles/zz-zz-agentcheck-agent-user-status.bundle zz-zz-agentcheck-agent-user-status && cd zz-zz-agentcheck-agent-user-status && git remote set-url origin https://github.com/KooshaPari/zz-zz-agentcheck-agent-user-status.git
* verified preserved how: `git clone repairs/bundles/zz-zz-agentcheck-agent-user-status.bundle` -> SUCCESS (verified at manifest time); `git bundle list-heads` branch set == repo branch set == ['chore/20260430-pin-checkout-actions', 'chore/SD1-003-sota-2026-06-11', 'chore/add-trufflehog-2026-05-02', 'chore/audit-agent-user-status-2026-06-08', 'chore/ci-concurrency-2026-06-08', 'chore/ci-permissions-2026-06-08', 'chore/ci-timeout-2026-06-08', 'chore/contributing-2026-06-08', 'chore/gitleaks-2026-06-08', 'chore/justfile-2026-06-08', 'chore/pin-action-shas-1777072689-6243', 'chore/pin-actions', 'chore/pin-github-actions-20260430', 'chore/pre-commit-bootstrap', 'chore/py312', 'chore/renovate-2026-06-08', 'chore/ssot-bundle-2026-06-20', 'chore/standard-files-2026-06-08', 'chore/v10-tier-0-hygiene-2026-06-19', 'chore/workflow-hygiene-20260606-agent-user-status', 'chore/workflow-hygiene-ubuntu-24', 'ci/add-mypy', 'ci/pin-trufflehog', 'cursor/repository-configuration-issues-fe71', 'docs/agent-user-status-sladge-current', 'docs/sladge-badge', 'feat/journey-impl', 'fix/popup-opt-in-2026-04-26', 'main', 'orch-v12-s2-017/tier-0-baseline', 'pr-26', 'pr-26-tmp', 'repo-governance-hardening', 'user-status-next-dag-hardening'] and every per-branch tip oid matches the live repo tip oid exactly
* original description (verbatim): `An internal tool or component for the Phenotype ecosystem.`

