"""Classify offline GitHub issue creation; never infer demand or revenue."""

import argparse
import json
import sys
from datetime import datetime, timezone
from typing import Any

REPOSITORY = "KooshaPari/parpoura-experiment-0"
START = datetime(2026, 10, 8, 0, 46, 31, tzinfo=timezone.utc)
END = datetime(2026, 10, 10, 0, 46, 31, tzinfo=timezone.utc)


def utc(value: Any) -> datetime:
    """Require a timezone-aware UTC timestamp."""
    if not isinstance(value, str):
        raise TypeError("UTC timestamp required")
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None or parsed.utcoffset().total_seconds() != 0:
        raise ValueError("UTC timestamp required")
    return parsed


def empty_result() -> dict[str, Any]:
    """Return a fail-closed result containing no source text."""
    return {
        "repository": REPOSITORY,
        "status": "unusable",
        "audience": "unknown",
        "economic_success_inference": "not_permitted",
        "response_verdict": "unknown",
        "candidates": {"pre_window": [], "in_window": [], "post_window": []},
        "excluded": {"pull_requests": [], "owner": [], "bots": []},
    }


def validate_envelope(envelope: Any) -> tuple[datetime, list[Any]]:
    """Validate capture provenance supplied by the caller, not independently verified."""
    if not isinstance(envelope, dict) or envelope.get("repository") != REPOSITORY:
        raise ValueError("wrong repository")
    observed = utc(envelope.get("observed_at"))
    if envelope.get("complete") is not True or envelope.get("error"):
        raise ValueError("incomplete or errored snapshot")
    issues = envelope.get("issues")
    if not isinstance(issues, list):
        raise TypeError("issues array required")
    return observed, issues


def issue_bucket(issue: dict[str, Any], created: datetime) -> tuple[str, str]:
    """Separate pull requests and known owner/bot issue authors."""
    if "pull_request" in issue:
        return "excluded", "pull_requests"
    user = issue.get("user")
    if (
        not isinstance(user, dict)
        or not isinstance(user.get("login"), str)
        or not user["login"].strip()
    ):
        raise ValueError("issue author required")
    login = user["login"].casefold()
    if login == "kooshapari":
        return "excluded", "owner"
    if user.get("type") == "Bot" or login.endswith("[bot]"):
        return "excluded", "bots"
    if user.get("type") != "User":
        raise ValueError("unknown author type")
    bucket = (
        "pre_window"
        if created < START
        else "in_window"
        if created < END
        else "post_window"
    )
    return "candidates", bucket


def collect_issues(
    issues: list[Any], observed: datetime, result: dict[str, Any]
) -> None:
    """Validate every issue before producing an interpretable snapshot."""
    seen: set[int] = set()
    for issue in issues:
        if not isinstance(issue, dict):
            raise TypeError("issue object required")
        number = issue.get("number")
        if type(number) is not int or number <= 0 or number in seen:
            raise ValueError("invalid or duplicate issue number")
        seen.add(number)
        created = utc(issue.get("created_at"))
        if created > observed:
            raise ValueError("issue created after observation")
        group, bucket = issue_bucket(issue, created)
        result[group][bucket].append(
            {"number": number, "created_at": created.isoformat().replace("+00:00", "Z")}
        )
    for group in (result["candidates"], result["excluded"]):
        for entries in group.values():
            entries.sort(key=lambda entry: (entry["created_at"], entry["number"]))


def classify(envelope: Any) -> dict[str, Any]:
    """Report candidate issue metadata only; invalid snapshots have unknown outcomes."""
    result = empty_result()
    try:
        observed, issues = validate_envelope(envelope)
        collect_issues(issues, observed, result)
        result["status"] = "complete_snapshot"
        result["response_verdict"] = (
            "candidate_issues_observed"
            if result["candidates"]["in_window"]
            else "no_candidate_issues_observed_in_snapshot"
        )
        result["window_status"] = (
            "not_started"
            if observed < START
            else "closed"
            if observed >= END
            else "still_open"
        )
    except (ValueError, TypeError, AttributeError, OverflowError) as error:
        result = empty_result()
        # Error text from parsers may contain input; disclose only a controlled reason.
        reason = str(error)
        allowed = {
            "wrong repository",
            "UTC timestamp required",
            "incomplete or errored snapshot",
            "issues array required",
            "issue object required",
            "invalid or duplicate issue number",
            "issue created after observation",
            "issue author required",
            "unknown author type",
        }
        result["rejection_reason"] = (
            reason if reason in allowed else "invalid snapshot schema or timestamp"
        )
    return result


def main() -> int:
    """Read a file or stdin; emit sanitized metadata and fail visibly on bad input."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "snapshot", nargs="?", help="JSON input file; defaults to stdin"
    )
    args = parser.parse_args()
    try:
        if args.snapshot:
            with open(args.snapshot, encoding="utf-8") as source:
                envelope = json.load(source)
        else:
            envelope = json.load(sys.stdin)
        result = classify(envelope)
    except (OSError, ValueError):
        result = empty_result()
        result["rejection_reason"] = "input unreadable or invalid JSON"
    json.dump(result, sys.stdout, sort_keys=True)
    sys.stdout.write("\n")
    return 0 if result["status"] == "complete_snapshot" else 2


if __name__ == "__main__":
    sys.exit(main())
