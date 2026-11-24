# ocgo — one hexagonal toolbox for OpenCode Go + MiniMax

Supersedes the three Python prototypes (`ocgo-usage`, `ocgo-pool`, `ocgo-burn`): one Go binary,
one domain model, adapters around it. Pure Go with no third-party dependencies — the
"optimal library" here is the standard library plus a strict port boundary, because every
capability this needs (HTTP client, JSON, time math, flag parsing) is in stdlib and the
supply-chain risk of a gateway-sized dependency is not worth it.

```
cmd/ocgo                 CLI: usage | burn | capacity
internal/domain          pure model: windows, pace, projection, injections, simulation
internal/ports           what the app needs: KeySource, UsageSource, DemandSource
internal/adapters/envfile    keys from an env file (re-read every call)
internal/adapters/api        opencode.ai/zen/go/v1/usage + api.minimax.io/v1/coding_plan/remains
internal/adapters/sessions   demand measured from jcode/kcode session stores
internal/adapters/render     text (glyph bars, timelines) + JSON
internal/app             use cases: Usage, Burn, MeasureCapacity
```

Dependencies point inwards only: `adapters → app → ports → domain`. The domain imports
nothing but `sort` and `time`, which is what makes it testable and lets the same core serve a
future HTTP API or the proxy.

## Commands

```sh
ocgo usage                 # per key: 5h / Weekly / Monthly, % used, reset
ocgo burn                  # projected drain in plans + forward blackout windows
ocgo burn --canonical      # each cycle starts at its boundary with zero usage
ocgo burn --canonical --canonical-window weekly
ocgo capacity              # measured demand + how many requests the headroom still buys
ocgo serve                 # OpenAI-compatible key pool (rotation, heal, Luna fallback)
ocgo console               # local control surface: one page + authenticated JSON API
ocgo watch                 # small console view that repaints in place
ocgo-tray                  # system-tray companion (menu mirrors `watch`, opens it on demand)
```

`serve` replaces the Python proxy: per-family pools (`/v1/*` = ocgo, `/minimax/v1/*` = minimax,
`/openrouter/v1/*`, `/nvidia/v1/*`, `/kilo/v1/*`), round-robin with class-based cooldowns,
stream self-heal, `x-opencode-session` injection, `/pool` + `/healthz` + `POST /reload`, and
`--luna` for the Codex-OAuth last resort.
`--heal-test-after N` breaks the first stream after N bytes to exercise the heal path.

### Free-model gateway pools

The proxy discovers non-empty credentials dynamically from environment names matching
`OR_*_API_KEY`, `NV_*_API_KEY`, and `KG_*_API_KEY` (for example `OR_API_KEY` or
`OR_TEAM_2_API_KEY`). It re-reads the environment/file-backed source on `/reload` and during
normal pool sync. Gateway credentials are only used for their own provider. Provider-specific
routes are `/openrouter/v1/...`, `/nvidia/v1/...`, and `/kilo/v1/...`; the existing `/v1`
route still defaults to `ocgo`, and the default chain places these gateway tiers after `minimax`
but before the existing Luna fallback. An explicit `--priority` still controls that chain. Gateway
requests stay on the explicitly selected provider: they never fall through to another provider or
Luna/Claude, and a key in cooldown is not retried until its cooldown expires.

The configured API roots are OpenRouter `https://openrouter.ai/api` (therefore `/v1/models` and
`/v1/chat/completions`), NVIDIA API Catalog `https://integrate.api.nvidia.com`, and Kilo Gateway
`https://ai-gateway.kilo.ai/api`. All expose OpenAI-compatible chat-completions routes in this
proxy. The free aliases are `openrouter-free`, `nv-free`, and `kg-free`; OpenRouter `:free` IDs
and Kilo's documented `kilo-auto/free` alias are also supported. Catalogue selection requires
provider free markers: OpenRouter `:free`, Kilo `:free` or explicit free metadata, and
NVIDIA explicit free metadata or zero prompt and completion prices. NVIDIA models can also be
listed explicitly with `--free-models` after you have independently verified their free/trial
status. Catalog listing alone is not treated as proof that a model is free. NVIDIA catalog/trial
availability and its applicable limits remain subject to NVIDIA's own current terms and endpoint
metadata.

Provider contract references: [OpenRouter models API](https://openrouter.ai/docs/api/api-reference/models/get-models),
[OpenRouter free model behavior](https://openrouter.ai/collections/free-models/),
[NVIDIA NIM LLM API](https://docs.api.nvidia.com/nim/reference/llm-apis),
[Kilo Gateway models and providers](https://kilo.ai/docs/gateway/models-and-providers), and
[Kilo Gateway API reference](https://kilo.ai/docs/gateway/api-reference). NVIDIA's chat endpoint
and 429 response are documented; its catalog-list route is consumed using the OpenAI-compatible
`/v1/models` shape, but was not credential-tested here.

These gateway pools track availability (success/failure, status, and cooldown), not subscription
quota consumption, quota counters, or burn projections. On 429, a valid `Retry-After` takes
precedence over reset headers. Reset headers are parsed only when `Retry-After` is absent. The
15-minute maximum cooldown is an inferred local safety bound, not an official provider guarantee;
it prevents malformed or distant reset metadata from parking a key for an excessive interval.
No live credential-backed upstream calls are required by the tests.

Build matrix: `ocgo` cross-compiles everywhere; `ocgo-tray` builds for Windows and Linux with
`CGO_ENABLED=0`, but **macOS needs cgo** (AppKit), so build the tray on the Mac itself
(`go build -o ocgo-tray ./cmd/ocgo-tray`). `scripts/dist.sh` encodes exactly that.

Flags: `--env PATH`, `--provider all|ocgo|minimax`, `--json`, `--no-bar`, `--hours`, `--cells`,
`--sessions DIR` (repeatable).

## Model

- Pace is linear from the start of the current window (`used / elapsed`), the same naive
  assumption the provider dashboards make.
- `proj` is unclamped, so 407% reads as "4.07 monthly limits" like the dashboard's 989%.
- **Injections**: every window reset is a refill. `--canonical` anchors each cycle at its
  boundary — the month boundary for the monthly subscription, Monday 00:00 for the weekly
  rolling window (`--canonical-window monthly|weekly|all`) — with zero usage, and replays resets
  forward, so the cycle reads as a clean injection → drain → boundary curve.
- **Blackout** = every key exhausted in a window; that is the only state failover cannot fix.
  When supply is far above demand no blackout marks appear and the timeline reads as a map of
  where you spend.
- Canonical demand uses the median per-key pace rather than the sum: a key that just started
  its window reports a huge instantaneous pace, and summing those projects nonsense.
- `capacity` calibrates `% per request = percent consumed in the window / requests observed in
  it`, so plan headroom becomes a request count. Capped windows understate demand, making the
  figure optimistic; supported hours are clamped to the window period.

## Measured demand (live, 2026-11-21)

```
sessions 1689 | requests 207759 | avg in 164873 tok | avg out 469 tok | cache read 161396 tok
28.72 req/h/chat | 3.76 chats/h | peak concurrency 71 | span 18d16h
```

Requests are assistant turns carrying token usage, de-duplicated by session id across the jcode
and kcode stores; only timestamps and token counts are read, never message text.

## Console

`ocgo console` serves a local control surface: one embedded page (summary cards, per-key usage
bars, capacity, reload) plus the same data as JSON. It binds **loopback only** and every request
needs the token or a browser session.

```sh
ocgo console                 # http://127.0.0.1:8792, prints a one-shot browser URL
ocgo console --open          # ...and opens it
ocgo console --proxy         # mount the OpenAI-compatible pool on the same listener
```

- `GET /` page, `GET /api/status|keys|capacity|pool`, `POST /api/reload`, `POST /api/bootstrap`
  (mints a one-shot browser session; requires the token).
- Credential: `~/.ocgo/console.token`, created `0600` with 32 random bytes on first run, or
  `--token` / `OCGO_CONSOLE_TOKEN`. The token is never placed in a URL; `/auth?code=...` trades a
  single-use, 2-minute nonce for an `HttpOnly` `SameSite=Strict` cookie.
- Defences: `Host` must resolve to loopback (DNS-rebinding), `Authorization: Bearer` compared in
  constant time, strict CSP (`default-src 'none'`), `no-store`, `nosniff`, `no-referrer`.
- The JSON contract is built from the domain, so key values can never be serialised: a usage key
  travels as an error object, never as a credential.
- With `--proxy`, one credential covers both surfaces: the pool's client key is the console token,
  so there is no second unauthenticated endpoint.

## Tray

`ocgo-tray` shows the pool state in the notification area / menu bar: per-family ready vs cooling
counts, the projected blackout, a manual Refresh, an "Open console" item that mints a browser
session from the running console, and an "Open watch in a terminal" item that launches
`ocgo watch`.

- Windows and Linux: pure Go, cross-compiles with `CGO_ENABLED=0`. Verified live on Windows
  (icon 215 bytes, `onReady` reached, menu repaints every `--refresh`).
- macOS: needs cgo (AppKit), so build it on the Mac (`go build -o ocgo-tray ./cmd/ocgo-tray`).
- Logon: `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\ocgo-tray.cmd` starts it; the
  pool has its own startup entry and the two are independent.

Diagnostic note: if the tray ever refuses to appear on Windows, `cmd/winprobe` (build-tagged to
Windows) bisects the Win32 init sequence and names the failing call — the systray library only
says "unable to init instance: Unspecified error". Two real causes were seen here: a window
station that refused `CreateWindowEx` for *any* class, and a launch whose parent process tree
died (the tray is long-lived, so start it detached).

## Install on macOS

The Mac is a target, not a fork: this repo is the single source of truth.

```sh
scripts/dist.sh                 # cross-compile darwin arm64/amd64 + linux + windows
scripts/sync-mac.sh             # push to kooshas-laptop-ts and run scripts/install-mac.sh there
```

`install-mac.sh` puts the binary in `~/.local/bin/ocgo`, adds it to `PATH` in `~/.zshrc`, keeps
`~/Ocgo.env` at mode 600, installs and loads a launchd agent
(`com.kooshapari.ocgo.serve`, `KeepAlive`, log at `~/Library/Logs/ocgo-serve.log`) and runs the
first `ocgo usage` check. The agent takes 8791 when free and 8792 otherwise, so a stray listener
cannot make it crash-loop. Re-run `sync-mac.sh` after any change; the Mac then runs exactly the
workstation's build.
