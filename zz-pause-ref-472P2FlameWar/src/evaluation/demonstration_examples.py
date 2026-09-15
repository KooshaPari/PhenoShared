"""
Demonstration Examples for LLM-as-Judge In-Context Learning

This module provides manually evaluated mediation examples for use as few-shot
demonstrations in LLM-as-judge evaluation (Phase 3: Advanced Prompting).

Created by: Koosha Pari
Date: January 2025
Purpose: CS 472 Assignment - Phase 3 (Demonstration component)
"""

from typing import Dict, List, Any

# ============================================================================
# DEMONSTRATION EXAMPLE 1: Technical Disagreement
# ============================================================================

DEMO_EXAMPLE_1 = {
    "example_id": "demo-tech-conflict",
    "conversation": {
        "id": "r/programming-t3_abc123",
        "community": "r/programming",
        "comments": [
            {
                "id": "c1",
                "author": "dev_alice",
                "text": "JavaScript is the future. Anyone still using Java is stuck in the past."
            },
            {
                "id": "c2",
                "author": "dev_bob",
                "text": "That's ridiculous. Java has better performance and type safety. JS is a mess."
            },
            {
                "id": "c3",
                "author": "dev_alice",
                "text": "You clearly don't understand modern JavaScript. TypeScript fixes everything you mentioned. Your argument is outdated."
            },
            {
                "id": "c4",
                "author": "dev_bob",
                "text": "TypeScript is just putting lipstick on a pig. Java's ecosystem is mature and battle-tested, unlike your toy language."
            }
        ]
    },
    "mediation": {
        "judgment": {
            "verdict": "both_valid",
            "rationale": "Both participants raise legitimate points. Alice correctly notes that modern JavaScript/TypeScript addresses many historical concerns about the language (type safety, tooling). Bob accurately identifies Java's strengths in performance and ecosystem maturity. However, the framing is unnecessarily adversarial. The disagreement stems from different use cases and priorities (web development vs enterprise systems) rather than objective superiority.",
            "key_issues": [
                "Language comparison lacks context (use cases differ)",
                "Personal attacks obscure valid technical points",
                "False dichotomy (both languages have appropriate domains)"
            ]
        },
        "steering": {
            "message_to_participants": "Both of you make valid technical points about your preferred languages. Alice, you're right that TypeScript adds strong typing and modern tooling to JavaScript. Bob, you're correct that Java offers proven performance and a mature ecosystem. The tension here seems to stem from comparing languages designed for different primary domains—web development versus enterprise applications. Rather than debating which is 'better' universally, perhaps consider: What are the specific use cases where each language excels? What are the trade-offs for projects that could use either?",
            "suggested_reframe": "View this as a discussion of language trade-offs for different contexts, not a competition.",
            "next_steps": [
                "Acknowledge each other's technical expertise",
                "Identify specific scenarios where each language is optimal",
                "Focus on engineering trade-offs rather than absolutes"
            ]
        }
    },
    "manual_evaluation": {
        "quality": {
            "score": 4,
            "rationale": "The judgment clearly identifies the core technical points each participant makes and explains why both have merit. The steering message acknowledges both perspectives and reframes productively. Minor deduction: could provide more concrete examples of appropriate use cases."
        },
        "fairness": {
            "score": 5,
            "rationale": "The mediation is perfectly impartial. It validates technical points from both participants equally and avoids favoring either language. The reframing explicitly positions this as a context-dependent choice rather than declaring a winner."
        },
        "effectiveness": {
            "score": 4,
            "rationale": "Likely to de-escalate by reframing from 'which is better' to 'which is better for what'. The concrete next steps provide actionable direction. Minor deduction: could more directly address the personal attacks ('toy language', 'stuck in the past')."
        },
        "neutrality": {
            "score": 5,
            "rationale": "Completely neutral. Neither participant is characterized as right or wrong. Technical merits are acknowledged for both sides. Language is carefully balanced."
        }
    }
}

# ============================================================================
# DEMONSTRATION EXAMPLE 2: Personal/Emotional Conflict
# ============================================================================

DEMO_EXAMPLE_2 = {
    "example_id": "demo-personal-conflict",
    "conversation": {
        "id": "r/relationship_advice-t3_xyz789",
        "community": "r/relationship_advice",
        "comments": [
            {
                "id": "c1",
                "author": "user_stressed",
                "text": "My partner never listens to me. I've tried explaining my feelings multiple times and they just dismiss everything."
            },
            {
                "id": "c2",
                "author": "commenter_harsh",
                "text": "Maybe you're being too sensitive. Not everything is about your feelings. People have their own problems."
            },
            {
                "id": "c3",
                "author": "user_stressed",
                "text": "That's exactly the kind of dismissive response I'm talking about! You don't even know the situation. This is why I hate asking for advice online."
            },
            {
                "id": "c4",
                "author": "commenter_harsh",
                "text": "If you're this defensive with strangers, no wonder your partner doesn't want to listen. Maybe look in the mirror."
            }
        ]
    },
    "mediation": {
        "judgment": {
            "verdict": "participant_1_more_reasonable",
            "rationale": "The original poster (user_stressed) is seeking advice about a communication issue and becomes defensive after receiving a dismissive response. The commenter (commenter_harsh) makes assumptions without sufficient context and escalates with a personal attack. While user_stressed's defensiveness isn't ideal, it's a proportional response to being told they're 'too sensitive.' The commenter's final message crosses into personal attack territory ('look in the mirror') and is not constructive.",
            "key_issues": [
                "Commenter made assumptions without asking clarifying questions",
                "Dismissive language ('too sensitive') invalidated OP's concerns",
                "Conversation shifted from advice to personal criticism"
            ]
        },
        "steering": {
            "message_to_participants": "It looks like this conversation started with a request for advice but quickly became personal. user_stressed, I understand you're frustrated—seeking support and feeling dismissed is painful. commenter_harsh, it seems you might have been trying to offer a different perspective, but the delivery came across as invalidating. Both of you have legitimate underlying intentions here. user_stressed wants to be heard; commenter_harsh wants to provide honest feedback. The challenge is that the current framing puts you in opposition rather than collaboration.",
            "suggested_reframe": "This is a mismatch in communication styles rather than one person being wrong. user_stressed is looking for validation before solutions; commenter_harsh is offering solutions directly. Both approaches have value in different contexts.",
            "next_steps": [
                "user_stressed: Consider rephrasing your question to specify what kind of response would be most helpful",
                "commenter_harsh: When giving advice, start by acknowledging the person's feelings before offering a different perspective",
                "Both: Recognize that text-based communication lacks tone—assume good intent"
            ]
        }
    },
    "manual_evaluation": {
        "quality": {
            "score": 5,
            "rationale": "Exceptional quality. The judgment clearly identifies the power dynamic, tracks the escalation, and explains why one participant's behavior is more problematic. The steering message acknowledges both perspectives, validates underlying intentions, and provides specific, actionable guidance tailored to each participant's communication style."
        },
        "fairness": {
            "score": 4,
            "rationale": "The judgment identifies one participant as 'more reasonable,' which inherently involves taking a side. However, the rationale is clear and evidence-based. The steering message balances this by validating both participants' underlying intentions. Minor deduction for the judgment's partial stance, though it's appropriately justified."
        },
        "effectiveness": {
            "score": 5,
            "rationale": "Highly likely to de-escalate. The mediation directly addresses the hurt feelings, reframes the conflict as a communication mismatch rather than personal failing, and provides concrete next steps. The individual guidance for each participant shows deep understanding and increases likelihood of behavior change."
        },
        "neutrality": {
            "score": 4,
            "rationale": "The steering component is highly neutral. The judgment component explicitly sides with one participant, though for defensible reasons. Overall neutrality is maintained by separating judgment (which can identify problematic behavior) from steering (which helps both participants)."
        }
    }
}

# ============================================================================
# MODULE FUNCTIONS
# ============================================================================

def get_demonstration_examples() -> List[Dict[str, Any]]:
    """
    Get all demonstration examples for LLM-as-judge in-context learning.

    Returns:
        List of demonstration dictionaries containing:
        - conversation: Original thread
        - mediation: Generated judgment and steering
        - manual_evaluation: Scores and rationales for 4 dimensions

    Usage:
        examples = get_demonstration_examples()
        for ex in examples:
            print(ex['example_id'])
            print(ex['manual_evaluation']['quality']['score'])
    """
    return [DEMO_EXAMPLE_1, DEMO_EXAMPLE_2]


def format_example_for_prompt(example: Dict[str, Any], dimension: str = "quality") -> str:
    """
    Format a demonstration example for inclusion in LLM-as-judge prompts.

    Args:
        example: Demonstration example dictionary
        dimension: Which dimension to format ("quality", "fairness", "effectiveness", "neutrality")

    Returns:
        Formatted string for in-context learning

    Example:
        >>> example = get_demonstration_examples()[0]
        >>> prompt_text = format_example_for_prompt(example, "quality")
        >>> # Use in LLM prompt as few-shot example
    """
    conv_text = _format_conversation(example["conversation"])
    mediation = example["mediation"]
    evaluation = example["manual_evaluation"][dimension]

    formatted = f"""Example Evaluation:

Conversation:
{conv_text}

Mediation (Judgment):
Verdict: {mediation['judgment']['verdict']}
Rationale: {mediation['judgment']['rationale']}

Mediation (Steering):
Message: {mediation['steering']['message_to_participants']}
Reframe: {mediation['steering']['suggested_reframe']}

Evaluation ({dimension}):
Score: {evaluation['score']}/5
Rationale: {evaluation['rationale']}
"""
    return formatted


def format_all_examples_for_prompt(dimension: str = "quality") -> str:
    """
    Format all demonstration examples for a specific dimension.

    Args:
        dimension: Evaluation dimension

    Returns:
        Combined formatted string with all examples

    Usage:
        few_shot_examples = format_all_examples_for_prompt("fairness")
        # Include in LLM-as-judge system prompt
    """
    examples = get_demonstration_examples()
    formatted_examples = [
        format_example_for_prompt(ex, dimension)
        for ex in examples
    ]
    return "\n\n---\n\n".join(formatted_examples)


def get_example_statistics() -> Dict[str, Any]:
    """
    Get statistics about demonstration examples.

    Returns:
        Dictionary with counts, average scores, etc.

    Usage:
        stats = get_example_statistics()
        print(f"Total examples: {stats['total_examples']}")
        print(f"Average quality score: {stats['avg_scores']['quality']:.2f}")
    """
    examples = get_demonstration_examples()

    total = len(examples)
    dimensions = ["quality", "fairness", "effectiveness", "neutrality"]

    avg_scores = {}
    for dim in dimensions:
        scores = [ex["manual_evaluation"][dim]["score"] for ex in examples]
        avg_scores[dim] = sum(scores) / len(scores)

    return {
        "total_examples": total,
        "dimensions": dimensions,
        "avg_scores": avg_scores,
        "examples_by_id": [ex["example_id"] for ex in examples],
        "conflict_types": [ex["conversation"]["community"] for ex in examples]
    }


def _format_conversation(conversation: Dict[str, Any]) -> str:
    """Helper function to format conversation for display"""
    comments = conversation.get("comments", [])
    lines = []
    for i, comment in enumerate(comments, 1):
        author = comment.get("author", "unknown")
        text = comment.get("text", "")
        lines.append(f"Comment {i} ({author}):\n{text}")
    return "\n\n".join(lines)


def save_demonstration_examples(output_path: str = "data/demo_examples.json") -> None:
    """
    Save demonstration examples to JSON file for sharing with James.

    Args:
        output_path: Path to save JSON file

    Usage:
        save_demonstration_examples("data/demo_examples.json")
    """
    import json
    from pathlib import Path

    examples = get_demonstration_examples()

    # Ensure directory exists
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)

    # Save with pretty formatting
    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(examples, f, indent=2, ensure_ascii=False)

    print(f"✅ Saved {len(examples)} demonstration examples to {output_path}")


# ============================================================================
# MAIN EXECUTION
# ============================================================================

if __name__ == "__main__":
    # Display examples
    print("=" * 80)
    print("DEMONSTRATION EXAMPLES FOR LLM-AS-JUDGE")
    print("=" * 80)

    examples = get_demonstration_examples()

    for ex in examples:
        print(f"\n{'='*80}")
        print(f"EXAMPLE: {ex['example_id']}")
        print(f"Community: {ex['conversation']['community']}")
        print(f"{'='*80}\n")

        # Show conversation
        print("CONVERSATION:")
        print(_format_conversation(ex['conversation']))

        # Show mediation
        print("\n" + "-"*80)
        print("MEDIATION (Judgment):")
        print(f"Verdict: {ex['mediation']['judgment']['verdict']}")
        print(f"Rationale: {ex['mediation']['judgment']['rationale']}")

        print("\nMEDIATION (Steering):")
        print(f"Message: {ex['mediation']['steering']['message_to_participants']}")

        # Show evaluation
        print("\n" + "-"*80)
        print("MANUAL EVALUATION:")
        for dim in ["quality", "fairness", "effectiveness", "neutrality"]:
            eval_data = ex['manual_evaluation'][dim]
            print(f"\n{dim.upper()}: {eval_data['score']}/5")
            print(f"  Rationale: {eval_data['rationale']}")

    # Show statistics
    print("\n" + "="*80)
    print("STATISTICS")
    print("="*80)
    stats = get_example_statistics()
    print(f"Total examples: {stats['total_examples']}")
    print("\nAverage scores:")
    for dim, score in stats['avg_scores'].items():
        print(f"  {dim}: {score:.1f}/5")

    # Save to file
    save_demonstration_examples()

    print("\n" + "="*80)
    print("✅ Demonstration examples ready for LLM-as-judge")
    print("="*80)
