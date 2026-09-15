import logging
import os
import builtins


def setup_logging(level_name: str | None = None, verbose: bool = False, force_print_flush: bool = True) -> None:
    level_str = level_name or os.getenv("LOG_LEVEL", "INFO").upper()
    level = getattr(logging, level_str, logging.INFO)
    if verbose and level > logging.DEBUG:
        level = logging.DEBUG

    root = logging.getLogger()
    if root.handlers:
        for h in list(root.handlers):
            root.removeHandler(h)
    handler = logging.StreamHandler()
    formatter = logging.Formatter(
        fmt="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
        datefmt="%H:%M:%S",
    )
    handler.setFormatter(formatter)
    root.addHandler(handler)
    root.setLevel(level)

    if force_print_flush:
        original_print = builtins.print

        def print_flush(*args, **kwargs):
            kwargs.setdefault("flush", True)
            return original_print(*args, **kwargs)

        builtins.print = print_flush  # type: ignore[assignment]
