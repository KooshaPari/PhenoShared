"""Validation helpers for managed package paths."""

import os
import stat
from pathlib import Path


def validate_existing_directories(home: Path, relative: Path, error_type) -> bool:
    """Validate an existing directory chain without following symlink components."""
    current = home
    for part in relative.parts:
        current = current / part
        try:
            metadata = current.lstat()
        except FileNotFoundError:
            return False
        except OSError as error:
            raise error_type("cannot inspect managed directory: " + str(current)) from error
        if stat.S_ISLNK(metadata.st_mode):
            raise error_type("refusing symlink: " + str(current))
        if not stat.S_ISDIR(metadata.st_mode):
            raise error_type("expected a directory: " + str(current))
        if metadata.st_uid != os.getuid():
            raise error_type("path is not owned by the current user: " + str(current))
    return True
