#!/usr/bin/env python3
"""Install or remove the per-user HarnessDesk bridge LaunchAgent."""

import argparse
import json
import os
import plistlib
import stat
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Callable, Optional, Sequence

from plist_support import build_launch_agent_plist, lint_plist

LABEL = "dev.kooshapari.harnessdesk.bridge"
MANAGED_COMMENT = "Managed by HarnessDesk packaging/macos/launch_agent.py"
INSTALL_DIRECTORY = Path("Library/Application Support/HarnessDesk/BridgeAgent")
LOG_DIRECTORY = Path("Library/Logs/HarnessDesk/BridgeAgent")
LAUNCH_AGENTS = Path("Library/LaunchAgents")
BINARY_NAME = "harnessdesk-bridge"
PLIST_NAME = LABEL + ".plist"
PRIVATE_MODE = 0o700
FILE_MODE = 0o600
EXECUTABLE_MODE = 0o700


class PackageError(RuntimeError):
    pass


def _exists(path: Path) -> bool:
    return path.exists() or path.is_symlink()


def _owned(path: Path, expect_directory: Optional[bool] = None) -> os.stat_result:
    try:
        metadata = path.lstat()
    except OSError as error:
        raise PackageError("cannot inspect " + str(path)) from error
    if stat.S_ISLNK(metadata.st_mode):
        raise PackageError("refusing symlink: " + str(path))
    if metadata.st_uid != os.getuid():
        raise PackageError("path is not owned by the current user: " + str(path))
    if expect_directory is True and not stat.S_ISDIR(metadata.st_mode):
        raise PackageError("expected a directory: " + str(path))
    if expect_directory is False and not stat.S_ISREG(metadata.st_mode):
        raise PackageError("expected a regular file: " + str(path))
    return metadata


def _private_file(path: Path, exact_mode: Optional[int] = None) -> None:
    metadata = _owned(path, expect_directory=False)
    mode = stat.S_IMODE(metadata.st_mode)
    if mode & 0o077 or (exact_mode is not None and mode != exact_mode):
        raise PackageError("file must be private to the current user: " + str(path))


def _ensure_directories(home: Path, relative: Path, private_leaf: bool) -> Path:
    result = home
    parts = relative.parts
    for index, part in enumerate(parts):
        result = result / part
        leaf = index == len(parts) - 1
        if not _exists(result):
            try:
                result.mkdir(mode=PRIVATE_MODE)
            except OSError as error:
                raise PackageError("cannot create directory: " + str(result)) from error
        metadata = _owned(result, expect_directory=True)
        if leaf and private_leaf and stat.S_IMODE(metadata.st_mode) & 0o077:
            raise PackageError("directory must be private to the current user: " + str(result))
    return result


def _validate_existing_directories(home: Path, relative: Path) -> bool:
    """Validate an existing directory chain without following symlink components."""
    current = home
    for part in relative.parts:
        current = current / part
        try:
            current.lstat()
        except FileNotFoundError:
            return False
        except OSError as error:
            raise PackageError("cannot inspect managed directory: " + str(current)) from error
        _owned(current, expect_directory=True)
    return True


def _safe_home(home: Optional[Path]) -> Path:
    if os.geteuid() == 0:
        raise PackageError("run this installer as the logged-in user, not as root")
    result = (home or Path.home()).resolve()
    metadata = _owned(result, expect_directory=True)
    if metadata.st_uid != os.getuid():
        raise PackageError("home directory is not owned by the current user")
    return result


def _layout(home: Path) -> dict:
    install_dir = home / INSTALL_DIRECTORY
    logs_dir = home / LOG_DIRECTORY
    agents_dir = home / LAUNCH_AGENTS
    return {
        "install_dir": install_dir,
        "binary": install_dir / BINARY_NAME,
        "logs_dir": logs_dir,
        "stdout": logs_dir / "bridge.stdout.log",
        "stderr": logs_dir / "bridge.stderr.log",
        "agents_dir": agents_dir,
        "plist": agents_dir / PLIST_NAME,
    }


def _validate_inputs(binary: Path, config: Path) -> tuple:
    if not binary.is_absolute() or not config.is_absolute():
        raise PackageError("binary and config paths must be absolute")
    if binary.is_symlink() or config.is_symlink():
        raise PackageError("binary and config must not be symlinks")
    binary = binary.resolve(strict=True)
    config = config.resolve(strict=True)
    binary_metadata = _owned(binary, expect_directory=False)
    if not binary_metadata.st_mode & 0o111:
        raise PackageError("bridge binary is not executable")
    if stat.S_IMODE(binary_metadata.st_mode) & 0o022:
        raise PackageError("bridge binary must not be group- or world-writable")
    _private_file(config)
    try:
        configuration = json.loads(config.read_text(encoding="utf-8"))
    except (OSError, UnicodeError, json.JSONDecodeError) as error:
        raise PackageError("config must be readable UTF-8 JSON") from error
    if not isinstance(configuration, dict):
        raise PackageError("config JSON must contain an object")

    registry = config.with_suffix(".devices.json")
    if _exists(registry):
        _private_file(registry)
    socket_value = configuration.get("socket")
    if not isinstance(socket_value, str) or not socket_value:
        raise PackageError("config must contain a non-empty socket path")
    socket_path = Path(socket_value)
    if not socket_path.is_absolute():
        socket_path = config.parent / socket_path
    if _exists(socket_path):
        raise PackageError("configured bridge socket path already exists; preserving it")
    connections = socket_path.with_suffix(".connections")
    if _exists(connections):
        metadata = _owned(connections, expect_directory=True)
        if stat.S_IMODE(metadata.st_mode) & 0o077:
            raise PackageError("connection state directory must be private")

    audience = os.environ.get("HDESK_ACCESS_AUD")
    if audience is not None and (not audience or audience.strip() != audience):
        raise PackageError("HDESK_ACCESS_AUD must be non-empty and contain no surrounding whitespace")
    return binary, config, audience


def _write_new_file(destination: Path, content: bytes, mode: int) -> None:
    descriptor, temporary_name = tempfile.mkstemp(prefix=".hdesk-", dir=str(destination.parent))
    temporary = Path(temporary_name)
    try:
        with os.fdopen(descriptor, "wb") as output:
            output.write(content)
            output.flush()
            os.fsync(output.fileno())
        os.chmod(temporary, mode)
        os.link(str(temporary), str(destination))
    except OSError as error:
        raise PackageError("cannot create managed file: " + str(destination)) from error
    finally:
        try:
            temporary.unlink()
        except FileNotFoundError:
            pass


def _launchctl(args: Sequence[str]) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["/bin/launchctl"] + list(args), capture_output=True, text=True, check=False
    )


def _service_target() -> str:
    return "gui/{}/{}".format(os.getuid(), LABEL)


def _service_loaded(runner: Callable[[Sequence[str]], subprocess.CompletedProcess]) -> bool:
    result = runner(["print", _service_target()])
    if result.returncode == 0:
        return True
    details = (result.stdout or "") + " " + (result.stderr or "")
    missing = ("could not find service", "could not find specified service", "no such process")
    if any(fragment in details.lower() for fragment in missing):
        return False
    raise PackageError("cannot determine whether the LaunchAgent is loaded")


def install_package(
    binary: Path,
    config: Path,
    home: Optional[Path] = None,
    runner: Callable[[Sequence[str]], subprocess.CompletedProcess] = _launchctl,
) -> dict:
    if sys.platform != "darwin":
        raise PackageError("LaunchAgent installation is supported only on macOS")
    home = _safe_home(home)
    binary, config, audience = _validate_inputs(binary, config)
    paths = _layout(home)
    if _service_loaded(runner):
        raise PackageError("the HarnessDesk bridge LaunchAgent is already loaded")
    if _exists(paths["binary"]) or _exists(paths["plist"]):
        raise PackageError("managed binary or plist already exists; inspect it before reinstalling")

    _ensure_directories(home, INSTALL_DIRECTORY, private_leaf=True)
    _ensure_directories(home, LOG_DIRECTORY, private_leaf=True)
    _ensure_directories(home, LAUNCH_AGENTS, private_leaf=False)
    for log_path in (paths["stdout"], paths["stderr"]):
        if _exists(log_path):
            _private_file(log_path, exact_mode=FILE_MODE)
        else:
            descriptor = os.open(
                str(log_path), os.O_WRONLY | os.O_CREAT | os.O_EXCL, FILE_MODE
            )
            os.close(descriptor)

    binary_created = False
    plist_created = False
    bootstrap_attempted = False
    try:
        _write_new_file(paths["binary"], binary.read_bytes(), EXECUTABLE_MODE)
        binary_created = True
        plist_data = plistlib.dumps(
            build_launch_agent_plist(
                LABEL, MANAGED_COMMENT, paths["binary"], config, paths, audience
            ),
            fmt=plistlib.FMT_XML,
            sort_keys=True,
        )
        descriptor, temporary_name = tempfile.mkstemp(
            prefix=".hdesk-plist-", dir=str(paths["agents_dir"])
        )
        os.close(descriptor)
        temporary = Path(temporary_name)
        try:
            temporary.write_bytes(plist_data)
            os.chmod(temporary, FILE_MODE)
            lint_plist(temporary)
            os.link(str(temporary), str(paths["plist"]))
            plist_created = True
        finally:
            try:
                temporary.unlink()
            except FileNotFoundError:
                pass
        bootstrap_attempted = True
        result = runner(["bootstrap", _service_target(), str(paths["plist"])])
        if result.returncode != 0:
            raise PackageError(
                "launchctl bootstrap failed; installed files are retained for safe inspection"
            )
    except Exception:
        if not bootstrap_attempted:
            if plist_created:
                paths["plist"].unlink(missing_ok=True)
            if binary_created:
                paths["binary"].unlink(missing_ok=True)
        raise
    return paths


def _validate_managed_plist(plist_path: Path, binary_path: Path) -> dict:
    _private_file(plist_path, exact_mode=FILE_MODE)
    try:
        with plist_path.open("rb") as source:
            value = plistlib.load(source)
    except (OSError, plistlib.InvalidFileException, ValueError) as error:
        raise PackageError("managed LaunchAgent plist is invalid") from error
    arguments = value.get("ProgramArguments")
    if (
        value.get("Label") != LABEL
        or value.get("Comment") != MANAGED_COMMENT
        or not isinstance(arguments, list)
        or len(arguments) != 3
        or arguments[0] != str(binary_path)
        or arguments[1] != "serve"
        or not Path(arguments[2]).is_absolute()
    ):
        raise PackageError("LaunchAgent plist does not match this package; preserving all files")
    lint_plist(plist_path)
    return value


def uninstall_package(
    home: Optional[Path] = None,
    runner: Callable[[Sequence[str]], subprocess.CompletedProcess] = _launchctl,
) -> bool:
    if sys.platform != "darwin":
        raise PackageError("LaunchAgent removal is supported only on macOS")
    home = _safe_home(home)
    paths = _layout(home)
    install_directory_exists = _validate_existing_directories(home, INSTALL_DIRECTORY)
    launch_agents_exists = _validate_existing_directories(home, LAUNCH_AGENTS)
    binary_exists = _exists(paths["binary"])
    plist_exists = _exists(paths["plist"])
    if not binary_exists and not plist_exists:
        return False
    if not install_directory_exists or not launch_agents_exists:
        raise PackageError("managed package directory is missing; preserving all files")
    if not binary_exists or not plist_exists:
        raise PackageError("partial package state found; preserving all files")
    _owned(paths["binary"], expect_directory=False)
    _validate_managed_plist(paths["plist"], paths["binary"])

    _validate_existing_directories(home, INSTALL_DIRECTORY)
    _validate_existing_directories(home, LAUNCH_AGENTS)
    if _service_loaded(runner):
        _validate_existing_directories(home, INSTALL_DIRECTORY)
        _validate_existing_directories(home, LAUNCH_AGENTS)
        result = runner(["bootout", _service_target()])
        if result.returncode != 0:
            raise PackageError("launchctl bootout failed; preserving package files")
    _validate_existing_directories(home, INSTALL_DIRECTORY)
    _validate_existing_directories(home, LAUNCH_AGENTS)
    paths["plist"].unlink()
    _validate_existing_directories(home, INSTALL_DIRECTORY)
    _validate_existing_directories(home, LAUNCH_AGENTS)
    paths["binary"].unlink()
    return True


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    install = commands.add_parser("install", help="install and bootstrap the per-user LaunchAgent")
    install.add_argument("--binary", type=Path, required=True)
    install.add_argument("--config", type=Path, required=True)
    commands.add_parser("uninstall", help="unload and remove package files, preserving host state")
    args = parser.parse_args(argv)
    try:
        if args.command == "install":
            paths = install_package(args.binary, args.config)
            print("installed and bootstrapped per-user HarnessDesk bridge LaunchAgent")
            print("plist: {}".format(paths["plist"]))
            return 0
        removed = uninstall_package()
        print("removed LaunchAgent package files" if removed else "LaunchAgent package is not installed")
        print("config, pairing registry, connection history, and logs were preserved")
        return 0
    except (PackageError, OSError, ValueError) as error:
        print("HarnessDesk packaging error: {}".format(error), file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
