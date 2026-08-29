"""Load and validate Rule 30 dataset schema v1 runs."""

from dataclasses import dataclass
from hashlib import sha256
import json
from pathlib import Path
from typing import Any

import numpy as np
import pyarrow.parquet as pq


@dataclass(frozen=True)
class Run:
    metadata: dict[str, Any]
    rows: np.ndarray


def load_run(path: Path) -> Run:
    """Load a v1 run directory after validating its metadata and payload."""
    metadata_path = path / "metadata.json"
    rows_path = path / "rows.parquet"
    metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
    _validate_metadata(metadata)
    rows_bytes = rows_path.read_bytes()
    if _sha256(rows_bytes) != metadata["rows_sha256"]:
        raise ValueError("rows checksum does not match metadata")

    table = pq.read_table(rows_path, columns=["step", "payload"])
    steps = np.asarray(table["step"].to_numpy(), dtype=np.int64)
    expected_steps = np.arange(metadata["row_count"], dtype=np.int64)
    if not np.array_equal(steps, expected_steps):
        raise ValueError("steps are not monotonic from zero")
    payloads = table["payload"].to_pylist()
    if len(payloads) != metadata["row_count"]:
        raise ValueError("row count does not match metadata")
    rows = np.stack([unpack_row(payload, metadata["width"]) for payload in payloads])
    return Run(metadata=metadata, rows=rows)


def unpack_row(payload: bytes, width: int) -> np.ndarray:
    """Decode one least-significant-bit-first packed row."""
    expected_length = (width + 7) // 8
    if len(payload) != expected_length:
        raise ValueError("packed row length does not match width")
    raw = np.frombuffer(payload, dtype=np.uint8)
    cells = np.unpackbits(raw, bitorder="little")[:width].astype(np.uint8)
    if width % 8 and raw[-1] >> (width % 8):
        raise ValueError("packed row has nonzero tail bits")
    return cells


def _validate_metadata(metadata: dict[str, Any]) -> None:
    required = {
        "schema_version",
        "generator",
        "generator_version",
        "created_at_utc",
        "width",
        "steps",
        "boundary",
        "initial_state_sha256",
        "rows_sha256",
        "row_count",
    }
    if set(metadata) != required:
        raise ValueError("metadata fields do not match schema v1")
    if metadata["schema_version"] != 1:
        raise ValueError("unsupported dataset schema version")
    if not isinstance(metadata["width"], int) or metadata["width"] < 1:
        raise ValueError("width must be a positive integer")
    if metadata["boundary"] not in {"fixed-zero", "wrap"}:
        raise ValueError("unsupported boundary")
    if metadata["row_count"] != metadata["steps"] + 1:
        raise ValueError("row count must equal steps plus one")
    for field in ("initial_state_sha256", "rows_sha256"):
        value = metadata[field]
        if not isinstance(value, str) or len(value) != 64 or any(c not in "0123456789abcdef" for c in value):
            raise ValueError(f"{field} must be a lowercase SHA-256 digest")


def _sha256(payload: bytes) -> str:
    return sha256(payload).hexdigest()
