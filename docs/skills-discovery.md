# Skills discovery: proven, not assumed

Six skills are installed for this machine: `cost-discipline`, `fleet-ops`,
`guardrails`, `placement-policy`, `session-handoff`, `worktree-hygiene`.

This page records, per harness, the command that proves a skills directory is
actually read, and whether all six names are reachable. Every claim below was
reproduced on this host. Where a workaround was tested and failed, it is
recorded as failed rather than left as advice.

## Summary

| Harness | Directory read | All six reachable | Verdict |
|---|---|---|---|
| Jcode / KCode | `~/.jcode/skills/<name>/SKILL.md` | yes | **PASS** |
| Codex | `~/.codex/skills` (root `r0`), `~/.agents/skills` (`r1`) | only `cost-discipline` is advertised; the other five are excluded by a context budget | **PASS (discovery) / FAIL (advertised catalog)** |
| OpenCode | `%APPDATA%\opencode\skills\<name>\SKILL.md` | yes | **PASS** |

No skill copy was removed. All three roots are live.

## Jcode / KCode: PASS

The discovery rule is embedded in the binary:

```
> rg -a -o --no-filename ".{0,30}[.\\/]jcode[\\/]skills.{0,30}" ^
    C:\Users\koosh\AppData\Local\jcode\bin\jcode.exe | sort /unique
- ~/.jcode/skills/<skill-name>/SKILL.md (global
#). Install it into ~/.jcode/skills/
s loaded. Add skills under `~/.jcode/skills/<name>/SKILL.md` or the works
```

The bundled `README.md` (via `jcode_docs`) states the same contract:

> Skills are not all loaded on startup. ... The agent has a skill tool for you
> to manually activate a skill at anytime.

Reachability is visible in the `## Available skills` block that every Jcode
session receives in its system prompt. All six names are listed there.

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

Scope is `~/.jcode/skills` (global) plus `./.jcode/skills` (project). The
directory is the registration; there is no config key to add.

## Codex: directory is read, catalog is budget-capped

Codex renders its model-visible skill catalog locally, so this is checkable
without a model call:

```
> codex debug prompt-input "probe" > %USERPROFILE%\Agents\scratch\codex-prompt-input.json
```

The JSON contains a `<skills_instructions>` block that names every root:

```
### Skill roots
- `r0` = `C:/Users/koosh/.codex/skills`
- `r1` = `C:/Users/koosh/.agents/skills`
- `r2` = `C:/Users/koosh/.codex/skills/.system`
...
```

So `~/.codex/skills` is authoritative and our copies there and under
`~/.agents/skills` are real, duplicated per root.

### The catalog is cut by a context budget, not by entries or by root

Measured on the file above:

```
entries=339
last=dispatch root=r1
roots=r2:4 r1:159 r0:158 r3:7 r17:1 r4:1 r6:1 r5:1 r8:3 r7:1 r18:3
hasDescColon=False
```

Codex states the reason itself on stderr of any real session:

```
warning: Exceeded skills context budget. All skill descriptions were removed
and 1097 additional skills were not included in the model-visible skills list.
```

So the numbers are: **339 advertised + 1097 excluded = 1436 candidate entries**.
The block carries names and paths only (`hasDescColon=False`); descriptions are
already stripped from it.

The cap is **not per-root**. If it were, each root would be listed fully. Here
both global roots stop at the same alphabetical boundary (`dispatch`, the last
entry, under `r1`) and contribute near-equal counts (r1:159, r0:158) because
each skill appears once per root. The exclusion is one budget applied to the
merged, alphabetically ordered list.

Per-name result inside the advertised catalog:

```
> for %n in (cost-discipline fleet-ops guardrails placement-policy session-handoff worktree-hygiene) do @(rg -c --fixed-strings -- "- %n: (file: r" codex-prompt-input.json >nul && echo %n PRESENT || echo %n ABSENT)
cost-discipline PRESENT
fleet-ops ABSENT
guardrails ABSENT
placement-policy ABSENT
session-handoff ABSENT
worktree-hygiene ABSENT
```

`cost-discipline` sorts before `dispatch`; the other five sort after it and are
among the 1097 excluded. They are on disk with valid frontmatter; they are
simply not advertised.

### Workaround 1 (`features.omit_skill_descriptions`) does nothing: tested, failed

```
> codex -c features.omit_skill_descriptions=true debug prompt-input "probe"
entries=339
last=dispatch root=r1
roots=r2:4 r1:159 r0:158 r3:7 r17:1 r4:1 r6:1 r5:1 r8:3 r7:1 r18:3
hasDescColon=False
cost-discipline=PRESENT
fleet-ops=ABSENT
guardrails=ABSENT
placement-policy=ABSENT
session-handoff=ABSENT
worktree-hygiene=ABSENT
```

Identical entry count, identical root distribution, identical exclusions. The
flag is a no-op for this purpose in this build, and it cannot help anyway
because the advertised block already contains no descriptions. Do not cite it
as a fix.

### Workaround 2 (`skill_search`) is not available: tested, failed

`codex features list` reports `skill_search  stable  true`, but the tool is not
exposed to the model in this build. Probe:

```
> codex exec -m gpt-6-luna --skip-git-repo-check --dangerously-bypass-hook-trust ^
    "Use the skill_search tool, if you have one, to search for the skill named worktree-hygiene. ..."
1. No, I don't have a `skill_search` tool.
2. Query: `worktree-hygiene`
3. No result or path returned.
```

The model also has no other catalog-search tool. Treat `skill_search` as absent
until a build exposes it.

### Workaround 3 (name the skill explicitly) works: tested, passed

Codex's own skills instructions tell the model to use a skill that the user
names with `$SkillName`, and to read the file from the root when it is missing
from the advertised list. Probe:

```
> codex exec -m gpt-6-luna --skip-git-repo-check --dangerously-bypass-hook-trust ^
    "Use the $worktree-hygiene skill: open its SKILL.md and reply with its first markdown heading, then on a second line the number of numbered sections."
# worktree-hygiene
7 numbered sections
```

That matches `~/.codex/skills/worktree-hygiene/SKILL.md` exactly, so an
unadvertised skill is still reachable when named. This is the only workaround
that reproduces.

### Incidental finding: three skills fail to load at all

Codex logs, from both roots:

```
ERROR failed to load skill C:\Users\koosh\.codex\skills\copilot-agent\SKILL.md: missing YAML frontmatter delimited by ---
ERROR failed to load skill C:\Users\koosh\.codex\skills\cursor-agent\SKILL.md: missing YAML frontmatter delimited by ---
ERROR failed to load skill C:\Users\koosh\.codex\skills\forge-agent\SKILL.md: missing YAML frontmatter delimited by ---
```

Those three are not ours, and `~/.codex/skills` is not ours to prune. Recorded
here so nobody mistakes the shared directory for a clean one.

### Fix within our control

- Name the skill explicitly (`$worktree-hygiene`) when it matters. Proven above.
- Do not prune `~/.codex/skills` or `~/.agents/skills`: they are shared, hold
  other people's 700+ skills, and pruning them would be a destructive change to
  data we do not own.
- Do not claim `omit_skill_descriptions` or `skill_search` as working
  workarounds. Both were tested and neither reproduces.

## OpenCode: PASS

OpenCode exposes the catalog directly:

```
> opencode debug skill
```

Entries carry the resolved location:

```
"name": "worktree-hygiene",
"location": "C:\\Users\\koosh\\AppData\\Roaming\\opencode\\skills\\worktree-hygiene\\SKILL.md",
```

Presence check across all six:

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

## Corrections made to this page

- The first version recommended three workarounds for Codex. Two of them
  (`omit_skill_descriptions`, `skill_search`) were tested and do not work in
  this build; they are now recorded as failed tests, with the commands and
  output. The third was tested and works.
- The first version described the cap as "339 entries". It is a context budget:
  339 advertised plus 1097 excluded.
