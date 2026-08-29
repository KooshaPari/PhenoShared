# Reproducibility

The lab fixes a Rule 30 run by its width, transition count, boundary condition, initial state, generator version, and file checksums. The Rust generator validates and exports a Parquet payload plus metadata; the Python loader independently checks both before analysis.

Identical generator source, Rust toolchain, and parameters produce the same cell evolution and packed payload. Metadata records wall-clock creation time, so complete metadata files are not byte-identical across runs; the initial-state and Parquet checksums are the comparable identity fields.

Benchmarks are not reproducibility evidence. They depend on processor, operating system, compiler optimization, thermal state, and concurrent load. Record machine and toolchain details alongside benchmark output before comparing throughput.

To reproduce the baseline from a clean clone:

```bash
rustup toolchain install stable
uv sync --all-groups
./scripts/execute_baseline.sh
```

The script refuses to overwrite an existing baseline directory, preserving prior outputs for explicit comparison.
