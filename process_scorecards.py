#!/usr/bin/env python3
"""Convert repos audit_scorecard.json files to scorecards/ criteria format.

Processes 30-pillar numeric, substrate, and cluster-based scorecards,
mapping them to the rubric's criteria IDs.
"""
import json
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPOS_DIR = HERE / "repos"
SCORECARDS_DIR = HERE / "scorecards"
RUBRIC_PATH = HERE / "rubric" / "rubric-v1.json"

# --- Mapping: 30-pillar names -> rubric domain ---
PILLAR_TO_DOMAIN = {
    "L1 Architecture": "architecture",
    "L2 Dev Loop": "testing",
    "L3 Agent Loop": "ci_cd",
    "L4 Observability": "observability",
    "L5 Security": "security",
    "L6 Performance": "code_quality",
    "L7 Extensibility": "architecture",
    "L8 Compliance": "documentation",
    "L9 Complexity": "code_quality",
    "L10 Type Safety": "code_quality",
    "L11 Dependencies": "supply_chain",
    "L12 Error Handling": "code_quality",
    "L13 Logging": "observability",
    "L14 Data Layer": "architecture",
    "L15 API Surface": "architecture",
    "L16 Frontend": "dx",
    "L17 I18n/A11y": "dx",
    "L18 Concurrency": "code_quality",
    "L19 Memory": "code_quality",
    "L20 Config": "dx",
    "L21 Testing Depth": "testing",
    "L22 Fuzzing": "testing",
    "L23 Release": "release_engineering",
    "L24 Migration": "release_engineering",
    "L25 Vendor Lockin": "supply_chain",
    "L26 Event Driven": "architecture",
    "L27 Infrastructure": "dx",
    "L28 Cost Efficiency": "code_quality",
    "L29 Monitoring": "observability",
    "L30 Onboarding": "documentation",
}


def grade_to_status(grade: str) -> str:
    """Convert letter grade to criteria status."""
    if not grade:
        return "missing"
    g = grade.upper().strip()
    if g in ("A+", "A", "A-"):
        return "satisfied"
    if g in ("B+", "B", "B-"):
        return "satisfied"
    if g in ("C+", "C", "C-"):
        return "partial"
    # D+, D, D-, F, or anything else
    return "missing"


def score_to_status(score: float) -> str:
    """Convert numeric score (0-100) to criteria status."""
    if score >= 80:
        return "satisfied"
    if score >= 50:
        return "partial"
    return "missing"


def load_rubric():
    """Load rubric and build domain -> criteria list mapping."""
    data = json.loads(RUBRIC_PATH.read_bytes())
    criteria = data["criteria"]

    # Group by domain, only product criteria (non-reference, non-historical)
    domain_criteria = defaultdict(list)
    for c in criteria:
        if c["status"] in ("reference", "historical"):
            continue
        # Only include "product" sources (substrate-v3, user-scorecard, agileplus, etc.)
        # Skip git-history, github, agentic-github, era-research-github, narrative, third-party
        skip_sources = {
            "git-history", "github", "agentic-research",
            "era-research-github", "mac-local",
        }
        if c["source"] in skip_sources:
            continue
        # Skip git-* and github-* domains
        if c["domain"].startswith("git-") or c["domain"].startswith("github"):
            continue
        if c["domain"] in ("narrative", "third-party"):
            continue
        domain_criteria[c["domain"]].append(c)

    return dict(domain_criteria)


def convert_30_pillar(data: dict, repo_name: str, domain_criteria: dict) -> dict:
    """Convert 30-pillar numeric scorecard to criteria format."""
    scores = data.get("scores", {})
    overall = data.get("overall", 0)
    grade = data.get("grade", "N/A")

    # Map each pillar to its domain, collect scores per domain
    domain_scores = defaultdict(list)
    for pillar_name, score in scores.items():
        domain = PILLAR_TO_DOMAIN.get(pillar_name)
        if domain:
            domain_scores[domain].append(score)

    # For each domain, take the minimum score (most conservative)
    criteria_entries = []
    for domain, pillar_scores in sorted(domain_scores.items()):
        min_score = min(pillar_scores)
        status = score_to_status(min_score)

        # Get all criteria for this domain
        domain_crits = domain_criteria.get(domain, [])
        for c in domain_crits:
            criteria_entries.append({
                "id": c["id"],
                "status": status,
                "domain": domain,
                "source": c.get("source", "unknown"),
            })

    return {
        "product": repo_name,
        "source_format": "30-pillar",
        "original_overall": overall,
        "original_grade": grade,
        "criteria": criteria_entries,
    }


def convert_substrate(data: dict, repo_name: str) -> dict:
    """Convert substrate format (pillars_evaluated with explicit status) to criteria format."""
    pillars = data.get("pillars_evaluated", [])
    totals = data.get("totals", {})

    criteria_entries = []
    for p in pillars:
        criteria_entries.append({
            "id": p["id"],
            "status": p.get("status", "missing"),
            "domain": p.get("domain", "unknown"),
            "source": "substrate-v3",
        })

    return {
        "product": repo_name,
        "source_format": "substrate",
        "original_overall": totals.get("score_pct", 0),
        "original_grade": totals.get("grade", "N/A"),
        "criteria": criteria_entries,
    }


def convert_clusters(data: dict, repo_name: str, domain_criteria: dict) -> dict:
    """Convert cluster-based scorecard (sharecli) to criteria format."""
    clusters = data.get("clusters", {})
    overall_pct = data.get("overall_pct", 0)
    grade = data.get("grade", "N/A")

    # Map cluster grades to rubric criteria.
    # Clusters are numbered C00-C11. We map them to the product domains:
    # C00 -> architecture, C01 -> code_quality, C02 -> testing,
    # C03 -> ci_cd, C04 -> observability, C05 -> security,
    # C06 -> documentation, C07 -> supply_chain, C08 -> release_engineering,
    # C09 -> dx, C10 -> (workflow/agileplus), C11 -> (agileplus/extra)
    CLUSTER_DOMAIN_MAP = {
        "C00": "architecture",
        "C01": "code_quality",
        "C02": "testing",
        "C03": "ci_cd",
        "C04": "observability",
        "C05": "security",
        "C06": "documentation",
        "C07": "supply_chain",
        "C08": "release_engineering",
        "C09": "dx",
        # C10, C11 map to domains that may not have rubric criteria
    }

    criteria_entries = []
    for cluster_id, cluster_data in sorted(clusters.items()):
        cluster_grade = cluster_data.get("grade", "F")
        status = grade_to_status(cluster_grade)

        domain = CLUSTER_DOMAIN_MAP.get(cluster_id)
        if not domain:
            # For unmapped clusters, still create entries with a generic domain
            domain = f"cluster-{cluster_id}"

        domain_crits = domain_criteria.get(domain, [])
        if domain_crits:
            for c in domain_crits:
                criteria_entries.append({
                    "id": c["id"],
                    "status": status,
                    "domain": domain,
                    "source": c.get("source", "unknown"),
                })
        else:
            # No rubric criteria for this domain; create a synthetic entry
            criteria_entries.append({
                "id": f"CL-{cluster_id}",
                "status": status,
                "domain": domain,
                "source": "cluster-scan",
            })

    return {
        "product": repo_name,
        "source_format": "clusters",
        "original_overall": overall_pct,
        "original_grade": grade,
        "criteria": criteria_entries,
    }


def convert_nested(data: dict, repo_name: str) -> dict:
    """Convert nested scorecard (phenotype-registry style) to criteria format."""
    scorecard = data.get("scorecard", {})
    criteria_entries = []

    for category, items in scorecard.items():
        if not isinstance(items, dict):
            continue
        for item_name, item_data in items.items():
            if isinstance(item_data, str):
                status = "satisfied" if item_data.lower() in ("true", "yes", "present") else "missing"
            elif isinstance(item_data, bool):
                status = "satisfied" if item_data else "missing"
            elif isinstance(item_data, dict):
                status = item_data.get("status", "missing")
            else:
                status = "partial"

            criteria_entries.append({
                "id": f"REG-{category.upper()[:3]}-{item_name[:20].upper().replace(' ', '-')}",
                "status": status,
                "domain": f"registry-{category}",
                "source": "phenotype-registry",
            })

    return {
        "product": repo_name,
        "source_format": "nested",
        "original_overall": 0,
        "original_grade": "N/A",
        "criteria": criteria_entries,
    }


def find_repo_name(data: dict, path: Path) -> str:
    """Extract a clean product name from the scorecard data or path."""
    # Try to get from data
    for key in ("repo", "name"):
        if key in data and data[key]:
            return data[key].replace("/", "-").replace(" ", "-")

    # Fallback to path
    rel = path.relative_to(REPOS_DIR)
    parts = list(rel.parts)
    # Remove "audit_scorecard.json"
    if parts[-1] == "audit_scorecard.json":
        parts = parts[:-1]
    return "-".join(parts)


def main():
    SCORECARDS_DIR.mkdir(parents=True, exist_ok=True)

    rubric_domain_criteria = load_rubric()
    print(f"Loaded rubric: {len(rubric_domain_criteria)} domains with product criteria")

    # Find all repos scorecards
    all_files = []
    for f in REPOS_DIR.rglob("audit_scorecard.json"):
        rel = str(f.relative_to(REPOS_DIR))
        if "docs/" in rel or "worktrees/" in rel or "audits/" in rel:
            continue
        all_files.append(f)
    all_files = sorted(set(all_files))

    created = []
    skipped_empty = []
    skipped_existing = []

    for sc_path in all_files:
        data = json.loads(sc_path.read_bytes())
        rel = str(sc_path.relative_to(REPOS_DIR))
        repo_name = find_repo_name(data, sc_path)

        # Determine if empty
        is_empty = False

        # helios-cli / Melosviz style
        if data.get("overall_score") == 0 and not data.get("pillar_scores"):
            is_empty = True
        # 30-pillar but all zeros
        if "scores" in data and isinstance(data["scores"], dict):
            overall = data.get("overall", 0)
            if overall == 0 and all(v == 0 for v in data["scores"].values()):
                is_empty = True
        # substrate with 0 pillars
        if "totals" in data and data["totals"].get("pillars_evaluated", 0) == 0:
            is_empty = True
        # phenotype-registry nested with no real data
        if "scorecard" in data and "totals" not in data:
            nested = data["scorecard"]
            has_real = any(
                isinstance(v, dict) and len(v) > 2
                for v in nested.values()
                if isinstance(v, dict)
            )
            if not has_real:
                is_empty = True

        if is_empty:
            skipped_empty.append(repo_name)
            continue

        # Check if already exists in scorecards/
        output_name = f"{repo_name}-audit.json"
        output_path = SCORECARDS_DIR / output_name
        if output_path.exists():
            skipped_existing.append(repo_name)
            continue

        # Convert based on format
        if "totals" in data and "pillars_evaluated" in data:
            result = convert_substrate(data, repo_name)
        elif "scores" in data and isinstance(data["scores"], dict):
            result = convert_30_pillar(data, repo_name, rubric_domain_criteria)
        elif "clusters" in data and "overall_pct" in data:
            result = convert_clusters(data, repo_name, rubric_domain_criteria)
        elif "scorecard" in data:
            result = convert_nested(data, repo_name)
        else:
            print(f"  UNKNOWN FORMAT: {rel}")
            continue

        # Write scorecard
        output_path.write_text(json.dumps(result, indent=2) + "\n")
        created.append({
            "name": repo_name,
            "path": output_name,
            "format": result["source_format"],
            "overall": result["original_overall"],
            "grade": result["original_grade"],
            "criteria_count": len(result["criteria"]),
        })

    # Summary
    print(f"\n{'='*70}")
    print(f"SCORECARD CONVERSION SUMMARY")
    print(f"{'='*70}")
    print(f"\nCreated: {len(created)} scorecards")
    for c in created:
        print(f"  {c['name']:<35} {c['format']:<12} overall={c['overall']:<6} grade={c['grade']:<5} criteria={c['criteria_count']}")

    if skipped_empty:
        print(f"\nSkipped (empty/pending): {len(skipped_empty)}")
        for s in skipped_empty:
            print(f"  {s}")

    if skipped_existing:
        print(f"\nSkipped (already exists): {len(skipped_existing)}")
        for s in skipped_existing:
            print(f"  {s}")

    # List all scorecards in scorecards/
    print(f"\nAll scorecards in scorecards/:")
    for f in sorted(SCORECARDS_DIR.glob("*-audit.json")):
        data = json.loads(f.read_bytes())
        criteria = data.get("criteria", [])
        statuses = {}
        for c in criteria:
            s = c.get("status", "unknown")
            statuses[s] = statuses.get(s, 0) + 1
        print(f"  {f.name:<40} criteria={len(criteria):<5} {statuses}")

    return 0


if __name__ == "__main__":
    exit(main())
