# HarnessDesk Lane Audit — 2026-10-17

**Scope:** KooshaPari/HarnessDesk (private), local checkout `/Users/kooshapari/CodeProjects/Phenotype/repos/HarnessDesk`
**Audited HEAD:** `4a77df1` ("feat(access): add clean Access ingress replacement"), detached HEAD on `origin/codex/access-bridge-ingress-clean`
**Auditor:** swarm audit subagent (single-repo lane: HarnessDesk)
**Constraints honoured:** zero deletion, no git mutation, no push/PR/issue writes on GitHub, no Cloudflare config touched, no production source modified, no `cargo check` executed (CI inspected instead).

---

## 1. Shape

**Languages / toolchain**
- **Rust** — the host bridge, `bridge/Cargo.toml` (`harnessdesk-bridge` v0.1.0, edition 2021). Axum 0.8 (HTTP/WebSocket), tokio 1 (full), rustls via `tokio-rustls` 0.26 + `rustls-pemfile` 2, `ring` 0.17 (RSA signature verify), `portable-pty` 0.8.1 (terminal PTYs), `rustix` (socket hardening, flock), `reqwest` 0.12 (rustls-tls), `sha2`/`hex`/`base64`/`uuid`.
- **Swift** — the native Apple client, `project.yml` (XcodeGen) driving `Packages/HarnessDeskCore` (SPM) + `Apps/iOS` + `Apps/macOS`. Deployment target iOS 17.0 / macOS 14.0, Swift 5.0. Two app targets: `HarnessDeskIOS`, `HarnessDeskMac`.
- No `go.mod`. No third runtime.

**Top-level layout**
- `bridge/` — Rust host bridge (the "host bridge machinery").
- `Packages/HarnessDeskCore/` — shared Swift client library.
- `Apps/iOS`, `Apps/macOS` — native client shells.
- `HarnessDesk.xcodeproj` — generated project.
- `tools/`, `.qualification/` (gitignored), `docs/` (CLIENT-CONTRACT.md, qualification/).
- `project.yml`, `README.md`, `WORKLOG.md`.

**Rust bridge module list** (`bridge/src/main.rs` declares): `access`, `acp`, `acp_policy`, `apns`, `auth`, `config`, `connections`, `files`, `lifecycle`, `notifications`, `pty`, `rpc`, `runtime`, `socket`, `terminal`, `transport` — plus `*_tests.rs` files wired via `#[path]`.

**LOC scale**
- Bridge production Rust: **17 files, ~3,568 LOC**.
- Bridge Rust tests: **~824 LOC** (5 `*_tests.rs` files).
- Swift (Packages + Apps + Tests): **~2,954 LOC across 30 files**.
- Total production footprint is small and tractable — a few thousand LOC, not a large surface.

**Two most recent commits (actual diffs read)**

1. **`4a77df1` feat(access): add clean Access ingress replacement** — 12 files, +1313/-14.
   - Adds `bridge/src/access.rs` (**286 LOC**, new) + `access_tests.rs` (209 LOC): a hand-rolled Cloudflare Access JWT verifier (JWKS fetch/caching, RS256 signature verify via `ring`, claim validation).
   - `config.rs` +51: new optional `access: Option<CloudflareAccess>` block (`listen`, `team_domain`, `audience`) with hard validation (see security section).
   - `main.rs` +30: extracts `bridge_router(app)`; if `access` is configured, binds a **second** TCP listener and layers `access::require_access` middleware over a duplicate router.
   - `lifecycle.rs` +20: renames `serve` → `serve_with_access`, which `tokio::try_join!`s the native TLS listener and the Access listener.
   - `Cargo.lock` +720: the new `ring`/rustls dependency graph.

2. **`4c1fc6f` fix(bridge): coordinate graceful shutdown** — 13 files, +830/-93.
   - Adds `bridge/src/lifecycle.rs` (**196 LOC**, new) + `lifecycle_tests.rs` (185 LOC): a `First::Signal`-style supervisor that coordinates SIGINT/SIGTERM against the HTTP, IPC, and (later) Access tasks, with a `SHUTDOWN_GRACE` of 5s and `App::stop_active()` draining runtimes/supervisors/PTYs.
   - Adds `bridge/src/socket.rs` (**268 LOC**, new): hardened Unix-socket lifecycle — `recover_stale` (TOCTOU-safe via device+inode identity), `BoundSocketPath` (Drop removes only the exact socket it bound), `recovery_lock` via `flock`, private-file permission enforcement (`& 0o077 == 0`, mode `0o600`), symlink-parent refusal.
   - `main.rs` reshuffled to `serve`/`App`; `transport.rs` gains `tls_acceptor`/`serve` with per-listener TLS option.

---

## 2. Access ingress mechanism (decisive)

**Mechanism: a Cloudflare Access reverse-proxy in front of a loopback-bound, JWT-gated HTTP/WebSocket listener.** It is NOT Tailscale, NOT an SSH socket, and NOT a bind-address widening.

How it works:
- `config.rs` `CloudflareAccess.listen` must be a **loopback** address with a non-zero port, distinct from the main listener (`config.rs:131-147`). The verifier refuses a public/tailnet bind here.
- `main.rs:258-269`: when `config.access` is present, the bridge binds `access.listen` (loopback) and wraps the bridge router with `middleware::from_fn_with_state(verifier, access::require_access)`.
- `access.rs:171-197` `require_access`: requires **exactly one** `cf-access-jwt-assertion` header (`access.rs:17`), and an `Origin` header exactly equal to `https://preview.harnessdesk.pheno.studio` (`access.rs:18,179-182`). On mismatch → `403`.
- `access.rs:85-102` verifies the JWT: alg must be `RS256`, `kid` resolved against Cloudflare JWKS (`https://{team}.cdn-cgi/access/certs`), then `ring::signature::RSA_PKCS1_2048_8192_SHA256`. Claims (`iss`, `aud`, `exp`, `nbf`) checked at `access.rs:222-248`. JWKS cached 300s with size cap 64KiB.

**Decisive file:line (bind + layering):** `bridge/src/main.rs:258-265` — binds `config.listen` (loopback) and attaches `access::require_access` to the router. **Ingress token gate:** `bridge/src/access.rs:17-18` (`cf-access-jwt-assertion` + `PREVIEW_ORIGIN`) and `access.rs:171-197`.

**Reachability:** The Access listener is loopback-only. It is reached from a non-loopback address *only* by a Cloudflare Access edge proxy that injects a valid `cf-access-jwt-assertion` and the exact preview `Origin`. The bridge itself opens no public socket. The front hostname is `preview.harnessdesk.pheno.studio` (Cloudflare Access protected); the separate web client is hosted on Vercel (`harnessdesk-preview.vercel.app`).

**Note (correctly designed):** The Access listener is served with `tls: None` internally (`lifecycle.rs:75` passes `None` as the TLS acceptor for the Access socket) because it is loopback-bound and the Cloudflare edge terminates TLS upstream. The *native* listener still enforces TLS for any non-loopback bind (`config.rs:125-129`).

---

## 3. Security posture

Severity and reachability for each finding. **No CRITICAL/HIGH remotely-reachable issues found.** All listeners are loopback/private/tailnet-bound by construction and validated at config-load.

| # | file:line | Severity | Finding | Reachable from non-tailnet? |
|---|-----------|----------|---------|-------------------------------|
| 1 | `config.rs:110-129` | (control, good) | Main `listen` must be loopback/private/link-local/CGNAT/VULA **and** any non-loopback bind requires TLS, else `PermissionDenied`. This is the primary anti-public-bind gate. | N/A — enforcement |
| 2 | `config.rs:131-147` | (control, good) | `access.listen` must be a distinct **loopback** address with non-zero port, valid team domain, non-empty audience. Rejects non-loopback Access binds. | N/A — enforcement |
| 3 | `main.rs:250`, `main.rs:259` | (control, good) | Only two TCP binds exist: the private native listener and the loopback Access listener. No `0.0.0.0` / `::` bind anywhere in production source. | N/A — no wildcard bind |
| 4 | `rpc.rs:104-209` (all verb arms) | (control, good) | Every control verb requires a prior `bridge/initialize` with a valid bearer token; `rpc.rs:91-103` re-checks `connection.initialized`, device token hash, and revocation on **every** request (`authenticate_token_hash`), returning `-32002`/`-32003` otherwise. | N/A — auth enforced per-request |
| 5 | `main.rs:133-180` (`rpc_upgrade`), `182-214`, `216-247` | (control, good) | All three WebSocket upgrades (`/control/v1`, `/acp/{id}`, `/terminal/{id}`) call `bearer(&headers,&app)` and return `401` if absent; ACP/terminal additionally enforce owner `device_id` match. | N/A |
| 6 | `access.rs:85-102,250-263` | (control, good) | Access JWT is signature-verified (RS256 via `ring`), alg pinned to RS256 (`access.rs:89`), `kid`/JWKS validated, claims (`iss/aud/exp/nbf`) enforced. Not a "decode-only" bearer. | N/A |
| 7 | `auth.rs:39-66,83-90` | (control, good) | Pairing tokens are 2× UUIDv4 (256-bit) generated at pair time; only the **SHA-256 hash** is stored. Auth uses `constant_time_eq`. `pair` refuses to overwrite an existing token output file (`main.rs:318-324`) and writes it via `auth::private_file`. | N/A |
| 8 | `acp_policy.rs:14-24,27-62` | (control, good) | Read-only ACP policy: file/workspace access gated by `inside()` which `canonicalize`s both target and workspace roots and requires `target.starts_with(root)` (symlink/traversal-safe). `session/load` requires session↔cwd match, empty `mcpServers`, no `additionalDirectories`, and only allow-listed interaction-controller `_meta` keys. `session/prompt|cancel` require explicit ownership. | N/A |
| 9 | `files.rs:59,116` | (control, good) | Files access canonicalizes paths; `name == "." \|\| ".."` explicitly rejected (directory-traversal guard). | N/A |
| 10 | `socket.rs:29-78,80-162` | (control, good) | Unix IPC socket hardened: TOCTOU-safe device+inode identity, refuses non-socket/symlink paths, flock-based recovery lock, parent must be non-group/world-writable (`& 0o022`), lock file must be private (`& 0o077 == 0`, mode `0o600`). | N/A |
| 11 | `SessionBrowserModel.swift:218` (client) | LOW | Native client rejects plaintext `ws://` to any non-loopback host (requires `wss://`), and rejects `user:pass@host` URLs. Defense-in-depth on the client side; does not affect server reachability. | Client-side only |
| 12 | `VirtualCodexModel.swift:108` | LOW | Uses `Insecure.SHA1` — but only as a non-cryptographic content hash for a virtual transcript cache key (`hash(prefix 16)`), not for auth/integrity. Inconsequential. | Local client only |
| 13 | `access_tests.rs:139,163`; `tls_tests.rs:18` | (INFO) | `http://` URLs and self-signed test certs appear **only inside `*_tests.rs`** fixtures to point a local mock verifier at a test server. Not production code, not reachable. | Test-only |
| 14 | repo-wide secret scan | (clean) | No committed credentials found. Config keys that reference secrets are **file paths** (`config.rs:21` `private_key: PathBuf`, `apns.rs:21` `private_key: PathBuf`), not values. `.gitignore` excludes `*.p12`, `*.mobileprovision`, `bridge/target/`, `.qualification/`. No API keys, tokens, or private-key material in tracked source. | N/A |
| 15 | `bridge/health` `herdrTerminal:false` | MEDIUM (correctness, not security) | `rpc.rs:107` hardcodes `"herdrTerminal":false` in the health payload, yet `rpc.rs:75-78` advertises terminal capabilities (`terminalAttach/Input/Resize`) whenever `herdr` is configured. Health under-reports terminal support (capability-vs-health inconsistency). No security exposure; a client could mis-read host readiness. | Authenticated only |

**Hardcoded ports:** No fixed production port is hardcoded in source — both listeners take their `listen` from config (`config.rs:110-113`, `config.rs:132-134`); tests use ephemeral `127.0.0.1:0`. The only domain constant is `PREVIEW_ORIGIN` (`access.rs:18`).

**Summary:** The security posture is strong and defense-in-depth. There is **no wildcard bind, no public listener, no plaintext-TLS skip-verify, no hardcoded credential, and no auth bypass.** Every inbound path (TCP native, TCP Access, Unix IPC) is bound to loopback/private/tailnet scope and independently authenticated. The single MEDIUM is a correctness inconsistency in `bridge/health`, not an exposure.

---

## 4. Host-bridge machinery (protocol, registration, verbs, wake hunt)

**Protocol:** Two transports, both JSON-RPC 2.0 over WebSocket, both bearer-authenticated:
1. **Control channel** — `GET /control/v1` → `rpc_upgrade` (`main.rs:275,133-180`). JSON-RPC 2.0 request/response over a WebSocket, 1 MiB max message. Every verb is a `method` string dispatched in `rpc.rs::handle`.
2. **Session channels** — `GET /acp/{id}` (ACP proxy to a harness adapter, `main.rs:276`) and `GET /terminal/{id}` (live PTY terminal stream, `main.rs:277`).

There is also a **local Unix-domain socket** (`config.socket`, `lifecycle.rs:32` `UnixListener::bind`) used for on-host IPC/control (lifecycle/supervisor signalling), hardened per finding #10.

**Worker/adapter registration:** Adapters are **statically declared in config**, not dynamically registered. `config.rs:10-15 Adapter { harness_id, display_name, executable, args }`; `main.rs:62-73` advertises them in `bridge/initialize` (`acp.available`, `capabilities.acpProxy`). A "worker" = a paired device + an ACP adapter executable (e.g. `kcode`, `forge`). Devices are paired out-of-band via `harnessdesk-bridge pair CONFIG DEVICE-ID TOKEN-FILE WORKSPACE...` (`main.rs:303-331`), producing a bearer token stored as a SHA-256 hash. Workspaces gate filesystem/terminal scope (`auth.rs Device.workspaces`).

**What a worker can ask the host to do** (complete verb list, all at `rpc.rs`):
- `bridge/initialize` (`rpc.rs:41`) — handshake, advertise adapters + capabilities.
- `bridge/health` (`rpc.rs:105`) — readiness.
- `acp/open` (`rpc.rs:108`) — open a browse-mode ACP connection to a harness adapter.
- `acp/close` (`rpc.rs:169`) — close that ACP connection.
- `terminal/attach | terminal/input | terminal/resize | terminal/detach` (`rpc.rs:189`) — attach to a Herdr pane PTY, inject keystrokes (only if `input`/takeover granted), resize, detach.
- `notifications/register | notifications/revoke` (`rpc.rs:193`) — APNs push registration (device-oriented).
- `files/list | files/read | files/preview | files/diff | files/write` (`rpc.rs:201-206`) — workspace-scoped file operations (read-only enforced by ACP policy + workspace gating).

**Wake / notify / ping / focus verb hunt — NONE FOUND.**
- A repo-wide grep for `wake|wakeup|notify|focus|ping|bell|activate|foreground|highlight|unpause` over `.rs`/`.swift` returns **only internal/non-verb** hits: `tokio::sync::Notify` primitives (`runtime.rs:9,16-17,53-54`; `pty.rs:14,27,77`) used for internal wakeups of changed-output watchers; a local variable literally named `wake` in the terminal stream loop (`terminal.rs:201,228`) awaiting `pty.changed.notified()`; WebSocket `Ping/Pong` frame handling (`main.rs:158`, `acp.rs:104`) which are protocol keepalives, not an RPC verb; and Swift-side `task.resume()` / notification-request plumbing that is **client-internal**, not a host verb.
- There is **no RPC method** that wakes, focuses, focuses-a-session, or notifies a Herdr pane. `terminal/attach` with `input:true` spawns `herdr --session <s> agent attach <pane> --takeover` (`terminal.rs:121-137`), which **attaches to / takes over** a pane's PTY — it renders the pane into the attached terminal and can inject input — but it does **not** raise, focus, foreground, or bring attention to a pane (no window-manager activation, no `herdr pane wake/focus/notify` invocation). The closest thing to "interacting with a pane" is attach + keystroke injection.
- `bridge/health` even hardcodes `"herdrTerminal":false` (`rpc.rs:107`), underscoring that terminal/pane control is wired but pane-attention (wake/focus) is not a first-class concept.

**Conclusion for a conversation bridge:** To wake/focus a Herdr pane today, a bridge would have to either (a) call `terminal/attach` and type into the pane, or (b) shell out to Herdr directly. **There is no dedicated wake/notify/focus verb a conversation bridge could call to wake a pane.** Building one is a clean, additive extension to `rpc.rs` (a new verb guarded by the existing owner+workspace checks) that would call a Herdr focus/wake subcommand.

---

## 5. PR + CI census

23 PRs total (6 MERGED, 17 OPEN; 7 of the open ones are drafts). **No open issues.**

**Merged:** #3 (Moshi evidence), #14 (read-only connection authz), #16 (Forge ACP profile), #17 (decision retention), #18 (discovery errors), #21 (ephemeral macOS startup).

**Open, healthy (checks passing/skipping):** #23, #22, #20, #12, #10, #9, #7. All show GitGuardian + Socket Security passing; Macroscope skips (draft/diff conditions).

**Open with FAILING checks — classified:**
| PR | Failing check | Code or Infra/Billing? |
|----|---------------|----------------------|
| #19 | `Vercel` — "Deployment rate limited — retry in 24 hours" | **INFRA/billing** (Vercel deploy rate limit, not code) |
| #15 | `Vercel` (rate limit, same as above) **and** `Kilo Code Review` (fail, 41m) | **INFRA** (Vercel) + **review-bot** (Kilo failure, not a build/test gate) |
| #13 | `Vercel` — rate limited | **INFRA/billing** |
| #11 | `Vercel` — "Deployment has failed" (dpl_7Eh7cT6…) | **Possibly code** (a real Vercel build failure, distinct from the rate-limit message). Needs `vercel inspect` to confirm. |
| #8 | `GitGuardian Security Checks` (fail, 1s) | **Code/security-scan** (a real scanner flag; PR #8 is the older Access-ingress draft, superseded by #10/HEAD). Worth reviewing, but #8 is stale (superseded by the merged clean Access work in HEAD `4a77df1`). |

All other security/quality gates (GitGuardian, Socket Security, Semgrep) pass everywhere except the #8 GitGuardian flag. Note: no test/lint/build workflow appears to gate these PRs in the checks listing — the 4 workflows (`apple-qualification`, `qualification`, `restart-qualification`, `simulator-qualification`) are likely macOS/simulator qualification jobs that are `skipping` on most PRs (they need a macOS runner). So CI signal is dominated by third-party bots; there is no always-on `cargo test`/`cargo check` gate visible on these PRs.

---

## 6. Worktree census (10 worktrees, read-only — nothing deleted/pruned/cleaned)

All 10 worktrees are on feature branches that are **ahead of `origin/main` and NOT ancestors of `main`** (they were opened as PRs; several were later squash-merged into feature branches rather than into `main` — see the structural note below). "Merged" here means "its PR was merged into a downstream integration branch", "in-flight" means "has an open PR and is still being iterated", "abandoned" means "no open PR and superseded".

| Worktree | Branch | Last commit | What it does | Status |
|---|---|---|---|---|
| decision-delivery | `codex/decision-delivery` | `7a32878 test(native): retain retryable decisions…` | Native decision-delivery retry tests. PR #13 OPEN. | **in-flight** (open PR #13) |
| decision-presentation | `codex/decision-presentation` | `ce5a149 fix(native): restore unresolved decision presentation…` | Decision presentation across navigation. PR #17 MERGED. | **merged** (into integration branch) |
| forge-profile-20261017 | `docs/forge-profile-20261017` | `525709b docs(qualification): clarify startup call uncertainty` | Forge ACP profile docs. PR #16 MERGED. | **merged** |
| isolated-acp-hooks-validation-20261017 | `codex/isolated-acp-hooks-validation-20261017` | `718e3e5 test(qualification): validate full isolated ACP…` | Full isolated ACP impl-tree validation. Folded into later integration. | **in-flight** (feeds PR #23) |
| isolated-acp-qualification-20261017 | `codex/isolated-acp-repair-20261017` | `95f19d9 docs(qualification): disclose hook bypass…` | Isolated ACP repair + hook-bypass disclosure. PR #23 OPEN. | **in-flight** (open PR #23) |
| native-ephemeral-qualification-20261017 | `codex/native-ephemeral-qualification-20261017` | `2c2de36 docs(qualification): record isolated native process witness` | Ephemeral native launch qualification. PR #21 MERGED. | **merged** |
| safe-integrated-candidate-20261016 | `codex/safe-integrated-candidate-20261016` | `aed4bc4 merge(native): retain reviewed ephemeral launch qualification` | Integrated "safe" candidate (superseded the earlier pass). PR #12 OPEN (draft). | **in-flight** (open draft PR #12) |
| session-discovery-diagnostics | `codex/session-discovery-diagnostics` | `c17fd26 docs(qualification): retain discovery repair tests…` | Session-discovery diagnostics. PR #18 MERGED. | **merged** |
| session-refresh-preserve | `codex/session-refresh-preserve` | `7160d55 fix(native): preserve ACP channels during session refresh` | Preserve ACP channels on refresh. PR #11 OPEN. | **in-flight** (open PR #11) |
| web-readonly-authorization | `codex/web-readonly-authorization` | `cae792b feat(bridge): enforce read-only connection authorization` | Read-only connection authorization policy. PR #14 MERGED. | **merged** |

**Counts:** merged = **5** (decision-presentation, forge-profile, native-ephemeral, session-discovery-diagnostics, web-readonly-authorization); in-flight (open PR) = **5** (decision-delivery #13, isolated-acp-hooks→#23, isolated-acp-repair #23, safe-integrated #12, session-refresh #11); abandoned/superseded = **0 formally**, though the older Access draft (#8, `codex/access-bridge-ingress`) is superseded by the merged clean Access work in HEAD.

**Merge candidates (abandoned-but-valuable):** None are truly abandoned. The most valuable un-merged work sits in the **in-flight** set: `safe-integrated-candidate-20261016` (PR #12) is the intended integration target that aggregates the merged qualification branches, and `isolated-acp-repair` (PR #23) carries the hook-bypass disclosure. These are candidates to **land into `main`**, not to rescue from abandonment.

**⚠ Structural note (important):** `main` is **stale** — its tip is `4cda9fc` dated **2026-10-06**, while six PRs (#14/#16/#17/#18/#21, plus the Access/HEAD work) are marked MERGED but their merge commits live on **downstream feature/integration branches**, not on `origin/main`. GitHub confirms `main` tip = `4cda9fc6` (2026-10-06). So merged PR work is **stacked on long-lived feature branches and has not been promoted to `main`**. All 10 worktrees are therefore "not merged into main" in the git-ancestry sense. This is a branch-topology debt item, not a code-loss issue: the content exists on the feature branches and on their merge commits.

---

## 7. Deploy census

3 deployments total, all created by `vercel[bot]`:

| ID | Environment | Ref | SHA | Date |
|----|-------------|-----|-----|------|
| 7083281862 | **Production** | — | `7c08db0e` | 2026-10-15T03:43:42Z |
| 7132386585 | Preview | — | `7160d55d` | 2026-10-17T00:30:12Z |
| 7134174269 | Preview | — | `a2b2f845` | 2026-10-17T03:25:31Z |

- **Production** deploy `7c08db0e` = commit "feat(web): add read-only HarnessDesk client" (2026-10-13). Commit status = **success** ("Vercel: success, Deployment has completed").
- **Preview** deploys are for the web read-only client only (SHAs `7160d55d`, `a2b2f845`).
- **Nothing public is exposed via the bridge.** The Vercel-hosted artifact is the **read-only web client** (a separate `feat(web)` line), and it is gated by the Cloudflare Access listener (`preview.harnessdesk.pheno.studio`, `PREVIEW_ORIGIN` in `access.rs:18`) which requires a valid Access JWT + exact Origin on every request. The Vercel project itself is a preview deployment; the repo `homepage` is `https://harnessdesk-preview.vercel.app`. The Rust bridge and the native Swift client are **host-local / loopback** and have no public deployment — they run on Koosha's machine and are reached only via loopback, the Unix socket, the private/tailnet listener, or the Cloudflare Access–protected loopback listener. Deployments deploy the **web client**, not the bridge.

---

## 8. Recommended next 3 actions

1. **Add a first-class pane wake/focus verb to the bridge RPC.** `NONE FOUND` today. Add e.g. `terminal/focus` (owner+workspace-guarded like the existing terminal verbs in `rpc.rs:189`) that shells out to a Herdr focus/wake subcommand and returns the pane's new attention state. This is the single missing capability a conversation bridge needs to wake a pane, and it is a clean additive change to `rpc.rs::handle`. Fix `bridge/health`'s hardcoded `"herdrTerminal":false` (`rpc.rs:107`) at the same time so health reflects the new wake capability.

2. **Promote the merged integration branch to `main`.** `main` is 11 days stale (tip `4cda9fc`, 2026-10-06) while PRs #14/#16/#17/#18/#21 and the Access work are merged onto stacked feature branches. Reconcile the branch topology so `main` reflects the merged Access + read-only-authz + native-qualification work — either fast-forward `main` to the `safe-integrated-candidate-20261016` (PR #12) integration tip, or land PR #12/#23 and then rebase. This is the highest-value structural fix; without it, "merged" work is invisible to anyone tracking `main`.

3. **Resolve the non-infrastructure CI failures and stand up a real build gate.** The only code-ish failures are GitGuardian on the stale PR #8 (superseded by the clean Access work in HEAD — close/replace it with the #10 line) and the Vercel build failure on PR #11 (inspect `dpl_7Eh7cT6…`; likely code). The Vercel rate-limit failures on #13/#15/#19 are **infra/billing** and need no code change. Separately, add an always-on `cargo check`/`cargo test` workflow so Rust regressions are caught at PR time — currently no Rust build gate runs on these PRs (only macOS qualification jobs that `skip`), leaving `cargo check` validation to the ledger `tx-validated: cargo-check` trailers alone.

---

## Appendix — Evidence index (decisive citations)

- **Access ingress binding + layering:** `bridge/src/main.rs:258-265`, `bridge/src/main.rs:273-279`
- **Access token + Origin gate:** `bridge/src/access.rs:17-18`, `bridge/src/access.rs:171-197`
- **Access JWT verification (RS256/JWKS/claims):** `bridge/src/access.rs:85-102`, `222-248`, `250-263`
- **Access listen must be loopback:** `bridge/src/config.rs:131-147`
- **Main listen private/TLS gate:** `bridge/src/config.rs:110-129`
- **Per-request auth + revocation recheck:** `bridge/src/rpc.rs:91-103`
- **WebSocket bearer auth:** `bridge/src/main.rs:133-140`, `182-192`, `216-226`
- **Full verb list:** `bridge/src/rpc.rs:105,108,169,189,193,201-206`
- **No wake verb (Herdr pane attach/takeover, not focus):** `bridge/src/terminal.rs:121-137`; health `herdrTerminal:false` at `bridge/src/rpc.rs:107`
- **Read-only ACP policy / path containment:** `bridge/src/acp_policy.rs:14-24,27-62`
- **Files traversal guard:** `bridge/src/files.rs:59,116`
- **Unix socket hardening:** `bridge/src/socket.rs:29-78,80-162`
- **Pairing token (2×UUIDv4, SHA-256 stored, constant-time):** `bridge/src/auth.rs:39-66,83-90`; `bridge/src/main.rs:303-331`
- **Client plaintext-ws guard (LOW):** `Packages/HarnessDeskCore/Sources/HarnessDeskCore/SessionBrowserModel.swift:218`
- **Non-crypto SHA1 use (LOW):** `Packages/HarnessDeskCore/Sources/HarnessDeskCore/VirtualCodexModel.swift:108`
- **main stale tip:** GitHub `main` = `4cda9fc6` (2026-10-06); merged PR commits `399b1d9c/743543cd/58ccb8bf/7d0aa28c/aed4bc4f` exist on feature branches, not `main`.
- **Production deploy:** id 7083281862, env Production, sha `7c08db0e`, status success; Preview deploys 7132386585 (`7160d55d`), 7134174269 (`a2b2f845`).