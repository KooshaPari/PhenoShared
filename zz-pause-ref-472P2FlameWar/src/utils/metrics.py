from __future__ import annotations
from typing import Dict, Any, cast
import threading
import time


class _Metrics:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.data: Dict[str, Any] = {}
        self.reset()

    def reset(self) -> None:
        with self._lock:
            self.data = {
                "requests_total": 0,
                "per_path": {},
                "last_request_duration_s": 0.0,
                "pipeline_runs": 0,
                "pipeline_last_duration_s": 0.0,
                "llm": {
                    "calls": 0,
                    "prompt_tokens": 0,
                    "completion_tokens": 0,
                    "total_tokens": 0,
                    "cost_usd": 0.0,
                    "last_duration_s": 0.0,
                    "total_duration_s": 0.0,
                    "attempts_total": 0,
                    "per_model": {},
                },
                # Provider fallback metrics
                "provider_fallback": {
                    "total_fallbacks": 0,
                    "last_switch": None,  # {from, to, reason, ts}
                    "per_provider": {},   # name -> {failed, used}
                },
            }

    def record_request(self, path: str, duration_s: float) -> None:
        with self._lock:
            self.data["requests_total"] = cast(int, self.data["requests_total"]) + 1
            per_path = cast(Dict[str, int], self.data["per_path"])
            per_path[path] = per_path.get(path, 0) + 1
            self.data["per_path"] = per_path
            self.data["last_request_duration_s"] = round(duration_s, 4)

    def record_llm_usage(
        self,
        model: str,
        prompt_tokens: int = 0,
        completion_tokens: int = 0,
        cost_usd: float | None = None,
        duration_seconds: float | None = None,
        attempts: int = 1,
    ) -> None:
        with self._lock:
            llm = cast(Dict[str, Any], self.data.get("llm", {}))
            llm["calls"] = cast(int, llm.get("calls", 0)) + 1
            llm["prompt_tokens"] = cast(int, llm.get("prompt_tokens", 0)) + int(prompt_tokens)
            llm["completion_tokens"] = cast(int, llm.get("completion_tokens", 0)) + int(completion_tokens)
            llm["total_tokens"] = cast(int, llm.get("total_tokens", 0)) + int(prompt_tokens) + int(completion_tokens)
            if cost_usd is not None:
                llm["cost_usd"] = round(cast(float, llm.get("cost_usd", 0.0)) + float(cost_usd), 6)
            if duration_seconds is not None:
                llm["last_duration_s"] = round(float(duration_seconds), 4)
                llm["total_duration_s"] = cast(float, llm.get("total_duration_s", 0.0)) + float(duration_seconds)
            attempts_val = max(1, int(attempts or 1))
            llm["attempts_total"] = cast(int, llm.get("attempts_total", 0)) + attempts_val
            pm = cast(Dict[str, Any], llm.get("per_model", {}))
            m = cast(Dict[str, Any], pm.get(
                model,
                {
                    "calls": 0,
                    "prompt_tokens": 0,
                    "completion_tokens": 0,
                    "total_tokens": 0,
                    "cost_usd": 0.0,
                    "last_duration_s": 0.0,
                    "total_duration_s": 0.0,
                    "attempts_total": 0,
                },
            ))
            m["calls"] = cast(int, m["calls"]) + 1
            m["prompt_tokens"] = cast(int, m["prompt_tokens"]) + int(prompt_tokens)
            m["completion_tokens"] = cast(int, m["completion_tokens"]) + int(completion_tokens)
            m["total_tokens"] = cast(int, m["total_tokens"]) + int(prompt_tokens) + int(completion_tokens)
            if cost_usd is not None:
                m["cost_usd"] = round(cast(float, m.get("cost_usd", 0.0)) + float(cost_usd), 6)
            if duration_seconds is not None:
                m["last_duration_s"] = round(float(duration_seconds), 4)
                m["total_duration_s"] = cast(float, m.get("total_duration_s", 0.0)) + float(duration_seconds)
            m["attempts_total"] = cast(int, m.get("attempts_total", 0)) + attempts_val
            pm[model] = m
            llm["per_model"] = pm
            self.data["llm"] = llm

    def record_pipeline_run(self, duration_s: float) -> None:
        with self._lock:
            self.data["pipeline_runs"] = cast(int, self.data["pipeline_runs"]) + 1
            self.data["pipeline_last_duration_s"] = round(duration_s, 4)

    def record_provider_fallback(self, from_provider: str, to_provider: str, reason: str) -> None:
        ts = time.time()
        with self._lock:
            fb = cast(Dict[str, Any], self.data.get("provider_fallback", {}))
            fb["total_fallbacks"] = cast(int, fb.get("total_fallbacks", 0)) + 1
            fb["last_switch"] = {"from": from_provider, "to": to_provider, "reason": reason, "ts": ts}
            per = cast(Dict[str, Any], fb.get("per_provider", {}))
            # increment failure count for the from_provider
            stats_from = cast(Dict[str, int], per.get(from_provider, {"failed": 0, "used": 0}))
            stats_from["failed"] = stats_from.get("failed", 0) + 1
            per[from_provider] = stats_from
            # increment used count for the to_provider
            stats_to = cast(Dict[str, int], per.get(to_provider, {"failed": 0, "used": 0}))
            stats_to["used"] = stats_to.get("used", 0) + 1
            per[to_provider] = stats_to
            fb["per_provider"] = per
            self.data["provider_fallback"] = fb

    def snapshot(self) -> Dict[str, Any]:
        with self._lock:
            return dict(self.data)


metrics = _Metrics()
