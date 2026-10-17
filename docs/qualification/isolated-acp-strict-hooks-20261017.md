# Isolated ACP qualification Lefthook repair

This forward-only repair retains the original bypass and disclosure commits.
It adds a narrow real pre-commit gate for offline ACP qualification. It does not
claim bridge, Swift, device, GUI, release, or full-product validation.

## Placement and installation

Independent clone:
`/Users/kooshapari/CodeProjects/Phenotype/repos/HarnessDesk-wtrees/isolated-acp-strict-hooks-20261017`.
Branch: `codex/isolated-acp-strict-hooks-20261017`.
Parent: `95f19d9b0708db1d55ed7f3de7a54e219d09fa69`.
The clone has its own `.git`, so installing hooks does not modify any existing
worktree's shared Git hooks, harness settings, or global configuration.

Tracked `lefthook.yml` configures pre-commit to execute
`python3 tools/qualification/check_staged_acp.py` on every commit.
Installation command: `lefthook install` (version 2.1.9). There is no hooksPath
override. Installed `.git/hooks/pre-commit` SHA256:
`ed941f1384e87e05358b658722a0e06fee64921e1a3348f5830c61bcf7335a51`.
Other clones must run `lefthook install` explicitly; tracked YAML alone does not
activate their hooks. This scope applies equally to Jcode, Codex and Forge when
they use an installed clone; no individual harness configuration was changed.

## What actually runs

The gate first executes `git diff --cached --check` and records `git write-tree`.
It exports the full Git index using `git checkout-index` into an owned temporary
snapshot, removes PYTHONPATH/PYTHONHOME, and runs:

```
python3 -I -m py_compile tools/qualification/isolated-acp.py tools/qualification/test_isolated_acp.py tools/qualification/check_staged_acp.py
/usr/bin/xcrun clang -isysroot /Applications/Xcode.app/Contents/Developer/Platforms/MacOSX.platform/Developer/SDKs/MacOSX26.sdk -Wall -Wextra -Werror -fsyntax-only tools/qualification/isolated-acp-probe.c
python3 -I -m unittest discover -s tools/qualification -p test_isolated_acp.py -v
```

Any command failure prevents commit. Staged contents, including unchanged ACP
implementation files from PR 23, are tested regardless of which paths changed.
No real adapter is launched by the hook. The safety suite uses controlled owned
scratch files and compiles a tiny POSIX helper locally.

## Independent positive and negative controls

`lefthook run pre-commit` passed: all seven safety tests, Python compilation,
strict C syntax diagnostics and cached whitespace checks passed against index
tree `aa736e0af66f9cfd2a08e023d9b6bc789ec8c39f` before this report was staged.

An independent temporary GIT_INDEX_FILE copied the real index. Only its C blob
was replaced with `#error intentional_staged_negative_control`. The worktree C
file remained valid and unchanged. Running the actual Lefthook pre-commit gate
against that index exited 1, and clang reported that exact staged error. Thus
unstaged valid content did not mask invalid staged implementation. The real
index remained at the original tree above. Temporary negative index was removed.

Private negative output:
`~/.local/state/harnessdesk-heartbeat/audit/isolated-acp-strict-hook-negative-20261017.txt`,
SHA256 `125fd9dfdd1d3696759cd3261cf5b1660ad0d1b5a39715d53d0529d87fc8f6d6`.
The normal git-commit wrapper is used for the repair commit with no skip,
no-verify, hooksPath override, or history rewrite; its actual hook output and
Git Trace2 events are preserved in the same private audit directory.

The original OS controls/discovery evidence is retained separately. Passive
load still failed in prior evidence; this hook change does not repair or qualify
runtime replay. No deployment, merge, push, PR publication, or global install is
performed by this task.

## Normal-wrapper commit proof

Repair commit `a3cb976db171a58abf102bfd450c25fd9a4ad0ec` was created by the
normal git-commit wrapper with all commands above passing, seven tests passing,
and staged tree `ec3300a4ab3cab4bc8332394851f85386259c6ff`.
Trace2 records an actual child hook `pre-commit`, argv `.git/hooks/pre-commit`.
Private output `isolated-acp-strict-hook-commit-20261017.txt` SHA256:
`a4f924fd14c7bf33fe9630bd59cd3072fd4e5bc811d7045608f3ccb1024c25d8`.

A second negative control invoked the normal git-commit wrapper with the same
invalid C blob staged only in a temporary index. The installed hook ran, clang
reported the deliberate staged error, commit exited 1, and HEAD remained exactly
`a3cb976db171a58abf102bfd450c25fd9a4ad0ec`. No bad commit was created.
Private output `isolated-acp-strict-hook-negative-commit-20261017.txt` SHA256:
`3e33c41e0b8354c67b1363c60a68e42280f686878cfee2a50c341fda12523021`.
This proves both the hook command and its actual normal-commit wiring reject
corrupted staged code, independently of the valid worktree copy.
