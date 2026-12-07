# Revive consolidation note

This archive holds the herdr-revive dialog mod at `mods/herdr-revive`, plus the
OCGO console mod at `mods/ocgo` and the appcenter discovery mod at
`mods/appcenter`. All revive work is consolidated here under
`KooshaPari/PhenoShared`; there is no separate revive repo as the home.

Sources (local `herdr-revive-hc` main tree, commit `b194634de305ac28d79efc60663ba603304ca4ac`):

- OCGO console mod merged as `7ff36df53511ed06ba3c2f3c22df645775f91e99`
  (`feat(mods): add the ocgo console mod (#5)`), source branch commit
  `2beeea0eb96edcfa5159f7e5de764f580dfc89ec` (`feat/ocgo-console-mod`).
- Appcenter discovery mod merged as `e27820b023e856c3921e54fc3823b8e5a0f03569`
  (`feat(mods): add the appcenter discovery mod (#6)`), source branch commit
  `2386a6e053aa2e3d45dcd610cde95822afda9dc1` (`feat/appcenter-discovery-mod`).

Copied verbatim from source `main`, including fixtures, tests and package files.
Validation: `node test/ocgo.test.mjs` (24 pass) and
`node test/appcenter.test.mjs` (22 pass). No Rust build or workspace gate was run.
