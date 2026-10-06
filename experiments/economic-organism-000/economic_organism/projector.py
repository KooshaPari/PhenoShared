"""Deterministic successor context; observations never confer authority."""

from typing import Any


def project_context(rows: list[dict[str, Any]]) -> dict[str, Any]:
    context: dict[str, Any] = {
        "proposed_seed_cents": 5000, "seed_received": False,
        "hypotheses": [], "latest_decisions": {}, "evidence": [],
        "allocations": [], "obligations": [], "interventions": [],
        "failures": [], "unresolved_effects": [],
        "capabilities": ["local-read-only"], "external_grants": [],
        "authority_status": "DENY_BY_DEFAULT",
    }
    for row in rows:
        kind, data = row["kind"], row["data"]
        record = {"event_id": row["event_id"], "data": data}
        if kind == "owner_seed_proposal":
            context["proposed_seed_cents"] = data["proposed_cents"]
        elif kind == "hypothesis":
            context["hypotheses"].append(record)
        elif kind == "decision":
            context["latest_decisions"][data["hypothesis"]] = record
            if data["choice"] in ("reject", "reverse"):
                context["failures"].append(record)
        elif kind in ("evidence", "public_observation"):
            context["evidence"].append(record)
        elif kind in ("allocation_funded", "allocation_reversed", "expense"):
            context["allocations"].append({"kind": kind, **record})
        elif kind in ("liability", "liability_settled"):
            context["obligations"].append({"kind": kind, **record})
        elif kind in ("minutes", "owner_minutes"):
            context["interventions"].append(record)
    try:
        from .resources import project_resources
    except ImportError:
        context["resources"] = {"status": "projection_unavailable"}
    else:
        context["resources"] = project_resources(rows)
    return context
