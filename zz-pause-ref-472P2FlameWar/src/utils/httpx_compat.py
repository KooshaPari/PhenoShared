from __future__ import annotations

import inspect
from typing import Any


def patch_httpx_client_app_kwarg() -> None:
    try:
        import httpx
    except Exception:  # pragma: no cover
        return

    init = getattr(httpx.Client, "__init__", None)
    if init is None:
        return

    signature = inspect.signature(init)
    if "app" in signature.parameters:
        return

    original_init = init

    def patched_init(self: httpx.Client, *args: Any, app: Any = None, **kwargs: Any) -> None:
        # Drop the legacy `app` keyword used by Starlette's TestClient when running
        # against newer httpx versions (>=0.28) where the parameter was removed.
        return original_init(self, *args, **kwargs)

    setattr(httpx.Client, "__init__", patched_init)


patch_httpx_client_app_kwarg()
