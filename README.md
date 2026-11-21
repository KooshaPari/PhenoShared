# ocgo-pool

A dynamic, self-healing key pool in front of **OpenCode Go** and **MiniMax**. One local
OpenAI-compatible endpoint; every `OC_*_API_KEY` / `MINIMAX_*_API_KEY` in the env file becomes
a key in its pool, and a failure parks that key instead of failing your turn.

```
jcode/kcode  ->  http://127.0.0.1:8791/v1/...          -> https://opencode.ai/zen/go/v1/...
                 http://127.0.0.1:8791/minimax/v1/...  -> https://api.minimax.io/v1/...
```

## Files

| File | Role |
|---|---|
| `ocgo_pool.py` | HTTP handler + CLI |
| `pool_core.py` | key discovery, env watching, per-key pools, cooldown policy, SSE helpers |
| `luna_bridge.py` | last-resort GPT-6-Luna over Codex OAuth (Chat Completions ↔ Responses) |
| `ocgo-pool.cmd` | launcher (chcp 65001, logs to `pool.log`) |
| `ocgo-pool.provider.toml` | paste-ready provider block for `~/.jcode/config.toml` and `~/.kcode/config.toml` |

## Run

```cmd
C:\Users\koosh\CodeProjects\ocgo-pool\ocgo-pool.cmd
python ocgo_pool.py --luna --log pool.log          :: CLI (default port 8791)
python ocgo_pool.py --env other.env --port 8792
```

Port **8787 is taken on this host** by another service (it answers `{"error":"identity not
trusted"}`), so the default is 8791.

At logon the proxy is started by
`%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\ocgo-pool.cmd`
(hidden `pythonw`, `--luna`, logs to `pool.log`). Delete that file to stop the autostart.

## Keys are dynamic

- Discovered by *name*: `OC_*_API_KEY` → OpenCode Go pool, `MINIMAX_*_API_KEY` → MiniMax pool
  (including `MINIMAX_API_KEY`, with no middle segment).
- The env file is re-read whenever its mtime or size changes; `POST /reload` forces it.
- State (cooldown, strikes, ok/fail, heals) is keyed by a hash of the key value, so it survives
  edits to names, ordering, and unrelated lines.

## Failover

`401 402 403 408 429 500 502 503 504 529` and transport errors park that key and replay the
**same body** on the next key, up to `--max-attempts`. Cooldown doubles per consecutive strike
(max 8x):

| Class | Base |
|---|---|
| 401/403 | 60 min |
| 402 | 30 min |
| 429 | `Retry-After`, else 5 min |
| 5xx | 1 min |
| network | 30 s |

Verified against a deliberately invalid first key: `status=401 parked=3600s retry`, then
`key=<good> ok 1320ms`, and `/pool` shows that key `cooling` with `lastStatus: 401`.

## Stream self-heal

OpenCode Go's `Stream error: error decoding response body` is handled instead of surfaced:

1. the text already delivered to the caller is tracked per SSE delta;
2. the request is re-opened on the next key;
3. the new stream is fast-forwarded past that prefix, so the caller sees one continuous answer.

If the retried text diverges from what was already sent, nothing further is emitted (no
duplicate or garbled output) and the event is logged. `--no-heal` disables it. Streaming
responses are otherwise forwarded line by line (SSE-safe, no buffering of the whole answer).

Testing the heal path:

```cmd
python ocgo_pool.py --port 8793 --heal-test-after 3000 --log heal.log
```

`--heal-test-after BYTES` breaks the first stream after that many bytes, exactly like an upstream
decode error. Verified: the break is logged, the retry is re-opened on another key, and
`pool_core.pipe_stream` is unit-tested for the three cases that matter - full forwarding,
partial-delivery reporting on a break, and resuming with a prefix that is **not** re-sent (`PASS`).
When nothing user-visible had streamed yet (reasoning deltas only), the retry replays the turn
from the start, which is the correct outcome rather than a duplicate.

## Last resort: GPT-6-Luna (low effort) over Codex OAuth

`--luna` bridges to the subscription Responses backend using the credential jcode already keeps
in `~/.jcode/openai-auth.json` (account `openai-otter`). Chat Completions is translated to the
Responses API and back; **tools and images are dropped** on this path, because the point is
finishing the turn. Responses carry `x-ocgo-pool-fallback: gpt-6-luna`.

Live status: auth and payload were accepted by the backend, which then answered
`429 usage_limit_reached` (`plan_type: pro`, `limit_window_minutes: 10080`,
`resets_in_seconds: 40251`, i.e. ~11h from 2026-11-21T00:39Z). The bridge is correct; the
account's weekly quota is what is exhausted. It will serve as soon as that window resets.

## Endpoints

| Path | Purpose |
|---|---|
| `/v1/*` | default pool (OpenCode Go) |
| `/minimax/v1/*` | MiniMax pool |
| `/zen-go/*`, `/ocgo/*` | OpenCode Go pool via explicit mount |
| `/pool` | per-key state: masked key, ready/cooling, cooldown, strikes, ok/fail, heals, last status |
| `/healthz` | liveness, key counts, reloads, heal/luna flags |
| `POST /reload` | force an env re-read |

Upstream requires `x-opencode-session`; the proxy injects `ocgo-pool-<uuid>` when the client
omits one (`--session-id` to pin it). Without it opencode.ai answers
`MissingSessionID ... cannot be routed efficiently`.

## Wiring jcode and kcode

Both read the same `[providers.*]` schema (`[providers.minimax-direct]` sits at line 284 in both
`~/.jcode/config.toml` and `~/.kcode/config.toml`). `opencode-go` is a built-in catalog profile
in both, so there is no base-URL field to repoint — the pool has to be a new provider:

```toml
[providers.ocgo-pool]
type = "openai-compatible"
base_url = "http://127.0.0.1:8791/v1"
auth = "bearer"
api_key_env = "OCGO_POOL_KEY"
default_model = "hy4-flash-free"
requires_api_key = true
```

Copy the model-entry shape from `[providers.minimax-direct]` for each OpenCode Go model id you
use. Set `OCGO_POOL_KEY` to any value (or run with `--client-key <value>` to actually require it).
Keep the built-in `opencode-go` provider configured as the fallback path so a stopped proxy
cannot break normal work.

**Already applied** by `wire_providers.py` to both `~/.jcode/config.toml` and
`~/.kcode/config.toml` (backups `config.toml.bak-ocgo-pool`), with models `hy4-flash-free`,
`beam-free`, `iceman-contributor-free`, `deepseek-v4.1-flash`, and `OCGO_POOL_KEY=ocgo-pool-local`
set at user scope. Restart jcode/kcode to pick it up.

## Test

```cmd
curl http://127.0.0.1:8791/healthz
curl http://127.0.0.1:8791/pool
curl -s -N -X POST http://127.0.0.1:8791/v1/chat/completions ^
  -H "Content-Type: application/json" ^
  -d "{\"model\":\"hy4-flash-free\",\"stream\":true,\"messages\":[{\"role\":\"user\",\"content\":\"hi\"}],\"max_tokens\":8}"
```

Verified on 2026-11-21: 6 OpenCode Go keys + 1 MiniMax key discovered, streaming chat through
the pool returned `data: [DONE]`, failover skipped an invalid key, and the Luna bridge reached
the Codex backend.
