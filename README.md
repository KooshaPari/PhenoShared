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
ocgo burn --canonical      # month day 1 = zero usage, resets replayed as injections
ocgo capacity              # measured demand + how many requests the headroom still buys
```

Flags: `--env PATH`, `--provider all|ocgo|minimax`, `--json`, `--no-bar`, `--hours`, `--cells`,
`--sessions DIR` (repeatable).

## Model

- Pace is linear from the start of the current window (`used / elapsed`), the same naive
  assumption the provider dashboards make.
- `proj` is unclamped, so 407% reads as "4.07 monthly limits" like the dashboard's 989%.
- **Injections**: every window reset is a refill. `--canonical` anchors the monthly cycle at
  day 1 with zero usage and replays resets forward, so the month reads as a clean
  injection → drain → boundary curve; rolling 5h/weekly windows keep their real state because
  they are not subscriptions.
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

## Install on macOS

The Mac is a target, not a fork: this repo is the single source of truth.

```sh
scripts/dist.sh                 # cross-compile darwin arm64/amd64 + linux + windows
scripts/sync-mac.sh             # push to kooshas-laptop-ts and run scripts/install-mac.sh there
```

`install-mac.sh` puts the binary in `~/.local/bin/ocgo`, adds it to `PATH` in `~/.zshrc`, keeps
`~/Ocgo.env` at mode 600 and runs the first `ocgo usage` check. Re-run `sync-mac.sh` after any
change; the Mac then runs exactly the workstation's build.
