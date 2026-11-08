# MoshClone Provenance Audit

**Date:** 2026-10-17
**Scope:** KooshaPari/HarnessDesk (private), local checkout `/Users/kooshapari/CodeProjects/Phenotype/repos/HarnessDesk`
**Method:** read-only. No source modified, no build run, no repo created, no push, no PR, no deletion of any kind.
**Mission:** determine what code is deployed behind the service Koosha calls "MoshClone", whether it is backed up to GitHub, and what is at risk of loss.

---

## 0. Headline verdict

> **"MoshClone" is not a real artifact. It is a colloquial name for a design that was evaluated in documents and explicitly declined. There is nothing deployed under that name and therefore nothing at risk.**

The one-line identity call, from the three options put to this audit:

| Option | Answer |
|---|---|
| (a) a feature/subsystem inside HarnessDesk | No |
| (b) a design only ever evaluated in docs and never built | **YES — this one** |
| (c) code existing somewhere entirely outside HarnessDesk | No evidence found |

The only Production deployment in this repository is `web/`, a read-only HarnessDesk browser client. It is not a mosh/SSH/roaming terminal service, contains no terminal/PTY/roaming logic, and is fully backed up.

Separately, and importantly: **the premise that a Vercel deployment occurred "on/around 2026-10-14" is not supported by the record.** See section 4.

---

## 1. Identity — naming lineage (every claim cited)

### 1.1 "MoshClone" has zero occurrences anywhere

```
$ rg -in "moshclone|mosh-clone|mosh_clone" .          # HarnessDesk working tree
(no output)

$ git log --all --oneline --regexp-ignore-case --grep="moshclone\|mosh-clone\|mosh clone"
(no output)

$ git log --all --oneline --regexp-ignore-case --grep="roam"
(no output)

$ git log --all --oneline --regexp-ignore-case --grep="vercel"
(no output)
```

No tracked path matches it either:

```
$ git log --all --diff-filter=A --name-only --pretty=format: -- '*mosh*' | sort -u
docs/moshi-compat/probe-result.json
docs/moshi-compat/README.md
docs/sessions/20261004-moshi-evaluation/*        (17 files)
tools/moshi-compat/{.gitignore,probe.py,project.py,routing.py,test_projection.py,test_routing.py}
```

Every mosh-named path is either documentation or the `tools/moshi-compat/` Python experiment. None is an app, none is deployable, none is a terminal emulator.

### 1.2 The evaluation folder explicitly declined to build a clone

`docs/sessions/20261004-moshi-evaluation/alternatives.md:11`, verbatim:

> "**Do not build a clone yet.** The installable shortlist covers enough alternatives to compare the installed Moshi phone app, Happier, and Moshroom against real KCode and HeliosLite sessions."

This is the origin of the word "clone" in this project. It is a **recommendation not to build one**, not the name of something that was built.

### 1.3 The four names are four different things, across three different authors

| Name | What it is | Owner | Cited evidence |
|---|---|---|---|
| **Moshi** | A **third-party commercial product** (`getmoshi.app`): iPhone SSH/Mosh terminal + host hook daemon. Closed-source app; only `moshi-hook` binary is inspectable. | third party | `README.md:31`; `moshi-jcode-integration.md:16` (installed `/opt/homebrew/bin/moshi-hook` v`0.3.25`) |
| **mosh** (protocol) | The roaming UDP/TCP protocol underlying Moshi and Moshroom. Not Koosha's code. | upstream (Ericsson/Brave) | `README.md:31`; `moshroom-baseline.md:16` ("Transport is a substantial native foundation: `mosh` 1.4.0") |
| **Moshroom** | A **third-party open-source app** (`alvarofranz/moshroom`, GPL-3.0-or-later). Audited as a *baseline/reference*, never cloned or built. | third party | `moshroom-baseline.md:4` "Scope: public Moshroom source only; **no clone, install, build, or repo mutation**"; `:23` "**Fork Moshroom** *if*…" (conditional, never exercised) |
| **moshi-compat** | A **synthetic read-only experiment inside HarnessDesk**: projects a Jcode session into a fake `codex` transcript so Moshi's gateway can read it. All mutations disabled. | Koosha | `docs/moshi-compat/README.md:1-3` "Status: experimental; **not full Jcode/Forge support**. No production installation." |
| **MoshClone** | **Does not exist.** Colloquial conflation of "Moshi" + the declined "clone" from `alternatives.md:11`. | — | section 1.1 |

### 1.4 Is `moshi-compat` a separate deployable? No — it is a HarnessDesk feature, and it is Python

`moshi-compat` is a HarnessDesk *subsystem*, on branch `feat/moshi-compat-experiment`:

- 6 files, **457 total LOC**, all Python stdlib — `probe.py` (160), `project.py` (68), `routing.py` (60), `test_projection.py` (97), `test_routing.py` (72).
- It has no server, no HTTP listener, no build step, no package manifest, no deploy config.
- Its purpose, per `RESUME-CHECKPOINT.md:74-76`: run against a locally installed `moshi-hook`, read a synthetic transcript, and prove routing safety. All approvals and questions are explicitly "Disabled in this experiment".

Its own README (`docs/moshi-compat/README.md:3`) states the critical status line: **"No production installation."**

### 1.5 What the deployed `web/` client actually is

`7c08db0 feat(web): add read-only HarnessDesk client` — 12 files, 3,430 insertions, a React + TypeScript + Vite SPA that reads HarnessDesk session state. Its only environment variable is `VITE_WORKOS_CLIENT_ID` (`web/.env.example`, name only; value not inspected). There is no terminal emulator, no SSH, no mosh protocol, no roaming/UDP logic. It is a **dashboard for HarnessDesk**, not a terminal service.

---

## 2. Code location

| Artifact | Path | Git status |
|---|---|---|
| Only Production deployment | `web/` (12 files) | tracked at `7c08db0`, **pushed** (§5) |
| Moshi compatibility experiment | `tools/moshi-compat/`, `docs/moshi-compat/` | tracked, **pushed** |
| Evaluation docs | `docs/sessions/20261004-moshi-evaluation/` (18 files) | tracked, **pushed** |
| Vercel project link | `.vercel/project.json` — **only** in worktree `~/.codex/worktrees/harnessdesk-vercel-preview-deploy/` | untracked build artifact |

Note: the HarnessDesk working tree sits at **detached HEAD `4a77df1`**, which has no `web/` directory at all. This is not data loss — `web/` lives on 14 pushed branches (§5). It does mean a casual `ls` in the main worktree will not reveal the deployed app.

---

## 3. Deployment evidence

```
$ gh api "repos/KooshaPari/HarnessDesk/deployments?per_page=100" --jq '.[] | "\(.created_at) \(.environment) \(.sha[0:12])"'
2026-10-17T03:25:31Z Preview    a2b2f8456f9f
2026-10-17T00:30:12Z Preview    7160d55d43eb
2026-10-15T03:43:42Z Production 7c08db0e57d9

total count: 3
```

That is the **complete** deployment history — the API returns 3 records total, not a truncated page.

- **Production:** `7c08db0e57d9adc064785220bbb341251166cf09`, 2026-10-15T03:43:42Z, creator `vercel[bot]`, status `success`, URL `https://harnessdesk-preview-6m8zcktb8-koosha-paridehpours-projects.vercel.app`.
- Environments configured: `Preview`, `Production` (only two).
- No Vercel project named for mosh/moshi/moshroom/clone/roam exists. Full enumeration of the `koosha-paridehpours-projects` team (3 pages) lists 61 projects; `harnessdesk-preview` is the only HarnessDesk one. The rest are landing pages and unrelated products.

### 3.1 The "2026-10-14" premise is UNCONFIRMED

**There is no 2026-10-14 deployment.** The complete history contains exactly three deploys, and the nearest Production deploy is **2026-10-15**, one day later. Two possibilities:

1. A deploy happened on Oct 14 and was superseded/removed before this audit. GitHub does not retain deleted deployments, so absence is not proof of non-occurrence.
2. The date was misremembered and refers to the Oct 15 Production deploy.

**I could not find proof of any Oct 14 deployment.** This is recorded as UNKNOWN, not resolved. It does not change the backup verdict: any Oct 14 deploy would have been built from the same repository, and every branch in that repository is pushed (§5).

---

## 4. Backup verdict

### Verdict: **FULLY BACKED UP** for everything that is actually deployed.

Proof, from the remote itself (not from local objects):

```
$ git ls-remote origin | grep 7c08db0
7c08db0e57d9adc064785220bbb341251166cf09  refs/heads/codex/harnessdesk-web-client
7c08db0e57d9adc064785220bbb341251166cf09  refs/heads/preview
7c08db0e57d9adc064785220bbb341251166cf09  refs/pull/7/head

$ git fetch origin 7c08db0e57d9adc064785220bbb341251166cf09
 * branch 7c08db0e57d9adc064785220bbb341251166cf09 -> FETCH_HEAD   # fetched fresh from remote, success
```

`FETCH_HEAD` proves the exact deployed commit is retrievable from `github.com/KooshaPari/HarnessDesk.git` today, independent of this machine's local object store.

**All 12 `web/` files are pushed** — the commit is an ancestor of **14 remote branches**:

```
$ for b in $(git branch -r | grep -v HEAD); do git ls-tree -r --name-only "$b" -- web/ | wc -l; done
origin/codex/decision-presentation             12
origin/codex/harnessdesk-web-client             12
origin/codex/isolated-acp-hooks-validation-20261017  12
origin/codex/isolated-acp-qualification-20261017     12
origin/codex/isolated-acp-repair-20261017      12
origin/codex/native-ephemeral-qualification-20261017 12
origin/codex/native-launch-delta-20261017      12
origin/codex/safe-integrated-candidate-20261016 12
origin/codex/session-discovery-diagnostics     12
origin/codex/state-forward-docket-20261017     12
origin/codex/web-readonly-authorization        12
origin/docs/forge-profile-20261017             12
origin/docs/project-state-20261017             12
origin/preview                                 12
```

**Not on `main`** (`git merge-base --is-ancestor 7c08db0 origin/main` → NOT-on-main). `main` is at `4cda9fc`, the Moshi-docs transfer. This is a hygiene concern, not a backup gap: 14 independent pushed refs each contain the full deployed tree.

### 4.1 Nothing source-bearing is gitignored

```
$ git check-ignore -v web/src/App.tsx   → (not ignored)
$ git check-ignore -v web/dist          → (not ignored at HarnessDesk root)
```

`web/.gitignore` ignores only `node_modules/`, `dist/`, `.env`, `.env.*`, `coverage/` — all build products or secrets. Note `!.env.example` is explicitly un-ignored, so the example env file *is* tracked (verified: it appears in the 12-file list). No credential values were read or copied; only the key name `VITE_WORKOS_CLIENT_ID` is recorded.

---

## 5. At-risk inventory

**Untracked source files: 0. There is no at-risk code.**

```
$ git status --porcelain --untracked-files=all | grep -c '^??'
0
```

Ignored paths in the main worktree (2 entries, both artifacts, no source):

| Path | Files | Nature |
|---|---|---|
| `bridge/target/` | 2,968 | Cargo build output (`*.o` 1408, `*.rlib` 165, `*.rmeta` 165, `*.d` 200, `*.json` 226, `*.timestamp` 225) — regenerable |
| `.qualification/` | 197 | Test receipts/logs from prior sessions, not buildable source |

All bridge **source** is tracked (`bridge/src/*.rs`, `bridge/Cargo.toml`, `bridge/Cargo.lock` — 20+ files including `access.rs`, `pty.rs`, `apns.rs`, `lifecycle.rs`). Root `.gitignore` covers only `.build/`, `DerivedData/`, `*.xcuserstate`, `xcuserdata/`, `.DS_Store`, `*.mobileprovision`, `*.p12`, `bridge/target/`, `.qualification/` — no source patterns.

Worktree-level untracked files, all non-source:

- `~/.codex/worktrees/harnessdesk-vercel-preview-deploy/` — 6 files, all under `.vercel/` (project link + prebuilt static output). **0 LOC of source.**
- `~/.codex/worktrees/harnessdesk-pages-preview-7c08db0/` — 2 files.
- `~/.codex/worktrees/harnessdesk-project-state-20261017/` — 1 file.

`.qualification/` is the only item with residual value: the durable receipts referenced by the evaluation docs (e.g. `docs/qualification/2026-09-29-native-bridge.json`, which *is* tracked). The ignored copies under `.qualification/receipts/` are duplicate working copies, not the sole record.

---

## 6. Sibling repository search

```
$ gh repo list KooshaPari --limit 300 --json name,isPrivate,pushedAt
71 repositories total

$ ... select(name|description matching "mosh|roam|clone|term|vercel|pty|ssh")
(no matches)
```

**No repository exists for a mosh clone, roaming terminal, or MoshClone under `KooshaPari`.** All 71 repos enumerated; the closest by domain are `HarnessDesk` (private, the repo under audit), `herdr`, `KCode`, `HeliosLite`, `HarnessDesk`-adjacent landing pages. There is nothing to find because nothing was ever created — consistent with `alternatives.md:11`.

---

## 7. `HarnessDesk-moshi-compat` — a worktree, not a backup or a fork

```
$ cat .git
gitdir: /Users/kooshapari/CodeProjects/Phenotype/repos/HarnessDesk/.git/worktrees/HarnessDesk-moshi-compat

$ git remote -v
origin  https://github.com/KooshaPari/HarnessDesk.git (fetch/push)

$ git rev-parse --abbrev-ref HEAD   → feat/moshi-compat-experiment
$ git rev-parse HEAD               → 2c84eb49c93178066e207848dff849558f40b8ad
$ git status --porcelain           → (clean)
```

- **It is a git worktree of HarnessDesk itself** — `.git` is a 46-byte file pointing into the main repo's `.git/worktrees/`. Same object database, same remote.
- **It is not a separate backup and not a fork.** It shares the parent repository entirely.
- **It is fully pushed:** local `feat/moshi-compat-experiment` and `origin/feat/moshi-compat-experiment` are both `2c84eb49…`. Zero unpushed work.
- **Position vs main:** `git rev-list --left-right --count origin/main...feat/moshi-compat-experiment` → `1  4` (1 commit on main it lacks, 4 commits it has). `git diff --stat main feat/moshi-compat-experiment` → 9 files, 949 insertions. Small, isolated, additive.
- **Its 4 commits:** `0fc1609` qualify isolated synthetic transcript projection; `2affd67` replay corruption and isolation negatives; `b8d8c75` confine synthetic routing and custom state roots; `2c84eb4` reject root aliases and ambiguous route identities.
- Its `README.md` is HarnessDesk's own README (it describes the HarnessDesk client), confirming it is a plain branch worktree with no separate identity.
- Last content mtime: Oct 1 — untouched since the experiment concluded.

---

## 8. Recommended backup plan

**No backup action is required.** Nothing deployed is unbacked, and no unbacked source exists. Koosha may optionally perform these **housekeeping** steps. *These were deliberately not executed — this audit had read-only authority.*

### 8.1 Optional: put the deployed app on `main`

The Production deploy lives only on feature branches. Nothing is lost, but `main` does not contain the deployed app.

```bash
cd /Users/kooshapari/CodeProjects/Phenotype/repos/HarnessDesk
git fetch origin
git log --oneline origin/main..origin/preview -- web/   # review first
# then, at Koosha's discretion, merge or fast-forward main to include web/
```

### 8.2 Optional: retire the 13 duplicate branches that all carry the same `web/`

They are identical in content for `web/` and exist to preserve work-in-progress lanes.

```bash
git for-each-ref --format='%(refname:short) %(objectname:short)' refs/remotes/origin | head -40
# review, then merge-before-delete per branch; use `git push --delete` only
# after confirming each branch's unique work is preserved elsewhere
```

### 8.3 Optional: preserve the ignored qualification receipts

Only if the full raw logs (197 files) are wanted outside the already-tracked summaries.

```bash
cd /Users/kooshapari/CodeProjects/Phenotype/repos/HarnessDesk
find .qualification -type f | head -20          # inspect first
# decide: git add -f, or archive, or accept as disposable
```

### 8.4 Explicitly NOT recommended

- **Do not create a private repo for a "MoshClone" backup.** There is no such code. Creating one would create the appearance of protecting something that does not exist.
- **Do not fork `alvarofranz/moshroom`.** It is GPL-3.0-or-later (`moshroom-baseline.md:9`) and was audited read-only, never cloned. Forking is an architectural decision, not a backup measure.

---

## 9. Open questions

1. **Did a Vercel deploy occur on 2026-10-14?** No evidence. The complete deployment history has 3 records (Oct 15, Oct 17 ×2). If Koosha recalls an Oct 14 deploy, it was deleted from the GitHub record and cannot be verified from here. **Backup impact: none** — any deploy is built from this repository, whose branches are all pushed.
2. **Is the working tree's detached HEAD (`4a77df1`) intentional?** `web/` is absent there. Not data loss, but confusing during future audits. Worth confirming the intended default branch.
3. **Was "MoshClone" a name used in conversation that was never written down?** That is the most likely explanation for its total absence from the repository. If Koosha has a note, scratch directory, or another machine where real code exists, that source was outside this audit's scope and outside the searched paths (`~/CodeProjects`, `~/.codex/worktrees`, `gh repo list`, the Vercel team).
4. **Should `docs/sessions/20261004-moshi-evaluation/` be merged to `main`?** It is on `docs/moshi-evaluation-transfer-20261004` and, via `4cda9fc`, on `main`. Confirmed pushed on both.

---

## 10. Method and integrity statement

**Commands run** (all read-only): `rg`, `git log`, `git ls-tree`, `git ls-remote`, `git fetch <sha>` (object retrieval only, no branch/ref change), `git branch -a`, `git rev-list`, `git rev-parse`, `git diff --stat`, `git status`, `git check-ignore`, `git for-each-ref`, `git worktree list`, `gh api` (deployments, environments, repo list), `vercel project ls` (read-only enumeration), `find`, `ls`, `wc`.

**Not run:** `rm`, `git clean`, `git reset --hard`, `git push`, `git branch -D`, force push, `cargo check`, any build, any repo creation, any PR.

**Files created:** exactly one — `docs/sessions/20261017-moshclone-provenance/00_MOSHCLONE_PROVENANCE.md` (this file). Nothing else on disk was modified. Note this file is currently untracked in a detached-HEAD worktree at `4a77df1`; it will need `git add`/`commit` from a proper branch by Koosha, which this audit had no authority to perform.

**Secrets:** no credential values were read, copied, or written. Only the environment variable *name* `VITE_WORKOS_CLIENT_ID` is recorded.