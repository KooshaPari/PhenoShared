# Contributing to kmobile

Thank you for your interest in contributing. This repository is part of the [Phenotype](https://github.com/KooshaPari) ecosystem.

## Development

1. Install the Rust toolchain.
2. Clone the repository.
3. Run `cargo build --workspace`.
4. Run `cargo test --workspace`.
5. Run `cargo fmt -- --check` and `cargo clippy --workspace --all-targets --all-features -- -D warnings` before opening a pull request.

## Commit Messages

Use conventional commits:

- `feat:` new functionality
- `fix:` bug fixes
- `docs:` documentation changes
- `test:` test changes
- `refactor:` internal restructuring
- `chore:` maintenance

## Pull Requests

Keep changes focused, include tests for behavior changes, and update documentation when user-facing behavior changes.
