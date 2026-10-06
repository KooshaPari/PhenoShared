# Hosted PR284 check classification

Read-only inspection2026-10-05Pacific (run logs timestamp2026-10-06UTC).
Local24tests passed; this is separate from hosted failures. No rerun, billing,
settings mutation, install, source repair or merge performed. Current failed list
has9checks, including newly failed Kilo review, rather than the earlier8.

| Check | Observed cause | Classification |
|---|---|---|
| quality | VitePress cannot resolve portfolio-review-dag-status.gif from docs/operations/journey-traceability.md | Existing root-doc asset failure; source and missing asset verified unchanged against origin/main |
| guard(two runs) | Pre-commit mirrors-shellcheck fetch fails128: could not read GitHub Username | Hook bootstrap/repository access failure before source checks; root config unchanged vs main |
| Lint&Format | Trunk action pinned SHA d90b9166660d5e5afae248a58172a3a0e99d56d5 cannot resolve | Root action reference unchanged vs main; no Experiment0 lint output |
| Security Scan | Gitleaks cannot list PR284 commits:403 Resource not accessible by integration | Hosted token permission failure; no detected secret reported in inspected failure |
| Dependency Review | Repository does not support dependency review/graph+AdvancedSecurity prerequisite | Hosted capability failure, not identified dependency vulnerability; no paid upgrade proposed |
| Mergify Merge Queue | Failed third-party service status | Exact rule cause UNKNOWN; dashboard linked, not authenticated/read here |
| Summary | Failed Mergify service status | Exact rule cause UNKNOWN; do not infer source defect or dismiss |
| Kilo Code Review | Current review service failure, third-party review URL | New finding content UNKNOWN here; fresh review-thread inspection needed before readiness claim |

Source evidence:
- CI run37425132084: dependency capability error and gitleaks403.
- Security Guard runs37425132112 and37425130925: fetch authentication error.
- Quality run37425132406: exact missing root docs GIF path.
- Trunk run37425132001: unresolved pinned action at setup.
- PR checks queried via `gh pr checks284 --json name,state,link`.
- `git diff origin/main -- .github/workflows .pre-commit-config.yaml
  docs/operations/journey-traceability.md` empty; missing GIF absent in origin/main.

Latest main run listing contained Dependabot activity, not directly comparable
Quality/Trunk/Guard runs. Therefore prior main hosted result is UNKNOWN; unchanged
root inputs establish provenance, not proof all failures occurred on main previously.
No billing exhaustion found in inspected errors. Successful hosted Python/otherchecks
do not erase failures. Branch required statuses were absent in earlier protection
query; current merge/service policies must be refreshed independently.

No observed failure names an economic_organism Python lint/type/runtime defect in
these Actions logs. Third-party fresh Kilo review remains unresolved evidence, not
an assumption that Experiment0 is clean. Existing resource/subsidy/receipt boundaries
and local24tests are source/local proof only, not hosted convergence or economic value.
