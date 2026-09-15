from __future__ import annotations
from typing import Any, Dict, List


class Strategy:
    def plan(self, thread_ctx: Dict[str, Any]) -> List[Dict[str, Any]]:
        raise NotImplementedError

    def run(self, step: Dict[str, Any]) -> Dict[str, Any]:
        raise NotImplementedError

