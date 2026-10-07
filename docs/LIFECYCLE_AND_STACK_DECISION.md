# Lifecycle and stack decision — ADR-STACK-013

**Status:** implementation recommendation for this venture, not a claim that these frameworks are already installed or qualified. **Decision owner:** venture owner, supported by the named technical reviewer. **Date:** 5 October 2026. The current deliverable remains a dependency-light TypeScript/DOM Drop; the production recommendation is a family of platform-appropriate clients sharing behavioral contracts.

## 1. Design forces and the decision

Shopping Home is a destination for resolving shopping intent, not merely an embedded mobile utility. Public product pages and search need accessible web semantics; a Safari/Chromium extension needs browser APIs; an iOS application needs a native-feeling interaction and OS integration. Those responsibilities do not justify forcing one renderer onto every surface.

Select **React DOM/Next.js for the web and PWA, WXT with conventional web UI for maintained extensions, and Expo/React Native for a later iOS-first native application**. Share TypeScript domain behavior, schemas, generated API clients, state transformations, event semantics, design tokens and acceptance vectors. Keep web components and native components distinct where platform conventions differ. Standard Node on a supported pinned release is the initial control plane. PostgreSQL owns durable relational state. Isolated HTTP/browser workers own acquisition. Python is a data/ML worker option. Go or Rust substitutes a measured component, never the whole product by default. [S35–S45]

This is not a 100% reuse promise. Pure domain packages must have no DOM, browser-storage, Node filesystem or native-framework imports. A desktop comparison table, Safari popup and native bottom sheet share a view model, not necessarily JSX. Secure storage, notification, deep-link, permission and screen-reader behavior require platform adapters and platform tests. Native navigation performance cannot be extrapolated from a desktop DOM screenshot.

## 2. Client decision matrix

The entries below are design judgments under this project's constraints, not benchmark scores or measured framework quality. A framework's support claim must still be qualified with the exact release and native integration used.

| Candidate | Public web / PWA and accessible content | Safari / Chromium / Firefox extensions | iOS-first native integration | Portability and principal tradeoff | Disposition |
|---|---|---|---|---|---|
| React DOM + Next + WXT + Expo/RN | Strong DOM/SSR/static patterns; PWA via explicit service worker | Conventional web extension code; target manifests remain separate | Native UI with Swift/Objective-C escape hatches; app extensions need explicit targets | Shares TS contracts and behavior, but not every UI component. More than one UI runtime is intentional | Recommended lifecycle family |
| Expo/RN-Web across the site | Useful app-oriented shared components; verify public rendering, semantics and SEO | Separate DOM popup/content integration still required | Strong native path | Can overfit desktop commerce to mobile primitives; evaluate a real comparison page before adopting | Viable alternate for an app-heavy authenticated site |
| React web + Capacitor | Reuses DOM/PWA directly | Same web ecosystem | Native plugins around a web UI; specialty targets still need native work | Fast wrapper path; touch, keyboard, offline, memory and App Review must be measured | Time-bounded beta option, not an assumed final mobile architecture |
| Flutter | App-centric web is supported; text/document-centric public content is not its strongest fit | Conventional JS integration remains a separate subsystem | Strong mobile UI; platform channels for native features | Dart code introduces a second domain implementation; share contract fixtures, not assume TS transpilation | Revisit only if mobile interaction benefits outweigh web/extension duplication |
| Kotlin Multiplatform with native/Compose UI | Core shared logic and JS have distinct maturity from Compose web | Conventional browser-extension ecosystem still needed | Strong Kotlin shared logic with platform-specific UI option | Compose web/Wasm is documented as Beta; core KMP stability is not equivalent to web-renderer maturity | Strong mobile alternative; weaker whole-venture fit now |
| Tauri | Wraps web UI using platform webviews; public website remains separate | Not itself a browser-extension distribution system | Swift/Kotlin plugin/native integration possible | Adds Rust/native shell responsibilities; small app size does not establish mobile UX or store acceptance | Candidate only for a justified future desktop utility |
| SwiftUI + Kotlin native clients | Separate web application necessary | Separate browser extension still necessary | Greatest platform-specific control | Highest independent UI/testing burden; can still share OpenAPI and language-neutral behavior vectors | Use for a narrow native module or replace an RN screen after measured failure, not a speculative full rewrite |

Do not freeze a five-year framework version in a handoff. Freeze the behavior, record an exact tested dependency lock for each release, and maintain supported versions. The current prototype's compiler/runtime receipts describe this environment; they do not authorize production on an obsolete patch. The Next/PWA, Expo app-extension and browser distribution documents are input to implementation qualification, not badges that make the entire stack production-ready. [S36, S38, S41]

## 3. Backend selection by workload

| Candidate | Suitable work here | Important limit | Trigger for adoption |
|---|---|---|---|
| TypeScript / Node | Authenticated API, private workspace, quote rules, source orchestration, typed integration | CPU-bound work can block request responsiveness; memory and lifecycle need measurement | Initial baseline; separate bounded workers and measure actual end-to-end workload |
| TypeScript / Bun | Potential drop-in runtime for compatible TS services | Hosting/runtime maturity, SDK, tracing and Node compatibility vary; Vercel documentation currently marks its Bun runtime Beta | Pass identical contract, security, recovery and production workload tests; measured savings after migration cost |
| Go | High-volume network scheduling, streaming ingestion, bounded workers, CPU eligibility kernels | Introduces a second implementation language; faster kernel does not speed a merchant's response | Profiling identifies expensive CPU/allocation work; equivalent oracle passes; rollback and dual-run comparison qualified |
| Rust | Hardened parsing or high-value compute kernel; suitable native/Wasm bridge where necessary | Engineering/review and operational complexity; memory safety does not prevent semantic errors or SSRF | A measured bottleneck or security boundary earns it; review unsafe/FFI surfaces and all dependency contracts |
| Python | Forecasting, matching experiments, model training, evaluation, data analysis | Interpreter/native-extension/threading behavior differs; free-threading is not universal compatibility or guaranteed speed | Data/ML needs justify it; use isolated versioned worker interfaces and recorded dependencies |

Avoid universal claims such as “Rust is 10x faster” or “the backend can trivially be transpiled.” Each runtime may use different data structures, event loops, libraries and I/O paths. A translation agent must preserve integer money, null semantics, timezones, identifier normalization, error classification, cancellation, idempotency and concurrency—not merely translate syntax. [S42–S44]

## 4. Prototype-to-production reuse contract

| Asset | Reuse class | Required evidence before reuse |
|---|---|---|
| Human intent, decisions and scope | Direct authority subject to approved changes | Source trace and unresolved decisions retained |
| Behavioral vectors and semantic oracle | Direct, protected | Same vector IDs; no weakened expected result during migration |
| Pure TS domain rules | Direct where runtime-compatible | Domain isolation lint, deterministic tests, platform serialization/clock checks |
| OpenAPI/schema/event contracts | Generated clients; language-neutral meaning | Consumer-driven and producer contract checks, error cases, backwards compatibility |
| Design tokens | Shared values, platform-specific rendering | Contrast, typography, Dynamic Type, layout, motion and touch checks |
| Hooks/view models | Selective reuse | No DOM/native assumptions in portable boundary |
| Vanilla Drop DOM/CSS | Reference or mechanical port, not final code guarantee | Reimplement in components; compare task completion and accessibility, not only pixels |
| Browser-local storage | Replaceable preview adapter | Export/migrate with validation, duplicates/conflict policy, rollback; no credentials transferred |
| Source snapshots | Conditional reuse | Provenance, regional context, freshness and retention/use rights |
| Simulator/replay adapters | Keep for regression | Clearly synthetic; never used as production inputs or qualified source evidence |
| Native share, Keychain, app groups, Safari packaging | Platform-specific work | Real signed app and device tests, interruption and permission-denial cases |

The next substantive app build should extract the current domain code into `packages/domain`, then introduce Next/React shells and authenticated API adapters. Do not spend another cycle recreating an enormous single-file UI. Do not discard the current behavioral work just because the renderer changes. There is no scheduled “rewrite the platform” milestone: each component is substituted behind tested contracts.

## 5. Lifecycle sequence and acceptance

1. **Owner-preview Drop:** browser-local intent, dated real-source references, clear unavailable states, no private seeded credentials. A public deployment is a publishing event, not production readiness.
2. **Foundation alpha:** pin the web stack; implement account ownership and isolated DB access; one real permitted exact-variant observation → durable history → correctly explained in-app event. Native and global-search work are not prerequisites for this loop.
3. **Apple-first capture qualification:** Safari macOS/iOS and Chromium macOS capture packages; safe receiver, permission denial, variant review, browser/app boundary. Firefox desktop follows the same contract at secondary priority. Native iOS share remains a separate target.
4. **Operated beta:** durable scheduler, actual email, restore, deletion, independent security review, source rights and tested coverage, staffed exceptions. A ten-shopper cohort tests usability, not statistical market truth.
5. **Decision-service experiment / V2:** separately qualify exact cross-store identity and a bounded real comparison. Show recommended/alternative/all with known scope; evaluate whether effort fell without harming decision quality. A concierge/manual source is labeled assisted.
6. **Native iOS:** Expo/RN with real native capability spikes; preserve web account/state via API. macOS needs no new native desktop app unless measured use justifies it. Android native follows evidence, not stereotypes about user proficiency.
7. **Scale:** replace expensive worker components only after measurement; dual-run on held-out fixtures and shadow observations; detect disagreement before promotion.
8. **Mature operation:** periodic dependency/browser/source requalification, source retirement, account/export/exit path, abuse response and commercial reconciliation remain funded work. “Finality” means durable ownership and controlled change, not a frozen unmaintained app.

## 6. Performance decision method

The kit includes a reproducible **synthetic stateless watch-eligibility kernel** in Node, Go, Python and Rust source. It is not the full watch state machine. Installed Node, Python and Go were run against identical inputs/checksums. Rust/Bun were not run where tools were absent. The measurement uses warm-up and repeated batch timing; it does not manufacture request p95/p99 from nine batch samples. RSS is process high-water memory from Linux `/proc`, not a cloud bill or mobile footprint. Python is run in isolated/no-site mode to avoid instrumentation startup contamination.

Before choosing another runtime, benchmark `API + auth + DB`, source normalization, bounded HTTP fan-out, queue lease/replay, route ranking, cold start, image/media transfer, and actual user-device rendering separately. Use fixed manifests for dataset, version, hardware, worker count, connection pools, cache state, compiler flags, warm-up, concurrency and elapsed horizon. Freeze expected outputs before optimizing. Publish failures and timed-out requests in the denominator. Compare realistic deployment units and engineering/maintenance costs, not only operations/second.

Amdahl's bound is useful only as a labeled scenario: if fraction `f` of total latency is improved by factor `s`, total speedup is at most `1 / ((1-f) + f/s)`. It does not predict tail latency under queues, network calls, CPU contention, JIT or cold starts. A 40x kernel win affecting only 5% of a sequential request gives roughly 1.05x total speedup, not 40x. Frontend framework translation requires physical-device evidence; backend language ratios cannot prove iOS scroll or interaction performance.

Migration approval requires: all mandatory behavior/security tests pass; no worse declared p95/p99/error/timeout behavior under the agreed load; measured CPU/memory/cost benefit exceeds porting and ongoing review burden; observation identity and idempotency remain identical; a rollback exists; live shadow disagreement is reviewed independently. Forecast future scale as scenarios with explicit inputs; do not extrapolate a small prototype into a guaranteed production SLA.
