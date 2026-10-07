# Measured backend kernel and migration decision

These are actual local measurements, not vendor benchmark marketing or estimates. The measured operation is a stateless eligibility predicate, **not** the complete price-watch state machine. Each timed batch performs400,000 evaluations after loading20,000 rows;3warm-ups and9timed batches. All three implementations produced count108,660 and sum651,521,420. The fixture hash and raw samples are in evidence/benchmarks.json.

| Runtime actually run | Median batch, ms | Batch range, ms | High-water RSS, KiB | Checksum |
|---|---:|---:|---:|---|
| v22.16.0 | 22.983 | 22.373–24.961 | 41,824 | matches |
| 3.13.5 | 27.989 | 27.319–29.337 | 12,328 | matches |
| go1.23.2 | 0.578 | 0.564–0.711 | 6,768 | matches |

Rust and Bun were not run because the runtime/compiler was unavailable. Source adapters are provided where authored; their performance is unknown. Installed versions describe the test environment and are not a recommendation to deploy an old patch.

Input parsing is outside the timed batch. RSS includes the runtime and fixture data. Runs were sequential on one shared unpinned Linux x86_64 host; idiomatic object/array/struct representations differ. Batch times are not individual HTTP request percentiles, and process startup elapsed time is not a cold-start distribution. This result justifies investigating a compiled eligibility/ingestion kernel when it dominates total cost; it does not justify rewriting ordinary network-bound API handlers.

For the deployment decision, measure authenticated request + PostgreSQL work, source parsing, bounded network fan-out, queue/outbox replay, cold start, steady memory, errors/timeouts and operating cost under the same contract. For UI/client migration, test actual iOS/macOS interactions separately. No valid inference turns a Linux Go loop result into Safari, React Native, supplier latency, retained user value or cloud-cost guarantees.

Qualification template: pin implementation commit, runtime/compiler flags, CPU/memory allocation, load generator, dataset, cache state, connection pools and measurement horizon; verify equal outputs; run repeated steady and burst workloads; report latency/error/resource distributions with invalid/missing data; compute component contribution; shadow traffic without consequential double effects; approve a reversible substitution only if conformance and measured economics justify maintenance burden.
