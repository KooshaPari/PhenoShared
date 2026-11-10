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
