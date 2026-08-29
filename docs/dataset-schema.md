# Dataset schema v1

A run directory contains `metadata.json` and `rows.parquet`. Metadata conforms to [`datasets/schema/v1.json`](../datasets/schema/v1.json). `rows.parquet` has required columns `step` (`INT64`) and `payload` (`BINARY`).

`step` starts at zero and increases by one. The payload packs one row with least-significant-bit first: cell zero is bit zero of byte zero, and unused high bits in the final byte are zero. `row_count` includes the initial row, so it equals `steps + 1`.

`initial_state_sha256` is SHA-256 over the packed initial payload. `rows_sha256` is SHA-256 over the complete Parquet file. Writers atomically rename the fully synced Parquet file before writing metadata; a reader validates the file checksum before parsing records.
