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

This crate is deliberately outside the Go module's build: `go build ./...` ignores it, and the
repo's `go test ./...` never compiles Rust.
