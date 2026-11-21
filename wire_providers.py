"""Append the [providers.ocgo-pool] block to jcode and kcode configs, with backups + TOML validation."""
import pathlib
import shutil
import sys
import tomllib

BLOCK = """
[providers.ocgo-pool]
type = "openai-compatible"
base_url = "http://127.0.0.1:8791/v1"
auth = "bearer"
api_key_env = "OCGO_POOL_KEY"
default_model = "hy4-flash-free"
requires_api_key = true

[[providers.ocgo-pool.models]]
id = "hy4-flash-free"

[[providers.ocgo-pool.models]]
id = "beam-free"

[[providers.ocgo-pool.models]]
id = "iceman-contributor-free"

[[providers.ocgo-pool.models]]
id = "deepseek-v4.1-flash"
"""

TARGETS = [
    pathlib.Path(r"C:\Users\koosh\.jcode\config.toml"),
    pathlib.Path(r"C:\Users\koosh\.kcode\config.toml"),
]

for path in TARGETS:
    if not path.is_file():
        print(f"SKIP {path} (missing)")
        continue
    text = path.read_text(encoding="utf-8")
    if "[providers.ocgo-pool]" in text:
        print(f"SKIP {path} (already wired)")
        continue

    backup = path.with_suffix(path.suffix + ".bak-ocgo-pool")
    shutil.copy2(path, backup)

    candidate = text.rstrip("\n") + "\n" + BLOCK
    try:
        parsed = tomllib.loads(candidate)
    except tomllib.TOMLDecodeError as exc:
        print(f"FAIL {path}: {exc} -- backup restored, nothing written")
        continue

    providers = parsed.get("providers", {})
    if "ocgo-pool" not in providers:
        print(f"FAIL {path}: block did not parse into providers.ocgo-pool")
        continue

    path.write_text(candidate, encoding="utf-8")
    models = [m.get("id") for m in providers["ocgo-pool"].get("models", [])]
    print(f"OK   {path}  backup={backup.name}  models={models}")
