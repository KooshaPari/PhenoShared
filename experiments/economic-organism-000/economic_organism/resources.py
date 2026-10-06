"""Project resource observations without changing cash or asserting verified bills."""

from collections import defaultdict
from typing import Any, Iterable


def project_resources(events: Iterable[dict[str, Any]]) -> dict[str, Any]:
    """Summarize validated ledger events; unknown measures remain explicit nulls."""
    baseline = None
    resources = []
    interventions = []
    categories = defaultdict(int)
    minutes = 0
    known_cost = 0
    unknown_rates = 0
    for event in events:
        data = event["data"]
        kind = event["kind"]
        if kind == "initialized":
            baseline = data.get("owner_stated_ai_subsidy_cents_per_30d")
        elif kind == "resource":
            resources.append({
                "event_id": event.get("event_id"), "name": data["name"],
                "stated_cents": data.get("stated_cents"),
                "period_days": data.get("period_days"),
                "status": "owner_stated_unverified",
                "units": data.get("units"), "unit": data.get("unit"),
                "marginal_cost_cents": data.get("marginal_cost_cents"),
            })
        elif kind in ("minutes", "owner_minutes", "intervention"):
            duration = data["minutes"]
            category = data.get("category", "unspecified")
            rate = data.get("hourly_rate_cents")
            cost = None if rate is None else (duration * rate + 59) // 60
            minutes += duration
            categories[category] += duration
            unknown_rates += rate is None
            known_cost += cost or 0
            interventions.append({
                "event_id": event.get("event_id"), "minutes": duration,
                "category": category, "evidence": data.get("evidence"),
                "hourly_rate_cents": rate, "estimated_cost_cents": cost,
            })
    return {
        "subscription_baseline": {
            "stated_cents_per_30d": baseline,
            "classification": "owner_subsidy",
            "verification": "owner_stated_unverified",
            "cash_effect_cents": 0,
            "verified_paid_bills_cents": None,
            "measured_usage": None,
        },
        "resource_observations": resources,
        "owner_interventions": interventions,
        "owner_minutes": minutes,
        "owner_minutes_by_category": dict(categories),
        "known_estimated_owner_cost_cents": known_cost,
        "estimated_owner_cost_cents": None if unknown_rates else known_cost,
        "interventions_with_unknown_rate": unknown_rates,
        "accounting_note": "Subsidy is disclosed, not debited; economic closes deduct the stack once.",
    }
