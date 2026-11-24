# ocgo desktop POC (Slint)

Isolated native-desktop proof-of-concept for the ocgo console. Slint was chosen from
`~/CodeProjects/temp/ocgo-ui-comparison.md` (performance > visuals > cross-platform > DX, Go
integration and licensing as hard constraints).

It is a **client only**: it reads `~/.ocgo/console.token` (0600) or `OCGO_CONSOLE_TOKEN` and calls
the existing loopback console. No listener, no new credential, no change to the Go app.

```sh
# terminal 1
ocgo console            # or: ocgo console --proxy
# terminal 2
cargo run               # add --base http://127.0.0.1:8792 --token ... if you need to override
cargo test              # client, endpoint-guard, binding and wire-contract tests; no window server
```

`testdata/status.json` and `testdata/keys.json` are real `/api/status` and `/api/keys` bodies
captured from a running console on 2026-11-24, with the key names and the env-file path replaced.
They are load-bearing: they pin the wire contract this client decodes, so a change on the Go side
fails `cargo test` instead of silently blanking the window. Recapture them the same way when the
API legitimately changes, and scrub the names again before committing.

`Endpoint::parse` refuses any non-loopback base URL, so a stray env var cannot point the app at a
remote host and leak the token.

## Headless smoke test

The unit tests never construct a window, so a broken back-end or a bad binding would still pass
`cargo test`. `scripts/smoke-headless.sh` runs the real binary under Xvfb against
`scripts/stub_console.py` (which serves the testdata and enforces the bearer token), paints one
frame via `--once`, then repeats with a rejected token to prove the error path renders instead of
crashing.

```sh
cargo build
nix-shell -p xvfb-run --run "bash scripts/smoke-headless.sh"   # NixOS; needs X + font libs
```

Xvfb has no GL, so the script defaults `SLINT_BACKEND=winit-software`. On a real display, drop the
override to exercise the femtovg renderer.

This crate is deliberately outside the Go module's build: `go build ./...` ignores it, and the
repo's `go test ./...` never compiles Rust.
