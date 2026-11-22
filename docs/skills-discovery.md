# Skills discovery: proven, not assumed

Six skills are installed for this machine: `cost-discipline`, `fleet-ops`,
`guardrails`, `placement-policy`, `session-handoff`, `worktree-hygiene`.

This page records, per harness, the command that proves a skills directory is
actually read, and whether all six names are reachable. Commands are shown as
run on this host (Windows, `cmd.exe`). Everything below is reproducible.

## Summary

| Harness | Directory read | All six reachable | Verdict |
|---|---|---|---|
| Jcode / KCode | `~/.jcode/skills/<name>/SKILL.md` | yes | **PASS** |
| Codex | `~/.codex/skills/<name>/SKILL.md` (root `r0`) | no: catalog capped at 339 entries | **PASS (discovery) / FAIL (5 of 6 reachable)** |
| OpenCode | `%APPDATA%\opencode\skills\<name>\SKILL.md` | yes | **PASS** |

Copies installed in all three roots are live. None are dead weight.

## Jcode / KCode: PASS

Discovery rule is embedded in the binary itself:

```
> rg -a -o --no-filename ".{0,30}[.\\/]jcode[\\/]skills.{0,30}" \
    C:\Users\koosh\AppData\Local\jcode\bin\jcode.exe | sort /unique
- ~/.jcode/skills/<skill-name>/SKILL.md (global
#). Install it into ~/.jcode/skills/
s loaded. Add skills under `~/.jcode/skills/<name>/SKILL.md` or the works
```

The same rule is stated in the bundled `README.md` (via `jcode_docs`):

> Skills are not all loaded on startup. ... The agent has a skill tool for you
> to manually activate a skill at anytime.

Reachability proof is the harness's own catalog: the `## Available skills`
block injected into every Jcode session lists all six names. That block is
visible in the system prompt of any Jcode session, including the session that
wrote this page.

Directory check:

```
> dir /b %USERPROFILE%\.jcode\skills | findstr /i "cost-discipline fleet-ops guardrails placement-policy session-handoff worktree-hygiene"
cost-discipline
fleet-ops
guardrails
placement-policy
session-handoff
worktree-hygiene
```

Discovery scope is `~/.jcode/skills` (global) plus `./.jcode/skills` (project).
There is no config key to add: the directory is the registration.

## Codex: PASS for discovery, FAIL for reachability of 5 of 6

Codex renders its model-visible skill catalog locally, which makes this
checkable without a model call:

```
> codex debug prompt-input "probe" > %USERPROFILE%\Agents\scratch\codex-prompt-input.json
```

The JSON contains a `<skills_instructions>` block naming every root:

```
### Skill roots
- `r0` = `C:/Users/koosh/.codex/skills`
- `r1` = `C:/Users/koosh/.agents/skills`
- `r2` = `C:/Users/koosh/.codex/skills/.system`
...
```

So `~/.codex/skills` is authoritative and our copies are real. Each skill also
appears twice, once under `r1` and once under `r0`.

The catalog is **capped**. Counting entries and taking the last one:

```
> rg -o --no-filename -- "\- [a-zA-Z0-9:_.-]+: \(file: r" codex-prompt-input.json > cx-entries.txt
> find /c /v "" < cx-entries.txt
339
> powershell -NoProfile -Command "Get-Content cx-entries.txt -Tail 1"
- dispatch: (file: r
```

Per-name result inside that catalog:

```
> for %n in (cost-discipline fleet-ops guardrails placement-policy session-handoff worktree-hygiene) do @(rg -c --fixed-strings -- "- %n: (file: r" codex-prompt-input.json >nul && echo %n PRESENT || echo %n ABSENT)
cost-discipline PRESENT
fleet-ops ABSENT
guardrails ABSENT
placement-policy ABSENT
session-handoff ABSENT
worktree-hygiene ABSENT
```

`cost-discipline` sorts before `dispatch`, so it survives the cut. The other
five sort after it and never reach the model. They are on disk, correctly
formed (`name:` and `description:` frontmatter verified), and simply not
advertised.

Workarounds, in order of cost:

1. `features.omit_skill_descriptions=true` (`codex -c features.omit_skill_descriptions=true`)
   drops the descriptions, which is what makes the block long. That fits far
   more names into the same budget.
2. `skill_search` is a stable feature, so the model can search the catalog when
   it is not advertised by name.
3. Name the skill explicitly in the prompt (`$worktree-hygiene`) so it is read
   from `~/.codex/skills` regardless of the advertised list.

Verdict: the directory is read (PASS). Five of six skills are unreachable by
name with current defaults (FAIL), and the cause is the catalog cap rather
than placement.

## OpenCode: PASS

OpenCode exposes the catalog directly:

```
> opencode debug skill
```

Entries carry the resolved location, for example:

```
"name": "worktree-hygiene",
"location": "C:\\Users\\koosh\\AppData\\Roaming\\opencode\\skills\\worktree-hygiene\\SKILL.md",
```

Presence check across all six outside an editor:

```
> for %n in (cost-discipline fleet-ops guardrails placement-policy session-handoff worktree-hygiene) do @(rg -c --fixed-strings -- "\"%n\"" opencode-skills.json >nul && echo %n PRESENT || echo %n ABSENT)
cost-discipline PRESENT
fleet-ops PRESENT
guardrails PRESENT
placement-policy PRESENT
session-handoff PRESENT
worktree-hygiene PRESENT
```

`opencode debug paths` reports `config  C:\Users\koosh\AppData\Roaming\opencode`,
so the `skills` directory under that config root is the live one.

Verdict: **PASS**. The copy under `%APPDATA%\opencode\skills` is not dead
weight and must not be removed.

## What changed as a result

- No skill copies were removed. All three directories are read by their
  harness.
- The earlier assumption that Codex has no `SKILL.md` concept was wrong. It
  does, with roots at `~/.codex/skills` and `~/.agents/skills`. The real defect
  is catalog truncation, documented above.
- The assumption that OpenCode has no skills surface was also wrong.
  `opencode debug skill` is the supported way to verify it.
