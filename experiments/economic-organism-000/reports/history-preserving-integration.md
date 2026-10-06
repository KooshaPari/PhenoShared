# History-preserving integration: proposed route, no server write

Read-only fetch/protection/thread inspection2026-10-05. No merge, main update,
dry-run acceptance claim, policy change, force push, squash or rebase performed.
An initial fetch populated FETCH_HEAD without the feature tracking ref; explicit
remote refspec fetch then recovered the refs below without source mutation.

| Fact | Verified evidence |
|------|-------------------|
| origin/main |89aed03ff1afd3339f21fa4d2f890b9ae2386687 |
| origin/feat/economic-organism-000 |dae49a58888e7fe8d64430758afaf62e70997ddd |
| main ancestor of feature |git merge-base --is-ancestor exit0 |
| Merge commits in range |git rev-list --merges returned none |
| Preserved ordered commits |f4023cc -> e4a55a6 -> dae49a5 |
| Review threads |0 unresolved of6 |
| Hosted PR state |OPEN/MERGEABLE, mergeStateStatus UNSTABLE in prior fresh check |

A normal non-force fast-forward update of main to this descendant would preserve
all existing commit objects/SHAs and linear ancestry. This is a graph property,
not evidence that GitHub will accept the server write. No trial main update occurred.

Current protection response: linear history, conversation resolution and admin
 enforcement enabled; force pushes/deletions disabled. No required status-check or
pull-request review field returned; rulesets endpoint returned[]. The response does
not establish a PR-only merge rule, but missing fields are not an exemption from
server checks or additional organizational permissions. Hosted failures remain
unconverged; routine Git authority is not a commercial-test publication grant.

Before any future update: fresh-fetch refs, verify approved exact payload/hash,
head and ancestor relation, absence of merge commits, current protection/rulesets,
all applicable required checks/reviews/conversation gates and specific publication
authority. Use an ordinary non-force main ref update only if the server accepts it.
A normal merge commit cannot satisfy the current linear-history constraint.

If main advances outside feature ancestry, or server rejects the update, HOLD.
Do not rewrite/rebase/squash commits, force push, disable protection, use admin bypass
or infer permission from role. A future branch-state change needs a newly reviewed
history-preserving plan; this receipt does not authorize a workaround.

The passive offer is separate from integration of Experiment0 implementation.
Its exact timestamp-only template remains unsigned/unsent; approval lasts1hour,
literal end bounds exposure to<=48hours, and cleanup is a pending normal PR followed
by the same permitted ancestry-preserving route. Server acceptance remains UNKNOWN
until an authorized normal attempt succeeds. If later policy clearly requires PR-only
merging incompatible with this route, record the exact rule and request that bounded
policy decision; no such rule is proven by this current receipt.
