#!/usr/bin/env python3
"""Venture Platform - Artifact Compiler

Deterministic artifact compilation using FFmpeg with reproducible flags.
Includes md5sum verification for build artifacts.
"""

import hashlib
import logging
import os
import subprocess
import sys
from pathlib import Path
from typing import Any

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def deterministic_ffmpeg_flags() -> list[str]:
    """Return deterministic FFmpeg flags for reproducible builds.

    Returns:
        List of FFmpeg flags ensuring deterministic output.
    """
    return [
        "--no-copy",  # Re-encode all streams
        "--pix_fmt",
        "yuv420p",  # Standard pixel format for compatibility
        "-r",
        "30",  # Standard frame rate
        "-c:v",
        "libx264",  # H.264 codec
        "-preset",
        "fast",  # Fast encoding preset
    ]


def md5sum(file_path: str) -> str:
    """Calculate MD5 checksum of a file.

    Args:
        file_path: Path to the file.

    Returns:
        MD5 hex digest of the file content.
    """
    hash_md5 = hashlib.md5()
    with open(file_path, "rb") as f:
        for chunk in iter(lambda: f.read(8192), b""):
            hash_md5.update(chunk)
    return hash_md5.hexdigest()


def verify_artifact(file_path: str, expected_md5: str | None = None) -> bool:
    """Verify artifact integrity via MD5 checksum.

    Args:
        file_path: Path to the artifact file.
        expected_md5: Expected MD5 hash (if provided).

    Returns:
        True if verification passes, False otherwise.
    """
    if not os.path.exists(file_path):
        logger.error(f"Artifact not found: {file_path}")
        return False

    actual_md5 = md5sum(file_path)

    if expected_md5:
        if actual_md5 != expected_md5:
            logger.error(
                f"MD5 mismatch for {file_path}:\n"
                f"  Expected: {expected_md5}\n"
                f"  Actual:   {actual_md5}"
            )
            return False
        logger.info(f"MD5 verified: {file_path} ({actual_md5})")
    else:
        logger.info(f"MD5 calculated: {file_path} ({actual_md5})")

    return True


def compile_artifact(
    input_path: str,
    output_path: str,
    extra_flags: list[str] | None = None,
    verify: bool = True,
) -> bool:
    """Compile an artifact using FFmpeg with deterministic flags.

    Args:
        input_path: Path to input media file.
        output_path: Path for output artifact.
        extra_flags: Additional FFmpeg flags.
        verify: Whether to verify output with md5sum.

    Returns:
        True on success, False on failure.
    """
    input_file = Path(input_path)
    if not input_file.exists():
        logger.error(f"Input file not found: {input_path}")
        return False

    output_file = Path(output_path)
    output_file.parent.mkdir(parents=True, exist_ok=True)

    # Build FFmpeg command
    cmd = [
        "ffmpeg",
        "-y",  # Overwrite output
        "-i",
        str(input_path),
    ]

    # Add deterministic flags
    cmd.extend(deterministic_ffmpeg_flags())

    # Add any extra flags
    if extra_flags:
        cmd.extend(extra_flags)

    # Output path
    cmd.extend(["-o", str(output_path)])

    logger.info(f"Compiling artifact: {' '.join(cmd)}")

    try:
        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            check=True,
        )

        if result.stdout:
            logger.debug(result.stdout)

        if verify:
            return verify_artifact(output_path)

        return True

    except subprocess.CalledProcessError as e:
        logger.error(f"FFmpeg compilation failed: {e.stderr}")
        return False
    except FileNotFoundError:
        logger.error("FFmpeg not found. Install with: brew install ffmpeg")
        return False


def snapshot_artifact(file_path: str) -> dict[str, Any]:
    """Create artifact snapshot including MD5 and metadata.

    Args:
        file_path: Path to the artifact.

    Returns:
        Dictionary with artifact metadata and checksums.
    """
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"Artifact not found: {file_path}")

    file_stat = os.stat(file_path)

    return {
        "path": file_path,
        "size_bytes": file_stat.st_size,
        "md5": md5sum(file_path),
        "sha256": hashlib.sha256(open(file_path, "rb").read()).hexdigest(),
        "modified_at": file_stat.st_mtime,
    }


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: artifact_compiler.py <input> <output> [extra flags...]")
        print(f"Deterministic flags: {' '.join(deterministic_ffmpeg_flags())}")
        sys.exit(1)

    input_file = sys.argv[1]
    output_file = sys.argv[2]
    extra = sys.argv[3:] if len(sys.argv) > 3 else None

    success = compile_artifact(input_file, output_file, extra_flags=extra)

    if success:
        snapshot = snapshot_artifact(output_file)
        print("\nArtifact compiled successfully:")
        print(f"  Path: {snapshot['path']}")
        print(f"  Size: {snapshot['size_bytes']:,} bytes")
        print(f"  MD5:  {snapshot['md5']}")
        print(f"  SHA256: {snapshot['sha256']}")
        sys.exit(0)
    else:
        sys.exit(1)
