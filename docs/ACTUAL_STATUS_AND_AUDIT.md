# Actual implementation status and defect audit

## What changed in this build

The previous passing suites did not prove the release was safe for a blind nontechnical handoff. This revision found and corrected actual gaps: project verifier modules were bundled into the consumer script despite separate navigation; a frozen prototype clock could mislabel old content; each viewer inherited another person's Wallet/membership defaults; and DNS validation was not bound to the network connection. New behavior cases and package boundaries now cover these defects.

The consumer and private project bundles now have separate dependency closures. The public Drop cannot serve the project HTML/JS. Wall-clock state governs freshness and expiry. Public seed records identify real merchants/products but begin as dated, unqualified references, not confirmed live observations. Wallet starts empty, memberships false, and imports require ownership review. Legacy browser state is preserved under its old key, not silently migrated into another person's account.

The URL fetcher uses exact allowed hosts, approved-host configuration, validated/pinned public DNS, TLS hostname verification, a total timeout, redirect checks, body limits and typed failures. Empty/missing values do not become zero; generic/multiple/aggregate offers do not establish exact selected-variant price or stock. The API remains disabled by default because this code is not a distributed, authenticated, rate-limited production acquisition service.

The capture path preserves a resolved retailer URL and the original creator URL separately. Local fallback keeps the user's intent without claiming successful resolution. Three unsigned extension targets pass the shared minimal capture contract. A handoff opens a review form rather than silently enrolling a watch. The mobile Saved toolbar was corrected after a responsive regression; the failed run is retained. UI tests now identify the selected item's ID rather than assume visual sort order equals storage order, and exercise the actual deletion-confirmation dialog.

## Capability ledger

| Capability | Actual implementation | Qualification / missing work |
|---|---|---|
| Shopping Home/6 views | Executable TS/DOM; local save/edit/sort/lifecycle/Wallet/follow/import/export | Narrow Chromium DOM tests; actual-origin browser persistence/CSP and Safari/iOS remain untested in this environment |
| User privacy boundary | No private founder Wallet/card/membership defaults; code fields not accepted | Real auth, encrypted secret storage, account isolation and deletion remain production work |
| Product data | Real source URLs and historical source-reported references with explicit unqualified status | No universal product catalog; source snapshots are not fresh exact-variant quotes |
| Source HTTP functions | Actual Node functions with bounded controlled fetch, default disabled | No hosted Vercel pass; live selected-variant acquisition not qualified; cannot advertise monitoring |
| Notifications | Rule/episode/reference replay and local records | No email provider, closed-browser scheduler or guaranteed delivery |
| PWA | Web manifest and shell-only service worker | Actual installation/update/offline/push behavior on iOS not qualified; no background crawler |
| Safari/Chromium/Firefox capture | Real shared JS with separate manifests and unsigned packages | No real extension-runtime/signing/distribution pass; browser administration blocked this runner's extension inspection |
| Project rubric | Private original39 requirements plus full main-spec registers and fail-closed release grader | Reference tests are not complete requirement proofs or independent review |
| Final application family | Lifecycle and migration contracts | Next/Expo production code, native iOS share target and Android app are not delivered as fictional shells |
| Backend languages | Same bounded eligibility kernel in TS/Node, Python and Go measured | No application benchmark; Rust/Bun adapters not executed; no native/UI performance extrapolation from Linux kernel |
| Commercial/purchase | Full E0–E4 design and qualified rollout plan | No affiliate approval, rewards funding, insurance/protection product, actual purchase or proxy service |

## Environmental results are not software passes

The local Node HTTP server served the compiled files and API defaults to an HTTP client. Chromium navigation to localhost returned an administrator policy block. The browser extension manager was also blocked. Those restrictions were not bypassed. DOM tests instead ran an explicitly isolated document with mocked Storage and remote-media delivery. This is useful UI evidence but cannot establish real-origin persistence, CSP runtime, service-worker behavior or hosted Vercel routing.

The offline profile intentionally remains blocked until that actual-origin evidence exists. The narrower reference profile can pass without mislabeling the missing integration. Safari, Firefox, Apple signing, native iOS, live sources, production data and mail require new receipts on the exact release artifacts. This package does not include a hosted URL or a paid deployment.

## What the sibling may validate now

Use the packaged preview for comprehension, navigation, manual capture, variant editing, price-evidence interpretation, personal-value entry burden and retailer-follow preferences. Use real shopping needs and permitted public URLs. Do not enter secrets. Do not ask the owner to certify backend reliability, legal classification, cryptography or marketplace completeness. V2 decision compression can be evaluated as a clearly labeled structured concept/concierge task, not by falsely displaying a completed live broad search.
