#!/usr/bin/env bash
set -euo pipefail

repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
run_dir="$repo_root/artifacts/baseline/run"

if [[ -e "$run_dir" ]]; then
  printf 'baseline run directory already exists: %s\n' "$run_dir" >&2
  exit 1
fi
mkdir -p "$run_dir"

cd "$repo_root"
cargo run --release -p rule30-cli -- generate --width 4097 --steps 4096 --boundary fixed-zero --seed-index 2048 --out "$run_dir"
cargo run --release -p rule30-cli -- verify --run "$run_dir"
uv run jupyter nbconvert --execute --to notebook --inplace notebooks/01-baseline-rule30.ipynb
