# Rule 30 Research Lab

This repository is a reproducible computational lab for investigating the three Rule 30 prize problems in [`grand.md`](grand.md). The source article motivates the work; this repository does not claim a prize solution.

Rust owns deterministic generation, dataset serialization, verification, and command-line execution. Python and Jupyter own dataset loading, validation, and analysis. Versioned datasets are the boundary between the two layers.

## Bootstrap

```bash
rustup toolchain install stable
uv sync --all-groups
cargo test --workspace
uv run pytest -q
```

The current scaffold establishes those toolchains. Rule generation, datasets, and notebooks are introduced in subsequent implementation tasks.
