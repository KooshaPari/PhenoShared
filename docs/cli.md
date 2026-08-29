# Command-line workflow

Generate a finite Rule 30 run from a one-cell seed, then independently verify it:

```bash
cargo run -p rule30-cli -- generate --width 33 --steps 16 --boundary fixed-zero --seed-index 16 --out /tmp/rule30-smoke
cargo run -p rule30-cli -- verify --run /tmp/rule30-smoke
```

`generate` refuses to overwrite an existing `rows.parquet`. `inspect` emits run metadata as one JSON object. `verify` emits JSON with `valid`, `row_count`, and the verified Parquet checksum. Argument errors exit with code 2; dataset and I/O validation failures exit with code 1.
